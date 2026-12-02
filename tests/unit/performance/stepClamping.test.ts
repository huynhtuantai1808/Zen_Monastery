import { describe, it, expect } from 'vitest';
import {
  MAX_SAFE_FRAME_DELTA_SEC,
  clampFrameDeltaSec,
  shouldExecutePacedTick,
} from '../../../src/performance/domain/stepClamping';

describe('stepClamping domain (T004)', () => {
  it('rejects non-finite and negative deltas and clamps large tab-resume spikes', () => {
    expect(clampFrameDeltaSec(Number.NaN)).toBe(0);
    expect(clampFrameDeltaSec(Number.POSITIVE_INFINITY)).toBe(0);
    expect(clampFrameDeltaSec(Number.NEGATIVE_INFINITY)).toBe(0);
    expect(clampFrameDeltaSec(-0.25)).toBe(0);
    expect(clampFrameDeltaSec(0.016)).toBeCloseTo(0.016, 6);
    expect(clampFrameDeltaSec(12.5)).toBe(MAX_SAFE_FRAME_DELTA_SEC);
    expect(clampFrameDeltaSec(0.2, 0.08)).toBe(0.08);
    // Invalid maxDelta falls back cleanly
    expect(clampFrameDeltaSec(1.0, Number.NaN)).toBe(MAX_SAFE_FRAME_DELTA_SEC);
  });

  it('gates 30 FPS vs 60 FPS pacing safely', () => {
    // 60 FPS allows standard ~16.6ms vsync intervals and short jitters
    expect(shouldExecutePacedTick(16.6, 60)).toBe(true);
    expect(shouldExecutePacedTick(12.0, 60)).toBe(true);
    // 30 FPS skips 16ms half-frames (~31.5ms budget with 1.5ms jitter tolerance)
    expect(shouldExecutePacedTick(16.6, 30)).toBe(false);
    expect(shouldExecutePacedTick(33.3, 30)).toBe(true);
    expect(shouldExecutePacedTick(31.5, 30)).toBe(true);
    expect(shouldExecutePacedTick(Number.NaN, 30)).toBe(false);
    expect(shouldExecutePacedTick(-5, 60)).toBe(false);
  });
});
