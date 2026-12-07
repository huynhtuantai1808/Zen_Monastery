export interface CameraBlockerBox {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly name: string;
}

export interface CameraSpringArmResult {
  x: number;
  y: number;
  z: number;
  distance: number;
  obstructed: boolean;
}

export const MIN_CAMERA_SPRING_DISTANCE = 1.6;
export const DEFAULT_CAMERA_WALL_MARGIN = 0.42;

/**
 * Architectural wall, solid podium masonry, pagoda core, and perimeter volumes
 * used to keep the third-person camera from clipping through or behind buildings.
 * Hollow halls (Chánh Điện, Hậu Điện, Tàng Kinh Các, Trai Đường, Nhà Bếp) use
 * thin exterior wall slabs so rotating inside stays inside unobstructed.
 */
export const CAMERA_BLOCKER_VOLUMES: ReadonlyArray<CameraBlockerBox> = [
  // 0. Monastery Perimeter Walls (104m x 124m)
  { minX: -53.5, maxX: -8.0, minY: -0.5, maxY: 5.5, minZ: 65.1, maxZ: 67.0, name: 'Perimeter South W' },
  { minX: 8.0, maxX: 53.5, minY: -0.5, maxY: 5.5, minZ: 65.1, maxZ: 67.0, name: 'Perimeter South E' },
  { minX: -53.5, maxX: -51.1, minY: -0.5, maxY: 5.5, minZ: -59.5, maxZ: 67.0, name: 'Perimeter West' },
  { minX: -53.5, maxX: 53.5, minY: -0.5, maxY: 5.5, minZ: -59.5, maxZ: -57.1, name: 'Perimeter North' },
  { minX: 51.1, maxX: 53.5, minY: -0.5, maxY: 5.5, minZ: -59.5, maxZ: 67.0, name: 'Perimeter East' },
  // Gate Upper Roof & Piers
  { minX: -10.5, maxX: 10.5, minY: 5.2, maxY: 13.0, minZ: 63.5, maxZ: 68.5, name: 'Gate Roof Canopy' },

  // 1. Đại Hùng Bảo Điện (Chánh Điện: Podium 0..3.05m + Hollow Walls 2.6..18m + Upper Roof 7.2..18.5m)
  // Solid masonry podium prevents outside ground cameras (e.g. from Hậu Điện) from seeing inside podium
  { minX: -21.5, maxX: 21.5, minY: -0.5, maxY: 3.05, minZ: -31.0, maxZ: -0.5, name: 'Sanctuary Stone Podium' },
  { minX: -16.6, maxX: 16.6, minY: 2.6, maxY: 18.0, minZ: -27.6, maxZ: -26.4, name: 'Sanctuary North Wall' },
  { minX: -16.6, maxX: -15.4, minY: 2.6, maxY: 18.0, minZ: -27.6, maxZ: -4.4, name: 'Sanctuary West Wall' },
  { minX: 15.4, maxX: 16.6, minY: 2.6, maxY: 18.0, minZ: -27.6, maxZ: -4.4, name: 'Sanctuary East Wall' },
  { minX: -16.6, maxX: -7.4, minY: 2.6, maxY: 18.0, minZ: -5.6, maxZ: -4.4, name: 'Sanctuary Front Bay W' },
  { minX: 7.4, maxX: 16.6, minY: 2.6, maxY: 18.0, minZ: -5.6, maxZ: -4.4, name: 'Sanctuary Front Bay E' },
  { minX: -19.5, maxX: 19.5, minY: 7.2, maxY: 18.5, minZ: -29.5, maxZ: -2.5, name: 'Sanctuary Upper Roof' },

  // 2. Hậu Điện / Nhà Tổ (Center X: 0, Z: -39.8, hollow interior)
  { minX: -7.8, maxX: 7.8, minY: 0.4, maxY: 9.2, minZ: -42.4, maxZ: -41.5, name: 'Hau Dien North Wall' },
  { minX: -7.8, maxX: -6.4, minY: 0.4, maxY: 9.2, minZ: -42.4, maxZ: -37.2, name: 'Hau Dien West Wall' },
  { minX: 6.4, maxX: 7.8, minY: 0.4, maxY: 9.2, minZ: -42.4, maxZ: -37.2, name: 'Hau Dien East Wall' },
  { minX: -9.2, maxX: 9.2, minY: 5.2, maxY: 9.4, minZ: -43.7, maxZ: -35.9, name: 'Hau Dien Upper Roof' },

  // 3. Nhà Bếp (Hương Tích Trù: X in [-21, -5], Z in [-54.8, -43.5]) & Kho Củi
  { minX: -21.2, maxX: -4.8, minY: 0.0, maxY: 8.5, minZ: -54.9, maxZ: -53.9, name: 'Kitchen North Wall' },
  { minX: -6.0, maxX: -4.8, minY: 0.0, maxY: 8.5, minZ: -54.9, maxZ: -43.4, name: 'Kitchen East Wall' },
  { minX: -21.2, maxX: -20.0, minY: 0.0, maxY: 8.5, minZ: -54.9, maxZ: -50.8, name: 'Kitchen West Wall N' },
  { minX: -21.2, maxX: -20.0, minY: 0.0, maxY: 8.5, minZ: -47.2, maxZ: -43.4, name: 'Kitchen West Wall S' },
  { minX: -21.2, maxX: -14.8, minY: 0.0, maxY: 8.5, minZ: -44.3, maxZ: -43.4, name: 'Kitchen Front W' },
  { minX: -11.2, maxX: -4.8, minY: 0.0, maxY: 8.5, minZ: -44.3, maxZ: -43.4, name: 'Kitchen Front E' },
  { minX: -4.8, maxX: 0.6, minY: 0.0, maxY: 6.2, minZ: -52.7, maxZ: -47.3, name: 'Wood Shed Solid' },

  // 4. Trai Đường Thiền Môn (X in [-47.8, -26.0], Z in [-55.0, -43.2])
  { minX: -48.0, maxX: -26.0, minY: 0.0, maxY: 8.5, minZ: -55.0, maxZ: -53.9, name: 'Dining North Wall' },
  { minX: -48.0, maxX: -46.8, minY: 0.0, maxY: 8.5, minZ: -55.0, maxZ: -43.0, name: 'Dining West Wall' },
  { minX: -27.0, maxX: -25.8, minY: 0.0, maxY: 8.5, minZ: -55.0, maxZ: -50.8, name: 'Dining East Wall N' },
  { minX: -27.0, maxX: -25.8, minY: 0.0, maxY: 8.5, minZ: -47.2, maxZ: -43.0, name: 'Dining East Wall S' },
  { minX: -48.0, maxX: -39.4, minY: 0.0, maxY: 8.5, minZ: -44.0, maxZ: -43.0, name: 'Dining Front W' },
  { minX: -34.6, maxX: -26.0, minY: 0.0, maxY: 8.5, minZ: -44.0, maxZ: -43.0, name: 'Dining Front E' },

  // 5. Thiền Trà Quán (Tea Pavilion Moon Wall North & Roof)
  { minX: -31.0, maxX: -17.0, minY: 0.0, maxY: 7.5, minZ: -0.6, maxZ: 0.4, name: 'Tea Moon Wall' },

  // 6. Tàng Kinh Các (Scripture Library: X in [21.3, 35.8], Z in [3.8, 22.2]) & East Corridor Walls
  { minX: 21.3, maxX: 35.9, minY: 0.0, maxY: 11.0, minZ: 3.7, maxZ: 4.9, name: 'Library North Wall' },
  { minX: 21.3, maxX: 35.9, minY: 0.0, maxY: 11.0, minZ: 21.1, maxZ: 22.3, name: 'Library South Wall' },
  { minX: 34.7, maxX: 35.9, minY: 0.0, maxY: 11.0, minZ: 3.7, maxZ: 22.3, name: 'Library East Wall' },
  { minX: 21.2, maxX: 22.2, minY: 0.0, maxY: 11.0, minZ: 3.7, maxZ: 8.6, name: 'Library West Wall N' },
  { minX: 21.2, maxX: 22.2, minY: 0.0, maxY: 11.0, minZ: 17.4, maxZ: 22.3, name: 'Library West Wall S' },
  { minX: 20.6, maxX: 22.6, minY: 0.0, maxY: 7.0, minZ: -3.5, maxZ: 4.5, name: 'Corridor Wall N' },
  { minX: 20.6, maxX: 22.6, minY: 0.0, maxY: 7.0, minZ: 21.5, maxZ: 30.5, name: 'Corridor Wall S' },

  // 7. Tháp Chuông (Bell Tower at -26, -20) & Bảo Tháp Men Ngọc (Jade Pagoda at 38, -20)
  { minX: -30.5, maxX: -21.5, minY: 4.5, maxY: 14.5, minZ: -24.5, maxZ: -15.5, name: 'Bell Tower Clerestory Roof' },
  { minX: 32.6, maxX: 43.4, minY: 0.0, maxY: 26.0, minZ: -25.4, maxZ: -14.6, name: 'Jade Pagoda Core' },
  { minX: 28.5, maxX: 47.5, minY: -0.5, maxY: 2.9, minZ: -29.5, maxZ: -10.8, name: 'Jade Pagoda Podium' },

  // 8. Chùa Một Cột (-30, 36) & Quán Âm Đại Điện (33, 42)
  { minX: -33.6, maxX: -26.4, minY: 3.0, maxY: 12.5, minZ: 32.4, maxZ: 39.6, name: 'One Pillar Shrine Roof' },
  { minX: -31.5, maxX: -28.6, minY: 0.0, maxY: 4.0, minZ: 34.5, maxZ: 37.5, name: 'One Pillar Column' },
  { minX: 28.4, maxX: 37.6, minY: 1.35, maxY: 11.5, minZ: 40.9, maxZ: 50.1, name: 'Guanyin Statue Dais' },
  { minX: 19.8, maxX: 46.2, minY: -0.5, maxY: 1.35, minZ: 28.8, maxZ: 55.2, name: 'Guanyin Elevated Plaza' },
];

function pointInsideBox(x: number, y: number, z: number, box: CameraBlockerBox): boolean {
  return (
    x > box.minX &&
    x < box.maxX &&
    y > box.minY &&
    y < box.maxY &&
    z > box.minZ &&
    z < box.maxZ
  );
}

/**
 * Resolves camera sightline (pivot -> desiredCam) against architectural wall/building AABBs
 * using Zero-Allocation Slab Ray-AABB intersection and writing directly into `out`.
 */
export function resolveCameraSpringArm(
  pivotX: number,
  pivotY: number,
  pivotZ: number,
  desiredX: number,
  desiredY: number,
  desiredZ: number,
  volumes: ReadonlyArray<CameraBlockerBox>,
  out: CameraSpringArmResult,
  wallMargin: number = DEFAULT_CAMERA_WALL_MARGIN
): CameraSpringArmResult {
  if (
    !Number.isFinite(pivotX) ||
    !Number.isFinite(pivotY) ||
    !Number.isFinite(pivotZ) ||
    !Number.isFinite(desiredX) ||
    !Number.isFinite(desiredY) ||
    !Number.isFinite(desiredZ)
  ) {
    out.x = 0;
    out.y = 3;
    out.z = 6;
    out.distance = 0;
    out.obstructed = false;
    return out;
  }

  const dx = desiredX - pivotX;
  const dy = desiredY - pivotY;
  const dz = desiredZ - pivotZ;
  const totalDist = Math.hypot(dx, dy, dz);

  if (totalDist < 0.001) {
    out.x = desiredX;
    out.y = desiredY;
    out.z = desiredZ;
    out.distance = 0;
    out.obstructed = false;
    return out;
  }

  let bestT = 1.0;

  for (let i = 0; i < volumes.length; i++) {
    const box = volumes[i];
    // Skip volume only if the pivot itself is inside it so doorway/near-wall origins never lock at t=0
    if (pointInsideBox(pivotX, pivotY, pivotZ, box)) continue;

    let tEnter = 0.0;
    let tExit = 1.0;

    // X slab
    if (Math.abs(dx) < 1e-8) {
      if (pivotX < box.minX || pivotX > box.maxX) continue;
    } else {
      const invDx = 1.0 / dx;
      let t1 = (box.minX - pivotX) * invDx;
      let t2 = (box.maxX - pivotX) * invDx;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      if (t1 > tEnter) tEnter = t1;
      if (t2 < tExit) tExit = t2;
      if (tEnter > tExit) continue;
    }

    // Y slab
    if (Math.abs(dy) < 1e-8) {
      if (pivotY < box.minY || pivotY > box.maxY) continue;
    } else {
      const invDy = 1.0 / dy;
      let t1 = (box.minY - pivotY) * invDy;
      let t2 = (box.maxY - pivotY) * invDy;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      if (t1 > tEnter) tEnter = t1;
      if (t2 < tExit) tExit = t2;
      if (tEnter > tExit) continue;
    }

    // Z slab
    if (Math.abs(dz) < 1e-8) {
      if (pivotZ < box.minZ || pivotZ > box.maxZ) continue;
    } else {
      const invDz = 1.0 / dz;
      let t1 = (box.minZ - pivotZ) * invDz;
      let t2 = (box.maxZ - pivotZ) * invDz;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      if (t1 > tEnter) tEnter = t1;
      if (t2 < tExit) tExit = t2;
      if (tEnter > tExit) continue;
    }

    if (tExit >= tEnter && tEnter > 0 && tEnter < bestT) {
      bestT = tEnter;
    }
  }

  if (bestT < 1.0) {
    const safeMargin =
      typeof wallMargin === 'number' && Number.isFinite(wallMargin) && wallMargin >= 0
        ? wallMargin
        : DEFAULT_CAMERA_WALL_MARGIN;
    const hitDist = totalDist * bestT;
    const minDist = Math.min(totalDist, MIN_CAMERA_SPRING_DISTANCE);
    const clampedDist =
      hitDist > minDist
        ? Math.max(minDist, hitDist - safeMargin)
        : Math.max(0.55, hitDist - Math.min(safeMargin, hitDist * 0.45));
    const ratio = clampedDist / totalDist;

    out.x = pivotX + dx * ratio;
    out.y = pivotY + dy * ratio;
    out.z = pivotZ + dz * ratio;
    out.distance = clampedDist;
    out.obstructed = true;
    return out;
  }

  out.x = desiredX;
  out.y = desiredY;
  out.z = desiredZ;
  out.distance = totalDist;
  out.obstructed = false;
  return out;
}
