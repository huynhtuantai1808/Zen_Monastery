export interface ViewportSnapshot {
  readonly width: number;
  readonly height: number;
  readonly isTouchDevice: boolean;
  readonly isFullscreen: boolean;
  readonly isStandalone?: boolean;
}

export interface MobileLayoutProfile {
  readonly width: number;
  readonly height: number;
  readonly isPhoneViewport: boolean;
  readonly isLandscape: boolean;
  readonly isCompactLandscape: boolean;
  readonly needsOrientationPrompt: boolean;
  readonly recommendFullscreen: boolean;
  readonly isStandalone: boolean;
}

export type FullscreenStrategy =
  | 'ALREADY_STANDALONE'
  | 'NATIVE_API'
  | 'IOS_HOME_SCREEN'
  | 'UNSUPPORTED';

export interface FullscreenCapabilityInput {
  readonly isFullscreenApiSupported: boolean;
  readonly isStandalone: boolean;
  readonly isIosDevice: boolean;
  readonly isFullscreenActive?: boolean;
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

export interface AutoFullscreenRetryContext {
  readonly isPhoneViewport: boolean;
  readonly isLandscape: boolean;
  readonly hasUserExited: boolean;
  readonly isFullscreen: boolean;
  readonly isStandalone: boolean;
  readonly isExitedStandby: boolean;
  readonly strategy: FullscreenStrategy;
}

export type FullscreenTriggerAction =
  | 'EXIT_NATIVE_FULLSCREEN'
  | 'ENTER_NATIVE_FULLSCREEN'
  | 'TOGGLE_IN_APP_IMMERSIVE';

export interface FullscreenTriggerInput {
  readonly isFullscreenActive: boolean;
  readonly strategy: FullscreenStrategy;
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
  const isStandalone = snapshot.isStandalone === true;
  const isFullscreen = Boolean(snapshot.isFullscreen) || isStandalone;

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
    isStandalone,
  };
}

/**
 * Classifies how fullscreen / landscape entry should behave on the current device browser:
 * - ALREADY_STANDALONE: already launched from Home Screen / standalone / active fullscreen.
 * - NATIVE_API: supports standard requestFullscreen (Android Chrome, Desktop, etc.).
 * - IOS_HOME_SCREEN: iOS Safari / Chrome WebKit lacks DOM fullscreen + orientation.lock,
 *   requiring Home-Screen PWA install or manual device rotation guidance.
 * - UNSUPPORTED: browser exposes neither Fullscreen API nor iOS install path.
 */
export function resolveFullscreenStrategy(
  input: FullscreenCapabilityInput | null | undefined
): FullscreenStrategy {
  const isStandalone = input?.isStandalone === true;
  const isFullscreenActive = input?.isFullscreenActive === true;
  if (isStandalone || isFullscreenActive) {
    return 'ALREADY_STANDALONE';
  }
  if (input?.isFullscreenApiSupported === true) {
    return 'NATIVE_API';
  }
  if (input?.isIosDevice === true) {
    return 'IOS_HOME_SCREEN';
  }
  return 'UNSUPPORTED';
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

/**
 * Determines whether valid gesture listeners (click / touchend) should attempt
 * automatic native fullscreen + landscape lock without fighting an explicit user exit.
 */
export function shouldAttemptGestureFullscreen(
  context: AutoFullscreenRetryContext | null | undefined
): boolean {
  if (!context) return false;
  if (context.isPhoneViewport !== true) return false;
  if (context.strategy !== 'NATIVE_API') return false;
  if (context.hasUserExited === true) return false;
  if (context.isFullscreen === true) return false;
  if (context.isStandalone === true) return false;
  if (context.isExitedStandby === true) return false;
  return true;
}

/**
 * Resolves what tapping a fullscreen toggle control should do on the current browser:
 * - Exit native fullscreen if currently active.
 * - Request native OS fullscreen if supported.
 * - Toggle In-App Immersive Cinema Mode when browser tabs block native OS fullscreen (e.g. iOS).
 */
export function resolveFullscreenTriggerAction(
  input: FullscreenTriggerInput | null | undefined
): FullscreenTriggerAction {
  if (input?.isFullscreenActive === true) {
    return 'EXIT_NATIVE_FULLSCREEN';
  }
  if (input?.strategy === 'NATIVE_API') {
    return 'ENTER_NATIVE_FULLSCREEN';
  }
  return 'TOGGLE_IN_APP_IMMERSIVE';
}
