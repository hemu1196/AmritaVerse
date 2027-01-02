import * as THREE from 'three';
import { QUALITY_AGENT_BUDGETS, REF_OFFSET_X, REF_OFFSET_Z } from './authorizedCoord';
import { LivingCampus, type LivingConfig, type WalkGraphData } from './livingCampus';
import { buildWorldSurroundings, surfacePolygonOffsetBias } from './worldSurroundings';
import { buildCampusParkingGroup } from './campusParking';
import { buildExternalRoadAndTraffic } from './externalRoadTraffic';
import { advanceTrain, buildPassengerTrain, longestRailPath, trainCarDistance } from './passengerTrain';

export interface AuthorizedBuildingMeta {
  id: string;
  meshName: string;
  name: string;
  category: string;
  floors?: number;
  heightM?: number;
  center: [number, number, number];
  boundingRadius?: number;
  departments?: string[];
  latLon?: [number, number];
}

export interface AuthorizedWorldHandle {
  group: THREE.Group;
  buildingsByMesh: Map<string, AuthorizedBuildingMeta>;
  buildings: AuthorizedBuildingMeta[];
  living: LivingCampus;
  ecoGroup: THREE.Group;
  lampBulbMaterial: THREE.MeshStandardMaterial;
  roadMaterials: THREE.MeshStandardMaterial[];
  waterMaterials: THREE.MeshStandardMaterial[];
  getGroundHeight: (ax: number, az: number) => number;
  pickBuilding: (obj: THREE.Object3D | null) => AuthorizedBuildingMeta | null;
  update: (dt: number, elapsed: number, opts: { night: boolean; wind: boolean; rain: boolean; trainOn: boolean }) => void;
  setQuality: (q: 'low' | 'medium' | 'high' | 'ultra') => void;
  setLivingConfig: (cfg: Partial<LivingConfig>) => void;
  setEcoVisible: (visible: boolean) => void;
  getTrainDistanceTo: (ax: number, az: number) => number;
  dispose: () => void;
}

interface TreesJson {
  trees: [number, number, number, number, number, number, number][];
}

interface LampsJson {
  lamps: [number, number, number, number][];
}

interface MetaJson {
  buildings: AuthorizedBuildingMeta[];
}

const CANOPY_COLORS = [0x3d6e35, 0x4b7d3b, 0x325c2e, 0x5c8942, 0x466d34];
const BUSH_COLORS = [0x4f7f38, 0x3f6b2e, 0x628c45];

/**
 * Loads the authorized unified campus.glb (Draco-compressed, real Open-Meteo
 * elevation, 129 named architectural meshes) + real mapped trees, streetlamps,
 * walk_graph, Eco Campus markers, and terrain-aligned passenger train.
 */
export async function loadAuthorizedWorld(
  initialQuality: 'low' | 'medium' | 'high' | 'ultra' = 'medium',
  osmRailways?: { points: { x: number; z: number }[] }[],
): Promise<AuthorizedWorldHandle | null> {
  try {
    const [metaRes, treesRes, lampsRes, walkRes] = await Promise.all([
      fetch('authorized/data/campus_meta.json'),
      fetch('authorized/data/trees.json'),
      fetch('authorized/data/streetlamps.json'),
      fetch('authorized/data/walk_graph.json'),
    ]);
    if (!metaRes.ok || !treesRes.ok || !lampsRes.ok || !walkRes.ok) return null;

    const meta = (await metaRes.json()) as MetaJson;
    const treesData = (await treesRes.json()) as TreesJson;
    const lampsData = (await lampsRes.json()) as LampsJson;
    const walkData = (await walkRes.json()) as WalkGraphData;

    const [{ GLTFLoader }, { DRACOLoader }] = await Promise.all([
      import('three/examples/jsm/loaders/GLTFLoader.js'),
      import('three/examples/jsm/loaders/DRACOLoader.js'),
    ]);
    const draco = new DRACOLoader();
    draco.setDecoderPath('draco/');
    const loader = new GLTFLoader();
    loader.setDRACOLoader(draco);
    const gltf = await loader.loadAsync('authorized/models/campus.glb');
    draco.dispose();

    // Offset reference frame (+98.0 m E, +99.8 m S) into AmritaVerse metric frame
    const group = new THREE.Group();
    group.name = 'authorized-campus-world';
    group.position.set(REF_OFFSET_X, 0, REF_OFFSET_Z);
    const campusRoot = gltf.scene;
    group.add(campusRoot);
    group.updateMatrixWorld(true);

    const buildingsByMesh = new Map<string, AuthorizedBuildingMeta>();
    for (const b of meta.buildings ?? []) {
      buildingsByMesh.set(b.meshName, b);
    }

    const groundMeshes: THREE.Object3D[] = [];
    const railMeshes: THREE.Object3D[] = [];
    const roadMaterials: THREE.MeshStandardMaterial[] = [];
    const waterMaterials: THREE.MeshStandardMaterial[] = [];
    const railBox = new THREE.Box3();

    campusRoot.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const nm = child.name || child.parent?.name || '';
      const isTerrain = nm.startsWith('TERRAIN_') || nm.startsWith('GROUND_') || nm.startsWith('SITE_');
      const isRoad = nm.startsWith('ROADS_') || nm.startsWith('ROAD_');
      const isWater = nm.startsWith('WATER_') || nm === 'HERO_SwimmingPoolSite';
      const isRail = nm.startsWith('RAILWAY_');

      child.castShadow = !isTerrain && !isRoad && !isWater && !isRail;
      child.receiveShadow = true;

      if (isTerrain || isRoad) groundMeshes.push(child);
      if (isRail) {
        railMeshes.push(child);
        railBox.union(new THREE.Box3().setFromObject(child));
      }

      const bias = surfacePolygonOffsetBias(nm);
      if (bias) {
        child.renderOrder = bias.renderOrder;
        const cloneBiased = (mat: THREE.Material): THREE.Material => {
          if (!(mat instanceof THREE.MeshStandardMaterial)) return mat;
          const c = mat.clone();
          c.polygonOffset = true;
          c.polygonOffsetFactor = bias.factor;
          c.polygonOffsetUnits = bias.units;
          return c;
        };
        child.material = Array.isArray(child.material)
          ? child.material.map(cloneBiased)
          : cloneBiased(child.material);
      }

      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of mats) {
        if (!(m instanceof THREE.MeshStandardMaterial)) continue;
        if (isRoad && !roadMaterials.includes(m)) roadMaterials.push(m);
        if (isWater && !waterMaterials.includes(m)) waterMaterials.push(m);
        if (nm.includes('WindowGlassLit')) {
          m.emissive.setHex(0xffd27a);
          m.emissiveIntensity = 0;
        }
      }
    });

    // ---- Instanced Real Vegetation (trees.json: 742 palms, 7,367 canopy, 286 bushes) ----
    const palms: [number, number, number, number, number, number, number][] = [];
    const canopies: [number, number, number, number, number, number, number][] = [];
    const bushes: [number, number, number, number, number, number, number][] = [];
    for (const row of treesData.trees ?? []) {
      if (row[5] === 0) palms.push(row);
      else if (row[5] === 1) canopies.push(row);
      else bushes.push(row);
    }

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    const palmTrunkGeo = new THREE.CylinderGeometry(0.14, 0.28, 7.6, 5);
    palmTrunkGeo.translate(0, 3.8, 0);
    const palmCrownGeo = new THREE.ConeGeometry(2.6, 1.9, 7);
    palmCrownGeo.rotateX(Math.PI);
    palmCrownGeo.translate(0, 7.9, 0);
    const palmTrunk = new THREE.InstancedMesh(
      palmTrunkGeo,
      new THREE.MeshStandardMaterial({ color: 0x6f553c, roughness: 0.96 }),
      palms.length,
    );
    const palmCrown = new THREE.InstancedMesh(
      palmCrownGeo,
      new THREE.MeshStandardMaterial({ color: 0x3b7a38, roughness: 0.88 }),
      palms.length,
    );
    palms.forEach(([x, y, z, s, ry], i) => {
      dummy.position.set(x, y - 0.15, z);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      palmTrunk.setMatrixAt(i, dummy.matrix);
      palmCrown.setMatrixAt(i, dummy.matrix);
    });
    palmTrunk.castShadow = true;
    palmCrown.castShadow = true;
    palmTrunk.instanceMatrix.needsUpdate = true;
    palmCrown.instanceMatrix.needsUpdate = true;

    const canopyTrunkGeo = new THREE.CylinderGeometry(0.24, 0.4, 3.4, 5);
    canopyTrunkGeo.translate(0, 1.7, 0);
    const canopyGeo = new THREE.DodecahedronGeometry(2.9, 0);
    canopyGeo.scale(1.15, 0.82, 1.08);
    canopyGeo.translate(0, 5.1, 0);
    const canopyTrunk = new THREE.InstancedMesh(
      canopyTrunkGeo,
      new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.96 }),
      canopies.length,
    );
    const canopyMesh = new THREE.InstancedMesh(
      canopyGeo,
      new THREE.MeshStandardMaterial({ roughness: 0.92 }),
      canopies.length,
    );
    canopies.forEach(([x, y, z, s, ry, , shade], i) => {
      dummy.position.set(x, y - 0.15, z);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.set(s, s * (0.85 + (i % 4) * 0.08), s);
      dummy.updateMatrix();
      canopyTrunk.setMatrixAt(i, dummy.matrix);
      canopyMesh.setMatrixAt(i, dummy.matrix);
      color.setHex(CANOPY_COLORS[(shade + i) % CANOPY_COLORS.length]);
      canopyMesh.setColorAt(i, color);
    });
    canopyMesh.instanceColor!.needsUpdate = true;
    canopyMesh.castShadow = false;
    canopyMesh.receiveShadow = true;

    const bushGeo = new THREE.DodecahedronGeometry(1.15, 0);
    bushGeo.scale(1.2, 0.65, 1.15);
    bushGeo.translate(0, 0.55, 0);
    const bushMesh = new THREE.InstancedMesh(
      bushGeo,
      new THREE.MeshStandardMaterial({ roughness: 0.95 }),
      bushes.length,
    );
    bushes.forEach(([x, y, z, s, ry, , shade], i) => {
      dummy.position.set(x, y - 0.08, z);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      bushMesh.setMatrixAt(i, dummy.matrix);
      color.setHex(BUSH_COLORS[(shade + i) % BUSH_COLORS.length]);
      bushMesh.setColorAt(i, color);
    });
    bushMesh.instanceColor!.needsUpdate = true;

    const treesGroup = new THREE.Group();
    treesGroup.name = 'authorized-trees-instanced';
    treesGroup.add(palmTrunk, palmCrown, canopyTrunk, canopyMesh, bushMesh);
    group.add(treesGroup);

    // ---- Instanced Real Streetlights (streetlamps.json: 289 lamps!) ----
    const lamps = lampsData.lamps ?? [];
    const poleGeo = new THREE.CylinderGeometry(0.08, 0.12, 6.2, 5);
    poleGeo.translate(0, 3.1, 0);
    const bulbGeo = new THREE.SphereGeometry(0.32, 6, 5);
    bulbGeo.translate(0, 6.3, 0);
    const lampBulbMaterial = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xffc66d,
      emissiveIntensity: 0,
      roughness: 0.35,
    });
    const lampPoles = new THREE.InstancedMesh(
      poleGeo,
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.6 }),
      lamps.length,
    );
    const lampBulbs = new THREE.InstancedMesh(bulbGeo, lampBulbMaterial, lamps.length);
    lamps.forEach(([x, y, z, ry], i) => {
      dummy.position.set(x, y - 0.08, z);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      lampPoles.setMatrixAt(i, dummy.matrix);
      lampBulbs.setMatrixAt(i, dummy.matrix);
    });
    lampPoles.instanceMatrix.needsUpdate = true;
    lampBulbs.instanceMatrix.needsUpdate = true;
    group.add(lampPoles, lampBulbs);

    // ---- Eco Campus Overlay (verified solar roofs vs. conceptual EV hubs) ----
    const ecoGroup = new THREE.Group();
    ecoGroup.name = 'eco-campus-layer';
    ecoGroup.visible = false;
    const solarRingGeo = new THREE.RingGeometry(14, 18, 28);
    solarRingGeo.rotateX(-Math.PI / 2);
    const solarRingMat = new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
    const conceptRingMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.68, side: THREE.DoubleSide });
    for (const b of meta.buildings ?? []) {
      const nm = b.name.toLowerCase();
      if (nm.includes('academic block') || nm.includes('business') || nm.includes('pool')) {
        const ring = new THREE.Mesh(solarRingGeo, nm.includes('pool') ? conceptRingMat : solarRingMat);
        ring.position.set(b.center[0], b.center[1] + (b.heightM ?? 14) + 1.5, b.center[2]);
        ecoGroup.add(ring);
      }
    }
    group.add(ecoGroup);

    // ---- Continuous Fictional 5-Car Passenger Train (each coach follows real OSM rail arc-length!) ----
    const stock = buildPassengerTrain();
    const train = stock.group;
    const path = longestRailPath(osmRailways ?? []);
    // Preserve OSM vertex order; sorting by X can distort curved track geometry
    const fallbackBox = railBox.isEmpty() ? null : railBox.clone().translate(new THREE.Vector3(-REF_OFFSET_X, 0, -REF_OFFSET_Z));
    const pts = path.length >= 2
      ? path.map((p) => new THREE.Vector3(p.x - REF_OFFSET_X, -12, p.z - REF_OFFSET_Z))
      : fallbackBox
        ? [new THREE.Vector3(fallbackBox.min.x, -12, fallbackBox.min.z), new THREE.Vector3(fallbackBox.max.x, -12, fallbackBox.max.z)]
        : [];
    const railCurve = pts.length >= 2 ? new THREE.CatmullRomCurve3(pts, false, 'centripetal') : null;
    const trackLength = railCurve?.getLength() ?? 0;
    train.visible = false;
    group.add(train);

    // ---- Living Campus GPU-Instanced Pedestrians & Vehicles ----
    const living = new LivingCampus(walkData);
    group.add(living.group);

    // ---- Ground Height Raycaster (WORLD coordinates!) ----
    const rc = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    const origin = new THREE.Vector3();
    const getGroundHeight = (ax: number, az: number): number => {
      origin.set(ax, 650, az);
      rc.set(origin, down);
      const hits = rc.intersectObjects(groundMeshes, false);
      return hits.length > 0 ? hits[0].point.y : 0;
    };

    // ---- Seamless Radial Terrain Horizon & Countryside Groves ----
    const surroundings = buildWorldSurroundings();
    group.add(surroundings.group);
    roadMaterials.push(...surroundings.roadMaterials);

    // ---- Continuous External Main Road, Smooth T-Junction & Fictional Left-Hand Traffic ----
    const externalRoad = buildExternalRoadAndTraffic((lx, lz) => getGroundHeight(lx + REF_OFFSET_X, lz + REF_OFFSET_Z));
    group.add(externalRoad.group);
    roadMaterials.push(...externalRoad.roadMaterials);

    // ---- GPU-Instanced Campus Parking Lots (Cars, Buses, Vans, EVs, Two-Wheelers) ----
    const parkingGroup = buildCampusParkingGroup((lx, lz) => getGroundHeight(lx + REF_OFFSET_X, lz + REF_OFFSET_Z));
    group.add(parkingGroup);

    const setQuality = (q: 'low' | 'medium' | 'high' | 'ultra') => {
      const budget = QUALITY_AGENT_BUDGETS[q];
      // Instanced meshes draw in 1 call regardless of count — keep hills lush even on low tier!
      const palmKeep = Math.min(palms.length, Math.max(400, Math.round(budget.trees * 0.14)));
      const canopyKeep = Math.min(canopies.length, Math.max(2200, Math.round(budget.trees * 0.8)));
      const bushKeep = Math.min(bushes.length, Math.max(180, Math.round(budget.trees * 0.06)));
      palmTrunk.count = palmKeep;
      palmCrown.count = palmKeep;
      canopyTrunk.count = canopyKeep;
      canopyMesh.count = canopyKeep;
      bushMesh.count = bushKeep;
      living.applyConfig({ quality: q });
    };
    setQuality(initialQuality);

    const pickBuilding = (obj: THREE.Object3D | null): AuthorizedBuildingMeta | null => {
      let cur = obj;
      while (cur) {
        if (cur.name && buildingsByMesh.has(cur.name)) return buildingsByMesh.get(cur.name)!;
        cur = cur.parent;
      }
      return null;
    };

    let trainDistance = trackLength * 0.28;
    const trainPos = new THREE.Vector3();
    const update = (
      dt: number,
      elapsed: number,
      opts: { night: boolean; wind: boolean; rain: boolean; trainOn: boolean },
    ) => {
      lampBulbMaterial.emissiveIntensity = opts.night ? 2.6 : 0;
      for (const m of roadMaterials) {
        m.roughness = opts.rain ? 0.28 : 0.86;
        m.metalness = opts.rain ? 0.25 : 0.02;
      }
      // Subtle palm crown sway in wind (horizontal sway only — zero vertical drift!)
      if (opts.wind) {
        palmCrown.position.x = Math.sin(elapsed * 1.15) * 0.14;
      } else {
        palmCrown.position.x = 0;
      }
      living.update(dt);
      externalRoad.update(dt, { night: opts.night, rain: opts.rain });

      train.visible = opts.trainOn && !!railCurve && trackLength > 20;
      if (train.visible && railCurve) {
        trainDistance = advanceTrain(trainDistance, dt, trackLength, stock.cars.length);
        stock.cars.forEach((car, i) => {
          const d = trainCarDistance(trainDistance, i, trackLength);
          if (d === null) {
            car.visible = false;
            return;
          }
          car.visible = true;
          const u = Math.min(1, Math.max(0, d / trackLength));
          const p = railCurve.getPointAt(u);
          const tangent = railCurve.getTangentAt(u);
          // Sample rail height in scene/world coordinates
          rc.set(origin.set(p.x + REF_OFFSET_X, 650, p.z + REF_OFFSET_Z), down);
          const railY = rc.intersectObjects(railMeshes, false)[0]?.point.y;
          const groundY = rc.intersectObjects(groundMeshes, false)[0]?.point.y;
          car.position.set(p.x, (railY ?? groundY ?? -12) + 0.06, p.z);
          car.rotation.y = -Math.atan2(tangent.z, tangent.x);
          if (i === 0) trainPos.copy(car.position);
        });
        stock.wheels.forEach((w) => { w.rotation.z -= (dt * 19) / 0.48; });
        stock.headlight.visible = opts.night;
      }
    };

    const getTrainDistanceTo = (ax: number, az: number): number => {
      const rx = ax - REF_OFFSET_X, rz = az - REF_OFFSET_Z;
      return train.visible && stock.cars[0].visible ? Math.hypot(rx - trainPos.x, rz - trainPos.z) : Infinity;
    };

    const dispose = () => {
      living.dispose();
      surroundings.dispose();
      externalRoad.dispose();
      group.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          const ms = Array.isArray(o.material) ? o.material : [o.material];
          ms.forEach((m) => m.dispose());
        }
      });
    };

    return {
      group,
      buildingsByMesh,
      buildings: meta.buildings ?? [],
      living,
      ecoGroup,
      lampBulbMaterial,
      roadMaterials,
      waterMaterials,
      getGroundHeight,
      pickBuilding,
      update,
      setQuality,
      setLivingConfig: (cfg) => living.applyConfig(cfg),
      setEcoVisible: (v) => { ecoGroup.visible = v; },
      getTrainDistanceTo,
      dispose,
    };
  } catch (err) {
    console.warn('Authorized campus.glb load failed; keeping fallback world.', err);
    return null;
  }
}
