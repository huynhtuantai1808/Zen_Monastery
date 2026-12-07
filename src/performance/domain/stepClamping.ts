export const MAX_SAFE_FRAME_DELTA_SEC = 0.05;

/**
 * Clamps frame delta time strictly to avoid NaN/Infinity/negative propagation
 * or physics tunneling spikes after tab resume (`FR-005`, `FR-009`).
 */
export function clampFrameDeltaSec(
  rawDeltaSec: number,
  maxDeltaSec: number = MAX_SAFE_FRAME_DELTA_SEC
): number {
  if (!Number.isFinite(rawDeltaSec) || rawDeltaSec <= 0) {
    return 0;
  }
  const safeMax =
    Number.isFinite(maxDeltaSec) && maxDeltaSec > 0
      ? maxDeltaSec
      : MAX_SAFE_FRAME_DELTA_SEC;
  return rawDeltaSec > safeMax ? safeMax : rawDeltaSec;
}

/**
 * Frame-pacing gate supporting 30 FPS battery/low-spec cap or 60 FPS standard ticks.
 * Uses a 4.8ms jitter allowance for 60Hz vsync intervals (`28.5ms` budget at 30 FPS)
 * so minor rAF scheduling variance never drops pacing from 30 FPS down to 20 FPS.
 */
export function shouldExecutePacedTick(
  elapsedSinceLastRenderMs: number,
  targetFps: 30 | 60
): boolean {
  if (!Number.isFinite(elapsedSinceLastRenderMs) || elapsedSinceLastRenderMs < 0) {
    return false;
  }
  if (targetFps === 60) {
    return true;
  }
  return elapsedSinceLastRenderMs >= 28.5;
}
