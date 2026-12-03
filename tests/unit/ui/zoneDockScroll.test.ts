import { describe, it, expect } from 'vitest';
import {
  DRAG_CLICK_THRESHOLD_PX,
  clampDockScrollLeft,
  computeDockScrollEdges,
  computeNextStepScrollLeft,
  isHorizontalDragGesture,
} from '../../../src/canvas/domain/zoneDockScroll';

describe('zoneDockScroll pure domain helpers (T023)', () => {
  it('distinguishes horizontal drag gestures from tap/click cleanly', () => {
    expect(DRAG_CLICK_THRESHOLD_PX).toBe(6);
    expect(isHorizontalDragGesture(0)).toBe(false);
    expect(isHorizontalDragGesture(5.9)).toBe(false);
    expect(isHorizontalDragGesture(-5.9)).toBe(false);
    expect(isHorizontalDragGesture(6)).toBe(true);
    expect(isHorizontalDragGesture(-18)).toBe(true);
    expect(isHorizontalDragGesture(Number.NaN)).toBe(false);
    expect(isHorizontalDragGesture(Number.POSITIVE_INFINITY)).toBe(false);
  });

  it('clamps scroll offset strictly within [0, maxScroll] and computes edge visibility', () => {
    expect(clampDockScrollLeft(-50, 1200, 400)).toBe(0);
    expect(clampDockScrollLeft(250, 1200, 400)).toBe(250);
    expect(clampDockScrollLeft(9999, 1200, 400)).toBe(800);
    expect(clampDockScrollLeft(Number.NaN, 1200, 400)).toBe(0);
    expect(clampDockScrollLeft(100, 300, 500)).toBe(0);

    expect(computeDockScrollEdges(0, 1200, 400)).toEqual({
      canScrollLeft: false,
      canScrollRight: true,
      maxScroll: 800,
    });
    expect(computeDockScrollEdges(300, 1200, 400)).toEqual({
      canScrollLeft: true,
      canScrollRight: true,
      maxScroll: 800,
    });
    expect(computeDockScrollEdges(799, 1200, 400)).toEqual({
      canScrollLeft: true,
      canScrollRight: false,
      maxScroll: 800,
    });
    expect(computeDockScrollEdges(0, 400, 400)).toEqual({
      canScrollLeft: false,
      canScrollRight: false,
      maxScroll: 0,
    });
  });

  it('steps left and right within safe bounds', () => {
    expect(computeNextStepScrollLeft(400, -1, 240, 1200, 400)).toBe(160);
    expect(computeNextStepScrollLeft(100, -1, 240, 1200, 400)).toBe(0);
    expect(computeNextStepScrollLeft(400, 1, 240, 1200, 400)).toBe(640);
    expect(computeNextStepScrollLeft(700, 1, 240, 1200, 400)).toBe(800);
    expect(computeNextStepScrollLeft(100, 1, Number.NaN, 1200, 400)).toBe(100);
  });
});
