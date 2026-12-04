export interface TourZonePoint {
  readonly x: number;
  readonly z: number;
}

export interface AutoTourStartInput {
  readonly currentIdx: number;
  readonly currentX: number;
  readonly currentZ: number;
  readonly zones: ReadonlyArray<TourZonePoint>;
  readonly arrivalSkipRadius?: number;
}

export interface AutoTourWaitInput {
  readonly isTourPlaying: boolean;
  readonly hasActiveTarget: boolean;
  readonly waitRemainingSec: number;
  readonly deltaSec: number;
  readonly currentIdx: number;
  readonly zoneCount: number;
}

export interface AutoTourWaitOutput {
  readonly nextWaitRemainingSec: number;
  readonly shouldAdvanceNextZone: boolean;
  readonly nextZoneIdx: number;
}

function sanitizeFinite(raw: unknown, fallback: number): number {
  return typeof raw === 'number' && Number.isFinite(raw) ? raw : fallback;
}

function normalizeZoneIndex(rawIdx: unknown, count: number): number {
  if (count <= 0) return 0;
  if (typeof rawIdx !== 'number' || !Number.isFinite(rawIdx)) return 0;
  const floored = Math.floor(rawIdx);
  return ((floored % count) + count) % count;
}

/**
 * Selects the zone index to walk toward when activating Auto-Tour.
 * If the character is already standing inside the current zone radius,
 * immediately targets the next scenic zone so clicking "Tự Động" begins moving right away.
 */
export function resolveAutoTourStartIndex(input: AutoTourStartInput): number {
  const count = input.zones.length;
  if (count === 0) return 0;

  const safeIdx = normalizeZoneIndex(input.currentIdx, count);
  if (count === 1) return 0;

  const skipRadius = Math.max(0.5, sanitizeFinite(input.arrivalSkipRadius, 2.8));
  const currentX = sanitizeFinite(input.currentX, 0);
  const currentZ = sanitizeFinite(input.currentZ, 0);
  const target = input.zones[safeIdx];
  const dist = Math.hypot(
    sanitizeFinite(target.x, 0) - currentX,
    sanitizeFinite(target.z, 0) - currentZ
  );

  return dist <= skipRadius ? (safeIdx + 1) % count : safeIdx;
}

/**
 * Advances Auto-Tour's contemplation wait timer using elapsed frame seconds (deltaSec),
 * ensuring consistent dwell duration regardless of 30 FPS SAVER vs 60 FPS HIGH pacing.
 */
export function stepAutoTourWaitTimer(input: AutoTourWaitInput): AutoTourWaitOutput {
  const safeCount = Math.max(0, Math.floor(sanitizeFinite(input.zoneCount, 0)));
  const safeIdx = normalizeZoneIndex(input.currentIdx, Math.max(1, safeCount));
  const safeWait = Math.max(0, sanitizeFinite(input.waitRemainingSec, 0));

  if (!input.isTourPlaying || input.hasActiveTarget || safeWait <= 0 || safeCount === 0) {
    return {
      nextWaitRemainingSec: safeWait,
      shouldAdvanceNextZone: false,
      nextZoneIdx: safeIdx,
    };
  }

  const dt = Math.max(0, Math.min(0.25, sanitizeFinite(input.deltaSec, 0.016)));
  const nextWait = safeWait - dt;
  if (nextWait <= 0) {
    return {
      nextWaitRemainingSec: 0,
      shouldAdvanceNextZone: true,
      nextZoneIdx: (safeIdx + 1) % safeCount,
    };
  }

  return {
    nextWaitRemainingSec: nextWait,
    shouldAdvanceNextZone: false,
    nextZoneIdx: safeIdx,
  };
}
