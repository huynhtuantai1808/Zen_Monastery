export interface CommunityChatLayoutInput {
  readonly viewportWidth: number;
  readonly viewportHeight: number;
  readonly isCompactLandscape: boolean;
  readonly hasDirectPanel: boolean;
  readonly hasPublicPanel: boolean;
}

export interface CommunityChatLayoutPlan {
  readonly panelWidthPx: number;
  readonly directPanelWidthPx: number;
  readonly publicBodyMaxHeightPx: number;
  readonly directBodyMaxHeightPx: number;
  readonly stackMaxHeightPx: number;
}

function sanitizeDimension(raw: unknown, fallback: number, min: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= 0) {
    return fallback;
  }
  return Math.max(min, Math.floor(raw));
}

/**
 * Pure responsive layout calculator for CommunityDockHUD and DirectChatPanel.
 * Prevents stacked panels from clipping off the viewport edges or cramping message corners.
 */
export function computeCommunityChatLayout(
  input: CommunityChatLayoutInput
): CommunityChatLayoutPlan {
  const viewportWidth = sanitizeDimension(input.viewportWidth, 1280, 280);
  const viewportHeight = sanitizeDimension(input.viewportHeight, 720, 260);
  const maxSafeWidth = Math.max(256, viewportWidth - 20);

  const isWideViewport = viewportWidth >= 640;
  const panelWidthPx = Math.min(isWideViewport ? 384 : 336, maxSafeWidth);
  const directPanelWidthPx = Math.min(isWideViewport ? 360 : 328, maxSafeWidth);

  const reservedVerticalPx = input.isCompactLandscape ? 88 : 138;
  const stackMaxHeightPx = Math.max(180, viewportHeight - reservedVerticalPx);

  const bothOpen = input.hasDirectPanel && input.hasPublicPanel;

  if (bothOpen) {
    // Each panel has ~98px header+footer chrome + 8px vertical gap between stacked cards
    const availableBodyPool = Math.max(120, stackMaxHeightPx - 208);
    const splitMax = input.isCompactLandscape ? 140 : 196;
    const perPanelHeight = Math.max(68, Math.min(splitMax, Math.floor(availableBodyPool / 2)));

    return {
      panelWidthPx,
      directPanelWidthPx,
      publicBodyMaxHeightPx: perPanelHeight,
      directBodyMaxHeightPx: perPanelHeight,
      stackMaxHeightPx,
    };
  }

  const singleChromePx = 104;
  const singleCapPx = input.isCompactLandscape ? 185 : 232;
  const singleBodyHeight = Math.max(
    84,
    Math.min(singleCapPx, stackMaxHeightPx - singleChromePx)
  );

  return {
    panelWidthPx,
    directPanelWidthPx,
    publicBodyMaxHeightPx: singleBodyHeight,
    directBodyMaxHeightPx: singleBodyHeight,
    stackMaxHeightPx,
  };
}
