import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { createEventBus } from '../../../server/src/infrastructure/kafkaEventPipeline';
import { CommunityRelayServer, type RelaySocketLike } from '../../../server/src/infrastructure/wsRelayServer';

class InMemoryRelaySocket implements RelaySocketLike {
  public readyState: number = WebSocket.OPEN;
  public readonly received: Array<Record<string, unknown>> = [];

  public send(data: string): void {
    this.received.push(JSON.parse(data) as Record<string, unknown>);
  }

  public close(): void {
    this.readyState = WebSocket.CLOSED;
  }

  public findMessage(predicate: (msg: Record<string, unknown>) => boolean): Record<string, unknown> | undefined {
    return this.received.find(predicate);
  }
}

async function waitForCondition(check: () => boolean, timeoutMs = 1500): Promise<void> {
  const start = Date.now();
  while (!check()) {
    if (Date.now() - start > timeoutMs) {
      throw new Error('Timed out waiting for relay condition');
    }
    await new Promise((r) => setTimeout(r, 15));
  }
}

describe('Clean Architecture Guard & Online Community Relay E2E', () => {
  const cleanups: Array<() => Promise<void>> = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      const fn = cleanups.pop()!;
      await fn();
    }
  });

  it('keeps src/community/domain strictly free of React, Three.js, DOM, and IO imports', () => {
    const domainDir = path.resolve(process.cwd(), 'src/community/domain');
    const files = fs.readdirSync(domainDir).filter((f) => f.endsWith('.ts'));
    const forbiddenImportRegex = /\bfrom\s+['"](react|three|zustand|ws|kafkajs|node:[^'"]+)['"]/i;
    const forbiddenGlobals = ['window.', 'document.'];

    for (const file of files) {
      const content = fs.readFileSync(path.join(domainDir, file), 'utf8');
      expect(forbiddenImportRegex.test(content), `${file} imported forbidden framework/IO module`).toBe(false);
      for (const token of forbiddenGlobals) {
        expect(content.includes(token), `${file} must not reference browser global "${token}"`).toBe(false);
      }
    }
  });

  it('validates movement/chat, delivers public & 1-1 direct voice signals, and expires disconnected player after grace window', async () => {
    const eventBus = await createEventBus();
    const relay = new CommunityRelayServer(null, eventBus, 150);

    cleanups.push(async () => {
      await relay.close();
      await eventBus.close();
    });

    const sock1 = new InMemoryRelaySocket();
    const sock2 = new InMemoryRelaySocket();
    const meta1 = relay.registerSocket(sock1);
    const meta2 = relay.registerSocket(sock2);

    relay.handleRawMessage(
      sock1,
      meta1,
      JSON.stringify({
        type: 'join',
        sessionId: 'peer_alpha_001',
        appearance: { name: 'Tuệ Minh', gender: 'male', robeColor: 'lam', hairStyle: 'short', accessory: 'beads' },
        transform: { x: 0, y: 0.42, z: 20, yaw: 0, pose: 'STAND', isMoving: false },
      })
    );
    relay.handleRawMessage(
      sock2,
      meta2,
      JSON.stringify({
        type: 'join',
        sessionId: 'peer_beta_0002',
        appearance: { name: 'Liên Hoa', gender: 'female', robeColor: 'bach', hairStyle: 'bun', accessory: 'none' },
        transform: { x: 3, y: 0.42, z: 20, yaw: 0, pose: 'STAND', isMoving: false },
      })
    );

    const snap2 = sock2.findMessage((m) => m.type === 'world_snapshot');
    expect(snap2).toBeDefined();
    expect(((snap2 as Record<string, unknown>).players as unknown[]).length).toBe(2);

    // Reject NaN movement cleanly
    relay.handleRawMessage(
      sock1,
      meta1,
      JSON.stringify({
        type: 'move',
        sessionId: 'peer_alpha_001',
        transform: { x: NaN, y: 0.42, z: 20, yaw: 0, pose: 'STAND', isMoving: true },
      })
    );
    const errMsg = sock1.findMessage((m) => m.type === 'validation_error');
    expect(errMsg?.code).toBe('NON_FINITE_COORDINATE');

    // Valid movement bursts coalesce within 50ms into presence_batch with latest transform
    relay.handleRawMessage(
      sock1,
      meta1,
      JSON.stringify({
        type: 'move',
        sessionId: 'peer_alpha_001',
        transform: { x: 2.0, y: 0.42, z: 19, yaw: 0.2, pose: 'STAND', isMoving: true },
      })
    );
    relay.handleRawMessage(
      sock1,
      meta1,
      JSON.stringify({
        type: 'move',
        sessionId: 'peer_alpha_001',
        transform: { x: 4.5, y: 0.42, z: 18, yaw: 0.5, pose: 'STAND', isMoving: true },
      })
    );

    await waitForCondition(() => Boolean(sock2.findMessage((m) => m.type === 'presence_batch')));
    const batch = sock2.findMessage((m) => m.type === 'presence_batch');
    const updates = batch?.updates as Array<{ sessionId: string; transform: { x: number } }>;
    expect(updates).toHaveLength(1);
    expect(updates[0].transform.x).toBe(4.5);

    // Direct 1-1 chat + Direct Voice signal relay
    relay.handleRawMessage(
      sock1,
      meta1,
      JSON.stringify({
        type: 'chat_direct',
        sessionId: 'peer_alpha_001',
        toSessionId: 'peer_beta_0002',
        text: 'A Di Đà Phật <script>!',
      })
    );
    const dm = sock2.findMessage((m) => m.type === 'chat_direct');
    expect(dm).toBeDefined();
    expect(((dm as Record<string, unknown>).message as { text: string }).text).toBe('A Di Đà Phật script!');

    relay.handleRawMessage(
      sock1,
      meta1,
      JSON.stringify({
        type: 'webrtc_signal',
        sessionId: 'peer_alpha_001',
        toSessionId: 'peer_beta_0002',
        scope: 'DIRECT',
        signalType: 'call_request',
        payload: null,
      })
    );
    const sig = sock2.findMessage((m) => m.type === 'webrtc_signal');
    expect(sig?.scope).toBe('DIRECT');
    expect(sig?.signalType).toBe('call_request');

    // Disconnect peer 1 -> enters grace state, then automatically expires after 150ms sweep
    sock1.close();
    relay.handleSocketClose(sock1, meta1);
    expect(sock2.findMessage((m) => m.type === 'player_grace')?.sessionId).toBe('peer_alpha_001');

    await waitForCondition(
      () => Boolean(sock2.findMessage((m) => m.type === 'player_expired')),
      2000
    );
    expect(sock2.findMessage((m) => m.type === 'player_expired')?.sessionId).toBe('peer_alpha_001');
  });
});
