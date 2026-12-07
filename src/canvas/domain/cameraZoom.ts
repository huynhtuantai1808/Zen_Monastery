export const MIN_CAMERA_DISTANCE = 3.5;
export const MAX_CAMERA_DISTANCE = 30.0;
export const DEFAULT_CAMERA_DISTANCE = 6.5;
export const DEFAULT_RAINY_DAYS_CAMERA_DISTANCE = 14.0;

export interface PinchZoomInput {
  readonly currentDistance: number;
  readonly prevSpanPx: number;
  readonly nextSpanPx: number;
  readonly sensitivity?: number;
}

/**
 * Clamps and validates a raw camera orbit distance into safe playable bounds.
 */
export function clampCameraDistance(rawDistance: unknown): number {
  if (typeof rawDistance !== 'number' || !Number.isFinite(rawDistance) || rawDistance <= 0) {
    return DEFAULT_CAMERA_DISTANCE;
  }
  return Math.max(MIN_CAMERA_DISTANCE, Math.min(MAX_CAMERA_DISTANCE, rawDistance));
}

/**
 * Safely computes Euclidean distance between two touch points in pixels.
 */
export function computeTouchSpanPx(dx: number, dy: number): number {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) {
    return 0;
  }
  return Math.hypot(dx, dy);
}

/**
 * Computes the next camera distance from a 2-finger touch pinch gesture:
 * - Spreading fingers apart (nextSpanPx > prevSpanPx) zooms IN (smaller distance).
 * - Pinching fingers together (nextSpanPx < prevSpanPx) zooms OUT (larger distance).
 * - Guards against malformed/zero spans and caps single-step ratio spikes.
 */
export function computePinchCameraDistance(input: PinchZoomInput | null | undefined): number {
  const safeDist = clampCameraDistance(input?.currentDistance);
  if (!input) {
    return safeDist;
  }

  const prevSpan = input.prevSpanPx;
  const nextSpan = input.nextSpanPx;
  if (
    typeof prevSpan !== 'number' ||
    typeof nextSpan !== 'number' ||
    !Number.isFinite(prevSpan) ||
    !Number.isFinite(nextSpan) ||
    prevSpan <= 0 ||
    nextSpan <= 0
  ) {
    return safeDist;
  }

  const rawSensitivity = input.sensitivity;
  const sensitivity =
    typeof rawSensitivity === 'number' && Number.isFinite(rawSensitivity)
      ? Math.max(0.2, Math.min(3.0, rawSensitivity))
      : 1.0;

  const rawRatioDelta = (prevSpan / nextSpan - 1) * sensitivity;
  const boundedDelta = Math.max(-0.35, Math.min(0.35, rawRatioDelta));
  return clampCameraDistance(safeDist * (1 + boundedDelta));
}
