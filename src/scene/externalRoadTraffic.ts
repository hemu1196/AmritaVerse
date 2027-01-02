import * as THREE from 'three';

/**
 * Verified OSM T-junction where `Amrita University main road` (way/128964701)
 * meets `Ettimadai Railway Station Road` (way/85242110) outside the South Entrance.
 * Coordinates are in `campus.glb` local metric space (1 unit = 1 m, +X East, -Z North).
 */
export const MAIN_JUNCTION_XZ: readonly [number, number] = [-51.2, 567.6];

/**
 * Continuous two-lane external public approach road centerline:
 * - Middle segment (-484.1 .. +144.3) uses verified OpenStreetMap `way/85242110` geometry.
 * - Outer West (-2050 .. -484.1) and East (+144.3 .. +1700) extensions are **illustrative**
 *   continuations so the road reaches the horizon naturally without abrupt ends.
 */
export const EXTERNAL_ROAD_POINTS: readonly (readonly [number, number])[] = [
  // Illustrative western continuation
  [-2050, 562],
  [-1720, 548],
  [-1400, 526],
  [-1080, 506],
  [-780, 492],
  // Verified OSM `way/85242110` (west -> east through South Entrance T-junction)
  [-484.1, 485.2],
  [-407.8, 472.6],
  [-335.8, 459.6],
  [-287.1, 458.6],
  [-249.6, 463.9],
  [-208.8, 491.8],
  [-198.7, 513.9],
  [-197.7, 541.8],
  [-192.4, 562.0],
  [-179.4, 571.6],
  [-60.2, 567.9],
  [-51.2, 567.6], // Verified T-junction (way/128964701)
  [-19.5, 567.7],
  [1.1, 563.7],
  [22.0, 559.6],
  [77.7, 548.5],
  [106.2, 549.1],
  [127.4, 557.1],
  [135.8, 588.6],
  [146.7, 638.1],
  // Illustrative eastern continuation curving gently out toward Coimbatore/Ettimadai highway
  [360, 620],
  [640, 594],
  [960, 574],
  [1140, 568],
  [1320, 564],
  [1520, 561],
  [1700, 560],
];

/** Short campus-entrance connector leg along verified `way/128964701` northward from the T-junction. */
export const CAMPUS_BRANCH_POINTS: readonly (readonly [number, number])[] = [
  [-51.2, 567.6],
  [-54.2, 562.1],
  [-54.6, 535.0],
  [-54.8, 488.0],
];

export type ExternalVehicleKind = 'car' | 'bus' | 'van' | 'motorcycle' | 'ev';

export interface ExternalTrafficAgent {
  kind: ExternalVehicleKind;
  dir: 1 | -1; // +1 eastbound (north lane), -1 westbound (south lane)
  s: number; // normalized progress 0..1 along direction-oriented curve
  baseSpeedMps: number;
  speedMps: number;
  wheelAngle: number;
  color: number;
  turnsAtJunction: boolean;
  turningProgress: number; // 0 = on main road, >0 turning smoothly onto entrance branch
  braking: boolean;
}

/**
 * Pure Indian left-hand lane offset vector in XZ metric space (+X East, -Z North, +Y Up).
 * Given a unit travel tangent (tx, tz), left-hand perpendicular is (tz, -tx).
 */
export function indianLeftLaneOffset(tx: number, tz: number, offsetM = 2.35): [number, number] {
  const len = Math.max(1e-5, Math.hypot(tx, tz));
  return [(tz / len) * offsetM, (-tx / len) * offsetM];
}

/**
 * Pure same-lane headway speed factor (0 = full stop, 1 = cruise).
 * Supports smooth deceleration and wrap-around safe distance calculation.
 */
export function sampleRoadHeadway(
  myS: number,
  aheadS: number,
  roadLenM: number,
  safeGapM = 16.0,
  stopGapM = 7.5,
): number {
  let delta = aheadS - myS;
  if (delta <= -0.5) delta += 1;
  if (delta <= 0) return 1;
  const distM = delta * Math.max(1, roadLenM);
  if (distM <= stopGapM) return 0;
  if (distM >= safeGapM) return 1;
  return (distM - stopGapM) / (safeGapM - stopGapM);
}

const CAR_COLORS = [0x1d4ed8, 0xe2e8f0, 0xdc2626, 0x334155, 0xf59e0b, 0x0f766e];
const EV_COLORS = [0x06b6d4, 0x10b981, 0x38bdf8];
const BUS_COLORS = [0x1e40af, 0xd97706];
const VAN_COLORS = [0xf8fafc, 0x475569];
const MOTO_COLORS = [0xef4444, 0x0ea5e9, 0x1e293b];

const VEHICLE_DIMS: Record<ExternalVehicleKind, { w: number; h: number; l: number; wheelR: number }> = {
  car: { w: 1.82, h: 1.42, l: 4.2, wheelR: 0.34 },
  bus: { w: 2.45, h: 3.1, l: 9.8, wheelR: 0.5 },
  van: { w: 2.0, h: 2.1, l: 5.0, wheelR: 0.38 },
  motorcycle: { w: 0.72, h: 1.18, l: 2.05, wheelR: 0.3 },
  ev: { w: 1.85, h: 1.44, l: 4.35, wheelR: 0.34 },
};

/** Deterministic seeded roster of fictional Indian left-hand traffic vehicles. */
export function buildExternalTrafficAgents(): ExternalTrafficAgent[] {
  const kinds: ExternalVehicleKind[] = [
    'car', 'bus', 'motorcycle', 'ev', 'van', 'car', 'motorcycle', 'ev',
    'car', 'van', 'bus', 'motorcycle', 'car', 'ev', 'car', 'motorcycle',
    'van', 'car', 'ev', 'bus', 'motorcycle', 'car', 'ev', 'van', 'car', 'motorcycle',
  ];
  return kinds.map((kind, i) => {
    const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
    const laneIdx = Math.floor(i / 2);
    const totalPerLane = Math.ceil(kinds.length / 2);
    const s = (laneIdx / totalPerLane + (i % 3) * 0.015) % 1;
    const baseSpeedMps =
      kind === 'bus' ? 10.5
        : kind === 'van' ? 11.8
        : kind === 'motorcycle' ? 13.5
        : kind === 'ev' ? 12.8
        : 12.4;
    const color =
      kind === 'bus' ? BUS_COLORS[i % BUS_COLORS.length]
        : kind === 'van' ? VAN_COLORS[i % VAN_COLORS.length]
        : kind === 'ev' ? EV_COLORS[i % EV_COLORS.length]
        : kind === 'motorcycle' ? MOTO_COLORS[i % MOTO_COLORS.length]
        : CAR_COLORS[i % CAR_COLORS.length];
    return {
      kind,
      dir,
      s,
      baseSpeedMps,
      speedMps: baseSpeedMps,
      wheelAngle: 0,
      color,
      turnsAtJunction: kind === 'van' || (kind === 'ev' && i % 4 === 3),
      turningProgress: 0,
      braking: false,
    };
  });
}

/** Advances fictional traffic along its lane with smooth acceleration, braking & spacing. */
export function stepExternalTraffic(
  agents: ExternalTrafficAgent[],
  dt: number,
  roadLenM: number,
): void {
  const stepDt = Math.min(0.05, Math.max(0.001, dt));
  for (let i = 0; i < agents.length; i++) {
    const a = agents[i];
    let factor = 1;
    for (let j = 0; j < agents.length; j++) {
      if (i === j || agents[j].dir !== a.dir) continue;
      const yf = sampleRoadHeadway(a.s, agents[j].s, roadLenM);
      if (yf < factor) factor = yf;
    }
    const targetSpeed = a.baseSpeedMps * factor;
    const accelRate = targetSpeed < a.speedMps ? 8.5 : 3.2;
    const diff = targetSpeed - a.speedMps;
    a.speedMps += Math.sign(diff) * Math.min(Math.abs(diff), accelRate * stepDt);
    a.braking = targetSpeed < a.speedMps - 0.35 || factor < 0.72;
    a.s = (a.s + (a.speedMps * stepDt) / Math.max(1, roadLenM)) % 1;
    const r = VEHICLE_DIMS[a.kind].wheelR;
    a.wheelAngle += (a.speedMps * stepDt) / r;
  }
}

export interface ExternalRoadHandle {
  group: THREE.Group;
  roadMaterials: THREE.MeshStandardMaterial[];
  update: (dt: number, opts: { night: boolean; rain: boolean }) => void;
  dispose: () => void;
}

/**
 * Builds the continuous two-lane external main road outside Amrita's South Entrance,
 * smooth T-junction apron connected to `way/128964701`, roadside vegetation,
 * and GPU-instanced fictional left-hand moving traffic with animated wheels,
 * headlights, brake lights, and turning vehicles at the campus junction.
 */
export function buildExternalRoadAndTraffic(
  sampleGroundY: (lx: number, lz: number) => number,
): ExternalRoadHandle {
  const group = new THREE.Group();
  group.name = 'external-main-road-and-traffic';
  const roadMaterials: THREE.MeshStandardMaterial[] = [];

  const mainCurve = new THREE.CatmullRomCurve3(
    EXTERNAL_ROAD_POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    false,
    'catmullrom',
    0.25,
  );
  const roadLenM = mainCurve.getLength();

  const branchCurve = new THREE.CatmullRomCurve3(
    CAMPUS_BRANCH_POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    false,
    'catmullrom',
    0.2,
  );

  // Terrain helper: keep road smoothly grounded across campus skirt and outer valley
  const roadYAt = (x: number, z: number): number => {
    const gy = sampleGroundY(x, z);
    // Keep external road smoothly above campus skirt gaps while hugging real slopes
    return Math.max(-12.75, gy) + 0.3;
  };

  // ---- 1. Continuous Two-Lane Asphalt Ribbon + Gravel Shoulders + Edge Lines ----
  const buildRibbon = (
    curve: THREE.CatmullRomCurve3,
    segs: number,
    halfW: number,
    yLift: number,
    mat: THREE.Material,
  ) => {
    const pos: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = curve.getPointAt(t);
      const tan = curve.getTangentAt(t);
      const [lx, lz] = indianLeftLaneOffset(tan.x, tan.z, halfW);
      const [rx, rz] = [-lx, -lz];
      const yL = roadYAt(p.x + lx, p.z + lz) + yLift;
      const yR = roadYAt(p.x + rx, p.z + rz) + yLift;
      pos.push(p.x + lx, yL, p.z + lz, p.x + rx, yR, p.z + rz);
      if (i < segs) {
        const k = i * 2;
        // CCW winding so triangle normals point +Y upward toward the camera
        idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    return mesh;
  };

  const asphaltMat = new THREE.MeshStandardMaterial({
    color: 0x363b42,
    roughness: 0.86,
    metalness: 0.04,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  roadMaterials.push(asphaltMat);

  const shoulderMat = new THREE.MeshStandardMaterial({
    color: 0x7b674f,
    roughness: 0.96,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const markingMat = new THREE.MeshBasicMaterial({
    color: 0xf1f5f9,
    transparent: true,
    opacity: 0.82,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });

  // Main continuous two-lane highway (9.6 m asphalt + 12.8 m gravel shoulder)
  group.add(buildRibbon(mainCurve, 180, 6.4, -0.04, shoulderMat));
  group.add(buildRibbon(mainCurve, 180, 4.8, 0.0, asphaltMat));
  // Smooth T-junction campus connector leg merging seamlessly into `way/128964701`
  group.add(buildRibbon(branchCurve, 18, 5.2, -0.02, shoulderMat));
  group.add(buildRibbon(branchCurve, 18, 4.2, 0.02, asphaltMat));

  // Rounded T-junction asphalt apron right at MAIN_JUNCTION_XZ [-51.2, 567.6]
  const apronGeo = new THREE.CircleGeometry(10.8, 20);
  apronGeo.rotateX(-Math.PI / 2);
  const apron = new THREE.Mesh(apronGeo, asphaltMat);
  apron.position.set(MAIN_JUNCTION_XZ[0], roadYAt(MAIN_JUNCTION_XZ[0], MAIN_JUNCTION_XZ[1]) + 0.03, MAIN_JUNCTION_XZ[1]);
  apron.receiveShadow = true;
  group.add(apron);

  // Instanced dashed centerline markings + crosswalk stripes at T-junction (1 draw call!)
  const dummy = new THREE.Object3D();
  const dashCoords: { x: number; y: number; z: number; yaw: number; sx: number; sz: number }[] = [];
  const dashStep = 14 / roadLenM;
  for (let t = 0.005; t < 0.995; t += dashStep) {
    const p = mainCurve.getPointAt(t);
    // Keep gap right across the T-junction apron
    if (Math.hypot(p.x - MAIN_JUNCTION_XZ[0], p.z - MAIN_JUNCTION_XZ[1]) < 12) continue;
    const tan = mainCurve.getTangentAt(t);
    dashCoords.push({
      x: p.x,
      y: roadYAt(p.x, p.z) + 0.08,
      z: p.z,
      yaw: -Math.atan2(tan.z, tan.x),
      sx: 5.2,
      sz: 0.2,
    });
  }
  // Crosswalk stripes on the entrance leg just north of the T-junction
  for (let w = -3.0; w <= 3.01; w += 1.2) {
    const cx = MAIN_JUNCTION_XZ[0] - 1.2 + w;
    const cz = MAIN_JUNCTION_XZ[1] - 9.8;
    dashCoords.push({
      x: cx,
      y: roadYAt(cx, cz) + 0.09,
      z: cz,
      yaw: Math.PI / 2,
      sx: 3.0,
      sz: 0.48,
    });
  }
  const dashGeo = new THREE.PlaneGeometry(1, 1);
  dashGeo.rotateX(-Math.PI / 2);
  const dashInst = new THREE.InstancedMesh(dashGeo, markingMat, dashCoords.length);
  dashCoords.forEach((d, i) => {
    dummy.position.set(d.x, d.y, d.z);
    dummy.rotation.set(0, d.yaw, 0);
    dummy.scale.set(d.sx, 1, d.sz);
    dummy.updateMatrix();
    dashInst.setMatrixAt(i, dummy.matrix);
  });
  dashInst.instanceMatrix.needsUpdate = true;
  group.add(dashInst);

  // Subtle solid edge lines along both sides of the main road
  const edgeGeo = new THREE.PlaneGeometry(1, 0.14);
  edgeGeo.rotateX(-Math.PI / 2);
  const edgePts: { x: number; y: number; z: number; yaw: number; len: number }[] = [];
  const edgeCount = 95;
  for (let i = 0; i < edgeCount; i++) {
    const t = (i + 0.5) / edgeCount;
    const p = mainCurve.getPointAt(t);
    if (Math.hypot(p.x - MAIN_JUNCTION_XZ[0], p.z - MAIN_JUNCTION_XZ[1]) < 13) continue;
    const tan = mainCurve.getTangentAt(t);
    const yaw = -Math.atan2(tan.z, tan.x);
    const segLen = roadLenM / edgeCount;
    for (const side of [-4.45, 4.45]) {
      const [ox, oz] = indianLeftLaneOffset(tan.x, tan.z, side);
      edgePts.push({ x: p.x + ox, y: roadYAt(p.x + ox, p.z + oz) + 0.075, z: p.z + oz, yaw, len: segLen });
    }
  }
  const edgeInst = new THREE.InstancedMesh(edgeGeo, markingMat, edgePts.length);
  edgePts.forEach((e, i) => {
    dummy.position.set(e.x, e.y, e.z);
    dummy.rotation.set(0, e.yaw, 0);
    dummy.scale.set(e.len * 1.01, 1, 1);
    dummy.updateMatrix();
    edgeInst.setMatrixAt(i, dummy.matrix);
  });
  edgeInst.instanceMatrix.needsUpdate = true;
  group.add(edgeInst);

  // ---- 2. Roadside Tropical Avenue Shrubs & Palms (strictly outside >= 10.5 m!) ----
  const treeSpots: { x: number; y: number; z: number; s: number }[] = [];
  for (let t = 0.02; t < 0.98; t += 0.017) {
    const p = mainCurve.getPointAt(t);
    const tan = mainCurve.getTangentAt(t);
    // Keep clear of the South Entrance T-junction and campus gate apron
    if (Math.hypot(p.x - MAIN_JUNCTION_XZ[0], p.z - MAIN_JUNCTION_XZ[1]) < 26) continue;
    for (const side of [-10.8, 10.8]) {
      // Keep north side clear where railway tracks run inside campus
      if (side < 0 && p.x > -480 && p.x < 480) continue;
      const [ox, oz] = indianLeftLaneOffset(tan.x, tan.z, side);
      const tx = p.x + ox;
      const tz = p.z + oz;
      treeSpots.push({ x: tx, y: roadYAt(tx, tz) - 0.24, z: tz, s: 0.78 + ((Math.round(t * 100) % 5) * 0.1) });
    }
  }
  const trGeo = new THREE.CylinderGeometry(0.16, 0.28, 5.2, 5);
  trGeo.translate(0, 2.6, 0);
  const crGeo = new THREE.DodecahedronGeometry(2.5, 0);
  crGeo.scale(1.15, 0.75, 1.1);
  crGeo.translate(0, 5.6, 0);
  const roadTrunks = new THREE.InstancedMesh(
    trGeo,
    new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.96 }),
    treeSpots.length,
  );
  const roadCrowns = new THREE.InstancedMesh(
    crGeo,
    new THREE.MeshStandardMaterial({ roughness: 0.92 }),
    treeSpots.length,
  );
  const greens = [0x386a31, 0x457b37, 0x2f592b, 0x51833c];
  const col = new THREE.Color();
  treeSpots.forEach((tr, i) => {
    dummy.position.set(tr.x, tr.y - 0.12, tr.z);
    dummy.rotation.set(0, i * 1.17, 0);
    dummy.scale.set(tr.s, tr.s, tr.s);
    dummy.updateMatrix();
    roadTrunks.setMatrixAt(i, dummy.matrix);
    roadCrowns.setMatrixAt(i, dummy.matrix);
    col.setHex(greens[i % greens.length]);
    roadCrowns.setColorAt(i, col);
  });
  roadTrunks.instanceMatrix.needsUpdate = true;
  roadCrowns.instanceMatrix.needsUpdate = true;
  roadCrowns.instanceColor!.needsUpdate = true;
  group.add(roadTrunks, roadCrowns);

  // ---- 3. GPU-Instanced Fictional Indian Left-Hand Moving Traffic ----
  const agents = buildExternalTrafficAgents();
  const n = agents.length;

  const bodyInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ roughness: 0.34, metalness: 0.42 }),
    n,
  );
  const cabinInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.2, metalness: 0.65 }),
    n,
  );
  const wheelGeo = new THREE.CylinderGeometry(1, 1, 0.26, 8);
  wheelGeo.rotateX(Math.PI / 2);
  const wheelInst = new THREE.InstancedMesh(
    wheelGeo,
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 }),
    n * 4,
  );
  const headInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.24, 0.18, 1.0),
    new THREE.MeshBasicMaterial({ color: 0xfff7c2 }),
    n,
  );
  const brakeInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.2, 0.18, 1.0),
    new THREE.MeshBasicMaterial({ color: 0xff2b2b }),
    n,
  );

  agents.forEach((a, i) => {
    col.setHex(a.color);
    bodyInst.setColorAt(i, col);
  });
  bodyInst.instanceColor!.needsUpdate = true;

  [bodyInst, cabinInst, wheelInst, headInst, brakeInst].forEach((m) => {
    m.frustumCulled = false;
  });
  group.add(bodyInst, cabinInst, wheelInst, headInst, brakeInst);

  const tmpPos = new THREE.Vector3();
  const tmpTan = new THREE.Vector3();

  const update = (dt: number, opts: { night: boolean; rain: boolean }) => {
    asphaltMat.roughness = opts.rain ? 0.26 : 0.86;
    asphaltMat.metalness = opts.rain ? 0.28 : 0.04;
    if (dt > 0) stepExternalTraffic(agents, dt, roadLenM);

    const lightsOn = opts.night || opts.rain;
    let wCount = 0;
    let hCount = 0;
    let bCount = 0;

    for (let i = 0; i < n; i++) {
      const a = agents[i];
      const u = a.dir === 1 ? a.s : 1 - a.s;
      mainCurve.getPointAt(u, tmpPos);
      mainCurve.getTangentAt(u, tmpTan);
      if (a.dir === -1) tmpTan.negate();

      // Smooth T-junction turn: selected campus vans/EVs actually enter north onto CAMPUS_BRANCH_POINTS
      let px = tmpPos.x;
      let pz = tmpPos.z;
      let tx = tmpTan.x;
      let tz = tmpTan.z;
      let enteringBranch = false;
      const distJunc = px - MAIN_JUNCTION_XZ[0];
      if (a.turnsAtJunction && Math.abs(distJunc) < 28) {
        enteringBranch = true;
        // Map approach distance smoothly 0 -> 1 -> 0 along the campus gate connector leg
        const uTurn = 1 - Math.abs(distJunc) / 28;
        const smooth = uTurn * uTurn * (3 - 2 * uTurn);
        const branchPt = branchCurve.getPointAt(Math.min(0.95, smooth * 0.82));
        const branchTan = branchCurve.getTangentAt(Math.min(0.95, smooth * 0.82));
        const signOut = distJunc > 0 ? -1 : 1;
        px = px + (branchPt.x - px) * smooth;
        pz = pz + (branchPt.z - pz) * smooth;
        tx = tx * (1 - smooth) + branchTan.x * signOut * smooth;
        tz = tz * (1 - smooth) + branchTan.z * signOut * smooth;
      }

      const [lx, lz] = indianLeftLaneOffset(tx, tz, enteringBranch ? 1.85 : 2.35);
      px += lx;
      pz += lz;
      const py = roadYAt(px, pz);
      const yaw = -Math.atan2(tz, tx); // +X local forward -> world tangent
      const dim = VEHICLE_DIMS[a.kind];

      // Body
      dummy.position.set(px, py + dim.wheelR + dim.h * 0.34, pz);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(dim.l, dim.h * 0.56, dim.w);
      dummy.updateMatrix();
      bodyInst.setMatrixAt(i, dummy.matrix);

      // Cabin / rider silhouette
      dummy.position.set(px - Math.cos(yaw) * (dim.l * 0.06), py + dim.wheelR + dim.h * 0.72, pz - Math.sin(yaw) * (dim.l * 0.06));
      dummy.scale.set(a.kind === 'bus' ? dim.l * 0.96 : dim.l * 0.54, dim.h * 0.42, dim.w * 0.88);
      dummy.updateMatrix();
      cabinInst.setMatrixAt(i, dummy.matrix);

      // Animated wheels (2 for motorcycle, 4 for cars/vans/buses/EVs)
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const axX = dim.l * 0.31;
      const axZ = a.kind === 'motorcycle' ? 0 : dim.w * 0.46;
      const wheelOffsets: [number, number][] =
        a.kind === 'motorcycle'
          ? [[axX, 0], [-axX, 0]]
          : [[axX, axZ], [axX, -axZ], [-axX, axZ], [-axX, -axZ]];
      for (const [fx, fz] of wheelOffsets) {
        dummy.position.set(px + cosY * fx - sinY * fz, py + dim.wheelR, pz + sinY * fx + cosY * fz);
        dummy.rotation.set(0, yaw, -a.wheelAngle);
        dummy.scale.set(dim.wheelR, dim.wheelR, a.kind === 'motorcycle' ? 0.65 : 1);
        dummy.updateMatrix();
        wheelInst.setMatrixAt(wCount++, dummy.matrix);
      }

      if (lightsOn) {
        dummy.position.set(px + cosY * (dim.l * 0.51), py + dim.wheelR + dim.h * 0.28, pz + sinY * (dim.l * 0.51));
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1, 1, dim.w * 0.78);
        dummy.updateMatrix();
        headInst.setMatrixAt(hCount++, dummy.matrix);
      }

      if (a.braking) {
        dummy.position.set(px - cosY * (dim.l * 0.51), py + dim.wheelR + dim.h * 0.32, pz - sinY * (dim.l * 0.51));
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1, 1, dim.w * 0.8);
        dummy.updateMatrix();
        brakeInst.setMatrixAt(bCount++, dummy.matrix);
      }
    }

    wheelInst.count = wCount;
    headInst.count = hCount;
    brakeInst.count = bCount;
    bodyInst.instanceMatrix.needsUpdate = true;
    cabinInst.instanceMatrix.needsUpdate = true;
    wheelInst.instanceMatrix.needsUpdate = true;
    if (hCount > 0) headInst.instanceMatrix.needsUpdate = true;
    if (bCount > 0) brakeInst.instanceMatrix.needsUpdate = true;
  };

  update(0, { night: false, rain: false });

  const dispose = () => {
    group.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
      }
    });
  };

  return { group, roadMaterials, update, dispose };
}
