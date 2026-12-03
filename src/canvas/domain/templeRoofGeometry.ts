export interface RectangularRoofInput {
  readonly width: number;
  readonly depth: number;
  readonly riseHeight: number;
  readonly cornerLift?: number;
}

export interface RectangularRoofMetrics {
  readonly width: number;
  readonly depth: number;
  readonly halfWidth: number;
  readonly halfDepth: number;
  readonly riseHeight: number;
  readonly ridgeHalfX: number;
  readonly ridgeHalfZ: number;
  readonly ridgeAxis: 'X' | 'Z' | 'POINT';
  readonly cornerLift: number;
  readonly eaveMinY: 0;
  readonly ridgePeakY: number;
}

export interface RoofCornerPoint {
  readonly signX: -1 | 1;
  readonly signZ: -1 | 1;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly ridgeAnchorX: number;
  readonly ridgeAnchorZ: number;
}

function sanitizePositive(raw: unknown, fallback: number, min: number = 0.5): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < min) {
    return fallback;
  }
  return raw;
}

/**
 * Pure architectural roof dimension solver for Vietnamese concave hipped temple roofs.
 * Ensures axis-aligned rectangular bounds (no diagonal cone shearing) and eave base >= 0.
 */
export function computeRectangularRoofMetrics(
  input: RectangularRoofInput
): RectangularRoofMetrics {
  const width = sanitizePositive(input.width, 10.0, 1.0);
  const depth = sanitizePositive(input.depth, 10.0, 1.0);
  const defaultRise = Math.max(1.8, Math.min(width, depth) * 0.34);
  const riseHeight = sanitizePositive(input.riseHeight, defaultRise, 0.8);
  const cornerLift =
    typeof input.cornerLift === 'number' && Number.isFinite(input.cornerLift) && input.cornerLift >= 0
      ? Math.min(cornerLiftSafe(input.cornerLift), riseHeight * 0.35)
      : Math.min(0.55, Math.min(width, depth) * 0.06);

  const halfWidth = width / 2;
  const halfDepth = depth / 2;

  let ridgeHalfX = 0;
  let ridgeHalfZ = 0;
  let ridgeAxis: 'X' | 'Z' | 'POINT' = 'POINT';

  if (width - depth > 0.6) {
    ridgeHalfX = (width - depth) * 0.42;
    ridgeAxis = 'X';
  } else if (depth - width > 0.6) {
    ridgeHalfZ = (depth - width) * 0.42;
    ridgeAxis = 'Z';
  }

  return {
    width,
    depth,
    halfWidth,
    halfDepth,
    riseHeight,
    ridgeHalfX,
    ridgeHalfZ,
    ridgeAxis,
    cornerLift,
    eaveMinY: 0,
    ridgePeakY: riseHeight,
  };
}

function cornerLiftSafe(val: number): number {
  return val;
}

/**
 * Computes roof surface height y (>= 0) at local offset (x, z) inside [-halfWidth, halfWidth] x [-halfDepth, halfDepth].
 */
export function sampleCurvedRoofElevation(
  metrics: RectangularRoofMetrics,
  x: number,
  z: number
): number {
  const safeX = Number.isFinite(x) ? Math.max(-metrics.halfWidth, Math.min(metrics.halfWidth, x)) : 0;
  const safeZ = Number.isFinite(z) ? Math.max(-metrics.halfDepth, Math.min(metrics.halfDepth, z)) : 0;

  const spanX = Math.max(0.01, metrics.halfWidth - metrics.ridgeHalfX);
  const spanZ = Math.max(0.01, metrics.halfDepth - metrics.ridgeHalfZ);

  const dx = Math.max(0, Math.abs(safeX) - metrics.ridgeHalfX) / spanX;
  const dz = Math.max(0, Math.abs(safeZ) - metrics.ridgeHalfZ) / spanZ;
  const d = Math.min(1, Math.max(dx, dz));

  let y = metrics.riseHeight * Math.pow(Math.max(0, 1 - d), 1.32);

  // Subtle upturned dragon-tail flare strictly near the 4 perimeter corners
  const cornerFracX = Math.max(0, (Math.abs(safeX) / metrics.halfWidth - 0.68) / 0.32);
  const cornerFracZ = Math.max(0, (Math.abs(safeZ) / metrics.halfDepth - 0.68) / 0.32);
  if (cornerFracX > 0 && cornerFracZ > 0) {
    y += Math.pow(cornerFracX * cornerFracZ, 1.5) * metrics.cornerLift;
  }

  return y;
}

/**
 * Returns the 4 axis-aligned eave corners paired with their exact hip-ridge origin on the central ridge.
 */
export function getRectangularRoofCorners(
  metrics: RectangularRoofMetrics
): readonly RoofCornerPoint[] {
  const signs: ReadonlyArray<readonly [-1 | 1, -1 | 1]> = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];

  return signs.map(([signX, signZ]) => {
    const x = signX * metrics.halfWidth;
    const z = signZ * metrics.halfDepth;
    return {
      signX,
      signZ,
      x,
      y: metrics.cornerLift,
      z,
      ridgeAnchorX: signX * metrics.ridgeHalfX,
      ridgeAnchorZ: signZ * metrics.ridgeHalfZ,
    };
  });
}
