import React from 'react';
import * as THREE from 'three';
import { createStylizedStoneLantern } from './environmentProps';

export interface ScriptureLibraryReturnData {
  group: THREE.Group;
  readingTableAnchor: THREE.Vector3;
  cushions: THREE.Vector3[];
  amberLights: THREE.PointLight[];
  dispose: () => void;
}

export interface ScriptureLibraryMaterials {
  matStoneGrey: THREE.Material;
  matRoofTile: THREE.Material;
  matWoodLim: THREE.Material;
  matTileBrick: THREE.Material;
  matGold?: THREE.Material;
  matBronze?: THREE.Material;
}

interface BookshelfSpec {
  readonly posX: number;
  readonly posZ: number;
  readonly rotY: number;
  readonly width: number;
  readonly height: number;
  readonly depth: number;
}

interface InstanceTransform {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly rotX: number;
  readonly rotY: number;
}

function createLibraryPlaqueTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#14110f';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

  ctx.fillStyle = '#fbbf24';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 42px "Noto Serif", Georgia, serif';
  ctx.fillText('藏 經 閣', canvas.width / 2, 46);

  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 24px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText('TÀNG KINH CÁC', canvas.width / 2, 92);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * TẠO TẬP HỢP NỘI THẤT SẢNH PHẢI TÀNG KINH CÁC (SCRIPTURE LIBRARY ENSEMBLE)
 * Đặt tại tâm Zone 9 (X = 28.5, Y = 0.60m khớp mặt sàn gỗ lim, Z = 13.0).
 * - Loại bỏ sàn trùng lắp gây Z-fighting với libFloor ở Y = 0.60m
 * - Dùng InstancedMesh cho toàn bộ cuộn kinh & tráp kinh (~4 draw calls thay cho ~600 mesh rời)
 * - Giá sách khoang hở quay mặt vào trung tâm điện để kinh sách hiện rõ ràng
 */
export function createScriptureLibraryEnsemble(
  materials: ScriptureLibraryMaterials,
  nightLightsRef: React.MutableRefObject<THREE.PointLight[]>
): ScriptureLibraryReturnData {
  const libGroup = new THREE.Group();
  libGroup.position.set(28.5, 0.6, 13.0);

  const ownedGeometries: THREE.BufferGeometry[] = [];
  const ownedMaterials: THREE.Material[] = [];
  const ownedTextures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMaterials.push(m);
    return m;
  };

  const { matStoneGrey } = materials;
  const matGold =
    materials.matGold ||
    trackMat(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.85 }));
  const matBronze =
    materials.matBronze ||
    trackMat(new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.45, metalness: 0.65 }));

  const matWoodDarkLim = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2b1810,
      roughness: 0.55,
      metalness: 0.15,
    })
  );
  const matCarpet = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7c2d12,
      roughness: 0.9,
    })
  );
  const matSutraSilkGold = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.4,
      metalness: 0.2,
    })
  );
  const matSutraPaper = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      roughness: 0.85,
      metalness: 0.0,
    })
  );
  const matLotusCushionSilk = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb45309,
      roughness: 0.65,
      metalness: 0.1,
    })
  );
  const matAmberFlame = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.8,
      roughness: 0.1,
    })
  );

  const amberLights: THREE.PointLight[] = [];
  const cushions: THREE.Vector3[] = [];

  // =========================================================================
  // 1. THẢM NỈ LEN THIỀN MÔN TRUNG TÂM (KHÔNG TRÙNG SÀN GỖ Y = 0.60m)
  // =========================================================================
  const carpetGeo = trackGeo(new THREE.BoxGeometry(6.8, 0.02, 11.4));
  const carpetMesh = new THREE.Mesh(carpetGeo, matCarpet);
  carpetMesh.position.set(-0.6, 0.01, 0);
  carpetMesh.receiveShadow = true;
  libGroup.add(carpetMesh);

  // =========================================================================
  // 2. HỆ THỐNG KỆ ĐẠI TẠNG KINH 4 TẦNG KHOANG HỞ + INSTANCED BOOKS/SCROLLS
  // =========================================================================
  const scrollTransforms: InstanceTransform[] = [];
  const scrollCapTransforms: InstanceTransform[] = [];
  const paperBookTransforms: InstanceTransform[] = [];
  const silkBookTransforms: InstanceTransform[] = [];

  const shelfSpecs: readonly BookshelfSpec[] = [
    // Kệ chính vách Đông (World X = 33.7, Z = 13.0) — local -X quay về tâm phòng
    { posX: 5.2, posZ: 0, rotY: 0, width: 11.0, height: 3.8, depth: 0.9 },
    // Kệ phụ vách Bắc (World X = 29.0, Z = 5.6) — rotY +PI/2 khiến local -X hướng +Z
    { posX: 0.5, posZ: -7.4, rotY: Math.PI / 2, width: 7.2, height: 3.4, depth: 0.9 },
    // Kệ phụ vách Nam (World X = 29.0, Z = 20.4) — rotY -PI/2 khiến local -X hướng -Z
    { posX: 0.5, posZ: 7.4, rotY: -Math.PI / 2, width: 7.2, height: 3.4, depth: 0.9 },
  ];

  const backBoardThickness = 0.08;
  const boardThickness = 0.06;

  for (const spec of shelfSpecs) {
    const shelfGroup = new THREE.Group();
    shelfGroup.position.set(spec.posX, 0, spec.posZ);
    shelfGroup.rotation.y = spec.rotY;

    // Tấm hậu sát tường (+X_local), để mặt -X_local mở hoàn toàn khoe kinh điển
    const backMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(backBoardThickness, spec.height, spec.width)),
      matWoodDarkLim
    );
    backMesh.position.set(spec.depth / 2 - backBoardThickness / 2, spec.height / 2, 0);
    backMesh.castShadow = true;
    backMesh.receiveShadow = true;
    shelfGroup.add(backMesh);

    // 3 hồi dọc (trái, giữa, phải) chia khoang kệ vững chãi
    const stileGeo = trackGeo(new THREE.BoxGeometry(spec.depth, spec.height, boardThickness));
    for (const sz of [-spec.width / 2 + boardThickness / 2, 0, spec.width / 2 - boardThickness / 2]) {
      const stile = new THREE.Mesh(stileGeo, matWoodDarkLim);
      stile.position.set(0, spec.height / 2, sz);
      stile.castShadow = true;
      stile.receiveShadow = true;
      shelfGroup.add(stile);
    }

    // 5 đợt ngang (chân đế, 3 đợt giữa, nóc kệ)
    const tierCount = 4;
    const plinthOffset = 0.14;
    const usableHeight = spec.height - plinthOffset - boardThickness;
    const tierHeight = usableHeight / tierCount;
    const plankGeo = trackGeo(new THREE.BoxGeometry(spec.depth - 0.02, boardThickness, spec.width));

    for (let t = 0; t <= tierCount; t++) {
      const boardY = plinthOffset + t * tierHeight;
      const plank = new THREE.Mesh(plankGeo, matWoodDarkLim);
      plank.position.set(-0.01, boardY, 0);
      plank.receiveShadow = true;
      shelfGroup.add(plank);
    }

    libGroup.add(shelfGroup);

    // Tính tọa độ từng cuộn kinh & tráp kinh đặt phía trước mặt kệ (-X_local) và gộp vào InstancedMesh
    const cosR = Math.cos(spec.rotY);
    const sinR = Math.sin(spec.rotY);
    const toGroupSpace = (lx: number, ly: number, lz: number) => ({
      x: spec.posX + lx * cosR + lz * sinR,
      y: ly,
      z: spec.posZ - lx * sinR + lz * cosR,
    });

    const booksCount = Math.floor((spec.width - 0.36) / 0.28);
    for (let t = 0; t < tierCount; t++) {
      const shelfTopY = plinthOffset + t * tierHeight + boardThickness / 2;
      for (let b = 0; b < booksCount; b++) {
        const localZ = -spec.width / 2 + 0.24 + b * 0.28;
        // Chừa khoảng trống cho vách chia giữa tại Z = 0
        if (Math.abs(localZ) < 0.12) continue;

        const isScroll = (t + b) % 3 === 0;
        if (isScroll) {
          const itemY = shelfTopY + 0.06;
          const pos = toGroupSpace(-0.12, itemY, localZ);
          scrollTransforms.push({ x: pos.x, y: pos.y, z: pos.z, rotX: Math.PI / 2, rotY: spec.rotY });

          const capL = toGroupSpace(-0.12, itemY, localZ - 0.13);
          const capR = toGroupSpace(-0.12, itemY, localZ + 0.13);
          scrollCapTransforms.push({ x: capL.x, y: capL.y, z: capL.z, rotX: Math.PI / 2, rotY: spec.rotY });
          scrollCapTransforms.push({ x: capR.x, y: capR.y, z: capR.z, rotX: Math.PI / 2, rotY: spec.rotY });
        } else {
          const bookHeight = 0.28;
          const itemY = shelfTopY + bookHeight / 2 + 0.005;
          const pos = toGroupSpace(-0.12, itemY, localZ);
          const targetList = b % 2 === 0 ? paperBookTransforms : silkBookTransforms;
          targetList.push({ x: pos.x, y: pos.y, z: pos.z, rotX: 0, rotY: spec.rotY });
        }
      }
    }
  }

  const dummy = new THREE.Object3D();
  const buildInstancedGroup = (
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    transforms: readonly InstanceTransform[]
  ) => {
    if (transforms.length === 0) return;
    const inst = new THREE.InstancedMesh(geometry, material, transforms.length);
    for (let i = 0; i < transforms.length; i++) {
      const tr = transforms[i];
      dummy.position.set(tr.x, tr.y, tr.z);
      dummy.rotation.set(0, tr.rotY, 0);
      if (tr.rotX !== 0) {
        dummy.rotateX(tr.rotX);
      }
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    libGroup.add(inst);
  };

  buildInstancedGroup(
    trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.24, 10)),
    matSutraSilkGold,
    scrollTransforms
  );
  buildInstancedGroup(
    trackGeo(new THREE.CylinderGeometry(0.072, 0.072, 0.02, 10)),
    matGold,
    scrollCapTransforms
  );
  buildInstancedGroup(
    trackGeo(new THREE.BoxGeometry(0.24, 0.28, 0.19)),
    matSutraPaper,
    paperBookTransforms
  );
  buildInstancedGroup(
    trackGeo(new THREE.BoxGeometry(0.24, 0.28, 0.19)),
    matSutraSilkGold,
    silkBookTransforms
  );

  // =========================================================================
  // 3. BÀN ĐỌC KINH THIỀN THẤP & BỒ ĐOÀN HOA SEN (ĐẶT KHÍT TRÊN THẢM Y = +0.02m)
  // =========================================================================
  const deskWidth = 2.4;
  const deskDepth = 0.95;
  const deskHeight = 0.52;

  const createSutraDesk = (posX: number, posZ: number, isCenterDesk: boolean) => {
    const deskGroup = new THREE.Group();
    deskGroup.position.set(posX, 0.02, posZ);

    const topMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(deskDepth, 0.08, deskWidth)),
      matWoodDarkLim
    );
    topMesh.position.set(0, deskHeight, 0);
    topMesh.castShadow = true;
    topMesh.receiveShadow = true;
    deskGroup.add(topMesh);

    const runnerMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(deskDepth + 0.04, 0.015, deskWidth * 0.55)),
      matSutraSilkGold
    );
    runnerMesh.position.set(0, deskHeight + 0.048, 0);
    deskGroup.add(runnerMesh);

    const legGeo = trackGeo(new THREE.BoxGeometry(0.12, deskHeight, 0.12));
    for (const sx of [-deskDepth / 2 + 0.12, deskDepth / 2 - 0.12]) {
      for (const sz of [-deskWidth / 2 + 0.15, deskWidth / 2 - 0.15]) {
        const leg = new THREE.Mesh(legGeo, matWoodDarkLim);
        leg.position.set(sx, deskHeight / 2, sz);
        deskGroup.add(leg);
      }
    }

    const standGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.02, 0.38));
    const standL = new THREE.Mesh(standGeo, matWoodDarkLim);
    standL.position.set(-0.06, deskHeight + 0.14, 0);
    standL.rotation.x = -Math.PI / 6;
    deskGroup.add(standL);

    const standR = new THREE.Mesh(standGeo, matWoodDarkLim);
    standR.position.set(-0.06, deskHeight + 0.14, 0);
    standR.rotation.x = Math.PI / 6;
    deskGroup.add(standR);

    const pageGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.015, 0.18));
    const openBookL = new THREE.Mesh(pageGeo, matSutraPaper);
    openBookL.position.set(-0.06, deskHeight + 0.18, -0.09);
    openBookL.rotation.x = -Math.PI / 6;
    deskGroup.add(openBookL);

    const openBookR = new THREE.Mesh(pageGeo, matSutraPaper);
    openBookR.position.set(-0.06, deskHeight + 0.18, 0.09);
    openBookR.rotation.x = Math.PI / 6;
    deskGroup.add(openBookR);

    const lotusLampBase = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 0.09, 14)),
      matBronze
    );
    lotusLampBase.position.set(deskDepth / 2 - 0.22, deskHeight + 0.045, deskWidth / 2 - 0.3);
    deskGroup.add(lotusLampBase);

    const lotusLampFlame = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.04, 10, 10)),
      matAmberFlame
    );
    lotusLampFlame.position.set(deskDepth / 2 - 0.22, deskHeight + 0.14, deskWidth / 2 - 0.3);
    deskGroup.add(lotusLampFlame);

    const candleLight = new THREE.PointLight(0xf59e0b, 1.4, 7.5, 1.5);
    candleLight.position.set(deskDepth / 2 - 0.22, deskHeight + 0.18, deskWidth / 2 - 0.3);
    candleLight.castShadow = false;
    nightLightsRef.current.push(candleLight);
    amberLights.push(candleLight);
    deskGroup.add(candleLight);

    if (isCenterDesk) {
      const miniBowl = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.14, 0.09, 0.12, 14)),
        matGold
      );
      miniBowl.position.set(-deskDepth / 2 + 0.25, deskHeight + 0.07, -deskWidth / 2 + 0.35);
      deskGroup.add(miniBowl);

      const miniWoodFish = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.09, 12, 10)),
        matWoodDarkLim
      );
      miniWoodFish.scale.set(1.2, 0.8, 1.0);
      miniWoodFish.position.set(-deskDepth / 2 + 0.25, deskHeight + 0.07, deskWidth / 2 - 0.35);
      deskGroup.add(miniWoodFish);

      const inkstone = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.16, 0.03, 0.12)),
        matStoneGrey
      );
      inkstone.position.set(deskDepth / 2 - 0.22, deskHeight + 0.045, -deskWidth / 2 + 0.3);
      deskGroup.add(inkstone);
    }

    return deskGroup;
  };

  const mainDesk = createSutraDesk(-0.5, 0.0, true);
  libGroup.add(mainDesk);

  // Bồ đoàn hoa sen chính cho người chơi tọa thiền đọc kinh (World X = 26.5, top Y = 0.74m, Z = 13.0)
  const playerCushion = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.42, 0.46, 0.12, 20)),
    matLotusCushionSilk
  );
  playerCushion.position.set(-2.0, 0.08, 0);
  playerCushion.receiveShadow = true;
  libGroup.add(playerCushion);

  const cushionBorder = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.43, 0.025, 8, 20)),
    matGold
  );
  cushionBorder.rotation.x = Math.PI / 2;
  cushionBorder.position.set(-2.0, 0.13, 0);
  libGroup.add(cushionBorder);

  const readingTableAnchor = new THREE.Vector3(26.5, 0.72, 13.0);
  cushions.push(readingTableAnchor);

  const sideCushionGeo = trackGeo(new THREE.CylinderGeometry(0.38, 0.42, 0.1, 16));
  for (const cz of [-2.4, 2.4]) {
    const sideCushion = new THREE.Mesh(sideCushionGeo, matLotusCushionSilk);
    sideCushion.position.set(-2.0, 0.07, cz);
    libGroup.add(sideCushion);
    cushions.push(new THREE.Vector3(26.5, 0.7, 13.0 + cz));
  }

  // =========================================================================
  // 4. BIỂN HOÀNH PHI CHẠM VÀNG "藏 經 閣 • TÀNG KINH CÁC" GẮN DƯỚI XÀ CỔNG TÂY
  // =========================================================================
  const plaqueGroup = new THREE.Group();
  plaqueGroup.position.set(-6.8, 4.95, 0);
  plaqueGroup.rotation.y = -Math.PI / 2;

  const plaqueTexture = createLibraryPlaqueTexture();
  if (plaqueTexture) {
    ownedTextures.push(plaqueTexture);
  }
  const plaqueFaceMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: plaqueTexture ? 0xffffff : 0x171717,
      map: plaqueTexture,
      roughness: 0.35,
      metalness: 0.25,
    })
  );

  const plaqueBoard = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.6, 0.85, 0.08)),
    plaqueFaceMat
  );
  plaqueGroup.add(plaqueBoard);

  const plaqueFrame = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.78, 1.0, 0.05)),
    matGold
  );
  plaqueFrame.position.set(0, 0, -0.045);
  plaqueGroup.add(plaqueFrame);
  libGroup.add(plaqueGroup);

  // 2 Đèn đá chiếu sáng lối vào (đặt khít mặt sàn gỗ Y = 0 local)
  for (const pz of [-2.8, 2.8]) {
    const pLantern = createStylizedStoneLantern(matStoneGrey);
    pLantern.scale.set(0.65, 0.65, 0.65);
    pLantern.position.set(-5.6, 0, pz);
    libGroup.add(pLantern);
  }

  return {
    group: libGroup,
    readingTableAnchor,
    cushions,
    amberLights,
    dispose: () => {
      ownedGeometries.forEach((g) => g.dispose());
      ownedMaterials.forEach((m) => m.dispose());
      ownedTextures.forEach((t) => t.dispose());
    },
  };
}
