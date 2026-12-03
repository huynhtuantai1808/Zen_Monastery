import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  evaluateMobileLayoutProfile,
  type MobileLayoutProfile,
  type ViewportSnapshot,
} from '../canvas/domain/mobilePlayMode';

interface WebkitDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface WebkitElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

interface OrientationLockable {
  lock?: (orientation: 'landscape' | 'landscape-primary' | 'portrait' | 'any') => Promise<void>;
  unlock?: () => void;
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
  if ('fullscreenEnabled' in document) {
    return Boolean(document.fullscreenEnabled);
  }
  return true;
}

export async function enterFullscreenLandscape(): Promise<{
  fullscreenEntered: boolean;
  orientationLocked: boolean;
}> {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return { fullscreenEntered: false, orientationLocked: false };
  }

  let fullscreenEntered = isFullscreenActive();
  const root = document.documentElement as WebkitElement;

  if (!fullscreenEntered && root) {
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

  return { fullscreenEntered, orientationLocked };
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
  };
}

export function useMobilePlayMode() {
  const [dismissedRotatePrompt, setDismissedRotatePrompt] = useState<boolean>(false);
  const [hasUserExited, setHasUserExited] = useState<boolean>(false);
  const [snapshot, setSnapshot] = useState<ViewportSnapshot>(() => readViewportSnapshot());

  const syncLayout = useCallback(() => {
    setSnapshot(readViewportSnapshot());
  }, []);

  const profile: MobileLayoutProfile = useMemo(
    () => evaluateMobileLayoutProfile(snapshot, dismissedRotatePrompt),
    [snapshot, dismissedRotatePrompt]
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
    isFullscreen: snapshot.isFullscreen,
    hasUserExited,
    setHasUserExited,
    dismissedRotatePrompt,
    dismissRotatePrompt: () => setDismissedRotatePrompt(true),
    requestEnterFullscreenLandscape,
    requestExitFullscreen,
    syncLayout,
  };
}
