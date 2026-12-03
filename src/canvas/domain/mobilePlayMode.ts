export interface ViewportSnapshot {
  readonly width: number;
  readonly height: number;
  readonly isTouchDevice: boolean;
  readonly isFullscreen: boolean;
}

export interface MobileLayoutProfile {
  readonly width: number;
  readonly height: number;
  readonly isPhoneViewport: boolean;
  readonly isLandscape: boolean;
  readonly isCompactLandscape: boolean;
  readonly needsOrientationPrompt: boolean;
  readonly recommendFullscreen: boolean;
}

export interface BackNavigationContext {
  readonly isFullscreen: boolean;
  readonly historyLength: number;
  readonly hasReferrer: boolean;
}

export interface ExitActionPlan {
  readonly action: 'EXIT_FULLSCREEN' | 'HISTORY_BACK' | 'SHOW_EXITED_STANDBY';
  readonly shouldUnlockOrientation: boolean;
}

const MAX_PHONE_SHORT_EDGE_PX = 540;
const MAX_COMPACT_LANDSCAPE_HEIGHT_PX = 500;

function sanitizeDimension(raw: unknown, fallback: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) {
    return fallback;
  }
  return Math.round(raw);
}

/**
 * Computes mobile viewport classification cleanly from raw dimensions & input flags.
 * Uses short-edge detection so landscape phones (e.g. 844x390) remain classified as phones.
 */
export function evaluateMobileLayoutProfile(
  snapshot: ViewportSnapshot,
  dismissedRotatePrompt: boolean = false
): MobileLayoutProfile {
  const width = sanitizeDimension(snapshot.width, 1280);
  const height = sanitizeDimension(snapshot.height, 720);
  const shortEdge = Math.min(width, height);
  const isTouchDevice = Boolean(snapshot.isTouchDevice);
  const isFullscreen = Boolean(snapshot.isFullscreen);

  const isPhoneViewport =
    shortEdge <= MAX_PHONE_SHORT_EDGE_PX || (isTouchDevice && shortEdge <= 640);
  const isLandscape = width >= height;
  const isCompactLandscape = isLandscape && height <= MAX_COMPACT_LANDSCAPE_HEIGHT_PX;
  const needsOrientationPrompt =
    isPhoneViewport && !isLandscape && !dismissedRotatePrompt;
  const recommendFullscreen = isPhoneViewport && !isFullscreen;

  return {
    width,
    height,
    isPhoneViewport,
    isLandscape,
    isCompactLandscape,
    needsOrientationPrompt,
    recommendFullscreen,
  };
}

/**
 * Determines what the Back / Exit control should execute when tapped:
 * - First exits fullscreen + unlocks screen orientation when fullscreen is active.
 * - Navigates browser history back when non-fullscreen and a prior page exists.
 * - Falls back to an explicit calm standby screen when opened directly with no prior history.
 */
export function resolveBackButtonAction(context: BackNavigationContext): ExitActionPlan {
  if (context.isFullscreen) {
    return {
      action: 'EXIT_FULLSCREEN',
      shouldUnlockOrientation: true,
    };
  }

  const safeHistoryLen =
    typeof context.historyLength === 'number' && Number.isFinite(context.historyLength)
      ? context.historyLength
      : 1;

  if (safeHistoryLen > 1 || Boolean(context.hasReferrer)) {
    return {
      action: 'HISTORY_BACK',
      shouldUnlockOrientation: true,
    };
  }

  return {
    action: 'SHOW_EXITED_STANDBY',
    shouldUnlockOrientation: true,
  };
}
