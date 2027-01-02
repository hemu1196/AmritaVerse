import * as THREE from 'three';

export interface SurroundingsConfig {
  innerDipRadius?: number;
  maxRadius?: number;
  radialSegments?: number;
  angularSegments?: number;
}

/** Deterministic smooth value noise for natural Western Ghats & valley variation. */
function hash2(ix: number, iz: number): number {
  const s = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function noise2(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm(x: number, z: number, octaves = 4): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += amp * noise2(x * freq, z * freq);
    freq *= 2.02;
    amp *= 0.5;
  }
  return val;
}

/**
 * Pure elevation function in `campus.glb` local metric space (1 unit = 1 m).
 * - Inside r < 680 m: softly tucked -2.5 m underneath campus.glb so zero z-fighting.
 * - Transition r = 680..1150 m: gentle rolling valley floor.
 * - Outer r = 1350..7200 m: layered Western Ghats mountain ridges (prominent W / NW / SW).
 */
export function surroundingsElevation(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const baseCampusY = -12.8;
  // Stay strictly below campus.glb's outer skirt and railway trench out to r = 1050 m
  if (r < 1050) return baseCampusY - 6.0;

  // Smooth rise from tucked campus base out to surrounding valley
  const tOut = Math.min(1, (r - 1050) / 520);
  const smoothOut = tOut * tOut * (3 - 2 * tOut);
  const valleyUndulation = (fbm(x * 0.0012, z * 0.0012, 3) - 0.45) * 18 * smoothOut;

  // Multi-layer Western Ghats foothills (Ettimadai lies on the eastern flank of the Ghats:
  // hills rise strongly to the West (-X), North-West (-X, -Z) and South-West (-X, +Z)).
  const angle = Math.atan2(z, x); // ±PI = West, -PI/2 = North, +PI/2 = South
  const westWeight = 0.5 + 0.5 * Math.cos(angle - Math.PI * 0.88);
  const northWeight = Math.max(0, -Math.sin(angle)) * 0.55;
  const ghatsMask = Math.min(1, westWeight * 0.92 + northWeight + 0.22);

  const mT = Math.max(0, Math.min(1, (r - 1550) / 2300));
  const ridgeSmooth = mT * mT * (3 - 2 * mT);
  const ridgeNoise = fbm(x * 0.00055 + 3.1, z * 0.00055 - 1.7, 4);
  const ridgePeak = (120 + Math.pow(ridgeNoise, 1.25) * 380) * ghatsMask * ridgeSmooth;

  // Secondary gentle far horizon rim so 360° orbit NEVER exposes empty void under terrain
  const farT = Math.max(0, Math.min(1, (r - 2900) / 3600));
  const farRim = farT * farT * (75 + 95 * fbm(x * 0.00038 - 5.2, z * 0.00038 + 2.4, 3));

  // Keep the extended East-West southern approach road corridor gently graded
  const roadDist = Math.abs(z - 568);
  const roadFlatten = roadDist < 95 ? Math.max(0.18, roadDist / 95) : 1;

  return baseCampusY - 6.0 * (1 - smoothOut) + (valleyUndulation + ridgePeak + farRim) * roadFlatten;
}

/**
 * Pure Coimbatore countryside vertex color blending:
 * Campus green edge -> dry grass / red soil / agricultural fields -> muted green-blue Ghats.
 */
function countrysideColor(x: number, z: number, y: number, out: THREE.Color): void {
  const r = Math.hypot(x, z);
  const n = fbm(x * 0.0018, z * 0.0018, 3);
  const field = noise2(Math.floor(x / 180) * 1.7, Math.floor(z / 180) * 1.3);

  // Near campus edge: lush Coimbatore green matching campus.glb lawn skirt
  const grass = new THREE.Color(0x3a6f33);
  const dryGrass = new THREE.Color(0x6c7a42);
  const redSoil = new THREE.Color(0x7c5b40);
  const fieldCrop = new THREE.Color(0x557e39);
  const ghatsMid = new THREE.Color(0x385848);
  const ghatsFar = new THREE.Color(0x557078);

  out.copy(grass);
  if (r > 520) {
    const tVal = Math.min(1, (r - 520) / 650);
    if (field > 0.62) out.lerp(fieldCrop, tVal * 0.65);
    else if (field < 0.25) out.lerp(dryGrass, tVal * 0.68);
    else out.lerp(redSoil, Math.max(0, n - 0.52) * tVal * 0.55);
  }
  const relH = y + 12.8;
  if (relH > 28) {
    out.lerp(ghatsMid, Math.min(1, (relH - 28) / 140));
  }
  if (relH > 135) {
    out.lerp(ghatsFar, Math.min(0.82, (relH - 135) / 260));
  }
}

const ROAD_Z_BASE = 568;
const ROAD_WAVE_AMP = 14;
const ROAD_WAVE_FREQ = 0.0014;

/** Centerline Z (local campus.glb metres) of the extended southern approach road. */
export function approachRoadZ(x: number): number {
  return ROAD_Z_BASE + Math.sin(x * ROAD_WAVE_FREQ) * ROAD_WAVE_AMP;
}

/** Derivative dZ/dX of the extended southern approach road centerline. */
export function approachRoadSlope(x: number): number {
  return Math.cos(x * ROAD_WAVE_FREQ) * ROAD_WAVE_AMP * ROAD_WAVE_FREQ;
}

export interface PolygonOffsetBias {
  factor: number;
  units: number;
  renderOrder: number;
}

/**
 * Non-destructive depth-bias rules to eliminate coplanar z-fighting streaking
 * on the athletics ground, courts, and roads inside `campus.glb` without
 * modifying the authorized GLB binary.
 */
export function surfacePolygonOffsetBias(meshName: string): PolygonOffsetBias | null {
  if (/^GROUND_(MainSports|TennisCourts|YagnavalkyaCourts)/i.test(meshName)) {
    return { factor: -2, units: -2, renderOrder: 2 };
  }
  if (/^(ROADS_Network|ROAD_ab4_site|GROUND_(PoolPaving|LibraryForecourt|Ab3Forecourt|SouthEntrance|MainGateSite))/i.test(meshName)) {
    return { factor: -1, units: -1, renderOrder: 1 };
  }
  if (/^TERRAIN_Campus/i.test(meshName)) {
    return { factor: 1.5, units: 2, renderOrder: 0 };
  }
  return null;
}

export interface SurroundingsHandle {
  group: THREE.Group;
  roadMaterials: THREE.MeshStandardMaterial[];
  dispose: () => void;
}

/**
 * Builds seamless circular horizon terrain (Zone B + Zone C), extended East-West
 * southern approach road continuation, and GPU-instanced countryside coconut groves.
 */
export function buildWorldSurroundings(cfg: SurroundingsConfig = {}): SurroundingsHandle {
  const maxRadius = cfg.maxRadius ?? 7200;
  const angSegs = cfg.angularSegments ?? 108;
  const radSegs = cfg.radialSegments ?? 38;

  const group = new THREE.Group();
  group.name = 'seamless-world-surroundings';
  const roadMaterials: THREE.MeshStandardMaterial[] = [];

  // ---- 1. Seamless Polar Radial Heightfield (NO square boundaries!) ----
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const tmpColor = new THREE.Color();

  // Nonlinear radial spacing: finer near campus, wider toward distant Ghats horizon
  const radii: number[] = [];
  for (let ir = 0; ir <= radSegs; ir++) {
    const t = ir / radSegs;
    radii.push(Math.pow(t, 1.65) * maxRadius);
  }

  for (let ir = 0; ir <= radSegs; ir++) {
    const rad = radii[ir];
    for (let ia = 0; ia <= angSegs; ia++) {
      const theta = (ia / angSegs) * Math.PI * 2;
      const x = Math.cos(theta) * rad;
      const z = Math.sin(theta) * rad;
      const y = surroundingsElevation(x, z);
      positions.push(x, y, z);
      countrysideColor(x, z, y, tmpColor);
      colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
    }
  }

  const stride = angSegs + 1;
  for (let ir = 0; ir < radSegs; ir++) {
    for (let ia = 0; ia < angSegs; ia++) {
      const a = ir * stride + ia;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.96,
    metalness: 0.0,
    side: THREE.FrontSide,
  });
  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.name = 'zone-bc-radial-terrain';
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // ---- 2. Extended External Approach Road (East-West south edge continuation) ----
  const roadMat = new THREE.MeshStandardMaterial({
    color: 0x3b4048,
    roughness: 0.86,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  roadMaterials.push(roadMat);
  const shoulderMat = new THREE.MeshStandardMaterial({
    color: 0x7c6850,
    roughness: 0.98,
    polygonOffset: true,
    polygonOffsetFactor: -0.5,
  });
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xe5e7eb, transparent: true, opacity: 0.72 });

  const buildRoadExtension = (xStart: number, xEnd: number, segs: number) => {
    const rPos: number[] = [];
    const rIdx: number[] = [];
    const sPos: number[] = [];
    const sIdx: number[] = [];
    const halfW = 5.2;
    const halfS = 7.4;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const x = xStart + (xEnd - xStart) * t;
      const z = approachRoadZ(x);
      const y = Math.max(-12.6, surroundingsElevation(x, z)) + 0.28;
      rPos.push(x, y, z - halfW, x, y, z + halfW);
      sPos.push(x, y - 0.05, z - halfS, x, y - 0.05, z + halfS);
      if (i < segs) {
        const k = i * 2;
        rIdx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
        sIdx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
      }
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
    rGeo.setIndex(rIdx);
    rGeo.computeVertexNormals();
    const rMesh = new THREE.Mesh(rGeo, roadMat);
    rMesh.receiveShadow = true;
    group.add(rMesh);

    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
    sGeo.setIndex(sIdx);
    sGeo.computeVertexNormals();
    const sMesh = new THREE.Mesh(sGeo, shoulderMat);
    sMesh.receiveShadow = true;
    group.add(sMesh);
  };
  buildRoadExtension(-2900, -480, 28);
  buildRoadExtension(480, 2900, 28);

  // Instanced dashed road markings on extended wings (1 draw call, tangent-aligned!)
  const dashGeo = new THREE.PlaneGeometry(5.5, 0.22);
  dashGeo.rotateX(-Math.PI / 2);
  const dashCoords: [number, number, number][] = [];
  for (let x = -2800; x <= -500; x += 18) {
    const z = approachRoadZ(x);
    dashCoords.push([x, Math.max(-12.6, surroundingsElevation(x, z)) + 0.34, z]);
  }
  for (let x = 500; x <= 2800; x += 18) {
    const z = approachRoadZ(x);
    dashCoords.push([x, Math.max(-12.6, surroundingsElevation(x, z)) + 0.34, z]);
  }
  const dashInst = new THREE.InstancedMesh(dashGeo, dashMat, dashCoords.length);
  const dummy = new THREE.Object3D();
  dashCoords.forEach(([x, y, z], i) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, -Math.atan2(approachRoadSlope(x), 1), 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    dashInst.setMatrixAt(i, dummy.matrix);
  });
  dashInst.instanceMatrix.needsUpdate = true;
  group.add(dashInst);

  // ---- 3. GPU-Instanced Countryside Coconut & Tropical Groves (Zone B) ----
  const treePositions: [number, number, number, number][] = [];
  let seed = 4207;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < 650; i++) {
    const rad = 740 + rand() * 1450;
    const ang = rand() * Math.PI * 2;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    // Keep southern extended road & rail corridors completely clear!
    const roadCenterZ = approachRoadZ(x);
    if (Math.abs(z - roadCenterZ) < 28) continue;
    if (Math.abs(z - 535) < 22) continue;
    const y = surroundingsElevation(x, z);
    if (y > 95) continue;
    treePositions.push([x, y, z, 0.85 + rand() * 0.65]);
  }

  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.34, 6.4, 5);
  trunkGeo.translate(0, 3.2, 0);
  const crownGeo = new THREE.DodecahedronGeometry(3.2, 0);
  crownGeo.scale(1.2, 0.72, 1.15);
  crownGeo.translate(0, 6.6, 0);
  const trunkInst = new THREE.InstancedMesh(
    trunkGeo,
    new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.96 }),
    treePositions.length,
  );
  const crownInst = new THREE.InstancedMesh(
    crownGeo,
    new THREE.MeshStandardMaterial({ roughness: 0.94 }),
    treePositions.length,
  );
  const greens = [0x356431, 0x3f7135, 0x2e562c, 0x4b7b3b, 0x3c6934];
  const col = new THREE.Color();
  treePositions.forEach(([x, y, z, s], i) => {
    dummy.position.set(x, y - 0.15, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);
    crownInst.setMatrixAt(i, dummy.matrix);
    col.setHex(greens[i % greens.length]);
    crownInst.setColorAt(i, col);
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  crownInst.instanceMatrix.needsUpdate = true;
  crownInst.instanceColor!.needsUpdate = true;
  group.add(trunkInst, crownInst);

  const dispose = () => {
    group.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
      }
    });
  };

  return { group, roadMaterials, dispose };
}
