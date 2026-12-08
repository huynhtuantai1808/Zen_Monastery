import React from 'react';
import * as THREE from 'three';
import {
  createSweepingHallRoof,
  createJadeCurvedRoof,
  createStylizedSilkLantern
} from './environmentProps';
import {
  createCoupletTexture,
  createDaiHungBaoDienPlaqueTexture,
  createSideCalligraphyPlaqueTexture,
  createIncenseSignTexture,
  createAbbotFaceTexture,
  getSharedTexture
} from '../textures';
import { createChanhDienBuddhaStatue } from './chanhDienBuddhaSculpture';

export function createAuthenticDaiHungBaoDien(
  matJadeTile: THREE.Material,
  matAmberWood: THREE.Material,
  matDarkTimber: THREE.Material,
  matLotusPlinth: THREE.Material,
  matStone: THREE.Material,
  matFloorBrick: THREE.Material,
  matGold: THREE.Material,
  matLanternRed: THREE.Material,
  sanctuaryRoofsRef: React.MutableRefObject<THREE.Group[]>,
  nightLightsRef: React.MutableRefObject<THREE.PointLight[]>
): {
  group: THREE.Group;
  abbotNpc: {
    group: THREE.Group;
    torso: THREE.Group;
    head: THREE.Group;
    armR: THREE.Group;
    armL: THREE.Group;
    halo: THREE.Mesh;
    beads: THREE.Group;
  };
  incenseSmoke: THREE.Mesh[];
} {
  const mainHall = new THREE.Group();
  mainHall.position.set(0, 0, -16);

  // 1. MASSIVE STONE PODIUM (BỆ TAM CẤP CAO RÁO)
  // Lower Podium Base
  const podiumBase = new THREE.Mesh(new THREE.BoxGeometry(46, 1.6, 34), matLotusPlinth);
  podiumBase.position.set(0, 0.8, 0);
  podiumBase.receiveShadow = true;
  mainHall.add(podiumBase);

  // Upper Terrace Platform (at Y = 3.2m)
  const podiumTop = new THREE.Mesh(new THREE.BoxGeometry(43, 1.6, 31), matFloorBrick);
  podiumTop.position.set(0, 2.4, 0);
  podiumTop.receiveShadow = true;
  mainHall.add(podiumTop);

  // Perimeter Stone Balustrade on Terrace (Lan can đá quanh sân thượng)
  const balustradeGroup = new THREE.Group();
  const frontBalustradeSegments = [
    { x: -14.5, w: 7.5 },
    { x: -4.5, w: 3.5 },
    { x: 4.5, w: 3.5 },
    { x: 14.5, w: 7.5 },
  ];
  frontBalustradeSegments.forEach((seg) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(seg.w, 0.9, 0.28), matStone);
    rail.position.set(seg.x, 3.65, 15.2);
    balustradeGroup.add(rail);

    for (let px = -seg.w / 2; px <= seg.w / 2; px += 2.0) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.1, 0.32), matStone);
      post.position.set(seg.x + px, 3.75, 15.2);
      balustradeGroup.add(post);

      const bud = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.25, 6), matGold);
      bud.position.set(seg.x + px, 4.4, 15.2);
      balustradeGroup.add(bud);
    }
  });

  for (const sx of [-21.4, 21.4]) {
    const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.9, 28), matStone);
    sideRail.position.set(sx, 3.65, 0);
    balustradeGroup.add(sideRail);
  }
  mainHall.add(balustradeGroup);

  // 2. THREE PARALLEL GRAND STAIRCASES (TAM CẤP TIỀN ĐIỆN)
  const stairFlightConfigs = [
    { x: 0, width: 4.8, isCenter: true },
    { x: -8.8, width: 3.2, isCenter: false },
    { x: 8.8, width: 3.2, isCenter: false },
  ];

  stairFlightConfigs.forEach((st) => {
    const flightGroup = new THREE.Group();
    flightGroup.position.set(st.x, 0, 15.5);

    const numSteps = 10;
    const stepDepth = 0.65;
    const stepHeight = 0.32;

    for (let s = 0; s < numSteps; s++) {
      const stepMesh = new THREE.Mesh(
        new THREE.BoxGeometry(st.width, stepHeight, stepDepth + 0.05),
        matStone
      );
      stepMesh.position.set(0, (s + 0.5) * stepHeight, (numSteps - 1 - s) * stepDepth);
      stepMesh.receiveShadow = true;
      flightGroup.add(stepMesh);
    }

    // Flanking Carved Stone Dragon / Cloud Balustrade Ramps
    for (const rx of [-st.width / 2 - 0.2, st.width / 2 + 0.2]) {
      const rampLength = Math.hypot(numSteps * stepDepth, numSteps * stepHeight);
      const ramp = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.65, rampLength), matStone);
      ramp.position.set(rx, (numSteps * stepHeight) / 2 + 0.35, (numSteps * stepDepth) / 2);
      ramp.rotation.x = Math.atan2(numSteps * stepHeight, numSteps * stepDepth);
      flightGroup.add(ramp);

      const dragonHead = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.7, 0.65), matStone);
      dragonHead.position.set(rx, 0.45, numSteps * stepDepth + 0.2);
      flightGroup.add(dragonHead);
    }

    mainHall.add(flightGroup);
  });

  // 3. TWO FLANKING SIDE PAVILIONS (ĐÌNH TẢ & ĐÌNH HỮU THEO BẢN VẼ)
  const pavilionConfigs = [
    { x: -19.5, z: 12.5 },
    { x: 19.5, z: 12.5 },
  ];

  pavilionConfigs.forEach((pav) => {
    const pavGroup = new THREE.Group();
    pavGroup.position.set(pav.x, 3.2, pav.z);

    const colDist = 2.4;
    for (const cx of [-colDist, colDist]) {
      for (const cz of [-colDist, colDist]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 5.0, 8), matDarkTimber);
        col.position.set(cx, 2.5, cz);
        col.castShadow = true;
        pavGroup.add(col);
      }
    }

    const pavRoof = createJadeCurvedRoof(7.2, 7.2, 2.8, matJadeTile, matGold);
    pavRoof.position.set(0, 5.0, 0);
    sanctuaryRoofsRef.current.push(pavRoof);
    pavGroup.add(pavRoof);

    // Stone Steps leading down to side courtyard
    for (let st = 0; st < 8; st++) {
      const sMesh = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.35, 0.6), matStone);
      const sideDir = pav.x < 0 ? -1 : 1;
      sMesh.position.set(sideDir * (colDist + 1.2 + st * 0.55), -(st + 0.5) * 0.38, 0);
      pavGroup.add(sMesh);
    }

    mainHall.add(pavGroup);
  });

  // 4. MAIN SANCTUARY BUILDING BODY (TIỀN ĐƯỜNG & HẬU CUNG - NÂNG CAO TRẦN NHÀ THÔNG THOÁNG 10.5M)
  const hallBodyGroup = new THREE.Group();
  hallBodyGroup.position.set(0, 3.2, 0);

  const bodyW = 32;
  const bodyD = 22;
  const bodyH = 10.5; // Nâng trần cao từ 6.8m lên 10.5m để không che khuất đầu và vầng hào quang tượng Phật

  const wallBack = new THREE.Mesh(new THREE.BoxGeometry(bodyW, bodyH, 0.5), matAmberWood);
  wallBack.position.set(0, bodyH / 2, -bodyD / 2);
  hallBodyGroup.add(wallBack);

  const wallLeft = new THREE.Mesh(new THREE.BoxGeometry(0.5, bodyH, bodyD), matAmberWood);
  wallLeft.position.set(-bodyW / 2, bodyH / 2, 0);
  hallBodyGroup.add(wallLeft);

  const wallRight = new THREE.Mesh(new THREE.BoxGeometry(0.5, bodyH, bodyD), matAmberWood);
  wallRight.position.set(bodyW / 2, bodyH / 2, 0);
  hallBodyGroup.add(wallRight);

  // 4.1. HỆ CỘT HIÊN TIỀN ĐIỆN VÀ MẶT TIỀN CỬA BỨC BÀN TRUYỀN THỐNG VIỆT NAM
  const verandaColCoords = [-12.6, -7.5, -2.6, 2.6, 7.5, 12.6];
  verandaColCoords.forEach((vx) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.58, bodyH + 0.5, 12), matDarkTimber);
    col.position.set(vx, (bodyH + 0.5) / 2, bodyD / 2 + 1.8);
    col.castShadow = true;
    hallBodyGroup.add(col);

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.75, 0.35, 12), matLotusPlinth);
    plinth.position.set(vx, 0.175, bodyD / 2 + 1.8);
    hallBodyGroup.add(plinth);
  });

  // Xà hiên đỡ mái tiền điện
  const verandaBeam = new THREE.Mesh(new THREE.BoxGeometry(bodyW + 2, 0.45, 0.50), matDarkTimber);
  verandaBeam.position.set(0, bodyH + 0.1, bodyD / 2 + 1.8);
  hallBodyGroup.add(verandaBeam);

  // 4.2. KHUNG VÁCH MẶT TIỀN & XÀ NÁCH (Front Facade Frame at Z = bodyD / 2)
  const frontZ = bodyD / 2;

  // Xà hạ / Ngưỡng cửa gỗ lim hai bên
  const sillLeft = new THREE.Mesh(new THREE.BoxGeometry((bodyW - 5.2) / 2, 0.16, 0.32), matDarkTimber);
  sillLeft.position.set(-(bodyW + 5.2) / 4, 0.08, frontZ);
  hallBodyGroup.add(sillLeft);

  const sillRight = new THREE.Mesh(new THREE.BoxGeometry((bodyW - 5.2) / 2, 0.16, 0.32), matDarkTimber);
  sillRight.position.set((bodyW + 5.2) / 4, 0.08, frontZ);
  hallBodyGroup.add(sillRight);

  // Gờ chỉ đồng phẳng mịn ngưỡng cửa gian giữa đón khách
  const sillCenter = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.02, 0.32), matGold);
  sillCenter.position.set(0, 0.01, frontZ);
  hallBodyGroup.add(sillCenter);

  // Xà đai trên cao (Lintel beam trên các bộ cửa)
  const frontLintel = new THREE.Mesh(new THREE.BoxGeometry(bodyW, 0.42, 0.45), matDarkTimber);
  frontLintel.position.set(0, 5.0, frontZ);
  hallBodyGroup.add(frontLintel);

  // Cổ diêm thượng song con tiện gỗ lấy sáng cao ráo (Clerestory Transom Lattice from Y = 5.2 to bodyH)
  for (let tx = -14.0; tx <= 14.0; tx += 0.45) {
    const transomBar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, bodyH - 5.3, 6), matAmberWood);
    transomBar.position.set(tx, (5.2 + bodyH) / 2, frontZ);
    hallBodyGroup.add(transomBar);
  }

  // Cột cái mặt tiền chia thành 5 gian truyền thống
  const frontPillarsX = [-13.0, -7.6, -2.6, 2.6, 7.6, 13.0];
  frontPillarsX.forEach((px) => {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.50, 0.58, bodyH, 14), matDarkTimber);
    pillar.position.set(px, bodyH / 2, frontZ);
    pillar.castShadow = true;
    hallBodyGroup.add(pillar);

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.76, 0.32, 14), matLotusPlinth);
    plinth.position.set(px, 0.16, frontZ);
    hallBodyGroup.add(plinth);
  });

  // Tường gỗ hai đầu hồi ngoài cùng
  for (const side of [-1, 1]) {
    const endWall = new THREE.Mesh(new THREE.BoxGeometry(3.0, bodyH, 0.28), matAmberWood);
    endWall.position.set(side * 14.5, bodyH / 2, frontZ);
    hallBodyGroup.add(endWall);
  }

  // Hàm tạo cánh Cửa Bức Bàn Thượng Song Hạ Bản truyền thống
  const createBucBanDoorLeaf = (width: number, height: number) => {
    const leaf = new THREE.Group();
    const frameThickness = 0.08;
    const frameBorder = 0.10;

    for (const sx of [-width / 2 + frameBorder / 2, width / 2 - frameBorder / 2]) {
      const stile = new THREE.Mesh(new THREE.BoxGeometry(frameBorder, height, frameThickness), matDarkTimber);
      stile.position.set(sx, height / 2, 0);
      leaf.add(stile);
    }
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(width, frameBorder, frameThickness), matDarkTimber);
    railTop.position.set(0, height - frameBorder / 2, 0);
    leaf.add(railTop);

    const railMid = new THREE.Mesh(new THREE.BoxGeometry(width, frameBorder * 1.2, frameThickness), matDarkTimber);
    railMid.position.set(0, height * 0.42, 0);
    leaf.add(railMid);

    const railBot = new THREE.Mesh(new THREE.BoxGeometry(width, frameBorder * 1.4, frameThickness), matDarkTimber);
    railBot.position.set(0, frameBorder * 0.7, 0);
    leaf.add(railBot);

    // THƯỢNG SONG: Chấn song con tiện gỗ tròn thông thoáng đón ánh nắng sân chùa
    const upperH = height * 0.54;
    const upperY = height * 0.70;
    const numBars = Math.floor(width / 0.12);
    for (let b = 1; b < numBars; b++) {
      const bx = -width / 2 + (b / numBars) * width;
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, upperH - 0.05, 8), matAmberWood);
      bar.position.set(bx, upperY, 0);
      leaf.add(bar);
    }

    // HẠ BẢN: Pa-nô gỗ lim chạm nổi hoa sen
    const lowerH = height * 0.38;
    const lowerY = height * 0.22;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(width - frameBorder * 2, lowerH, frameThickness * 0.8), matAmberWood);
    panel.position.set(0, lowerY, 0);
    leaf.add(panel);

    const lotusBoss = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), matGold);
    lotusBoss.position.set(0, lowerY, frameThickness * 0.5);
    leaf.add(lotusBoss);

    const ringKnocker = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.016, 6, 12), matGold);
    ringKnocker.position.set(width * 0.26, height * 0.44, frameThickness * 0.55);
    leaf.add(ringKnocker);

    return leaf;
  };

  // 1. CỬA GIAN CHÍNH GIỮA (Lối vào mở toang đón khách thập phương)
  const doorLeafW = 0.58;
  const doorLeafH = 4.75;

  const leftFoldGroup = new THREE.Group();
  leftFoldGroup.position.set(-2.55, 0.18, frontZ);
  leftFoldGroup.rotation.y = -Math.PI / 2 + 0.15;
  const leafL1 = createBucBanDoorLeaf(doorLeafW, doorLeafH);
  leafL1.position.set(doorLeafW / 2, 0, 0);
  leftFoldGroup.add(leafL1);
  const leafL2 = createBucBanDoorLeaf(doorLeafW, doorLeafH);
  leafL2.position.set(doorLeafW * 1.5, 0, 0.08);
  leafL2.rotation.y = 0.1;
  leftFoldGroup.add(leafL2);
  hallBodyGroup.add(leftFoldGroup);

  const rightFoldGroup = new THREE.Group();
  rightFoldGroup.position.set(2.55, 0.18, frontZ);
  rightFoldGroup.rotation.y = Math.PI / 2 - 0.15;
  const leafR1 = createBucBanDoorLeaf(doorLeafW, doorLeafH);
  leafR1.position.set(-doorLeafW / 2, 0, 0);
  rightFoldGroup.add(leafR1);
  const leafR2 = createBucBanDoorLeaf(doorLeafW, doorLeafH);
  leafR2.position.set(-doorLeafW * 1.5, 0, 0.08);
  leafR2.rotation.y = -0.1;
  rightFoldGroup.add(leafR2);
  hallBodyGroup.add(rightFoldGroup);

  // 2. CỬA GIAN TẢ VÀ GIAN HỮU
  for (const side of [-1, 1]) {
    const bayCenterX = side * 5.1;
    const sideDoorW = 0.62;

    const dLeafOut = createBucBanDoorLeaf(sideDoorW, doorLeafH);
    dLeafOut.position.set(bayCenterX - side * sideDoorW * 1.45, 0.18, frontZ);
    dLeafOut.rotation.y = side * 0.12;
    hallBodyGroup.add(dLeafOut);

    const openGroup = new THREE.Group();
    openGroup.position.set(bayCenterX - side * sideDoorW * 0.5, 0.18, frontZ);
    openGroup.rotation.y = side * 1.05;
    const dLeafOpen = createBucBanDoorLeaf(sideDoorW, doorLeafH);
    dLeafOpen.position.set((side * sideDoorW) / 2, 0, 0);
    openGroup.add(dLeafOpen);
    hallBodyGroup.add(openGroup);

    const openGroup2 = new THREE.Group();
    openGroup2.position.set(bayCenterX + side * sideDoorW * 0.5, 0.18, frontZ);
    openGroup2.rotation.y = -side * 0.95;
    const dLeafOpen2 = createBucBanDoorLeaf(sideDoorW, doorLeafH);
    dLeafOpen2.position.set((-side * sideDoorW) / 2, 0, 0);
    openGroup2.add(dLeafOpen2);
    hallBodyGroup.add(openGroup2);

    const dLeafIn = createBucBanDoorLeaf(sideDoorW, doorLeafH);
    dLeafIn.position.set(bayCenterX + side * sideDoorW * 1.45, 0.18, frontZ);
    dLeafIn.rotation.y = -side * 0.12;
    hallBodyGroup.add(dLeafIn);
  }

  // 3. GIAN CHÁI TẢ & HỮU
  for (const side of [-1, 1]) {
    const bayOuterX = side * 10.3;
    const winWidth = 4.8;

    const wPanel = new THREE.Mesh(new THREE.BoxGeometry(winWidth, 1.8, 0.16), matAmberWood);
    wPanel.position.set(bayOuterX, 0.9 + 0.18, frontZ);
    hallBodyGroup.add(wPanel);

    for (let wx = bayOuterX - winWidth / 2 + 0.2; wx <= bayOuterX + winWidth / 2 - 0.2; wx += 0.22) {
      const wBar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 2.6, 8), matAmberWood);
      wBar.position.set(wx, 3.4, frontZ);
      hallBodyGroup.add(wBar);
    }
  }

  // Clerestory Upper Wall (Cổ diêm lấy sáng trên cao)
  const clerestory = new THREE.Mesh(new THREE.BoxGeometry(26, 3.2, 18), matAmberWood);
  clerestory.position.set(0, bodyH + 1.6, -1.0);
  hallBodyGroup.add(clerestory);

  // 5. MULTI-TIER INTERLOCKING ROOFS ("TRÙNG THIỀM ĐIỆP ỐC" NÂNG CAO)
  // Roof 1: Lower Front & Side Sweeping Flared Roof
  const roof1Group = createSweepingHallRoof(38, 28, 4.2, matJadeTile, matGold);
  roof1Group.position.set(0, bodyH + 0.2, 1.0);
  sanctuaryRoofsRef.current.push(roof1Group);
  hallBodyGroup.add(roof1Group);

  // Roof 2: Upper Clerestory Stepped Roof
  const roof2Group = createSweepingHallRoof(28, 20, 3.8, matJadeTile, matGold);
  roof2Group.position.set(0, bodyH + 3.4, -1.0);
  sanctuaryRoofsRef.current.push(roof2Group);
  hallBodyGroup.add(roof2Group);

  // Roof 3: Rear High Sanctuary Crown Tower (Lầu Nóc Hậu Cung)
  const crownTower = new THREE.Group();
  crownTower.position.set(0, bodyH + 4.0, -4.5);

  const crownBody = new THREE.Mesh(new THREE.BoxGeometry(16, 3.2, 14), matAmberWood);
  crownBody.position.set(0, 1.6, 0);
  crownTower.add(crownBody);

  const crownRoof = createJadeCurvedRoof(18.5, 16.5, 4.0, matJadeTile, matGold);
  crownRoof.position.set(0, 3.2, 0);
  sanctuaryRoofsRef.current.push(crownRoof);
  crownTower.add(crownRoof);

  const crownSpire = new THREE.Mesh(new THREE.ConeGeometry(0.65, 3.0, 8), matGold);
  crownSpire.position.set(0, 7.5, 0);
  crownTower.add(crownSpire);

  hallBodyGroup.add(crownTower);

  // 6. GRAND INTERIOR (NỘI THẤT ĐẠI HÙNG BẢO ĐIỆN THEO HÌNH ẢNH MẪU PHÁT THẢO)
  const matRedCarpet = new THREE.MeshStandardMaterial({ color: 0x881337, roughness: 0.85 });
  const matCarpetBorder = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.45, metalness: 0.6 });
  const matIncenseTable = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.7 });
  const matCushionRed = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.8 });
  const matBronzeCauldron = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.35, metalness: 0.75 });

  // 6.1. THẢM NHUNG ĐỎ HOA VĂN HOÀNG GIA TRẢI DỌC LINH ĐẠO CHÍNH ĐIỆN
  const carpetBorder = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.02, 17.6), matCarpetBorder);
  carpetBorder.position.set(0, 0.01, 1.0);
  hallBodyGroup.add(carpetBorder);

  const mainCarpet = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.025, 17.2), matRedCarpet);
  mainCarpet.position.set(0, 0.02, 1.0);
  hallBodyGroup.add(mainCarpet);

  const censerRug = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.03, 3.2), matCarpetBorder);
  censerRug.position.set(0, 0.025, 0.5);
  hallBodyGroup.add(censerRug);

  // 6.2. CỘT CÁI GỖ LIM & CÂU ĐỐI LÒNG MÁNG THẾP VÀNG CHỮ HÁN
  const colCoordsSanctuary = [
    [-3.5, -1.2], [3.5, -1.2],
    [-3.5, 5.2], [3.5, 5.2],
  ];
  colCoordsSanctuary.forEach(([cx, cz], idx) => {
    // 4 Cột cái gỗ lim tròn bóng bẩy vươn cao 10.5m
    const pillarLim = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, bodyH, 16), matDarkTimber);
    pillarLim.position.set(cx, bodyH / 2, cz);
    pillarLim.castShadow = true;
    hallBodyGroup.add(pillarLim);

    // Chân tảng đá hoa sen
    const pPlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.80, 0.35, 16), matLotusPlinth);
    pPlinth.position.set(cx, 0.175, cz);
    hallBodyGroup.add(pPlinth);

    // Ốp đôi câu đối thếp vàng chữ Hán trên 2 Cột Cái trước bàn thờ
    if (cz < 0) {
      const isLeftCol = idx === 0;
      const coupletText = isLeftCol ? '佛日增輝法輪常轉' : '法雲普潤慧炬長明';
      const matCouplet = new THREE.MeshStandardMaterial({
        map: getSharedTexture('couplet_' + coupletText, () => createCoupletTexture(coupletText)),
        roughness: 0.35,
        metalness: 0.25,
      });

      const cWidth = 0.58;
      const cHeight = 6.2;

      // Bản gỗ lót viền son phía sau
      const panelBack = new THREE.Mesh(new THREE.BoxGeometry(cWidth + 0.08, cHeight + 0.1, 0.05), matDarkTimber);
      panelBack.position.set(cx + (isLeftCol ? 0.36 : -0.36), 4.5, cz + 0.32);
      panelBack.rotation.y = isLeftCol ? -0.32 : 0.32;
      hallBodyGroup.add(panelBack);

      // Mặt câu đối chữ Hán dát vàng hướng về phía người viếng
      const coupletPlane = new THREE.Mesh(new THREE.PlaneGeometry(cWidth, cHeight), matCouplet);
      coupletPlane.position.set(cx + (isLeftCol ? 0.36 : -0.36), 4.5, cz + 0.35);
      coupletPlane.rotation.y = isLeftCol ? -0.32 : 0.32;
      hallBodyGroup.add(coupletPlane);
    }
  });

  // 6.3. BỘ HOÀNH PHI SƠN SON THẾP VÀNG "ĐẠI HÙNG BẢO ĐIỆN" NÂNG CAO TRÊN XÀ THƯỢNG (Y = 8.8M)
  const mainPlaqueGroup = new THREE.Group();
  mainPlaqueGroup.position.set(0, 8.8, -3.8);

  // Khung hoành phi gỗ son viền rồng mạ vàng
  const plaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.55, 0.14), matLanternRed);
  mainPlaqueGroup.add(plaqueFrame);

  const plaqueGoldRim = new THREE.Mesh(new THREE.BoxGeometry(6.0, 1.65, 0.10), matGold);
  plaqueGoldRim.position.set(0, 0, -0.02);
  mainPlaqueGroup.add(plaqueGoldRim);

  const matMainPlaque = new THREE.MeshStandardMaterial({
    map: getSharedTexture('plaque_daihungbaodien', createDaiHungBaoDienPlaqueTexture),
    roughness: 0.3,
    metalness: 0.35,
  });
  const plaqueInner = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 1.45), matMainPlaque);
  plaqueInner.position.set(0, 0, 0.08);
  mainPlaqueGroup.add(plaqueInner);

  hallBodyGroup.add(mainPlaqueGroup);

  // 2 Hoành phi phụ hai bên tường và cửa chính điện nâng cao (Y = 7.8m):
  // Gian trái: "佛 明 南 樓" (Phật Minh Nam Lâu)
  const matSideLeft = new THREE.MeshStandardMaterial({
    map: getSharedTexture('plaque_phatminhnamlau', () => createSideCalligraphyPlaqueTexture('佛明南樓')),
    roughness: 0.3,
    metalness: 0.35,
  });
  const sideLeftFrame = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.15, 0.10), matLanternRed);
  sideLeftFrame.position.set(-7.5, 7.8, -2.5);
  hallBodyGroup.add(sideLeftFrame);
  const sideLeftMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.05), matSideLeft);
  sideLeftMesh.position.set(-7.5, 7.8, -2.44);
  hallBodyGroup.add(sideLeftMesh);

  // Gian phải: "法 輪 常 轉" (Pháp Luân Thường Chuyển)
  const matSideRight = new THREE.MeshStandardMaterial({
    map: getSharedTexture('plaque_phapluanthuongchuyen', () => createSideCalligraphyPlaqueTexture('法輪常轉')),
    roughness: 0.3,
    metalness: 0.35,
  });
  const sideRightFrame = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.15, 0.10), matLanternRed);
  sideRightFrame.position.set(7.5, 7.8, -2.5);
  hallBodyGroup.add(sideRightFrame);
  const sideRightMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.05), matSideRight);
  sideRightMesh.position.set(7.5, 7.8, -2.44);
  hallBodyGroup.add(sideRightMesh);

  // Hoành phi phụ trên rèm cung cấm gian thờ trong: "大 敦 福 堂" nâng cao lên Y = 9.0m
  const matCanopy = new THREE.MeshStandardMaterial({
    map: getSharedTexture('plaque_daidunphucthang', () => createSideCalligraphyPlaqueTexture('大敦福堂')),
    roughness: 0.3,
    metalness: 0.35,
  });
  const canopyPlaque = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.1), matCanopy);
  canopyPlaque.position.set(0, 9.0, -5.92);
  hallBodyGroup.add(canopyPlaque);

  // 6.4. BỆ THỜ TƯỢNG PHẬT TỔ NHƯ LAI (THÍCH CA MÂU NI) & 2 HỘ VỆ HAI BÊN (ĐIÊU KHẮC CHUẨN XÁC THEO BLENDER 3D)
  const altarGroup = new THREE.Group();
  altarGroup.position.set(0, 0, -6.5);

  // BỤC BỆ THỜ TAM CẤP BẰNG GỖ LIM KHẢM VÀNG (ELEVATED ALTAR PODIUM ĐỠ 3 PHO TƯỢNG UY NGHI)
  const daisStep1 = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.28, 5.8), matDarkTimber);
  daisStep1.position.set(0, 0.14, 0);
  altarGroup.add(daisStep1);

  const daisTrim1 = new THREE.Mesh(new THREE.BoxGeometry(14.7, 0.06, 6.0), matGold);
  daisTrim1.position.set(0, 0.28, 0);
  altarGroup.add(daisTrim1);

  const daisStep2 = new THREE.Mesh(new THREE.BoxGeometry(13.0, 0.28, 5.0), matDarkTimber);
  daisStep2.position.set(0, 0.42, 0);
  altarGroup.add(daisStep2);

  const daisTrim2 = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.06, 5.2), matGold);
  daisTrim2.position.set(0, 0.56, 0);
  altarGroup.add(daisTrim2);

  const daisStep3 = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.28, 4.4), matDarkTimber);
  daisStep3.position.set(0, 0.70, 0);
  altarGroup.add(daisStep3);

  const daisTrim3 = new THREE.Mesh(new THREE.BoxGeometry(11.7, 0.06, 4.6), matGold);
  daisTrim3.position.set(0, 0.84, 0);
  altarGroup.add(daisTrim3);

  // Tôn tượng Phật Tổ Như Lai điêu khắc liền khối (đài sen khum cánh tròn, thân-vai-cổ liên tục, ấn Thuyết Pháp & Thiền Định)
  const buddhaCenter = createChanhDienBuddhaStatue({ scale: 1.35 });
  buddhaCenter.position.set(0, 0.84, -0.5);
  altarGroup.add(buddhaCenter);

  // === ÁNH SÁNG TRỰC TIẾP CHIẾU LÊN BAN THỜ & TƯỢNG PHẬT (SHRINE SPOTLIGHTS) ===
  // SpotLight từ phía trên chính giữa tượng Phật Tổ Như Lai
  const shrineSpot = new THREE.SpotLight(0xfff8e1, 4.5, 22, Math.PI / 5, 0.38, 1.2);
  shrineSpot.position.set(0, 14, 3.5);
  shrineSpot.target.position.set(0, 5.0, -7.5);
  nightLightsRef.current.push(shrineSpot as unknown as THREE.PointLight);
  mainHall.add(shrineSpot);
  mainHall.add(shrineSpot.target);

  // SpotLight phụ chiếu nghiêng từ bên trái
  const shrineSpotL = new THREE.SpotLight(0xfef3c7, 2.8, 18, Math.PI / 6, 0.42, 1.4);
  shrineSpotL.position.set(-5, 11, 2);
  shrineSpotL.target.position.set(-1.0, 4.5, -7.5);
  nightLightsRef.current.push(shrineSpotL as unknown as THREE.PointLight);
  mainHall.add(shrineSpotL);
  mainHall.add(shrineSpotL.target);

  // SpotLight phụ chiếu nghiêng từ bên phải
  const shrineSpotR = new THREE.SpotLight(0xfef3c7, 2.8, 18, Math.PI / 6, 0.42, 1.4);
  shrineSpotR.position.set(5, 11, 2);
  shrineSpotR.target.position.set(1.0, 4.5, -7.5);
  nightLightsRef.current.push(shrineSpotR as unknown as THREE.PointLight);
  mainHall.add(shrineSpotR);
  mainHall.add(shrineSpotR.target);

  // Ánh hào quang vàng ấm tỏa từ sau tượng trung tâm
  const buddhaGlowBack = new THREE.PointLight(0xfbbf24, 3.5, 10);
  buddhaGlowBack.position.set(0, 5.5, -8.0);
  nightLightsRef.current.push(buddhaGlowBack);
  mainHall.add(buddhaGlowBack);

  // Vách gỗ chạm trổ & Rèm lụa gấm vàng rủ hai bên cung cấm (Cao 8.5m thông suốt trần)
  for (const rx of [-7.2, 7.2]) {
    const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 8.5, 12, 1, true, 0, Math.PI), matGold);
    drape.position.set(rx, 4.8, -0.5);
    altarGroup.add(drape);
  }

  hallBodyGroup.add(altarGroup);
  // 6.5. BÀN THỜ ÁN GIAN CHẠM RỒNG THẾP VÀNG & ĐỒ THỜ TỰ
  const altarTableGroup = new THREE.Group();
  altarTableGroup.position.set(0, 0, -4.2);

  const altarTable = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.35, 1.8), matAmberWood);
  altarTable.position.set(0, 0.675, 0);
  altarTableGroup.add(altarTable);

  const altarTrim = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.12, 1.9), matGold);
  altarTrim.position.set(0, 1.35, 0);
  altarTableGroup.add(altarTrim);

  // Chân nến đồng uy nghiêm & đèn dầu lưu ly
  for (const cx of [-3.8, 3.8]) {
    const cand = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.18, 0.9, 8), matGold);
    cand.position.set(cx, 1.8, 0);
    altarTableGroup.add(cand);

    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    flame.position.set(cx, 2.3, 0);
    altarTableGroup.add(flame);

    const cLight = new THREE.PointLight(0xf59e0b, 0.8, 6);
    cLight.position.set(cx, 2.3, 0.2);
    nightLightsRef.current.push(cLight);
    altarTableGroup.add(cLight);
  }

  // Đôi lộc bình gỗ chạm hoa sen hai bên bàn thờ
  for (const vx of [-4.5, 4.5]) {
    const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.16, 1.1, 12), matDarkTimber);
    vase.position.set(vx, 1.9, -0.2);
    altarTableGroup.add(vase);
  }

  // Chuông gia trì bằng đồng & Mõ gỗ hình cá hóa rồng
  const bellAltar = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 12, 0, Math.PI * 2, 0, Math.PI * 0.65), matGold);
  bellAltar.position.set(-2.2, 1.55, 0.35);
  altarTableGroup.add(bellAltar);

  const moAltar = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 10), matDarkTimber);
  moAltar.position.set(2.2, 1.55, 0.35);
  altarTableGroup.add(moAltar);

  hallBodyGroup.add(altarTableGroup);

  // 6.6. ĐẠI ĐỈNH HƯƠNG ĐỒNG 3 CHÂN (BRONZE CAULDRON CENSER) TỌA LẠC CHÍNH ĐIỆN & KHÓI TRẦM
  const incenseSmoke: THREE.Mesh[] = [];
  const censerGroup = new THREE.Group();
  censerGroup.position.set(0, 0, 0.5);

  // Bệ đá granite vuông
  const censerStoneBase = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.22, 1.8), matLotusPlinth);
  censerStoneBase.position.set(0, 0.11, 0);
  censerGroup.add(censerStoneBase);

  // 3 Chân đỉnh đồng chạm đầu rồng
  for (let l = 0; l < 3; l++) {
    const ang = (l / 3) * Math.PI * 2;
    const legMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 0.65, 8), matBronzeCauldron);
    legMesh.position.set(Math.cos(ang) * 0.55, 0.45, Math.sin(ang) * 0.55);
    censerGroup.add(legMesh);
  }

  // Thân bầu đỉnh đồng chạm rồng nổi
  const censerBody = new THREE.Mesh(new THREE.SphereGeometry(0.78, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.72), matBronzeCauldron);
  censerBody.position.set(0, 1.1, 0);
  censerGroup.add(censerBody);

  // Vành miệng đỉnh đồng & nắp chạm lộng kỳ lân
  const censerRim = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.08, 6, 20), matGold);
  censerRim.rotation.x = Math.PI / 2;
  censerRim.position.set(0, 1.35, 0);
  censerGroup.add(censerRim);

  // 2 Quai rồng uốn lượn hai bên đỉnh đồng
  for (const hx of [-0.85, 0.85]) {
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.06, 6, 14), matBronzeCauldron);
    handle.position.set(hx, 1.25, 0);
    censerGroup.add(handle);
  }

  // Bát nhang cắm đầy chân nhang đỏ và nhang trầm đang cháy
  const incenseBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.45, 0.28, 14), matDarkTimber);
  incenseBowl.position.set(0, 1.35, 0);
  censerGroup.add(incenseBowl);

  const matIncenseAsh = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.95 });
  const ashSurface = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.04, 14), matIncenseAsh);
  ashSurface.position.set(0, 1.48, 0);
  censerGroup.add(ashSurface);

  // Que nhang trầm đỏ cắm trên bát nhang
  for (let st = 0; st < 9; st++) {
    const sAng = (st / 9) * Math.PI * 2;
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.38, 4), matLanternRed);
    stick.position.set(Math.cos(sAng) * 0.22, 1.62, Math.sin(sAng) * 0.22);
    censerGroup.add(stick);

    const ember = new THREE.Mesh(new THREE.SphereGeometry(0.014, 4, 4), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
    ember.position.set(Math.cos(sAng) * 0.22, 1.81, Math.sin(sAng) * 0.22);
    censerGroup.add(ember);
  }

  // Hạt khói trầm hương bốc lên nghi ngút mờ ảo
  const matSmokeParticle = new THREE.MeshBasicMaterial({
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  for (let sk = 0; sk < 14; sk++) {
    const smokeMesh = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), matSmokeParticle);
    smokeMesh.position.set(
      (Math.random() - 0.5) * 0.28,
      1.6 + (sk / 14) * 3.6,
      (Math.random() - 0.5) * 0.28
    );
    smokeMesh.scale.set(1 + sk * 0.2, 1 + sk * 0.2, 1 + sk * 0.2);
    censerGroup.add(smokeMesh);
    incenseSmoke.push(smokeMesh);
  }

  hallBodyGroup.add(censerGroup);

  // 6.7. HAI BÀN THẤP "KHU VỰC THẮP NHANG" ĐỐI XỨNG HAI BÊN
  for (const bx of [-4.4, 4.4]) {
    const tableGroup = new THREE.Group();
    tableGroup.position.set(bx, 0, 0.5);

    // Bàn thấp gỗ hương kiểu truyền thống
    const tTop = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.08, 0.95), matIncenseTable);
    tTop.position.set(0, 0.65, 0);
    tableGroup.add(tTop);

    for (const lx of [-1.2, 1.2]) {
      for (const lz of [-0.35, 0.35]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.65, 8), matIncenseTable);
        leg.position.set(lx, 0.325, lz);
        tableGroup.add(leg);
      }
    }

    // Biển gỗ đứng "敬香區 / KHU VỰC THẮP NHANG" có thư pháp chữ Hán và phụ đề
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.34, 0.04), matLanternRed);
    signBoard.position.set(0, 0.85, 0);
    tableGroup.add(signBoard);

    const matIncenseSign = new THREE.MeshStandardMaterial({
      map: getSharedTexture('incense_sign', createIncenseSignTexture),
      roughness: 0.35,
    });
    const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.30), matIncenseSign);
    signMesh.position.set(0, 0.85, 0.025);
    tableGroup.add(signMesh);

    // Ống cắm thẻ hương trầm bằng tre
    const incenseCanister = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.35, 10), matDarkTimber);
    incenseCanister.position.set(0.85, 0.85, 0);
    tableGroup.add(incenseCanister);

    // Khay gỗ cúng dường
    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.04, 0.42), matAmberWood);
    tray.position.set(-0.75, 0.70, 0);
    tableGroup.add(tray);

    hallBodyGroup.add(tableGroup);
  }

  // 6.8. 12 BỒ ĐOÀN THIỀN TỌA XẾP NGĂN NẮP HAI BÊN ĐỂ NHÂN VẬT TỌA THIỀN NGHE KINH
  const cushionCols = [-4.6, -2.5, 2.5, 4.6];
  const cushionRows = [2.6, 4.6, 6.6];

  cushionCols.forEach((colX) => {
    cushionRows.forEach((rowZ) => {
      const cGroup = new THREE.Group();
      cGroup.position.set(colX, 0, rowZ);

      // Đệm bồ đoàn nỉ nhung đỏ viền vàng hoàng gia
      const cushionMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.50, 0.52, 0.16, 16), matCushionRed);
      cushionMesh.position.set(0, 0.08, 0);
      cGroup.add(cushionMesh);

      // Viền chỉ vàng hoàng gia quanh bồ đoàn
      const cRim = new THREE.Mesh(new THREE.TorusGeometry(0.51, 0.02, 6, 20), matGold);
      cRim.rotation.x = Math.PI / 2;
      cRim.position.set(0, 0.08, 0);
      cGroup.add(cRim);

      // Đóa sen vàng thêu trên mặt bồ đoàn
      const cLotus = new THREE.Mesh(new THREE.CircleGeometry(0.18, 8), matGold);
      cLotus.rotation.x = -Math.PI / 2;
      cLotus.position.set(0, 0.165, 0);
      cGroup.add(cLotus);

      hallBodyGroup.add(cGroup);
    });
  });

  // 6.9. NPC HÒA THƯỢNG TRỤ TRÌ THUYẾT PHÁP (ÁO CÀ SA ĐỎ, RÂU BẠC DÀI, CHÂN MÀY DÀI)
  const abbotGroup = new THREE.Group();
  abbotGroup.position.set(2.4, 0.12, -2.8);
  abbotGroup.rotation.y = -0.15; // Xoay mặt ra bên ngoài Chánh Điện (hướng về tiền đường & cửa chính tiếp đón Phật tử)

  // TÒA THUYẾT PHÁP HÒA THƯỢNG TRỤ TRÌ (MỞ RỘNG TO HƠN 40% THEO YÊU CẦU)
  // 1. Thảm gấm hoa sen đỏ hoàng gia bát giác ở đáy tòa
  const carpetBase = new THREE.Mesh(new THREE.CylinderGeometry(1.50, 1.55, 0.04, 8), matCushionRed);
  carpetBase.position.set(0, 0.02, 0);
  carpetBase.receiveShadow = true;
  abbotGroup.add(carpetBase);

  const carpetTrim = new THREE.Mesh(new THREE.CylinderGeometry(1.52, 1.57, 0.02, 8), matGold);
  carpetTrim.position.set(0, 0.04, 0);
  abbotGroup.add(carpetTrim);

  // 2. Bệ gỗ lim tòa sen thuyết pháp (Rộng hơn 40%: R=1.20m -> 1.35m, Cao 0.28m)
  const abbotPlinth = new THREE.Mesh(new THREE.CylinderGeometry(1.20, 1.35, 0.28, 16), matDarkTimber);
  abbotPlinth.position.set(0, 0.18, 0);
  abbotPlinth.receiveShadow = true;
  abbotGroup.add(abbotPlinth);

  // Gờ nẹp chỉ đồng mạ vàng viền quanh bệ gỗ lim
  const plinthTrim = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.37, 0.04, 16), matGold);
  plinthTrim.position.set(0, 0.31, 0);
  abbotGroup.add(plinthTrim);

  // 3. 16 Cánh sen mạ vàng 3D nở rộ bao quanh bệ thuyết pháp (tăng 40%)
  for (let ap = 0; ap < 16; ap++) {
    const aAng = (ap / 16) * Math.PI * 2;
    const aPetal = new THREE.Mesh(new THREE.ConeGeometry(0.20, 0.40, 6), matGold);
    aPetal.rotation.x = Math.PI / 2 + 0.24;
    aPetal.rotation.z = aAng;
    aPetal.position.set(Math.cos(aAng) * 1.25, 0.26, Math.sin(aAng) * 1.25);
    abbotGroup.add(aPetal);
  }

  // 4. Bồ đoàn thượng tọa nỉ nhung đỏ viền vàng hoàng gia (To hơn 40%: R=1.02m -> 1.08m, Dày 0.20m)
  const abbotCushion = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.08, 0.20, 20), matCushionRed);
  abbotCushion.position.set(0, 0.42, 0);
  abbotCushion.receiveShadow = true;
  abbotGroup.add(abbotCushion);

  // Viền chỉ vàng hoàng gia quanh bồ đoàn
  const cRim = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.028, 6, 24), matGold);
  cRim.rotation.x = Math.PI / 2;
  cRim.position.set(0, 0.42, 0);
  abbotGroup.add(cRim);

  // Đóa sen vàng thêu tinh xảo trên mặt bồ đoàn thượng tọa
  const cLotus = new THREE.Mesh(new THREE.CircleGeometry(0.36, 12), matGold);
  cLotus.rotation.x = -Math.PI / 2;
  cLotus.position.set(0, 0.525, 0);
  abbotGroup.add(cLotus);

  // 5. Kỷ gỗ lim để kinh sách và chuông gia trì bên cạnh chỗ thiền
  const sutraDesk = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.28), matDarkTimber);
  sutraDesk.position.set(0.96, 0.38, 0.45);
  sutraDesk.rotation.y = -0.35;
  abbotGroup.add(sutraDesk);

  const sutraBook = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.16), matGold);
  sutraBook.position.set(0.96, 0.58, 0.45);
  sutraBook.rotation.y = -0.35;
  abbotGroup.add(sutraBook);

  const prayerBell = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.04, 0.08, 8), matGold);
  prayerBell.position.set(0.96, 0.63, 0.35);
  abbotGroup.add(prayerBell);

  // 6. Đôi chân tọa thiền kiết già an nhiên của Hòa Thượng (Mở rộng cân xứng vững vàng trên bồ đoàn lớn)
  const matInnerRobe = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.75 }); // Áo tràng vàng nghệ
  const matKasayaRed = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.75 }); // Áo cà sa đỏ son phước điền
  const matKasayaTrim = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.65 }); // Chỉ vàng viền ô cà sa

  const crossedLegs = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.80, 0.28, 14), matInnerRobe);
  crossedLegs.position.set(0, 0.58, 0.08);
  abbotGroup.add(crossedLegs);

  // Thân trên Hòa Thượng Trụ Trì (Torso)
  const abbotTorsoGroup = new THREE.Group();
  abbotTorsoGroup.position.set(0, 0.68, 0);

  // Thân áo tràng bên trong
  const aBody = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.62, 0.38), matInnerRobe);
  aBody.position.set(0, 0.31, 0);
  aBody.castShadow = true;
  abbotTorsoGroup.add(aBody);

  // ÁO CÀ SA ĐỎ PHƯỚC ĐIỀN KHOÁC NGOÀI CHOÀNG QUA VAI TRÁI
  const kasayaCape = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.66, 0.40), matKasayaRed);
  kasayaCape.position.set(-0.02, 0.31, 0.01);
  abbotTorsoGroup.add(kasayaCape);

  // Các dải viền chỉ vàng chia ô ruộng phước điền trên áo cà sa đỏ
  for (let r = 0; r < 3; r++) {
    const hStripe = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.025, 0.39), matKasayaTrim);
    hStripe.position.set(-0.02, 0.16 + r * 0.16, 0.01);
    abbotTorsoGroup.add(hStripe);
  }
  for (let c = -1; c <= 1; c++) {
    const vStripe = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.63, 0.39), matKasayaTrim);
    vStripe.position.set(-0.02 + c * 0.16, 0.29, 0.01);
    abbotTorsoGroup.add(vStripe);
  }

  // Khuy móc ngọc bích cài áo cà sa trên vai trái
  const jadeHook = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.018, 6, 12), new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.3 }));
  jadeHook.position.set(-0.16, 0.54, 0.18);
  abbotTorsoGroup.add(jadeHook);

  // Hai cánh tay Hòa Thượng Trụ Trì
  const armR = new THREE.Group();
  armR.position.set(0.30, 0.46, 0);

  const rSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.38, 10), matInnerRobe);
  rSleeve.rotation.z = -Math.PI / 3;
  rSleeve.position.set(0.14, -0.08, 0.12);
  armR.add(rSleeve);

  const matSkin = new THREE.MeshStandardMaterial({ color: 0xffedd5, roughness: 0.5 });
  const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), matSkin);
  rHand.position.set(0.28, -0.15, 0.24);
  armR.add(rHand);

  // Chuỗi tràng hạt bồ đề 108 hạt cầm trên tay phải
  const beadsGroup = new THREE.Group();
  beadsGroup.position.set(0.28, -0.22, 0.26);
  for (let i = 0; i < 16; i++) {
    const bAngle = (i / 16) * Math.PI * 2;
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), matDarkTimber);
    bead.position.set(Math.cos(bAngle) * 0.14, Math.sin(bAngle) * 0.18, (i % 2) * 0.01);
    beadsGroup.add(bead);
  }
  armR.add(beadsGroup);
  abbotTorsoGroup.add(armR);

  // Tay trái thủ ấn Vô Úy an lành / đặt trên đùi
  const armL = new THREE.Group();
  armL.position.set(-0.30, 0.46, 0);

  const lSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.38, 10), matKasayaRed);
  lSleeve.rotation.z = Math.PI / 3;
  lSleeve.position.set(-0.14, -0.08, 0.12);
  armL.add(lSleeve);

  const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), matSkin);
  lHand.position.set(-0.24, -0.12, 0.22);
  armL.add(lHand);
  abbotTorsoGroup.add(armL);

  // Đầu Hòa Thượng Trụ Trì (Head)
  const abbotHeadGroup = new THREE.Group();
  abbotHeadGroup.position.set(0, 0.62, 0);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 20), new THREE.MeshStandardMaterial({
    map: getSharedTexture('abbot_face', createAbbotFaceTexture),
    roughness: 0.55,
  }));
  headMesh.rotation.y = -Math.PI / 2;
  headMesh.castShadow = true;
  abbotHeadGroup.add(headMesh);

  // RÂU DÀI BẠC TRẮNG 3D PHÚC HẬU RỦ TỪ CẰM XUỐNG NGỰC
  const matWhiteHair = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 });

  const beardMain = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.38, 12), matWhiteHair);
  beardMain.rotation.x = Math.PI - 0.22; // Hướng xuống ngực uốn nhẹ ra phía trước
  beardMain.position.set(0, -0.16, 0.25);
  abbotHeadGroup.add(beardMain);

  for (const bx of [-0.07, 0.07]) {
    const beardFlank = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.28, 8), matWhiteHair);
    beardFlank.rotation.x = Math.PI - 0.18;
    beardFlank.rotation.z = bx > 0 ? -0.12 : 0.12;
    beardFlank.position.set(bx, -0.12, 0.24);
    abbotHeadGroup.add(beardFlank);
  }

  // ĐÔI CHÂN MÀY DÀI BẠC TRẮNG 3D VƯƠN CONG QUA KHÓE MẮT
  for (const mx of [-0.14, 0.14]) {
    const eyebrow = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.008, 0.22, 8), matWhiteHair);
    eyebrow.rotation.z = mx > 0 ? -Math.PI / 3.5 : Math.PI / 3.5;
    eyebrow.rotation.x = 0.25;
    eyebrow.position.set(mx * 1.35, 0.04, 0.28);
    abbotHeadGroup.add(eyebrow);
  }

  // VẦNG HÀO QUANG TRÍ TUỆ (WISDOM MANDALA HALO) SAU ĐẦU SƯ PHỤ
  const abbotHalo = new THREE.Mesh(
    new THREE.RingGeometry(0.38, 0.65, 32),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.88 })
  );
  abbotHalo.position.set(0, 0.08, -0.32);
  abbotHeadGroup.add(abbotHalo);

  const abbotHaloLight = new THREE.PointLight(0xfef08a, 1.2, 8);
  abbotHaloLight.position.set(0, 0.1, 0.5);
  nightLightsRef.current.push(abbotHaloLight);
  abbotHeadGroup.add(abbotHaloLight);

  abbotTorsoGroup.add(abbotHeadGroup);
  abbotGroup.add(abbotTorsoGroup);
  hallBodyGroup.add(abbotGroup);

  // 2nd Floor Balcony (Gác chuông lầu thượng bên trong)
  const balconyFloor = new THREE.Mesh(new THREE.BoxGeometry(30, 0.45, 8.5), matDarkTimber);
  balconyFloor.position.set(0, 7.2, 6.5);
  hallBodyGroup.add(balconyFloor);

  const balconyRailing = new THREE.Mesh(new THREE.BoxGeometry(30, 1.0, 0.25), matAmberWood);
  balconyRailing.position.set(0, 8.1, 10.5);
  hallBodyGroup.add(balconyRailing);

  // Đèn lồng đỏ lụa treo hiên Chánh Điện
  for (let lx = -10; lx <= 10; lx += 5) {
    const lantern = createStylizedSilkLantern(matLanternRed);
    lantern.position.set(lx, 6.2, 5.5);
    hallBodyGroup.add(lantern);

    const lLight = new THREE.PointLight(0xf87171, 0.65, 8);
    lLight.position.set(lx, 5.6, 5.5);
    nightLightsRef.current.push(lLight);
    hallBodyGroup.add(lLight);
  }

  mainHall.add(hallBodyGroup);

  return {
    group: mainHall,
    abbotNpc: {
      group: abbotGroup,
      torso: abbotTorsoGroup,
      head: abbotHeadGroup,
      armR,
      armL,
      halo: abbotHalo,
      beads: beadsGroup,
    },
    incenseSmoke,
  };
}
