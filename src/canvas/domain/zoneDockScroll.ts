export const DRAG_CLICK_THRESHOLD_PX = 6;

export interface DockScrollEdges {
  readonly canScrollLeft: boolean;
  readonly canScrollRight: boolean;
  readonly maxScroll: number;
}

export function isHorizontalDragGesture(deltaX: number): boolean {
  if (!Number.isFinite(deltaX)) return false;
  return Math.abs(deltaX) >= DRAG_CLICK_THRESHOLD_PX;
}

export function clampDockScrollLeft(
  scrollLeft: number,
  scrollWidth: number,
  clientWidth: number
): number {
  if (!Number.isFinite(scrollWidth) || !Number.isFinite(clientWidth)) {
    return 0;
  }
  const maxScroll = Math.max(0, scrollWidth - clientWidth);
  if (!Number.isFinite(scrollLeft) || scrollLeft <= 0) {
    return 0;
  }
  return scrollLeft > maxScroll ? maxScroll : scrollLeft;
}

export function computeDockScrollEdges(
  scrollLeft: number,
  scrollWidth: number,
  clientWidth: number
): DockScrollEdges {
  const maxScroll =
    Number.isFinite(scrollWidth) && Number.isFinite(clientWidth)
      ? Math.max(0, scrollWidth - clientWidth)
      : 0;
  const clamped = clampDockScrollLeft(scrollLeft, scrollWidth, clientWidth);
  return {
    canScrollLeft: clamped > 2,
    canScrollRight: maxScroll - clamped > 2,
    maxScroll,
  };
}

export function computeNextStepScrollLeft(
  currentLeft: number,
  direction: -1 | 1,
  stepPx: number,
  scrollWidth: number,
  clientWidth: number
): number {
  const safeCurrent = clampDockScrollLeft(currentLeft, scrollWidth, clientWidth);
  if (!Number.isFinite(stepPx) || stepPx <= 0) {
    return safeCurrent;
  }
  return clampDockScrollLeft(safeCurrent + direction * stepPx, scrollWidth, clientWidth);
}
