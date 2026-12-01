import { MONASTERY_OBSTACLES, MONK_COLLISION_RADIUS, getTerrainFloorElevation } from './colliders';

export interface NavPoint {
  x: number;
  z: number;
  y?: number;
}

export interface NavNode {
  id: string;
  x: number;
  z: number;
  neighbors: string[];
}

const _clampedTargetResult = { x: 0, z: 0 };

/**
 * Checks if a 2D point (x, z) is inside or too close to any monastery obstacle at current elevation.
 */
export function isPointObstructed(
  px: number,
  pz: number,
  bodyRadius: number = MONK_COLLISION_RADIUS + 0.10,
  currentY: number = 0.42
): boolean {
  for (let i = 0; i < MONASTERY_OBSTACLES.length; i++) {
    const obs = MONASTERY_OBSTACLES[i];
    // Vertical bounds check: allow standing on elevated platforms when currentY >= obs.maxY
    if (obs.minY !== undefined && currentY < obs.minY - 0.15) continue;
    if (obs.maxY !== undefined && currentY >= obs.maxY) continue;

    if (obs.type === 'circle') {
      const d = Math.hypot(px - obs.x, pz - obs.z);
      if (d < obs.r + bodyRadius) return true;
    } else if (obs.type === 'box') {
      if (
        px > obs.minX - bodyRadius &&
        px < obs.maxX + bodyRadius &&
        pz > obs.minZ - bodyRadius &&
        pz < obs.maxZ + bodyRadius
      ) {
        return true;
      }
    }
  }

  // Strict pond boundaries check
  if (px <= -12.0 && px >= -41.0 && pz >= 21.5 && pz <= 50.5) {
    if (px < -23.6) return true;
    if (!(pz >= 34.0 && pz <= 38.0 && px >= -18.5)) {
      return true;
    }
  }

  return false;
}

/**
 * Projects a target destination (targetX, targetZ) onto a legal walkable surface if obstructed.
 * Steps backwards along the ray towards (startX, startZ) to find safe clearance.
 * Uses persistent `out` object for Zero-Allocation in 60fps frame loop.
 */
export function clampNavTargetToWalkable(
  targetX: number,
  targetZ: number,
  startX: number,
  startZ: number,
  bodyRadius: number = MONK_COLLISION_RADIUS + 0.10,
  currentY: number = 0.42,
  out: { x: number; z: number } = _clampedTargetResult
): { x: number; z: number } {
  out.x = targetX;
  out.z = targetZ;

  if (!isPointObstructed(out.x, out.z, bodyRadius, currentY)) {
    return out;
  }

  // 1. Raycast projection backwards from target towards start
  const dirX = startX - targetX;
  const dirZ = startZ - targetZ;
  const dist = Math.hypot(dirX, dirZ);

  if (dist > 0.001) {
    const stepSize = 0.20;
    const steps = Math.min(60, Math.ceil(dist / stepSize));
    const stepX = (dirX / dist) * stepSize;
    const stepZ = (dirZ / dist) * stepSize;

    let probeX = targetX;
    let probeZ = targetZ;

    for (let s = 1; s <= steps; s++) {
      probeX += stepX;
      probeZ += stepZ;
      if (!isPointObstructed(probeX, probeZ, bodyRadius, currentY)) {
        out.x = probeX;
        out.z = probeZ;
        return out;
      }
    }
  }

  // 2. Fallback: Eject along obstacle normals (relaxation)
  for (let iter = 0; iter < 4; iter++) {
    for (let i = 0; i < MONASTERY_OBSTACLES.length; i++) {
      const obs = MONASTERY_OBSTACLES[i];
      if (obs.minY !== undefined && currentY < obs.minY - 0.15) continue;
      if (obs.maxY !== undefined && currentY >= obs.maxY) continue;

      if (obs.type === 'circle') {
        const dx = out.x - obs.x;
        const dz = out.z - obs.z;
        const d = Math.hypot(dx, dz);
        const minDist = obs.r + bodyRadius + 0.05;
        if (d < minDist) {
          if (d > 0.0001) {
            out.x += (dx / d) * (minDist - d);
            out.z += (dz / d) * (minDist - d);
          } else {
            out.z += minDist;
          }
        }
      } else if (obs.type === 'box') {
        const expMinX = obs.minX - bodyRadius - 0.05;
        const expMaxX = obs.maxX + bodyRadius + 0.05;
        const expMinZ = obs.minZ - bodyRadius - 0.05;
        const expMaxZ = obs.maxZ + bodyRadius + 0.05;

        if (out.x > expMinX && out.x < expMaxX && out.z > expMinZ && out.z < expMaxZ) {
          const dLeft = out.x - expMinX;
          const dRight = expMaxX - out.x;
          const dBack = out.z - expMinZ;
          const dFront = expMaxZ - out.z;
          const minD = Math.min(dLeft, dRight, dBack, dFront);
          if (minD === dLeft) out.x = expMinX;
          else if (minD === dRight) out.x = expMaxX;
          else if (minD === dBack) out.z = expMinZ;
          else out.z = expMaxZ;
        }
      }
    }
  }

  return out;
}

/**
 * Checks if a straight line segment from (x1, z1) to (x2, z2) has an unobstructed line of sight,
 * accounting for monk collision radius, Lotus Pond boundaries, upper-level walls, and sheer elevation drops.
 */
export function hasLineOfSight(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  bodyRadius: number = MONK_COLLISION_RADIUS + 0.08,
  currentY: number = 0.42
): boolean {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 0.0001) return true;

  // 1. Exact geometric sweep against obstacles active at currentY (prevents thin-wall tunneling)
  for (let i = 0; i < MONASTERY_OBSTACLES.length; i++) {
    const obs = MONASTERY_OBSTACLES[i];
    if (obs.minY !== undefined && currentY < obs.minY - 0.15) continue;
    if (obs.maxY !== undefined && currentY >= obs.maxY) continue;

    if (obs.type === 'circle') {
      const cx = obs.x;
      const cz = obs.z;
      const r = obs.r + bodyRadius;

      const t = Math.max(0, Math.min(1, ((cx - x1) * dx + (cz - z1) * dz) / lenSq));
      const projX = x1 + t * dx;
      const projZ = z1 + t * dz;
      const distSq = (cx - projX) * (cx - projX) + (cz - projZ) * (cz - projZ);

      if (distSq < r * r) {
        return false;
      }
    } else if (obs.type === 'box') {
      const expMinX = obs.minX - bodyRadius;
      const expMaxX = obs.maxX + bodyRadius;
      const expMinZ = obs.minZ - bodyRadius;
      const expMaxZ = obs.maxZ + bodyRadius;

      let tMin = 0;
      let tMax = 1;

      if (Math.abs(dx) < 0.00001) {
        if (x1 < expMinX || x1 > expMaxX) continue;
      } else {
        let t1 = (expMinX - x1) / dx;
        let t2 = (expMaxX - x1) / dx;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) continue;
      }

      if (Math.abs(dz) < 0.00001) {
        if (z1 < expMinZ || z1 > expMaxZ) continue;
      } else {
        let t1 = (expMinZ - z1) / dz;
        let t2 = (expMaxZ - z1) / dz;
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) continue;
      }

      return false;
    }
  }

  // 2. Sample elevation transitions, Pond water barriers, and higher-level obstacles along segment
  const len = Math.sqrt(lenSq);
  const samples = Math.max(1, Math.min(200, Math.ceil(len / 0.5)));
  let trackedY = currentY;
  for (let s = 1; s <= samples; s++) {
    const t = s / samples;
    const sx = x1 + dx * t;
    const sz = z1 + dz * t;

    const nextY = getTerrainFloorElevation(sx, sz, trackedY);
    if (Math.abs(nextY - trackedY) > 0.65) {
      return false;
    }

    if (isPointObstructed(sx, sz, bodyRadius, nextY)) {
      return false;
    }
    trackedY = nextY;
  }

  return true;
}

// ─────────────────────────────────────────────────────────────────────────────
// MONASTERY NAVIGATION GRAPH
// Topological map of open, legal thoroughfares connecting all zones
// ─────────────────────────────────────────────────────────────────────────────
export const NAV_NODES: Record<string, NavNode> = {
  // Cổng Tam Quan & Sân Tiền
  gate_outer: { id: 'gate_outer', x: 0, z: 72, neighbors: ['gate_center'] },
  gate_center: { id: 'gate_center', x: 0, z: 66, neighbors: ['gate_outer', 'courtyard_south'] },
  courtyard_south: { id: 'courtyard_south', x: 0, z: 50, neighbors: ['gate_center', 'courtyard_center', 'pond_approach', 'guanyin_approach'] },
  courtyard_center: {
    id: 'courtyard_center',
    x: 0,
    z: 28,
    neighbors: ['courtyard_south', 'courtyard_north', 'pond_entrance', 'east_corridor_mid', 'guanyin_approach'],
  },
  courtyard_north: {
    id: 'courtyard_north',
    x: 0,
    z: 8,
    neighbors: ['courtyard_center', 'sanctuary_front_west', 'sanctuary_front_east'],
  },

  // Quán Âm Đại Điện (Zone 12 Grand Guanyin Shrine Complex at Center X: 33, Z: 42)
  guanyin_approach: {
    id: 'guanyin_approach',
    x: 18.0,
    z: 42.0,
    neighbors: ['courtyard_south', 'courtyard_center', 'guanyin_stairs'],
  },
  guanyin_stairs: {
    id: 'guanyin_stairs',
    x: 21.0,
    z: 42.0,
    neighbors: ['guanyin_approach', 'guanyin_plaza_center', 'guanyin_desk'],
  },
  guanyin_desk: {
    id: 'guanyin_desk',
    x: 25.5,
    z: 37.0,
    neighbors: ['guanyin_stairs', 'guanyin_altar'],
  },
  guanyin_plaza_center: {
    id: 'guanyin_plaza_center',
    x: 27.0,
    z: 42.0,
    neighbors: ['guanyin_stairs', 'guanyin_altar'],
  },
  guanyin_altar: {
    id: 'guanyin_altar',
    x: 33.0,
    z: 37.0,
    neighbors: ['guanyin_plaza_center', 'guanyin_desk'],
  },

  // Sân trước Chánh Điện
  sanctuary_front_west: {
    id: 'sanctuary_front_west',
    x: -10,
    z: 8,
    neighbors: ['courtyard_north', 'west_corridor_south', 'tea_pavilion_front'],
  },
  sanctuary_front_east: {
    id: 'sanctuary_front_east',
    x: 10,
    z: 8,
    neighbors: ['courtyard_north', 'east_corridor_south', 'east_bypass_south'],
  },

  // Hồ Sen & Chùa Một Cột
  pond_approach: { id: 'pond_approach', x: -6, z: 46, neighbors: ['courtyard_south', 'pond_entrance'] },
  pond_entrance: {
    id: 'pond_entrance',
    x: -11.5,
    z: 36,
    neighbors: ['courtyard_center', 'pond_approach', 'pond_bridge', 'tea_pavilion_front'],
  },
  pond_bridge: { id: 'pond_bridge', x: -16.0, z: 36, neighbors: ['pond_entrance', 'pond_platform', 'west_pier_main'] },
  pond_platform: { id: 'pond_platform', x: -20.0, z: 36, neighbors: ['pond_bridge'] },

  // Bến Nước & Hiên Nước Phía Tây
  west_pier_main: { id: 'west_pier_main', x: -33.5, z: 36.0, neighbors: ['pond_bridge', 'west_pier_steps'] },
  west_pier_steps: { id: 'west_pier_steps', x: -27.5, z: 36.0, neighbors: ['west_pier_main'] },

  // Thiền Trà Quán
  tea_pavilion_front: {
    id: 'tea_pavilion_front',
    x: -18,
    z: 14,
    neighbors: ['pond_entrance', 'sanctuary_front_west', 'west_corridor_south'],
  },

  // Hành lang Tây Chánh Điện (Vòng qua Tháp Chuông ra Hậu Viện)
  west_corridor_south: {
    id: 'west_corridor_south',
    x: -24.5,
    z: 2,
    neighbors: ['sanctuary_front_west', 'tea_pavilion_front', 'west_corridor_mid'],
  },
  west_corridor_mid: {
    id: 'west_corridor_mid',
    x: -24.5,
    z: -16,
    neighbors: ['west_corridor_south', 'west_corridor_north'],
  },
  west_corridor_north: {
    id: 'west_corridor_north',
    x: -24.5,
    z: -34,
    neighbors: ['west_corridor_mid', 'kitchen_entrance', 'back_avenue_south'],
  },

  // Dãy Hành Lang Cột Gỗ & Tàng Kinh Các
  east_corridor_south: {
    id: 'east_corridor_south',
    x: 17.5,
    z: 2,
    neighbors: ['sanctuary_front_east', 'east_corridor_mid'],
  },
  east_corridor_mid: {
    id: 'east_corridor_mid',
    x: 17.5,
    z: 14,
    neighbors: ['courtyard_center', 'east_corridor_south', 'east_corridor_north', 'library_front'],
  },
  east_corridor_north: {
    id: 'east_corridor_north',
    x: 17.5,
    z: 26,
    neighbors: ['east_corridor_mid'],
  },
  library_front: {
    id: 'library_front',
    x: 20.4,
    z: 13,
    neighbors: ['east_corridor_mid', 'library_desk'],
  },
  library_desk: {
    id: 'library_desk',
    x: 26.5,
    z: 13,
    neighbors: ['library_front'],
  },

  // Hành lang Đông Chánh Điện (Vòng qua Bảo Tháp ra Hậu Viện)
  east_bypass_south: {
    id: 'east_bypass_south',
    x: 24.0,
    z: 2,
    neighbors: ['sanctuary_front_east', 'east_bypass_mid', 'pagoda_approach'],
  },
  east_bypass_mid: {
    id: 'east_bypass_mid',
    x: 24.0,
    z: -16,
    neighbors: ['east_bypass_south', 'east_bypass_north', 'pagoda_approach'],
  },
  pagoda_approach: {
    id: 'pagoda_approach',
    x: 26.0,
    z: -6.0,
    neighbors: ['east_bypass_south', 'east_bypass_mid', 'pagoda_front'],
  },
  pagoda_front: {
    id: 'pagoda_front',
    x: 38.0,
    z: -5.5,
    neighbors: ['pagoda_approach'],
  },
  east_bypass_north: {
    id: 'east_bypass_north',
    x: 24.0,
    z: -34,
    neighbors: ['east_bypass_mid', 'well_entrance', 'back_avenue_south'],
  },

  // Hậu Viện Sơn Tự & Thềm Sau Chánh Điện
  back_terrace_west: {
    id: 'back_terrace_west',
    x: -8.0,
    z: -26.0,
    neighbors: ['west_corridor_north', 'back_terrace_center'],
  },
  back_terrace_east: {
    id: 'back_terrace_east',
    x: 8.0,
    z: -26.0,
    neighbors: ['east_bypass_north', 'back_terrace_center'],
  },
  back_terrace_center: {
    id: 'back_terrace_center',
    x: 0,
    z: -26.0,
    neighbors: ['back_terrace_west', 'back_terrace_east', 'back_avenue_south', 'hau_dien_front'],
  },
  hau_dien_front: {
    id: 'hau_dien_front',
    x: 0,
    z: -34.6,
    neighbors: ['back_terrace_center', 'back_avenue_south', 'hau_dien_interior'],
  },
  hau_dien_interior: {
    id: 'hau_dien_interior',
    x: 0,
    z: -39.2,
    neighbors: ['hau_dien_front', 'hau_dien_rear', 'back_avenue_south'],
  },
  hau_dien_rear: {
    id: 'hau_dien_rear',
    x: 0,
    z: -44.2,
    neighbors: ['hau_dien_interior', 'back_avenue_mid', 'wood_shed_front'],
  },
  back_avenue_south: {
    id: 'back_avenue_south',
    x: 0,
    z: -34,
    neighbors: [
      'west_corridor_north',
      'east_bypass_north',
      'back_avenue_mid',
      'bamboo_walk_west',
      'bamboo_walk_east',
      'back_terrace_center',
      'wood_shed_lane',
      'hau_dien_front',
      'hau_dien_interior',
    ],
  },
  back_avenue_mid: {
    id: 'back_avenue_mid',
    x: 0,
    z: -45,
    neighbors: ['back_avenue_south', 'back_avenue_north', 'wood_shed_front', 'kitchen_entrance', 'well_entrance'],
  },
  back_avenue_north: {
    id: 'back_avenue_north',
    x: 0,
    z: -54,
    neighbors: ['back_avenue_mid'],
  },

  // Bếp Chùa, Trai Đường, Kho Củi & Giếng Ngọc Cổ
  kitchen_entrance: {
    id: 'kitchen_entrance',
    x: -13.0,
    z: -43.0,
    neighbors: ['back_avenue_mid', 'west_corridor_north', 'wood_shed_front', 'kitchen_courtyard', 'kitchen_interior'],
  },
  kitchen_interior: {
    id: 'kitchen_interior',
    x: -13.0,
    z: -49.0,
    neighbors: ['kitchen_entrance', 'dining_kitchen_link'],
  },
  kitchen_courtyard: {
    id: 'kitchen_courtyard',
    x: -13.0,
    z: -39.0,
    neighbors: ['kitchen_entrance', 'bamboo_walk_west', 'west_corridor_north', 'dining_hall_entrance'],
  },
  dining_hall_entrance: {
    id: 'dining_hall_entrance',
    x: -37.0,
    z: -41.5,
    neighbors: ['kitchen_courtyard', 'dining_hall_interior', 'back_west_wing'],
  },
  dining_hall_interior: {
    id: 'dining_hall_interior',
    x: -37.0,
    z: -49.0,
    neighbors: ['dining_hall_entrance', 'dining_kitchen_link'],
  },
  dining_kitchen_link: {
    id: 'dining_kitchen_link',
    x: -23.5,
    z: -49.0,
    neighbors: ['dining_hall_interior', 'kitchen_interior'],
  },
  back_west_wing: {
    id: 'back_west_wing',
    x: -45.0,
    z: -41.5,
    neighbors: ['dining_hall_entrance'],
  },
  wood_shed_front: {
    id: 'wood_shed_front',
    x: -2.0,
    z: -44.5,
    neighbors: ['back_avenue_mid', 'kitchen_entrance', 'wood_shed_lane'],
  },
  wood_shed_lane: {
    id: 'wood_shed_lane',
    x: -2.0,
    z: -39.0,
    neighbors: ['wood_shed_front', 'bamboo_walk_west', 'back_avenue_south'],
  },
  well_entrance: {
    id: 'well_entrance',
    x: 12.0,
    z: -45,
    neighbors: ['back_avenue_mid', 'east_bypass_north', 'well_plaza'],
  },
  well_plaza: {
    id: 'well_plaza',
    x: 12.0,
    z: -40.0,
    neighbors: ['well_entrance', 'bamboo_walk_east', 'east_bypass_north', 'back_east_wing'],
  },
  back_east_wing: {
    id: 'back_east_wing',
    x: 42.0,
    z: -42.0,
    neighbors: ['well_plaza', 'east_bypass_north'],
  },

  // Lối dạo rặng tre trúc
  bamboo_walk_west: {
    id: 'bamboo_walk_west',
    x: -7.2,
    z: -40,
    neighbors: ['back_avenue_south', 'wood_shed_front', 'kitchen_courtyard', 'wood_shed_lane'],
  },
  bamboo_walk_east: {
    id: 'bamboo_walk_east',
    x: 7.2,
    z: -40,
    neighbors: ['back_avenue_south', 'well_entrance', 'well_plaza'],
  },
};

// Ensure symmetry in graph
for (const [nodeId, node] of Object.entries(NAV_NODES)) {
  for (const neighborId of node.neighbors) {
    const neighbor = NAV_NODES[neighborId];
    if (neighbor && !neighbor.neighbors.includes(nodeId)) {
      neighbor.neighbors.push(nodeId);
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// ZERO-ALLOCATION 2D WALKABILITY GRID A* (0.75m resolution across entire temple)
// ─────────────────────────────────────────────────────────────────────────────
const GRID_MIN_X = -51.0;
const GRID_MAX_X = 51.0;
const GRID_MIN_Z = -57.0;
const GRID_MAX_Z = 65.25;
const GRID_STEP = 0.75;
const GRID_COLS = Math.floor((GRID_MAX_X - GRID_MIN_X) / GRID_STEP) + 1; // 137
const GRID_ROWS = Math.floor((GRID_MAX_Z - GRID_MIN_Z) / GRID_STEP) + 1; // 164
const GRID_SIZE = GRID_COLS * GRID_ROWS; // 22,468 cells
const MAX_STEP_ELEVATION = 0.65;
const MAX_ASTAR_EXPANSIONS = 9000;
const PATH_CLEARANCE_RADIUS = MONK_COLLISION_RADIUS + 0.06; // 0.44m

let _gridBuilt = false;
const _gridFloorY = new Float32Array(GRID_SIZE);
const _gridBlocked = new Uint8Array(GRID_SIZE);

// Pre-allocated Zero-Allocation A* search buffers
const _gScore = new Float32Array(GRID_SIZE);
const _fScore = new Float32Array(GRID_SIZE);
const _parentIdx = new Int32Array(GRID_SIZE);
const _visitStamp = new Uint32Array(GRID_SIZE);
const _closedStamp = new Uint32Array(GRID_SIZE);
const _heap = new Int32Array(GRID_SIZE);
const _heapPos = new Int32Array(GRID_SIZE);
const _rawPathCols = new Int16Array(2048);
const _rawPathRows = new Int16Array(2048);
let _searchStamp = 0;

// 8 directions: 4 cardinal + 4 diagonal
const D_COL = [1, -1, 0, 0, 1, -1, 1, -1];
const D_ROW = [0, 0, 1, -1, 1, 1, -1, -1];
const D_COST = [
  GRID_STEP,
  GRID_STEP,
  GRID_STEP,
  GRID_STEP,
  GRID_STEP * 1.41421356,
  GRID_STEP * 1.41421356,
  GRID_STEP * 1.41421356,
  GRID_STEP * 1.41421356,
];

function ensureGridBuilt(): void {
  if (_gridBuilt) return;
  for (let row = 0; row < GRID_ROWS; row++) {
    const wz = GRID_MIN_Z + row * GRID_STEP;
    for (let col = 0; col < GRID_COLS; col++) {
      const wx = GRID_MIN_X + col * GRID_STEP;
      const idx = row * GRID_COLS + col;
      // Pagoda Tier 1 upper terrace requires >= 1.8m query height; base wings beneath it are blocked
      const queryY = wx >= 31.5 && wx <= 44.5 && wz >= -26.5 && wz <= -13.5 ? 2.5 : 0.42;
      const floorY = getTerrainFloorElevation(wx, wz, queryY);
      _gridFloorY[idx] = floorY;
      _gridBlocked[idx] = isPointObstructed(wx, wz, PATH_CLEARANCE_RADIUS, floorY) ? 1 : 0;
    }
  }
  _gridBuilt = true;
}

function worldToGridCol(x: number): number {
  return Math.max(0, Math.min(GRID_COLS - 1, Math.round((x - GRID_MIN_X) / GRID_STEP)));
}

function worldToGridRow(z: number): number {
  return Math.max(0, Math.min(GRID_ROWS - 1, Math.round((z - GRID_MIN_Z) / GRID_STEP)));
}

function gridColToWorld(col: number): number {
  return GRID_MIN_X + col * GRID_STEP;
}

function gridRowToWorld(row: number): number {
  return GRID_MIN_Z + row * GRID_STEP;
}

function findNearestWalkableCell(col: number, row: number, targetY?: number): number {
  const centerIdx = row * GRID_COLS + col;
  if (_gridBlocked[centerIdx] === 0) {
    return centerIdx;
  }

  let bestIdx = -1;
  let bestScore = Infinity;
  for (let radius = 1; radius <= 6; radius++) {
    for (let dr = -radius; dr <= radius; dr++) {
      const nr = row + dr;
      if (nr < 0 || nr >= GRID_ROWS) continue;
      for (let dc = -radius; dc <= radius; dc++) {
        if (Math.max(Math.abs(dc), Math.abs(dr)) !== radius) continue;
        const nc = col + dc;
        if (nc < 0 || nc >= GRID_COLS) continue;
        const nIdx = nr * GRID_COLS + nc;
        if (_gridBlocked[nIdx] !== 0) continue;
        const elevPenalty = targetY !== undefined ? Math.abs(_gridFloorY[nIdx] - targetY) * 2.0 : 0;
        const score = Math.hypot(dc, dr) + elevPenalty;
        if (score < bestScore) {
          bestScore = score;
          bestIdx = nIdx;
        }
      }
    }
    if (bestIdx >= 0) return bestIdx;
  }
  return -1;
}

function heapSwap(aPos: number, bPos: number): void {
  const aCell = _heap[aPos];
  const bCell = _heap[bPos];
  _heap[aPos] = bCell;
  _heap[bPos] = aCell;
  _heapPos[bCell] = aPos;
  _heapPos[aCell] = bPos;
}

function heapPush(cellIdx: number, heapSize: number): number {
  _heap[heapSize] = cellIdx;
  _heapPos[cellIdx] = heapSize;
  let pos = heapSize;
  while (pos > 0) {
    const parentPos = (pos - 1) >> 1;
    if (_fScore[_heap[pos]] < _fScore[_heap[parentPos]]) {
      heapSwap(pos, parentPos);
      pos = parentPos;
    } else {
      break;
    }
  }
  return heapSize + 1;
}

function heapSiftUp(cellIdx: number): void {
  let pos = _heapPos[cellIdx];
  while (pos > 0) {
    const parentPos = (pos - 1) >> 1;
    if (_fScore[_heap[pos]] < _fScore[_heap[parentPos]]) {
      heapSwap(pos, parentPos);
      pos = parentPos;
    } else {
      break;
    }
  }
}

function heapPop(heapSize: number): { cellIdx: number; nextSize: number } {
  const top = _heap[0];
  const last = heapSize - 1;
  if (last > 0) {
    _heap[0] = _heap[last];
    _heapPos[_heap[0]] = 0;
    let pos = 0;
    while (true) {
      const left = (pos << 1) + 1;
      const right = left + 1;
      let smallest = pos;
      if (left < last && _fScore[_heap[left]] < _fScore[_heap[smallest]]) smallest = left;
      if (right < last && _fScore[_heap[right]] < _fScore[_heap[smallest]]) smallest = right;
      if (smallest !== pos) {
        heapSwap(pos, smallest);
        pos = smallest;
      } else {
        break;
      }
    }
  }
  return { cellIdx: top, nextSize: last };
}

function octileHeuristic(col: number, row: number, goalCol: number, goalRow: number): number {
  const dx = Math.abs(col - goalCol);
  const dz = Math.abs(row - goalRow);
  return GRID_STEP * (dx + dz + (1.41421356 - 2.0) * Math.min(dx, dz));
}

/**
 * Finds an obstacle-free shortest path between start and destination using a Zero-Allocation
 * 0.75m 2D Walkability Grid A* across all monastery walls, stairs, ponds, and pavilions,
 * followed by elevation-aware string-pulling smoothing.
 */
export function findSmartPath(
  startX: number,
  startZ: number,
  goalX: number,
  goalZ: number,
  currentY: number = 0.42
): NavPoint[] {
  // Elevated 2nd-floor balcony runs outside ground-tier grid
  if (currentY >= 5.5) {
    return [{ x: goalX, z: goalZ }];
  }

  // 1. Direct path fast-check (verified with elevation continuity & pond/upper-wall awareness)
  if (hasLineOfSight(startX, startZ, goalX, goalZ, PATH_CLEARANCE_RADIUS, currentY)) {
    return [{ x: goalX, z: goalZ }];
  }

  // 2. Initialize static terrain & collider grid once
  ensureGridBuilt();

  const rawStartCol = worldToGridCol(startX);
  const rawStartRow = worldToGridRow(startZ);
  const rawGoalCol = worldToGridCol(goalX);
  const rawGoalRow = worldToGridRow(goalZ);

  const startIdx = findNearestWalkableCell(rawStartCol, rawStartRow, currentY);
  const goalIdx = findNearestWalkableCell(rawGoalCol, rawGoalRow);

  if (startIdx < 0 || goalIdx < 0) {
    return [{ x: goalX, z: goalZ }];
  }
  if (startIdx === goalIdx) {
    return [{ x: goalX, z: goalZ }];
  }

  const startCol = startIdx % GRID_COLS;
  const startRow = Math.floor(startIdx / GRID_COLS);
  const goalCol = goalIdx % GRID_COLS;
  const goalRow = Math.floor(goalIdx / GRID_COLS);

  // 3. Stamp-based Zero-Allocation A* search
  if (_searchStamp >= 0xfffffff0) {
    _visitStamp.fill(0);
    _closedStamp.fill(0);
    _searchStamp = 0;
  }
  _searchStamp += 1;
  const stamp = _searchStamp;

  _visitStamp[startIdx] = stamp;
  _gScore[startIdx] = 0;
  const startH = octileHeuristic(startCol, startRow, goalCol, goalRow);
  _fScore[startIdx] = startH;
  _parentIdx[startIdx] = -1;

  let heapSize = heapPush(startIdx, 0);
  let expansions = 0;
  let foundGoal = false;
  let closestIdx = startIdx;
  let closestH = startH;

  while (heapSize > 0 && expansions < MAX_ASTAR_EXPANSIONS) {
    const popped = heapPop(heapSize);
    const curIdx = popped.cellIdx;
    heapSize = popped.nextSize;

    if (_closedStamp[curIdx] === stamp) continue;
    _closedStamp[curIdx] = stamp;
    expansions++;

    if (curIdx === goalIdx) {
      foundGoal = true;
      closestIdx = curIdx;
      break;
    }

    const curCol = curIdx % GRID_COLS;
    const curRow = Math.floor(curIdx / GRID_COLS);
    const curY = _gridFloorY[curIdx];
    const curG = _gScore[curIdx];

    const hCur = octileHeuristic(curCol, curRow, goalCol, goalRow);
    if (hCur < closestH) {
      closestH = hCur;
      closestIdx = curIdx;
    }

    for (let d = 0; d < 8; d++) {
      const dc = D_COL[d];
      const dr = D_ROW[d];
      const nc = curCol + dc;
      const nr = curRow + dr;
      if (nc < 0 || nc >= GRID_COLS || nr < 0 || nr >= GRID_ROWS) continue;

      const nIdx = nr * GRID_COLS + nc;
      if (_gridBlocked[nIdx] !== 0 || _closedStamp[nIdx] === stamp) continue;

      const nextY = _gridFloorY[nIdx];
      if (Math.abs(nextY - curY) > MAX_STEP_ELEVATION) continue;

      // Prevent diagonal corner cutting around walls, pillars, and podium drops
      if (dc !== 0 && dr !== 0) {
        const ortho1 = curRow * GRID_COLS + nc;
        const ortho2 = nr * GRID_COLS + curCol;
        if (
          _gridBlocked[ortho1] !== 0 ||
          _gridBlocked[ortho2] !== 0 ||
          Math.abs(_gridFloorY[ortho1] - curY) > MAX_STEP_ELEVATION ||
          Math.abs(_gridFloorY[ortho2] - curY) > MAX_STEP_ELEVATION
        ) {
          continue;
        }
      }

      const tentativeG = curG + D_COST[d];
      if (_visitStamp[nIdx] !== stamp) {
        _visitStamp[nIdx] = stamp;
        _parentIdx[nIdx] = curIdx;
        _gScore[nIdx] = tentativeG;
        _fScore[nIdx] = tentativeG + octileHeuristic(nc, nr, goalCol, goalRow);
        heapSize = heapPush(nIdx, heapSize);
      } else if (tentativeG < _gScore[nIdx]) {
        _parentIdx[nIdx] = curIdx;
        _gScore[nIdx] = tentativeG;
        _fScore[nIdx] = tentativeG + octileHeuristic(nc, nr, goalCol, goalRow);
        heapSiftUp(nIdx);
      }
    }
  }

  // 4. Reconstruct grid path (or fallback to best reachable frontier point if enclosed)
  const endIdx = foundGoal ? goalIdx : closestIdx;
  let pathLen = 0;
  let trace = endIdx;
  while (trace >= 0 && pathLen < _rawPathCols.length) {
    _rawPathCols[pathLen] = trace % GRID_COLS;
    _rawPathRows[pathLen] = Math.floor(trace / GRID_COLS);
    pathLen++;
    if (trace === startIdx) break;
    trace = _parentIdx[trace];
  }

  const rawWaypoints: NavPoint[] = [];
  for (let i = pathLen - 1; i >= 0; i--) {
    const wx = gridColToWorld(_rawPathCols[i]);
    const wz = gridRowToWorld(_rawPathRows[i]);
    rawWaypoints.push({ x: wx, z: wz });
  }

  // Append exact requested goal coordinate when final grid cell reached goal cleanly
  const exactGoalClear = !isPointObstructed(
    goalX,
    goalZ,
    MONK_COLLISION_RADIUS + 0.04,
    getTerrainFloorElevation(goalX, goalZ, _gridFloorY[endIdx])
  );
  if (foundGoal && exactGoalClear) {
    rawWaypoints.push({ x: goalX, z: goalZ });
  }

  if (rawWaypoints.length <= 1) {
    return rawWaypoints.length === 1 ? rawWaypoints : [{ x: goalX, z: goalZ }];
  }

  // 5. Elevation-aware String-Pulling & Line-of-Sight Shortcut Smoothing
  const smoothed: NavPoint[] = [];
  let currentIdx = 0;
  let currX = startX;
  let currZ = startZ;
  let trackedY = currentY;

  while (currentIdx < rawWaypoints.length) {
    let furthestIdx = currentIdx;
    for (let j = rawWaypoints.length - 1; j >= currentIdx; j--) {
      const candidate = rawWaypoints[j];
      if (hasLineOfSight(currX, currZ, candidate.x, candidate.z, PATH_CLEARANCE_RADIUS, trackedY)) {
        furthestIdx = j;
        break;
      }
    }

    const nextWp = rawWaypoints[furthestIdx];
    smoothed.push(nextWp);
    currX = nextWp.x;
    currZ = nextWp.z;
    trackedY = getTerrainFloorElevation(currX, currZ, trackedY);

    if (furthestIdx >= rawWaypoints.length - 1) {
      break;
    }
    currentIdx = furthestIdx + 1;
  }

  return smoothed.length > 0 ? smoothed : [{ x: goalX, z: goalZ }];
}
