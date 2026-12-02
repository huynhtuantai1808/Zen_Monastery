import { describe, it, expect } from 'vitest';
import {
  evaluateDistanceLod,
  shouldUpdateStep,
  selectVisibleRemoteSessionIds,
} from '../../../src/performance/domain/distanceLod';
import type { EphemeralPlayerSession } from '../../../src/community/domain/entities';

function makePeer(
  sessionId: string,
  x: number,
  z: number,
  isSpeaking = false
): EphemeralPlayerSession {
  return {
    sessionId,
    status: 'ACTIVE',
    appearance: {
      name: `Peer_${sessionId}`,
      gender: 'male',
      robeColor: 'lam',
      hairStyle: 'short',
      accessory: 'none',
    },
    transform: {
      x,
      y: 0.42,
      z,
      yaw: 0,
      pose: 'STAND',
      isMoving: false,
    },
    voiceState: {
      isMuted: false,
      isSpeaking,
      volume: 1,
    },
    lastHeartbeatAt: 1000,
    disconnectedAt: null,
  };
}

describe('distanceLod & remote avatar display budget (T013)', () => {
  it('computes distance strata, clamps invalid/negative inputs, and paces steps deterministically', () => {
    expect(shouldUpdateStep(0, 1)).toBe(true);
    expect(shouldUpdateStep(4, 2, 0)).toBe(true);
    expect(shouldUpdateStep(5, 2, 0)).toBe(false);
    expect(shouldUpdateStep(5, 2, 1)).toBe(true);
    expect(shouldUpdateStep(1, 0)).toBe(true);

    // Near range -> active stride 1
    expect(evaluateDistanceLod(10 * 10, 28, 58, 95, 1.0, 1)).toEqual({
      active: true,
      stride: 1,
    });
    // Mid range -> active stride 3 (scaled by strideScale=2 -> 6)
    expect(evaluateDistanceLod(40 * 40, 28, 58, 95, 1.0, 1)).toEqual({
      active: true,
      stride: 3,
    });
    expect(evaluateDistanceLod(40 * 40, 28, 58, 95, 1.0, 2)).toEqual({
      active: true,
      stride: 6,
    });
    // Beyond maxDist * distanceScale -> inactive
    expect(evaluateDistanceLod(60 * 60, 28, 58, 95, 0.55, 2).active).toBe(false);
    // Negative or NaN distance defaults safely without throwing
    expect(evaluateDistanceLod(Number.NaN, 28, 58, 95, 1.0, 1).active).toBe(false);
    expect(evaluateDistanceLod(-10, 28, 58, 95, 1.0, 1)).toEqual({
      active: true,
      stride: 1,
    });
  });

  it('selects visible remote peers by call/chat/speaking priority and proximity within maxVisible', () => {
    const players: Record<string, EphemeralPlayerSession> = {
      self: makePeer('self', 0, 0),
      near1: makePeer('near1', 2, 2),
      near2: makePeer('near2', 5, 1),
      mid1: makePeer('mid1', 15, 0),
      farSpeaking: makePeer('farSpeaking', 75, 75, true),
      farChat: makePeer('farChat', 80, 80, false),
      farCall: makePeer('farCall', 90, 90, false),
      farOther: makePeer('farOther', 95, 95, false),
    };

    const allowed = new Set<string>();
    selectVisibleRemoteSessionIds(
      players,
      'self',
      0,
      0,
      4,
      'farChat',
      'farCall',
      allowed
    );

    expect(allowed.size).toBe(4);
    expect(allowed.has('self')).toBe(false);
    // Priority peers kept despite farthest distance
    expect(allowed.has('farCall')).toBe(true);
    expect(allowed.has('farChat')).toBe(true);
    expect(allowed.has('farSpeaking')).toBe(true);
    // Remaining 1 slot goes to nearest peer
    expect(allowed.has('near1')).toBe(true);
    expect(allowed.has('farOther')).toBe(false);

    // Zero or negative maxVisible yields empty set cleanly
    selectVisibleRemoteSessionIds(players, 'self', 0, 0, 0, null, null, allowed);
    expect(allowed.size).toBe(0);
  });
});
