import {
  computeInitialLoadBudget,
  type InitialLoadBudget,
} from '../canvas/domain/initialLoadBudget';
import type { PerformanceQualityTier } from '../performance/domain/performanceProfile';

interface NetworkInformationLike {
  saveData?: boolean;
  effectiveType?: string;
}

interface NavigatorWithCapabilities extends Navigator {
  connection?: NetworkInformationLike;
  deviceMemory?: number;
}

export function getInitialLoadBudget(
  qualityTier: PerformanceQualityTier = 'BALANCED'
): InitialLoadBudget {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') {
    return computeInitialLoadBudget({ qualityTier });
  }

  const nav = navigator as NavigatorWithCapabilities;
  const coarseMedia =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const isTouchDevice = (nav.maxTouchPoints ?? 0) > 0 || coarseMedia;

  return computeInitialLoadBudget({
    saveData: nav.connection?.saveData,
    effectiveType: nav.connection?.effectiveType,
    isTouchDevice,
    deviceMemoryGb: nav.deviceMemory,
    hardwareConcurrency: nav.hardwareConcurrency,
    qualityTier,
  });
}
