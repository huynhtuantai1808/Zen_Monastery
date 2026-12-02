import * as THREE from 'three';
import type { EphemeralPlayerSession } from '../../../community/domain/entities';
import {
  selectVisibleRemoteSessionIds,
  shouldUpdateStep,
  type PerformanceProfile,
} from '../../../performance/domain';
import {
  loadChibiCharacter,
  type ChibiCharacterRig,
} from '../../../services/characterLoader';
import type {
  AccessoryType,
  CharacterAppearance,
  GenderType,
  HairStyleType,
  RobeColorType,
} from '../../../types/game';

type RemoteActionName = 'idle' | 'walk' | 'sit' | 'incenseBow';

interface RemoteAvatarEntry {
  sessionId: string;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  hitProxy: THREE.Mesh;
  rig: ChibiCharacterRig | null;
  rigLoadSeq: number;
  disposed: boolean;
  currentAction: RemoteActionName;
  lastGender: GenderType;
  lastRobeColor: RobeColorType;
  lastHairStyle: HairStyleType;
  lastAccessory: AccessoryType;
  speakRing: THREE.Mesh;
  nameSprite: THREE.Sprite;
  nameTex: THREE.CanvasTexture;
  nameCanvas: HTMLCanvasElement;
  spriteMat: THREE.SpriteMaterial;
  targetX: number;
  targetY: number;
  targetZ: number;
  targetYaw: number;
  lastBadgeKey: string;
  lastStatus: string;
  pendingDelta: number;
  lastSeenOrder: number;
}

function disposeChibiModelGroup(modelGroup: THREE.Group): void {
  modelGroup.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      mesh.geometry?.dispose();
      const disposeMat = (mat: THREE.Material) => {
        const standard = mat as THREE.MeshStandardMaterial & {
          map?: THREE.Texture | null;
        };
        if (standard.map && !standard.map.userData?.sharedFaceTexture) {
          standard.map.dispose();
        }
        // Preserve module-level gradientMap (toonGrad) and shared face textures across all Chibi rigs
        mat.dispose();
      };
      if (Array.isArray(mesh.material)) {
        for (let i = 0; i < mesh.material.length; i++) {
          disposeMat(mesh.material[i]);
        }
      } else if (mesh.material) {
        disposeMat(mesh.material);
      }
    }
  });
}

function applyGraceOpacity(modelGroup: THREE.Group, isGrace: boolean): void {
  modelGroup.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      const updateMat = (mat: THREE.Material) => {
        if (mat.userData.origTransparent === undefined) {
          mat.userData.origTransparent = mat.transparent;
          mat.userData.origOpacity = mat.opacity;
        }
        mat.transparent = isGrace || Boolean(mat.userData.origTransparent);
        mat.opacity = isGrace ? 0.52 : Number(mat.userData.origOpacity ?? 1);
        mat.needsUpdate = true;
      };
      if (Array.isArray(mesh.material)) {
        for (let i = 0; i < mesh.material.length; i++) {
          updateMat(mesh.material[i]);
        }
      } else if (mesh.material) {
        updateMat(mesh.material);
      }
    }
  });
}

export class RemotePlayerPool {
  private readonly parentScene: THREE.Scene;
  private readonly entries: Map<string, RemoteAvatarEntry> = new Map();
  private readonly allowedVisibleSet: Set<string> = new Set();
  private readonly interactableScratch: THREE.Object3D[] = [];
  private readonly sharedHitGeo = new THREE.CylinderGeometry(0.45, 0.45, 1.85, 8);
  private readonly sharedHitMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  private readonly sharedRingGeo = new THREE.RingGeometry(0.48, 0.62, 20);
  private readonly sharedRingMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85,
  });

  constructor(scene: THREE.Scene) {
    this.parentScene = scene;
    this.sharedRingGeo.rotateX(-Math.PI / 2);
  }

  public getInteractableGroups(): THREE.Object3D[] {
    let idx = 0;
    for (const entry of this.entries.values()) {
      if (entry.root.visible) {
        this.interactableScratch[idx++] = entry.root;
      }
    }
    this.interactableScratch.length = idx;
    return this.interactableScratch;
  }

  private loadRigForEntry(entry: RemoteAvatarEntry, appearance: CharacterAppearance): void {
    const seq = ++entry.rigLoadSeq;
    void loadChibiCharacter(appearance)
      .then((rig) => {
        if (entry.disposed || seq !== entry.rigLoadSeq) {
          rig.mixer.stopAllAction();
          disposeChibiModelGroup(rig.modelGroup);
          return;
        }

        if (entry.rig) {
          entry.rig.mixer.stopAllAction();
          entry.bodyGroup.remove(entry.rig.modelGroup);
          disposeChibiModelGroup(entry.rig.modelGroup);
        }

        rig.modelGroup.traverse((child) => {
          child.userData.remoteSessionId = entry.sessionId;
        });

        applyGraceOpacity(rig.modelGroup, entry.lastStatus === 'DISCONNECTED_GRACE');
        rig.actions.idle.play();

        entry.rig = rig;
        entry.currentAction = 'idle';
        entry.bodyGroup.add(rig.modelGroup);
      })
      .catch(() => {
        // Keep proxy clickable if WebGL/canvas rig fails asynchronously
      });
  }

  private createEntry(session: EphemeralPlayerSession): RemoteAvatarEntry {
    const root = new THREE.Group();
    root.name = `RemoteMonk_${session.sessionId}`;
    root.userData.remoteSessionId = session.sessionId;
    root.position.set(session.transform.x, session.transform.y, session.transform.z);
    root.rotation.y = session.transform.yaw;

    const bodyGroup = new THREE.Group();
    bodyGroup.userData.remoteSessionId = session.sessionId;
    root.add(bodyGroup);

    // Lightweight invisible cylinder collider ensures immediate raycasting before async Chibi rig attaches
    const hitProxy = new THREE.Mesh(this.sharedHitGeo, this.sharedHitMat);
    hitProxy.position.set(0, 0.95, 0);
    hitProxy.userData.remoteSessionId = session.sessionId;
    bodyGroup.add(hitProxy);

    // Ground Voice Speaking Pulse Ring
    const speakRing = new THREE.Mesh(this.sharedRingGeo, this.sharedRingMat);
    speakRing.position.set(0, 0.04, 0);
    speakRing.visible = false;
    root.add(speakRing);

    // Floating Nameplate CanvasTexture Sprite
    const nameCanvas = document.createElement('canvas');
    nameCanvas.width = 320;
    nameCanvas.height = 80;
    const nameTex = new THREE.CanvasTexture(nameCanvas);
    const spriteMat = new THREE.SpriteMaterial({ map: nameTex, transparent: true, depthTest: false });

    const nameSprite = new THREE.Sprite(spriteMat);
    nameSprite.position.set(0, 2.25, 0);
    nameSprite.scale.set(2.4, 0.6, 1);
    nameSprite.userData.remoteSessionId = session.sessionId;
    root.add(nameSprite);

    const entry: RemoteAvatarEntry = {
      sessionId: session.sessionId,
      root,
      bodyGroup,
      hitProxy,
      rig: null,
      rigLoadSeq: 0,
      disposed: false,
      currentAction: 'idle',
      lastGender: session.appearance.gender,
      lastRobeColor: session.appearance.robeColor,
      lastHairStyle: session.appearance.hairStyle,
      lastAccessory: session.appearance.accessory,
      speakRing,
      nameSprite,
      nameTex,
      nameCanvas,
      spriteMat,
      targetX: session.transform.x,
      targetY: session.transform.y,
      targetZ: session.transform.z,
      targetYaw: session.transform.yaw,
      lastBadgeKey: '',
      lastStatus: session.status,
      pendingDelta: 0,
      lastSeenOrder: 0,
    };

    this.drawNameplate(entry, session);
    this.loadRigForEntry(entry, session.appearance);
    this.parentScene.add(root);
    this.entries.set(session.sessionId, entry);
    return entry;
  }

  private drawNameplate(entry: RemoteAvatarEntry, session: EphemeralPlayerSession): void {
    const key = `${session.appearance.name}|${session.status}|${session.voiceState.isSpeaking ? 1 : 0}`;
    if (key === entry.lastBadgeKey) return;
    entry.lastBadgeKey = key;

    const ctx = entry.nameCanvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, 320, 80);

    ctx.fillStyle =
      session.status === 'DISCONNECTED_GRACE' ? 'rgba(30, 41, 59, 0.72)' : 'rgba(24, 24, 27, 0.82)';
    ctx.beginPath();
    ctx.roundRect(16, 14, 288, 50, 22);
    ctx.fill();

    ctx.strokeStyle = session.voiceState.isSpeaking
      ? '#34d399'
      : session.status === 'DISCONNECTED_GRACE'
        ? '#94a3b8'
        : '#f472b6';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillStyle = session.status === 'DISCONNECTED_GRACE' ? '#cbd5e1' : '#fef3c7';

    const prefix = session.voiceState.isSpeaking ? '🔊 ' : '';
    const suffix = session.status === 'DISCONNECTED_GRACE' ? ' [Tạm vắng]' : '';
    ctx.fillText(`${prefix}${session.appearance.name}${suffix}`, 160, 40, 268);

    entry.nameTex.needsUpdate = true;
  }

  private syncRigAnimation(
    entry: RemoteAvatarEntry,
    peer: EphemeralPlayerSession,
    delta: number
  ): void {
    const rig = entry.rig;
    if (!rig) return;

    let target: RemoteActionName = 'idle';
    if (peer.transform.pose === 'LIE_DOWN') {
      entry.bodyGroup.position.y = 0.25;
      entry.bodyGroup.rotation.x = -Math.PI / 2;
    } else {
      entry.bodyGroup.position.y = 0;
      entry.bodyGroup.rotation.x = 0;
      if (peer.transform.isMoving && peer.status === 'ACTIVE') {
        target = 'walk';
      } else if (peer.transform.pose === 'SIT_EDGE') {
        target = 'sit';
      } else if (peer.transform.pose === 'INCENSE_BOW') {
        target = 'incenseBow';
      }
    }

    if (target !== entry.currentAction) {
      const prevAction = rig.actions[entry.currentAction];
      const nextAction = rig.actions[target];
      if (prevAction && nextAction && prevAction !== nextAction) {
        nextAction.reset().enabled = true;
        nextAction.setEffectiveTimeScale(target === 'walk' ? 1.15 : 1.0);
        nextAction.setEffectiveWeight(1.0);
        prevAction.crossFadeTo(nextAction, 0.22, true);
        nextAction.play();
      } else if (nextAction) {
        nextAction.reset().play();
      }
      entry.currentAction = target;
    }

    rig.mixer.update(delta);
  }

  private disposeEntry(entry: RemoteAvatarEntry): void {
    entry.disposed = true;
    entry.rigLoadSeq++;
    this.parentScene.remove(entry.root);
    entry.nameTex.dispose();
    entry.spriteMat.dispose();
    if (entry.rig) {
      entry.rig.mixer.stopAllAction();
      disposeChibiModelGroup(entry.rig.modelGroup);
      entry.rig = null;
    }
  }

  /**
   * Zero-Allocation per-frame remote avatar sync, crowd priority budget, strided animation, and 10m cleanup.
   */
  public update(
    delta: number,
    elapsedSec: number,
    playersById: Record<string, EphemeralPlayerSession>,
    selfSessionId: string | null,
    playerX: number = 0,
    playerZ: number = 0,
    profile?: PerformanceProfile,
    stepCount: number = 0,
    priorityPeerId: string | null = null,
    activeCallPeerId: string | null = null
  ): void {
    const maxVisible = profile ? profile.maxRemoteAvatars : 24;
    const remoteStride = profile ? profile.remoteUpdateStride : 1;

    // 1. Select priority + nearest visible remote peers without heap allocations
    selectVisibleRemoteSessionIds(
      playersById,
      selfSessionId,
      playerX,
      playerZ,
      maxVisible,
      priorityPeerId,
      activeCallPeerId,
      this.allowedVisibleSet
    );

    // 2. Purge expired peers absent from playersById & cap hidden pooled rigs cleanly
    const softCacheCap = maxVisible + 6;
    for (const [sid, entry] of this.entries.entries()) {
      const peer = playersById[sid];
      if (!peer || sid === selfSessionId) {
        this.disposeEntry(entry);
        this.entries.delete(sid);
      } else if (!this.allowedVisibleSet.has(sid)) {
        entry.root.visible = false;
        if (this.entries.size > softCacheCap) {
          this.disposeEntry(entry);
          this.entries.delete(sid);
        }
      }
    }

    const lerpAlpha = 1 - Math.exp(-14 * Math.min(0.1, delta));
    let phaseIdx = 0;

    // 3. Spawn or interpolate budgeted visible peers without heap allocations
    for (const sid in playersById) {
      if (sid === selfSessionId) continue;
      if (!this.allowedVisibleSet.has(sid)) continue;
      const peer = playersById[sid];
      let entry = this.entries.get(sid);
      if (!entry) {
        entry = this.createEntry(peer);
      }
      entry.root.visible = true;
      entry.lastSeenOrder = stepCount;

      // Rebuild rig only if appearance attributes changed (zero string alloc per frame)
      if (
        peer.appearance.gender !== entry.lastGender ||
        peer.appearance.robeColor !== entry.lastRobeColor ||
        peer.appearance.hairStyle !== entry.lastHairStyle ||
        peer.appearance.accessory !== entry.lastAccessory
      ) {
        entry.lastGender = peer.appearance.gender;
        entry.lastRobeColor = peer.appearance.robeColor;
        entry.lastHairStyle = peer.appearance.hairStyle;
        entry.lastAccessory = peer.appearance.accessory;
        this.loadRigForEntry(entry, peer.appearance);
      }

      entry.targetX = peer.transform.x;
      entry.targetY = peer.transform.y;
      entry.targetZ = peer.transform.z;
      entry.targetYaw = peer.transform.yaw;

      entry.root.position.x += (entry.targetX - entry.root.position.x) * lerpAlpha;
      entry.root.position.y += (entry.targetY - entry.root.position.y) * lerpAlpha;
      entry.root.position.z += (entry.targetZ - entry.root.position.z) * lerpAlpha;

      let dYaw = entry.targetYaw - entry.root.rotation.y;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      entry.root.rotation.y += dYaw * lerpAlpha;

      // Translucent resting appearance during 10-min grace window
      if (entry.lastStatus !== peer.status) {
        entry.lastStatus = peer.status;
        if (entry.rig) {
          applyGraceOpacity(entry.rig.modelGroup, peer.status === 'DISCONNECTED_GRACE');
        }
      }

      // Speaking ground pulse
      entry.speakRing.visible = peer.voiceState.isSpeaking && peer.status === 'ACTIVE';
      if (entry.speakRing.visible) {
        const s = 1.0 + Math.sin(elapsedSec * 7.5) * 0.14;
        entry.speakRing.scale.set(s, s, 1);
      }

      this.drawNameplate(entry, peer);

      // Strided mixer stepping keeps smooth playback while cutting bone matrix cost on SAVER
      entry.pendingDelta += delta;
      if (shouldUpdateStep(stepCount, remoteStride, phaseIdx++)) {
        const stepDelta = Math.min(0.12, entry.pendingDelta);
        entry.pendingDelta = 0;
        this.syncRigAnimation(entry, peer, stepDelta);
      }
    }
  }

  public dispose(): void {
    for (const entry of this.entries.values()) {
      this.disposeEntry(entry);
    }
    this.entries.clear();
    this.sharedHitGeo.dispose();
    this.sharedHitMat.dispose();
    this.sharedRingGeo.dispose();
    this.sharedRingMat.dispose();
  }
}
