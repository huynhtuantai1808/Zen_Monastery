export type CharacterAnimationActionName =
  | 'idle'
  | 'walk'
  | 'sit'
  | 'incenseBow'
  | 'meditationBow';

export type CharacterPoseMode = 'STAND' | 'LIE_DOWN' | 'SIT_EDGE' | 'INCENSE_BOW';

export interface CharacterAnimationStateInput {
  readonly currentAction: CharacterAnimationActionName;
  readonly pose: CharacterPoseMode;
  readonly currentSpeed: number;
  readonly actualMovedDist: number;
  readonly deltaSec: number;
  readonly hasMovementIntent: boolean;
  readonly isMeditationBowing: boolean;
  readonly baseSpeed: number;
  readonly stopThreshold: number;
  readonly walkHoldRemainingSec?: number;
}

export interface CharacterAnimationStateDecision {
  readonly nextAction: CharacterAnimationActionName;
  readonly nextPose: CharacterPoseMode;
  readonly isWalking: boolean;
  readonly walkTimeScale: number;
  readonly shouldTransition: boolean;
  readonly shouldStopFading: boolean;
  readonly nextWalkHoldRemainingSec: number;
}

export interface SeatedTransformInput {
  readonly x: number;
  readonly z: number;
  readonly targetFloorY: number;
  readonly sanctuaryCushions: ReadonlyArray<{ readonly x: number; readonly y: number; readonly z: number }>;
  readonly libraryCushions: ReadonlyArray<{ readonly x: number; readonly y: number; readonly z: number }>;
}

export interface SeatedTransformOutput {
  readonly y: number;
  readonly yaw: number;
  readonly zoneKind: 'POND_DECK' | 'LIBRARY' | 'SANCTUARY';
}

export interface CorridorPatrolInput {
  readonly z: number;
  readonly direction: 1 | -1;
  readonly yaw: number;
  readonly walkCycle: number;
  readonly deltaSec: number;
  readonly speedPerSec?: number;
  readonly minZ?: number;
  readonly maxZ?: number;
}

export interface CorridorPatrolOutput {
  readonly z: number;
  readonly direction: 1 | -1;
  readonly yaw: number;
  readonly walkCycle: number;
}

function sanitizeFinite(raw: unknown, fallback: number): number {
  return typeof raw === 'number' && Number.isFinite(raw) ? raw : fallback;
}

function sanitizeNonNegative(raw: unknown, fallback: number): number {
  const val = sanitizeFinite(raw, fallback);
  return val < 0 ? fallback : val;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function normalizeAngle(rad: number): number {
  let angle = rad;
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

/**
 * Pure state-machine resolver for player 3D character animation transitions.
 * Eliminates running-in-place against walls (zero actualMovedDist) and stabilizes
 * rapid walk <-> idle <-> bow/sit transitions so AnimationMixer fades never latch to 0 weight.
 */
export function resolveCharacterAnimationState(
  input: CharacterAnimationStateInput
): CharacterAnimationStateDecision {
  const deltaSec = clamp(sanitizeNonNegative(input.deltaSec, 0.016), 0.001, 0.25);
  const currentSpeed = sanitizeNonNegative(input.currentSpeed, 0);
  const actualMovedDist = sanitizeNonNegative(input.actualMovedDist, 0);
  const baseSpeed = Math.max(0.5, sanitizeNonNegative(input.baseSpeed, 6.0));
  const stopThreshold = Math.max(0.01, sanitizeNonNegative(input.stopThreshold, 0.08));
  const walkHoldRemainingSec = sanitizeNonNegative(input.walkHoldRemainingSec, 0);

  const effectiveSpeed = actualMovedDist / deltaSec;
  const isActivelyTranslating =
    currentSpeed > stopThreshold &&
    actualMovedDist >= 0.002 &&
    effectiveSpeed > stopThreshold * 1.25;

  let isWalking = false;
  let nextWalkHoldRemainingSec = 0;

  if (isActivelyTranslating) {
    isWalking = true;
    nextWalkHoldRemainingSec = 0.09;
  } else if (
    input.hasMovementIntent &&
    input.currentAction === 'walk' &&
    walkHoldRemainingSec > 0 &&
    currentSpeed > stopThreshold * 0.5 &&
    actualMovedDist >= 0.0005
  ) {
    // Brief hysteresis prevents walk <-> idle stutter on tiny corner slides while still halting immediately on solid block
    isWalking = true;
    nextWalkHoldRemainingSec = Math.max(0, walkHoldRemainingSec - deltaSec);
  }

  let nextAction: CharacterAnimationActionName = 'idle';
  let nextPose: CharacterPoseMode = input.pose;

  if (isWalking) {
    nextAction = 'walk';
    nextPose = 'STAND';
  } else if (input.pose === 'INCENSE_BOW') {
    nextAction = 'incenseBow';
  } else if (input.pose === 'SIT_EDGE') {
    nextAction = input.isMeditationBowing ? 'meditationBow' : 'sit';
  } else {
    nextAction = 'idle';
  }

  const speedForCycle = Math.min(currentSpeed, effectiveSpeed * 1.2 + 0.5);
  const walkTimeScale = isWalking
    ? clamp(speedForCycle / baseSpeed, 0.68, 2.2) * 1.15
    : 1.0;

  const shouldTransition = nextAction !== input.currentAction;

  return {
    nextAction,
    nextPose,
    isWalking,
    walkTimeScale,
    shouldTransition,
    shouldStopFading: shouldTransition,
    nextWalkHoldRemainingSec,
  };
}

/**
 * Computes consistent seated elevation (Y) and facing orientation (yaw)
 * across Pond Deck, Tàng Kinh Các Library cushions, and Main Sanctuary cushions.
 */
export function resolveSeatedPoseTransform(
  input: SeatedTransformInput
): SeatedTransformOutput {
  const x = sanitizeFinite(input.x, 0);
  const z = sanitizeFinite(input.z, 0);
  const targetFloorY = sanitizeFinite(input.targetFloorY, 0.42);

  // 1. Hiên Nước & Suối Ngọc (Pond Deck)
  if (x >= -38.5 && x <= -26.0 && z >= 26.5 && z <= 45.5) {
    return {
      y: 0.89,
      yaw: -Math.PI / 2,
      zoneKind: 'POND_DECK',
    };
  }

  // 2. Tàng Kinh Các (Scripture Library): face East (+X -> yaw = +Math.PI / 2) toward sutra reading desk
  if (x >= 21.4 && x <= 35.8 && z >= 3.5 && z <= 22.5) {
    for (let i = 0; i < input.libraryCushions.length; i++) {
      const c = input.libraryCushions[i];
      if (Math.hypot(c.x - x, c.z - z) < 0.95) {
        return {
          y: sanitizeFinite(c.y, 0.72),
          yaw: Math.PI / 2,
          zoneKind: 'LIBRARY',
        };
      }
    }
    return {
      y: targetFloorY,
      yaw: Math.PI / 2,
      zoneKind: 'LIBRARY',
    };
  }

  // 3. Đại Hùng Bảo Điện / Hậu Điện: face North (-Z -> yaw = Math.PI)
  for (let i = 0; i < input.sanctuaryCushions.length; i++) {
    const c = input.sanctuaryCushions[i];
    if (Math.hypot(c.x - x, c.z - z) < 0.95) {
      return {
        y: sanitizeFinite(c.y, 3.38),
        yaw: Math.PI,
        zoneKind: 'SANCTUARY',
      };
    }
  }

  return {
    y: targetFloorY,
    yaw: Math.PI,
    zoneKind: 'SANCTUARY',
  };
}

/**
 * Delta-driven walking meditation update for Corridor monk Tuệ Minh.
 * Keeps stride cadence and ground translation invariant across variable FPS and LOD strides.
 */
export function advanceCorridorPatrolStep(
  input: CorridorPatrolInput
): CorridorPatrolOutput {
  const dt = clamp(sanitizeNonNegative(input.deltaSec, 0.016), 0, 0.25);
  const minZ = sanitizeFinite(input.minZ, -11.5);
  const maxZ = sanitizeFinite(input.maxZ, 11.5);
  const speedPerSec = sanitizeNonNegative(input.speedPerSec, 0.84);

  let z = sanitizeFinite(input.z, 0) + input.direction * speedPerSec * dt;
  let direction: 1 | -1 = input.direction;

  if (z >= maxZ) {
    z = maxZ;
    direction = -1;
  } else if (z <= minZ) {
    z = minZ;
    direction = 1;
  }

  const targetYaw = direction > 0 ? 0 : Math.PI;
  const currentYaw = sanitizeFinite(input.yaw, targetYaw);
  const diff = normalizeAngle(targetYaw - currentYaw);
  const turnAlpha = Math.min(1, dt * 3.2);
  const yaw = normalizeAngle(currentYaw + diff * turnAlpha);

  const walkCycle = sanitizeNonNegative(input.walkCycle, 0) + dt * 3.6;

  return {
    z,
    direction,
    yaw,
    walkCycle,
  };
}
