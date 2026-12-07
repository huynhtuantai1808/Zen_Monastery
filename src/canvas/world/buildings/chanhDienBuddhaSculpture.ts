import * as THREE from 'three';

export interface ChanhDienBuddhaSpecInput {
  scale?: number;
  petalCountPerRing?: number;
  haloRayCount?: number;
  hairRowCount?: number;
}

export interface ChanhDienBuddhaSpec {
  readonly scale: number;
  readonly petalCountPerRing: number;
  readonly haloRayCount: number;
  readonly hairRowCount: number;
}

export interface ChanhDienBuddhaAnchors {
  readonly lotusPlatformTopY: number;
  readonly lapSeatY: number;
  readonly torsoBaseY: number;
  readonly shoulderY: number;
  readonly torsoNeckTopY: number;
  readonly headNeckBottomY: number;
  readonly neckOverlap: number;
  readonly headCenterY: number;
  readonly upperHaloCenterY: number;
  readonly lowerHaloCenterY: number;
}

export interface LotusPetalCrossSection {
  readonly v: number;
  readonly halfWidthFactor: number;
  readonly cupCurveZ: number;
  readonly thickness: number;
}

export interface ChanhDienBuddhaMaterials {
  matSkinGold: THREE.Material;
  matRobeGold: THREE.Material;
  matLotusGold: THREE.Material;
  matHairBronze: THREE.Material;
  matFacialRelief: THREE.Material;
  matHaloBackplate: THREE.Material;
  matUrnaPearl: THREE.Material;
}

function clampFinite(value: number | undefined, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function clampInt(value: number | undefined, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Validates and clamps Chánh Điện Buddha statue proportions safely.
 */
export function validateChanhDienBuddhaSpec(
  input: Partial<ChanhDienBuddhaSpecInput> = {}
): ChanhDienBuddhaSpec {
  return {
    scale: clampFinite(input.scale, 1.35, 0.5, 3.0),
    petalCountPerRing: clampInt(input.petalCountPerRing, 16, 12, 24),
    haloRayCount: clampInt(input.haloRayCount, 24, 12, 36),
    hairRowCount: clampInt(input.hairRowCount, 6, 4, 10),
  };
}

/**
 * Computes vertical articulation anchors in local statue coordinates (before group scale).
 * Guarantees torsoNeckTopY strictly overlaps headNeckBottomY so no mid-neck gap can occur.
 */
export function computeChanhDienBuddhaAnchors(
  input: Partial<ChanhDienBuddhaSpecInput> = {}
): ChanhDienBuddhaAnchors {
  void input;
  const lotusPlatformTopY = 1.64;
  const lapSeatY = 1.66;
  const torsoBaseY = 1.88;
  const shoulderY = 2.94;
  const torsoNeckTopY = 3.36;
  const headCenterY = 3.70;
  const headNeckBottomY = headCenterY - 0.48; // 3.22 -> 0.14m solid overlap with torsoNeckTopY

  return {
    lotusPlatformTopY,
    lapSeatY,
    torsoBaseY,
    shoulderY,
    torsoNeckTopY,
    headNeckBottomY,
    neckOverlap: torsoNeckTopY - headNeckBottomY,
    headCenterY,
    upperHaloCenterY: 3.92,
    lowerHaloCenterY: 2.74,
  };
}

/**
 * Computes a broad, gracefully rounded lotus petal cross-section rather than a sharp thorn cone.
 */
export function computeCuppedPetalCrossSection(vInput: number): LotusPetalCrossSection {
  const v = Math.min(1, Math.max(0, Number.isFinite(vInput) ? vInput : 0));

  let halfWidthFactor: number;
  if (v <= 0.48) {
    const t = v / 0.48;
    halfWidthFactor = 0.66 + 0.34 * Math.sin(t * Math.PI * 0.5);
  } else {
    const t = (v - 0.48) / 0.52;
    halfWidthFactor = Math.sqrt(Math.max(0, 1 - t * t));
  }

  const cupCurveZ = Math.sin(v * Math.PI * 0.85) * 0.088 - Math.pow(v, 3) * 0.024;
  const thickness = 0.024 * Math.sin(v * Math.PI * 0.90 + 0.08);

  return { v, halfWidthFactor, cupCurveZ, thickness };
}

function createBronzeGrainTextures(): {
  albedo: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} | null {
  if (typeof document === 'undefined') return null;

  const size = 256;
  const canvasA = document.createElement('canvas');
  canvasA.width = size;
  canvasA.height = size;
  const ctxA = canvasA.getContext('2d');

  const canvasR = document.createElement('canvas');
  canvasR.width = size;
  canvasR.height = size;
  const ctxR = canvasR.getContext('2d');

  if (!ctxA || !ctxR) return null;

  // Warm uniform gilded lacquer gradient without harsh dark diagonal patches
  const grad = ctxA.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#f6d17a');
  grad.addColorStop(0.5, '#ebc064');
  grad.addColorStop(1, '#dfa949');
  ctxA.fillStyle = grad;
  ctxA.fillRect(0, 0, size, size);

  ctxR.fillStyle = '#626262';
  ctxR.fillRect(0, 0, size, size);

  const albedo = new THREE.CanvasTexture(canvasA);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(2, 2);

  const roughness = new THREE.CanvasTexture(canvasR);
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.RepeatWrapping;

  return { albedo, roughness };
}

/**
 * Creates a balanced satin temple-gold palette where shadows remain warm amber rather than muddy black.
 */
export function createDefaultChanhDienBuddhaMaterials(): ChanhDienBuddhaMaterials {
  const tex = createBronzeGrainTextures();
  const sharedTexProps = tex
    ? { map: tex.albedo, roughnessMap: tex.roughness }
    : {};

  return {
    matSkinGold: new THREE.MeshStandardMaterial({
      ...sharedTexProps,
      color: 0xf1c76e,
      emissive: 0x6b4308,
      emissiveIntensity: 0.16,
      roughness: 0.34,
      metalness: 0.28,
    }),
    matRobeGold: new THREE.MeshStandardMaterial({
      ...sharedTexProps,
      color: 0xe3b152,
      emissive: 0x5c3806,
      emissiveIntensity: 0.12,
      roughness: 0.40,
      metalness: 0.36,
    }),
    matLotusGold: new THREE.MeshStandardMaterial({
      ...sharedTexProps,
      color: 0xf5cb62,
      emissive: 0x734908,
      emissiveIntensity: 0.16,
      roughness: 0.32,
      metalness: 0.42,
    }),
    matHairBronze: new THREE.MeshStandardMaterial({
      color: 0x3b2410,
      emissive: 0x1a0e04,
      emissiveIntensity: 0.08,
      roughness: 0.56,
      metalness: 0.22,
    }),
    matFacialRelief: new THREE.MeshStandardMaterial({
      color: 0x5c3614,
      emissive: 0x2a1405,
      emissiveIntensity: 0.10,
      roughness: 0.44,
      metalness: 0.24,
    }),
    matHaloBackplate: new THREE.MeshStandardMaterial({
      color: 0x7a4710,
      emissive: 0x4b2905,
      emissiveIntensity: 0.22,
      roughness: 0.46,
      metalness: 0.35,
      side: THREE.DoubleSide,
    }),
    matUrnaPearl: new THREE.MeshStandardMaterial({
      color: 0xfff8dc,
      emissive: 0xfde68a,
      emissiveIntensity: 0.55,
      roughness: 0.18,
      metalness: 0.2,
    }),
  };
}

/**
 * Builds a broad cupped lotus petal with a rounded ogee tip and subtle central spine.
 */
function buildCuppedLotusPetalGeometry(width: number, height: number, depth: number): THREE.BufferGeometry {
  const uSegs = 12;
  const vSegs = 14;
  const cols = uSegs + 1;
  const rows = vSegs + 1;
  const ringStride = cols * rows;

  const vertices: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (const faceSign of [1, -1] as const) {
    for (let iv = 0; iv <= vSegs; iv++) {
      const v = iv / vSegs;
      const cs = computeCuppedPetalCrossSection(v);
      const y = v * height;

      for (let iu = 0; iu <= uSegs; iu++) {
        const uNorm = iu / uSegs;
        const u = uNorm * 2 - 1; // [-1, 1]
        const edgeFade = Math.sqrt(Math.max(0, 1 - u * u));

        const x = u * (width * 0.5) * cs.halfWidthFactor;
        const spine = faceSign > 0 ? Math.exp(-u * u * 7) * 0.014 * Math.sin(v * Math.PI) : 0;
        const concaveBowl = faceSign > 0 ? -0.018 * edgeFade * Math.sin(v * Math.PI) : 0;
        const z =
          cs.cupCurveZ * (depth / 0.12) +
          faceSign * cs.thickness * edgeFade * (depth / 0.12) +
          spine +
          concaveBowl;

        vertices.push(x, y, z);
        uvs.push(uNorm, v);
      }
    }
  }

  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      // Front face (+Z outward normal: d - a = +X, b - a = +Y => (d-a) x (b-a) = +Z)
      const a = iv * cols + iu;
      const b = (iv + 1) * cols + iu;
      const c = (iv + 1) * cols + (iu + 1);
      const d = iv * cols + (iu + 1);
      indices.push(a, d, b, d, c, b);

      // Back face (-Z outward normal)
      const ba = ringStride + a;
      const bb = ringStride + b;
      const bc = ringStride + c;
      const bd = ringStride + d;
      indices.push(ba, bb, bd, bd, bb, bc);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the C1-continuous Buddha torso seamlessly bridging Padmasana lap, broad shoulders, and neck.
 */
function buildContinuousTorsoGeometry(anchors: ChanhDienBuddhaAnchors): THREE.BufferGeometry {
  const uSegs = 64;
  const vSegs = 56;
  const vertices: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const yMin = anchors.torsoBaseY;
  const yMax = anchors.torsoNeckTopY;
  const height = yMax - yMin;

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs;
    const y = yMin + v * height;

    // Smooth interpolated anatomical silhouette from waist -> chest -> shoulders -> trapezius -> neck
    const waistToChest = smoothstep(0.08, 0.56, v);
    const chestToShoulder = smoothstep(0.48, 0.72, v);
    const shoulderToCollar = smoothstep(0.70, 0.90, v);
    const collarToNeck = smoothstep(0.86, 0.96, v);

    let rx = 0.56 - 0.08 * smoothstep(0.0, 0.16, v); // gentle waist taper (0.56 -> 0.48)
    rx += 0.17 * waistToChest; // chest fullness (~0.65)
    rx += 0.05 * chestToShoulder * (1 - shoulderToCollar); // rounded shoulder apex (~0.68)
    rx = rx * (1 - shoulderToCollar) + 0.21 * shoulderToCollar; // smooth trapezius slope to collar
    rx = rx * (1 - collarToNeck) + 0.165 * collarToNeck; // continuous cylindrical neck core

    let rz = 0.37 - 0.04 * smoothstep(0.0, 0.16, v);
    rz += 0.08 * waistToChest;
    rz = rz * (1 - shoulderToCollar) + 0.185 * shoulderToCollar;
    rz = rz * (1 - collarToNeck) + 0.165 * collarToNeck;

    const zCenter = 0.025 * Math.sin(v * Math.PI * 0.85) * (1 - collarToNeck);

    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const angle = u * Math.PI * 2;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);

      const frontDist = Math.abs(angle - Math.PI / 2);
      const isFront = frontDist < Math.PI * 0.48;
      let deltaZ = 0;
      let deltaR = 0;

      if (isFront) {
        // Gentle pectoral contour on bare right chest & soft clavicle modeling
        const pecBlend = smoothstep(0.42, 0.62, v) * (1 - smoothstep(0.72, 0.84, v));
        const chestFullness = Math.cos((frontDist / (Math.PI * 0.48)) * (Math.PI * 0.5));
        deltaZ += pecBlend * chestFullness * 0.042;

        // Subtle navel dimple at abdomen
        const navelV = 1 - Math.min(1, Math.abs(v - 0.18) / 0.07);
        const navelX = 1 - Math.min(1, frontDist / 0.09);
        deltaZ -= navelV * navelX * 0.022;

        // Smooth Sanghati collarbone fold sweep (gentle sine relief without hard step corners)
        const collarBlend = smoothstep(0.65, 0.78, v) * (1 - smoothstep(0.84, 0.92, v));
        if (frontDist < 0.32) {
          deltaZ -= collarBlend * (1 - frontDist / 0.32) * 0.015;
        }
      }

      const vx = (rx + deltaR) * cosA;
      const vy = y;
      const vz = (rz + deltaR) * sinA + deltaZ + zCenter;

      vertices.push(vx, vy, vz);
      uvs.push(u, v);
    }
  }

  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * (uSegs + 1) + iu;
      const b = (iv + 1) * (uSegs + 1) + iu;
      const c = (iv + 1) * (uSegs + 1) + (iu + 1);
      const d = iv * (uSegs + 1) + (iu + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a serene oval Buddha head with Tam Đạo neck creases anchored seamlessly onto the torso.
 */
function buildSereneHeadGeometry(): THREE.BufferGeometry {
  const uSegs = 64;
  const vSegs = 56;
  const vertices: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs; // 0 = -0.48 (neck base overlapping torso), 1 = +0.46 (cranial dome)
    const y = -0.48 + v * 0.94;

    let rx: number;
    let rz: number;
    let zCenter = 0;

    if (v < 0.24) {
      // Smooth Tam Đạo neck bridging cleanly from torsoNeckTopY into jawline
      const t = v / 0.24;
      rx = 0.168 - 0.012 * Math.sin(t * Math.PI * 0.6);
      rz = 0.168 - 0.010 * Math.sin(t * Math.PI * 0.6);
      const neckRing = Math.sin(t * Math.PI * 3);
      if (neckRing > 0) {
        rx += neckRing * 0.005;
        rz += neckRing * 0.005;
      }
    } else if (v < 0.46) {
      // Full rounded chin & soft cheeks
      const t = smoothstep(0.24, 0.46, v);
      rx = 0.162 + t * 0.072;
      rz = 0.162 + t * 0.084;
      zCenter = t * 0.025;
    } else if (v < 0.74) {
      // Main facial oval (cheeks, nose, serene eyelids, brows)
      const t = (v - 0.46) / 0.28;
      rx = 0.234 + Math.sin(t * Math.PI) * 0.012;
      rz = 0.246 + Math.sin(t * Math.PI) * 0.014;
      zCenter = 0.025 - t * 0.016;
    } else if (v < 0.91) {
      // High serene forehead
      const t = (v - 0.74) / 0.17;
      rx = 0.236 - t * 0.036;
      rz = 0.246 - t * 0.038;
      zCenter = 0.009 - t * 0.018;
    } else {
      // Cranial dome closure
      const t = (v - 0.91) / 0.09;
      const cap = Math.sqrt(Math.max(0, 1 - t * t));
      rx = 0.200 * cap;
      rz = 0.208 * cap;
      zCenter = -0.01;
    }

    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const angle = u * Math.PI * 2;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);

      const frontDist = Math.abs(angle - Math.PI / 2);
      let deltaZ = 0;
      let deltaY = 0;

      if (frontDist < Math.PI * 0.45) {
        // Gentle rounded chin
        if (v >= 0.23 && v <= 0.34 && frontDist < 0.34) {
          const cf = Math.sin(((v - 0.23) / 0.11) * Math.PI) * (1 - frontDist / 0.34);
          deltaZ += cf * 0.024;
        }

        // Compassionate curved lips
        if (v >= 0.33 && v <= 0.42 && frontDist < 0.28) {
          const lf = Math.sin(((v - 0.33) / 0.09) * Math.PI) * Math.cos((frontDist / 0.28) * (Math.PI * 0.5));
          deltaZ += lf * 0.018;
          if (frontDist > 0.15) {
            deltaY += 0.005 * ((frontDist - 0.15) / 0.13);
          }
        }

        // Noble straight nose bridge & tip
        if (v >= 0.44 && v <= 0.64 && frontDist < 0.10) {
          const nv = (v - 0.44) / 0.20;
          const ridge = (1 - frontDist / 0.10) * Math.sin(nv * Math.PI * 0.92);
          deltaZ += ridge * 0.042;
          if (nv < 0.35) {
            deltaZ += Math.sin((nv / 0.35) * Math.PI) * (1 - frontDist / 0.10) * 0.016;
          }
        }

        // Soft eye socket recess for half-closed meditation lids
        const eyeDist = Math.min(
          Math.abs(angle - (Math.PI / 2 + 0.24)),
          Math.abs(angle - (Math.PI / 2 - 0.24))
        );
        if (v >= 0.53 && v <= 0.64 && eyeDist < 0.18) {
          const ef = (1 - eyeDist / 0.18) * Math.sin(((v - 0.53) / 0.11) * Math.PI);
          deltaZ -= ef * 0.014;
        }
      }

      const vx = rx * cosA;
      const vy = y + deltaY;
      const vz = rz * sinA + deltaZ + zCenter;

      vertices.push(vx, vy, vz);
      uvs.push(u, v);
    }
  }

  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * (uSegs + 1) + iu;
      const b = (iv + 1) * (uSegs + 1) + iu;
      const c = (iv + 1) * (uSegs + 1) + (iu + 1);
      const d = iv * (uSegs + 1) + (iu + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildCurvedLimbGeometry(
  pts: THREE.Vector3[],
  radiusProfile: (t: number) => { rx: number; rz: number }
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(pts);
  const segments = 26;
  const radialSegs = 16;
  const vertices: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const frames = curve.computeFrenetFrames(segments, false);

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const pt = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const { rx, rz } = radiusProfile(t);

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);

      vertices.push(
        pt.x + rx * cos * N.x + rz * sin * B.x,
        pt.y + rx * cos * N.y + rz * sin * B.y,
        pt.z + rx * cos * N.z + rz * sin * B.z
      );
      uvs.push(u, t);
    }
  }

  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * (radialSegs + 1) + j;
      const b = (i + 1) * (radialSegs + 1) + j;
      const c = (i + 1) * (radialSegs + 1) + (j + 1);
      const d = i * (radialSegs + 1) + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildTaperedFingerGeometry(
  curve: THREE.CatmullRomCurve3,
  baseRadius: number,
  tipRadius: number
): THREE.BufferGeometry {
  const segments = 14;
  const radialSegs = 12;
  const vertices: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const frames = curve.computeFrenetFrames(segments, false);

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const pt = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];

    const swell = Math.exp(-Math.pow((t - 0.36) / 0.14, 2)) * 0.0028;
    let r = baseRadius + (tipRadius - baseRadius) * t + swell;
    if (t > 0.88) {
      r = tipRadius * Math.sqrt(Math.max(0, (1 - t) / 0.12));
    }

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      vertices.push(
        pt.x + r * Math.cos(theta) * N.x + r * 0.92 * Math.sin(theta) * B.x,
        pt.y + r * Math.cos(theta) * N.y + r * 0.92 * Math.sin(theta) * B.y,
        pt.z + r * Math.cos(theta) * N.z + r * 0.92 * Math.sin(theta) * B.z
      );
      uvs.push(u, t);
    }
  }

  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * (radialSegs + 1) + j;
      const b = (i + 1) * (radialSegs + 1) + j;
      const c = (i + 1) * (radialSegs + 1) + (j + 1);
      const d = i * (radialSegs + 1) + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildWaterfallApronGeometry(): THREE.BufferGeometry {
  const uSegs = 32;
  const vSegs = 24;
  const vertices: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs;
    const y = 1.92 - v * 0.42;
    const zBase = 0.44 + v * 0.24;
    const width = 0.28 + v * 0.56;

    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const x = (u - 0.5) * width;
      const ripple = Math.cos((u - 0.5) * Math.PI * 5) * (0.016 + v * 0.032);
      const centerFold = Math.exp(-Math.pow((u - 0.5) * 7, 2)) * 0.026 * (1 - v * 0.35);
      vertices.push(x, y, zBase + ripple + centerFold);
      uvs.push(u, v);
    }
  }

  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * (uSegs + 1) + iu;
      const b = (iv + 1) * (uSegs + 1) + iu;
      const c = (iv + 1) * (uSegs + 1) + (iu + 1);
      const d = iv * (uSegs + 1) + (iu + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createCurveTube(
  points: THREE.Vector3[],
  material: THREE.Material,
  radius: number,
  tubularSegments = 16,
  radialSegments = 8
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  return new THREE.Mesh(
    new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false),
    material
  );
}

/**
 * Builds the 3-tier seam-free Lotus Throne with broad rounded cupped petals.
 */
function buildLotusThrone(
  materials: ChanhDienBuddhaMaterials,
  spec: ChanhDienBuddhaSpec
): THREE.Group {
  const throneGroup = new THREE.Group();
  const { matLotusGold, matRobeGold } = materials;

  const baseProfile = [
    new THREE.Vector2(0, -2.40),
    new THREE.Vector2(1.94, -2.40),
    new THREE.Vector2(2.00, -2.26),
    new THREE.Vector2(1.95, -2.16),
    new THREE.Vector2(1.86, -2.06),
    new THREE.Vector2(1.80, -1.96),
    new THREE.Vector2(1.66, -1.86),
    new THREE.Vector2(1.42, -1.72),
    new THREE.Vector2(1.54, -1.52),
    new THREE.Vector2(1.76, -1.30),
    new THREE.Vector2(1.80, -1.04),
    new THREE.Vector2(1.66, -0.92),
    new THREE.Vector2(1.52, -0.88),
    new THREE.Vector2(0, -0.88),
  ];

  // phiStart = Math.PI rotates the lathe UV seam cleanly to the back (-Z)
  const plinthGeo = new THREE.LatheGeometry(baseProfile, 56, Math.PI, Math.PI * 2);
  const plinthMesh = new THREE.Mesh(plinthGeo, matRobeGold);
  plinthMesh.position.y = 2.40;
  plinthMesh.receiveShadow = true;
  throneGroup.add(plinthMesh);

  // Fluted vertical lotus plinth carvings & waist beads (shared geometries)
  const fluteGeo = new THREE.CylinderGeometry(0.036, 0.048, 0.22, 8);
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const flute = new THREE.Mesh(fluteGeo, matLotusGold);
    flute.position.set(Math.cos(a) * 1.94, 0.11, Math.sin(a) * 1.94);
    throneGroup.add(flute);
  }

  const beadGeo = new THREE.SphereGeometry(0.042, 8, 8);
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const bead = new THREE.Mesh(beadGeo, matLotusGold);
    bead.position.set(Math.cos(a) * 1.66, 0.68, Math.sin(a) * 1.66);
    throneGroup.add(bead);
  }

  // Broad rounded cupped lotus petals (ZERO spiky thorns)
  const petalGeo = buildCuppedLotusPetalGeometry(0.56, 0.50, 0.14);

  // Lower downward-draped petals
  for (let i = 0; i < spec.petalCountPerRing; i++) {
    const a = (i / spec.petalCountPerRing) * Math.PI * 2;
    const holder = new THREE.Group();
    holder.position.set(Math.cos(a) * 1.68, 0.44, Math.sin(a) * 1.68);
    holder.rotation.y = -a + Math.PI / 2;
    holder.rotation.x = Math.PI - 0.36;
    const petal = new THREE.Mesh(petalGeo, matLotusGold);
    petal.scale.set(0.92, 0.88, 0.85);
    holder.add(petal);
    throneGroup.add(holder);
  }

  // Main upper petals cupping outward gracefully around the throne waist
  for (let i = 0; i < spec.petalCountPerRing; i++) {
    const a = (i / spec.petalCountPerRing) * Math.PI * 2;
    const holder = new THREE.Group();
    holder.position.set(Math.cos(a) * 1.64, 1.24, Math.sin(a) * 1.64);
    holder.rotation.y = -a + Math.PI / 2;
    holder.rotation.x = 0.56;
    const petal = new THREE.Mesh(petalGeo, matLotusGold);
    petal.scale.set(1.06, 0.96, 0.92);
    holder.add(petal);
    throneGroup.add(holder);
  }

  // Inner staggered lotus petals framing the seat pad
  for (let i = 0; i < spec.petalCountPerRing; i++) {
    const a = ((i + 0.5) / spec.petalCountPerRing) * Math.PI * 2;
    const holder = new THREE.Group();
    holder.position.set(Math.cos(a) * 1.50, 1.38, Math.sin(a) * 1.50);
    holder.rotation.y = -a + Math.PI / 2;
    holder.rotation.x = 0.36;
    const petal = new THREE.Mesh(petalGeo, matLotusGold);
    petal.scale.set(0.92, 0.80, 0.82);
    holder.add(petal);
    throneGroup.add(holder);
  }

  // Top lotus platform & beveled rim (seam rotated to back)
  const podProfile = [
    new THREE.Vector2(0, 1.44),
    new THREE.Vector2(1.40, 1.44),
    new THREE.Vector2(1.44, 1.62),
    new THREE.Vector2(1.36, 1.66),
    new THREE.Vector2(0, 1.66),
  ];
  const podTop = new THREE.Mesh(
    new THREE.LatheGeometry(podProfile, 48, Math.PI, Math.PI * 2),
    matRobeGold
  );
  podTop.receiveShadow = true;
  throneGroup.add(podTop);

  const podRim = new THREE.Mesh(
    new THREE.TorusGeometry(1.39, 0.034, 10, 48),
    matLotusGold
  );
  podRim.rotation.x = Math.PI / 2;
  podRim.position.y = 1.64;
  throneGroup.add(podRim);

  return throneGroup;
}

/**
 * Builds the seated Padmasana meditation base, crossed thighs, and waterfall Sanghati drape.
 */
function buildPadmasanaBase(materials: ChanhDienBuddhaMaterials): THREE.Group {
  const baseGroup = new THREE.Group();
  const { matRobeGold, matSkinGold } = materials;

  const lapProfile = [
    new THREE.Vector2(0, 1.64),
    new THREE.Vector2(1.14, 1.64),
    new THREE.Vector2(1.06, 1.84),
    new THREE.Vector2(0.86, 1.98),
    new THREE.Vector2(0, 1.98),
  ];
  const lapGeo = new THREE.LatheGeometry(lapProfile, 40, Math.PI, Math.PI * 2);
  lapGeo.scale(1.14, 1, 0.84);
  const lapCore = new THREE.Mesh(lapGeo, matRobeGold);
  lapCore.castShadow = true;
  baseGroup.add(lapCore);

  // Sculpted thigh-to-knee tubes for both sides
  for (const side of [-1, 1] as const) {
    const legTube = buildCurvedLimbGeometry(
      [
        new THREE.Vector3(side * 0.40, 1.92, 0.02),
        new THREE.Vector3(side * 0.84, 1.82, 0.22),
        new THREE.Vector3(side * 0.36, 1.80, 0.32),
        new THREE.Vector3(-side * 0.06, 1.79, 0.25),
      ],
      (t) => ({ rx: 0.20 - t * 0.05, rz: 0.18 - t * 0.04 })
    );
    const legMesh = new THREE.Mesh(legTube, matRobeGold);
    legMesh.castShadow = true;
    baseGroup.add(legMesh);

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 14), matRobeGold);
    kneeCap.position.set(side * 0.84, 1.82, 0.20);
    kneeCap.scale.set(1.22, 0.82, 1.05);
    baseGroup.add(kneeCap);
  }

  // Sculpted upturned foot on left thigh (Vajrasana)
  const footGeo = new THREE.SphereGeometry(0.14, 14, 12);
  footGeo.scale(0.85, 0.42, 1.65);
  const footMesh = new THREE.Mesh(footGeo, matSkinGold);
  footMesh.position.set(-0.42, 1.98, 0.28);
  footMesh.rotation.set(-0.18, 0.36, 0.08);
  baseGroup.add(footMesh);

  // Soft thigh drapery folds
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const x = (t - 0.5) * 1.44;
    const fold = createCurveTube(
      [
        new THREE.Vector3(x, 1.92 - t * 0.03, 0.18),
        new THREE.Vector3(x * 0.86, 1.84 - t * 0.04, 0.30),
        new THREE.Vector3(x * 0.72, 1.74 - t * 0.03, 0.40),
      ],
      matRobeGold,
      0.019,
      10,
      6
    );
    baseGroup.add(fold);
  }

  baseGroup.add(new THREE.Mesh(buildWaterfallApronGeometry(), matRobeGold));
  return baseGroup;
}

/**
 * Builds the continuous torso, draped Sanghati robe folds, and chest emblem (卍).
 */
function buildTorsoAndSanghati(
  materials: ChanhDienBuddhaMaterials,
  anchors: ChanhDienBuddhaAnchors
): THREE.Group {
  const group = new THREE.Group();
  const { matSkinGold, matRobeGold, matLotusGold } = materials;

  const torsoMesh = new THREE.Mesh(buildContinuousTorsoGeometry(anchors), matSkinGold);
  torsoMesh.castShadow = true;
  group.add(torsoMesh);

  // Draped Sanghati shawl sweeping naturally across left shoulder down to right hip
  const shawlMain = createCurveTube(
    [
      new THREE.Vector3(-0.48, 2.94, -0.14),
      new THREE.Vector3(-0.34, 3.04, 0.16),
      new THREE.Vector3(-0.08, 2.86, 0.35),
      new THREE.Vector3(0.24, 2.50, 0.40),
      new THREE.Vector3(0.50, 2.16, 0.24),
      new THREE.Vector3(0.46, 2.02, -0.12),
    ],
    matRobeGold,
    0.068,
    24,
    10
  );
  shawlMain.castShadow = true;
  group.add(shawlMain);

  // Stepped cloth folds along the diagonal Sanghati drape (smooth & organic)
  for (let f = 0; f < 4; f++) {
    const dy = (f + 1) * 0.14;
    const pleat = createCurveTube(
      [
        new THREE.Vector3(-0.44, 2.88 - dy * 0.65, 0.10 + f * 0.02),
        new THREE.Vector3(-0.14, 2.74 - dy * 0.72, 0.36),
        new THREE.Vector3(0.22, 2.40 - dy * 0.62, 0.38),
        new THREE.Vector3(0.46, 2.08 - dy * 0.35, 0.16),
      ],
      matRobeGold,
      0.032 - f * 0.003,
      20,
      8
    );
    group.add(pleat);
  }

  // Refined chest emblem (卍) sitting cleanly flush on chest
  const swastikaGroup = new THREE.Group();
  swastikaGroup.position.set(0.06, 2.74, 0.415);

  const barH = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.022, 0.018), matLotusGold);
  const barV = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.115, 0.018), matLotusGold);
  swastikaGroup.add(barH, barV);

  const armH = new THREE.BoxGeometry(0.045, 0.022, 0.018);
  const armV = new THREE.BoxGeometry(0.022, 0.045, 0.018);
  const a1 = new THREE.Mesh(armH, matLotusGold);
  a1.position.set(-0.022, 0.046, 0);
  const a2 = new THREE.Mesh(armH, matLotusGold);
  a2.position.set(0.022, -0.046, 0);
  const a3 = new THREE.Mesh(armV, matLotusGold);
  a3.position.set(0.046, 0.022, 0);
  const a4 = new THREE.Mesh(armV, matLotusGold);
  a4.position.set(-0.046, -0.022, 0);
  swastikaGroup.add(a1, a2, a3, a4);

  group.add(swastikaGroup);
  return group;
}

/**
 * Builds sculpted arms, draped monk sleeves, and Vitarka/Dhyana mudra hands.
 */
function buildArmsAndMudras(materials: ChanhDienBuddhaMaterials): THREE.Group {
  const armsGroup = new THREE.Group();
  const { matSkinGold, matRobeGold } = materials;

  // RIGHT ARM (Vitarka Mudra - Teaching Gesture): emerges smoothly from inside right torso shoulder
  const rightArmPts = [
    new THREE.Vector3(0.54, 2.93, 0.02),
    new THREE.Vector3(0.68, 2.68, 0.08),
    new THREE.Vector3(0.64, 2.42, 0.16),
    new THREE.Vector3(0.49, 2.50, 0.34),
    new THREE.Vector3(0.36, 2.59, 0.47),
  ];
  const rightArm = new THREE.Mesh(
    buildCurvedLimbGeometry(rightArmPts, (t) => {
      if (t < 0.25) return { rx: 0.165, rz: 0.155 };
      if (t < 0.55) return { rx: 0.140, rz: 0.135 };
      if (t < 0.80) return { rx: 0.118, rz: 0.110 };
      return { rx: 0.090, rz: 0.080 };
    }),
    matSkinGold
  );
  rightArm.castShadow = true;
  armsGroup.add(rightArm);

  // Soft folded cloth wrap around right elbow (replaces crude open cone funnel)
  const rClothDrape = createCurveTube(
    [
      new THREE.Vector3(0.56, 2.62, 0.10),
      new THREE.Vector3(0.64, 2.38, 0.17),
      new THREE.Vector3(0.54, 2.43, 0.29),
    ],
    matRobeGold,
    0.055,
    12,
    8
  );
  armsGroup.add(rClothDrape);

  // Right Hand (Vitarka Mudra)
  const rightHandGroup = new THREE.Group();
  rightHandGroup.position.set(0.36, 2.64, 0.50);
  rightHandGroup.rotation.set(0.06, -0.20, 0.12);

  const rightPalmGeo = new THREE.SphereGeometry(0.088, 16, 14);
  rightPalmGeo.scale(0.86, 1.08, 0.42);
  rightHandGroup.add(new THREE.Mesh(rightPalmGeo, matSkinGold));

  const indexCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.032, 0.075, 0.008),
    new THREE.Vector3(-0.024, 0.120, 0.030),
    new THREE.Vector3(-0.006, 0.098, 0.058),
    new THREE.Vector3(0.014, 0.068, 0.060),
  ]);
  const thumbCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.048, 0.010, 0.015),
    new THREE.Vector3(0.062, 0.040, 0.035),
    new THREE.Vector3(0.040, 0.060, 0.055),
    new THREE.Vector3(0.014, 0.068, 0.060),
  ]);
  const middleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.010, 0.078, 0.004),
    new THREE.Vector3(-0.010, 0.145, 0.012),
    new THREE.Vector3(-0.012, 0.205, 0.004),
    new THREE.Vector3(-0.014, 0.255, -0.012),
  ]);
  const ringCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.018, 0.074, 0.004),
    new THREE.Vector3(0.020, 0.135, 0.010),
    new THREE.Vector3(0.022, 0.182, 0.002),
    new THREE.Vector3(0.024, 0.228, -0.010),
  ]);
  const pinkyCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.044, 0.066, 0.00),
    new THREE.Vector3(0.052, 0.115, 0.006),
    new THREE.Vector3(0.058, 0.152, -0.002),
    new THREE.Vector3(0.064, 0.188, -0.012),
  ]);

  rightHandGroup.add(
    new THREE.Mesh(buildTaperedFingerGeometry(indexCurve, 0.016, 0.009), matSkinGold),
    new THREE.Mesh(buildTaperedFingerGeometry(thumbCurve, 0.018, 0.010), matSkinGold),
    new THREE.Mesh(buildTaperedFingerGeometry(middleCurve, 0.017, 0.009), matSkinGold),
    new THREE.Mesh(buildTaperedFingerGeometry(ringCurve, 0.015, 0.008), matSkinGold),
    new THREE.Mesh(buildTaperedFingerGeometry(pinkyCurve, 0.014, 0.007), matSkinGold)
  );
  armsGroup.add(rightHandGroup);

  // LEFT ARM & DRAPED SLEEVE (Dhyana Mudra in lap)
  const leftSleevePts = [
    new THREE.Vector3(-0.54, 2.93, 0.02),
    new THREE.Vector3(-0.68, 2.68, 0.08),
    new THREE.Vector3(-0.66, 2.38, 0.18),
  ];
  const leftSleeve = new THREE.Mesh(
    buildCurvedLimbGeometry(leftSleevePts, (t) => ({
      rx: 0.195 + t * 0.035,
      rz: 0.185 + t * 0.035,
    })),
    matRobeGold
  );
  leftSleeve.castShadow = true;
  armsGroup.add(leftSleeve);

  // Soft closed sleeve drape fold (replaces raw open cylinder)
  const sleeveFold = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 16, 14),
    matRobeGold
  );
  sleeveFold.position.set(-0.65, 2.33, 0.19);
  sleeveFold.scale.set(1.05, 1.15, 0.92);
  armsGroup.add(sleeveFold);

  const leftForearmPts = [
    new THREE.Vector3(-0.62, 2.38, 0.21),
    new THREE.Vector3(-0.44, 2.18, 0.36),
    new THREE.Vector3(-0.22, 2.08, 0.45),
    new THREE.Vector3(-0.05, 2.04, 0.49),
  ];
  const leftForearm = new THREE.Mesh(
    buildCurvedLimbGeometry(leftForearmPts, (t) => ({
      rx: 0.135 - t * 0.042,
      rz: 0.125 - t * 0.042,
    })),
    matSkinGold
  );
  leftForearm.castShadow = true;
  armsGroup.add(leftForearm);

  // Left Hand (Dhyana Mudra palm upturned on lap)
  const leftHandGroup = new THREE.Group();
  leftHandGroup.position.set(0.0, 2.04, 0.50);
  leftHandGroup.rotation.set(-0.12, 0.10, 0.02);

  const leftPalmGeo = new THREE.SphereGeometry(0.095, 16, 12);
  leftPalmGeo.scale(1.05, 0.34, 0.92);
  leftHandGroup.add(new THREE.Mesh(leftPalmGeo, matSkinGold));

  const leftFingers = [
    { z: 0.042, len: 0.15, r: 0.016, tip: 0.008 },
    { z: 0.014, len: 0.17, r: 0.017, tip: 0.009 },
    { z: -0.016, len: 0.15, r: 0.016, tip: 0.008 },
    { z: -0.044, len: 0.12, r: 0.014, tip: 0.007 },
  ];
  for (const f of leftFingers) {
    const fCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.065, 0.006, f.z),
      new THREE.Vector3(0.065 + f.len * 0.45, 0.010, f.z),
      new THREE.Vector3(0.065 + f.len, 0.004, f.z * 1.02),
    ]);
    leftHandGroup.add(new THREE.Mesh(buildTaperedFingerGeometry(fCurve, f.r, f.tip), matSkinGold));
  }
  armsGroup.add(leftHandGroup);

  return armsGroup;
}

/**
 * Builds the serene Buddha head, crisp facial lines, long wisdom ears, hair cap & Ushnisha.
 */
function buildHeadAndHair(
  materials: ChanhDienBuddhaMaterials,
  anchors: ChanhDienBuddhaAnchors,
  spec: ChanhDienBuddhaSpec
): THREE.Group {
  const headGroup = new THREE.Group();
  headGroup.position.set(0, anchors.headCenterY, 0.01);

  const { matSkinGold, matHairBronze, matFacialRelief, matLotusGold, matUrnaPearl } = materials;

  const headMesh = new THREE.Mesh(buildSereneHeadGeometry(), matSkinGold);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Crisp facial relief features (arched brows, serene half-closed eyelids, calm lips)
  for (const side of [-1, 1] as const) {
    const brow = createCurveTube(
      [
        new THREE.Vector3(side * 0.028, 0.142, 0.236),
        new THREE.Vector3(side * 0.072, 0.168, 0.228),
        new THREE.Vector3(side * 0.122, 0.148, 0.194),
      ],
      matFacialRelief,
      0.0085,
      12,
      6
    );
    headGroup.add(brow);

    // Serene half-closed downward-gazing eyelid line
    const lid = createCurveTube(
      [
        new THREE.Vector3(side * 0.036, 0.088, 0.232),
        new THREE.Vector3(side * 0.072, 0.078, 0.234),
        new THREE.Vector3(side * 0.110, 0.086, 0.208),
      ],
      matFacialRelief,
      0.0075,
      12,
      6
    );
    headGroup.add(lid);

    // Elongated wisdom ears & smooth earlobes anchored cleanly at head sides
    const earOuter = createCurveTube(
      [
        new THREE.Vector3(side * 0.215, 0.11, 0.0),
        new THREE.Vector3(side * 0.242, 0.08, -0.015),
        new THREE.Vector3(side * 0.242, -0.05, -0.015),
        new THREE.Vector3(side * 0.222, -0.17, 0.005),
        new THREE.Vector3(side * 0.205, -0.23, 0.015),
      ],
      matSkinGold,
      0.025,
      18,
      8
    );
    headGroup.add(earOuter);

    const lobeTip = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), matSkinGold);
    lobeTip.position.set(side * 0.206, -0.23, 0.015);
    lobeTip.scale.set(0.85, 1.3, 0.9);
    headGroup.add(lobeTip);
  }

  // Calm compassionate smile crease
  const smileLine = createCurveTube(
    [
      new THREE.Vector3(-0.056, -0.116, 0.224),
      new THREE.Vector3(-0.022, -0.124, 0.240),
      new THREE.Vector3(0, -0.122, 0.244),
      new THREE.Vector3(0.022, -0.124, 0.240),
      new THREE.Vector3(0.056, -0.116, 0.224),
    ],
    matFacialRelief,
    0.006,
    14,
    6
  );
  headGroup.add(smileLine);

  // Urna Pearl (Bạch Hào) between eyebrows
  const urna = new THREE.Mesh(new THREE.SphereGeometry(0.020, 12, 10), matUrnaPearl);
  urna.position.set(0, 0.148, 0.248);
  headGroup.add(urna);

  // Unified dark bronze hair skullcap framing a serene high hairline arch
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.242, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.56),
    matHairBronze
  );
  hairCap.position.set(0, 0.18, -0.018);
  hairCap.rotation.x = -0.24;
  hairCap.scale.set(0.98, 1.02, 1.02);
  headGroup.add(hairCap);

  // Ushnisha wisdom crown seated cleanly into the hair cap
  const ushnisha = new THREE.Mesh(new THREE.SphereGeometry(0.138, 22, 16), matHairBronze);
  ushnisha.position.set(0, 0.43, -0.025);
  ushnisha.scale.set(1.04, 0.88, 1.04);
  headGroup.add(ushnisha);

  // Compact nested spiral hair whorls flush along the skullcap & Ushnisha
  const curlGeo = new THREE.SphereGeometry(0.026, 7, 6);
  const rows = spec.hairRowCount;
  for (let r = 0; r < rows; r++) {
    const frac = r / Math.max(1, rows - 1);
    const y = 0.21 + frac * 0.28;
    const radius = 0.232 * (1 - frac * 0.52);
    const count = Math.max(8, Math.round(20 - frac * 10));
    const startA = frac < 0.35 ? -0.18 : 0;
    const endA = frac < 0.35 ? Math.PI + 0.18 : Math.PI * 2;

    for (let c = 0; c < count; c++) {
      const a = startA + (c / count) * (endA - startA);
      const curl = new THREE.Mesh(curlGeo, matHairBronze);
      curl.position.set(Math.cos(a) * radius * 0.96, y, Math.sin(a) * radius - 0.022);
      headGroup.add(curl);
    }
  }

  // Golden Lotus Jewel Finial crowning the Ushnisha
  const jewelBase = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), matLotusGold);
  jewelBase.position.set(0, 0.555, -0.025);
  headGroup.add(jewelBase);

  const jewelFlame = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.095, 12), matLotusGold);
  jewelFlame.position.set(0, 0.615, -0.025);
  headGroup.add(jewelFlame);

  return headGroup;
}

/**
 * Builds the crisp double mandala Aureola (Song Viên Quang) behind head and body.
 */
function buildDoubleAureola(
  materials: ChanhDienBuddhaMaterials,
  anchors: ChanhDienBuddhaAnchors,
  spec: ChanhDienBuddhaSpec
): THREE.Group {
  const haloRoot = new THREE.Group();
  const { matLotusGold, matHaloBackplate } = materials;

  const buildHaloRingLayer = (
    centerY: number,
    centerZ: number,
    outerR: number,
    ringRadii: number[],
    withCloudScrolls: boolean
  ): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(0, centerY, centerZ);

    const disc = new THREE.Mesh(new THREE.CircleGeometry(outerR * 0.985, 56), matHaloBackplate);
    disc.position.z = -0.015;
    g.add(disc);

    for (let idx = 0; idx < ringRadii.length; idx++) {
      const r = ringRadii[idx];
      const tube = idx === 0 ? 0.036 : 0.018;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 10, 56), matLotusGold);
      ring.position.z = 0.012;
      g.add(ring);
    }

    // Shared radial dharma light ray geometry
    const rayGeo = new THREE.BoxGeometry(0.013, outerR * 0.44, 0.010);
    const rayR = outerR * 0.58;
    for (let s = 0; s < spec.haloRayCount; s++) {
      const a = (s / spec.haloRayCount) * Math.PI * 2;
      const ray = new THREE.Mesh(rayGeo, matLotusGold);
      ray.position.set(Math.cos(a) * rayR, Math.sin(a) * rayR, 0.008);
      ray.rotation.z = a - Math.PI / 2;
      g.add(ray);
    }

    if (withCloudScrolls) {
      const scrollGeo = new THREE.TorusGeometry(0.095, 0.018, 8, 14, Math.PI * 1.25);
      for (let sc = 0; sc < 20; sc++) {
        const a = (sc / 20) * Math.PI * 2;
        const scroll = new THREE.Mesh(scrollGeo, matLotusGold);
        scroll.position.set(Math.cos(a) * (outerR * 0.90), Math.sin(a) * (outerR * 0.90), 0.012);
        scroll.rotation.z = a;
        g.add(scroll);
      }
    }

    return g;
  };

  haloRoot.add(
    buildHaloRingLayer(anchors.upperHaloCenterY, -0.42, 1.18, [1.18, 0.98, 0.78, 0.48], false),
    buildHaloRingLayer(anchors.lowerHaloCenterY, -0.48, 1.78, [1.78, 1.52, 1.22, 0.92], true)
  );

  return haloRoot;
}

/**
 * Creates the sculpted Shakyamuni Buddha statue (Phật Tổ Như Lai) for Chánh Điện.
 */
export function createChanhDienBuddhaStatue(
  specInput: Partial<ChanhDienBuddhaSpecInput> = {},
  customMaterials?: Partial<ChanhDienBuddhaMaterials>
): THREE.Group {
  const spec = validateChanhDienBuddhaSpec(specInput);
  const anchors = computeChanhDienBuddhaAnchors(spec);
  const materials: ChanhDienBuddhaMaterials = {
    ...createDefaultChanhDienBuddhaMaterials(),
    ...customMaterials,
  };

  const buddhaGroup = new THREE.Group();
  buddhaGroup.scale.set(spec.scale, spec.scale, spec.scale);

  buddhaGroup.add(
    buildLotusThrone(materials, spec),
    buildPadmasanaBase(materials),
    buildTorsoAndSanghati(materials, anchors),
    buildArmsAndMudras(materials),
    buildHeadAndHair(materials, anchors, spec),
    buildDoubleAureola(materials, anchors, spec)
  );

  return buddhaGroup;
}
