import type { PlayerTransform, PlayerVoiceState, PresenceStatus } from './entities';

export interface CoalescedPresenceUpdate {
  sessionId: string;
  transform: PlayerTransform;
  voiceState: PlayerVoiceState;
  status: PresenceStatus;
  updatedAt: number;
}

/**
 * Coalesces high-frequency movement bursts per sessionId inside short micro-batch windows (e.g. 50ms)
 * so downstream Kafka producers & WebSocket broadcasters send only the latest position per player.
 */
export class MovementEventCoalescer {
  private readonly pendingBySession: Map<string, CoalescedPresenceUpdate> = new Map();

  public enqueue(update: CoalescedPresenceUpdate): void {
    if (!update.sessionId) return;
    this.pendingBySession.set(update.sessionId, update);
  }

  public pendingCount(): number {
    return this.pendingBySession.size;
  }

  public flush(): CoalescedPresenceUpdate[] {
    if (this.pendingBySession.size === 0) return [];
    const batch = Array.from(this.pendingBySession.values());
    this.pendingBySession.clear();
    return batch;
  }
}
