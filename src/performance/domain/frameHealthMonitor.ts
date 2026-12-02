import type { PerformanceQualityTier } from './performanceProfile';

export interface FrameHealthDecision {
  downgraded: boolean;
  nextTier: PerformanceQualityTier | null;
  rollingFps: number;
}

export interface FrameHealthMonitor {
  reset(nowMs: number): void;
  recordFrame(
    frameDurationMs: number,
    nowMs: number,
    currentTier: PerformanceQualityTier,
    autoScaleEnabled: boolean
  ): FrameHealthDecision;
  getRollingFps(): number;
}

const WINDOW_SIZE = 60;
const WARMUP_MS = 5000;
const SUSTAINED_DROP_MS = 4000;
const COOLDOWN_MS = 20000;
const LOW_FPS_THRESHOLD = 24;
const MIN_SAMPLES_BEFORE_CHECK = 15;

export function createFrameHealthMonitor(startMs: number = 0): FrameHealthMonitor {
  const samples = new Float64Array(WINDOW_SIZE);
  let head = 0;
  let count = 0;
  let runningSumMs = 0;
  let startedAtMs = Number.isFinite(startMs) ? startMs : 0;
  let lastScaleDownAtMs = -COOLDOWN_MS;
  let belowThresholdSinceMs: number | null = null;

  // Single pre-allocated decision object reused across all ticks (Zero-Allocation)
  const scratchDecision: FrameHealthDecision = {
    downgraded: false,
    nextTier: null,
    rollingFps: 60,
  };

  const getRollingFps = (): number => {
    if (count === 0 || runningSumMs <= 0) return 60;
    return (count * 1000) / runningSumMs;
  };

  const resetWindow = (nowMs: number) => {
    head = 0;
    count = 0;
    runningSumMs = 0;
    belowThresholdSinceMs = null;
    if (Number.isFinite(nowMs)) {
      startedAtMs = nowMs;
    }
  };

  return {
    reset(nowMs: number) {
      resetWindow(nowMs);
    },

    getRollingFps,

    recordFrame(
      frameDurationMs: number,
      nowMs: number,
      currentTier: PerformanceQualityTier,
      autoScaleEnabled: boolean
    ): FrameHealthDecision {
      scratchDecision.downgraded = false;
      scratchDecision.nextTier = null;

      if (
        !Number.isFinite(frameDurationMs) ||
        frameDurationMs <= 0 ||
        frameDurationMs > 5000
      ) {
        scratchDecision.rollingFps = getRollingFps();
        return scratchDecision;
      }

      if (count === WINDOW_SIZE) {
        runningSumMs -= samples[head];
      } else {
        count++;
      }
      samples[head] = frameDurationMs;
      runningSumMs += frameDurationMs;
      head = (head + 1) % WINDOW_SIZE;

      const fps = getRollingFps();
      scratchDecision.rollingFps = fps;

      if (
        !autoScaleEnabled ||
        currentTier === 'SAVER' ||
        count < MIN_SAMPLES_BEFORE_CHECK ||
        !Number.isFinite(nowMs) ||
        nowMs - startedAtMs < WARMUP_MS
      ) {
        belowThresholdSinceMs = null;
        return scratchDecision;
      }

      if (fps < LOW_FPS_THRESHOLD) {
        if (belowThresholdSinceMs === null) {
          belowThresholdSinceMs = nowMs;
        } else if (
          nowMs - belowThresholdSinceMs >= SUSTAINED_DROP_MS &&
          nowMs - lastScaleDownAtMs >= COOLDOWN_MS
        ) {
          const nextTier: PerformanceQualityTier =
            currentTier === 'HIGH' ? 'BALANCED' : 'SAVER';
          lastScaleDownAtMs = nowMs;
          // Clear sliding sample buffer without pushing warmup back 5s; cooldown governs next check
          head = 0;
          count = 0;
          runningSumMs = 0;
          belowThresholdSinceMs = null;

          scratchDecision.downgraded = true;
          scratchDecision.nextTier = nextTier;
        }
      } else {
        belowThresholdSinceMs = null;
      }

      return scratchDecision;
    },
  };
}
