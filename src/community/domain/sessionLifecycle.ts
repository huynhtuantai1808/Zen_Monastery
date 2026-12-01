import type { CharacterAppearance } from '../../types/game';
import {
  COMMON_SPACE_ID,
  DEFAULT_SESSION_GRACE_MS,
  type EphemeralPlayerSession,
  type PlayerTransform,
  type PlayerVoiceState,
} from './entities';

export class SessionRegistry {
  private readonly graceTimeoutMs: number;
  private readonly sessions: Map<string, EphemeralPlayerSession> = new Map();

  constructor(graceTimeoutMs: number = DEFAULT_SESSION_GRACE_MS) {
    this.graceTimeoutMs =
      Number.isFinite(graceTimeoutMs) && graceTimeoutMs > 0
        ? graceTimeoutMs
        : DEFAULT_SESSION_GRACE_MS;
  }

  public getGraceTimeoutMs(): number {
    return this.graceTimeoutMs;
  }

  public size(): number {
    return this.sessions.size;
  }

  public getSession(sessionId: string): EphemeralPlayerSession | undefined {
    return this.sessions.get(sessionId);
  }

  public getAllSnapshots(): EphemeralPlayerSession[] {
    return Array.from(this.sessions.values());
  }

  /**
   * Inserts a new ephemeral session or seamlessly restores an existing ACTIVE / DISCONNECTED_GRACE session
   * for the same sessionId without spawning duplicate avatars.
   */
  public upsertActiveSession(
    sessionId: string,
    appearance: CharacterAppearance,
    transform: PlayerTransform,
    nowMs: number = Date.now()
  ): { session: EphemeralPlayerSession; wasReconnect: boolean } {
    const existing = this.sessions.get(sessionId);
    if (existing) {
      const restored: EphemeralPlayerSession = {
        ...existing,
        appearance,
        transform,
        status: 'ACTIVE',
        lastActiveAt: nowMs,
        disconnectedAt: null,
      };
      this.sessions.set(sessionId, restored);
      return { session: restored, wasReconnect: true };
    }

    const created: EphemeralPlayerSession = {
      sessionId,
      spaceId: COMMON_SPACE_ID,
      appearance,
      transform,
      voiceState: {
        publicMicEnabled: false,
        activeDirectPeerId: null,
        isSpeaking: false,
      },
      status: 'ACTIVE',
      lastActiveAt: nowMs,
      disconnectedAt: null,
    };
    this.sessions.set(sessionId, created);
    return { session: created, wasReconnect: false };
  }

  public updateTransform(
    sessionId: string,
    transform: PlayerTransform,
    nowMs: number = Date.now()
  ): EphemeralPlayerSession | null {
    const existing = this.sessions.get(sessionId);
    if (!existing) return null;
    const updated: EphemeralPlayerSession = {
      ...existing,
      transform,
      status: 'ACTIVE',
      lastActiveAt: nowMs,
      disconnectedAt: null,
    };
    this.sessions.set(sessionId, updated);
    return updated;
  }

  public updateVoiceState(
    sessionId: string,
    voiceState: PlayerVoiceState,
    nowMs: number = Date.now()
  ): EphemeralPlayerSession | null {
    const existing = this.sessions.get(sessionId);
    if (!existing) return null;
    const updated: EphemeralPlayerSession = {
      ...existing,
      voiceState,
      lastActiveAt: nowMs,
    };
    this.sessions.set(sessionId, updated);
    return updated;
  }

  public touchHeartbeat(sessionId: string, nowMs: number = Date.now()): EphemeralPlayerSession | null {
    const existing = this.sessions.get(sessionId);
    if (!existing) return null;
    const updated: EphemeralPlayerSession = {
      ...existing,
      status: 'ACTIVE',
      lastActiveAt: nowMs,
      disconnectedAt: null,
    };
    this.sessions.set(sessionId, updated);
    return updated;
  }

  /**
   * Marks session into DISCONNECTED_GRACE for 10 minutes instead of deleting immediately.
   */
  public markDisconnected(sessionId: string, nowMs: number = Date.now()): EphemeralPlayerSession | null {
    const existing = this.sessions.get(sessionId);
    if (!existing) return null;
    const graced: EphemeralPlayerSession = {
      ...existing,
      transform: { ...existing.transform, isMoving: false },
      voiceState: {
        publicMicEnabled: false,
        activeDirectPeerId: null,
        isSpeaking: false,
      },
      status: 'DISCONNECTED_GRACE',
      disconnectedAt: existing.disconnectedAt ?? nowMs,
    };
    this.sessions.set(sessionId, graced);
    return graced;
  }

  /**
   * Removes all sessions whose grace period (>= 10 minutes) or silent idle threshold has expired.
   * Returns removed session IDs so clients purge remote avatars and GPU memory cleanly.
   */
  public sweepExpiredSessions(nowMs: number = Date.now()): string[] {
    const expiredIds: string[] = [];
    for (const [sessionId, session] of this.sessions.entries()) {
      if (session.status === 'DISCONNECTED_GRACE' && session.disconnectedAt !== null) {
        if (nowMs - session.disconnectedAt >= this.graceTimeoutMs) {
          this.sessions.delete(sessionId);
          expiredIds.push(sessionId);
        }
      } else if (nowMs - session.lastActiveAt >= this.graceTimeoutMs * 2) {
        // Hard stale safety expiration if socket half-opened without heartbeats
        this.sessions.delete(sessionId);
        expiredIds.push(sessionId);
      }
    }
    return expiredIds;
  }
}
