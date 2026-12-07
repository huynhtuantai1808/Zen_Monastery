import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  evaluateMobileLayoutProfile,
  resolveFullscreenStrategy,
  type FullscreenStrategy,
  type MobileLayoutProfile,
  type ViewportSnapshot,
} from '../canvas/domain/mobilePlayMode';

interface WebkitDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface WebkitElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

interface StandaloneNavigator extends Navigator {
  standalone?: boolean;
}

interface OrientationLockable {
  lock?: (orientation: 'landscape' | 'landscape-primary' | 'portrait' | 'any') => Promise<void>;
  unlock?: () => void;
}

export function isStandaloneDisplayMode(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const nav = navigator as StandaloneNavigator;
  if (nav.standalone === true) return true;
  if (typeof window.matchMedia === 'function') {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches
    );
  }
  return false;
}

export function isIosBrowserDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  return navigator.platform === 'MacIntel' && (navigator.maxTouchPoints ?? 0) > 1;
}

export function isFullscreenActive(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as WebkitDocument;
  return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
}

export function isFullscreenSupported(): boolean {
  if (typeof document === 'undefined') return false;
  const el = document.documentElement as WebkitElement | undefined;
  if (!el) return false;
  return Boolean(
    docSupportsFullscreen() &&
      (typeof el.requestFullscreen === 'function' ||
        typeof el.webkitRequestFullscreen === 'function')
  );
}

function docSupportsFullscreen(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as WebkitDocument;
  if ('fullscreenEnabled' in doc || 'webkitFullscreenEnabled' in doc) {
    return Boolean(doc.fullscreenEnabled || doc.webkitFullscreenEnabled);
  }
  return true;
}

export function getFullscreenStrategy(): FullscreenStrategy {
  return resolveFullscreenStrategy({
    isFullscreenApiSupported: isFullscreenSupported(),
    isStandalone: isStandaloneDisplayMode(),
    isIosDevice: isIosBrowserDevice(),
    isFullscreenActive: isFullscreenActive(),
  });
}

export async function enterFullscreenLandscape(): Promise<{
  fullscreenEntered: boolean;
  orientationLocked: boolean;
  strategy: FullscreenStrategy;
}> {
  const strategy = getFullscreenStrategy();
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return { fullscreenEntered: false, orientationLocked: false, strategy };
  }

  let fullscreenEntered = isFullscreenActive() || isStandaloneDisplayMode();
  const root = document.documentElement as WebkitElement;

  if (!fullscreenEntered && strategy === 'NATIVE_API' && root) {
    try {
      if (typeof root.requestFullscreen === 'function') {
        try {
          await root.requestFullscreen({ navigationUI: 'hide' });
        } catch {
          await root.requestFullscreen();
        }
        fullscreenEntered = isFullscreenActive();
      } else if (typeof root.webkitRequestFullscreen === 'function') {
        await root.webkitRequestFullscreen();
        fullscreenEntered = isFullscreenActive();
      }
    } catch {
      fullscreenEntered = isFullscreenActive();
    }
  }

  let orientationLocked = false;
  try {
    const orientation = window.screen?.orientation as OrientationLockable | undefined;
    if (orientation && typeof orientation.lock === 'function') {
      await orientation.lock('landscape');
      orientationLocked = true;
    }
  } catch {
    orientationLocked = false;
  }

  return { fullscreenEntered, orientationLocked, strategy };
}

export async function exitFullscreenAndUnlock(): Promise<void> {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  try {
    const doc = document as WebkitDocument;
    if (doc.fullscreenElement && typeof doc.exitFullscreen === 'function') {
      await doc.exitFullscreen();
    } else if (
      doc.webkitFullscreenElement &&
      typeof doc.webkitExitFullscreen === 'function'
    ) {
      await doc.webkitExitFullscreen();
    }
  } catch {
    // Ignore browser rejection when exiting fullscreen
  }

  try {
    const orientation = window.screen?.orientation as OrientationLockable | undefined;
    if (orientation && typeof orientation.unlock === 'function') {
      orientation.unlock();
    }
  } catch {
    // Ignore when orientation lock is unsupported
  }
}

export function readViewportSnapshot(): ViewportSnapshot {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      width: 1280,
      height: 720,
      isTouchDevice: false,
      isFullscreen: false,
    };
  }

  const width = window.visualViewport?.width || window.innerWidth;
  const height = window.visualViewport?.height || window.innerHeight;
  const coarseMedia =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const isTouchDevice = (navigator.maxTouchPoints ?? 0) > 0 || coarseMedia;

  return {
    width,
    height,
    isTouchDevice,
    isFullscreen: isFullscreenActive(),
    isStandalone: isStandaloneDisplayMode(),
  };
}

export function useMobilePlayMode() {
  const [dismissedRotatePrompt, setDismissedRotatePrompt] = useState<boolean>(false);
  const [dismissedFullscreenPill, setDismissedFullscreenPill] = useState<boolean>(false);
  const [hasUserExited, setHasUserExited] = useState<boolean>(false);
  const [snapshot, setSnapshot] = useState<ViewportSnapshot>(() => readViewportSnapshot());

  const syncLayout = useCallback(() => {
    setSnapshot(readViewportSnapshot());
  }, []);

  const profile: MobileLayoutProfile = useMemo(
    () => evaluateMobileLayoutProfile(snapshot, dismissedRotatePrompt),
    [snapshot, dismissedRotatePrompt]
  );

  const fullscreenStrategy: FullscreenStrategy = useMemo(
    () =>
      resolveFullscreenStrategy({
        isFullscreenApiSupported: isFullscreenSupported(),
        isStandalone: snapshot.isStandalone === true,
        isIosDevice: isIosBrowserDevice(),
        isFullscreenActive: snapshot.isFullscreen,
      }),
    [snapshot.isStandalone, snapshot.isFullscreen]
  );

  useEffect(() => {
    window.addEventListener('resize', syncLayout);
    window.addEventListener('orientationchange', syncLayout);
    document.addEventListener('fullscreenchange', syncLayout);
    document.addEventListener('webkitfullscreenchange', syncLayout);
    window.visualViewport?.addEventListener('resize', syncLayout);

    return () => {
      window.removeEventListener('resize', syncLayout);
      window.removeEventListener('orientationchange', syncLayout);
      document.removeEventListener('fullscreenchange', syncLayout);
      document.removeEventListener('webkitfullscreenchange', syncLayout);
      window.visualViewport?.removeEventListener('resize', syncLayout);
    };
  }, [syncLayout]);

  const requestEnterFullscreenLandscape = useCallback(async () => {
    setHasUserExited(false);
    const result = await enterFullscreenLandscape();
    syncLayout();
    return result;
  }, [syncLayout]);

  const requestExitFullscreen = useCallback(async () => {
    setHasUserExited(true);
    await exitFullscreenAndUnlock();
    syncLayout();
  }, [syncLayout]);

  return {
    profile,
    fullscreenStrategy,
    isFullscreen: snapshot.isFullscreen,
    isStandalone: snapshot.isStandalone === true,
    hasUserExited,
    setHasUserExited,
    dismissedRotatePrompt,
    dismissRotatePrompt: () => setDismissedRotatePrompt(true),
    dismissedFullscreenPill,
    dismissFullscreenPill: () => setDismissedFullscreenPill(true),
    requestEnterFullscreenLandscape,
    requestExitFullscreen,
    syncLayout,
  };
}
