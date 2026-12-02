import type { EphemeralPlayerSession } from '../../community/domain/entities';

export interface DistanceLodDecision {
  readonly active: boolean;
  readonly stride: 1 | 2 | 3 | 4 | 6;
}

const LOD_INACTIVE: DistanceLodDecision = Object.freeze({ active: false, stride: 6 });
const LOD_NEAR: DistanceLodDecision = Object.freeze({ active: true, stride: 1 });
const LOD_MID_1: DistanceLodDecision = Object.freeze({ active: true, stride: 3 });
const LOD_MID_2: DistanceLodDecision = Object.freeze({ active: true, stride: 6 });

/**
 * Deterministic step-gating helper with phase offset so multiple distant ensembles
 * stagger across frames rather than spiking on the same tick.
 */
export function shouldUpdateStep(
  stepCount: number,
  stride: number,
  phaseOffset: number = 0
): boolean {
  if (!Number.isFinite(stride) || stride <= 1) {
    return true;
  }
  const safeStride = Math.floor(stride);
  const safeStep = Number.isFinite(stepCount) ? Math.floor(stepCount) : 0;
  const safeOffset = Number.isFinite(phaseOffset) ? Math.floor(phaseOffset) : 0;
  return ((safeStep + safeOffset) % safeStride + safeStride) % safeStride === 0;
}

/**
 * Evaluates distance-based LOD and animation cadence using squared distance (zero allocations).
 */
export function evaluateDistanceLod(
  distSq: number,
  nearDist: number,
  midDist: number,
  maxDist: number,
  distanceScale: number = 1.0,
  strideScale: 1 | 2 | 3 = 1
): DistanceLodDecision {
  if (!Number.isFinite(distSq)) {
    return LOD_INACTIVE;
  }
  const safeDistSq = distSq < 0 ? 0 : distSq;
  const safeScale =
    Number.isFinite(distanceScale) && distanceScale > 0
      ? Math.max(0.4, Math.min(1.2, distanceScale))
      : 1.0;

  const effNear = Math.max(1, nearDist) * safeScale;
  const effMid = Math.max(effNear, midDist) * safeScale;
  const effMax = Math.max(effMid, maxDist) * safeScale;

  if (safeDistSq > effMax * effMax) {
    return LOD_INACTIVE;
  }
  if (safeDistSq <= effNear * effNear) {
    return LOD_NEAR;
  }
  if (safeDistSq <= effMid * effMid) {
    return strideScale >= 2 ? LOD_MID_2 : LOD_MID_1;
  }
  return LOD_MID_2;
}

// Reusable scratch buffers for zero-allocation crowd priority sorting
const _peerIds: string[] = [];
const _peerPrio: number[] = [];
const _peerDistSq: number[] = [];
const _peerOrder: number[] = [];

/**
 * Populates caller-provided `outAllowedSet` with at most `maxVisible` sessionIds.
 * Priority rank:
 *   3 = Active 1-1 call peer (`activeCallPeerId`)
 *   2 = Open 1-1 direct chat peer (`priorityPeerId`) or actively speaking (`isSpeaking`)
 *   1 = Standard online peer (tie-broken by nearest XZ squared distance)
 */
export function selectVisibleRemoteSessionIds(
  playersById: Record<string, EphemeralPlayerSession>,
  selfSessionId: string | null,
  playerX: number,
  playerZ: number,
  maxVisible: number,
  priorityPeerId: string | null,
  activeCallPeerId: string | null,
  outAllowedSet: Set<string>
): void {
  outAllowedSet.clear();
  if (!Number.isFinite(maxVisible) || maxVisible <= 0) {
    return;
  }
  const budget = Math.floor(maxVisible);
  const safeX = Number.isFinite(playerX) ? playerX : 0;
  const safeZ = Number.isFinite(playerZ) ? playerZ : 0;

  let count = 0;
  for (const sid in playersById) {
    if (sid === selfSessionId) continue;
    const peer = playersById[sid];
    if (!peer) continue;

    let prio = 1;
    if (activeCallPeerId && sid === activeCallPeerId) {
      prio = 3;
    } else if (
      (priorityPeerId && sid === priorityPeerId) ||
      (peer.voiceState?.isSpeaking && peer.status === 'ACTIVE')
    ) {
      prio = 2;
    }

    const px = Number.isFinite(peer.transform?.x) ? peer.transform.x : 0;
    const pz = Number.isFinite(peer.transform?.z) ? peer.transform.z : 0;
    const dx = px - safeX;
    const dz = pz - safeZ;
    const dSq = dx * dx + dz * dz;

    _peerIds[count] = sid;
    _peerPrio[count] = prio;
    _peerDistSq[count] = dSq;
    _peerOrder[count] = count;
    count++;
  }

  _peerIds.length = count;
  _peerPrio.length = count;
  _peerDistSq.length = count;
  _peerOrder.length = count;

  if (count <= budget) {
    for (let i = 0; i < count; i++) {
      outAllowedSet.add(_peerIds[i]);
    }
    return;
  }

  // Insertion sort over index table for small N (<= 64) with zero allocations
  for (let i = 1; i < count; i++) {
    const idx = _peerOrder[i];
    const prio = _peerPrio[idx];
    const dSq = _peerDistSq[idx];
    let j = i - 1;
    while (j >= 0) {
      const cmpIdx = _peerOrder[j];
      const cmpPrio = _peerPrio[cmpIdx];
      const cmpDSq = _peerDistSq[cmpIdx];
      if (cmpPrio < prio || (cmpPrio === prio && cmpDSq > dSq)) {
        _peerOrder[j + 1] = cmpIdx;
        j--;
      } else {
        break;
      }
    }
    _peerOrder[j + 1] = idx;
  }

  for (let i = 0; i < budget; i++) {
    outAllowedSet.add(_peerIds[_peerOrder[i]]);
  }
}
