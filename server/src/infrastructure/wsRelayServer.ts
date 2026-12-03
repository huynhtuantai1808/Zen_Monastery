import type { IncomingMessage, Server as HttpServer } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocket, WebSocketServer } from 'ws';
import {
  DEFAULT_SESSION_GRACE_MS,
  DEFAULT_SWEEP_INTERVAL_MS,
  MAX_PUBLIC_HISTORY,
  type ChatMessage,
} from '../../../src/community/domain/entities';
import { MovementEventCoalescer } from '../../../src/community/domain/eventCoalescer';
import { SlidingWindowRateLimiter } from '../../../src/community/domain/rateLimiter';
import { SessionRegistry } from '../../../src/community/domain/sessionLifecycle';
import {
  validateChatMessage,
  validateDirectChatTarget,
  validatePlayerAppearance,
  validatePositionUpdate,
  validateSessionId,
  validateVoiceState,
  validateWebRtcSignal,
} from '../../../src/community/domain/validators';
import type { EventBusPort } from '../application/ports';
import type { SecurityViolationCategory } from '../domain/securityPolicy';

export interface RelaySocketLike {
  readyState: number;
  send(data: string): void;
  close(code?: number, reason?: string): void;
}

export interface AttachedSocket {
  ws: RelaySocketLike;
  sessionId: string | null;
  clientIp?: string;
}

export interface CommunityRelaySecurityOptions {
  upgradeGuard?: (
    req: IncomingMessage,
    socket: Duplex
  ) => { allowed: boolean; clientIp: string; release: () => void };
  onClientAbuse?: (
    clientIp: string,
    category: SecurityViolationCategory,
    weight?: number
  ) => void;
}

export class CommunityRelayServer {
  private readonly wss: WebSocketServer | null;
  private readonly eventBus: EventBusPort;
  private readonly registry: SessionRegistry;
  private readonly coalescer: MovementEventCoalescer = new MovementEventCoalescer();
  private readonly chatRateLimiter: SlidingWindowRateLimiter = new SlidingWindowRateLimiter(5, 5_000);
  private readonly socketsBySession: Map<string, RelaySocketLike> = new Map();
  private readonly socketMeta: Map<RelaySocketLike, AttachedSocket> = new Map();
  private readonly publicHistory: ChatMessage[] = [];
  private readonly securityOptions: CommunityRelaySecurityOptions;
  private batchTimer: ReturnType<typeof setInterval> | null = null;
  private sweepTimer: ReturnType<typeof setInterval> | null = null;

  constructor(
    server: HttpServer | null,
    eventBus: EventBusPort,
    graceTimeoutMs: number = Number(process.env.SESSION_GRACE_MS) || DEFAULT_SESSION_GRACE_MS,
    securityOptions: CommunityRelaySecurityOptions = {}
  ) {
    this.eventBus = eventBus;
    this.securityOptions = securityOptions;
    this.registry = new SessionRegistry(graceTimeoutMs);

    if (server && securityOptions.upgradeGuard) {
      this.wss = new WebSocketServer({ noServer: true, maxPayload: 65_536 });
      const guard = securityOptions.upgradeGuard;
      server.on('upgrade', (req, socket, head) => {
        const rawUrl = req.url ?? '/';
        if (!rawUrl.startsWith('/ws-community')) {
          socket.destroy();
          return;
        }
        const check = guard(req, socket);
        if (!check.allowed) {
          return;
        }
        this.wss!.handleUpgrade(req, socket, head, (ws) => {
          ws.once('close', () => {
            check.release();
          });
          this.wss!.emit('connection', ws, req, check.clientIp);
        });
      });
    } else {
      this.wss = server ? new WebSocketServer({ server, path: '/ws-community', maxPayload: 65_536 }) : null;
    }

    this.bindEventBusSubscriptions();
    if (this.wss) {
      this.bindSocketHandlers();
    }

    // 50ms micro-batch flush coalescing burst movement updates
    this.batchTimer = setInterval(() => {
      const batch = this.coalescer.flush();
      if (batch.length > 0) {
        void this.eventBus.publishPresenceBatch(batch);
      }
    }, 50);

    // 15s background sweep deleting sessions disconnected > 10 minutes
    const sweepPeriod = Math.min(DEFAULT_SWEEP_INTERVAL_MS, Math.max(50, Math.floor(graceTimeoutMs / 3)));
    this.sweepTimer = setInterval(() => {
      const expiredIds = this.registry.sweepExpiredSessions(Date.now());
      for (const sessionId of expiredIds) {
        this.socketsBySession.delete(sessionId);
        this.chatRateLimiter.clearKey(sessionId);
        void this.eventBus.publishLifecycleEvent({ kind: 'EXPIRED', sessionId });
      }
    }, sweepPeriod);
  }

  public getStats() {
    return {
      activeConnections: this.socketsBySession.size,
      trackedSessions: this.registry.size(),
      busMode: this.eventBus.mode,
      graceTimeoutMs: this.registry.getGraceTimeoutMs(),
    };
  }

  private bindEventBusSubscriptions(): void {
    this.eventBus.subscribePresenceBatch((updates) => {
      this.broadcastJson({ type: 'presence_batch', updates });
    });

    this.eventBus.subscribeChatEvent((message) => {
      if (message.channel === 'COMMUNITY') {
        this.publicHistory.push(message);
        if (this.publicHistory.length > MAX_PUBLIC_HISTORY) {
          this.publicHistory.shift();
        }
        this.broadcastJson({ type: 'chat_public', message });
      } else if (message.channel === 'DIRECT' && message.toSessionId) {
        this.sendToSession(message.toSessionId, { type: 'chat_direct', message });
        this.sendToSession(message.fromSessionId, { type: 'chat_direct', message });
      }
    });

    this.eventBus.subscribeLifecycleEvent((event) => {
      if (event.kind === 'JOINED') {
        this.broadcastJson({ type: 'player_joined', player: event.player }, event.player.sessionId);
      } else if (event.kind === 'DISCONNECTED_GRACE') {
        this.broadcastJson({
          type: 'player_grace',
          sessionId: event.sessionId,
          disconnectedAt: event.disconnectedAt,
        });
      } else if (event.kind === 'EXPIRED') {
        this.broadcastJson({ type: 'player_expired', sessionId: event.sessionId });
      }
    });
  }

  public registerSocket(ws: RelaySocketLike, clientIp?: string): AttachedSocket {
    const meta: AttachedSocket = { ws, sessionId: null, clientIp };
    this.socketMeta.set(ws, meta);
    return meta;
  }

  public handleSocketClose(ws: RelaySocketLike, meta: AttachedSocket): void {
    this.socketMeta.delete(ws);
    if (meta.sessionId && this.socketsBySession.get(meta.sessionId) === ws) {
      this.socketsBySession.delete(meta.sessionId);
      const graced = this.registry.markDisconnected(meta.sessionId, Date.now());
      if (graced && graced.disconnectedAt !== null) {
        void this.eventBus.publishLifecycleEvent({
          kind: 'DISCONNECTED_GRACE',
          sessionId: graced.sessionId,
          disconnectedAt: graced.disconnectedAt,
        });
      }
    }
  }

  private bindSocketHandlers(): void {
    if (!this.wss) return;
    this.wss.on('connection', (ws: WebSocket, _req?: IncomingMessage, clientIp?: string) => {
      const meta = this.registerSocket(ws, clientIp);

      ws.on('message', (rawBuf) => {
        this.handleRawMessage(ws, meta, rawBuf.toString('utf8'));
      });

      ws.on('close', () => {
        this.handleSocketClose(ws, meta);
      });
    });
  }

  private notifyAbuse(meta: AttachedSocket, category: SecurityViolationCategory, weight = 1): void {
    if (meta.clientIp && this.securityOptions.onClientAbuse) {
      this.securityOptions.onClientAbuse(meta.clientIp, category, weight);
    }
  }

  public handleRawMessage(ws: RelaySocketLike, meta: AttachedSocket, rawText: string): void {
    if (rawText.length > 32_768) {
      this.notifyAbuse(meta, 'WS_ABUSE', 2);
      this.sendValidationError(ws, 'FRAME_TOO_LARGE', 'Payload exceeds 32 KB limit');
      return;
    }

    let parsed: Record<string, unknown>;
    try {
      const json = JSON.parse(rawText);
      if (typeof json !== 'object' || json === null || Array.isArray(json)) {
        this.notifyAbuse(meta, 'WS_ABUSE', 1);
        this.sendValidationError(ws, 'INVALID_FRAME', 'Message must be a JSON object');
        return;
      }
      parsed = json as Record<string, unknown>;
    } catch {
      this.notifyAbuse(meta, 'WS_ABUSE', 1);
      this.sendValidationError(ws, 'INVALID_JSON', 'Malformed JSON frame');
      return;
    }

    const type = parsed.type;
    const nowMs = Date.now();

    if (type === 'join') {
      const sidRes = validateSessionId(parsed.sessionId);
      const appRes = validatePlayerAppearance(parsed.appearance);
      const trRes = validatePositionUpdate(parsed.transform);
      if (!sidRes.ok) return this.sendValidationError(ws, sidRes.code, sidRes.reason);
      if (!appRes.ok) return this.sendValidationError(ws, appRes.code, appRes.reason);
      if (!trRes.ok) return this.sendValidationError(ws, trRes.code, trRes.reason);

      const sessionId = sidRes.value;
      // Close superseded socket for the same sessionId safely (prevent ghost duplicate)
      const prevSocket = this.socketsBySession.get(sessionId);
      if (prevSocket && prevSocket !== ws && prevSocket.readyState === WebSocket.OPEN) {
        const prevMeta = this.socketMeta.get(prevSocket);
        if (prevMeta) prevMeta.sessionId = null;
        prevSocket.close(4001, 'Superseded by newer tab connection');
      }

      meta.sessionId = sessionId;
      this.socketsBySession.set(sessionId, ws);

      const { session, wasReconnect } = this.registry.upsertActiveSession(
        sessionId,
        appRes.value,
        trRes.value,
        nowMs
      );

      this.sendJson(ws, {
        type: 'world_snapshot',
        selfSessionId: session.sessionId,
        players: this.registry.getAllSnapshots(),
        recentMessages: this.publicHistory,
        graceTimeoutMs: this.registry.getGraceTimeoutMs(),
      });

      void this.eventBus.publishLifecycleEvent({ kind: 'JOINED', player: session, wasReconnect });
      return;
    }

    if (!meta.sessionId) {
      this.sendValidationError(ws, 'NOT_JOINED', 'Must send valid join frame first');
      return;
    }
    const activeSid = meta.sessionId;

    if (type === 'heartbeat') {
      this.registry.touchHeartbeat(activeSid, nowMs);
      return;
    }

    if (type === 'move') {
      const trRes = validatePositionUpdate(parsed.transform);
      if (!trRes.ok) return this.sendValidationError(ws, trRes.code, trRes.reason);
      const updated = this.registry.updateTransform(activeSid, trRes.value, nowMs);
      if (!updated) return;
      this.coalescer.enqueue({
        sessionId: updated.sessionId,
        transform: updated.transform,
        voiceState: updated.voiceState,
        status: updated.status,
        updatedAt: nowMs,
      });
      return;
    }

    if (type === 'voice_state') {
      const voiceRes = validateVoiceState({
        publicMicEnabled: parsed.publicMicEnabled,
        activeDirectPeerId: parsed.activeDirectPeerId ?? null,
        isSpeaking: parsed.isSpeaking,
      });
      if (!voiceRes.ok) return this.sendValidationError(ws, voiceRes.code, voiceRes.reason);
      const updated = this.registry.updateVoiceState(activeSid, voiceRes.value, nowMs);
      if (!updated) return;
      this.coalescer.enqueue({
        sessionId: updated.sessionId,
        transform: updated.transform,
        voiceState: updated.voiceState,
        status: updated.status,
        updatedAt: nowMs,
      });
      return;
    }

    if (type === 'chat_public') {
      const rate = this.chatRateLimiter.tryConsume(activeSid, nowMs);
      if (!rate.allowed) {
        return this.sendValidationError(
          ws,
          'RATE_LIMITED',
          `Bạn nhắn hơi nhanh, vui lòng đợi ${Math.ceil(rate.retryAfterMs / 1000)} giây.`
        );
      }
      const msgRes = validateChatMessage(parsed.text);
      if (!msgRes.ok) return this.sendValidationError(ws, msgRes.code, msgRes.reason);
      const sender = this.registry.getSession(activeSid);
      if (!sender) return;

      const chatMsg: ChatMessage = {
        id: `${nowMs}-${Math.random().toString(36).slice(2, 8)}`,
        channel: 'COMMUNITY',
        fromSessionId: activeSid,
        fromName: sender.appearance.name,
        toSessionId: null,
        text: msgRes.value,
        sentAt: nowMs,
      };
      void this.eventBus.publishChatEvent(chatMsg);
      return;
    }

    if (type === 'chat_direct') {
      const rate = this.chatRateLimiter.tryConsume(activeSid, nowMs);
      if (!rate.allowed) {
        return this.sendValidationError(
          ws,
          'RATE_LIMITED',
          `Bạn nhắn hơi nhanh, vui lòng đợi ${Math.ceil(rate.retryAfterMs / 1000)} giây.`
        );
      }
      const targetRes = validateDirectChatTarget(activeSid, parsed.toSessionId);
      if (!targetRes.ok) return this.sendValidationError(ws, targetRes.code, targetRes.reason);
      const msgRes = validateChatMessage(parsed.text);
      if (!msgRes.ok) return this.sendValidationError(ws, msgRes.code, msgRes.reason);

      const sender = this.registry.getSession(activeSid);
      const target = this.registry.getSession(targetRes.value.toSessionId);
      if (!sender || !target) {
        return this.sendValidationError(ws, 'PEER_OFFLINE', 'Đồng tu hiện không còn trực tuyến.');
      }

      const dmMsg: ChatMessage = {
        id: `${nowMs}-${Math.random().toString(36).slice(2, 8)}`,
        channel: 'DIRECT',
        fromSessionId: activeSid,
        fromName: sender.appearance.name,
        toSessionId: targetRes.value.toSessionId,
        text: msgRes.value,
        sentAt: nowMs,
      };
      void this.eventBus.publishChatEvent(dmMsg);
      return;
    }

    if (type === 'webrtc_signal') {
      const sigRes = validateWebRtcSignal({
        fromSessionId: activeSid,
        toSessionId: parsed.toSessionId,
        scope: parsed.scope,
        signalType: parsed.signalType,
        payload: parsed.payload ?? null,
      });
      if (!sigRes.ok) return this.sendValidationError(ws, sigRes.code, sigRes.reason);

      this.sendToSession(sigRes.value.toSessionId, {
        type: 'webrtc_signal',
        fromSessionId: sigRes.value.fromSessionId,
        scope: sigRes.value.scope,
        signalType: sigRes.value.signalType,
        payload: sigRes.value.payload,
      });
    }
  }

  private sendJson(ws: RelaySocketLike, payload: unknown): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }

  private sendValidationError(ws: RelaySocketLike, code: string, message: string): void {
    this.sendJson(ws, { type: 'validation_error', code, message });
  }

  private sendToSession(sessionId: string, payload: unknown): void {
    const ws = this.socketsBySession.get(sessionId);
    if (ws) this.sendJson(ws, payload);
  }

  private broadcastJson(payload: unknown, excludeSessionId?: string): void {
    const encoded = JSON.stringify(payload);
    for (const [sid, ws] of this.socketsBySession.entries()) {
      if (excludeSessionId && sid === excludeSessionId) continue;
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(encoded);
      }
    }
  }

  public async close(): Promise<void> {
    if (this.batchTimer) clearInterval(this.batchTimer);
    if (this.sweepTimer) clearInterval(this.sweepTimer);
    if (this.wss) {
      await new Promise<void>((resolve) => {
        this.wss!.close(() => resolve());
      });
    }
  }
}
