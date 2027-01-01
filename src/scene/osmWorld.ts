import { campusColor } from '../data/visualPalette';
import { residencePalette, residenceBays } from './residenceFacade';
import { landscapeHeight } from './terrain';
import { FULL_EXTERIOR_IDS } from './fullArchitecture';
/**
 * Builds the REAL campus world from OpenStreetMap geometry (see src/gis/osm.ts).
 * Performance strategy: all buildings merge into ONE mesh (vertex colours +
 * facade texture, face ranges kept for click-picking), roads/areas/dashes are
 * merged ribbons/polygons, trees and lamps are InstancedMeshes, labels are
 * distance-LOD sprites. Exterior geometry only.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  distanceToSegment, pointInPolygon,
  type OsmCategory, type OsmData,
} from '../gis/osm';
import type { LocalPoint } from '../gis/projection';
import { isAcademicBlockOne } from '../data/confidence';
import { compactLabel } from './labels';
import { computeCourtyardHole } from './polyGeom';
import { makeTerrainTexture, smoothRoadPoints } from './structure';

export interface OsmLabel {
  sprite: THREE.Sprite;
  x: number;
  z: number;
  priority: number;
}

export interface OsmWorld {
  group: THREE.Group;
  buildingMesh: THREE.Mesh;
  /** faceIndex range -> building id, for raycast picking. */
  faceRanges: { startFace: number; endFace: number; buildingId: string }[];
  labels: OsmLabel[];
  lampMaterial: THREE.MeshStandardMaterial;
  waterMaterial: THREE.MeshStandardMaterial;
  /** Toggleable layers for performance settings. */
  layers: { trees: THREE.Group; lamps: THREE.Group };
}

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Neutral window-grid facade; per-building tint comes from vertex colours. */
function facadeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f2ead9';
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = 'rgba(0,0,0,0.05)';
  for (let y = 0; y < 256; y += 64) g.fillRect(0, y, 256, 3);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const x = col * 64 + 14;
      const y = row * 64 + 14;
      g.fillStyle = '#fdfaf2';
      g.fillRect(x - 3, y - 3, 42, 42);
      const grad = g.createLinearGradient(x, y, x, y + 36);
      grad.addColorStop(0, '#8fb4c6');
      grad.addColorStop(1, '#3c5a6e');
      g.fillStyle = grad;
      g.fillRect(x, y, 36, 36);
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.fillRect(x, y, 36, 4);
    }
  }
  // Flat neutral swatch for the geometric residence facades (UV 0.02,0.98).
  g.fillStyle = '#ffffff'; g.fillRect(0,0,10,10);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Dark-charcoal architectural asphalt PBR texture with subtle aggregate & tire-wear tracks. */
function asphaltTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#3b424a'; // realistic weathered dark-slate asphalt
  g.fillRect(0, 0, 256, 256);
  const rand = mulberry32(777);
  // Subtle longitudinal tire-track polish along U=0.28 and U=0.72
  for (const cx of [72, 184]) {
    const grad = g.createLinearGradient(cx - 28, 0, cx + 28, 0);
    grad.addColorStop(0, 'rgba(38,44,50,0)');
    grad.addColorStop(0.5, 'rgba(26,31,37,0.34)');
    grad.addColorStop(1, 'rgba(38,44,50,0)');
    g.fillStyle = grad;
    g.fillRect(cx - 28, 0, 56, 256);
  }
  // Fine mineral aggregate speckle
  for (let i = 0; i < 6500; i++) {
    const v = 46 + Math.floor(rand() * 38);
    g.fillStyle = `rgb(${v},${v + 3},${v + 7})`;
    g.fillRect(rand() * 256, rand() * 256, 1.5, 1.5);
  }
  // Subtle weathered patches
  for (let i = 0; i < 14; i++) {
    g.fillStyle = `rgba(34,39,45,${0.12 + rand() * 0.14})`;
    g.beginPath();
    g.ellipse(rand() * 256, rand() * 256, 18 + rand() * 38, 10 + rand() * 24, rand() * 3, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Procedural crushed-granite railway ballast texture. */
function ballastTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#6f6556';
  g.fillRect(0, 0, 256, 256);
  const rand = mulberry32(9191);
  for (let i = 0; i < 5500; i++) {
    const v = 86 + Math.floor(rand() * 68);
    g.fillStyle = `rgb(${v},${Math.round(v * 0.91)},${Math.round(v * 0.78)})`;
    const s = 1.4 + rand() * 2.2;
    g.fillRect(rand() * 256, rand() * 256, s, s);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Terracotta tile texture for roofs (procedural, original). */
function tileTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#9c4f33';
  g.fillRect(0, 0, 256, 256);
  const rand = mulberry32(31337);
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const v = rand() * 22 - 11;
      g.fillStyle = `rgb(${156 + v},${79 + v * 0.7},${51 + v * 0.5})`;
      g.fillRect(col * 32 + 1, row * 32 + 1, 30, 30);
      g.fillStyle = 'rgba(255,220,190,0.20)';
      g.fillRect(col * 32 + 4, row * 32 + 2, 6, 28);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

const CATEGORY_COLORS: Record<OsmCategory, string> = {
  // Bright sunlit cream/peach academic + hostel facade kit.
  hostel: '#f3d1ad', academic: '#f7ead3', library: '#f5ebcf', hall: '#f0dab5',
  food: '#e8c096', sports: '#c6d4b6', health: '#ede8dc', shop: '#e2d2ae',
  worship: '#f0dbb0', parking: '#c2c6ca', road: '#d9c6a4', other: '#dfd0b4',
};

class GeometryBatch {
  positions: number[] = [];
  normals: number[] = [];
  colors: number[] = [];
  uvs: number[] = [];
  private color = new THREE.Color();

  setColor(hex: string, shade = 1) {
    this.color.set(hex).multiplyScalar(shade);
  }
  private vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number) {
    this.positions.push(x, y, z);
    this.normals.push(nx, ny, nz);
    this.colors.push(this.color.r, this.color.g, this.color.b);
    this.uvs.push(u, v);
  }
  /** Quad a-b-c-d (two triangles), flat normal from winding. */
  quad(
    a: [number, number, number], b: [number, number, number],
    c: [number, number, number], d: [number, number, number],
    uvScale = 0,
  ) {
    const ab = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const ad = new THREE.Vector3(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    const n = new THREE.Vector3().crossVectors(ab, ad).normalize();
    const uv = (p: [number, number, number]): [number, number] =>
      uvScale ? [(p[0] + p[2]) / uvScale, p[1] / uvScale] : [0, 0];
    const [ua, ub, uc, ud] = [uv(a), uv(b), uv(c), uv(d)];
    // Wall UVs need continuity along the edge: caller overrides via quadUv.
    this.vertex(...a, n.x, n.y, n.z, ...ua);
    this.vertex(...b, n.x, n.y, n.z, ...ub);
    this.vertex(...c, n.x, n.y, n.z, ...uc);
    this.vertex(...a, n.x, n.y, n.z, ...ua);
    this.vertex(...c, n.x, n.y, n.z, ...uc);
    this.vertex(...d, n.x, n.y, n.z, ...ud);
  }
  triangle(
    a: [number, number, number], b: [number, number, number], c: [number, number, number],
    normal: [number, number, number],
  ) {
    for (const p of [a, b, c]) {
      this.vertex(p[0], p[1], p[2], ...normal, p[0] / 14, p[2] / 14);
    }
  }
  get faceCount() {
    return this.positions.length / 9;
  }
  build(material: THREE.Material): THREE.Mesh {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    const mesh = new THREE.Mesh(geo, material);
    mesh.receiveShadow = true;
    return mesh;
  }
}

function labelSprite(text: string, priority: number, category: OsmCategory): THREE.Sprite {
  const short = compactLabel(text);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const g = c.getContext('2d')!;
  let fontSize = priority >= 3 ? 38 : 32;
  g.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
  while (g.measureText(short).width > 402 && fontSize > 20) {fontSize--;g.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;}
  const w = Math.min(480, Math.max(128, g.measureText(short).width + 68));
  const x = (512 - w) / 2;
  // Crisp v6.0 royal-blue / midnight-navy pill with subtle gold hairline
  g.fillStyle = 'rgba(10, 28, 39, 0.94)';
  g.beginPath();
  g.roundRect(x, 14, w, 68, 34);
  g.fill();
  g.strokeStyle = campusColor(category);
  g.lineWidth = 4;
  g.stroke();
  g.fillStyle = campusColor(category);
  g.beginPath();g.arc(x+24,48,7,0,Math.PI*2);g.fill();
  g.fillStyle = '#f8fafc';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(short, 266, 49, w-55);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }),
  );
  const scale = priority >= 3 ? 52 : 40;
  sprite.scale.set(scale, scale * (96 / 512), 1);
  sprite.renderOrder = 10;
  return sprite;
}

const LABEL_PRIORITY: Record<OsmCategory, number> = {
  hostel: 3, academic: 3, library: 3, hall: 2, food: 2, sports: 2,
  health: 2, worship: 2, shop: 1, parking: 1, road: 1, other: 1,
};

export function buildOsmWorld(data: OsmData, isSmall: boolean): OsmWorld {
  const group = new THREE.Group();
  const rand = mulberry32(424242);

  // ---- ground: vast continuous 9.6 km terrain (zero floating island edge / sky gaps!)
  const groundGeo = new THREE.PlaneGeometry(12000, 12000, isSmall ? 112 : 192, isSmall ? 112 : 192);
  groundGeo.rotateX(-Math.PI / 2);
  const gPos = groundGeo.attributes.position as THREE.BufferAttribute;
  const gColors = new Float32Array(gPos.count * 3);
  const grass = new THREE.Color('#f4faea');
  const dry = new THREE.Color('#f9eed6');
  const forest = new THREE.Color('#6d9168');
  const distant = new THREE.Color('#95b2a0');
  const rock = new THREE.Color('#a8a197');
  const tmp = new THREE.Color();
  for (let i = 0; i < gPos.count; i++) {
    const x = gPos.getX(i);
    const z = gPos.getZ(i);
    const dist = Math.hypot(x, z);
    const h = landscapeHeight(x, z, data.bounds);
    gPos.setY(i, h - 0.06);
    // Multi-octave organic color variation (eliminates diagonal sine mowing-stripe banding!)
    const n1 = Math.sin(x * 0.0041 + Math.cos(z * 0.0037) * 2.1);
    const n2 = Math.cos(z * 0.0063 - Math.sin(x * 0.0053) * 1.9);
    const n3 = Math.sin((x * 0.011 - z * 0.009) + n1 * 1.4);
    const patch = THREE.MathUtils.clamp(0.5 + 0.28 * n1 + 0.18 * n2 + 0.1 * n3, 0, 1);
    tmp.copy(grass).lerp(dry, patch * 0.36);
    if (h > 22) tmp.lerp(forest, Math.min(1, (h - 22) / 90));
    if (h > 350) tmp.lerp(rock, Math.min(0.42,(h-350)/500));
    if (dist > 2200) tmp.lerp(distant, Math.min(0.58, (dist - 2200) / 2400));
    gColors.set([tmp.r, tmp.g, tmp.b], i * 3);
  }
  groundGeo.setAttribute('color', new THREE.BufferAttribute(gColors, 3));
  groundGeo.computeVertexNormals();
  const terrainTex = makeTerrainTexture();
  terrainTex.repeat.set(22, 22);
  const ground = new THREE.Mesh(
    groundGeo,
    new THREE.MeshStandardMaterial({ map: terrainTex, vertexColors: true, roughness: 1 }),
  );
  ground.receiveShadow = true;
  group.add(ground);

  // ---- areas: keep water/parking opaque crisp; blend green & sports gently with
  // the seamless meadow terrain texture so no harsh flat mint-green stickers appear!
  const areaBatch = new GeometryBatch();
  const greenBatch = new GeometryBatch();
  const AREA_COLORS = { green: '#b8dc86', water: '#2ca6e0', parking: '#9ea6ae', sports: '#c6df96', other: '#d2c6a6' };
  const AREA_Y = { green: 0.025, water: 0.08, parking: 0.05, sports: 0.045, other: 0.02 };
  for (const area of data.areas) {
    const contour = area.polygon.map((p) => new THREE.Vector2(p.x, p.z));
    let faces: number[][] = [];
    try {
      faces = THREE.ShapeUtils.triangulateShape(contour, []);
    } catch { faces = []; }
    const targetBatch = (area.kind === 'green' || area.kind === 'sports') ? greenBatch : areaBatch;
    // Skip raw flat water polygon for large rectangular swimming pools (rendered with tiled deck in landmarks.ts)
    if (area.kind === 'water') {
      const xs = area.polygon.map((p) => p.x), zs = area.polygon.map((p) => p.z);
      if (Math.max(...xs) - Math.min(...xs) >= 18 && Math.max(...zs) - Math.min(...zs) >= 10) continue;
    }
    targetBatch.setColor(AREA_COLORS[area.kind]);
    const y = AREA_Y[area.kind];
    for (const f of faces) {
      const pts = f.map((i) => area.polygon[i]);
      // Winding for upward normal in XZ plane, UVs scaled to world metres.
      targetBatch.triangle(
        [pts[0].x, y, pts[0].z], [pts[2].x, y, pts[2].z], [pts[1].x, y, pts[1].z],
        [0, 1, 0],
      );
      if (targetBatch === greenBatch) {
        const base = targetBatch.uvs.length - 6;
        for (let k = 0; k < 3; k++) {
          const p = [pts[0], pts[2], pts[1]][k];
          targetBatch.uvs[base + k * 2] = p.x / 180;
          targetBatch.uvs[base + k * 2 + 1] = p.z / 180;
        }
      }
    }
  }
  const waterMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.9, side: THREE.DoubleSide,
  });
  group.add(areaBatch.build(waterMaterial));
  if (greenBatch.positions.length) {
    const turfTex = makeTerrainTexture();
    turfTex.repeat.set(1, 1);
    const greenMesh = greenBatch.build(new THREE.MeshStandardMaterial({
      map: turfTex, vertexColors: true, roughness: 0.96,
      transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide,
    }));
    group.add(greenMesh);
  }

  // ---- roads: asphalt ribbons with kerbs, sidewalks, markings (R04 ref).
  // Widths/markings are approximate where OSM does not tag them.
  const casing = new GeometryBatch();
  const surface = new GeometryBatch();
  const markings = new GeometryBatch();
  const kerbs = new GeometryBatch();
  const sidewalks = new GeometryBatch();
  const ribbon = (
    batch: GeometryBatch, a: LocalPoint, b: LocalPoint, halfWidth: number, y: number,
    offset = 0,
  ) => {
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 1;
    const nx = (-dz / len);
    const nz = (dx / len);
    const cx1 = a.x + nx * offset, cz1 = a.z + nz * offset;
    const cx2 = b.x + nx * offset, cz2 = b.z + nz * offset;
    const before = batch.positions.length;
    batch.quad(
      [cx1 + nx * halfWidth, y, cz1 + nz * halfWidth],
      [cx1 - nx * halfWidth, y, cz1 - nz * halfWidth],
      [cx2 - nx * halfWidth, y, cz2 - nz * halfWidth],
      [cx2 + nx * halfWidth, y, cz2 + nz * halfWidth],
    );
    // UVs in metres so the asphalt weathering texture tiles at true scale.
    const uvs: [number, number][] = [
      [0, 0], [halfWidth * 2 / 9, 0], [halfWidth * 2 / 9, len / 9],
      [0, 0], [halfWidth * 2 / 9, len / 9], [0, len / 9],
    ];
    const startVertex = before / 3;
    uvs.forEach(([u, v], k) => {
      batch.uvs[(startVertex + k) * 2] = u;
      batch.uvs[(startVertex + k) * 2 + 1] = v;
    });
  };
  /** Smooth 18-segment disc fan at a vertex: eliminates jagged sawtooth bends/junctions. */
  const jointDisc = (batch: GeometryBatch, c: LocalPoint, r: number, y: number) => {
    const SEG = 18;
    for (let i = 0; i < SEG; i++) {
      const a1 = (i / SEG) * Math.PI * 2;
      const a2 = ((i + 1) / SEG) * Math.PI * 2;
      batch.triangle(
        [c.x, y, c.z],
        [c.x + Math.cos(a2) * r, y, c.z + Math.sin(a2) * r],
        [c.x + Math.cos(a1) * r, y, c.z + Math.sin(a1) * r],
        [0, 1, 0],
      );
    }
  };
  const isApproachRoad = (name?: string) => Boolean(name && /main road|ettimadai/i.test(name));
  for (const road0 of data.roads) {
    const road = { ...road0, points: smoothRoadPoints(road0.points) };
    const isPath = !road.drivable;
    const approach = isApproachRoad(road.name);
    const main = road.drivable && (road.width >= 6 || approach);
    const halfW = approach ? Math.max(road.width / 2, 4.0) : road.width / 2;
    for (let i = 0; i < road.points.length - 1; i++) {
      const a = road.points[i];
      const b = road.points[i + 1];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len < 0.2) continue;
      if (!isPath) {
        // Subtle compacted soil/gravel road shoulder blending asphalt smoothly into grass
        casing.setColor('#7b7466');
        ribbon(casing, a, b, halfW + (main ? 0.72 : 0.42), 0.068);
        // Black-and-white ceremonial kerbs near AB-1 & entrance approach road only
        const ab1Zone = data.buildings.find((bb) => isAcademicBlockOne(bb.name));
        const mx = (a.x + b.x) / 2;
        const mz = (a.z + b.z) / 2;
        const nearAb1 = ab1Zone && Math.hypot(mx - ab1Zone.centroid.x, mz - ab1Zone.centroid.z) < 165;
        const nearEntrance = Math.hypot(mx - 45, mz - 505) < 95;
        if (main && (nearAb1 || nearEntrance)) {
          const ux = (b.x - a.x) / len;
          const uz = (b.z - a.z) / len;
          for (let d = 0; d < len; d += 3.0) {
            const segLen = Math.min(3.0, len - d);
            const p1 = { x: a.x + ux * d, z: a.z + uz * d };
            const p2 = { x: a.x + ux * (d + segLen), z: a.z + uz * (d + segLen) };
            kerbs.setColor(Math.floor(d / 3.0) % 2 ? '#2c3035' : '#e5dfd2');
            ribbon(kerbs, p1, p2, 0.18, 0.165, halfW + 0.18);
            ribbon(kerbs, p1, p2, 0.18, 0.165, -(halfW + 0.18));
          }
        } else if (main) {
          kerbs.setColor('#b6b1a6');
          ribbon(kerbs, a, b, 0.16, 0.15, halfW + 0.16);
          ribbon(kerbs, a, b, 0.16, 0.15, -(halfW + 0.16));
        }
        // Subtle paved sidewalks along main roads
        if (main) {
          sidewalks.setColor('#ada79a');
          ribbon(sidewalks, a, b, 0.95, 0.125, halfW + 1.28);
          ribbon(sidewalks, a, b, 0.95, 0.125, -(halfW + 1.28));
        }
      }
      // Differentiated surface tint: crisp dark charcoal for major roads, slightly warmer grey internally, warm laterite/concrete for footpaths
      surface.setColor(isPath ? '#b8a68a' : approach ? '#d8dce0' : main ? '#e6eaee' : '#f2f4f6');
      ribbon(surface, a, b, halfW, isPath ? 0.088 : 0.126);
      if (i > 0) {
        surface.setColor(isPath ? '#b8a68a' : approach ? '#d8dce0' : main ? '#e6eaee' : '#f2f4f6');
        jointDisc(surface, a, halfW, isPath ? 0.088 : 0.126);
        if (!isPath) {
          casing.setColor('#7b7466');
          jointDisc(casing, a, halfW + (main ? 0.72 : 0.42), 0.068);
          if (main) {
            kerbs.setColor('#b6b1a6');
            jointDisc(kerbs, a, halfW + 0.3, 0.112);
          }
        }
      }
      // Road markings ONLY on main/approach roads (dashed centreline + crisp edge lines on approach road)
      if (main && len >= 14) {
        const ux = (b.x - a.x) / len;
        const uz = (b.z - a.z) / len;
        markings.setColor('#e4e8ec');
        for (let d = 3.5; d + 2.4 < len - 3.0; d += 9.0) {
          ribbon(
            markings,
            { x: a.x + ux * d, z: a.z + uz * d },
            { x: a.x + ux * (d + 2.4), z: a.z + uz * (d + 2.4) },
            0.085, 0.155,
          );
        }
        if (approach) {
          markings.setColor('#cbd2d9');
          ribbon(markings, a, b, 0.065, 0.152, halfW - 0.35);
          ribbon(markings, a, b, 0.065, 0.152, -(halfW - 0.35));
        }
      }
    }
  }
  const roadMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, side: THREE.DoubleSide });
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: asphaltTexture(), vertexColors: true, roughness: 0.78, metalness: 0.04, envMapIntensity: 0.35, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  group.add(casing.build(roadMat));
  group.add(sidewalks.build(roadMat));
  group.add(surface.build(asphaltMat));
  group.add(kerbs.build(roadMat));
  group.add(markings.build(new THREE.MeshBasicMaterial({
    vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  })));

  // ---- Subtle yellow/black painted speed-breaker humps (1 InstancedMesh draw call)
  {
    const humpMats: THREE.Matrix4[] = [];
    const hm = new THREE.Matrix4();
    const hq = new THREE.Quaternion();
    const he = new THREE.Euler();
    const ab1Node = data.buildings.find((bb) => isAcademicBlockOne(bb.name));
    for (const road of data.roads) {
      if (!road.drivable || road.width < 5.5) continue;
      for (let i = 0; i < road.points.length - 1 && humpMats.length < 18; i++) {
        const a = road.points[i], b = road.points[i + 1];
        const len = Math.hypot(b.x - a.x, b.z - a.z);
        if (len < 22) continue;
        const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
        const nearCross = Math.hypot(mx - 42.9, mz - 512.3) < 42 && Math.hypot(mx - 42.9, mz - 512.3) > 14;
        const nearAb1 = ab1Node && Math.hypot(mx - ab1Node.centroid.x, mz - ab1Node.centroid.z) < 115 && Math.hypot(mx - ab1Node.centroid.x, mz - ab1Node.centroid.z) > 48;
        if (!nearCross && !nearAb1) continue;
        he.set(0, Math.atan2(b.x - a.x, b.z - a.z), 0);
        hq.setFromEuler(he);
        hm.compose(new THREE.Vector3(mx, 0.16, mz), hq, new THREE.Vector3(road.width * 0.88, 0.11, 0.85));
        humpMats.push(hm.clone());
      }
    }
    if (humpMats.length) {
      const humps = new THREE.InstancedMesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.72 }),
        humpMats.length,
      );
      humpMats.forEach((mm, idx) => humps.setMatrixAt(idx, mm));
      group.add(humps);
    }
  }

  // ---- buildings: extruded real footprints, one merged mesh, WITH REAL OPEN COURTYARDS
  // punched into large square/rectangular hostel envelopes (no fake rooftop lawns!).
  const sharedBatch = new GeometryBatch();
  const sharedRoofBatch = new GeometryBatch();
  const specialShells: { building: OsmData["buildings"][number]; batch: GeometryBatch; roof: GeometryBatch }[] = [];
  const terraRoofBatch = new GeometryBatch();
  const courtFloorBatch = new GeometryBatch();
  const courtPathBatch = new GeometryBatch();
  const faceRanges: OsmWorld['faceRanges'] = [];
  for (const building of data.buildings) {
    // AB I gets the hero model (src/scene/hero.ts) on its real footprint.
    if (isAcademicBlockOne(building.name)) continue;
    const special = FULL_EXTERIOR_IDS.has(building.id);
    const batch = special ? new GeometryBatch() : sharedBatch;
    const roofBatch = special ? new GeometryBatch() : sharedRoofBatch;
    if (special) specialShells.push({ building, batch, roof: roofBatch });
    const startFace = batch.faceCount;
    // R05 variation: deterministic per-building tint so blocks aren't clones.
    const tintHash = [...building.id].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const tint = 0.92 + (tintHash % 7) * 0.025;
    const baseColor = new THREE.Color(CATEGORY_COLORS[building.category])
      .multiplyScalar(tint).getStyle();
    const h = building.height;
    const poly = building.polygon;
    const courtyard = building.category === 'hostel'
      ? computeCourtyardHole(poly, 10.5, 14)
      : null;

    const detailedResidence = building.category === 'hostel' && !!building.name;
    const palette = residencePalette(building.id, !!courtyard, h);
    // Each residence opening is actual recessed geometry, not a pasted facade.
    const addWallRing = (ring: LocalPoint[], shadeBase = 0.92, inner = false) => {
      const area = ring.reduce((v,a,i)=>{const b=ring[(i+1)%ring.length];return v+a.x*b.z-b.x*a.z;},0);
      const side = (area > 0 ? 1 : -1) * (inner ? -1 : 1);
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i];
        const b = ring[(i + 1) % ring.length];
        const edgeLen = Math.hypot(b.x - a.x, b.z - a.z);
        if (edgeLen < 0.05) continue;
        if (detailedResidence) {
          const dx=(b.x-a.x)/edgeLen,dz=(b.z-a.z)/edgeLen;
          const nx=dz*side,nz=-dx*side;
          type P=[number,number,number];
          const point=(u:number,y:number,depth=0):P=>[a.x+dx*u-nx*depth,y,a.z+dz*u-nz*depth];
          const quad=(color:string,p0:P,p1:P,p2:P,p3:P)=>{
            batch.setColor(color,shadeBase);
            const start=batch.uvs.length;
            batch.quad(p0,p1,p2,p3);
            for(let v=0;v<6;v++){batch.uvs[start+v*2]=.02;batch.uvs[start+v*2+1]=.98;}
          };
          const rect=(color:string,l:number,r:number,bot:number,top:number,depth=0)=>{
            if(r-l<.001 || top-bot<.001)return;
            quad(color,point(l,bot,depth),point(r,bot,depth),point(r,top,depth),point(l,top,depth));
          };
          const bays=residenceBays(edgeLen,h,palette);
          if(!bays.length)rect(palette.wall,0,edgeLen,0,h);
          for(const w of bays){
            const {left:l,right:r,bottom:lo,top:hi,cellLeft:cl,cellRight:cr,floorBottom:fb,floorTop:ft}=w;
            rect(palette.wall,cl,l,fb,ft);rect(palette.wall,r,cr,fb,ft);
            rect(palette.wall,l,r,fb,lo);rect(palette.wall,l,r,hi,ft);
            const depth=0.22;
            quad(palette.reveal,point(l,lo),point(l,lo,depth),point(l,hi,depth),point(l,hi));
            quad(palette.reveal,point(r,lo,depth),point(r,lo),point(r,hi),point(r,hi,depth));
            quad(palette.trim,point(l,lo,depth),point(r,lo,depth),point(r,lo),point(l,lo));
            quad(palette.reveal,point(l,hi),point(r,hi),point(r,hi,depth),point(l,hi,depth));
            rect(palette.glass,l,r,lo,hi,depth);
            const mid=(l+r)/2;
            rect(palette.trim,mid-.045,mid+.045,lo,hi,depth-.018);
            rect(palette.trim,l,r,lo,lo+.09,depth-.019);
            // Sill top and fascia project slightly, with explicit geometry.
            quad(palette.trim,point(l-.10,lo,.04),point(r+.10,lo,.04),point(r+.10,lo,-.18),point(l-.10,lo,-.18));
            rect(palette.trim,l-.10,r+.10,lo-.08,lo,-.18);
          }
          continue;
        }

        batch.setColor(baseColor, shadeBase + ((i * 37) % 10) * 0.012);
        const before = batch.positions.length;
        batch.quad(
          [a.x, 0, a.z], [b.x, 0, b.z], [b.x, h, b.z], [a.x, h, a.z],
        );
        const uvs: [number, number][] = [
          [0, 0], [edgeLen / 12, 0], [edgeLen / 12, h / 12],
          [0, 0], [edgeLen / 12, h / 12], [0, h / 12],
        ];
        const uvAttr = batch.uvs;
        const startVertex = before / 3;
        uvs.forEach(([u, v], k) => {
          uvAttr[(startVertex + k) * 2] = u;
          uvAttr[(startVertex + k) * 2 + 1] = v;
        });
      }
    };

    // Outer walls + real inward-facing courtyard walls when hollow!
    addWallRing(poly, 0.92);
    if (courtyard) {
      addWallRing([...courtyard.hole].reverse(), 0.85, true);
      // Real ground-level lush courtyard grass + crisp paved cross-paths inside the hole!
      const ch = courtyard.hole;
      courtFloorBatch.setColor('#69a04c');
      courtFloorBatch.quad(
        [ch[0].x, 0.09, ch[0].z], [ch[1].x, 0.09, ch[1].z],
        [ch[2].x, 0.09, ch[2].z], [ch[3].x, 0.09, ch[3].z],
      );
      courtPathBatch.setColor('#ded4be');
      const mid = (a: LocalPoint, b: LocalPoint, t = 0.5) => ({
        x: a.x + (b.x - a.x) * t,
        z: a.z + (b.z - a.z) * t,
      });
      const m01 = mid(ch[0], ch[1]), m23 = mid(ch[2], ch[3]);
      const m12 = mid(ch[1], ch[2]), m30 = mid(ch[3], ch[0]);
      ribbon(courtPathBatch, m01, m23, 1.35, 0.12);
      ribbon(courtPathBatch, m12, m30, 1.35, 0.12);
      jointDisc(courtPathBatch, { x: courtyard.cx, z: courtyard.cz }, 2.6, 0.125);
    }

    // Roof: triangulated REAL footprint (with hole cut out for courtyard hostels!).
    // Use real procedural terracotta tile texture for halls, canteens, worship & select hostels!
    const contour = poly.map((p) => new THREE.Vector2(p.x, p.z));
    const holes = courtyard ? [courtyard.hole.map((p) => new THREE.Vector2(p.x, p.z))] : [];
    const allPts = courtyard ? [...poly, ...courtyard.hole] : poly;
    let faces: number[][] = [];
    try {
      faces = THREE.ShapeUtils.triangulateShape(contour, holes);
    } catch {
      try { faces = THREE.ShapeUtils.triangulateShape(contour, []); } catch { faces = []; }
    }
    const useTerraRoof =
      building.category === 'hall' ||
      building.category === 'food' ||
      building.category === 'worship' ||
      (building.category === 'hostel' && (courtyard !== null || (tintHash % 3 === 0)));
    const targetRoof = (useTerraRoof && !special) ? terraRoofBatch : roofBatch;
    targetRoof.setColor(useTerraRoof ? (building.category === 'hostel' ? '#d98a64' : '#e08d63') : '#e2dcd0', 1.0);
    for (const f of faces) {
      const pts = f.map((idx) => allPts[idx]);
      if (!pts[0] || !pts[1] || !pts[2]) continue;
      const before = targetRoof.uvs.length;
      targetRoof.triangle(
        [pts[0].x, h, pts[0].z], [pts[2].x, h, pts[2].z], [pts[1].x, h, pts[1].z],
        [0, 1, 0],
      );
      if (useTerraRoof) {
        const tri = [pts[0], pts[2], pts[1]];
        for (let k = 0; k < 3; k++) {
          targetRoof.uvs[before + k * 2] = tri[k].x / 10;
          targetRoof.uvs[before + k * 2 + 1] = tri[k].z / 10;
        }
      }
    }
    if (!special) faceRanges.push({ startFace, endFace: batch.faceCount, buildingId: building.id });
  }
  const facadeMat = new THREE.MeshStandardMaterial({
    map: facadeTexture(), vertexColors: true, roughness: 0.88, side: THREE.DoubleSide,
  });
  facadeMat.name = 'facade-windows';
  const buildingMesh = sharedBatch.build(facadeMat);
  buildingMesh.castShadow = true;
  group.add(buildingMesh);
  const roofMesh = sharedRoofBatch.build(new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.9, side: THREE.DoubleSide,
  }));
  roofMesh.castShadow = true;
  group.add(roofMesh);
  for (const { building, batch, roof } of specialShells) {
    const shell = new THREE.Group();
    shell.name = `building-shell-${building.id}`;
    shell.userData.buildingId = building.id;
    shell.userData.footprint = building.polygon;
    for (const mesh of [batch.build(facadeMat), roof.build(roofMesh.material as THREE.Material)]) {
      mesh.castShadow = true;
      shell.add(mesh);
    }
    group.add(shell);
  }
  if (terraRoofBatch.positions.length) {
    const tRoof = terraRoofBatch.build(new THREE.MeshStandardMaterial({
      map: tileTexture(), vertexColors: true, roughness: 0.78, side: THREE.DoubleSide,
    }));
    tRoof.castShadow = true;
    group.add(tRoof);
  }
  if (courtFloorBatch.positions.length) {
    const cf = courtFloorBatch.build(new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.96, side: THREE.DoubleSide,
    }));
    cf.receiveShadow = true;
    group.add(cf);
  }
  if (courtPathBatch.positions.length) {
    const cp = courtPathBatch.build(new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.92, side: THREE.DoubleSide,
    }));
    cp.receiveShadow = true;
    group.add(cp);
  }

  // ---- Real OpenStreetMap railway tracks (ballast + sleepers + twin steel rails)
  if (data.railways?.length) {
    const ballast = new GeometryBatch();
    const rails = new GeometryBatch();
    const sleeperMats: THREE.Matrix4[] = [];
    const sm = new THREE.Matrix4();
    const sq = new THREE.Quaternion();
    const se = new THREE.Euler();
    for (const rw of data.railways) {
      for (let i = 0; i < rw.points.length - 1; i++) {
        const a = rw.points[i];
        const b = rw.points[i + 1];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = Math.hypot(dx, dz);
        if (len < 0.5) continue;
        // Clip far segments outside extended viewport
        if (Math.min(a.x, b.x) > data.bounds.maxX + 600 || Math.max(a.x, b.x) < data.bounds.minX - 600) continue;
        if (Math.min(a.z, b.z) > data.bounds.maxZ + 600 || Math.max(a.z, b.z) < data.bounds.minZ - 600) continue;
        ballast.setColor('#9e9484');
        ribbon(ballast, a, b, 3.1, 0.145);
        rails.setColor('#c2c8ce');
        ribbon(rails, a, b, 0.11, 0.34, -0.84);
        ribbon(rails, a, b, 0.11, 0.34, 0.84);
        const ux = dx / len, uz = dz / len;
        const ry = Math.atan2(ux, uz);
        const step = Math.hypot((a.x + b.x) / 2 - 43, (a.z + b.z) / 2 - 512) < 280 ? 2.1 : 3.2;
        for (let d = 0; d < len && sleeperMats.length < 3600; d += step) {
          se.set(0, ry, 0);
          sq.setFromEuler(se);
          sm.compose(new THREE.Vector3(a.x + ux * d, 0.21, a.z + uz * d), sq, new THREE.Vector3(1, 1, 1));
          sleeperMats.push(sm.clone());
        }
      }
    }
    group.add(ballast.build(new THREE.MeshStandardMaterial({
      map: ballastTexture(), vertexColors: true, roughness: 1, side: THREE.DoubleSide,
    })));
    group.add(rails.build(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.78, side: THREE.DoubleSide })));
    // Level-crossing concrete deck & zebra stripes connecting Amrita University main road cleanly across the double track!
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(10.5, 0.18, 15.8),
      new THREE.MeshStandardMaterial({ color: '#454b52', roughness: 0.88 }),
    );
    deck.position.set(42.9, 0.17, 512.3);
    deck.receiveShadow = true;
    group.add(deck);
    const zebraMat = new THREE.MeshBasicMaterial({ color: '#e4e8ec' });
    for (let zi = 0; zi < 5; zi++) {
      for (const side of [-1, 1]) {
        const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 2.2), zebraMat);
        stripe.rotation.x = -Math.PI / 2;
        stripe.position.set(42.9 - 3.0 + zi * 1.5, 0.27, 512.3 + side * 6.5);
        group.add(stripe);
      }
    }
    if (sleeperMats.length) {
      const sleepers = new THREE.InstancedMesh(
        new THREE.BoxGeometry(2.6, 0.12, 0.38),
        new THREE.MeshStandardMaterial({ color: '#5d4632', roughness: 1 }),
        sleeperMats.length,
      );
      sleeperMats.forEach((mm, idx) => sleepers.setMatrixAt(idx, mm));
      group.add(sleepers);
    }
  }

  // ---- trees: unified, clustered, strictly clear of buildings, roads, sports pitches, pool & parking!
  const treePositions: { x: number; z: number; s: number }[] = [];
  const greenAreas = data.areas.filter((a) => a.kind === 'green');
  const excludedAreas = data.areas
    .filter((a) => a.kind === 'sports' || a.kind === 'water' || a.kind === 'parking')
    .map((a) => ({
      poly: a.polygon,
      minX: Math.min(...a.polygon.map((p) => p.x)) - 3,
      maxX: Math.max(...a.polygon.map((p) => p.x)) + 3,
      minZ: Math.min(...a.polygon.map((p) => p.z)) - 3,
      maxZ: Math.max(...a.polygon.map((p) => p.z)) + 3,
    }));
  const roadSegs = data.roads.flatMap((r) =>
    r.points.slice(0, -1).map((p, i) => ({ a: p, b: r.points[i + 1], w: r.width })),
  );
  const clearOfRoads = (x: number, z: number) => {
    for (const s of roadSegs) {
      if (x < Math.min(s.a.x,s.b.x)-12 || x > Math.max(s.a.x,s.b.x)+12) continue;
      if (z < Math.min(s.a.z,s.b.z)-12 || z > Math.max(s.a.z,s.b.z)+12) continue;
      if (distanceToSegment({ x, z }, s.a, s.b).dist < s.w / 2 + 2.8) return false;
    }
    return true;
  };
  const clearOfBuildings = (x: number, z: number) =>
    !data.buildings.some(
      (b) => x > b.bbox.minX - 3.2 && x < b.bbox.maxX + 3.2 && z > b.bbox.minZ - 3.2 && z < b.bbox.maxZ + 3.2 &&
        (pointInPolygon({ x, z }, b.polygon) || b.polygon.some((p,i) => distanceToSegment({x,z},p,b.polygon[(i+1)%b.polygon.length]).dist < 3.2)),
    );
  const clearOfSportsAndWater = (x: number, z: number) => {
    if (excludedAreas.some(
      (a) => x >= a.minX && x <= a.maxX && z >= a.minZ && z <= a.maxZ && pointInPolygon({ x, z }, a.poly),
    )) return false;
    // Keep public statue courts, AB 1 entrance vista, rail crossing & welcome pavilion clean
    for (const pl of data.places) {
      if (/statue/i.test(pl.name) && Math.hypot(x - pl.x, z - pl.z) < 22) return false;
    }
    if (Math.hypot(x - 42.9, z - 512.3) < 20) return false;
    if (Math.hypot(x - 66.5, z - 491.5) < 18) return false;
    if (data.railways?.length) {
      for (const rw of data.railways) {
        for (let ri = 0; ri < rw.points.length - 1; ri++) {
          const ra = rw.points[ri], rb = rw.points[ri + 1];
          if (x < Math.min(ra.x,rb.x)-12 || x > Math.max(ra.x,rb.x)+12) continue;
          if (z < Math.min(ra.z,rb.z)-12 || z > Math.max(ra.z,rb.z)+12) continue;
          if (distanceToSegment({ x, z }, ra, rb).dist < 6.5) return false;
        }
      }
    }
    return true;
  };
  const targetTrees = isSmall ? 1650 : 3000;
  const cells = new Map<string, {x:number;z:number}[]>();
  const cellSize = 6;
  const addTree = (x:number,z:number) => {
    if (!clearOfBuildings(x,z) || !clearOfRoads(x,z) || !clearOfSportsAndWater(x,z)) return;
    const ix=Math.floor(x/cellSize), iz=Math.floor(z/cellSize);
    for(let a=-1;a<=1;a++) for(let b=-1;b<=1;b++)
      if(cells.get(`${ix+a},${iz+b}`)?.some(p=>Math.hypot(p.x-x,p.z-z)<cellSize)) return;
    const key=`${ix},${iz}`; const bucket=cells.get(key)??[];
    bucket.push({x,z}); cells.set(key,bucket);
    treePositions.push({x,z,s:0.72+rand()*1.0});
  };
  // Public roadside landscaping is illustrative, not an inventory of actual trees.
  if(data.campusBoundary) for (const road of roadSegs) {
    const dx=road.b.x-road.a.x,dz=road.b.z-road.a.z,len=Math.hypot(dx,dz);
    for(let d=8;d<len-6 && treePositions.length<targetTrees*0.26;d+=15) for(const side of [-1,1]) {
      const x=road.a.x+dx*d/len-dz/len*(road.w/2+5)*side;
      const z=road.a.z+dz*d/len+dx/len*(road.w/2+5)*side;
      if(pointInPolygon({x,z},data.campusBoundary.polygon)) addTree(x,z);
    }
  }
  let attempts = 0;
  while (treePositions.length < targetTrees && attempts < targetTrees * 16) {
    attempts++;
    let x: number, z: number;
    if (greenAreas.length && rand() < 0.42) {
      const area = greenAreas[Math.floor(rand() * greenAreas.length)];
      const xs = area.polygon.map((p) => p.x);
      const zs = area.polygon.map((p) => p.z);
      x = Math.min(...xs) + rand() * (Math.max(...xs) - Math.min(...xs));
      z = Math.min(...zs) + rand() * (Math.max(...zs) - Math.min(...zs));
      if (!pointInPolygon({ x, z }, area.polygon)) continue;
    } else if (rand() < 0.38 && data.buildings.length) {
      const b = data.buildings[Math.floor(rand() * data.buildings.length)];
      const ang = rand() * Math.PI * 2;
      const rad = 18 + rand() * 82;
      x = b.centroid.x + Math.cos(ang) * rad;
      z = b.centroid.z + Math.sin(ang) * rad;
    } else {
      x = data.bounds.minX + rand() * (data.bounds.maxX - data.bounds.minX);
      z = data.bounds.minZ + rand() * (data.bounds.maxZ - data.bounds.minZ);
    }
    if (data.campusBoundary && !pointInPolygon({x,z}, data.campusBoundary.polygon) && rand()<0.60) continue;
    addTree(x,z);
  }
  const trunkGeo = new THREE.CylinderGeometry(0.2, 0.35, 3.8, isSmall ? 5 : 6);
  // Organic 4-lobe tropical broadleaf crown merged into ONE InstancedMesh (ZERO extra draw calls!)
  const lobeSpecs: [number, number, number, number, number, number][] = [
    [0, 0.55, 0, 2.35, 1.85, 2.25],
    [-1.45, -0.05, 0.75, 1.85, 1.45, 1.8],
    [1.35, 0.05, -0.65, 1.9, 1.5, 1.75],
    [0.2, -0.1, 1.45, 1.75, 1.4, 1.7],
  ];
  const lSegW = isSmall ? 5 : 6;
  const lSegH = isSmall ? 4 : 5;
  const lobes = lobeSpecs.map(([ox, oy, oz, rx, ry, rz]) => {
    const g = new THREE.SphereGeometry(1, lSegW, lSegH);
    g.scale(rx, ry, rz);
    g.translate(ox, oy, oz);
    return g;
  });
  const canopyGeo = mergeGeometries(lobes, false) ?? new THREE.SphereGeometry(3.0, lSegW, lSegH);
  lobes.forEach((g) => g.dispose());
  const broadleafPositions = treePositions.filter((_,i)=>i%5!==0);
  const trunks = new THREE.InstancedMesh(
    trunkGeo, new THREE.MeshStandardMaterial({ color: '#6e5036', roughness: 0.96 }), broadleafPositions.length,
  );
  // Lush natural tropical broadleaf canopies (deep Coimbatore emerald/olive/mango greens!)
  const canopies = new THREE.InstancedMesh(
    canopyGeo,
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.94, flatShading: true }),
    broadleafPositions.length,
  );
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const color = new THREE.Color();
  broadleafPositions.forEach((p, i) => {
    const yawQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, (i * 2.39996) % (Math.PI * 2), 0));
    m.compose(new THREE.Vector3(p.x, 1.9 * p.s, p.z), q, new THREE.Vector3(p.s, p.s, p.s));
    trunks.setMatrixAt(i, m);
    m.compose(
      new THREE.Vector3(p.x, (3.4 + 2.0) * p.s, p.z), yawQ,
      new THREE.Vector3(p.s * (0.95 + (i % 3) * 0.12), p.s * (0.86 + (i % 5) * 0.06), p.s * (0.94 + (i % 4) * 0.1)),
    );
    canopies.setMatrixAt(i, m);
    // Natural deep sunlit Coimbatore greens + rare flowering gulmohar/tabebuia accent trees (~4%)
    if (i % 27 === 4) {
      color.setHSL(0.055 + (i % 3) * 0.012, 0.56, 0.34);
    } else {
      color.setHSL(0.23 + (i % 9) * 0.009, 0.35 + (i % 4) * 0.032, 0.19 + (i % 6) * 0.02);
    }
    canopies.setColorAt(i, color);
  });
  trunks.castShadow = true;
  canopies.castShadow = true;
  const treesGroup = new THREE.Group();
  treesGroup.add(trunks, canopies);
  // Soft contact-shadow discs under trees for grounded architectural miniature look
  const treeShadows = new THREE.InstancedMesh(
    new THREE.CircleGeometry(2.8, 12),
    new THREE.MeshBasicMaterial({ color: '#2b471e', transparent: true, opacity: 0.2, depthWrite: false }),
    treePositions.length,
  );
  const flatQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  treePositions.forEach((p, i) => {
    m.compose(new THREE.Vector3(p.x + 0.6, 0.055, p.z + 0.6), flatQ, new THREE.Vector3(p.s, p.s, 1));
    treeShadows.setMatrixAt(i, m);
  });
  treesGroup.add(treeShadows);
  // Varied tropical planting: low shrubs, same clearance rules.
  const shrubPositions = treePositions.filter((_, i) => i % 3 === 0)
    .map((p) => ({ x: p.x + 2.4, z: p.z + 1.6, s: p.s * 0.56 }))
    .filter((p) => clearOfBuildings(p.x, p.z) && clearOfRoads(p.x, p.z) && clearOfSportsAndWater(p.x, p.z));
  const shrubs = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1.15, 8, 6),
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 }),
    shrubPositions.length,
  );
  shrubPositions.forEach((p, i) => {
    m.compose(new THREE.Vector3(p.x, 0.7 * p.s, p.z), q, new THREE.Vector3(p.s * 1.15, p.s * 0.72, p.s));
    shrubs.setMatrixAt(i, m);
    color.setHSL(0.25 + (i % 6) * 0.012, 0.48, 0.31 + (i % 4) * 0.035);
    shrubs.setColorAt(i, color);
  });
  shrubs.castShadow = false;
  treesGroup.add(shrubs);
  const palmPositions = treePositions.filter((_, i) => i % 5 === 0);
  const palmTrunks = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.16, 0.3, 1, 7),
    new THREE.MeshStandardMaterial({ color: '#7d7a72', roughness: 0.95 }),
    palmPositions.length,
  );
  const palmShafts = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.23, 0.19, 1.1, 7),
    new THREE.MeshStandardMaterial({ color: '#5d7d4a', roughness: 0.8 }),
    palmPositions.length,
  );
  const FRONDS = 10;
  const frondGeo = new THREE.ConeGeometry(0.48, 4.4, 5);
  frondGeo.translate(0, 2.2, 0);
  frondGeo.scale(1, 1, 0.28);
  const palmFronds = new THREE.InstancedMesh(
    frondGeo,
    new THREE.MeshStandardMaterial({ color: '#2e5d33', roughness: 1, flatShading: true, side: THREE.DoubleSide }),
    palmPositions.length * FRONDS,
  );
  palmPositions.forEach((p, i) => {
    const h = 10.5 * p.s;
    const lean = new THREE.Quaternion().setFromEuler(
      new THREE.Euler((i % 5 - 2) * 0.02, i * 1.7, (i % 3 - 1) * 0.04),
    );
    m.compose(new THREE.Vector3(p.x, h / 2, p.z), lean, new THREE.Vector3(1, h, 1));
    palmTrunks.setMatrixAt(i, m);
    m.compose(new THREE.Vector3(p.x, h + 0.45, p.z), lean, new THREE.Vector3(1, 1, 1));
    palmShafts.setMatrixAt(i, m);
    for (let f = 0; f < FRONDS; f++) {
      const a = i * 1.7 + (f / FRONDS) * Math.PI * 2;
      const droop = 0.85 + (f % 3) * 0.22;
      const fq = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(Math.sin(a) * droop, 0, -Math.cos(a) * droop),
      );
      const fs = 0.9 + ((i + f) % 4) * 0.12;
      m.compose(new THREE.Vector3(p.x, h + 1.0, p.z), fq, new THREE.Vector3(fs, fs, fs));
      palmFronds.setMatrixAt(i * FRONDS + f, m);
    }
  });
  palmTrunks.castShadow = true;
  palmFronds.castShadow = true;
  treesGroup.add(palmTrunks, palmShafts, palmFronds);
  // Clipped hedges along main roads (R04), instanced boxes, clear of buildings.
  {
    const spots: { x: number; z: number; rot: number }[] = [];
    for (const road of data.roads) {
      if (!road.drivable || road.width < 6) continue;
      for (let i = 0; i < road.points.length - 1 && spots.length < 420; i++) {
        const a = road.points[i];
        const b = road.points[i + 1];
        const len = Math.hypot(b.x - a.x, b.z - a.z);
        if (len < 6) continue;
        const ux = (b.x - a.x) / len;
        const uz = (b.z - a.z) / len;
        for (let d = 5; d < len - 3; d += 11) {
          for (const side of [-1, 1]) {
            const x = a.x + ux * d + -uz * side * (road.width / 2 + 3.4);
            const z = a.z + uz * d + ux * side * (road.width / 2 + 3.4);
            if (!clearOfBuildings(x, z) || !clearOfRoads(x,z) || !clearOfSportsAndWater(x,z)) continue;
            spots.push({ x, z, rot: Math.atan2(ux, uz) + Math.PI / 2 });
          }
        }
      }
    }
    const hedges = new THREE.InstancedMesh(
      new THREE.BoxGeometry(10, 0.95, 1.15),
      new THREE.MeshStandardMaterial({ color: '#2c5a30', roughness: 1, flatShading: true }),
      spots.length,
    );
    spots.forEach((p, i) => {
      const hq = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, p.rot, 0));
      m.compose(new THREE.Vector3(p.x, 0.48, p.z), hq, new THREE.Vector3(1, 1, 1));
      hedges.setMatrixAt(i, m);
      color.setHSL(0.32, 0.42, 0.24 + (i % 4) * 0.025);
      hedges.setColorAt(i, color);
    });
    hedges.castShadow = true;
    treesGroup.add(hedges);
  }
  group.add(treesGroup);

  // ---- lamps along drivable roads, instanced (keep spawn + junctions unobstructed!).
  const lampPoints: LocalPoint[] = [];
  const spawnClear = { x: 0, z: 0 };
  for (const road of data.roads) {
    if (!road.drivable || road.width < 5) continue;
    let carry = rand() * 30;
    for (let i = 0; i < road.points.length - 1 && lampPoints.length < 220; i++) {
      const a = road.points[i];
      const b = road.points[i + 1];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      for (let d = carry; d < len; d += 52) {
        if (d < 4 || d > len - 4) continue;
        const t = d / (len || 1);
        const nx = (-(b.z - a.z) / (len || 1)) * (road.width / 2 + 2.4);
        const nz = ((b.x - a.x) / (len || 1)) * (road.width / 2 + 2.4);
        const lx = a.x + (b.x - a.x) * t + nx;
        const lz = a.z + (b.z - a.z) * t + nz;
        if (Math.hypot(lx - spawnClear.x, lz - spawnClear.z) < 22) continue;
        lampPoints.push({ x: lx, z: lz });
      }
      carry = (carry + len) % 52;
    }
  }
  const lampMaterial = new THREE.MeshStandardMaterial({
    color: '#fff3cf', emissive: '#ffca6a', emissiveIntensity: 0.15,
  });
  const poles = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.1, 0.15, 5.8, 6),
    new THREE.MeshStandardMaterial({ color: '#3d454c', roughness: 0.7 }),
    lampPoints.length,
  );
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.4, 10, 8), lampMaterial, lampPoints.length);
  lampPoints.forEach((p, i) => {
    m.compose(new THREE.Vector3(p.x, 2.9, p.z), q, new THREE.Vector3(1, 1, 1));
    poles.setMatrixAt(i, m);
    m.compose(new THREE.Vector3(p.x, 5.9, p.z), q, new THREE.Vector3(1, 1, 1));
    bulbs.setMatrixAt(i, m);
  });
  const lampsGroup = new THREE.Group();
  lampsGroup.add(poles, bulbs);
  group.add(lampsGroup);

  // ---- labels for named places (decluttered by LOD in the scene loop).
  const labels: OsmLabel[] = [];
  const buildingById = new Map(data.buildings.map((b) => [b.id, b]));
  const sorted = [...data.places].sort(
    (a, b) => LABEL_PRIORITY[b.category] - LABEL_PRIORITY[a.category],
  );
  for (const place of sorted.slice(0, 160)) {
    const priority = LABEL_PRIORITY[place.category];
    const sprite = labelSprite(place.name, priority, place.category);
    const building = buildingById.get(place.refId);
    sprite.position.set(place.x, (building?.height ?? 4) + 9, place.z);
    sprite.visible = priority >= 3;
    group.add(sprite);
    labels.push({ sprite, x: place.x, z: place.z, priority });
  }

  return {
    group, buildingMesh, faceRanges, labels, lampMaterial, waterMaterial,
    layers: { trees: treesGroup, lamps: lampsGroup },
  };
}

/** Simple original car for drive mode. Forward = -Z of the group. */
export function buildCar(): THREE.Group {
  const car = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.35, metalness: 0.4 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.62, 4.3), bodyMat);
  body.position.y = 0.62;
  body.castShadow = true;
  car.add(body);
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.65, 0.58, 2.1),
    new THREE.MeshStandardMaterial({ color: '#22303a', roughness: 0.15, metalness: 0.5 }),
  );
  cabin.position.set(0, 1.18, 0.15);
  cabin.castShadow = true;
  car.add(cabin);
  const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 16);
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#1c1c1e', roughness: 0.9 });
  for (const [x, z] of [[-0.85, -1.45], [0.85, -1.45], [-0.85, 1.45], [0.85, 1.45]] as const) {
    const wheel = new THREE.Mesh(wheelGeo, wheelMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(x, 0.36, z);
    car.add(wheel);
  }
  const lightMat = new THREE.MeshStandardMaterial({ color: '#fff6cf', emissive: '#ffdf8a', emissiveIntensity: 0.9 });
  for (const x of [-0.62, 0.62]) {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.08), lightMat);
    head.position.set(x, 0.68, -2.16);
    car.add(head);
  }
  return car;
}
