import React from 'react';
import * as THREE from 'three';
import { createMountainStelePlaqueTexture } from '../textures';
import { createStylizedStoneLantern } from './environmentProps';

export interface MountainStoneStairsMaterials {
  matStoneGrey: THREE.Material;
  matLotusPlinth: THREE.Material;
  matGold: THREE.Material;
  matBronze: THREE.Material;
  matDarkTimber: THREE.Material;
  matAmberWood: THREE.Material;
}

export interface MountainStoneStairsReturnData {
  group: THREE.Group;
  steleAnchor: THREE.Vector3;
  cemeteryLights: THREE.PointLight[];
  update: (elapsedTime: number) => void;
  dispose: () => void;
}

/**
 * Procedural Factory: Cụm Kiến Trúc Đường Bậc Đá Sơn Tự & Đài Vọng Tháp Trang Nghiêm
 * Khu vực Đông-Bắc sân chùa: X in [25.4, 36.2], Z in [-7.6, +1.5]
 * - Cặp Trụ Biểu Nhị Trụ Đá đón khách hướng Nam tại Z = +0.8 (X = 26.4 & 32.6)
 * - Nhịp Thang Nam 6 bậc (Z: +0.6 -> -2.8, Y: 0.42 -> 1.62m) với lan can rồng & búp sen
 * - Đài Vọng Tháp (X: 26.0..33.0, Z: -7.2..-2.8, Y = 1.62m) lát đá hoa sen, Bia Đá Sơn Tự & Lư Hương Đồng
 * - Nhịp Thang Đông 6 bậc (X: 33.0 -> 35.8, Z: -6.4..-3.2, Y: 1.62 -> 0.42m) nối êm sang Bảo Tháp Men Ngọc
 * - 4 Cờ Phướn Ngũ Sắc Phật Giáo bay nhẹ (Zero-Allocation) & 4 Đèn Đá Cổ sáng ban đêm
 */
export function createMountainStoneStairsEnsemble(
  materials: MountainStoneStairsMaterials,
  nightLightsRef: React.MutableRefObject<THREE.PointLight[]>
): MountainStoneStairsReturnData {
  const group = new THREE.Group();
  group.name = 'MountainStoneStairsComplex';

  const localGeos: THREE.BufferGeometry[] = [];
  const localMats: THREE.Material[] = [];
  const localTexs: THREE.Texture[] = [];
  const cemeteryLights: THREE.PointLight[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    localGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    localMats.push(m);
    return m;
  };

  const { matStoneGrey, matLotusPlinth, matGold, matBronze, matDarkTimber, matAmberWood } = materials;

  // Dedicated solemn materials local to this monument
  const matMossGranite = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85, metalness: 0.08 })
  );
  const matDarkSteleStone = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.15 })
  );
  const matCrimsonLacquer = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.45, metalness: 0.18 })
  );
  const matPineFoliage = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.82, metalness: 0.02 })
  );
  const matJadeSlate = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.52, metalness: 0.15 })
  );
  const matIncenseGlow = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf97316,
      emissiveIntensity: 1.2,
    })
  );

  const steleTex = createMountainStelePlaqueTexture();
  localTexs.push(steleTex);
  const matSteleFront = trackMat(
    new THREE.MeshStandardMaterial({ map: steleTex, roughness: 0.48, metalness: 0.12 })
  );

  // =========================================================================
  // 1. CENTRAL TERRACE SUB-BASE & "ĐÀI VỌNG THÁP" PLATFORM (Y = 1.62m)
  // X in [26.0, 33.0], Z in [-7.2, -2.8]
  // =========================================================================
  const subBaseHeight = 2.02; // spans y = -0.40 up to y = 1.62
  const terraceFoundation = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(7.2, subBaseHeight, 4.6)),
    matLotusPlinth
  );
  terraceFoundation.position.set(29.5, 1.62 - subBaseHeight / 2, -5.0);
  terraceFoundation.receiveShadow = true;
  terraceFoundation.castShadow = true;
  group.add(terraceFoundation);

  // Upper dressed granite slab rim
  const terraceTopDeck = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(7.0, 0.14, 4.4)),
    matStoneGrey
  );
  terraceTopDeck.position.set(29.5, 1.555, -5.0);
  terraceTopDeck.receiveShadow = true;
  group.add(terraceTopDeck);

  // Inlaid octagonal stone + golden lotus medallion at terrace center (29.5, 1.62, -4.6)
  const medallionRim = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.45, 1.52, 0.03, 8)),
    matMossGranite
  );
  medallionRim.position.set(29.5, 1.625, -4.6);
  medallionRim.receiveShadow = true;
  group.add(medallionRim);

  const medallionGoldRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(1.12, 0.045, 8, 24)),
    matGold
  );
  medallionGoldRing.rotateX(Math.PI / 2);
  medallionGoldRing.position.set(29.5, 1.64, -4.6);
  group.add(medallionGoldRing);

  const medallionInner = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.88, 0.88, 0.02, 16)),
    matJadeSlate
  );
  medallionInner.position.set(29.5, 1.632, -4.6);
  medallionInner.receiveShadow = true;
  group.add(medallionInner);

  // =========================================================================
  // 2. SOUTH STAIRCASE FLIGHT (NHỊP THANG NAM: 6 BẬC ĐÁ XANH)
  // X in [26.8, 32.2], Z: +0.6 -> -2.8, Elevation: 0.42 -> 1.62m
  // =========================================================================
  const southStepCount = 6;
  const southZStart = 0.6;
  const southZEnd = -2.8;
  const southRun = (southZStart - southZEnd) / southStepCount; // 0.5667m per step
  const stepRise = (1.62 - 0.42) / southStepCount; // 0.20m per step

  for (let i = 0; i < southStepCount; i++) {
    const topY = 0.42 + (i + 1) * stepRise;
    const totalH = topY + 0.35; // buried deep beneath 0.0 so zero under-step gaps
    const centerZ = southZStart - (i + 0.5) * southRun;

    const stepBody = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(5.4, totalH, southRun + 0.04)),
      matStoneGrey
    );
    stepBody.position.set(29.5, topY - totalH / 2, centerZ);
    stepBody.castShadow = true;
    stepBody.receiveShadow = true;
    group.add(stepBody);

    // Carved dark granite front step nosing highlight
    const stepTrim = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(5.44, 0.06, 0.12)),
      matMossGranite
    );
    stepTrim.position.set(29.5, topY - 0.025, centerZ + southRun / 2 - 0.04);
    stepTrim.receiveShadow = true;
    group.add(stepTrim);
  }

  // Stepped Stone Cheek Walls (Thành thang đá) & Sloped Balustrades along South Flight (X = 26.4 & 32.6)
  for (const side of [-1, 1]) {
    const wallX = 29.5 + side * 3.1; // 26.4 and 32.6

    // Stepped stringer cheek wall supporting balustrade posts
    for (let i = 0; i < southStepCount; i++) {
      const topY = 0.42 + (i + 1) * stepRise + 0.55;
      const wallH = topY + 0.35;
      const centerZ = southZStart - (i + 0.5) * southRun;
      const cheek = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.46, wallH, southRun + 0.06)),
        matLotusPlinth
      );
      cheek.position.set(wallX, topY - wallH / 2, centerZ);
      cheek.castShadow = true;
      cheek.receiveShadow = true;
      group.add(cheek);
    }

    // Sloped upper handrail beam connecting bottom gate pillar to upper terrace corner post
    const railLen = Math.hypot(3.4, 1.2);
    const slopedRail = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.32, 0.18, railLen)),
      matStoneGrey
    );
    slopedRail.position.set(wallX, (1.42 + 2.55) / 2, (0.6 - 2.8) / 2);
    slopedRail.rotation.x = Math.atan2(1.2, 3.4);
    slopedRail.castShadow = true;
    group.add(slopedRail);

    // Mid-flight lotus finial post
    const midPost = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.44, 1.45, 0.44)),
      matMossGranite
    );
    midPost.position.set(wallX, 1.02 + 0.65, -1.1);
    midPost.castShadow = true;
    group.add(midPost);

    const midBud = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.18, 0.36, 8)), matGold);
    midBud.position.set(wallX, 1.02 + 1.52, -1.1);
    group.add(midBud);

    // Corner dragon-head lotus drum block at foot of stairs (Z = +1.3)
    const drumBase = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.68, 0.95, 0.72)),
      matLotusPlinth
    );
    drumBase.position.set(wallX, 0.42 + 0.32, 1.32);
    drumBase.castShadow = true;
    group.add(drumBase);

    const stoneDrum = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.56, 12)),
      matStoneGrey
    );
    stoneDrum.rotateZ(Math.PI / 2);
    stoneDrum.position.set(wallX, 0.42 + 0.88, 1.32);
    stoneDrum.castShadow = true;
    group.add(stoneDrum);
  }

  // =========================================================================
  // 3. EAST DESCENT FLIGHT (NHỊP THANG ĐÔNG NỐI SANG BẢO THÁP MEN NGỌC)
  // X: 33.0 -> 35.8, Z in [-6.4, -3.2], Elevation: 1.62 -> 0.42m
  // =========================================================================
  const eastStepCount = 6;
  const eastXStart = 33.0;
  const eastXEnd = 35.8;
  const eastRun = (eastXEnd - eastXStart) / eastStepCount; // 0.4667m per step

  for (let i = 0; i < eastStepCount; i++) {
    const topY = 1.62 - i * stepRise;
    const totalH = topY + 0.35;
    const centerX = eastXStart + (i + 0.5) * eastRun;

    const eStep = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(eastRun + 0.04, totalH, 3.2)),
      matStoneGrey
    );
    eStep.position.set(centerX, topY - totalH / 2, -4.8);
    eStep.castShadow = true;
    eStep.receiveShadow = true;
    group.add(eStep);

    const eTrim = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.10, 0.06, 3.24)),
      matMossGranite
    );
    eTrim.position.set(centerX + eastRun / 2 - 0.03, topY - 0.025, -4.8);
    group.add(eTrim);
  }

  // East Staircase Side Curbs & Balustrades (Z = -6.65 & -2.95)
  for (const curbZ of [-6.62, -2.98]) {
    for (let i = 0; i < eastStepCount; i++) {
      const topY = 1.62 - i * stepRise + 0.55;
      const wallH = topY + 0.35;
      const centerX = eastXStart + (i + 0.5) * eastRun;
      const eCheek = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(eastRun + 0.06, wallH, 0.42)),
        matLotusPlinth
      );
      eCheek.position.set(centerX, topY - wallH / 2, curbZ);
      eCheek.castShadow = true;
      group.add(eCheek);
    }

    const eastRailLen = Math.hypot(2.8, 1.2);
    const eRail = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(eastRailLen, 0.16, 0.28)),
      matStoneGrey
    );
    eRail.position.set(34.4, (2.45 + 1.25) / 2, curbZ);
    eRail.rotation.z = -Math.atan2(1.2, 2.8);
    eRail.castShadow = true;
    group.add(eRail);

    // End post at foot of East steps (X = 35.8)
    const eEndPost = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.42, 1.15, 0.42)),
      matMossGranite
    );
    eEndPost.position.set(35.8, 0.42 + 0.52, curbZ);
    eEndPost.castShadow = true;
    group.add(eEndPost);

    const eBud = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.16, 0.32, 8)), matGold);
    eBud.position.set(35.8, 0.42 + 1.22, curbZ);
    group.add(eBud);
  }

  // =========================================================================
  // 4. TERRACE BALUSTRADES (WEST X=26.0 & NORTH Z=-7.2)
  // =========================================================================
  // Helper builds flat balustrade segments with lotus-bud posts
  const addBalustradeRun = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    baseY: number,
    postCount: number
  ) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const runLen = Math.hypot(dx, dz);
    const midX = (x1 + x2) / 2;
    const midZ = (z1 + z2) / 2;
    const yaw = Math.atan2(dx, dz);

    // Lower plinth curb + top coping rail
    const lowerCurb = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.38, 0.34, runLen)),
      matLotusPlinth
    );
    lowerCurb.position.set(midX, baseY + 0.17, midZ);
    lowerCurb.rotation.y = yaw;
    lowerCurb.castShadow = true;
    group.add(lowerCurb);

    const topCoping = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.32, 0.16, runLen)),
      matStoneGrey
    );
    topCoping.position.set(midX, baseY + 0.92, midZ);
    topCoping.rotation.y = yaw;
    topCoping.castShadow = true;
    group.add(topCoping);

    // Carved vertical stone spindles
    const spindleCount = Math.max(4, Math.floor(runLen / 0.55));
    for (let s = 1; s < spindleCount; s++) {
      const t = s / spindleCount;
      const sp = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 0.56, 8)),
        matMossGranite
      );
      sp.position.set(x1 + dx * t, baseY + 0.58, z1 + dz * t);
      group.add(sp);
    }

    // Main square pillars + gold lotus finial buds
    for (let p = 0; p < postCount; p++) {
      const t = postCount === 1 ? 0.5 : p / (postCount - 1);
      const px = x1 + dx * t;
      const pz = z1 + dz * t;
      const post = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.42, 1.15, 0.42)),
        matLotusPlinth
      );
      post.position.set(px, baseY + 0.56, pz);
      post.castShadow = true;
      group.add(post);

      const finial = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.16, 0.34, 8)), matGold);
      finial.position.set(px, baseY + 1.28, pz);
      group.add(finial);
    }
  };

  // West terrace rail (X = 26.0, Z: -7.2 -> -2.8)
  addBalustradeRun(26.0, -7.2, 26.0, -2.8, 1.62, 4);
  // North terrace back rail (Z = -7.2, X: 26.0 -> 33.0)
  addBalustradeRun(26.0, -7.2, 33.0, -7.2, 1.62, 5);
  // Short South-West & South-East cheek connectors on terrace corners
  addBalustradeRun(26.0, -2.8, 26.45, -2.8, 1.62, 2);
  addBalustradeRun(32.55, -2.8, 33.0, -2.8, 1.62, 2);

  // =========================================================================
  // 5. SOUTH DUAL GATE PILLARS ("CẶP TRỤ BIỂU NHỊ TRỤ ĐÁ SƠN TỰ")
  // Centered at (26.4, 0.42, 0.8) and (32.6, 0.42, 0.8)
  // =========================================================================
  for (const side of [-1, 1]) {
    const gx = 29.5 + side * 3.1; // 26.4 & 32.6
    const gz = 0.8;
    const gatePillarGroup = new THREE.Group();
    gatePillarGroup.position.set(gx, 0.42, gz);

    // Buried stepped plinth foundation
    const plinthLow = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.26, 0.72, 1.26)),
      matLotusPlinth
    );
    plinthLow.position.set(0, 0.02, 0);
    plinthLow.castShadow = true;
    plinthLow.receiveShadow = true;
    gatePillarGroup.add(plinthLow);

    const plinthMid = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.56, 0.68, 0.46, 8)),
      matMossGranite
    );
    plinthMid.position.set(0, 0.56, 0);
    plinthMid.castShadow = true;
    gatePillarGroup.add(plinthMid);

    // Tall tapered stone pillar shaft
    const shaft = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.56, 3.65, 0.56)),
      matStoneGrey
    );
    shaft.position.set(0, 2.58, 0);
    shaft.castShadow = true;
    gatePillarGroup.add(shaft);

    // Crimson & gold ceremonial band collars
    for (const bandY of [1.55, 3.85]) {
      const band = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.62, 0.16, 0.62)),
        matCrimsonLacquer
      );
      band.position.set(0, bandY, 0);
      gatePillarGroup.add(band);

      const goldTrim = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.64, 0.05, 0.64)),
        matGold
      );
      goldTrim.position.set(0, bandY + 0.1, 0);
      gatePillarGroup.add(goldTrim);
    }

    // Capital lotus roof eaves + golden lotus-bud finial (total height ~5.2m)
    const capEave = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.92, 0.22, 0.92)),
      matMossGranite
    );
    capEave.position.set(0, 4.48, 0);
    capEave.castShadow = true;
    gatePillarGroup.add(capEave);

    const capLotus = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.40, 0.24, 0.28, 8)),
      matLotusPlinth
    );
    capLotus.position.set(0, 4.72, 0);
    gatePillarGroup.add(capLotus);

    const crownOrb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.24, 10, 10)), matGold);
    crownOrb.position.set(0, 4.98, 0);
    gatePillarGroup.add(crownOrb);

    const crownFlame = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.15, 0.42, 8)), matGold);
    crownFlame.position.set(0, 5.28, 0);
    gatePillarGroup.add(crownFlame);

    // Inner cantilevered timber bracket holding a warm hanging lantern facing path
    const bracketX = -side * 0.48;
    const arm = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.68, 0.12, 0.12)),
      matDarkTimber
    );
    arm.position.set(bracketX * 0.65, 3.55, 0);
    gatePillarGroup.add(arm);

    const hangCord = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 6)),
      matBronze
    );
    hangCord.position.set(bracketX, 3.30, 0);
    gatePillarGroup.add(hangCord);

    const gateLanternBody = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.20, 0.16, 0.36, 8)),
      matAmberWood
    );
    gateLanternBody.position.set(bracketX, 2.98, 0);
    gatePillarGroup.add(gateLanternBody);

    const gateLanternGlow = new THREE.PointLight(0xfde68a, 1.0, 11);
    gateLanternGlow.position.set(bracketX, 2.95, 0);
    nightLightsRef.current.push(gateLanternGlow);
    cemeteryLights.push(gateLanternGlow);
    gatePillarGroup.add(gateLanternGlow);

    group.add(gatePillarGroup);
  }

  // =========================================================================
  // 6. BIA ĐÁ SƠN TỰ ("NHẤT BỘ NHẤT LIÊN HOA") & LƯ HƯƠNG ĐỒNG
  // Centered on terrace North focal point: (29.5, 1.62, -6.75) & (29.5, 1.62, -5.85)
  // =========================================================================
  const steleAnchor = new THREE.Vector3(29.5, 1.62, -6.75);
  const steleGroup = new THREE.Group();
  steleGroup.position.copy(steleAnchor);

  const steleBase1 = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.75, 0.28, 0.85)),
    matLotusPlinth
  );
  steleBase1.position.set(0, 0.14, 0);
  steleBase1.castShadow = true;
  steleBase1.receiveShadow = true;
  steleGroup.add(steleBase1);

  const steleBase2 = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.40, 0.22, 0.62)),
    matMossGranite
  );
  steleBase2.position.set(0, 0.38, 0);
  steleGroup.add(steleBase2);

  // Dark carved stele slab
  const steleSlab = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.76, 2.25, 0.26)),
    matDarkSteleStone
  );
  steleSlab.position.set(0, 1.60, 0);
  steleSlab.castShadow = true;
  steleGroup.add(steleSlab);

  // Front inscribed gold-on-granite plaque plane (facing South +Z toward pilgrims)
  const stelePlaqueFace = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.52, 2.08)),
    matSteleFront
  );
  stelePlaqueFace.position.set(0, 1.60, 0.136);
  steleGroup.add(stelePlaqueFace);

  // Flanking granite pilasters
  for (const sx of [-0.98, 0.98]) {
    const pilaster = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.24, 2.38, 0.34)),
      matStoneGrey
    );
    pilaster.position.set(sx, 1.62, 0);
    pilaster.castShadow = true;
    steleGroup.add(pilaster);
  }

  // Curved carved cap roof over the stele with golden finial
  const steleCap = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.32, 1.55, 0.48, 4)),
    matJadeSlate
  );
  steleCap.rotateY(Math.PI / 4);
  steleCap.scale.set(1.25, 0.9, 0.55);
  steleCap.position.set(0, 2.94, 0);
  steleCap.castShadow = true;
  steleGroup.add(steleCap);

  const steleGoldBud = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.14, 0.34, 8)), matGold);
  steleGoldBud.position.set(0, 3.30, 0);
  steleGroup.add(steleGoldBud);

  group.add(steleGroup);

  // Ceremonial Bronze Tripod Censer in front of Stele (29.5, 1.62, -5.85)
  const censerGroup = new THREE.Group();
  censerGroup.position.set(29.5, 1.62, -5.85);

  const censerPlinth = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.48, 0.56, 0.24, 8)),
    matLotusPlinth
  );
  censerPlinth.position.set(0, 0.12, 0);
  censerPlinth.castShadow = true;
  censerGroup.add(censerPlinth);

  for (let legIdx = 0; legIdx < 3; legIdx++) {
    const ang = (legIdx / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.06, 0.04, 0.32, 6)),
      matBronze
    );
    leg.position.set(Math.cos(ang) * 0.24, 0.36, Math.sin(ang) * 0.24);
    censerGroup.add(leg);
  }

  const censerBowl = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.34, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.72)),
    matBronze
  );
  censerBowl.position.set(0, 0.62, 0);
  censerBowl.castShadow = true;
  censerGroup.add(censerBowl);

  const censerRim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.32, 0.035, 6, 16)),
    matGold
  );
  censerRim.rotateX(Math.PI / 2);
  censerRim.position.set(0, 0.68, 0);
  censerGroup.add(censerRim);

  for (const ix of [-0.06, 0, 0.06]) {
    const stick = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.28, 5)),
      matCrimsonLacquer
    );
    stick.position.set(ix, 0.80, 0);
    censerGroup.add(stick);

    const ember = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.02, 6, 6)), matIncenseGlow);
    ember.position.set(ix, 0.95, 0);
    censerGroup.add(ember);
  }

  const censerLight = new THREE.PointLight(0xfb923c, 0.7, 6);
  censerLight.position.set(0, 1.05, 0);
  nightLightsRef.current.push(censerLight);
  cemeteryLights.push(censerLight);
  censerGroup.add(censerLight);

  group.add(censerGroup);

  // =========================================================================
  // 7. TWO SCULPTED PINE BONSAI POTS FLANKING THE STELE
  // (26.9, 1.62, -6.2) and (32.1, 1.62, -6.2)
  // =========================================================================
  const buildPineBonsai = (bx: number, bz: number, flipX: number) => {
    const bGroup = new THREE.Group();
    bGroup.position.set(bx, 1.62, bz);

    const pot = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.56, 0.42, 0.48, 8)),
      matLotusPlinth
    );
    pot.position.set(0, 0.24, 0);
    pot.castShadow = true;
    bGroup.add(pot);

    const trunk = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.09, 0.16, 1.25, 7)),
      matDarkTimber
    );
    trunk.position.set(flipX * 0.08, 0.98, 0);
    trunk.rotation.z = -flipX * 0.22;
    trunk.castShadow = true;
    bGroup.add(trunk);

    const padOffsets: [number, number, number, number][] = [
      [flipX * 0.22, 1.56, 0.08, 0.56],
      [-flipX * 0.26, 1.22, 0.14, 0.42],
      [flipX * 0.34, 1.10, -0.14, 0.38],
      [0, 1.72, -0.12, 0.45],
    ];
    padOffsets.forEach(([px, py, pz, pr]) => {
      const pad = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(pr, pr * 1.12, 0.24, 9)),
        matPineFoliage
      );
      pad.position.set(px, py, pz);
      pad.castShadow = true;
      bGroup.add(pad);
    });

    group.add(bGroup);
  };

  buildPineBonsai(26.9, -6.2, 1);
  buildPineBonsai(32.1, -6.2, -1);

  // =========================================================================
  // 8. FOUR BUDDHIST FIVE-COLOR BANNERS ("CỜ PHƯỚN NGŨ SẮC PHẬT GIÁO")
  // Pre-cached references for Zero-Allocation wind sway inside update(elapsedTime)
  // =========================================================================
  const flagMeshes: { mesh: THREE.Group; phaseOffset: number }[] = [];
  const flagBandColors = [0x1d4ed8, 0xeab308, 0xdc2626, 0xf8fafc, 0xea580c];
  const flagBandMats = flagBandColors.map((col) =>
    trackMat(new THREE.MeshStandardMaterial({ color: col, roughness: 0.65, side: THREE.DoubleSide }))
  );

  const addBuddhistFlagPole = (fx: number, fy: number, fz: number, phaseOffset: number) => {
    const poleGroup = new THREE.Group();
    poleGroup.position.set(fx, fy, fz);

    // Stone socket base recessed below floor
    const socket = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.24, 0.30, 0.65, 8)),
      matLotusPlinth
    );
    socket.position.set(0, 0.12, 0);
    socket.castShadow = true;
    poleGroup.add(socket);

    // Lacquered pole (5.6m)
    const pole = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.055, 0.075, 5.6, 8)),
      matDarkTimber
    );
    pole.position.set(0, 2.8, 0);
    pole.castShadow = true;
    poleGroup.add(pole);

    const spear = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.11, 0.32, 8)), matGold);
    spear.position.set(0, 5.72, 0);
    poleGroup.add(spear);

    // Horizontal top cross-bar
    const crossBar = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.95, 6)),
      matGold
    );
    crossBar.rotateZ(Math.PI / 2);
    crossBar.position.set(0.42, 5.32, 0);
    poleGroup.add(crossBar);

    // Hanging vertical 5-color cloth banner pivot at cross-bar height
    const clothPivot = new THREE.Group();
    clothPivot.position.set(0.46, 5.28, 0);

    const bandH = 0.48;
    flagBandMats.forEach((bMat, bIdx) => {
      const band = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.72, bandH, 0.025)), bMat);
      band.position.set(0, -bandH * (bIdx + 0.5), 0);
      band.castShadow = true;
      clothPivot.add(band);
    });

    // Tapered golden tail tip
    const tail = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.28, 0.52, 4)), matGold);
    tail.rotateZ(Math.PI);
    tail.scale.set(1.2, 1.0, 0.12);
    tail.position.set(0, -bandH * 5 - 0.24, 0);
    clothPivot.add(tail);

    poleGroup.add(clothPivot);
    flagMeshes.push({ mesh: clothPivot, phaseOffset });
    group.add(poleGroup);
  };

  addBuddhistFlagPole(25.7, 0.42, 0.8, 0.0);
  addBuddhistFlagPole(33.3, 0.42, 0.8, 1.1);
  addBuddhistFlagPole(26.3, 1.62, -6.9, 2.2);
  addBuddhistFlagPole(32.7, 1.62, -6.9, 3.3);

  // =========================================================================
  // 9. FOUR STYLIZED STONE LANTERNS SYNCED WITH NIGHT LIGHTING SYSTEM
  // Grounded stone plinths on courtyard level (Y = 0.42m) flanking steps
  // =========================================================================
  const lanternCoords: [number, number][] = [
    [25.6, -0.6],
    [33.4, -0.6],
    [36.0, -6.75],
    [36.0, -2.85],
  ];
  lanternCoords.forEach(([lx, lz]) => {
    const lantern = createStylizedStoneLantern(matStoneGrey);
    lantern.position.set(lx, 0.42, lz);
    group.add(lantern);

    const pLight = new THREE.PointLight(0xfef08a, 0.9, 12);
    pLight.position.set(lx, 2.45, lz);
    nightLightsRef.current.push(pLight);
    cemeteryLights.push(pLight);
    group.add(pLight);
  });

  // =========================================================================
  // ZERO-ALLOCATION UPDATE & RESOURCE DISPOSAL
  // =========================================================================
  const update = (elapsedTime: number) => {
    for (let i = 0; i < flagMeshes.length; i++) {
      const f = flagMeshes[i];
      const wave = Math.sin(elapsedTime * 1.45 + f.phaseOffset);
      f.mesh.rotation.z = 0.05 + wave * 0.045;
      f.mesh.rotation.x = Math.cos(elapsedTime * 1.1 + f.phaseOffset) * 0.03;
    }
  };

  const dispose = () => {
    for (let i = 0; i < localGeos.length; i++) localGeos[i].dispose();
    for (let i = 0; i < localMats.length; i++) localMats[i].dispose();
    for (let i = 0; i < localTexs.length; i++) localTexs[i].dispose();
  };

  return {
    group,
    steleAnchor,
    cemeteryLights,
    update,
    dispose,
  };
}
