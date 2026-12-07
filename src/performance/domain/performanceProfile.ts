export type PerformanceQualityTier = 'SAVER' | 'BALANCED' | 'HIGH';
export type LegacyGraphicsQuality = 'LOW' | 'HIGH';

export interface PerformanceSettings {
  quality: PerformanceQualityTier;
  autoScale: boolean;
  liteUi: boolean;
  targetFps: 30 | 60;
}

export interface PerformanceProfile {
  readonly tier: PerformanceQualityTier;
  readonly renderScaleCap: number;
  readonly shadowsEnabled: boolean;
  readonly shadowMapSize: 512 | 1024;
  readonly particleDensity: number;
  readonly detailDistanceScale: number;
  readonly farClipDistance: number;
  readonly maxRemoteAvatars: number;
  readonly remoteUpdateStride: 1 | 2 | 3;
  readonly npcUpdateStrideScale: 1 | 2 | 3;
  readonly liteUi: boolean;
  readonly targetFps: 30 | 60;
  readonly useLightweightTrees: boolean;
}

export interface HardwareCapabilitySignals {
  hardwareConcurrency?: number;
  deviceMemoryGb?: number;
  viewportWidth?: number;
  devicePixelRatio?: number;
  isTouchDevice?: boolean;
  prefersReducedMotion?: boolean;
}

const PRESET_PROFILES: Record<PerformanceQualityTier, PerformanceProfile> = {
  SAVER: Object.freeze({
    tier: 'SAVER',
    renderScaleCap: 0.9,
    shadowsEnabled: false,
    shadowMapSize: 512,
    particleDensity: 0.35,
    detailDistanceScale: 0.55,
    farClipDistance: 320,
    maxRemoteAvatars: 6,
    remoteUpdateStride: 2,
    npcUpdateStrideScale: 2,
    liteUi: true,
    targetFps: 60,
    useLightweightTrees: true,
  }),
  BALANCED: Object.freeze({
    tier: 'BALANCED',
    renderScaleCap: 1.0,
    shadowsEnabled: false,
    shadowMapSize: 512,
    particleDensity: 0.65,
    detailDistanceScale: 0.8,
    farClipDistance: 460,
    maxRemoteAvatars: 12,
    remoteUpdateStride: 1,
    npcUpdateStrideScale: 1,
    liteUi: false,
    targetFps: 60,
    useLightweightTrees: false,
  }),
  HIGH: Object.freeze({
    tier: 'HIGH',
    renderScaleCap: 1.25,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    particleDensity: 1.0,
    detailDistanceScale: 1.0,
    farClipDistance: 650,
    maxRemoteAvatars: 24,
    remoteUpdateStride: 1,
    npcUpdateStrideScale: 1,
    liteUi: false,
    targetFps: 60,
    useLightweightTrees: false,
  }),
};

function clampFinite(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

export function normalizeQualityTier(
  input: unknown,
  fallback: PerformanceQualityTier = 'SAVER'
): PerformanceQualityTier {
  if (input === 'SAVER' || input === 'BALANCED' || input === 'HIGH') {
    return input;
  }
  if (input === 'LOW') {
    return 'SAVER';
  }
  return fallback;
}

export function toLegacyGraphicsQuality(tier: PerformanceQualityTier): LegacyGraphicsQuality {
  return tier === 'SAVER' ? 'LOW' : 'HIGH';
}

export function getPresetDefaultSettings(tier: PerformanceQualityTier): PerformanceSettings {
  const preset = PRESET_PROFILES[tier];
  return {
    quality: preset.tier,
    autoScale: true,
    liteUi: preset.liteUi,
    targetFps: preset.targetFps,
  };
}

export function resolvePerformanceProfile(settings: PerformanceSettings): PerformanceProfile {
  const tier = normalizeQualityTier(settings?.quality, 'SAVER');
  const base = PRESET_PROFILES[tier];
  const liteUi = typeof settings?.liteUi === 'boolean' ? settings.liteUi : base.liteUi;
  const targetFps: 30 | 60 =
    settings?.targetFps === 30 || settings?.targetFps === 60 ? settings.targetFps : base.targetFps;

  return {
    tier: base.tier,
    renderScaleCap: clampFinite(base.renderScaleCap, 0.65, 1.5, 0.9),
    shadowsEnabled: base.shadowsEnabled,
    shadowMapSize: base.shadowMapSize,
    particleDensity: clampFinite(base.particleDensity, 0.2, 1.0, 0.35),
    detailDistanceScale: clampFinite(base.detailDistanceScale, 0.4, 1.2, 0.55),
    farClipDistance: clampFinite(base.farClipDistance, 260, 650, 320),
    maxRemoteAvatars: Math.round(clampFinite(base.maxRemoteAvatars, 2, 40, 6)),
    remoteUpdateStride: base.remoteUpdateStride,
    npcUpdateStrideScale: base.npcUpdateStrideScale,
    liteUi,
    targetFps,
    useLightweightTrees: base.useLightweightTrees,
  };
}

export function sanitizePerformanceSettings(
  raw: unknown,
  legacyGraphicsQuality?: unknown,
  fallbackTier: PerformanceQualityTier = 'SAVER'
): PerformanceSettings {
  const legacyTier = normalizeQualityTier(legacyGraphicsQuality, fallbackTier);
  const record =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : null;

  const quality = record
    ? normalizeQualityTier(record.quality, legacyTier)
    : legacyTier;
  const base = PRESET_PROFILES[quality];

  const autoScale =
    record && typeof record.autoScale === 'boolean' ? record.autoScale : true;
  const liteUi =
    record && typeof record.liteUi === 'boolean' ? record.liteUi : base.liteUi;
  const targetFps: 30 | 60 =
    record && (record.targetFps === 30 || record.targetFps === 60)
      ? record.targetFps
      : base.targetFps;

  return {
    quality,
    autoScale,
    liteUi,
    targetFps,
  };
}

export function detectInitialPerformanceSettings(
  signals?: HardwareCapabilitySignals
): PerformanceSettings {
  if (!signals || typeof signals !== 'object') {
    return getPresetDefaultSettings('SAVER');
  }

  if (signals.prefersReducedMotion === true) {
    return {
      ...getPresetDefaultSettings('SAVER'),
      targetFps: 30,
    };
  }

  if (signals.isTouchDevice === true) {
    return getPresetDefaultSettings('SAVER');
  }

  const hasValidViewport =
    typeof signals.viewportWidth === 'number' &&
    Number.isFinite(signals.viewportWidth) &&
    signals.viewportWidth > 0;
  if (hasValidViewport && signals.viewportWidth! < 768) {
    return getPresetDefaultSettings('SAVER');
  }

  const hasValidCores =
    typeof signals.hardwareConcurrency === 'number' &&
    Number.isFinite(signals.hardwareConcurrency) &&
    signals.hardwareConcurrency > 0;
  const hasValidMem =
    typeof signals.deviceMemoryGb === 'number' &&
    Number.isFinite(signals.deviceMemoryGb) &&
    signals.deviceMemoryGb > 0;

  if (!hasValidCores && !hasValidMem) {
    return getPresetDefaultSettings('SAVER');
  }

  const cores = hasValidCores ? clampFinite(signals.hardwareConcurrency!, 1, 128, 2) : 4;
  const mem = hasValidMem ? clampFinite(signals.deviceMemoryGb!, 0.25, 256, 4) : 4;

  if (cores <= 4 || mem <= 4) {
    return getPresetDefaultSettings('SAVER');
  }

  return getPresetDefaultSettings('BALANCED');
}
