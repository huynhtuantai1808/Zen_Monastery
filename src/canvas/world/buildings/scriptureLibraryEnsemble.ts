import React from 'react';
import * as THREE from 'three';
import { createStylizedStoneLantern } from './environmentProps';

export interface ScriptureLibraryReturnData {
  group: THREE.Group;
  readingTableAnchor: THREE.Vector3;
  cushions: THREE.Vector3[];
  amberLights: THREE.PointLight[];
}

export interface ScriptureLibraryMaterials {
  matStoneGrey: THREE.Material;
  matRoofTile: THREE.Material;
  matWoodLim: THREE.Material;
  matTileBrick: THREE.Material;
  matGold?: THREE.Material;
  matBronze?: THREE.Material;
}

/**
 * TẠO TẬP HỢP KIẾN TRÚC & NỘI THẤT SẢNH PHẢI TÀNG KINH CÁC (SCRIPTURE LIBRARY ENSEMBLE)
 * Vị trí trung tâm Sảnh Phải (Đông Lang): X = 24.0, Y = 0.42, Z = 13.0
 * Bao gồm:
 * - Hệ thống tủ sách kinh gỗ lim cao 4 tầng sát vách, chứa hàng trăm cuộn kinh vàng & tráp kinh cổ
 * - Dãy bàn đọc kinh thiền thấp (Low Sutra Desks) trải lụa vàng, có giá đỡ kinh & bút nghiên
 * - Bộ chuông mõ pháp bảo mini trên bàn đọc kinh
 * - Các bồ đoàn hoa sen thêu chỉ vàng để Phật tử quỳ/ngồi đọc kinh
 * - Đèn dầu hoa sen phát ánh sáng vàng ấm 2200K thanh tịnh
 * - Biển hoành phi chạm thếp vàng: "TÀNG KINH CÁC" (藏 經 閣)
 */
export function createScriptureLibraryEnsemble(
  materials: ScriptureLibraryMaterials,
  nightLightsRef: React.MutableRefObject<THREE.PointLight[]>
): ScriptureLibraryReturnData {
  const libGroup = new THREE.Group();
  // Aligned cleanly with Zone 9 Tàng Kinh Các architectural shell (centered at X: 28.5, Z: 13.0)
  libGroup.position.set(28.5, 0.42, 13.0);

  const { matStoneGrey } = materials;
  const matGold = materials.matGold || new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.85 });
  const matBronze = materials.matBronze || new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.45, metalness: 0.65 });

  // Vật liệu chuyên biệt cho Tàng Kinh Các
  const matWoodDarkLim = new THREE.MeshStandardMaterial({
    color: 0x2b1810,
    roughness: 0.55,
    metalness: 0.15,
  });

  const matSutraSilkGold = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.4,
    metalness: 0.2,
  });

  const matSutraPaper = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    roughness: 0.85,
    metalness: 0.0,
  });

  const matLotusCushionSilk = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    roughness: 0.65,
    metalness: 0.1,
  });

  const matAmberFlame = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.8,
    roughness: 0.1,
  });

  const amberLights: THREE.PointLight[] = [];
  const cushions: THREE.Vector3[] = [];

  // =========================================================================
  // 1. SÀN GỖ KHẢM NỘI ĐIỆN & THẢM THIỀN TRUNG TÂM TÀNG KINH CÁC
  // =========================================================================
  const floorGeo = new THREE.BoxGeometry(11.6, 0.18, 15.2);
  const floorMesh = new THREE.Mesh(floorGeo, matWoodDarkLim);
  floorMesh.position.set(0.2, 0.09, 0);
  floorMesh.receiveShadow = true;
  libGroup.add(floorMesh);

  // Thảm nỉ len thiền môn trung tâm (chạy dài theo hướng đọc kinh)
  const carpetMesh = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 0.02, 11.4),
    new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.9 })
  );
  carpetMesh.position.set(-0.6, 0.19, 0);
  carpetMesh.receiveShadow = true;
  libGroup.add(carpetMesh);

  // =========================================================================
  // 2. HỆ THỐNG KỆ ĐẠI TẠNG KINH GỖ LIM CAO 4 TẦNG (SUTRA BOOKSHELVES)
  // =========================================================================
  // Kệ sách vách sau (phía Đông: X = +3.6m chạy dọc Z từ -4m đến +4m)
  const createBookshelf = (width: number, height: number, depth: number) => {
    const shelfGroup = new THREE.Group();

    // Khung gỗ chính
    const frameMesh = new THREE.Mesh(new THREE.BoxGeometry(depth, height, width), matWoodDarkLim);
    frameMesh.position.set(0, height / 2, 0);
    frameMesh.castShadow = true;
    frameMesh.receiveShadow = true;
    shelfGroup.add(frameMesh);

    // 4 ngăn tầng chứa kinh
    const tierCount = 4;
    const tierHeight = height / tierCount;
    for (let t = 0; t < tierCount; t++) {
      const shelfY = 0.2 + t * tierHeight;

      // Các tập kinh xếp hàng trên ngăn
      const booksCount = Math.floor(width / 0.28);
      for (let b = 0; b < booksCount; b++) {
        const offsetZ = -width / 2 + 0.18 + b * 0.28;
        const isScroll = (t + b) % 3 === 0;

        if (isScroll) {
          // Cuộn kinh thư gấm vàng quấn lụa
          const scroll = new THREE.Mesh(
            new THREE.CylinderGeometry(0.065, 0.065, 0.26, 12),
            matSutraSilkGold
          );
          scroll.rotation.x = Math.PI / 2;
          scroll.position.set(0.04, shelfY + 0.08, offsetZ);
          shelfGroup.add(scroll);

          // Trục cuốn gỗ hai đầu
          const capL = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.02, 12), matGold);
          capL.position.set(0.04, shelfY + 0.08, offsetZ - 0.14);
          shelfGroup.add(capL);
          const capR = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.02, 12), matGold);
          capR.position.set(0.04, shelfY + 0.08, offsetZ + 0.14);
          shelfGroup.add(capR);
        } else {
          // Tráp kinh bìa cứng đóng chỉ gấm
          const bookWidth = 0.22;
          const bookHeight = 0.28;
          const bookDepth = 0.24;
          const book = new THREE.Mesh(
            new THREE.BoxGeometry(bookDepth, bookHeight, bookWidth),
            (b % 2 === 0) ? matSutraPaper : matSutraSilkGold
          );
          book.position.set(0.02, shelfY + bookHeight / 2 + 0.02, offsetZ);
          shelfGroup.add(book);
        }
      }
    }

    return shelfGroup;
  };

  // Kệ sách chính vách phía Đông (X_local = +5.2m -> World X = 33.7m)
  const eastShelf = createBookshelf(11.0, 3.8, 0.9);
  eastShelf.position.set(5.2, 0.18, 0);
  libGroup.add(eastShelf);

  // Kệ sách phụ vách phía Bắc (Z_local = -7.4m -> World Z = 5.6m)
  const northShelf = createBookshelf(7.2, 3.4, 0.9);
  northShelf.rotation.y = Math.PI / 2;
  northShelf.position.set(0.5, 0.18, -7.4);
  libGroup.add(northShelf);

  // Kệ sách phụ vách phía Nam (Z_local = +7.4m -> World Z = 20.4m)
  const southShelf = createBookshelf(7.2, 3.4, 0.9);
  southShelf.rotation.y = -Math.PI / 2;
  southShelf.position.set(0.5, 0.18, 7.4);
  libGroup.add(southShelf);

  // =========================================================================
  // 3. DÃY BÀN ĐỌC KINH THIỀN THẤP (LOW SUTRA READING DESKS)
  // Bàn trung tâm chính (X = -0.6m, Z = 0)
  // =========================================================================
  const deskWidth = 2.4;
  const deskDepth = 0.95;
  const deskHeight = 0.52;

  const createSutraDesk = (posX: number, posZ: number, isCenterDesk: boolean) => {
    const deskGroup = new THREE.Group();
    deskGroup.position.set(posX, 0.18, posZ);

    // Mặt bàn gỗ lim
    const topMesh = new THREE.Mesh(new THREE.BoxGeometry(deskDepth, 0.08, deskWidth), matWoodDarkLim);
    topMesh.position.set(0, deskHeight, 0);
    topMesh.castShadow = true;
    deskGroup.add(topMesh);

    // Khăn trải bàn lụa vàng thiền môn
    const runnerMesh = new THREE.Mesh(new THREE.BoxGeometry(deskDepth + 0.04, 0.015, deskWidth * 0.55), matSutraSilkGold);
    runnerMesh.position.set(0, deskHeight + 0.045, 0);
    deskGroup.add(runnerMesh);

    // Chân bàn gỗ chạm mộng
    for (const sx of [-deskDepth / 2 + 0.12, deskDepth / 2 - 0.12]) {
      for (const sz of [-deskWidth / 2 + 0.15, deskWidth / 2 - 0.15]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, deskHeight, 0.12), matWoodDarkLim);
        leg.position.set(sx, deskHeight / 2, sz);
        leg.castShadow = true;
        deskGroup.add(leg);
      }
    }

    // Giá đỡ kinh bằng gỗ hình chữ X (Sutra book stand)
    const standL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.02, 0.38), matWoodDarkLim);
    standL.position.set(-0.06, deskHeight + 0.14, 0);
    standL.rotation.x = -Math.PI / 6;
    deskGroup.add(standL);

    const standR = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.02, 0.38), matWoodDarkLim);
    standR.position.set(-0.06, deskHeight + 0.14, 0);
    standR.rotation.x = Math.PI / 6;
    deskGroup.add(standR);

    // Bộ kinh mở ra trên giá (Open Sutra Book)
    const openBookL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.015, 0.18), matSutraPaper);
    openBookL.position.set(-0.06, deskHeight + 0.18, -0.09);
    openBookL.rotation.x = -Math.PI / 6;
    deskGroup.add(openBookL);

    const openBookR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.015, 0.18), matSutraPaper);
    openBookR.position.set(-0.06, deskHeight + 0.18, 0.09);
    openBookR.rotation.x = Math.PI / 6;
    deskGroup.add(openBookR);

    // Đèn hoa sen phát sáng ấm áp trên bàn
    const lotusLampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.09, 16), matBronze);
    lotusLampBase.position.set(deskDepth / 2 - 0.22, deskHeight + 0.045, deskWidth / 2 - 0.3);
    deskGroup.add(lotusLampBase);

    const lotusLampFlame = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 12), matAmberFlame);
    lotusLampFlame.position.set(deskDepth / 2 - 0.22, deskHeight + 0.14, deskWidth / 2 - 0.3);
    deskGroup.add(lotusLampFlame);

    // Ánh sáng nến thiền vàng ấm (tọa độ cục bộ gắn ngay trên đèn hoa sen mặt bàn)
    const candleLight = new THREE.PointLight(0xf59e0b, 1.4, 7.5, 1.5);
    candleLight.position.set(
      deskDepth / 2 - 0.22,
      deskHeight + 0.18,
      deskWidth / 2 - 0.3
    );
    candleLight.castShadow = false;
    nightLightsRef.current.push(candleLight);
    amberLights.push(candleLight);
    deskGroup.add(candleLight);

    if (isCenterDesk) {
      // Chuông gia trì nhỏ trên bàn
      const miniBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.09, 0.12, 16), matGold);
      miniBowl.position.set(-deskDepth / 2 + 0.25, deskHeight + 0.07, -deskWidth / 2 + 0.35);
      deskGroup.add(miniBowl);

      // Mõ gỗ mini trên gối nhỏ
      const miniWoodFish = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 12), matWoodDarkLim);
      miniWoodFish.scale.set(1.2, 0.8, 1.0);
      miniWoodFish.position.set(-deskDepth / 2 + 0.25, deskHeight + 0.07, deskWidth / 2 - 0.35);
      deskGroup.add(miniWoodFish);

      // Nghiên mực và gác bút lông
      const inkstone = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.12), matStoneGrey);
      inkstone.position.set(deskDepth / 2 - 0.22, deskHeight + 0.045, -deskWidth / 2 + 0.3);
      deskGroup.add(inkstone);
    }

    return deskGroup;
  };

  // 1 bàn trung tâm chính (World X = 28.0, Z = 13.0)
  const mainDesk = createSutraDesk(-0.5, 0.0, true);
  libGroup.add(mainDesk);

  // Bồ đoàn hoa sen thêu chỉ vàng cho người chơi tọa thiền tụng kinh (World X = 26.5, Z = 13.0)
  const playerCushion = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.46, 0.14, 20),
    matLotusCushionSilk
  );
  playerCushion.position.set(-2.0, 0.25, 0);
  playerCushion.receiveShadow = true;
  libGroup.add(playerCushion);

  // Vành viền bồ đoàn hoa sen
  const cushionBorder = new THREE.Mesh(
    new THREE.TorusGeometry(0.44, 0.03, 8, 20),
    matGold
  );
  cushionBorder.rotation.x = Math.PI / 2;
  cushionBorder.position.set(-2.0, 0.28, 0);
  libGroup.add(cushionBorder);

  // Lưu tọa độ bàn đọc kinh và bồ đoàn (World: X = 26.5, Y = 0.67, Z = 13.0)
  const readingTableAnchor = new THREE.Vector3(26.5, 0.42 + 0.25, 13.0);
  cushions.push(readingTableAnchor);

  // 2 bồ đoàn phụ hai bên (cho thiền sinh / Phật tử đồng hành)
  for (const cz of [-2.4, 2.4]) {
    const sideCushion = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.42, 0.12, 16),
      matLotusCushionSilk
    );
    sideCushion.position.set(-2.0, 0.24, cz);
    libGroup.add(sideCushion);
    cushions.push(new THREE.Vector3(26.5, 0.42 + 0.24, 13.0 + cz));
  }

  // =========================================================================
  // 4. BIỂN HOÀNH PHI CHẠM VÀNG: "TÀNG KINH CÁC" (藏 經 閣)
  // Treo trang trọng phía trên cửa lối vào phía Tây (World X = 22.0m, Z = 13.0m)
  // =========================================================================
  const plaqueGroup = new THREE.Group();
  plaqueGroup.position.set(-6.5, 4.6, 0);
  plaqueGroup.rotation.y = Math.PI / 2;

  // Bản gỗ sơn then đen bóng
  const plaqueBoard = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 0.85, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.3, metalness: 0.2 })
  );
  plaqueGroup.add(plaqueBoard);

  // Khung viền thếp vàng
  const plaqueFrame = new THREE.Mesh(
    new THREE.BoxGeometry(3.72, 0.97, 0.06),
    matGold
  );
  plaqueGroup.add(plaqueFrame);

  // Đèn đá chiếu sáng lối vào Tàng Kinh Các
  for (const pz of [-2.8, 2.8]) {
    const pLantern = createStylizedStoneLantern(matStoneGrey);
    pLantern.scale.set(0.65, 0.65, 0.65);
    pLantern.position.set(-5.6, 0.18, pz);
    libGroup.add(pLantern);
  }

  libGroup.add(plaqueGroup);

  return {
    group: libGroup,
    readingTableAnchor,
    cushions,
    amberLights,
  };
}
