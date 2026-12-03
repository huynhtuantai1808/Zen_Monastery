import type { PerformanceQualityTier } from '../../performance/domain/performanceProfile';

export interface InitialLoadSignals {
  readonly saveData?: boolean;
  readonly effectiveType?: string;
  readonly isTouchDevice?: boolean;
  readonly deviceMemoryGb?: number;
  readonly hardwareConcurrency?: number;
  readonly qualityTier?: PerformanceQualityTier;
}

export interface InitialLoadBudget {
  readonly deferBgmUntilGesture: true;
  readonly allowBgmAutoStartOnGesture: boolean;
  readonly preloadVoiceOnBoot: false;
  readonly loadExternalMapleGltf: boolean;
  readonly deferSecondaryGltfMs: number;
  readonly deferCommunityConnectMs: number;
}

function sanitizeFinitePositive(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return fallback;
  }
  return value;
}

/**
 * Computes conservative first-visit network & CPU resource budgets so initial page load
 * avoids downloading multi-megabyte BGM/voice audio and heavy secondary GLTF models eagerly.
 */
export function computeInitialLoadBudget(signals: InitialLoadSignals = {}): InitialLoadBudget {
  const saveData = Boolean(signals.saveData);
  const effectiveType =
    typeof signals.effectiveType === 'string'
      ? signals.effectiveType.trim().toLowerCase()
      : '';
  const isSlowNetwork =
    saveData || effectiveType === 'slow-2g' || effectiveType === '2g' || effectiveType === '3g';
  const isVerySlowNetwork = saveData || effectiveType === 'slow-2g' || effectiveType === '2g';

  const isTouchDevice = Boolean(signals.isTouchDevice);
  const deviceMemoryGb = sanitizeFinitePositive(signals.deviceMemoryGb, 8);
  const hardwareConcurrency = sanitizeFinitePositive(signals.hardwareConcurrency, 8);
  const qualityTier: PerformanceQualityTier =
    signals.qualityTier === 'SAVER' ||
    signals.qualityTier === 'BALANCED' ||
    signals.qualityTier === 'HIGH'
      ? signals.qualityTier
      : 'BALANCED';

  const isConstrainedHardware =
    qualityTier === 'SAVER' ||
    (isTouchDevice && (deviceMemoryGb <= 4 || hardwareConcurrency <= 4));

  const loadExternalMapleGltf = !isVerySlowNetwork && !isConstrainedHardware;

  const deferSecondaryGltfMs = isSlowNetwork ? 1500 : isTouchDevice ? 600 : 180;
  const deferCommunityConnectMs = isSlowNetwork ? 1500 : isTouchDevice ? 600 : 250;

  return {
    deferBgmUntilGesture: true,
    allowBgmAutoStartOnGesture: !isVerySlowNetwork,
    preloadVoiceOnBoot: false,
    loadExternalMapleGltf,
    deferSecondaryGltfMs,
    deferCommunityConnectMs,
  };
}
