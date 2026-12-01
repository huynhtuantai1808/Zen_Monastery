import { describe, expect, it } from 'vitest';
import { MovementEventCoalescer } from '../../../src/community/domain/eventCoalescer';

describe('MovementEventCoalescer (US5 Kafka Batch Optimization)', () => {
  it('collapses rapid redundant movement updates per player to only the latest transform on flush', () => {
    const coalescer = new MovementEventCoalescer();
    const voiceState = { publicMicEnabled: false, activeDirectPeerId: null, isSpeaking: false };

    for (let step = 1; step <= 20; step++) {
      coalescer.enqueue({
        sessionId: 'sess_fast_walker',
        transform: { x: step * 0.5, y: 0.42, z: 10, yaw: 0, pose: 'STAND', isMoving: true },
        voiceState,
        status: 'ACTIVE',
        updatedAt: 1000 + step,
      });
    }

    coalescer.enqueue({
      sessionId: 'sess_other_monk',
      transform: { x: -4, y: 0.42, z: 22, yaw: 1.2, pose: 'SIT_EDGE', isMoving: false },
      voiceState,
      status: 'ACTIVE',
      updatedAt: 1025,
    });

    expect(coalescer.pendingCount()).toBe(2);

    const flushed = coalescer.flush();
    expect(flushed).toHaveLength(2);
    expect(coalescer.pendingCount()).toBe(0);

    const fastWalker = flushed.find((u) => u.sessionId === 'sess_fast_walker');
    expect(fastWalker?.transform.x).toBe(10); // 20 * 0.5 latest sample only
  });
});
