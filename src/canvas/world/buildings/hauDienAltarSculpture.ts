import * as THREE from 'three';

export interface HauDienStatueSpecInput {
  scale?: number;
  lotusPetalCount?: number;
  haloSpokeCount?: number;
  haloRadius?: number;
  staffRingCount?: number;
}

export interface HauDienStatueSpec {
  readonly scale: number;
  readonly lotusPetalCount: number;
  readonly haloSpokeCount: number;
  readonly haloRadius: number;
  readonly staffRingCount: number;
}

export interface HauDienStatueMetrics {
  readonly lotusHeight: number;
  readonly lotusTopY: number;
  readonly lapHeight: number;
  readonly torsoTopY: number;
  readonly shoulderY: number;
  readonly headCenterY: number;
  readonly headRadius: number;
  readonly haloCenterY: number;
  readonly haloRadius: number;
  readonly staffBottomY: number;
  readonly staffTopY: number;
  readonly craneShoulderY: number;
  readonly burnerRimY: number;
}

export interface CraneNeckPoint {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface HauDienSculptureMaterials {
  matBronze: THREE.Material;
  matGoldGilt: THREE.Material;
  matBodhidharmaRobe: THREE.Material;
  matLacqueredRed: THREE.Material;
  matVelvetCushion?: THREE.Material;
}

export interface CalligraphyPlaqueConfig {
  width: number;
  height: number;
  depth: number;
  title: string;
  subtitle?: string;
}

function clampFinite(value: number | undefined, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function clampInt(value: number | undefined, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

/**
 * Validates and clamps Hậu Điện Bodhidharma statue proportion specs safely.
 */
export function validateHauDienStatueSpec(input: Partial<HauDienStatueSpecInput> = {}): HauDienStatueSpec {
  return {
    scale: clampFinite(input.scale, 1.0, 0.4, 2.5),
    lotusPetalCount: clampInt(input.lotusPetalCount, 12, 8, 24),
    haloSpokeCount: clampInt(input.haloSpokeCount, 12, 8, 24),
    haloRadius: clampFinite(input.haloRadius, 0.74, 0.45, 1.4),
    staffRingCount: clampInt(input.staffRingCount, 4, 2, 6),
  };
}

/**
 * Computes exact vertical articulation anchors for the sculpted Hậu Điện sanctuary ensemble.
 */
export function computeHauDienStatueMetrics(input: Partial<HauDienStatueSpecInput> = {}): HauDienStatueMetrics {
  const spec = validateHauDienStatueSpec(input);
  const s = spec.scale;
  const lotusHeight = 0.26 * s;

  return {
    lotusHeight,
    lotusTopY: lotusHeight,
    lapHeight: 0.24 * s,
    torsoTopY: 1.12 * s,
    shoulderY: 1.00 * s,
    headCenterY: 1.37 * s,
    headRadius: 0.24 * s,
    haloCenterY: 1.42 * s,
    haloRadius: spec.haloRadius * s,
    staffBottomY: lotusHeight,
    staffTopY: 1.82 * s,
    craneShoulderY: 0.90 * s,
    burnerRimY: 0.78 * s,
  };
}

/**
 * Returns graceful S-curved control points for the Hạc Ngự Quy crane neck.
 */
export function computeCraneNeckControlPoints(scale = 1): CraneNeckPoint[] {
  const s = clampFinite(scale, 1.0, 0.4, 2.5);
  return [
    { x: 0, y: 0.92 * s, z: 0.14 * s },
    { x: 0, y: 1.04 * s, z: 0.21 * s },
    { x: 0, y: 1.20 * s, z: 0.04 * s },
    { x: 0, y: 1.38 * s, z: 0.01 * s },
    { x: 0, y: 1.50 * s, z: 0.11 * s },
    { x: 0, y: 1.51 * s, z: 0.19 * s },
  ];
}

/**
 * Computes deterministic, non-clumping smoke plume coordinates strictly above the burner finial.
 */
export function computeSmokeParticleDistribution(
  count: number,
  minY = 1.12,
  maxRise = 1.05,
  spreadRadius = 0.11
): Float32Array {
  const safeCount = clampInt(count, 20, 4, 64);
  const safeMinY = clampFinite(minY, 1.12, 0, 10);
  const safeRise = clampFinite(maxRise, 1.05, 0.1, 10);
  const safeRadius = clampFinite(spreadRadius, 0.11, 0.01, 2);

  const positions = new Float32Array(safeCount * 3);
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  for (let i = 0; i < safeCount; i++) {
    const t = (i + 0.5) / safeCount;
    const angle = i * goldenAngle;
    const radialFrac = 0.22 + 0.78 * Math.sqrt(t);
    const radius = safeRadius * radialFrac;

    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = safeMinY + t * safeRise;
    positions[i * 3 + 2] = Math.sin(angle) * radius;
  }

  return positions;
}

let cachedSmokeTexture: THREE.CanvasTexture | null = null;

/**
 * Generates a soft radial-gradient circular sprite texture for natural incense smoke.
 */
export function createSoftSmokeTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (cachedSmokeTexture) return cachedSmokeTexture;

  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0.0, 'rgba(255, 250, 232, 0.90)');
  grad.addColorStop(0.35, 'rgba(254, 240, 195, 0.45)');
  grad.addColorStop(0.7, 'rgba(253, 230, 138, 0.14)');
  grad.addColorStop(1.0, 'rgba(253, 230, 138, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.userData.sharedFaceTexture = true;
  cachedSmokeTexture = texture;
  return texture;
}

/**
 * Generates a gilded calligraphy texture for Hậu Điện lacquered plaques (Hoành Phi).
 */
export function createHauDienPlaqueTexture(title: string, subtitle?: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Deep vermilion lacquer background gradient
  const bg = ctx.createLinearGradient(0, 0, 0, canvas.height);
  bg.addColorStop(0, '#5c1010');
  bg.addColorStop(0.5, '#7f1d1d');
  bg.addColorStop(1, '#580e0e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Double gold fretwork border
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 5;
  ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, canvas.width - 32, canvas.height - 32);

  // Corner gold rosettes
  const corners: Array<[number, number]> = [
    [22, 22],
    [canvas.width - 22, 22],
    [22, canvas.height - 22],
    [canvas.width - 22, canvas.height - 22],
  ];
  ctx.fillStyle = '#fbbf24';
  for (const [cx, cy] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 2;

  if (subtitle) {
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 28px "Noto Serif", Georgia, serif';
    ctx.fillText(subtitle, canvas.width / 2, 42);

    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 34px "Noto Serif", Georgia, serif';
    ctx.fillText(title, canvas.width / 2, 86);
  } else {
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 40px "Noto Serif", Georgia, serif';
    ctx.fillText(title, canvas.width / 2, canvas.height / 2 + 2);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

interface AccentMaterialSet {
  matDarkLine: THREE.MeshStandardMaterial;
  matDarkCrimson: THREE.MeshStandardMaterial;
  matAmberBackplate: THREE.MeshStandardMaterial;
  matWhiteEye: THREE.MeshStandardMaterial;
  matCraneCrest: THREE.MeshStandardMaterial;
  matIncenseGlow: THREE.MeshStandardMaterial;
}

function createAccentMaterials(): AccentMaterialSet {
  return {
    matDarkLine: new THREE.MeshStandardMaterial({
      color: 0x241208,
      roughness: 0.58,
      metalness: 0.35,
    }),
    matDarkCrimson: new THREE.MeshStandardMaterial({
      color: 0x6b1414,
      roughness: 0.68,
      metalness: 0.08,
    }),
    matAmberBackplate: new THREE.MeshStandardMaterial({
      color: 0x7c2d12,
      emissive: 0x78350f,
      emissiveIntensity: 0.24,
      roughness: 0.42,
      metalness: 0.55,
      side: THREE.DoubleSide,
    }),
    matWhiteEye: new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      roughness: 0.35,
      metalness: 0.1,
    }),
    matCraneCrest: new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      roughness: 0.45,
      metalness: 0.15,
    }),
    matIncenseGlow: new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf97316,
      emissiveIntensity: 1.1,
      roughness: 0.3,
    }),
  };
}

function createCurveTube(
  points: THREE.Vector3[],
  material: THREE.Material,
  radius: number,
  tubularSegments = 16,
  radialSegments = 6
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
  return new THREE.Mesh(geo, material);
}

/**
 * Builds the 2-tier carved golden lotus throne (Đài Sen Tam Cấp 2 Tầng Cánh).
 */
function buildLotusThrone(matGoldGilt: THREE.Material, petalCount: number, scale: number): THREE.Group {
  const throne = new THREE.Group();

  const lowerPlinth = new THREE.Mesh(
    new THREE.CylinderGeometry(0.70 * scale, 0.79 * scale, 0.08 * scale, 24),
    matGoldGilt
  );
  lowerPlinth.position.y = 0.04 * scale;
  lowerPlinth.castShadow = true;
  lowerPlinth.receiveShadow = true;
  throne.add(lowerPlinth);

  const waist = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55 * scale, 0.63 * scale, 0.09 * scale, 24),
    matGoldGilt
  );
  waist.position.y = 0.125 * scale;
  throne.add(waist);

  const upperPad = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62 * scale, 0.56 * scale, 0.09 * scale, 24),
    matGoldGilt
  );
  upperPad.position.y = 0.215 * scale;
  upperPad.receiveShadow = true;
  throne.add(upperPad);

  // Shared lotus petal geometry for zero redundant buffer allocation
  const petalGeo = new THREE.SphereGeometry(0.11 * scale, 10, 8);
  petalGeo.scale(0.82, 1.38, 0.34);

  // Lower downward-curled petals
  for (let i = 0; i < petalCount; i++) {
    const angle = (i / petalCount) * Math.PI * 2;
    const petal = new THREE.Mesh(petalGeo, matGoldGilt);
    const radius = 0.65 * scale;
    petal.position.set(Math.sin(angle) * radius, 0.115 * scale, Math.cos(angle) * radius);
    petal.rotation.y = angle;
    petal.rotation.x = 0.62;
    throne.add(petal);
  }

  // Upper cupped petals staggered between lower petals
  for (let i = 0; i < petalCount; i++) {
    const angle = ((i + 0.5) / petalCount) * Math.PI * 2;
    const petal = new THREE.Mesh(petalGeo, matGoldGilt);
    const radius = 0.62 * scale;
    petal.position.set(Math.sin(angle) * radius, 0.215 * scale, Math.cos(angle) * radius);
    petal.rotation.y = angle;
    petal.rotation.x = -0.52;
    throne.add(petal);
  }

  return throne;
}

/**
 * Builds the carved double mandala halo with embossed rings, radial spokes, and crowning jewel.
 */
function buildMandalaHalo(
  matGoldGilt: THREE.Material,
  matAmberBackplate: THREE.MeshStandardMaterial,
  haloRadius: number,
  spokeCount: number,
  scale: number
): THREE.Group {
  const haloGroup = new THREE.Group();

  // Recessed warm amber mandala backplate
  const backDisc = new THREE.Mesh(
    new THREE.CircleGeometry(haloRadius * 0.96, 36),
    matAmberBackplate
  );
  backDisc.position.z = -0.015 * scale;
  haloGroup.add(backDisc);

  // Outer carved gold lotus rim & inner braided torus rings
  const outerRim = new THREE.Mesh(
    new THREE.TorusGeometry(haloRadius, 0.036 * scale, 10, 48),
    matGoldGilt
  );
  haloGroup.add(outerRim);

  const midRing = new THREE.Mesh(
    new THREE.TorusGeometry(haloRadius * 0.72, 0.020 * scale, 8, 36),
    matGoldGilt
  );
  haloGroup.add(midRing);

  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(haloRadius * 0.34, 0.018 * scale, 8, 28),
    matGoldGilt
  );
  haloGroup.add(innerRing);

  // Shared dharma spoke geometry radiating symmetrically
  const spokeLen = haloRadius * 0.64;
  const spokeGeo = new THREE.CylinderGeometry(0.011 * scale, 0.017 * scale, spokeLen, 6);
  const spokeMidR = haloRadius * 0.66;

  for (let i = 0; i < spokeCount; i++) {
    const angle = (i / spokeCount) * Math.PI * 2;
    const spoke = new THREE.Mesh(spokeGeo, matGoldGilt);
    spoke.position.set(Math.sin(angle) * spokeMidR, Math.cos(angle) * spokeMidR, 0.008 * scale);
    spoke.rotation.z = -angle;
    haloGroup.add(spoke);
  }

  // Crowning Flame Jewel at 12 o'clock
  const crownBase = new THREE.Mesh(
    new THREE.SphereGeometry(0.055 * scale, 12, 10),
    matGoldGilt
  );
  crownBase.position.set(0, haloRadius + 0.04 * scale, 0.01 * scale);
  haloGroup.add(crownBase);

  const crownFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.04 * scale, 0.11 * scale, 8),
    matGoldGilt
  );
  crownFlame.position.set(0, haloRadius + 0.11 * scale, 0.01 * scale);
  haloGroup.add(crownFlame);

  return haloGroup;
}

/**
 * Builds the sculpted Patriarch Bodhidharma statue (Tổ Sư Bồ Đề Đạt Ma) in seated meditation.
 */
export function createBodhidharmaStatue(
  materials: HauDienSculptureMaterials,
  specInput: Partial<HauDienStatueSpecInput> = {}
): THREE.Group {
  const spec = validateHauDienStatueSpec(specInput);
  const metrics = computeHauDienStatueMetrics(spec);
  const s = spec.scale;
  const accent = createAccentMaterials();

  const { matBronze, matGoldGilt, matBodhidharmaRobe } = materials;
  const statueGroup = new THREE.Group();

  // 1. 2-Tier Carved Golden Lotus Throne
  const throne = buildLotusThrone(matGoldGilt, spec.lotusPetalCount, s);
  statueGroup.add(throne);

  // 2. Crossed Meditation Legs (Padmasana) & Front Draped Apron
  const lapCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45 * s, 0.51 * s, 0.15 * s, 24),
    matBodhidharmaRobe
  );
  lapCore.position.set(0, 0.33 * s, 0.03 * s);
  lapCore.scale.set(1.12, 1, 0.86);
  lapCore.castShadow = true;
  statueGroup.add(lapCore);

  for (const side of [-1, 1] as const) {
    const knee = createCurveTube(
      [
        new THREE.Vector3(side * 0.44 * s, 0.34 * s, 0.02 * s),
        new THREE.Vector3(side * 0.38 * s, 0.33 * s, 0.25 * s),
        new THREE.Vector3(side * 0.12 * s, 0.31 * s, 0.29 * s),
        new THREE.Vector3(-side * 0.05 * s, 0.30 * s, 0.21 * s),
      ],
      matBodhidharmaRobe,
      0.088 * s,
      16,
      10
    );
    knee.castShadow = true;
    statueGroup.add(knee);

    // Gold brocade ankle/lap trim along front knees
    const lapTrim = createCurveTube(
      [
        new THREE.Vector3(side * 0.43 * s, 0.28 * s, 0.06 * s),
        new THREE.Vector3(side * 0.34 * s, 0.27 * s, 0.31 * s),
        new THREE.Vector3(0, 0.265 * s, 0.36 * s),
      ],
      matGoldGilt,
      0.016 * s,
      12,
      6
    );
    statueGroup.add(lapTrim);
  }

  // Center draped robe cascade resting neatly over the lotus rim
  const frontDrape = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18 * s, 0.24 * s, 0.22 * s, 12, 1, false, -0.7, 1.4),
    accent.matDarkCrimson
  );
  frontDrape.position.set(0, 0.24 * s, 0.33 * s);
  frontDrape.rotation.x = -0.38;
  statueGroup.add(frontDrape);

  // 3. Sculpted Torso with Draped Kasaya Robe & Gold Brocade Trim
  const torsoProfile = [
    new THREE.Vector2(0.01 * s, 0.34 * s),
    new THREE.Vector2(0.47 * s, 0.36 * s),
    new THREE.Vector2(0.41 * s, 0.52 * s),
    new THREE.Vector2(0.36 * s, 0.72 * s),
    new THREE.Vector2(0.39 * s, 0.94 * s),
    new THREE.Vector2(0.30 * s, 1.07 * s),
    new THREE.Vector2(0.17 * s, 1.13 * s),
    new THREE.Vector2(0.01 * s, 1.14 * s),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoProfile, 24);
  torsoGeo.scale(1.06, 1, 0.78);
  const torsoMesh = new THREE.Mesh(torsoGeo, matBodhidharmaRobe);
  torsoMesh.castShadow = true;
  statueGroup.add(torsoMesh);

  // Sculpted Kasaya diagonal shoulder sash & gold brocade trim
  const kasayaSash = createCurveTube(
    [
      new THREE.Vector3(-0.34 * s, 1.03 * s, -0.06 * s),
      new THREE.Vector3(-0.24 * s, 1.05 * s, 0.19 * s),
      new THREE.Vector3(0.04 * s, 0.84 * s, 0.32 * s),
      new THREE.Vector3(0.33 * s, 0.56 * s, 0.21 * s),
      new THREE.Vector3(0.34 * s, 0.44 * s, -0.10 * s),
    ],
    accent.matDarkCrimson,
    0.058 * s,
    22,
    8
  );
  statueGroup.add(kasayaSash);

  const sashGoldEdge = createCurveTube(
    [
      new THREE.Vector3(-0.31 * s, 1.04 * s, -0.02 * s),
      new THREE.Vector3(-0.20 * s, 1.03 * s, 0.24 * s),
      new THREE.Vector3(0.07 * s, 0.82 * s, 0.35 * s),
      new THREE.Vector3(0.34 * s, 0.55 * s, 0.25 * s),
    ],
    matGoldGilt,
    0.017 * s,
    20,
    6
  );
  statueGroup.add(sashGoldEdge);

  // Collar brocade trim framing the neck cleanly
  const collarTrim = createCurveTube(
    [
      new THREE.Vector3(-0.17 * s, 1.12 * s, 0.02 * s),
      new THREE.Vector3(-0.09 * s, 1.01 * s, 0.20 * s),
      new THREE.Vector3(0, 0.96 * s, 0.24 * s),
      new THREE.Vector3(0.09 * s, 1.01 * s, 0.20 * s),
      new THREE.Vector3(0.17 * s, 1.12 * s, 0.02 * s),
    ],
    matGoldGilt,
    0.016 * s,
    18,
    6
  );
  statueGroup.add(collarTrim);

  // Flowing front drapery fold lines across chest and lap
  for (let p = 0; p < 3; p++) {
    const offset = (p - 1) * 0.08 * s;
    const pleat = createCurveTube(
      [
        new THREE.Vector3(-0.18 * s + offset, 0.92 * s, 0.25 * s),
        new THREE.Vector3(-0.02 * s + offset, 0.72 * s, 0.31 * s),
        new THREE.Vector3(0.12 * s + offset, 0.48 * s, 0.29 * s),
      ],
      accent.matDarkCrimson,
      0.018 * s,
      14,
      6
    );
    statueGroup.add(pleat);
  }

  // 4. Layered Shoulders, Hanging Monk Sleeves & Clasped Hands Holding Khakkhara
  // Left arm sweeping across from left shoulder to clasp the staff in front of chest/right side
  const leftSleeve = createCurveTube(
    [
      new THREE.Vector3(-0.36 * s, 0.98 * s, 0.02 * s),
      new THREE.Vector3(-0.38 * s, 0.76 * s, 0.14 * s),
      new THREE.Vector3(-0.14 * s, 0.70 * s, 0.34 * s),
      new THREE.Vector3(0.18 * s, 0.75 * s, 0.34 * s),
    ],
    matBodhidharmaRobe,
    0.088 * s,
    18,
    10
  );
  leftSleeve.castShadow = true;
  statueGroup.add(leftSleeve);

  // Right arm & wide flared sleeve steadying the staff vertically
  const rightSleeve = createCurveTube(
    [
      new THREE.Vector3(0.36 * s, 0.98 * s, 0.02 * s),
      new THREE.Vector3(0.42 * s, 0.78 * s, 0.12 * s),
      new THREE.Vector3(0.36 * s, 0.76 * s, 0.28 * s),
    ],
    matBodhidharmaRobe,
    0.090 * s,
    14,
    10
  );
  rightSleeve.castShadow = true;
  statueGroup.add(rightSleeve);

  // Gold sleeve cuffs & bronze clasped hands
  const leftCuff = new THREE.Mesh(
    new THREE.TorusGeometry(0.085 * s, 0.015 * s, 8, 18),
    matGoldGilt
  );
  leftCuff.position.set(0.18 * s, 0.75 * s, 0.34 * s);
  leftCuff.rotation.y = Math.PI * 0.42;
  statueGroup.add(leftCuff);

  const rightCuff = new THREE.Mesh(
    new THREE.TorusGeometry(0.086 * s, 0.015 * s, 8, 18),
    matGoldGilt
  );
  rightCuff.position.set(0.35 * s, 0.77 * s, 0.28 * s);
  rightCuff.rotation.y = -0.25;
  statueGroup.add(rightCuff);

  const leftHand = new THREE.Mesh(
    new THREE.SphereGeometry(0.062 * s, 12, 10),
    matBronze
  );
  leftHand.position.set(0.27 * s, 0.77 * s, 0.33 * s);
  leftHand.scale.set(1.15, 0.85, 0.9);
  statueGroup.add(leftHand);

  const rightHand = new THREE.Mesh(
    new THREE.SphereGeometry(0.064 * s, 12, 10),
    matBronze
  );
  rightHand.position.set(0.39 * s, 0.81 * s, 0.25 * s);
  rightHand.scale.set(0.95, 1.05, 1.05);
  statueGroup.add(rightHand);

  // 5. Ringed Khakkhara Staff (Tích Trượng) Held Upright
  const staffGroup = new THREE.Group();
  staffGroup.position.set(0.43 * s, metrics.staffBottomY, 0.24 * s);
  staffGroup.rotation.z = -0.04;

  const shaftHeight = metrics.staffTopY - metrics.staffBottomY - 0.18 * s;
  const staffShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.020 * s, 0.024 * s, shaftHeight, 12),
    matGoldGilt
  );
  staffShaft.position.y = shaftHeight * 0.5;
  staffGroup.add(staffShaft);

  // Lotus ferrule collar
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048 * s, 0.028 * s, 0.065 * s, 12),
    matGoldGilt
  );
  collar.position.y = shaftHeight + 0.02 * s;
  staffGroup.add(collar);

  // Primary Khakkhara finial hoop
  const hoopCenterY = shaftHeight + 0.145 * s;
  const finialHoop = new THREE.Mesh(
    new THREE.TorusGeometry(0.105 * s, 0.016 * s, 8, 24),
    matGoldGilt
  );
  finialHoop.position.y = hoopCenterY;
  staffGroup.add(finialHoop);

  // Top spire point
  const spire = new THREE.Mesh(
    new THREE.ConeGeometry(0.024 * s, 0.10 * s, 8),
    matGoldGilt
  );
  spire.position.y = hoopCenterY + 0.14 * s;
  staffGroup.add(spire);

  // Dangling dharma sounding rings (4 rings symmetrically hung)
  const smallRingGeo = new THREE.TorusGeometry(0.028 * s, 0.007 * s, 6, 14);
  for (let r = 0; r < spec.staffRingCount; r++) {
    const side = r % 2 === 0 ? -1 : 1;
    const tier = Math.floor(r / 2);
    const ring = new THREE.Mesh(smallRingGeo, matGoldGilt);
    ring.position.set(side * 0.095 * s, hoopCenterY - 0.02 * s + tier * 0.055 * s, 0);
    ring.rotation.y = Math.PI * 0.35;
    staffGroup.add(ring);
  }
  statueGroup.add(staffGroup);

  // 6. Neck & Sculpted Patriarch Bodhidharma Head
  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12 * s, 0.145 * s, 0.17 * s, 16),
    matBronze
  );
  neck.position.set(0, 1.15 * s, 0.03 * s);
  statueGroup.add(neck);

  const headPosY = metrics.headCenterY;
  const headPosZ = 0.06 * s;
  const headMesh = new THREE.Mesh(
    new THREE.SphereGeometry(metrics.headRadius, 24, 20),
    matBronze
  );
  headMesh.position.set(0, headPosY, headPosZ);
  headMesh.scale.set(0.94, 1.12, 0.96);
  headMesh.castShadow = true;
  statueGroup.add(headMesh);

  // Prominent Zen brow ridge & cheek modeling
  const browRidge = new THREE.Mesh(
    new THREE.SphereGeometry(0.12 * s, 14, 10),
    matBronze
  );
  browRidge.position.set(0, headPosY + 0.065 * s, headPosZ + 0.155 * s);
  browRidge.scale.set(1.38, 0.32, 0.62);
  statueGroup.add(browRidge);

  // Bushy arched Bodhidharma eyebrows, serene focused eyes & long ears
  for (const side of [-1, 1] as const) {
    // Expressive arched eyebrow
    const brow = createCurveTube(
      [
        new THREE.Vector3(side * 0.025 * s, headPosY + 0.072 * s, headPosZ + 0.225 * s),
        new THREE.Vector3(side * 0.078 * s, headPosY + 0.098 * s, headPosZ + 0.215 * s),
        new THREE.Vector3(side * 0.135 * s, headPosY + 0.082 * s, headPosZ + 0.175 * s),
      ],
      accent.matDarkLine,
      0.017 * s,
      12,
      6
    );
    statueGroup.add(brow);

    // Subtle ivory eye highlight + crisp dark eyelid curve
    const eyeOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.022 * s, 10, 8),
      accent.matWhiteEye
    );
    eyeOrb.position.set(side * 0.076 * s, headPosY + 0.032 * s, headPosZ + 0.198 * s);
    eyeOrb.scale.set(1.25, 0.65, 0.55);
    statueGroup.add(eyeOrb);

    const upperLid = createCurveTube(
      [
        new THREE.Vector3(side * 0.038 * s, headPosY + 0.030 * s, headPosZ + 0.218 * s),
        new THREE.Vector3(side * 0.078 * s, headPosY + 0.042 * s, headPosZ + 0.216 * s),
        new THREE.Vector3(side * 0.116 * s, headPosY + 0.026 * s, headPosZ + 0.192 * s),
      ],
      accent.matDarkLine,
      0.010 * s,
      10,
      6
    );
    statueGroup.add(upperLid);

    const iris = new THREE.Mesh(
      new THREE.SphereGeometry(0.014 * s, 8, 8),
      accent.matDarkLine
    );
    iris.position.set(side * 0.076 * s, headPosY + 0.030 * s, headPosZ + 0.210 * s);
    statueGroup.add(iris);

    // Pendulous earlobes & golden hoop earrings
    const earUpper = new THREE.Mesh(
      new THREE.SphereGeometry(0.044 * s, 10, 8),
      matBronze
    );
    earUpper.position.set(side * 0.228 * s, headPosY + 0.02 * s, headPosZ - 0.01 * s);
    earUpper.scale.set(0.45, 1.25, 0.72);
    statueGroup.add(earUpper);

    const earlobe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024 * s, 0.032 * s, 0.13 * s, 10),
      matBronze
    );
    earlobe.position.set(side * 0.232 * s, headPosY - 0.075 * s, headPosZ - 0.01 * s);
    earlobe.rotation.z = side * 0.06;
    statueGroup.add(earlobe);

    const earring = new THREE.Mesh(
      new THREE.TorusGeometry(0.038 * s, 0.009 * s, 8, 18),
      matGoldGilt
    );
    earring.position.set(side * 0.236 * s, headPosY - 0.155 * s, headPosZ - 0.01 * s);
    earring.rotation.y = Math.PI * 0.5;
    statueGroup.add(earring);
  }

  // Sculpted aquiline nose bridge, tip & nostrils
  const noseBridge = createCurveTube(
    [
      new THREE.Vector3(0, headPosY + 0.055 * s, headPosZ + 0.222 * s),
      new THREE.Vector3(0, headPosY - 0.005 * s, headPosZ + 0.252 * s),
      new THREE.Vector3(0, headPosY - 0.042 * s, headPosZ + 0.258 * s),
    ],
    matBronze,
    0.024 * s,
    10,
    8
  );
  statueGroup.add(noseBridge);

  const noseTip = new THREE.Mesh(
    new THREE.SphereGeometry(0.028 * s, 10, 8),
    matBronze
  );
  noseTip.position.set(0, headPosY - 0.044 * s, headPosZ + 0.256 * s);
  statueGroup.add(noseTip);

  for (const side of [-1, 1] as const) {
    const nostril = new THREE.Mesh(
      new THREE.SphereGeometry(0.018 * s, 8, 8),
      matBronze
    );
    nostril.position.set(side * 0.026 * s, headPosY - 0.052 * s, headPosZ + 0.238 * s);
    statueGroup.add(nostril);
  }

  // Calm meditative mouth
  const upperLip = createCurveTube(
    [
      new THREE.Vector3(-0.055 * s, headPosY - 0.115 * s, headPosZ + 0.220 * s),
      new THREE.Vector3(0, headPosY - 0.108 * s, headPosZ + 0.236 * s),
      new THREE.Vector3(0.055 * s, headPosY - 0.115 * s, headPosZ + 0.220 * s),
    ],
    accent.matDarkLine,
    0.009 * s,
    10,
    6
  );
  statueGroup.add(upperLip);

  // Full Patriarch Mustache & Curled Beard (Râu Quai Nón)
  for (const side of [-1, 1] as const) {
    const mustache = createCurveTube(
      [
        new THREE.Vector3(side * 0.012 * s, headPosY - 0.088 * s, headPosZ + 0.242 * s),
        new THREE.Vector3(side * 0.068 * s, headPosY - 0.098 * s, headPosZ + 0.232 * s),
        new THREE.Vector3(side * 0.115 * s, headPosY - 0.125 * s, headPosZ + 0.195 * s),
      ],
      accent.matDarkLine,
      0.018 * s,
      12,
      6
    );
    statueGroup.add(mustache);

    // Sideburn beard hugging the jawline smoothly
    const sideBeard = createCurveTube(
      [
        new THREE.Vector3(side * 0.185 * s, headPosY - 0.02 * s, headPosZ + 0.08 * s),
        new THREE.Vector3(side * 0.152 * s, headPosY - 0.12 * s, headPosZ + 0.15 * s),
        new THREE.Vector3(side * 0.075 * s, headPosY - 0.21 * s, headPosZ + 0.19 * s),
        new THREE.Vector3(side * 0.032 * s, headPosY - 0.30 * s, headPosZ + 0.18 * s),
      ],
      accent.matDarkLine,
      0.028 * s,
      14,
      8
    );
    statueGroup.add(sideBeard);
  }

  // Layered flowing chin beard curls resting against chest
  const beardOffsets = [-0.06, -0.03, 0, 0.03, 0.06];
  for (const bx of beardOffsets) {
    const chinDrop = 0.34 - Math.abs(bx) * 0.7;
    const curl = createCurveTube(
      [
        new THREE.Vector3(bx * s, headPosY - 0.14 * s, headPosZ + 0.205 * s),
        new THREE.Vector3(bx * 0.92 * s, headPosY - 0.23 * s, headPosZ + 0.215 * s),
        new THREE.Vector3(bx * 0.65 * s, headPosY - chinDrop * s, headPosZ + 0.190 * s),
      ],
      accent.matDarkLine,
      0.024 * s,
      12,
      6
    );
    statueGroup.add(curl);
  }

  // 7. Spoke-Carved Double Mandala Halo
  const halo = buildMandalaHalo(matGoldGilt, accent.matAmberBackplate, metrics.haloRadius, spec.haloSpokeCount, s);
  halo.position.set(0, metrics.haloCenterY, -0.24 * s);
  statueGroup.add(halo);

  return statueGroup;
}

/**
 * Builds one ornate flanking Crane on Turtle pedestal (Hạc Ngự Quy) with S-curved neck and lotus.
 */
export function createCraneOnTurtle(
  materials: HauDienSculptureMaterials,
  options: { side: -1 | 1; scale?: number }
): THREE.Group {
  const s = clampFinite(options.scale, 1.0, 0.4, 2.5);
  const accent = createAccentMaterials();
  const { matBronze, matGoldGilt } = materials;

  const group = new THREE.Group();

  // 1. Sculpted Bronze Turtle (Long Quy) with domed carapace & head
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36 * s, 0.41 * s, 0.06 * s, 20),
    matBronze
  );
  plinth.position.y = 0.03 * s;
  plinth.receiveShadow = true;
  group.add(plinth);

  const shellDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.30 * s, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    matBronze
  );
  shellDome.position.y = 0.055 * s;
  shellDome.scale.set(0.95, 0.52, 1.24);
  shellDome.castShadow = true;
  group.add(shellDome);

  const shellRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.28 * s, 0.024 * s, 8, 22),
    accent.matDarkLine
  );
  shellRim.position.y = 0.068 * s;
  shellRim.rotation.x = Math.PI * 0.5;
  shellRim.scale.set(0.96, 1.22, 1);
  group.add(shellRim);

  // Turtle head extending forward & tail behind
  const turtleNeck = createCurveTube(
    [
      new THREE.Vector3(0, 0.09 * s, 0.27 * s),
      new THREE.Vector3(0, 0.13 * s, 0.37 * s),
      new THREE.Vector3(0, 0.16 * s, 0.43 * s),
    ],
    matBronze,
    0.042 * s,
    10,
    8
  );
  group.add(turtleNeck);

  const turtleHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.055 * s, 10, 8),
    matBronze
  );
  turtleHead.position.set(0, 0.165 * s, 0.44 * s);
  turtleHead.scale.set(0.85, 0.78, 1.25);
  group.add(turtleHead);

  const turtleTail = new THREE.Mesh(
    new THREE.ConeGeometry(0.032 * s, 0.14 * s, 8),
    matBronze
  );
  turtleTail.position.set(0, 0.08 * s, -0.37 * s);
  turtleTail.rotation.x = -Math.PI * 0.45;
  group.add(turtleTail);

  // 2. Articulated Crane Legs with Knee Joints & Talons
  for (const lx of [-0.075, 0.075]) {
    const legCurve = createCurveTube(
      [
        new THREE.Vector3(lx * s, 0.21 * s, 0.01 * s),
        new THREE.Vector3(lx * s, 0.48 * s, -0.04 * s),
        new THREE.Vector3(lx * s, 0.78 * s, 0),
      ],
      matBronze,
      0.019 * s,
      14,
      8
    );
    legCurve.castShadow = true;
    group.add(legCurve);

    const kneeJoint = new THREE.Mesh(
      new THREE.SphereGeometry(0.025 * s, 8, 8),
      matGoldGilt
    );
    kneeJoint.position.set(lx * s, 0.48 * s, -0.04 * s);
    group.add(kneeJoint);
  }

  // 3. Feathered Crane Body, Layered Wings & Fanned Tail
  const bodyGeo = new THREE.SphereGeometry(0.16 * s, 18, 14);
  bodyGeo.scale(0.82, 0.92, 1.45);
  const craneBody = new THREE.Mesh(bodyGeo, matBronze);
  craneBody.position.set(0, 0.85 * s, 0);
  craneBody.rotation.x = -0.22;
  craneBody.castShadow = true;
  group.add(craneBody);

  // Layered folded wings on each side
  for (const side of [-1, 1] as const) {
    const wingUpper = new THREE.Mesh(
      new THREE.SphereGeometry(0.13 * s, 12, 10),
      matBronze
    );
    wingUpper.position.set(side * 0.115 * s, 0.87 * s, -0.02 * s);
    wingUpper.scale.set(0.32, 0.65, 1.42);
    wingUpper.rotation.z = side * -0.18;
    wingUpper.rotation.x = -0.22;
    group.add(wingUpper);

    const wingEdge = createCurveTube(
      [
        new THREE.Vector3(side * 0.115 * s, 0.94 * s, 0.10 * s),
        new THREE.Vector3(side * 0.140 * s, 0.86 * s, -0.05 * s),
        new THREE.Vector3(side * 0.105 * s, 0.78 * s, -0.22 * s),
      ],
      matGoldGilt,
      0.012 * s,
      12,
      6
    );
    group.add(wingEdge);
  }

  // Fanned tail feathers
  const tailGeo = new THREE.ConeGeometry(0.032 * s, 0.22 * s, 6);
  for (let t = -1; t <= 1; t++) {
    const feather = new THREE.Mesh(tailGeo, accent.matDarkLine);
    feather.position.set(t * 0.038 * s, 0.79 * s, -0.24 * s);
    feather.rotation.x = -Math.PI * 0.62;
    feather.rotation.z = t * 0.22;
    group.add(feather);
  }

  // 4. Graceful S-Curved Crane Neck, Crown Crest, Beak & Golden Lotus
  const neckPoints = computeCraneNeckControlPoints(s).map((p) => new THREE.Vector3(p.x, p.y, p.z));
  const neckMesh = createCurveTube(neckPoints, matBronze, 0.032 * s, 24, 10);
  neckMesh.castShadow = true;
  group.add(neckMesh);

  const headTip = neckPoints[neckPoints.length - 1];
  const craneHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.052 * s, 12, 10),
    matBronze
  );
  craneHead.position.copy(headTip);
  craneHead.scale.set(0.82, 0.85, 1.25);
  group.add(craneHead);

  // Crimson crown crest
  const crest = new THREE.Mesh(
    new THREE.SphereGeometry(0.026 * s, 8, 8),
    accent.matCraneCrest
  );
  crest.position.set(headTip.x, headTip.y + 0.042 * s, headTip.z - 0.015 * s);
  group.add(crest);

  // Long pointed golden beak
  const beak = new THREE.Mesh(
    new THREE.ConeGeometry(0.018 * s, 0.15 * s, 8),
    matGoldGilt
  );
  beak.position.set(headTip.x, headTip.y - 0.01 * s, headTip.z + 0.115 * s);
  beak.rotation.x = Math.PI * 0.54;
  group.add(beak);

  // Blossoming golden lotus carried in beak
  const lotusGroup = new THREE.Group();
  lotusGroup.position.set(headTip.x, headTip.y + 0.01 * s, headTip.z + 0.19 * s);

  const stemCurve = createCurveTube(
    [
      new THREE.Vector3(0, -0.02 * s, -0.03 * s),
      new THREE.Vector3(0, -0.09 * s, 0.01 * s),
      new THREE.Vector3(0, -0.15 * s, -0.02 * s),
    ],
    matGoldGilt,
    0.008 * s,
    10,
    6
  );
  lotusGroup.add(stemCurve);

  const budCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.035 * s, 10, 8),
    matGoldGilt
  );
  budCore.position.y = 0.03 * s;
  lotusGroup.add(budCore);

  const smallPetalGeo = new THREE.SphereGeometry(0.034 * s, 8, 6);
  smallPetalGeo.scale(0.65, 1.3, 0.35);
  for (let p = 0; p < 6; p++) {
    const angle = (p / 6) * Math.PI * 2;
    const petal = new THREE.Mesh(smallPetalGeo, matGoldGilt);
    petal.position.set(Math.sin(angle) * 0.034 * s, 0.025 * s, Math.cos(angle) * 0.034 * s);
    petal.rotation.y = angle;
    petal.rotation.x = -0.42;
    lotusGroup.add(petal);
  }
  group.add(lotusGroup);

  // Subtle inward ceremonial angle toward center altar
  group.rotation.y = options.side < 0 ? 0.15 : -0.15;

  return group;
}

/**
 * Builds the 3-legged Tripod Incense Burner (Lư Hương Tam Bảo) with handles, pierced lid & soft smoke.
 */
export function createTripodIncenseBurner(
  materials: HauDienSculptureMaterials,
  scale = 1.0
): THREE.Group {
  const s = clampFinite(scale, 1.0, 0.4, 2.5);
  const accent = createAccentMaterials();
  const { matBronze, matGoldGilt } = materials;

  const burnerGroup = new THREE.Group();

  // 1. Stepped circular plinth
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(0.50 * s, 0.56 * s, 0.07 * s, 24),
    matBronze
  );
  plinth.position.y = 0.035 * s;
  plinth.receiveShadow = true;
  burnerGroup.add(plinth);

  // 2. Three cabriole tripod legs (0°, 120°, 240°)
  for (let l = 0; l < 3; l++) {
    const angle = (l / 3) * Math.PI * 2 + Math.PI / 6;
    const dirX = Math.sin(angle);
    const dirZ = Math.cos(angle);

    const leg = createCurveTube(
      [
        new THREE.Vector3(dirX * 0.30 * s, 0.32 * s, dirZ * 0.30 * s),
        new THREE.Vector3(dirX * 0.40 * s, 0.22 * s, dirZ * 0.40 * s),
        new THREE.Vector3(dirX * 0.36 * s, 0.09 * s, dirZ * 0.36 * s),
      ],
      matBronze,
      0.048 * s,
      12,
      8
    );
    leg.castShadow = true;
    burnerGroup.add(leg);

    const paw = new THREE.Mesh(
      new THREE.SphereGeometry(0.056 * s, 8, 8),
      matGoldGilt
    );
    paw.position.set(dirX * 0.36 * s, 0.08 * s, dirZ * 0.36 * s);
    paw.scale.set(1, 0.68, 1);
    burnerGroup.add(paw);
  }

  // 3. Sculpted Cauldron Belly (LatheGeometry) & Waist Molding
  const cauldronProfile = [
    new THREE.Vector2(0.01 * s, 0.25 * s),
    new THREE.Vector2(0.28 * s, 0.26 * s),
    new THREE.Vector2(0.47 * s, 0.38 * s),
    new THREE.Vector2(0.49 * s, 0.54 * s),
    new THREE.Vector2(0.39 * s, 0.66 * s),
    new THREE.Vector2(0.46 * s, 0.74 * s),
    new THREE.Vector2(0.42 * s, 0.77 * s),
  ];
  const cauldronBody = new THREE.Mesh(
    new THREE.LatheGeometry(cauldronProfile, 28),
    matBronze
  );
  cauldronBody.castShadow = true;
  burnerGroup.add(cauldronBody);

  const bellyBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.49 * s, 0.020 * s, 8, 32),
    matGoldGilt
  );
  bellyBand.position.y = 0.49 * s;
  bellyBand.rotation.x = Math.PI * 0.5;
  burnerGroup.add(bellyBand);

  const rimBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.45 * s, 0.018 * s, 8, 32),
    matGoldGilt
  );
  rimBand.position.y = 0.75 * s;
  rimBand.rotation.x = Math.PI * 0.5;
  burnerGroup.add(rimBand);

  // 4. Twin Arched Cauldron Handles (Tai Lư)
  for (const side of [-1, 1] as const) {
    const handle = createCurveTube(
      [
        new THREE.Vector3(side * 0.45 * s, 0.56 * s, 0),
        new THREE.Vector3(side * 0.59 * s, 0.65 * s, 0),
        new THREE.Vector3(side * 0.58 * s, 0.81 * s, 0),
        new THREE.Vector3(side * 0.44 * s, 0.76 * s, 0),
      ],
      matGoldGilt,
      0.026 * s,
      16,
      8
    );
    burnerGroup.add(handle);
  }

  // 5. Tiered Pierced Lid & Nghê/Lân Finial
  const lidProfile = [
    new THREE.Vector2(0.41 * s, 0.76 * s),
    new THREE.Vector2(0.35 * s, 0.85 * s),
    new THREE.Vector2(0.22 * s, 0.94 * s),
    new THREE.Vector2(0.11 * s, 0.99 * s),
    new THREE.Vector2(0.01 * s, 1.01 * s),
  ];
  const burnerLid = new THREE.Mesh(
    new THREE.LatheGeometry(lidProfile, 24),
    matBronze
  );
  burnerGroup.add(burnerLid);

  const lidRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.26 * s, 0.014 * s, 8, 24),
    matGoldGilt
  );
  lidRing.position.y = 0.91 * s;
  lidRing.rotation.x = Math.PI * 0.5;
  burnerGroup.add(lidRing);

  const finialPedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075 * s, 0.10 * s, 0.045 * s, 12),
    matGoldGilt
  );
  finialPedestal.position.y = 1.02 * s;
  burnerGroup.add(finialPedestal);

  const lionBody = new THREE.Mesh(
    new THREE.SphereGeometry(0.068 * s, 12, 10),
    matGoldGilt
  );
  lionBody.position.set(0, 1.08 * s, 0);
  lionBody.scale.set(0.9, 1.15, 1.1);
  burnerGroup.add(lionBody);

  // Three delicate upright incense sticks rising alongside lid rim
  const stickGeo = new THREE.CylinderGeometry(0.006 * s, 0.006 * s, 0.34 * s, 6);
  const emberGeo = new THREE.SphereGeometry(0.010 * s, 6, 6);
  for (let i = -1; i <= 1; i++) {
    const stick = new THREE.Mesh(stickGeo, accent.matDarkLine);
    stick.position.set(i * 0.045 * s, 0.96 * s, 0.24 * s);
    stick.rotation.x = 0.05;
    stick.rotation.z = -i * 0.05;
    burnerGroup.add(stick);

    const ember = new THREE.Mesh(emberGeo, accent.matIncenseGlow);
    ember.position.set(i * 0.052 * s, 1.13 * s, 0.25 * s);
    burnerGroup.add(ember);
  }

  // 6. Soft Radial-Gradient Incense Smoke (replaces blocky white squares)
  const smokeCount = 20;
  const smokePositions = computeSmokeParticleDistribution(smokeCount, 1.14 * s, 0.98 * s, 0.11 * s);
  const smokeGeo = new THREE.BufferGeometry();
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePositions, 3));

  const smokeTexture = createSoftSmokeTexture();
  const smokeMaterial = new THREE.PointsMaterial({
    color: 0xfef3c7,
    size: 0.26 * s,
    ...(smokeTexture ? { map: smokeTexture } : {}),
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });

  const burnerSmoke = new THREE.Points(smokeGeo, smokeMaterial);
  burnerGroup.add(burnerSmoke);

  return burnerGroup;
}

/**
 * Creates a lacquered & gold-framed horizontal calligraphy plaque (Hoành Phi).
 */
export function createCalligraphyPlaque(
  materials: HauDienSculptureMaterials,
  config: CalligraphyPlaqueConfig
): THREE.Group {
  const plaqueGroup = new THREE.Group();
  const { width, height, depth, title, subtitle } = config;

  // Stepped gold border molding
  const outerFrame = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.14, height + 0.12, depth * 0.78),
    materials.matGoldGilt
  );
  outerFrame.position.z = -depth * 0.22;
  plaqueGroup.add(outerFrame);

  const plaqueTexture = createHauDienPlaqueTexture(title, subtitle);
  const frontMaterial = plaqueTexture
    ? new THREE.MeshStandardMaterial({
        map: plaqueTexture,
        roughness: 0.34,
        metalness: 0.18,
      })
    : materials.matLacqueredRed;

  const boardMaterials: THREE.Material[] = [
    materials.matLacqueredRed,
    materials.matLacqueredRed,
    materials.matLacqueredRed,
    materials.matLacqueredRed,
    frontMaterial,
    materials.matLacqueredRed,
  ];

  const plaqueBoard = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), boardMaterials);
  plaqueGroup.add(plaqueBoard);

  return plaqueGroup;
}
