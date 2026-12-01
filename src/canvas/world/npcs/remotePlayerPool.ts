import * as THREE from 'three';
import type { EphemeralPlayerSession } from '../../../community/domain/entities';
import { SHIRT_PALETTES } from '../../../services/characterLoader';

interface RemoteAvatarEntry {
  sessionId: string;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  armL: THREE.Mesh;
  armR: THREE.Mesh;
  legL: THREE.Mesh;
  legR: THREE.Mesh;
  speakRing: THREE.Mesh;
  nameSprite: THREE.Sprite;
  nameTex: THREE.CanvasTexture;
  nameCanvas: HTMLCanvasElement;
  shirtMat: THREE.MeshStandardMaterial;
  localMats: THREE.Material[];
  localGeos: THREE.BufferGeometry[];
  targetX: number;
  targetY: number;
  targetZ: number;
  targetYaw: number;
  walkPhase: number;
  lastBadgeKey: string;
  lastStatus: string;
}

export class RemotePlayerPool {
  private readonly parentScene: THREE.Scene;
  private readonly entries: Map<string, RemoteAvatarEntry> = new Map();
  private readonly sharedSkinMat = new THREE.MeshStandardMaterial({ color: 0xffedd5, roughness: 0.55 });
  private readonly sharedHairMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78 });
  private readonly sharedRingGeo = new THREE.RingGeometry(0.45, 0.58, 20);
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
    const arr: THREE.Object3D[] = [];
    for (const entry of this.entries.values()) {
      arr.push(entry.root);
    }
    return arr;
  }

  private createEntry(session: EphemeralPlayerSession): RemoteAvatarEntry {
    const localGeos: THREE.BufferGeometry[] = [];
    const localMats: THREE.Material[] = [];

    const palette = SHIRT_PALETTES[session.appearance.robeColor] || SHIRT_PALETTES.lam;
    const robeColor = session.appearance.gender === 'female' ? palette.femaleShirt : palette.maleShirt;

    const shirtMat = new THREE.MeshStandardMaterial({
      color: robeColor,
      roughness: 0.72,
      transparent: false,
      opacity: 1.0,
    });
    localMats.push(shirtMat);

    const pantsMat = new THREE.MeshStandardMaterial({ color: palette.pants, roughness: 0.78 });
    localMats.push(pantsMat);

    const root = new THREE.Group();
    root.name = `RemoteMonk_${session.sessionId}`;
    root.userData.remoteSessionId = session.sessionId;
    root.position.set(session.transform.x, session.transform.y, session.transform.z);
    root.rotation.y = session.transform.yaw;

    const bodyGroup = new THREE.Group();
    bodyGroup.userData.remoteSessionId = session.sessionId;
    root.add(bodyGroup);

    // Torso
    const torsoGeo = new THREE.CylinderGeometry(0.24, 0.30, 0.72, 10);
    localGeos.push(torsoGeo);
    const torso = new THREE.Mesh(torsoGeo, shirtMat);
    torso.position.set(0, 0.88, 0);
    torso.castShadow = true;
    torso.userData.remoteSessionId = session.sessionId;
    bodyGroup.add(torso);

    // Head
    const headGeo = new THREE.SphereGeometry(0.22, 12, 10);
    localGeos.push(headGeo);
    const head = new THREE.Mesh(headGeo, this.sharedSkinMat);
    head.position.set(0, 1.44, 0);
    head.castShadow = true;
    head.userData.remoteSessionId = session.sessionId;
    bodyGroup.add(head);

    // Hair / Hat hint
    if (session.appearance.hairStyle !== 'shaved') {
      const hairGeo = new THREE.SphereGeometry(0.228, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56);
      localGeos.push(hairGeo);
      const hair = new THREE.Mesh(hairGeo, this.sharedHairMat);
      hair.position.set(0, 1.45, -0.01);
      bodyGroup.add(hair);

      if (session.appearance.hairStyle === 'bun') {
        const bunGeo = new THREE.SphereGeometry(0.08, 8, 8);
        localGeos.push(bunGeo);
        const bun = new THREE.Mesh(bunGeo, this.sharedHairMat);
        bun.position.set(0, 1.69, -0.06);
        bodyGroup.add(bun);
      }
    }

    // Limbs
    const armGeo = new THREE.CylinderGeometry(0.07, 0.06, 0.54, 8);
    localGeos.push(armGeo);
    const armL = new THREE.Mesh(armGeo, shirtMat);
    armL.position.set(-0.31, 0.90, 0);
    armL.castShadow = true;
    bodyGroup.add(armL);

    const armR = new THREE.Mesh(armGeo, shirtMat);
    armR.position.set(0.31, 0.90, 0);
    armR.castShadow = true;
    bodyGroup.add(armR);

    const legGeo = new THREE.CylinderGeometry(0.085, 0.075, 0.54, 8);
    localGeos.push(legGeo);
    const legL = new THREE.Mesh(legGeo, pantsMat);
    legL.position.set(-0.12, 0.28, 0);
    legL.castShadow = true;
    bodyGroup.add(legL);

    const legR = new THREE.Mesh(legGeo, pantsMat);
    legR.position.set(0.12, 0.28, 0);
    legR.castShadow = true;
    bodyGroup.add(legR);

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
    localMats.push(spriteMat);

    const nameSprite = new THREE.Sprite(spriteMat);
    nameSprite.position.set(0, 2.08, 0);
    nameSprite.scale.set(2.4, 0.6, 1);
    nameSprite.userData.remoteSessionId = session.sessionId;
    root.add(nameSprite);

    const entry: RemoteAvatarEntry = {
      sessionId: session.sessionId,
      root,
      bodyGroup,
      armL,
      armR,
      legL,
      legR,
      speakRing,
      nameSprite,
      nameTex,
      nameCanvas,
      shirtMat,
      localMats,
      localGeos,
      targetX: session.transform.x,
      targetY: session.transform.y,
      targetZ: session.transform.z,
      targetYaw: session.transform.yaw,
      walkPhase: 0,
      lastBadgeKey: '',
      lastStatus: session.status,
    };

    this.drawNameplate(entry, session);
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

    // Rounded pill backdrop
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

  private disposeEntry(entry: RemoteAvatarEntry): void {
    this.parentScene.remove(entry.root);
    entry.nameTex.dispose();
    for (let i = 0; i < entry.localGeos.length; i++) entry.localGeos[i].dispose();
    for (let i = 0; i < entry.localMats.length; i++) entry.localMats[i].dispose();
  }

  /**
   * Zero-Allocation per-frame remote avatar sync, smooth transform lerp, and 10m cleanup.
   */
  public update(
    delta: number,
    elapsedSec: number,
    playersById: Record<string, EphemeralPlayerSession>,
    selfSessionId: string | null
  ): void {
    // 1. Purge expired peers absent from playersById
    for (const [sid, entry] of this.entries.entries()) {
      const peer = playersById[sid];
      if (!peer || sid === selfSessionId) {
        this.disposeEntry(entry);
        this.entries.delete(sid);
      }
    }

    const lerpAlpha = 1 - Math.exp(-14 * Math.min(0.1, delta));

    // 2. Spawn or interpolate active / grace peers cleanly without heap allocations
    for (const sid in playersById) {
      if (sid === selfSessionId) continue;
      const peer = playersById[sid];
      let entry = this.entries.get(sid);
      if (!entry) {
        entry = this.createEntry(peer);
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
        const isGrace = peer.status === 'DISCONNECTED_GRACE';
        entry.shirtMat.transparent = isGrace;
        entry.shirtMat.opacity = isGrace ? 0.52 : 1.0;
        entry.shirtMat.needsUpdate = true;
      }

      // Speaking ground pulse
      entry.speakRing.visible = peer.voiceState.isSpeaking && peer.status === 'ACTIVE';
      if (entry.speakRing.visible) {
        const s = 1.0 + Math.sin(elapsedSec * 7.5) * 0.14;
        entry.speakRing.scale.set(s, s, 1);
      }

      this.drawNameplate(entry, peer);

      // Pose / Walking limb animation
      if (peer.transform.pose === 'SIT_EDGE') {
        entry.bodyGroup.position.y = -0.26;
        entry.bodyGroup.rotation.x = 0;
        entry.legL.rotation.x = -1.2;
        entry.legR.rotation.x = -1.2;
        entry.armL.rotation.x = -0.3;
        entry.armR.rotation.x = -0.3;
      } else if (peer.transform.pose === 'INCENSE_BOW') {
        entry.bodyGroup.position.y = 0;
        entry.bodyGroup.rotation.x = 0.28 + Math.sin(elapsedSec * 2.5) * 0.12;
        entry.armL.rotation.x = -0.9;
        entry.armR.rotation.x = -0.9;
        entry.legL.rotation.x = 0;
        entry.legR.rotation.x = 0;
      } else if (peer.transform.pose === 'LIE_DOWN') {
        entry.bodyGroup.position.y = 0.25;
        entry.bodyGroup.rotation.x = -Math.PI / 2;
        entry.legL.rotation.x = 0;
        entry.legR.rotation.x = 0;
        entry.armL.rotation.x = 0;
        entry.armR.rotation.x = 0;
      } else if (peer.transform.isMoving && peer.status === 'ACTIVE') {
        entry.bodyGroup.position.y = 0;
        entry.bodyGroup.rotation.x = 0;
        entry.walkPhase += delta * 9.0;
        const swing = Math.sin(entry.walkPhase) * 0.48;
        entry.legL.rotation.x = swing;
        entry.legR.rotation.x = -swing;
        entry.armL.rotation.x = -swing * 0.7;
        entry.armR.rotation.x = swing * 0.7;
      } else {
        entry.bodyGroup.position.y = 0;
        entry.bodyGroup.rotation.x = 0;
        entry.legL.rotation.x *= 0.85;
        entry.legR.rotation.x *= 0.85;
        entry.armL.rotation.x *= 0.85;
        entry.armR.rotation.x *= 0.85;
      }
    }
  }

  public dispose(): void {
    for (const entry of this.entries.values()) {
      this.disposeEntry(entry);
    }
    this.entries.clear();
    this.sharedSkinMat.dispose();
    this.sharedHairMat.dispose();
    this.sharedRingGeo.dispose();
    this.sharedRingMat.dispose();
  }
}
