import { describe, expect, it } from 'vitest';
import { SessionRegistry } from '../../../src/community/domain/sessionLifecycle';
import { DEFAULT_SESSION_GRACE_MS, type PlayerTransform } from '../../../src/community/domain/entities';

const baseAppearance = {
  name: 'Tuệ An',
  gender: 'male' as const,
  robeColor: 'lam' as const,
  hairStyle: 'short' as const,
  accessory: 'beads' as const,
};

const baseTransform: PlayerTransform = {
  x: 0,
  y: 0.42,
  z: 20,
  yaw: 0,
  pose: 'STAND',
  isMoving: false,
};

describe('SessionRegistry & 10-Minute Grace Lifecycle (US1 & US4)', () => {
  it('registers new session in single common space without duplicates on reconnect', () => {
    const reg = new SessionRegistry();
    const first = reg.upsertActiveSession('sess_user_1111', baseAppearance, baseTransform, 1_000);
    expect(first.wasReconnect).toBe(false);
    expect(reg.size()).toBe(1);

    const movedTransform: PlayerTransform = { ...baseTransform, x: 5, z: 12, isMoving: true };
    const second = reg.upsertActiveSession('sess_user_1111', baseAppearance, movedTransform, 2_000);
    expect(second.wasReconnect).toBe(true);
    expect(reg.size()).toBe(1);
    expect(reg.getSession('sess_user_1111')?.transform.x).toBe(5);
  });

  it('keeps avatar visible in DISCONNECTED_GRACE for under 10 minutes and restores cleanly on reopen', () => {
    const reg = new SessionRegistry(DEFAULT_SESSION_GRACE_MS); // 600,000ms
    const t0 = 1_000_000;
    reg.upsertActiveSession('sess_user_2222', baseAppearance, baseTransform, t0);

    const graced = reg.markDisconnected('sess_user_2222', t0 + 10_000);
    expect(graced?.status).toBe('DISCONNECTED_GRACE');
    expect(graced?.voiceState.publicMicEnabled).toBe(false);

    // Sweep at 9m 59s -> must NOT expire yet
    const earlySweep = reg.sweepExpiredSessions(t0 + 10_000 + 599_000);
    expect(earlySweep).toEqual([]);
    expect(reg.size()).toBe(1);

    // Reopen app before 10m expires -> resumes cleanly with zero duplicates
    const resumed = reg.upsertActiveSession('sess_user_2222', baseAppearance, baseTransform, t0 + 500_000);
    expect(resumed.wasReconnect).toBe(true);
    expect(resumed.session.status).toBe('ACTIVE');
    expect(resumed.session.disconnectedAt).toBeNull();
  });

  it('removes disconnected avatar immediately once 10 minutes (600,000 ms) elapse', () => {
    const reg = new SessionRegistry(600_000);
    const t0 = 5_000;
    reg.upsertActiveSession('sess_user_3333', baseAppearance, baseTransform, t0);
    reg.markDisconnected('sess_user_3333', 10_000);

    const expired = reg.sweepExpiredSessions(610_000); // exact 600,000 ms delta
    expect(expired).toEqual(['sess_user_3333']);
    expect(reg.size()).toBe(0);
    expect(reg.getSession('sess_user_3333')).toBeUndefined();
  });
});
