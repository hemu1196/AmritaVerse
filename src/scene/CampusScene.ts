import { campusOverview } from './overview';
import { createTabletop, clampTabletopScale, stepLandmarkIndex, VR_LANDMARKS, wrapYawDeg } from './immersive';
import { loadAuthorizedWorld, type AuthorizedWorldHandle } from './authorizedWorld';
import type { LivingConfig } from './livingCampus';
import type { ImmersiveMode } from './xrCapabilities';
import * as THREE from 'three';
import { PLACES, type Place } from '../data/places';
import { CAMPUS_EDGES, CAMPUS_NODES } from '../navigation/graph';
import { WORLD_BOUNDS, footprintAabb, resolveCollisions, type Aabb } from '../player/collision';
import {
  nearestRoadPoint, resolvePolygonCollisions, type OsmData,
} from '../gis/osm';
import { buildCar, buildOsmWorld, type OsmLabel } from './osmWorld';
import {
  buildStudentAvatar, computeWalkCameraRig, WALK_CAM_ORDER,
  type AvatarRig, type WalkAnimState, type WalkCameraMode,
} from '../simulation/playerAvatar';
import {
  buildVehicleRig, computeDriveCameraRig, createVehicleState, DRIVE_CAM_ORDER,
  stepVehiclePhysics, VEHICLE_SPECS,
  type DriveCameraMode, type DriveGear, type VehicleInput, type VehiclePhysicsState,
  type VehicleRig, type VehicleType,
} from '../simulation/vehicleSim';
import { buildHeroLayer, type Bookmark, type HeroLayer } from './hero';
import { createSimulation, type Simulation } from '../simulation/agents';
import { LifeLayer } from './life';
import { createQualityController, type QualityController, type QualityTier } from './quality';
import {
  ENVIRONMENT_PRESETS, sunPosition, type EnvironmentPresetId,
} from './environment';
import { buildLandmarkLayer } from './landmarks';
import { buildStructureLayer, orthoFrustum, type StructureLayer } from './structure';
import { loadEnabledGlbModels } from './glbLoader';
export type { EnvironmentPresetId } from './environment';
export type { QualityTier } from './quality';

export type CameraMode = 'aerial' | 'walk' | 'drive';
/** 'day' kept as a legacy alias for the midday preset. */
export type Lighting = EnvironmentPresetId | 'day';
export interface LayerToggles {
  labels: boolean;
  trees: boolean;
  life: boolean;
  railway: boolean;
}
export type { Bookmark };

export interface SimulationTelemetry {
  mode: CameraMode;
  walkCamMode: WalkCameraMode;
  walkState: WalkAnimState;
  driveCamMode: DriveCameraMode;
  vehicleType: VehicleType;
  speedKmh: number;
  gear: DriveGear;
  steerAngleDeg: number;
  batteryPct: number;
  isElectric: boolean;
  headingDeg: number;
  paused: boolean;
  autoFollow: boolean;
  distanceKm: number;
  nearestBuilding: { id: string; name: string; distanceM: number } | null;
}

export interface SceneCallbacks {
  onSelect: (placeId: string) => void;
  /** Real OSM building clicked (building id like 'way/123'). */
  onSelectBuilding?: (buildingId: string) => void;
  onPlayerMove: (x: number, z: number, headingDeg: number) => void;
  onModeChange: (mode: CameraMode) => void;
  onQualityAuto?: (tier: QualityTier, fps: number) => void;
  onFootstep?: (running: boolean) => void;
  onTelemetry?: (t: SimulationTelemetry) => void;
  onInteractBuilding?: (buildingId: string) => void;
}

const EYE_HEIGHT = 1.7;
const WALK_SPEED = 5.5; // m/s
const SPRINT_SPEED = 10;
const GRAVITY = -22;
const JUMP_VELOCITY = 7.5;
export const WALK_SPAWN: [number, number] = [0, 48];

/** Deterministic RNG so the campus looks identical on every load. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Procedural facade texture: sandstone wall + window grid. Original artwork. */
function facadeTexture(base: string, floors: number, cols: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = base;
  g.fillRect(0, 0, c.width, c.height);
  // subtle stone banding
  g.fillStyle = 'rgba(0,0,0,0.06)';
  for (let y = 0; y < c.height; y += 32) g.fillRect(0, y, c.width, 2);
  const padX = 26;
  const padY = 22;
  const cellW = (c.width - padX * 2) / cols;
  const cellH = (c.height - padY * 2) / floors;
  for (let f = 0; f < floors; f++) {
    for (let i = 0; i < cols; i++) {
      const x = padX + i * cellW + cellW * 0.22;
      const y = padY + f * cellH + cellH * 0.18;
      const w = cellW * 0.56;
      const h = cellH * 0.62;
      g.fillStyle = '#f4ead6'; // frame
      g.fillRect(x - 2, y - 2, w + 4, h + 4);
      const grad = g.createLinearGradient(x, y, x, y + h);
      grad.addColorStop(0, '#7fa8bd');
      grad.addColorStop(1, '#33566b');
      g.fillStyle = grad;
      g.fillRect(x, y, w, h);
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.fillRect(x, y, w, 3);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function labelSprite(text: string): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 112;
  const g = c.getContext('2d')!;
  g.font = '600 44px system-ui, sans-serif';
  const w = Math.min(500, g.measureText(text).width + 44);
  const x = (512 - w) / 2;
  g.fillStyle = 'rgba(20,32,28,0.78)';
  g.beginPath();
  g.roundRect(x, 18, w, 68, 34);
  g.fill();
  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 256, 53);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }),
  );
  sprite.scale.set(34, 7.4, 1);
  sprite.renderOrder = 10;
  return sprite;
}

export class CampusScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private orthoCamera = new THREE.OrthographicCamera(-100, 100, 100, -100, 1, 8000);
  orthographic = false;
  private structureLayer: StructureLayer | null = null;
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private clock = new THREE.Clock();
  private raf = 0;
  private xrSession: XRSession | null = null;
  private xrStarting = false;
  private xrTabletop: THREE.Group | null = null;
  private xrTabletopBaseScale = 1;
  private xrTabletopScaleFactor = 1;
  private xrTabletopYawDeg = 0;
  private xrResetPlacement: (() => void) | null = null;
  private xrRig: THREE.Group | null = null;
  private xrLandmarkIdx = 0;
  private disposed = false;

  mode: CameraMode = 'aerial';
  private sun!: THREE.DirectionalLight;
  private hemi!: THREE.HemisphereLight;
  private lampMaterial!: THREE.MeshStandardMaterial;
  private waterMaterials: THREE.MeshStandardMaterial[] = [];

  // Aerial orbit state
  private orbitTarget = new THREE.Vector3(10, 0, 0);
  private azimuth = 0.55; // radians; camera sits south-east, looking NW to foothills
  private polar = 0.98; // from vertical
  private radius = 340;
  private tween: {
    t: number;
    dur: number;
    fromT: THREE.Vector3;
    toT: THREE.Vector3;
    fromR: number;
    toR: number;
    fromAz: number;
    toAz: number;
  } | null = null;

  // Walk state
  private player = new THREE.Vector3(WALK_SPAWN[0], EYE_HEIGHT, WALK_SPAWN[1]);
  private velocityY = 0;
  private grounded = true;
  private yaw = 0; // facing north (-Z)
  private pitch = -0.04;
  private keys = new Set<string>();
  private touchMove = { x: 0, y: 0 };
  private touchSprint = false;
  private colliders: Aabb[] = [];

  private selectable = new Map<THREE.Object3D, string>();
  private world = new THREE.Group();
  private authorized: AuthorizedWorldHandle | null = null;
  private labelOverlay = new THREE.Group();
  private trainEnabled = true;
  private windEnabled = true;
  private ecoVisible = false;
  private fallbackFoothills = new THREE.Group();
  private isSmall = false;
  private osm: OsmData | null = null;
  private osmLabels: OsmLabel[] = [];
  private osmBuildingMesh: THREE.Mesh | null = null;
  private osmFaceRanges: { startFace: number; endFace: number; buildingId: string }[] = [];
  private bounds: Aabb = WORLD_BOUNDS;
  private spawn: [number, number] = WALK_SPAWN;
  private car: THREE.Group;
  private carPos = new THREE.Vector3(WALK_SPAWN[0], 0, WALK_SPAWN[1]);
  private carHeading = 0; // yaw, 0 = facing north (-Z)
  private carSpeed = 0;
  private driveCamYaw = 0;
  private avatar: AvatarRig;
  private walkCamMode: WalkCameraMode = 'over-shoulder';
  private walkState: WalkAnimState = 'idle';
  private walkSpeedNow = 0;
  private footstepAccum = 0;
  private vehicleType: VehicleType = 'electric-car';
  private vehicleRig: VehicleRig;
  private vehicleState: VehiclePhysicsState = createVehicleState('electric-car', WALK_SPAWN[0], WALK_SPAWN[1], 0);
  private driveCamMode: DriveCameraMode = 'chase';
  private driveOrbitOffset = 0;
  private driveHoldInput: Partial<VehicleInput> = {};
  private driveAutoFollow = false;
  private driveAutoIndex = 0;
  private simPaused = false;
  private routeRawPoints: [number, number][] = [];
  private birdsGroup = new THREE.Group();
  private lastTelemetryAt = 0;
  private cinematicDone = false;
  private lastLabelLod = 0;
  private highlight: THREE.Mesh | null = null;
  private routeGroup: THREE.Group | null = null;
  private routePulse: THREE.Mesh | null = null;
  private routeCurve: THREE.CatmullRomCurve3 | null = null;
  private lastPlayerReport = 0;
  private heroLayer: HeroLayer | null = null;
  private sim: Simulation | null = null;
  private lifeLayer: LifeLayer | null = null;
  private osmLayers: { trees: THREE.Group; lamps: THREE.Group } | null = null;
  private layerToggles: LayerToggles = { labels: true, trees: true, life: true, railway: true };
  private npcDensity = 1;
  quality: QualityTier = 'medium';
  private qualityController: QualityController = createQualityController('medium');
  private environment: EnvironmentPresetId = 'midday';
  private starField: THREE.Points | null = null;
  private rainField: THREE.Points | null = null;
  private rainPositions: Float32Array | null = null;
  private skyDome: THREE.Mesh | null = null;
  private cloudGroup = new THREE.Group();
  private fpsFrames = 0;
  private fpsTime = 0;
  fps = 0;

  constructor(container: HTMLElement, callbacks: SceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    const isSmall = Math.min(window.innerWidth, window.innerHeight) < 700;
    this.isSmall = isSmall;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, isSmall ? 1.5 : 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.touchAction = 'none';

    this.camera = new THREE.PerspectiveCamera(52, 1, 0.4, 12000);
    this.car = buildCar();
    this.car.visible = false;
    this.scene.add(this.car);
    this.avatar = buildStudentAvatar();
    this.avatar.group.visible = false;
    this.scene.add(this.avatar.group);
    this.vehicleRig = buildVehicleRig(this.vehicleType);
    this.vehicleRig.group.visible = false;
    this.scene.add(this.vehicleRig.group);
    this.buildAmbientBirds();
    this.buildWorld(isSmall);
    this.buildSkyEffects();
    this.applyLighting('midday');
    this.bindInput();
    this.resize();
    window.addEventListener('resize', this.resize);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.loop();
  }

  // ---------------------------------------------------------------- world
  private buildWorld(isSmall: boolean) {
    this.scene.fog = new THREE.Fog(0xcfe4ee, 480, 1500);

    this.hemi = new THREE.HemisphereLight(0xcfe8ff, 0x8a9a6a, 0.95);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff2dd, 2.4);
    this.sun.position.set(220, 320, 140);
    this.sun.castShadow = true;
    const shadowSize = isSmall ? 1024 : 2048; // adaptive shadows
    this.sun.shadow.mapSize.set(shadowSize, shadowSize);
    this.sun.shadow.camera.left = -320;
    this.sun.shadow.camera.right = 340;
    this.sun.shadow.camera.top = 260;
    this.sun.shadow.camera.bottom = -260;
    this.sun.shadow.camera.far = 1000;
    this.sun.shadow.bias = -0.0006;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    this.buildSky();
    this.scene.add(this.world);
    this.buildTerrain();
    this.buildFoothills();
    this.buildRoads();
    for (const place of PLACES) this.buildPlace(place);
    this.buildTrees();
    this.buildLamps();
  }

  private terrainHeight(x: number, z: number): number {
    const dist = Math.hypot(x, z);
    const t = THREE.MathUtils.smoothstep(dist, 300, 620);
    let h = t * (6 + 4 * Math.sin(x * 0.012) * Math.cos(z * 0.014));
    // Rise toward the Western Ghats foothills (west / northwest).
    const west = THREE.MathUtils.smoothstep(-x, 260, 700);
    const north = THREE.MathUtils.smoothstep(-z, 220, 620);
    h += west * west * 55 + west * north * 40;
    return h;
  }


  /** Stars (night) + rain streaks (rain preset), toggled by environment. */
  private buildSkyEffects() {
    const rand = mulberry32(90210);
    const starCount = 900;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const a = rand() * Math.PI * 2;
      const el = 0.12 + rand() * 1.25;
      const r = 3100;
      starPos[i * 3] = Math.cos(a) * Math.cos(el) * r;
      starPos[i * 3 + 1] = Math.sin(el) * r;
      starPos[i * 3 + 2] = Math.sin(a) * Math.cos(el) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starField = new THREE.Points(starGeo, new THREE.PointsMaterial({
      color: '#e8f0ff', size: 2.6, sizeAttenuation: false, fog: false,
      transparent: true, opacity: 0, depthWrite: false,
    }));
    this.starField.visible = false;
    this.scene.add(this.starField);
    const rainCount = 2600;
    this.rainPositions = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      this.rainPositions[i * 3] = (rand() - 0.5) * 520;
      this.rainPositions[i * 3 + 1] = rand() * 190;
      this.rainPositions[i * 3 + 2] = (rand() - 0.5) * 520;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainField = new THREE.Points(rainGeo, new THREE.PointsMaterial({
      color: '#cfe4f2', size: 0.55, transparent: true, opacity: 0.65, depthWrite: false,
    }));
    this.rainField.visible = false;
    this.scene.add(this.rainField);
  }

  /** Gradient sky dome + soft cloud sprites (R03/R05 skies). */
  private buildSky() {
    const c = document.createElement('canvas');
    c.width = 16; c.height = 256;
    const g = c.getContext('2d')!;
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#4a86c4');
    grad.addColorStop(0.45, '#8fbcd9');
    grad.addColorStop(0.75, '#cfe4ee');
    grad.addColorStop(1, '#eef3ea');
    g.fillStyle = grad;
    g.fillRect(0, 0, 16, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(8500, 28, 16),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false }),
    );
    this.scene.add(this.skyDome);
    // Clouds: soft radial sprites, high and far, slow drift in loop.
    const cc = document.createElement('canvas');
    cc.width = 256; cc.height = 128;
    const cg = cc.getContext('2d')!;
    for (const [x, y, r] of [[70, 80, 46], [128, 62, 58], [186, 82, 44], [104, 90, 40], [158, 92, 38]] as const) {
      const rg = cg.createRadialGradient(x, y, 4, x, y, r);
      rg.addColorStop(0, 'rgba(255,255,255,0.85)');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      cg.fillStyle = rg;
      cg.beginPath(); cg.arc(x, y, r, 0, Math.PI * 2); cg.fill();
    }
    const cloudTex = new THREE.CanvasTexture(cc);
    cloudTex.colorSpace = THREE.SRGBColorSpace;
    const rand = mulberry32(1357);
    for (let i = 0; i < 26; i++) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: cloudTex, transparent: true, opacity: 0.55 + rand() * 0.35, fog: false, depthWrite: false,
      }));
      const a = rand() * Math.PI * 2;
      const dist = 1500 + rand() * 1300;
      sprite.position.set(Math.cos(a) * dist, 520 + rand() * 420, Math.sin(a) * dist);
      const w = 620 + rand() * 720;
      sprite.scale.set(w, w * 0.36, 1);
      this.cloudGroup.add(sprite);
    }
    this.scene.add(this.cloudGroup);
  }

  /** Current aerial camera as a shareable hash payload. */
  getCameraHash() {
    return {
      x: this.orbitTarget.x, z: this.orbitTarget.z,
      azimuth: this.azimuth, polar: this.polar, radius: this.radius,
    };
  }

  applyCameraHash(cam: { x: number; z: number; azimuth: number; polar: number; radius: number }) {
    if (this.mode !== 'aerial') this.setMode('aerial');
    this.tween = null;
    this.orbitTarget.set(cam.x, 4, cam.z);
    this.azimuth = cam.azimuth;
    this.polar = cam.polar;
    this.radius = cam.radius;
  }

  get statuePoint() { return this.heroLayer?.statuePoint ?? null; }
  get avenuePoint() { return this.heroLayer?.avenuePoint ?? null; }
  get drawCalls() { return this.renderer.info.render.calls; }
  get structureStats() { return this.structureLayer?.stats ?? null; }
  get compassDeg() {
    return ((THREE.MathUtils.radToDeg(this.azimuth) % 360) + 360) % 360;
  }
  private activeCamera(): THREE.Camera {
    return this.orthographic && this.mode === 'aerial' ? this.orthoCamera : this.camera;
  }
  setOrthographic(on: boolean) {
    this.orthographic = on;
    this.resize();
  }
  /** Inclination: 0.35 near-top-down .. 1.35 low oblique. */
  setInclination(polar: number) {
    this.polar = THREE.MathUtils.clamp(polar, 0.3, 1.38);
  }
  get inclination() { return this.polar; }
  zoomBy(factor: number) {
    this.radius = THREE.MathUtils.clamp(this.radius * factor, 32, 1550);
  }
  resetCamera() {
    if (this.mode !== 'aerial') this.setMode('aerial');
    const view= this.osm ? campusOverview(this.osm.campusBoundary?.polygon ??
      this.osm.buildings.flatMap(b=>b.polygon),this.camera.aspect,.66,.86) : {x:0,z:0,radius:340,azimuth:.55,polar:.84};
    this.tween = {
      t: 0, dur: 1.1,
      fromT: this.orbitTarget.clone(), toT: new THREE.Vector3(view.x, 0, view.z),
      fromR: this.radius, toR: Math.min(view.radius, this.isSmall ? 920 : 1080),
      fromAz: this.azimuth, toAz: view.azimuth,
    };
    this.polar = view.polar;
  }

  /** Render one frame and return a PNG data URL (photo mode). */
  capturePng(): string {
    this.renderer.render(this.scene, this.activeCamera());
    return this.renderer.domElement.toDataURL('image/png');
  }

  private buildTerrain() {
    const geo = new THREE.PlaneGeometry(1500, 1100, 110, 80);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const grass = new THREE.Color('#79a95c');
    const dry = new THREE.Color('#a9b06b');
    const forest = new THREE.Color('#4e7d46');
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h = this.terrainHeight(x, z);
      pos.setY(i, h);
      const n = 0.5 + 0.5 * Math.sin(x * 0.05 + z * 0.037) * Math.cos(z * 0.043 - x * 0.02);
      tmp.copy(grass).lerp(dry, n * 0.55);
      if (h > 14) tmp.lerp(forest, Math.min(1, (h - 14) / 40));
      colors.set([tmp.r, tmp.g, tmp.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const ground = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }),
    );
    ground.receiveShadow = true;
    this.world.add(ground);
  }

  private buildFoothills() {
    // Western Ghats foothill backdrop: smooth layered natural ridge rings
    // far outside the campus bbox (replaces flat 7-sided cones).
    const makeRidge = (
      innerR: number, outerR: number, peakH: number, color: string,
      phase: number, arcStart: number, arcSpan: number,
    ) => {
      const segs = 96;
      const radial = 10;
      const geo = new THREE.BufferGeometry();
      const pos: number[] = [];
      const cols: number[] = [];
      const idx: number[] = [];
      const lowCol = new THREE.Color('#3f6438');
      const highCol = new THREE.Color(color);
      const rockCol = new THREE.Color('#6b6e66');
      const tmp = new THREE.Color();
      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        const a = arcStart + u * arcSpan;
        const taper = Math.sin(u * Math.PI);
        const ridgeNoise =
          0.52 +
          0.26 * Math.sin(a * 6.0 + phase) +
          0.16 * Math.sin(a * 13.0 + phase * 1.7) +
          0.11 * Math.cos(a * 23.0 - phase * 0.9) +
          0.06 * Math.sin(a * 39.0 + phase * 2.3);
        for (let j = 0; j <= radial; j++) {
          const v = j / radial;
          const r = innerR + (outerR - innerR) * v;
          const profile = Math.pow(Math.sin(v * Math.PI), 0.78);
          const crag = 1 + 0.12 * Math.sin(a * 29.0 + v * 7.5 + phase);
          const h = Math.max(-2, taper * profile * peakH * ridgeNoise * crag - 4);
          pos.push(Math.cos(a) * r, h, Math.sin(a) * r);
          tmp.copy(lowCol).lerp(highCol, Math.min(1, Math.max(0, v * 0.85 + h / (peakH * 1.1))));
          if (h > peakH * 0.48) tmp.lerp(rockCol, Math.min(0.45, (h - peakH * 0.48) / (peakH * 0.45)));
          cols.push(tmp.r, tmp.g, tmp.b);
        }
      }
      const stride = radial + 1;
      for (let i = 0; i < segs; i++) {
        for (let j = 0; j < radial; j++) {
          const a = i * stride + j;
          const b = a + 1;
          const c = (i + 1) * stride + j;
          const d = c + 1;
          idx.push(a, c, b, b, c, d);
        }
      }
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }),
      );
      mesh.receiveShadow = true;
      this.fallbackFoothills.add(mesh);
    };

    this.scene.add(this.fallbackFoothills);
    // Foreground forested foothills (rich Coimbatore emerald-olive, 2.0–3.2 km)
    makeRidge(2050, 3250, 360, '#2f5236', 0.4, Math.PI * 0.52, Math.PI * 1.32);
    // Main Western Ghats mountain range (deep blue-sage ridges, 2.75–4.55 km)
    makeRidge(2750, 4550, 680, '#36505e', 2.1, Math.PI * 0.36, Math.PI * 1.58);
    // Distant misty Palakkad Gap / Nilgiri peaks (muted atmospheric slate, 3.85–5.65 km)
    makeRidge(3850, 5650, 780, '#4c667c', 3.4, -Math.PI * 0.15, Math.PI * 2.1);
  }

  private buildRoads() {
    const nodeById = new Map(CAMPUS_NODES.map((n) => [n.id, n]));
    const roadMat = new THREE.MeshStandardMaterial({ color: '#5d6066', roughness: 0.95 });
    const pathMat = new THREE.MeshStandardMaterial({ color: '#c9b18c', roughness: 1 });
    for (const edge of CAMPUS_EDGES) {
      const a = nodeById.get(edge.a)!;
      const b = nodeById.get(edge.b)!;
      const isSpur = Boolean(a.placeId || b.placeId);
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const strip = new THREE.Mesh(
        new THREE.PlaneGeometry(len + (isSpur ? 4 : 7), isSpur ? 4 : 7.5),
        isSpur ? pathMat : roadMat,
      );
      strip.rotation.x = -Math.PI / 2;
      strip.rotation.z = -Math.atan2(b.z - a.z, b.x - a.x);
      strip.position.set((a.x + b.x) / 2, isSpur ? 0.05 : 0.04, (a.z + b.z) / 2);
      strip.receiveShadow = true;
      this.world.add(strip);
    }
    // Junction aprons so corners look paved, not pinched.
    for (const n of CAMPUS_NODES) {
      if (n.placeId) continue;
      const disc = new THREE.Mesh(new THREE.CircleGeometry(5.4, 24), roadMat);
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(n.x, 0.045, n.z);
      disc.receiveShadow = true;
      this.world.add(disc);
    }
  }

  private registerSelectable(obj: THREE.Object3D, placeId: string) {
    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) this.selectable.set(child, placeId);
    });
  }

  private buildPlace(place: Place) {
    const group = new THREE.Group();
    const [cx, cz] = place.position;
    group.position.set(cx, 0, cz);
    group.rotation.y = (-place.rotationDeg * Math.PI) / 180;
    const { width: w, depth: d } = place.footprint;

    if (place.form === 'ground') this.buildSportsGround(group, w, d);
    else if (place.form === 'pool') this.buildPool(group, w, d);
    else if (place.form === 'garden') this.buildGarden(group, w, d);
    else this.buildBuilding(group, place);

    const label = labelSprite(place.name);
    label.position.set(0, Math.max(place.height, 2) + 11, 0);
    group.add(label);
    this.world.add(group);
    this.registerSelectable(group, place.id);

    if (place.height >= 4 && place.form !== 'pool') {
      this.colliders.push(footprintAabb(cx, cz, w, d, place.rotationDeg));
    }
  }

  private roofMesh(place: Place, w: number, d: number, y: number): THREE.Mesh | null {
    const roofMat = new THREE.MeshStandardMaterial({ color: '#a8583c', roughness: 0.9 }); // terracotta
    if (place.roof === 'pitched') {
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1, 4.2, 4), roofMat);
      roof.scale.set(w / Math.SQRT2 + 1.2, 1, d / Math.SQRT2 + 1.2);
      roof.rotation.y = Math.PI / 4;
      roof.position.y = y + 2.1;
      roof.castShadow = true;
      return roof;
    }
    if (place.roof === 'barrel') {
      const geo = new THREE.CylinderGeometry(d / 2 + 1, d / 2 + 1, w + 2, 24, 1, false, 0, Math.PI);
      const roof = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
        color: '#b06a44', roughness: 0.85, side: THREE.DoubleSide,
      }));
      roof.rotation.z = Math.PI / 2; // cylinder axis -> X, half-shell faces up
      roof.scale.set(0.34, 1, 1); // flatten the barrel profile (local X maps to world Y)
      roof.position.y = y;
      roof.castShadow = true;
      return roof;
    }
    if (place.roof === 'flat') {
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(w + 2.4, 1.1, d + 2.4),
        new THREE.MeshStandardMaterial({ color: '#8a5a40', roughness: 0.95 }),
      );
      slab.position.y = y + 0.55;
      slab.castShadow = true;
      return slab;
    }
    return null;
  }

  private buildBuilding(group: THREE.Group, place: Place) {
    const { width: w, depth: d } = place.footprint;
    const h = place.height;
    const floors = Math.max(2, Math.round(h / 3.4));
    const cols = Math.max(5, Math.round(w / 6));
    const facade = new THREE.MeshStandardMaterial({
      map: facadeTexture(place.color, floors, cols),
      roughness: 0.9,
    });
    const sideFacade = new THREE.MeshStandardMaterial({
      map: facadeTexture(place.color, floors, Math.max(3, Math.round(d / 6))),
      roughness: 0.9,
    });
    const topMat = new THREE.MeshStandardMaterial({ color: '#9c7a58', roughness: 1 });
    const block = (bw: number, bh: number, bd: number, x: number, z: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), [
        sideFacade, sideFacade, topMat, topMat, facade, facade,
      ]);
      mesh.position.set(x, bh / 2, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      return mesh;
    };

    if (place.form === 'multi-wing') {
      block(w, h, d, 0, 0);
      // End wings stepping forward (south) give the academic blocks their plan.
      block(20, h - 2.5, d + 14, -w / 2 + 10, 6);
      block(20, h - 2.5, d + 14, w / 2 - 10, 6);
      // Central entrance tower.
      block(16, h + 3.5, 8, 0, d / 2 + 2);
    } else if (place.form === 'hall') {
      block(w, h, d, 0, 0);
      block(w * 0.4, h + 4, 10, 0, d / 2 + 3);
    } else {
      block(w, h, d, 0, 0);
      if (place.id === 'central-library') {
        // Library gets a distinct glazed front + steps.
        const glass = new THREE.Mesh(
          new THREE.BoxGeometry(w * 0.72, h * 0.62, 1.2),
          new THREE.MeshStandardMaterial({
            color: '#5f93ad', roughness: 0.25, metalness: 0.35,
            transparent: true, opacity: 0.88,
          }),
        );
        glass.position.set(0, h * 0.36, d / 2 + 0.7);
        group.add(glass);
      }
    }

    const roof = this.roofMesh(place, w, d, h);
    if (roof) group.add(roof);

    // Portico: slab on columns at the south entrance.
    const stone = new THREE.MeshStandardMaterial({ color: '#e8dcc4', roughness: 0.9 });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(20, 0.8, 7), stone);
    slab.position.set(0, 5.4, d / 2 + 4.5);
    slab.castShadow = true;
    group.add(slab);
    for (const dx of [-8.5, -2.9, 2.9, 8.5]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 5.4, 10), stone);
      col.position.set(dx, 2.7, d / 2 + 7.2);
      col.castShadow = true;
      group.add(col);
    }
    // Entrance steps.
    for (let i = 0; i < 3; i++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(16 - i * 2, 0.32, 1.4), stone);
      step.position.set(0, 0.16 + i * 0.3, d / 2 + 8.6 - i * 1.1);
      step.receiveShadow = true;
      group.add(step);
    }
  }

  private buildSportsGround(group: THREE.Group, w: number, d: number) {
    const field = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshStandardMaterial({ color: '#5d9c4e', roughness: 1 }),
    );
    field.rotation.x = -Math.PI / 2;
    field.position.y = 0.06;
    field.receiveShadow = true;
    group.add(field);
    // Running track (elliptical ring).
    const track = new THREE.Mesh(
      new THREE.RingGeometry(0.78, 1, 64),
      new THREE.MeshStandardMaterial({ color: '#b45a3e', roughness: 1 }),
    );
    track.rotation.x = -Math.PI / 2;
    track.scale.set(w / 2 - 4, d / 2 - 4, 1);
    track.position.y = 0.09;
    track.receiveShadow = true;
    group.add(track);
    const inner = new THREE.Mesh(
      new THREE.CircleGeometry(0.78, 64),
      new THREE.MeshStandardMaterial({ color: '#67a855', roughness: 1 }),
    );
    inner.rotation.x = -Math.PI / 2;
    inner.scale.set(w / 2 - 4, d / 2 - 4, 1);
    inner.position.y = 0.1;
    group.add(inner);
    // Pitch markings.
    const lineMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const line = (lw: number, ld: number, x: number, z: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(lw, ld), lineMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.12, z);
      group.add(m);
    };
    line(0.35, d * 0.52, 0, 0);
    line(w * 0.62, 0.35, 0, -d * 0.26);
    line(w * 0.62, 0.35, 0, d * 0.26);
    const circle = new THREE.Mesh(new THREE.RingGeometry(8.6, 9, 40), lineMat);
    circle.rotation.x = -Math.PI / 2;
    circle.position.y = 0.12;
    group.add(circle);
    // Goal posts.
    const postMat = new THREE.MeshStandardMaterial({ color: '#f2f2f2' });
    for (const gx of [-w * 0.31, w * 0.31]) {
      for (const gz of [-4, 4]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3, 8), postMat);
        post.position.set(gx, 1.5, gz);
        group.add(post);
      }
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 8, 8), postMat);
      bar.rotation.x = Math.PI / 2;
      bar.position.set(gx, 3, 0);
      group.add(bar);
    }
  }

  private buildPool(group: THREE.Group, w: number, d: number) {
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(w + 10, 0.5, d + 10),
      new THREE.MeshStandardMaterial({ color: '#d8cfc0', roughness: 1 }),
    );
    deck.position.y = 0.25;
    deck.receiveShadow = true;
    group.add(deck);
    const waterMat = new THREE.MeshStandardMaterial({
      color: '#2f9fd8', roughness: 0.15, metalness: 0.1,
      transparent: true, opacity: 0.92, emissive: '#0b4a6b', emissiveIntensity: 0.25,
    });
    this.waterMaterials.push(waterMat);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(w, d), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.55;
    group.add(water);
    // Lane lines.
    const laneMat = new THREE.MeshBasicMaterial({ color: '#eaf7ff' });
    for (let i = 1; i < 6; i++) {
      const lane = new THREE.Mesh(new THREE.PlaneGeometry(w - 2, 0.3), laneMat);
      lane.rotation.x = -Math.PI / 2;
      lane.position.set(0, 0.57, -d / 2 + (d / 6) * i);
      group.add(lane);
    }
    // Small changing-room block (exterior only).
    const hut = new THREE.Mesh(
      new THREE.BoxGeometry(18, 4.5, 8),
      new THREE.MeshStandardMaterial({ map: facadeTexture('#d9c29a', 1, 5), roughness: 0.9 }),
    );
    hut.position.set(-w / 2 + 4, 2.25, -d / 2 - 7);
    hut.castShadow = true;
    group.add(hut);
  }

  private buildGarden(group: THREE.Group, w: number, d: number) {
    const lawn = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshStandardMaterial({ color: '#6fae56', roughness: 1 }),
    );
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.y = 0.07;
    lawn.receiveShadow = true;
    group.add(lawn);
    const pathMat = new THREE.MeshStandardMaterial({ color: '#d9c9a8', roughness: 1 });
    for (const [pw, pd, x, z] of [
      [w, 3.4, 0, 0],
      [3.4, d, 0, 0],
    ] as const) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(pw, pd), pathMat);
      p.rotation.x = -Math.PI / 2;
      p.position.set(x, 0.09, z);
      p.receiveShadow = true;
      group.add(p);
    }
    // Flower beds.
    const bedColors = ['#d96a8a', '#e8a13c', '#c94f4f', '#9a6fc9'];
    bedColors.forEach((color, i) => {
      const bed = new THREE.Mesh(
        new THREE.CircleGeometry(5.5, 20),
        new THREE.MeshStandardMaterial({ color, roughness: 1 }),
      );
      bed.rotation.x = -Math.PI / 2;
      bed.position.set(i % 2 ? w / 4 : -w / 4, 0.1, i < 2 ? -d / 4 : d / 4);
      group.add(bed);
    });
    // Fountain.
    const basin = new THREE.Mesh(
      new THREE.CylinderGeometry(4.6, 5, 1, 24),
      new THREE.MeshStandardMaterial({ color: '#cfc4ae', roughness: 0.9 }),
    );
    basin.position.y = 0.5;
    basin.castShadow = true;
    group.add(basin);
    const waterMat = new THREE.MeshStandardMaterial({
      color: '#4db2e0', roughness: 0.15, transparent: true, opacity: 0.9,
      emissive: '#0b4a6b', emissiveIntensity: 0.2,
    });
    this.waterMaterials.push(waterMat);
    const water = new THREE.Mesh(new THREE.CircleGeometry(4.2, 24), waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.95;
    group.add(water);
    const spire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.6, 2.6, 10),
      new THREE.MeshStandardMaterial({ color: '#cfc4ae' }),
    );
    spire.position.y = 1.8;
    group.add(spire);
    // Benches.
    const benchMat = new THREE.MeshStandardMaterial({ color: '#8a5a40', roughness: 1 });
    for (const [x, z] of [[-14, 3], [14, 3], [-14, -3], [14, -3]] as const) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.5, 0.9), benchMat);
      bench.position.set(x, 0.45, z);
      bench.castShadow = true;
      group.add(bench);
    }
  }

  private buildTrees() {
    const rand = mulberry32(987654);
    const positions: { x: number; z: number; s: number }[] = [];
    const blocked = PLACES.map((p) =>
      footprintAabb(p.position[0], p.position[1], p.footprint.width + 14, p.footprint.depth + 14, p.rotationDeg),
    );
    const nodePts = CAMPUS_NODES;
    let attempts = 0;
    while (positions.length < 520 && attempts < 6000) {
      attempts++;
      const x = -300 + rand() * 660;
      const z = -210 + rand() * 420;
      if (blocked.some((b) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ)) continue;
      if (nodePts.some((n) => Math.hypot(n.x - x, n.z - z) < 9)) continue;
      positions.push({ x, z, s: 0.75 + rand() * 0.9 });
    }
    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.34, 3.2, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#6d4a32', roughness: 1 });
    const canopyGeo = new THREE.IcosahedronGeometry(2.5, 1);
    const canopyMat = new THREE.MeshStandardMaterial({ color: '#4e8a42', roughness: 1, flatShading: true });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, positions.length);
    const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, positions.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const color = new THREE.Color();
    positions.forEach((p, i) => {
      const y = this.terrainHeight(p.x, p.z);
      m.compose(new THREE.Vector3(p.x, y + 1.6 * p.s, p.z), q, new THREE.Vector3(p.s, p.s, p.s));
      trunks.setMatrixAt(i, m);
      m.compose(
        new THREE.Vector3(p.x, y + (3.2 + 1.9) * p.s, p.z),
        q,
        new THREE.Vector3(p.s, p.s * (0.85 + (i % 5) * 0.07), p.s),
      );
      canopies.setMatrixAt(i, m);
      color.setHSL(0.29 + (i % 7) * 0.008, 0.45, 0.3 + (i % 5) * 0.03);
      canopies.setColorAt(i, color);
    });
    trunks.castShadow = true;
    canopies.castShadow = true;
    this.world.add(trunks, canopies);
  }

  private buildLamps() {
    this.lampMaterial = new THREE.MeshStandardMaterial({
      color: '#fff3cf', emissive: '#ffca6a', emissiveIntensity: 0.15,
    });
    const poleMat = new THREE.MeshStandardMaterial({ color: '#3d454c', roughness: 0.7 });
    for (const n of CAMPUS_NODES) {
      if (n.placeId) continue;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 5.6, 8), poleMat);
      pole.position.set(n.x + 4.6, 2.8, n.z + 4.6);
      pole.castShadow = true;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), this.lampMaterial);
      bulb.position.set(n.x + 4.6, 5.8, n.z + 4.6);
      this.world.add(pole, bulb);
    }
  }

  // ------------------------------------------------------------------ API
  setLighting(lighting: Lighting) {
    this.applyLighting(lighting);
  }

  private applyLighting(lighting: Lighting) {
    const id: EnvironmentPresetId = lighting === 'day' ? 'midday' : lighting;
    this.environment = id;
    const p = ENVIRONMENT_PRESETS[id];
    this.scene.background = new THREE.Color(p.sky);
    if (this.skyDome) {
      const mat = this.skyDome.material as THREE.MeshBasicMaterial;
      mat.color.set(id === 'night' ? '#16283f' : id === 'rain' || id === 'overcast' ? '#aeb8bc' : p.sky);
    }
    this.cloudGroup.visible = p.cloudOpacity > 0.2;
    this.cloudGroup.children.forEach((c) => {
      const m = (c as THREE.Sprite).material as THREE.SpriteMaterial;
      m.opacity = Math.min(0.9, p.cloudOpacity * 0.85);
      m.color.set(id === 'night' ? '#33465e' : '#ffffff');
    });
    const fog = this.scene.fog as THREE.Fog;
    fog.color.set(p.fog);
    fog.near = this.osm ? p.fogNear : p.fogNear * 0.45;
    fog.far = this.osm ? p.fogFar : p.fogFar * 0.45;
    const sun = sunPosition(p, this.osm ? 1500 : 460);
    this.sun.position.set(sun.x, sun.y, sun.z);
    this.sun.color.set(p.sunColor);
    this.sun.intensity = p.sunIntensity;
    this.sun.castShadow = id !== 'night' && this.quality !== 'low';
    this.hemi.intensity = p.hemisphereIntensity;
    this.lampMaterial.emissiveIntensity = p.lampIntensity;
    this.renderer.toneMappingExposure = p.exposure;
    if (this.starField) {
      this.starField.visible = p.stars > 0;
      (this.starField.material as THREE.PointsMaterial).opacity = p.stars;
    }
    if (this.rainField) this.rainField.visible = p.rain;
    // Lit windows: facade/glass materials carry the 'lit-window' name or a
    // facade texture; warm emissive scales with the preset.
    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial;
        if (std.name === 'lit-window' || std.name === 'facade-windows') {
          std.emissive.set('#ffca6a');
          if (std.name === 'facade-windows' && std.map && !std.emissiveMap) std.emissiveMap = std.map;
          std.emissiveIntensity = p.windowGlow * (std.name === 'lit-window' ? 0.9 : 0.42);
        }
      }
    });
  }

  setMode(mode: CameraMode) {
    if (this.mode === mode) return;
    this.mode = mode;
    this.keys.clear();
    this.driveHoldInput = {};
    this.car.visible = false;
    this.vehicleRig.group.visible = mode === 'drive';
    this.avatar.group.visible = mode === 'walk' && this.walkCamMode !== 'first-person';
    if (mode === 'walk' || mode === 'drive') {
      this.tween = null;
    }
    if (mode === 'drive') {
      const near = this.osm ? nearestRoadPoint({ x: this.player.x, z: this.player.z }, this.osm.roads, true) : null;
      if (near && near.dist < 60) this.placeCarOnRoad(near.point.x, near.point.z);
      else this.resetDrive();
      this.driveOrbitOffset = 0;
      this.driveCamYaw = this.carHeading;
      // Snap camera straight behind the vehicle instead of lerping down from aerial altitude.
      const rig = computeDriveCameraRig(this.vehicleState, this.driveCamMode, 0);
      this.camera.position.set(
        rig.pos.x,
        Math.max(this.getGroundHeight(rig.pos.x, rig.pos.z) + 0.9, rig.pos.y),
        rig.pos.z,
      );
      this.camera.lookAt(rig.look.x, rig.look.y, rig.look.z);
    }
    if (mode === 'walk') {
      this.vehicleState.speedMps = 0;
      this.carSpeed = 0;
      // Snap camera straight onto the avatar rig on entry.
      const gy = this.getGroundHeight(this.player.x, this.player.z);
      this.player.y = gy + EYE_HEIGHT;
      const rig = computeWalkCameraRig(this.player, this.yaw, this.pitch, this.walkCamMode, EYE_HEIGHT);
      this.camera.position.set(rig.pos.x, Math.max(gy + 0.9, rig.pos.y), rig.pos.z);
      this.camera.lookAt(rig.look.x, rig.look.y, rig.look.z);
    }
    this.callbacks.onModeChange(mode);
    this.emitTelemetry(true);
  }

  private buildAmbientBirds() {
    this.birdsGroup.name = 'ambient-birds';
    const mat = new THREE.MeshBasicMaterial({ color: 0x1e293b, side: THREE.DoubleSide });
    for (let i = 0; i < 8; i++) {
      const bird = new THREE.Group();
      const left = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0), new THREE.Vector3(-0.7, 0.12, 0.35), new THREE.Vector3(-0.35, 0, -0.25),
      ]), mat);
      const right = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.7, 0.12, 0.35), new THREE.Vector3(0.35, 0, -0.25),
      ]), mat);
      bird.add(left, right);
      bird.userData = { angle: (i / 8) * Math.PI * 2, radius: 130 + (i % 3) * 55, height: 68 + (i % 4) * 12, speed: 0.11 + (i % 3) * 0.03 };
      this.birdsGroup.add(bird);
    }
    this.scene.add(this.birdsGroup);
  }

  setWalkCameraMode(next: WalkCameraMode) {
    this.walkCamMode = next;
    this.avatar.group.visible = this.mode === 'walk' && next !== 'first-person';
    this.emitTelemetry(true);
  }
  cycleWalkCamera() {
    const idx = WALK_CAM_ORDER.indexOf(this.walkCamMode);
    this.setWalkCameraMode(WALK_CAM_ORDER[(idx + 1) % WALK_CAM_ORDER.length]);
  }
  setDriveCameraMode(next: DriveCameraMode) {
    this.driveCamMode = next;
    this.driveOrbitOffset = 0;
    this.emitTelemetry(true);
  }
  cycleDriveCamera() {
    const idx = DRIVE_CAM_ORDER.indexOf(this.driveCamMode);
    this.setDriveCameraMode(DRIVE_CAM_ORDER[(idx + 1) % DRIVE_CAM_ORDER.length]);
  }
  setVehicleType(next: VehicleType) {
    if (this.vehicleType === next) return;
    this.vehicleType = next;
    this.scene.remove(this.vehicleRig.group);
    this.vehicleRig.dispose();
    this.vehicleRig = buildVehicleRig(next);
    this.vehicleRig.group.visible = this.mode === 'drive';
    this.scene.add(this.vehicleRig.group);
    this.vehicleState = {
      ...this.vehicleState,
      type: next,
      speedMps: Math.min(this.vehicleState.speedMps, VEHICLE_SPECS[next].maxSpeedKmh / 3.6),
    };
    this.syncCarMesh();
    this.emitTelemetry(true);
  }
  setDriveGear(gear: DriveGear) {
    this.vehicleState.gear = gear;
    if (gear === 'P') this.vehicleState.speedMps = 0;
    this.emitTelemetry(true);
  }
  setDriveInput(input: Partial<VehicleInput>) {
    this.driveHoldInput = { ...this.driveHoldInput, ...input };
  }
  setDriveAutoFollow(enabled: boolean) {
    this.driveAutoFollow = enabled;
    this.driveAutoIndex = 0;
    this.emitTelemetry(true);
  }
  setSimPaused(paused: boolean) {
    this.simPaused = paused;
    this.emitTelemetry(true);
  }
  skipCinematicIntro() {
    this.tween = null;
  }
  triggerCinematicIntro() {
    if (this.mode !== 'aerial') return;
    const target = this.orbitTarget.clone();
    this.tween = {
      t: 0, dur: 2.0,
      fromT: new THREE.Vector3(target.x + 65, target.y, target.z + 120),
      toT: target,
      fromR: Math.max(460, Math.min(760, this.radius * 1.18)),
      toR: this.radius,
      fromAz: this.azimuth - 0.35,
      toAz: this.azimuth,
    };
  }
  getSimulationTelemetry(): SimulationTelemetry {
    const spec = VEHICLE_SPECS[this.vehicleType];
    const px = this.mode === 'drive' ? this.vehicleState.x : this.player.x;
    const pz = this.mode === 'drive' ? this.vehicleState.z : this.player.z;
    const nearest = this.findNearestBuilding(px, pz, 45);
    const heading = this.mode === 'drive' ? this.vehicleState.headingRad : this.yaw;
    return {
      mode: this.mode,
      walkCamMode: this.walkCamMode,
      walkState: this.walkState,
      driveCamMode: this.driveCamMode,
      vehicleType: this.vehicleType,
      speedKmh: Math.round(Math.abs(this.vehicleState.speedMps) * 3.6 * 10) / 10,
      gear: this.vehicleState.gear,
      steerAngleDeg: Math.round((this.vehicleState.steerAngleRad * 180) / Math.PI),
      batteryPct: Math.round(this.vehicleState.batteryPct),
      isElectric: spec.isElectric,
      headingDeg: ((heading * 180) / Math.PI + 360) % 360,
      paused: this.simPaused,
      autoFollow: this.driveAutoFollow,
      distanceKm: Math.round(this.vehicleState.distanceKm * 100) / 100,
      nearestBuilding: nearest,
    };
  }
  private findNearestBuilding(x: number, z: number, maxDist: number) {
    if (!this.osm) return null;
    let best: { id: string; name: string; distanceM: number } | null = null;
    for (const p of this.osm.places) {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d <= maxDist && (!best || d < best.distanceM)) {
        best = { id: p.id, name: p.name, distanceM: Math.round(d) };
      }
    }
    return best;
  }
  private emitTelemetry(force = false) {
    if (!this.callbacks.onTelemetry) return;
    const now = performance.now();
    if (!force && now - this.lastTelemetryAt < 90) return;
    this.lastTelemetryAt = now;
    this.callbacks.onTelemetry(this.getSimulationTelemetry());
  }

  resetWalk() {
    this.player.set(this.spawn[0], EYE_HEIGHT, this.spawn[1]);
    this.yaw = 0;
    this.pitch = -0.04;
    this.velocityY = 0;
    this.grounded = true;
  }

  /** Put the car on the nearest drivable road, aligned with its direction. */
  private placeCarOnRoad(x: number, z: number) {
    if (!this.osm) {
      this.carPos.set(x, 0, z);
      this.carHeading = 0;
      this.carSpeed = 0;
      return;
    }
    let best: { dist: number; px: number; pz: number; heading: number } | null = null;
    for (const road of this.osm.roads) {
      if (!road.drivable) continue;
      for (let i = 0; i < road.points.length - 1; i++) {
        const a = road.points[i];
        const b = road.points[i + 1];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const lenSq = dx * dx + dz * dz;
        if (!lenSq) continue;
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / lenSq));
        const px = a.x + dx * t;
        const pz = a.z + dz * t;
        const dist = Math.hypot(x - px, z - pz);
        if (!best || dist < best.dist) {
          best = { dist, px, pz, heading: Math.atan2(-dx, -dz) };
        }
      }
    }
    if (best) {
      this.carPos.set(best.px, 0, best.pz);
      this.carHeading = best.heading;
    }
    this.carSpeed = 0;
    this.syncCarMesh();
  }

  resetDrive() {
    this.placeCarOnRoad(this.spawn[0], this.spawn[1]);
    this.driveCamYaw = this.carHeading;
  }

  private syncCarMesh() {
    this.car.position.copy(this.carPos);
    this.car.rotation.y = this.carHeading;
    this.vehicleState.x = this.carPos.x;
    this.vehicleState.y = this.carPos.y;
    this.vehicleState.z = this.carPos.z;
    this.vehicleState.headingRad = this.carHeading;
    this.vehicleRig.sync(
      this.vehicleState,
      this.environment === 'night' || this.environment === 'sunset' || this.environment === 'golden',
    );
  }

  /**
   * Swap the schematic world for real OpenStreetMap geometry.
   * Schematic remains the offline fallback until this is called.
   */
  setOsmData(data: OsmData) {
    this.osm = data;
    this.fallbackFoothills.visible = false;
    this.scene.remove(this.world);
    this.world.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.geometry.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((mat) => mat.dispose());
      }
    });
    const built = buildOsmWorld(data, this.isSmall);
    this.world = built.group;
    this.scene.add(this.world);
    this.osmLayers = built.layers;
    // Signature scenery + seeded campus life on the real geography.
    this.heroLayer = buildHeroLayer(data);
    this.world.add(this.heroLayer.group);
    this.world.add(buildLandmarkLayer(data));
    this.structureLayer = buildStructureLayer(data, this.isSmall);
    this.world.add(this.structureLayer.group);
    // Optional progressive GLB override hook (pipeline/ -> public/models/manifest.json)
    void loadEnabledGlbModels(this.world);
    // Authorized unified campus.glb (Draco-compressed real elevation + 8,395 trees + 289 lamps + walk_graph)
    if (!this.authorized) {
      this.scene.add(this.labelOverlay);
      void loadAuthorizedWorld(this.quality, data.railways).then((handle) => {
        if (!handle || this.disposed) {
          handle?.dispose();
          return;
        }
        this.authorized = handle;
        this.scene.add(handle.group);
        // Hide fallback procedural campus cleanly — zero duplicate buildings/roads/trees!
        this.world.visible = false;
        // Move OSM labels onto overlay snapped to real undulating terrain heights
        this.labelOverlay.clear();
        for (const l of this.osmLabels) {
          const gy = handle.getGroundHeight(l.x, l.z);
          l.sprite.position.set(l.x, gy + 24, l.z);
          this.labelOverlay.add(l.sprite);
        }
        handle.setEcoVisible(this.ecoVisible);
        handle.setQuality(this.quality);
        if (!this.cinematicDone && this.mode === 'aerial') {
          this.cinematicDone = true;
          this.triggerCinematicIntro();
        }
      });
    }
    this.rebuildLife();
    this.applyLayerToggles();
    this.osmBuildingMesh = built.buildingMesh;
    this.osmFaceRanges = built.faceRanges;
    this.osmLabels = built.labels;
    this.lampMaterial = built.lampMaterial;
    this.waterMaterials = [built.waterMaterial];
    this.selectable.clear();
    this.colliders = [];
    this.bounds = data.bounds;
    this.setRoute(null);
    if (this.highlight) {
      this.scene.remove(this.highlight);
      this.highlight = null;
    }
    // Spawn on the drivable road nearest the campus centre, facing cleanly down the road tangent.
    const near = nearestRoadPoint({ x: 0, z: 0 }, data.roads, true);
    if (near) {
      this.spawn = [near.point.x, near.point.z];
      const pts = near.road.points;
      if (pts.length >= 2) {
        let bestIdx = 0, bestD = Infinity;
        for (let i = 0; i < pts.length - 1; i++) {
          const mx = (pts[i].x + pts[i + 1].x) / 2;
          const mz = (pts[i].z + pts[i + 1].z) / 2;
          const d = Math.hypot(mx - near.point.x, mz - near.point.z);
          if (d < bestD) { bestD = d; bestIdx = i; }
        }
        const dx = pts[bestIdx + 1].x - pts[bestIdx].x;
        const dz = pts[bestIdx + 1].z - pts[bestIdx].z;
        this.yaw = Math.atan2(-dx, -dz);
      }
    }
    this.player.set(this.spawn[0], EYE_HEIGHT, this.spawn[1]);
    this.placeCarOnRoad(this.spawn[0], this.spawn[1]);
    // Panoramic architectural-miniature framing showing core campus + distant Western Ghats
    const view = campusOverview(data.campusBoundary?.polygon ?? data.buildings.flatMap(b=>b.polygon),this.camera.aspect,.66,.86);
    this.orbitTarget.set(view.x, 0, view.z);
    // Start at a readable architectural scale; Home fits the entire campus prominently.
    this.radius = Math.min(view.radius, this.isSmall ? 920 : 1060);
    this.polar = view.polar;
    this.azimuth = view.azimuth;
    this.tween = null;
    (this.scene.fog as THREE.Fog).near = 2350;
    (this.scene.fog as THREE.Fog).far = 7600;
    const sc = this.sun.shadow.camera;
    sc.left = -1150; sc.right = 1150; sc.top = 1150; sc.bottom = -1150; sc.far = 2600;
    sc.updateProjectionMatrix();
    this.applyLighting(this.environment);
  }

  get bookmarks(): Bookmark[] {
    return this.heroLayer?.bookmarks ?? [];
  }

  get ab1BuildingId(): string | null {
    return this.heroLayer?.ab1?.id ?? null;
  }

  focusBookmark(bookmark: Bookmark) {
    if (this.mode !== 'aerial') this.setMode('aerial');
    this.polar = bookmark.polar;
    this.tween = {
      t: 0,
      dur: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.01 : 1.5,
      fromT: this.orbitTarget.clone(),
      toT: new THREE.Vector3(bookmark.target.x, 6, bookmark.target.z),
      fromR: this.radius,
      toR: bookmark.radius,
      fromAz: this.azimuth,
      toAz: bookmark.azimuth,
    };
  }

  setQuality(tier: QualityTier) {
    this.quality = tier;
    this.qualityController = createQualityController(tier);
    this.authorized?.setQuality(tier);
    const dpr = window.devicePixelRatio || 1;
    const maxDpr = this.isSmall ? 2 : tier === 'ultra' ? 3 : 2.5;
    this.renderer.setPixelRatio(
      tier === 'low' ? 1
        : tier === 'medium' ? Math.min(dpr, this.isSmall ? 1.5 : 2)
        : Math.min(dpr, maxDpr),
    );
    const prevShadows = this.renderer.shadowMap.enabled;
    const nextShadows = tier !== 'low';
    this.renderer.shadowMap.enabled = nextShadows;
    const shadowSize = tier === 'ultra' ? (this.isSmall ? 2048 : 4096) : tier === 'high' ? 2048 : tier === 'medium' ? 1024 : 512;
    if (this.sun.shadow.mapSize.x !== shadowSize) {
      this.sun.shadow.mapSize.set(shadowSize, shadowSize);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    this.sun.castShadow = nextShadows && this.environment !== 'night';
    if (prevShadows !== nextShadows) {
      this.scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => { m.needsUpdate = true; });
        }
      });
    }
    this.resize();
  }

  setNpcDensity(density: number) {
    this.npcDensity = THREE.MathUtils.clamp(density, 0, 2);
    this.rebuildLife();
    this.applyLayerToggles();
  }

  setLayerToggles(toggles: LayerToggles) {
    this.layerToggles = toggles;
    this.applyLayerToggles();
  }

  private applyLayerToggles() {
    if (this.osmLayers) this.osmLayers.trees.visible = this.layerToggles.trees;
    if (this.heroLayer) {
      this.heroLayer.layers.railway.visible = this.layerToggles.railway;
      this.heroLayer.layers.life.visible = this.layerToggles.life && this.npcDensity > 0;
    }
    if (!this.layerToggles.labels) {
      for (const l of this.osmLabels) l.sprite.visible = false;
    }
  }

  private rebuildLife() {
    if (!this.osm || !this.heroLayer) return;
    if (this.lifeLayer) {
      this.heroLayer.layers.life.remove(this.lifeLayer.group);
      this.lifeLayer.dispose();
      this.lifeLayer = null;
      this.sim = null;
    }
    if (this.npcDensity <= 0) return;
    const base = this.isSmall ? 0.65 : 1;
    this.sim = createSimulation(this.osm.roads, {
      seed: 20261224,
      students: Math.round(38 * base * this.npcDensity),
      vehicles: Math.round(15 * base * this.npcDensity),
    });
    this.lifeLayer = new LifeLayer(this.sim);
    this.heroLayer.layers.life.add(this.lifeLayer.group);
  }

  get hasOsmData() {
    return this.osm !== null;
  }

  /** Fly the aerial camera to any local point (real directory entries). */
  focusPoint(x: number, z: number, radius = 190) {
    if (this.mode !== 'aerial') this.setMode('aerial');
    this.tween = {
      t: 0,
      dur: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.01 : 1.25,
      fromT: this.orbitTarget.clone(),
      toT: new THREE.Vector3(x, 4, z),
      fromR: this.radius,
      toR: radius,
      fromAz: this.azimuth,
      toAz: this.azimuth,
    };
  }

  setSelectedPoint(x: number, z: number, r = 26) {
    if (this.highlight) {
      this.scene.remove(this.highlight);
      this.highlight.geometry.dispose();
      this.highlight = null;
    }
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.94, 1, 48),
      new THREE.MeshBasicMaterial({ color: '#ffb703', transparent: true, opacity: 0.95, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.scale.set(r, r, 1);
    ring.position.set(x, this.getGroundHeight(x, z) + 0.35, z);
    this.highlight = ring;
    this.scene.add(ring);
  }

  jump() {
    if (this.mode === 'walk' && this.grounded) {
      this.velocityY = JUMP_VELOCITY;
      this.grounded = false;
    }
  }

  setTouchMove(x: number, y: number, sprint: boolean) {
    this.touchMove = { x, y };
    this.touchSprint = sprint;
  }

  focusPlace(place: Place) {
    if (this.mode === 'walk') this.setMode('aerial');
    const [x, z] = place.position;
    const dist = Math.max(place.footprint.width, place.footprint.depth);
    this.tween = {
      t: 0,
      dur: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.01 : 1.25,
      fromT: this.orbitTarget.clone(),
      toT: new THREE.Vector3(x, Math.min(place.height / 2, 8), z),
      fromR: this.radius,
      toR: THREE.MathUtils.clamp(dist * 1.9, 85, 230),
      fromAz: this.azimuth,
      toAz: this.azimuth,
    };
    this.setSelected(place.id);
  }

  setSelected(placeId: string | null) {
    if (this.highlight) {
      this.scene.remove(this.highlight);
      this.highlight.geometry.dispose();
      this.highlight = null;
    }
    if (!placeId) return;
    const place = PLACES.find((p) => p.id === placeId);
    if (!place) return;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.94, 1, 48),
      new THREE.MeshBasicMaterial({ color: '#ffb703', transparent: true, opacity: 0.95, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    const r = Math.max(place.footprint.width, place.footprint.depth) / 2 + 7;
    ring.scale.set(r, r, 1);
    ring.position.set(place.position[0], this.getGroundHeight(place.position[0], place.position[1]) + 0.35, place.position[1]);
    this.highlight = ring;
    this.scene.add(ring);
  }

  setRoute(points: [number, number][] | null) {
    this.routeRawPoints = points ? points.slice() : [];
    this.driveAutoIndex = 0;
    if (this.routeGroup) {
      this.scene.remove(this.routeGroup);
      this.routeGroup = null;
      this.routePulse = null;
      this.routeCurve = null;
    }
    if (!points || points.length < 2) return;
    const group = new THREE.Group();
    const curvePoints = points.map(([x, z]) => new THREE.Vector3(x, this.getGroundHeight(x, z) + 0.7, z));
    this.routeCurve = new THREE.CatmullRomCurve3(curvePoints, false, 'catmullrom', 0.08);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(this.routeCurve, Math.max(24, points.length * 10), 0.55, 8),
      new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#0284c7',
        emissiveIntensity: 0.72,
        roughness: 0.25,
      }),
    );
    group.add(tube);
    const marker = (p: THREE.Vector3, color: string) => {
      const s = new THREE.Mesh(
        new THREE.SphereGeometry(1.5, 18, 14),
        new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.5 }),
      );
      s.position.copy(p).setY(2.2);
      s.castShadow = true;
      group.add(s);
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 2.2, 8),
        new THREE.MeshStandardMaterial({ color: '#333333' }),
      );
      pole.position.copy(p).setY(1.1);
      group.add(pole);
    };
    marker(curvePoints[0], '#2e9e5b'); // start green
    marker(curvePoints[curvePoints.length - 1], '#d64545'); // destination red
    this.routePulse = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 16, 12),
      new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    );
    group.add(this.routePulse);
    this.routeGroup = group;
    this.scene.add(group);
  }

  getPlayerPosition(): { x: number; z: number; headingDeg: number } {
    if (this.mode === 'drive') {
      return {
        x: this.carPos.x,
        z: this.carPos.z,
        headingDeg: ((this.carHeading * 180) / Math.PI + 360) % 360,
      };
    }
    return {
      x: this.player.x,
      z: this.player.z,
      headingDeg: ((this.yaw * 180) / Math.PI + 360) % 360,
    };
  }

  /** Experimental WebXR: VR ground-level viewpoint and AR tabletop placement. */
  async enterImmersive(mode: ImmersiveMode, onEnd: () => void): Promise<void> {
    if (!this.osm || !navigator.xr || this.xrSession || this.xrStarting)
      throw new Error('Immersive mode needs a ready 3D map and supported device.');
    this.xrStarting = true;
    let session: XRSession;
    try {
      session = await navigator.xr.requestSession(mode, mode === 'immersive-ar'
        ? { requiredFeatures: ['hit-test'], optionalFeatures: ['local-floor'] }
        : { requiredFeatures: ['local-floor'] });
    } finally { this.xrStarting = false; }
    if (this.disposed || !this.osm) { await session.end(); return; }
    this.xrSession = session;
    cancelAnimationFrame(this.raf);
    this.renderer.xr.enabled = true;
    this.renderer.xr.setReferenceSpaceType(mode === 'immersive-ar' ? 'local' : 'local-floor');
    const xrCamera = new THREE.PerspectiveCamera(65,1,.02,mode==='immersive-ar'?30:12000);
    const rig = new THREE.Group();
    const arScene = new THREE.Scene();
    const tabletop = mode==='immersive-ar' ? createTabletop(this.osm) : null;
    this.xrTabletop = tabletop;
    this.xrTabletopBaseScale = tabletop ? tabletop.scale.x : 1;
    this.xrTabletopScaleFactor = 1;
    this.xrTabletopYawDeg = 0;
    this.xrRig = mode === 'immersive-vr' ? rig : null;
    this.xrLandmarkIdx = 0;
    let hitSource: XRHitTestSource | undefined;
    let hasHit = false, placed = false, ended = false;
    this.xrResetPlacement = () => {
      if (!tabletop) return;
      placed = false;
      tabletop.visible = false;
      this.xrTabletopScaleFactor = 1;
      this.xrTabletopYawDeg = 0;
      tabletop.rotation.y = 0;
      tabletop.scale.setScalar(this.xrTabletopBaseScale);
    };
    const reticle = new THREE.Mesh(new THREE.RingGeometry(.055,.074,32).rotateX(-Math.PI/2),
      new THREE.MeshBasicMaterial({color:0x38bdf8,side:THREE.DoubleSide}));
    reticle.visible=false;
    const select = () => {
      if(tabletop && hasHit && !placed) {
        tabletop.position.copy(reticle.position);
        tabletop.visible=true; placed=true; reticle.visible=false;
      }
    };
    if(tabletop) {
      arScene.add(tabletop,reticle,new THREE.HemisphereLight(0xffffff,0x708060,2.3));
      const light=new THREE.DirectionalLight(0xffffff,2); light.position.set(1,3,2); arScene.add(light);
      session.addEventListener('select',select);
    } else {
      rig.position.set(this.spawn[0],0,this.spawn[1]); rig.add(xrCamera); this.scene.add(rig);
    }
    const cleanup = () => {
      if(ended) return; ended=true;
      this.renderer.setAnimationLoop(null); this.renderer.xr.enabled=false; this.xrSession=null;
      this.xrTabletop=null; this.xrRig=null; this.xrResetPlacement=null;
      session.removeEventListener('select',select);
      hitSource?.cancel(); rig.removeFromParent();
      arScene.traverse(o=>{ if(o instanceof THREE.Mesh || o instanceof THREE.Line) {
        o.geometry.dispose(); const ms=Array.isArray(o.material)?o.material:[o.material]; ms.forEach(m=>m.dispose());
      }});
      if(!tabletop) { reticle.geometry.dispose(); reticle.material.dispose(); }
      if(!this.disposed) { this.resize(); this.raf=requestAnimationFrame(this.loop); }
      onEnd();
    };
    session.addEventListener('end',cleanup,{once:true});
    try {
      await this.renderer.xr.setSession(session);
      if(tabletop) {
        const viewer=await session.requestReferenceSpace('viewer');
        hitSource=await session.requestHitTestSource!({space:viewer});
      }
      if(ended) return;
      this.renderer.setAnimationLoop((_time,frame)=>{
        if(ended) return;
        if(tabletop) {
          if(!placed && frame && hitSource) {
            const ref=this.renderer.xr.getReferenceSpace();
            const hit=frame.getHitTestResults(hitSource)[0];
            const pose=ref && hit?.getPose(ref);
            hasHit=!!pose && Math.abs(pose.transform.matrix[5])>.85;
            reticle.visible=hasHit;
            if(pose && hasHit) reticle.position.set(pose.transform.position.x,pose.transform.position.y,pose.transform.position.z);
          }
          this.renderer.render(arScene,xrCamera);
        } else {
          this.renderer.render(this.scene,xrCamera);
        }
      });
    } catch(error) { try { await session.end(); } finally { cleanup(); } throw error; }
  }

  setImmersiveTransform(deltaYawDeg: number, scaleDelta: number): { yawDeg: number; scale: number } | null {
    if (!this.xrTabletop) return null;
    this.xrTabletopYawDeg = wrapYawDeg(this.xrTabletopYawDeg + deltaYawDeg);
    this.xrTabletopScaleFactor = clampTabletopScale(this.xrTabletopScaleFactor + scaleDelta);
    this.xrTabletop.rotation.y = (this.xrTabletopYawDeg * Math.PI) / 180;
    this.xrTabletop.scale.setScalar(this.xrTabletopBaseScale * this.xrTabletopScaleFactor);
    return { yawDeg: this.xrTabletopYawDeg, scale: this.xrTabletopScaleFactor };
  }

  resetImmersivePlacement(): void { this.xrResetPlacement?.(); }

  stepVrLandmark(delta: number): string | null {
    if (!this.xrRig) return null;
    this.xrLandmarkIdx = stepLandmarkIndex(this.xrLandmarkIdx, delta);
    const lm = VR_LANDMARKS[this.xrLandmarkIdx];
    this.xrRig.position.set(lm.x, this.getGroundHeight(lm.x, lm.z), lm.z);
    return lm.label;
  }

  async exitImmersive(): Promise<void> { await this.xrSession?.end(); }

  getGroundHeight(x: number, z: number): number {
    return this.authorized ? this.authorized.getGroundHeight(x, z) : 0;
  }

  isAuthorizedLoaded(): boolean { return this.authorized !== null; }

  setLivingConfig(cfg: Partial<LivingConfig>): void {
    this.authorized?.setLivingConfig(cfg);
    if (typeof cfg.windEnabled === 'boolean') this.windEnabled = cfg.windEnabled;
  }

  setEcoVisible(visible: boolean): void {
    this.ecoVisible = visible;
    this.authorized?.setEcoVisible(visible);
  }

  setTrainEnabled(enabled: boolean): void { this.trainEnabled = enabled; }

  setWindEnabled(enabled: boolean): void { this.windEnabled = enabled; }

  /** Compact four-direction movement control across Aerial, Walk, and Drive modes. */
  moveFourWay(dx: number, dy: number): void {
    if (this.mode === 'aerial') {
      const step = Math.max(24, this.radius * 0.14);
      const fwdX = -Math.sin(this.azimuth), fwdZ = -Math.cos(this.azimuth);
      const rgtX = Math.cos(this.azimuth), rgtZ = -Math.sin(this.azimuth);
      const nx = this.orbitTarget.x + (fwdX * -dy + rgtX * dx) * step;
      const nz = this.orbitTarget.z + (fwdZ * -dy + rgtZ * dx) * step;
      this.orbitTarget.x = THREE.MathUtils.clamp(nx, this.bounds.minX - 200, this.bounds.maxX + 200);
      this.orbitTarget.z = THREE.MathUtils.clamp(nz, this.bounds.minZ - 200, this.bounds.maxZ + 200);
      return;
    }
    if (this.mode === 'walk') {
      const step = 8.0;
      const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
      this.player.x += (-sin * -dy + cos * dx) * step;
      this.player.z += (-cos * -dy - sin * dx) * step;
      if (this.osm) {
        const res = resolvePolygonCollisions({ x: this.player.x, z: this.player.z, radius: 0.45 }, this.osm.buildings, this.bounds);
        this.player.x = res.x;
        this.player.z = res.z;
      }
      this.player.y = this.getGroundHeight(this.player.x, this.player.z) + EYE_HEIGHT;
      return;
    }
    // Drive mode: pulse velocity or steering cleanly
    this.carSpeed = THREE.MathUtils.clamp(this.carSpeed + -dy * 6.0, -6, 20);
    this.carHeading -= dx * 0.22;
  }

  getTrainDistanceToPlayer(): number {
    const p = this.getPlayerPosition();
    return this.authorized ? this.authorized.getTrainDistanceTo(p.x, p.z) : 300;
  }

  dispose() {
    this.disposed = true;
    this.avatar.dispose();
    this.vehicleRig.dispose();
    this.authorized?.dispose();
    this.authorized = null;
    void this.exitImmersive().catch(()=>{});
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.resize);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.renderer.dispose();
    this.container.removeChild(this.renderer.domElement);
  }

  // ---------------------------------------------------------------- input
  private resize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const f = orthoFrustum(this.radius, w / h);
    this.orthoCamera.left = f.left;
    this.orthoCamera.right = f.right;
    this.orthoCamera.top = f.top;
    this.orthoCamera.bottom = f.bottom;
    this.orthoCamera.updateProjectionMatrix();
  };

  private bindInput() {
    const el = this.renderer.domElement;
    const pointers = new Map<number, { x: number; y: number }>();
    let downAt = { x: 0, y: 0, t: 0 };
    let lastPinch = 0;

    el.addEventListener('pointerdown', (e) => {
      el.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      downAt = { x: e.clientX, y: e.clientY, t: performance.now() };
    });
    el.addEventListener('pointermove', (e) => {
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (pointers.size === 2) {
        const [p1, p2] = [...pointers.values()];
        const pinch = Math.hypot(p1.x - p2.x, p1.y - p2.y);
        if (lastPinch > 0 && this.mode === 'aerial') {
          this.radius = THREE.MathUtils.clamp(this.radius * (lastPinch / pinch), 35, 1550);
        }
        lastPinch = pinch;
        return;
      }
      lastPinch = 0;

      if (this.mode === 'aerial') {
        this.tween = null;
        if (e.shiftKey || e.button === 2) {
          // Pan along camera-relative ground axes.
          const scale = this.radius / 700;
          const sin = Math.sin(this.azimuth);
          const cos = Math.cos(this.azimuth);
          this.orbitTarget.x -= (dx * cos - dy * sin) * scale;
          this.orbitTarget.z -= (-dx * sin - dy * cos) * scale;
          this.orbitTarget.x = THREE.MathUtils.clamp(this.orbitTarget.x, this.bounds.minX, this.bounds.maxX);
          this.orbitTarget.z = THREE.MathUtils.clamp(this.orbitTarget.z, this.bounds.minZ, this.bounds.maxZ);
        } else {
          this.azimuth -= dx * 0.005;
          this.polar = THREE.MathUtils.clamp(this.polar - dy * 0.005, 0.18, 1.42);
        }
      } else if (this.mode === 'walk') {
        this.yaw -= dx * 0.0042;
        this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.0042, -1.25, 1.25);
      } else {
        // Drive: drag orbits the chase/orbit camera around the vehicle.
        this.driveCamYaw -= dx * 0.005;
        this.driveOrbitOffset -= dx * 0.0065;
      }
    });
    const endPointer = (e: PointerEvent) => {
      const wasClick =
        pointers.size === 1 &&
        Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 6 &&
        performance.now() - downAt.t < 450;
      pointers.delete(e.pointerId);
      lastPinch = 0;
      if (wasClick && this.mode === 'aerial') this.pick(e.clientX, e.clientY);
    };
    el.addEventListener('pointerup', endPointer);
    el.addEventListener('pointercancel', endPointer);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener(
      'wheel',
      (e) => {
        if (this.mode !== 'aerial') return;
        e.preventDefault();
        this.tween = null;
        this.radius = THREE.MathUtils.clamp(this.radius * (1 + Math.sign(e.deltaY) * 0.09), 35, 1550);
      },
      { passive: false },
    );

    window.addEventListener('keydown', (e) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA') return;
      if (e.code === 'Escape' && this.mode !== 'aerial') {
        this.setMode('aerial');
        return;
      }
      if (this.mode === 'aerial') {
        if (this.tween) this.tween = null;
        return;
      }
      if (e.code === 'KeyC') {
        if (this.mode === 'walk') this.cycleWalkCamera();
        else if (this.mode === 'drive') this.cycleDriveCamera();
        return;
      }
      if (e.code === 'KeyP') {
        this.setSimPaused(!this.simPaused);
        return;
      }
      if (e.code === 'KeyE' && this.mode === 'walk') {
        const nearest = this.findNearestBuilding(this.player.x, this.player.z, 45);
        if (nearest) this.callbacks.onInteractBuilding?.(nearest.id);
        return;
      }
      if (e.code === 'Space' && this.mode === 'walk') {
        e.preventDefault();
        this.jump();
      }
      if (e.code === 'KeyR' && this.mode === 'drive') this.resetDrive();
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  private pick(clientX: number, clientY: number) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.activeCamera());
    if (this.authorized) {
      const hits = ray.intersectObject(this.authorized.group, true);
      for (const hit of hits) {
        const b = this.authorized.pickBuilding(hit.object);
        if (b) {
          this.callbacks.onSelectBuilding?.(b.id);
          return;
        }
      }
      return;
    }
    if (this.osmBuildingMesh) {
      // All authored and fallback meshes are in the same world. Select the closest
      // visible hit; hidden procedural replacements must never intercept clicks.
      const candidates: THREE.Object3D[] = [this.osmBuildingMesh];
      this.world.traverse((object) => {
        if (object.userData.buildingId && !object.parent?.userData.buildingId) candidates.push(object);
      });
      for (const hit of ray.intersectObjects(candidates, true)) {
        let object: THREE.Object3D | null = hit.object;
        let visible = true;
        let id: string | undefined;
        while (object) {
          visible = visible && object.visible;
          id ??= object.userData.buildingId as string | undefined;
          object = object.parent;
        }
        if (!visible) continue;
        if (hit.object === this.osmBuildingMesh && hit.faceIndex != null) {
          const face = hit.faceIndex;
          id = this.osmFaceRanges.find((range) => face >= range.startFace && face < range.endFace)?.buildingId;
        }
        if (id && this.osm?.buildings.some((b) => b.id === id)) {
          this.callbacks.onSelectBuilding?.(id);
          return;
        }
      }
      return;
    }
    const hits = ray.intersectObjects([...this.selectable.keys()], false);
    if (hits.length) {
      const id = this.selectable.get(hits[0].object);
      if (id) this.callbacks.onSelect(id);
    }
  }

  // ----------------------------------------------------------------- loop
  private onVisibilityChange = () => {
    if (this.disposed) return;
    if (document.hidden) {
      if (this.raf) {
        cancelAnimationFrame(this.raf);
        this.raf = 0;
      }
    } else if (!this.raf) {
      // Drain elapsed delta so agents and vehicles do not jump on resume
      this.clock.getDelta();
      this.loop();
    }
  };

  private loop = () => {
    if (this.disposed || (typeof document !== 'undefined' && document.hidden)) {
      this.raf = 0;
      return;
    }
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;

    if (!this.simPaused) {
      if (this.mode === 'walk') this.updateWalk(dt);
      else if (this.mode === 'drive') this.updateDrive(dt);
      else this.updateAerial(dt);

      // Animate gliding campus birds
      for (const b of this.birdsGroup.children) {
        const ud = b.userData as { angle: number; radius: number; height: number; speed: number };
        ud.angle += ud.speed * dt;
        b.position.set(Math.cos(ud.angle) * ud.radius, ud.height + Math.sin(t * 0.7 + ud.angle) * 3, Math.sin(ud.angle) * ud.radius);
        b.rotation.y = -ud.angle;
        const flap = Math.sin(t * 7 + ud.angle * 3) * 0.35;
        if (b.children[0]) b.children[0].rotation.z = flap;
        if (b.children[1]) b.children[1].rotation.z = -flap;
      }
    }
    if (this.mode !== 'aerial') this.emitTelemetry();

    this.heroLayer?.update(dt, t);
    if (this.authorized) {
      this.authorized.update(dt, t, {
        night: this.environment === 'night' || this.environment === 'sunset',
        wind: this.windEnabled,
        rain: this.environment === 'rain',
        trainOn: this.trainEnabled,
      });
    } else if (this.sim && this.lifeLayer && this.layerToggles.life) {
      this.sim.step(dt);
      this.lifeLayer.sync(this.sim, dt, t);
    }
    this.fpsFrames++;
    this.fpsTime += dt;
    if (this.fpsTime >= 1) {
      this.fps = Math.round(this.fpsFrames / this.fpsTime);
      this.fpsFrames = 0;
      this.fpsTime = 0;
      const dropped = this.qualityController.sample(this.fps);
      if (dropped && dropped !== this.quality) {
        const fpsNow = this.fps;
        this.setQuality(dropped);
        this.callbacks.onQualityAuto?.(dropped, fpsNow);
      }
    }
    this.cloudGroup.rotation.y = t * 0.0016;
    if (this.rainField?.visible && this.rainPositions) {
      const focus = this.mode === 'aerial' ? this.orbitTarget : this.camera.position;
      for (let i = 0; i < this.rainPositions.length; i += 3) {
        this.rainPositions[i + 1] -= dt * 95;
        this.rainPositions[i] += dt * 9;
        if (this.rainPositions[i + 1] < 0) this.rainPositions[i + 1] = 190;
      }
      this.rainField.position.set(focus.x, 0, focus.z);
      (this.rainField.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
    if (this.layerToggles.labels && this.osmLabels.length && t - this.lastLabelLod > 0.3) {
      this.lastLabelLod = t;
      const cam = this.camera.position;
      const scored = this.osmLabels
        .map((l) => ({ l, d: Math.hypot(l.x - cam.x, l.z - cam.z) }))
        .sort((a, b) => b.l.priority - a.l.priority || a.d - b.d);
      let shown = 0;
      for (const { l, d } of scored) {
        const limit = l.priority >= 3 ? 1500 : l.priority === 2 ? 750 : 420;
        const visible = d < limit && shown < 42;
        l.sprite.visible = visible;
        if (visible) {
          // Keep close-up Walk-mode labels compact instead of giant billboards
          const s = this.mode === 'walk' ? THREE.MathUtils.clamp(d * 0.14, 5, 22) : 34;
          l.sprite.scale.set(s, s * (7.4 / 34), 1);
          shown++;
        }
      }
    }

    if (this.highlight) {
      const base = (this.highlight.userData.base ??= this.highlight.scale.x) as number;
      const s = base * (1 + Math.sin(t * 3.2) * 0.02);
      this.highlight.scale.set(s, s, 1);
    }
    if (this.routePulse && this.routeCurve) {
      const u = (t * 0.07) % 1;
      this.routePulse.position.copy(this.routeCurve.getPointAt(u)).y += 0.4;
    }
    for (const m of this.waterMaterials) {
      m.emissiveIntensity = 0.22 + Math.sin(t * 1.6) * 0.08;
    }

    if (t - this.lastPlayerReport > 0.12) {
      this.lastPlayerReport = t;
      const p = this.getPlayerPosition();
      this.callbacks.onPlayerMove(p.x, p.z, p.headingDeg);
    }
    this.structureLayer?.update(t, this.radius);
    this.renderer.render(this.scene, this.activeCamera());
    (window as unknown as Record<string, unknown>).__amritaverseMetrics = {
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      geometries: this.renderer.info.memory.geometries,
      textures: this.renderer.info.memory.textures,
      fps: this.fps,
      authorizedLoaded: this.authorized !== null,
      structure: this.structureLayer?.stats ?? null,
    };
  };

  private updateAerial(dt: number) {
    if (this.tween) {
      const tw = this.tween;
      tw.t += dt;
      const k = Math.min(1, tw.t / tw.dur);
      const ease = 1 - Math.pow(1 - k, 3);
      this.orbitTarget.lerpVectors(tw.fromT, tw.toT, ease);
      this.radius = THREE.MathUtils.lerp(tw.fromR, tw.toR, ease);
      this.azimuth = THREE.MathUtils.lerp(tw.fromAz, tw.toAz, ease);
      if (k >= 1) this.tween = null;
    }
    const sinP = Math.sin(this.polar);
    this.camera.position.set(
      this.orbitTarget.x + this.radius * sinP * Math.sin(this.azimuth),
      this.orbitTarget.y + this.radius * Math.cos(this.polar),
      this.orbitTarget.z + this.radius * sinP * Math.cos(this.azimuth),
    );
    this.camera.lookAt(this.orbitTarget);
    this.orthoCamera.position.copy(this.camera.position);
    this.orthoCamera.lookAt(this.orbitTarget);
    const aspect = this.camera.aspect || 1;
    const f = orthoFrustum(this.radius, aspect);
    if (Math.abs(this.orthoCamera.top - f.top) > 0.5) {
      this.orthoCamera.left = f.left;
      this.orthoCamera.right = f.right;
      this.orthoCamera.top = f.top;
      this.orthoCamera.bottom = f.bottom;
      this.orthoCamera.updateProjectionMatrix();
    }
  }

  private updateDrive(dt: number) {
    let throttle = this.driveHoldInput.throttle ?? 0;
    let brake = this.driveHoldInput.brake ?? 0;
    let steer = this.driveHoldInput.steer ?? 0;
    let reverseHeld = this.driveHoldInput.reverseHeld ?? false;
    const parkingBrake = Boolean(this.driveHoldInput.parkingBrake || this.keys.has('Space'));

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) throttle = Math.max(throttle, 1);
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) {
      if (this.vehicleState.speedMps > 0.35) brake = Math.max(brake, 1);
      else reverseHeld = true;
    }
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steer -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steer += 1;
    steer += this.touchMove.x;
    if (this.touchMove.y < -0.1) throttle = Math.max(throttle, -this.touchMove.y);
    else if (this.touchMove.y > 0.1) brake = Math.max(brake, this.touchMove.y);

    // Optional route auto-follow along the active planned route
    if (this.driveAutoFollow && this.routeRawPoints.length >= 2 && throttle === 0 && brake === 0 && steer === 0) {
      const target = this.routeRawPoints[Math.min(this.driveAutoIndex, this.routeRawPoints.length - 1)];
      if (target) {
        const dx = target[0] - this.vehicleState.x;
        const dz = target[1] - this.vehicleState.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 6 && this.driveAutoIndex < this.routeRawPoints.length - 1) this.driveAutoIndex++;
        const desiredHeading = Math.atan2(-dx, -dz);
        let diff = desiredHeading - this.vehicleState.headingRad;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        steer = THREE.MathUtils.clamp(-diff * 1.6, -1, 1);
        throttle = this.driveAutoIndex >= this.routeRawPoints.length - 1 && dist < 8 ? 0 : 0.65;
        if (this.driveAutoIndex >= this.routeRawPoints.length - 1 && dist < 8) this.driveAutoFollow = false;
      }
    }

    const next = stepVehiclePhysics(
      this.vehicleState,
      { throttle: Math.min(1, throttle), brake: Math.min(1, brake), steer: THREE.MathUtils.clamp(steer, -1, 1), parkingBrake, reverseHeld },
      dt,
    );
    const spec = VEHICLE_SPECS[next.type];

    if (this.osm) {
      const before = { x: next.x, z: next.z };
      const resolved = resolvePolygonCollisions(
        { x: next.x, z: next.z, radius: spec.collisionRadius },
        this.osm.buildings,
        this.bounds,
      );
      next.x = resolved.x;
      next.z = resolved.z;
      if (Math.hypot(resolved.x - before.x, resolved.z - before.z) > 0.05) {
        next.speedMps *= 0.35;
      }
    } else {
      const resolved = resolveCollisions(
        { x: next.x, z: next.z, radius: spec.collisionRadius },
        this.colliders,
        WORLD_BOUNDS,
      );
      next.x = resolved.x;
      next.z = resolved.z;
    }

    const gy = this.getGroundHeight(next.x, next.z);
    next.y = gy;
    this.vehicleState = next;
    this.carPos.set(next.x, gy, next.z);
    this.carHeading = next.headingRad;
    this.carSpeed = next.speedMps;
    this.player.set(next.x, gy + EYE_HEIGHT, next.z);
    this.syncCarMesh();

    // Gently decay orbit offset only while moving in chase camera
    if (this.driveCamMode === 'chase' && Math.abs(next.speedMps) > 0.5) {
      this.driveOrbitOffset *= Math.max(0, 1 - dt * 1.4);
    }
    const rig = computeDriveCameraRig(next, this.driveCamMode, this.driveOrbitOffset);
    const camPos = new THREE.Vector3(rig.pos.x, Math.max(this.getGroundHeight(rig.pos.x, rig.pos.z) + 0.85, rig.pos.y), rig.pos.z);
    const lerpRate = this.driveCamMode === 'driver' || this.driveCamMode === 'hood' ? 18 : 7.5;
    this.camera.position.lerp(camPos, Math.min(1, dt * lerpRate));
    this.camera.lookAt(rig.look.x, rig.look.y, rig.look.z);
  }

  private updateWalk(dt: number) {
    const sprint =
      this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprint;
    const speed = sprint ? SPRINT_SPEED : WALK_SPEED;
    let forward = 0;
    let strafe = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) strafe += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) strafe -= 1;
    forward += -this.touchMove.y;
    strafe += this.touchMove.x;
    const len = Math.hypot(forward, strafe);
    let moved = false;
    if (len > 0.01) {
      moved = true;
      const nf = forward / Math.max(1, len);
      const ns = strafe / Math.max(1, len);
      const sin = Math.sin(this.yaw);
      const cos = Math.cos(this.yaw);
      this.player.x += (-sin * nf + cos * ns) * speed * dt;
      this.player.z += (-cos * nf - sin * ns) * speed * dt;
    }
    const resolved = this.osm
      ? resolvePolygonCollisions(
          { x: this.player.x, z: this.player.z, radius: 0.45 },
          this.osm.buildings,
          this.bounds,
        )
      : resolveCollisions(
          { x: this.player.x, z: this.player.z, radius: 0.45 },
          this.colliders,
          WORLD_BOUNDS,
        );
    this.player.x = resolved.x;
    this.player.z = resolved.z;

    const floorY = this.getGroundHeight(this.player.x, this.player.z) + EYE_HEIGHT;
    if (!this.grounded || this.player.y > floorY) {
      this.velocityY += GRAVITY * dt;
      this.player.y += this.velocityY * dt;
      if (this.player.y <= floorY) {
        this.player.y = floorY;
        this.velocityY = 0;
        this.grounded = true;
      }
    } else {
      this.player.y = floorY;
    }

    this.walkSpeedNow = moved ? speed : 0;
    this.walkState = moved ? (sprint ? 'run' : 'walk') : 'idle';
    if (moved && this.grounded) {
      this.footstepAccum += dt * (sprint ? 2.65 : 1.75);
      if (this.footstepAccum >= 1) {
        this.footstepAccum = 0;
        this.callbacks.onFootstep?.(sprint);
      }
    } else {
      this.footstepAccum = 0.6;
    }

    // Update student avatar position & procedural animation
    const groundY = this.player.y - EYE_HEIGHT;
    this.avatar.group.visible = this.walkCamMode !== 'first-person';
    this.avatar.group.position.set(this.player.x, groundY, this.player.z);
    this.avatar.update(dt, this.walkState, this.walkSpeedNow, this.yaw);

    const rig = computeWalkCameraRig(this.player, this.yaw, this.pitch, this.walkCamMode, EYE_HEIGHT);
    if (this.walkCamMode === 'first-person') {
      this.camera.position.set(rig.pos.x, rig.pos.y, rig.pos.z);
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.set(this.pitch, this.yaw, 0);
    } else {
      const targetPos = new THREE.Vector3(
        rig.pos.x,
        Math.max(this.getGroundHeight(rig.pos.x, rig.pos.z) + 0.9, rig.pos.y),
        rig.pos.z,
      );
      this.camera.position.lerp(targetPos, Math.min(1, dt * 10));
      this.camera.lookAt(rig.look.x, rig.look.y, rig.look.z);
    }
  }
}
