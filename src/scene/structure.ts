import { FULL_EXTERIOR_IDS } from './fullArchitecture';
/**
 * Polygon-faithful structural reconstruction layer (AmritaVerse 4.0):
 * reusable procedural architectural components instanced/merged directly
 * along the REAL OpenStreetMap building footprint edges and strictly INSIDE
 * the actual building polygons (no floating bounding-box slabs over concave
 * courtyards like AB 2, AB 1, or Central Library!).
 */
import * as THREE from 'three';
import {
  distanceToSegment, pointInPolygon,
  type OsmBuilding, type OsmData,
} from '../gis/osm';
import type { LocalPoint } from '../gis/projection';
import { isAcademicBlockOne } from '../data/confidence';
import {
  computeCourtyardHole, interiorAnchor, interiorGridPoints, polygonAreaM2, polygonEdges,
  selectEntranceEdge,
} from './polyGeom';

export const COMPONENT_REGISTRY = [
  { id: 'window-unit', kind: 'instanced', detail: 'recessed frame + sill + reflective glazing on true edges' },
  { id: 'column', kind: 'instanced', detail: 'round entrance/corridor column with capital' },
  { id: 'railing-baluster', kind: 'instanced', detail: 'balcony balusters along facade edges' },
  { id: 'parapet', kind: 'merged', detail: 'exact per-edge roof parapet band' },
  { id: 'floor-band', kind: 'merged', detail: 'exact per-edge floor separation bands' },
  { id: 'roof-tile', kind: 'merged', detail: 'terracotta hip/vaulted roofs' },
  { id: 'solar-array', kind: 'instanced', detail: 'tilted PV panels strictly inside roof polygons (approx)' },
  { id: 'entrance-canopy', kind: 'merged', detail: 'road-facing portico canopy + columns + steps + signage' },
  { id: 'covered-corridor', kind: 'merged', detail: 'edge-aligned ground corridor' },
  { id: 'stair-bulkhead', kind: 'merged', detail: 'rooftop stair/lift bulkheads + tanks anchored inside roof' },
  { id: 'courtyard', kind: 'merged', detail: 'flower beds & benches outside entrance edges' },
] as const;

export function seeded(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic terrain patch class: 0 sunlit grass, 1 warm dry grass, 2 soft soil, 3 lush. */
export function terrainPatch(x: number, z: number): number {
  const n =
    Math.sin(x * 0.011 + Math.sin(z * 0.007) * 2.1) *
    Math.cos(z * 0.009 + Math.sin(x * 0.005) * 1.7);
  const m = Math.sin((x + z) * 0.0035) * Math.cos((x - z) * 0.0042);
  if (n > 0.62) return 2;
  if (n > 0.28) return 1;
  if (m < -0.55) return 3;
  return 0;
}

/**
 * Catmull-Rom smoothing of a road polyline for rendering. Endpoints are
 * preserved exactly; sharp turns (>55°) keep their vertex so junction
 * topology is not rounded away. Routing keeps the original graph.
 */
export function smoothRoadPoints(points: LocalPoint[], subdiv = 3): LocalPoint[] {
  if (points.length < 3) return points.map((p) => ({ ...p }));
  const out: LocalPoint[] = [{ ...points[0] }];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const v1 = { x: p1.x - p0.x, z: p1.z - p0.z };
    const v2 = { x: p2.x - p1.x, z: p2.z - p1.z };
    const sharp =
      Math.hypot(v1.x, v1.z) > 0 && Math.hypot(v2.x, v2.z) > 0 &&
      (v1.x * v2.x + v1.z * v2.z) /
        (Math.hypot(v1.x, v1.z) * Math.hypot(v2.x, v2.z)) < 0.57;
    const steps = sharp ? 1 : subdiv;
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      const candidate = {
        x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        z: 0.5 * (2 * p1.z + (-p0.z + p2.z) * t +
          (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * t2 +
          (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * t3),
      };
      // Constrain the cosmetic spline to its mapped segment. A long adjacent
      // segment must not pull the pavement away from the navigation graph.
      const linear = { x: p1.x + (p2.x - p1.x) * t, z: p1.z + (p2.z - p1.z) * t };
      const dx = candidate.x - linear.x, dz = candidate.z - linear.z;
      const drift = Math.hypot(dx, dz);
      const gain = drift > 0.5 ? 0.5 / drift : 1;
      out.push({ x: linear.x + dx * gain, z: linear.z + dz * gain });
    }
  }
  out[out.length - 1] = { ...points[points.length - 1] };
  return out;
}

export function orthoFrustum(radius: number, aspect: number) {
  const halfH = Math.max(40, radius * 0.62);
  return { left: -halfH * aspect, right: halfH * aspect, top: halfH, bottom: -halfH };
}

export type LodLevel = 'near' | 'mid' | 'far';
export function lodLevel(distance: number): LodLevel {
  return distance < 480 ? 'near' : distance < 1050 ? 'mid' : 'far';
}

/** Clearance test used by vegetation: outside buildings, off roads, off pitches/pools/parking. */
export function vegetationClear(
  x: number, z: number, data: OsmData, margin = 2.6,
): boolean {
  for (const b of data.buildings) {
    if (x > b.bbox.minX - margin && x < b.bbox.maxX + margin &&
        z > b.bbox.minZ - margin && z < b.bbox.maxZ + margin &&
        pointInPolygon({ x, z }, b.polygon)) return false;
  }
  for (const a of data.areas ?? []) {
    if (a.kind === 'sports' || a.kind === 'water' || a.kind === 'parking') {
      const xs = a.polygon.map((p) => p.x);
      const zs = a.polygon.map((p) => p.z);
      if (x >= Math.min(...xs) - 2 && x <= Math.max(...xs) + 2 &&
          z >= Math.min(...zs) - 2 && z <= Math.max(...zs) + 2 &&
          pointInPolygon({ x, z }, a.polygon)) return false;
    }
  }
  for (const r of data.roads) {
    for (let i = 0; i < r.points.length - 1; i++) {
      const a = r.points[i];
      const b = r.points[i + 1];
      if (x < Math.min(a.x, b.x) - 12 || x > Math.max(a.x, b.x) + 12) continue;
      if (z < Math.min(a.z, b.z) - 12 || z > Math.max(a.z, b.z) + 12) continue;
      if (distanceToSegment({ x, z }, a, b).dist < r.width / 2 + margin) return false;
    }
  }
  return true;
}

/** Smooth organic sunlit meadow & Coimbatore soil texture (no pixelated grid!). */
export function makeTerrainTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d')!;
  const rand = seeded(20261231);
  // Bright sunlit lush tropical meadow base (matches Coimbatore/Kerala foothills)
  g.fillStyle = '#9bc464';
  g.fillRect(0, 0, 512, 512);
  // Toroidal wrapped radial gradients so 512x512 tiles SEAMLESSLY with zero visible seams!
  for (let i = 0; i < 420; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 24 + rand() * 72;
    const roll = rand();
    const rgba = roll < 0.38
      ? 'rgba(116, 174, 72, 0.25)'
      : roll < 0.72
        ? 'rgba(164, 204, 98, 0.22)'
        : 'rgba(198, 168, 108, 0.24)';
    for (const ox of [-512, 0, 512]) {
      for (const oy of [-512, 0, 512]) {
        const cx = x + ox;
        const cy = y + oy;
        if (cx < -r || cx > 512 + r || cy < -r || cy > 512 + r) continue;
        const grad = g.createRadialGradient(cx, cy, 2, cx, cy, r);
        grad.addColorStop(0, rgba);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = grad;
        g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
      }
    }
  }
  // Fine subtle grass grain
  for (let i = 0; i < 12000; i++) {
    const light = rand() > 0.5;
    g.fillStyle = light ? 'rgba(218,236,164,0.16)' : 'rgba(84,122,58,0.15)';
    g.fillRect(rand() * 512, rand() * 512, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// ---------------------------------------------------------------- materials
function makeMaterials() {
  const glass = new THREE.MeshStandardMaterial({
    color: '#2e5870', roughness: 0.14, metalness: 0.52, envMapIntensity: 1.25,
    emissive: '#ffca6a', emissiveIntensity: 0,
  });
  glass.name = 'lit-window';
  return {
    white: new THREE.MeshStandardMaterial({ color: '#faf6ee', roughness: 0.8 }),
    cream: new THREE.MeshStandardMaterial({ color: '#f3e3c6', roughness: 0.86 }),
    peach: new THREE.MeshStandardMaterial({ color: '#df9468', roughness: 0.88 }),
    peachDark: new THREE.MeshStandardMaterial({ color: '#c4754d', roughness: 0.88 }),
    terracotta: new THREE.MeshStandardMaterial({ color: '#b85636', roughness: 0.9 }),
    copper: new THREE.MeshStandardMaterial({ color: '#b86842', roughness: 0.55, metalness: 0.35 }),
    roofGrey: new THREE.MeshStandardMaterial({ color: '#c4c2ba', roughness: 0.9 }),
    solar: new THREE.MeshStandardMaterial({
      color: '#1b3556', roughness: 0.2, metalness: 0.6, envMapIntensity: 1.25,
    }),
    solarFrame: new THREE.MeshStandardMaterial({ color: '#cfd6dc', roughness: 0.45, metalness: 0.5 }),
    glass,
    frame: new THREE.MeshStandardMaterial({ color: '#fcfaf4', roughness: 0.78 }),
    recess: new THREE.MeshStandardMaterial({ color: '#8f6044', roughness: 0.92 }),
    hedge: new THREE.MeshStandardMaterial({ color: '#39703c', roughness: 0.95, flatShading: true }),
    paving: new THREE.MeshStandardMaterial({ color: '#d8ceb9', roughness: 0.94 }),
    gold: new THREE.MeshStandardMaterial({ color: '#d4a63a', roughness: 0.32, metalness: 0.75 }),
    steel: new THREE.MeshStandardMaterial({ color: '#a8b1b8', roughness: 0.45, metalness: 0.65 }),
  };
}

function addBox(
  parent: THREE.Object3D, w: number, h: number, d: number,
  mat: THREE.Material, x = 0, y = 0, z = 0, ry = 0, cast = true,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  m.castShadow = cast;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function signPlane(text: string, width: number, fg = '#4a2318', bg = '#faf6ee'): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 144;
  const g = c.getContext('2d')!;
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = '#c89b3c'; g.lineWidth = 8;
  g.strokeRect(4, 4, c.width - 8, c.height - 8);
  g.fillStyle = fg;
  g.font = '700 60px Georgia, serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, c.width / 2, c.height / 2 + 2, c.width - 48);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return new THREE.Mesh(
    new THREE.PlaneGeometry(width, Math.min(2.4, width / 7.2)),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }),
  );
}

type BuildingKind =
  | 'ab2' | 'ab3' | 'ab4' | 'asb' | 'cir' | 'library'
  | 'auditorium' | 'amriteshwari' | 'hostel' | 'canteen'
  | 'gym' | 'worship' | 'guest-house' | 'academic' | 'generic';

function kindOf(b: OsmBuilding): BuildingKind {
  const n = (b.name ?? '').toLowerCase();
  if (/academic block (2|ii)\b|\bab ?2\b/.test(n)) return 'ab2';
  if (/academic block (3|iii)\b|\bab ?3\b/.test(n)) return 'ab3';
  if (/academic block (4|iv)\b|\bab ?4\b/.test(n)) return 'ab4';
  if (/school of business|\basb\b/.test(n)) return 'asb';
  if (/corporate and industry|\bcir\b/.test(n)) return 'cir';
  if (b.category === 'library' || /library/.test(n)) return 'library';
  if (/amriteshwari/.test(n)) return 'amriteshwari';
  if (/auditorium/.test(n)) return 'auditorium';
  if (/guest house/.test(n)) return 'guest-house';
  if (/gym|aroyga|arogya/.test(n)) return 'gym';
  if (b.category === 'worship' || /shrine|temple|mandir/.test(n)) return 'worship';
  if (b.category === 'hostel') return 'hostel';
  if (b.category === 'food') return 'canteen';
  if (b.category === 'academic') return 'academic';
  return 'generic';
}

const SIGN_LABELS: Partial<Record<BuildingKind, string>> = {
  ab2: 'ACADEMIC BLOCK II',
  ab3: 'ACADEMIC BLOCK III',
  library: 'CENTRAL LIBRARY',
  asb: 'AMRITA SCHOOL OF BUSINESS',
  cir: 'CIR & PLACEMENTS',
  auditorium: 'AUDITORIUM',
  amriteshwari: 'AMRITESHWARI HALL',
  'guest-house': 'AMRITA GUEST HOUSE',
};

export interface StructureLayer {
  group: THREE.Group;
  detail: THREE.Group;
  update: (t: number, cameraDistance: number) => void;
  stats: { windows: number; columns: number; solarPanels: number; parapets: number; trees: number };
}

export function buildStructureLayer(data: OsmData, isSmall: boolean, onlyId?: string): StructureLayer {
  const M = makeMaterials();
  const group = new THREE.Group();
  const detail = new THREE.Group();
  group.add(detail);
  const rand = seeded(20261230);
  const stats = { windows: 0, columns: 0, solarPanels: 0, parapets: 0, trees: 0 };

  // Instanced component transform buckets
  const parapetMats: THREE.Matrix4[] = [];
  const bandMats: THREE.Matrix4[] = [];
  const pierMats: THREE.Matrix4[] = [];
  const winFrameMats: THREE.Matrix4[] = [];
  const winGlassMats: THREE.Matrix4[] = [];
  const colMats: THREE.Matrix4[] = [];
  const balMats: THREE.Matrix4[] = [];
  const solarMats: THREE.Matrix4[] = [];
  const solarFrameMats: THREE.Matrix4[] = [];
  const tankMats: THREE.Matrix4[] = [];
  const tmpM = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpE = new THREE.Euler();

  const push = (
    list: THREE.Matrix4[], x: number, y: number, z: number,
    ry: number, sx = 1, sy = 1, sz = 1, rx = 0,
  ) => {
    tmpE.set(rx, ry, 0, 'YXZ');
    tmpQ.setFromEuler(tmpE);
    tmpM.compose(new THREE.Vector3(x, y, z), tmpQ, new THREE.Vector3(sx, sy, sz));
    list.push(tmpM.clone());
  };

  const flowerCols = ['#cf5370', '#eca33c', '#eae5f4', '#b83c48'];
  const flowerMats: THREE.Matrix4[] = [];
  const flowerColors: THREE.Color[] = [];
  const courtTreeMats: THREE.Matrix4[] = [];
  const courtTrunkMats: THREE.Matrix4[] = [];
  // Instanced per-material box buckets (eliminates ~550 separate static Mesh draw calls!)
  const boxBuckets = new Map<THREE.Material, { mats: THREE.Matrix4[]; cast: boolean }>();
  const addStaticBox = (
    mat: THREE.Material, w: number, h: number, d: number,
    wx: number, wy: number, wz: number, ry = 0, cast = false,
  ) => {
    let bucket = boxBuckets.get(mat);
    if (!bucket) { bucket = { mats: [], cast }; boxBuckets.set(mat, bucket); }
    else if (cast) bucket.cast = true;
    tmpE.set(0, ry, 0, 'YXZ');
    tmpQ.setFromEuler(tmpE);
    tmpM.compose(new THREE.Vector3(wx, wy, wz), tmpQ, new THREE.Vector3(w, h, d));
    bucket.mats.push(tmpM.clone());
  };
  const addLocalBox = (
    ox: number, oz: number, rotY: number,
    w: number, h: number, d: number,
    mat: THREE.Material, lx: number, ly: number, lz: number, cast = false,
  ) => {
    const c = Math.cos(rotY);
    const s = Math.sin(rotY);
    addStaticBox(mat, w, h, d, ox + lx * c + lz * s, ly, oz - lx * s + lz * c, rotY, cast);
  };
  const nonHero = data.buildings.filter((b) => !isAcademicBlockOne(b.name) && (onlyId ? b.id === onlyId : !FULL_EXTERIOR_IDS.has(b.id)));

  for (const b of nonHero) {
    const kind = kindOf(b);
    const area = polygonAreaM2(b.polygon);
    const h = Math.max(4.5, b.height);
    const floors = Math.max(1, Math.round(h / 3.3));
    const edges = polygonEdges(b.polygon);
    if (!edges.length) continue;

    const isMajor = kind !== 'generic' || area > 500;
    const isAcademicOrHostel = [
      'ab2', 'ab3', 'ab4', 'asb', 'cir', 'library', 'hostel', 'academic', 'guest-house',
    ].includes(kind);

    // 1. Exact per-edge parapet walls (terracotta trim on AB-3/hostels/canteen, crisp cream elsewhere)
    for (const e of edges) {
      const ph = isMajor ? 0.95 : 0.55;
      const matList = kind === 'ab3' || kind === 'hostel' || kind === 'ab2' || kind === 'canteen'
        ? bandMats : parapetMats;
      push(
        matList,
        e.mid.x + e.nx * 0.1, h + ph / 2, e.mid.z + e.nz * 0.1,
        e.rotY, e.length + 0.35, ph, 0.45,
      );
      stats.parapets++;
    }

    // 2. Exact per-edge floor separation bands & architectural piers
    if (isMajor && floors >= 2) {
      for (const e of edges) {
        if (e.length < 3.5) continue;
        for (let fl = 1; fl < floors; fl++) {
          const y = (h / floors) * fl;
          push(
            bandMats,
            e.mid.x + e.nx * 0.16, y, e.mid.z + e.nz * 0.16,
            e.rotY, e.length + 0.25, 0.34, 0.32,
          );
        }
        // Vertical peach piers on AB 3, AB 2, CIR, ASB, Library & long hostels
        if (
          (kind === 'ab3' || kind === 'ab2' || kind === 'library' || kind === 'cir' || kind === 'asb') &&
          e.length >= 12
        ) {
          const pierSpacing = kind === 'ab3' ? 8.5 : 10.5;
          const nPiers = Math.max(2, Math.floor(e.length / pierSpacing));
          for (let i = 0; i <= nPiers; i++) {
            const t = i / nPiers;
            const px = e.a.x + (e.b.x - e.a.x) * t + e.nx * 0.22;
            const pz = e.a.z + (e.b.z - e.a.z) * t + e.nz * 0.22;
            push(pierMats, px, h / 2, pz, e.rotY, kind === 'ab3' ? 1.05 : 0.72, h, 0.48);
          }
        }
      }
    }

    // 3. Recessed window units strictly aligned along EVERY real polygon edge
    if (isMajor) {
      const winSpacing = kind === 'ab3' || kind === 'library' ? 4.4 : 5.2;
      const winCap = isSmall ? 8500 : 16000;
      for (const e of edges) {
        if (e.length < 5.5 || winFrameMats.length >= winCap) continue;
        const cols = Math.max(1, Math.floor((e.length - 1.6) / winSpacing));
        const usableLen = e.length - 2.0;
        for (let fl = 0; fl < floors; fl++) {
          const y = 1.9 + fl * (h / floors);
          if (y > h - 1.0) continue;
          for (let ci = 0; ci < cols; ci++) {
            const frac = cols === 1 ? 0.5 : (ci + 0.5) / cols;
            const u = -usableLen / 2 + frac * usableLen;
            const wx = e.mid.x + e.tx * u;
            const wz = e.mid.z + e.tz * u;
            const wScale = kind === 'ab3' ? 1.15 : kind === 'library' ? 1.25 : 0.95;
            push(winFrameMats, wx + e.nx * 0.12, y, wz + e.nz * 0.12, e.rotY, wScale, 1, 1);
            push(winGlassMats, wx + e.nx * 0.22, y, wz + e.nz * 0.22, e.rotY, wScale, 1, 1);
          }
        }
      }
    }

    // 4. Landmark-specific entrance portico, signage, columns, balconies & roofs
    const entrance = selectEntranceEdge(b.polygon, b.centroid, data.roads, 14);
    if (entrance && (kind !== 'generic' || area > 950)) {
      const ew = Math.min(entrance.length * 0.55, kind === 'ab2' || kind === 'ab3' || kind === 'library' ? 32 : 20);
      const porchD = kind === 'ab2' || kind === 'ab3' || kind === 'library' ? 6.2 : 4.4;
      const porchH = Math.min(h * 0.45, kind === 'library' || kind === 'auditorium' ? 6.2 : 4.9);

      const porch = new THREE.Group();
      porch.position.set(entrance.mid.x, 0, entrance.mid.z);
      porch.rotation.y = entrance.rotY;

      // Canopy slab + white fascia band
      const roofMat = kind === 'canteen' || kind === 'worship' || kind === 'amriteshwari' ? M.terracotta : M.white;
      const ex = entrance.mid.x;
      const ez = entrance.mid.z;
      const er = entrance.rotY;
      addLocalBox(ex, ez, er, ew + 2.4, 0.65, porchD, roofMat, 0, porchH, porchD / 2, true);
      addLocalBox(ex, ez, er, ew + 2.6, 1.1, 0.42, M.white, 0, porchH + 0.72, porchD - 0.18, false);

      // Fascia signage on named landmark buildings (only sign plane stays a textured Mesh)
      const signText = SIGN_LABELS[kind] ?? (b.name && area > 950 ? b.name.toUpperCase().slice(0, 26) : null);
      if (signText) {
        const sMesh = signPlane(signText, Math.min(ew * 0.92, 24));
        const sc = Math.cos(er), ss = Math.sin(er);
        sMesh.position.set(ex + (porchD + 0.08) * ss, porchH + 0.72, ez + (porchD + 0.08) * sc);
        sMesh.rotation.y = er;
        detail.add(sMesh);
      }

      // Entrance steps + dark glass doorway recess (instanced!)
      for (let s = 0; s < 3; s++) {
        addLocalBox(ex, ez, er, ew * 0.72 - s * 1.2, 0.22, 1.0, M.paving, 0, 0.11 + s * 0.2, porchD + 0.9 - s * 0.75, false);
      }
      addLocalBox(ex, ez, er, ew * 0.85, Math.max(2.8, porchH - 0.4), 0.35, M.glass, 0, (porchH - 0.4) / 2, 0.18, false);

      // Portico columns (instanced)
      const colCount = Math.max(2, Math.min(6, Math.round(ew / 5.2) + 1));
      for (let i = 0; i < colCount; i++) {
        const u = -ew / 2 + (i * ew) / Math.max(1, colCount - 1);
        const wx = ex + entrance.tx * u + entrance.nx * (porchD - 0.75);
        const wz = ez + entrance.tz * u + entrance.nz * (porchD - 0.75);
        push(colMats, wx, porchH / 2, wz, 0, 0.95, porchH / 4.4, 0.95);
      }

      // Flanking flower beds (instanced hedges + ONE instanced blossom mesh!)
      if (isAcademicOrHostel && entrance.length > 20) {
        for (const side of [-1, 1]) {
          const bx = side * (ew / 2 + 4.2);
          if (Math.abs(bx) < entrance.length / 2 + 2) {
            addLocalBox(ex, ez, er, 6.2, 0.48, 2.0, M.hedge, bx, 0.24, 2.4, false);
            const fCol = new THREE.Color(flowerCols[(b.id.length + (side > 0 ? 1 : 0)) % flowerCols.length]);
            const sc = Math.cos(er), ss = Math.sin(er);
            for (let i = 0; i < 6; i++) {
              const lx = bx - 2.3 + i * 0.92;
              const lz = 2.4 + (i % 2 ? 0.35 : -0.35);
              push(flowerMats, ex + lx * sc + lz * ss, 0.62, ez - lx * ss + lz * sc, 0);
              flowerColors.push(fCol);
            }
          }
        }
      }
      // Subtle top-floor balcony railing along the entrance facade
      if (isAcademicOrHostel && entrance.length > 18) {
        const bn = Math.min(36, Math.floor(entrance.length / 1.8));
        for (let i = 0; i < bn; i++) {
          const u = -entrance.length * 0.44 + (i * entrance.length * 0.88) / Math.max(1, bn - 1);
          push(
            balMats,
            ex + entrance.tx * u + entrance.nx * 0.62,
            h - 0.9,
            ez + entrance.tz * u + entrance.nz * 0.62,
            0,
          );
        }
        addLocalBox(ex, ez, er, entrance.length * 0.88, 0.14, 0.24, M.white, 0, h - 0.35, 0.62, false);
      }
      void porch;
    }

    // 5. Landmark-specific ROOF ARCHITECTURE strictly anchored inside the real footprint!
    const anchor = interiorAnchor(b.polygon, b.centroid, 14);
    if (kind === 'library' && anchor.clearance >= 6) {
      // Procedural fallback dome — cleanly hidden by glbLoader.ts when central-library-crown.glb loads!
      const rDome = Math.min(13, Math.max(6.5, anchor.clearance * 0.72));
      const libGrp = new THREE.Group();
      libGrp.name = 'procedural-library-dome';
      libGrp.userData.anchor = { x: anchor.point.x, y: h, z: anchor.point.z, rotY: 0, scale: rDome / 12.0 };
      const drum = new THREE.Mesh(
        new THREE.CylinderGeometry(rDome * 1.04, rDome * 1.08, 2.2, 28),
        M.cream,
      );
      drum.position.set(anchor.point.x, h + 1.1, anchor.point.z);
      drum.castShadow = true; drum.receiveShadow = true;
      libGrp.add(drum);
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(rDome, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2),
        M.copper,
      );
      dome.scale.set(1, 0.56, 1);
      dome.position.set(anchor.point.x, h + 2.1, anchor.point.z);
      dome.castShadow = true;
      libGrp.add(dome);
      const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.45, 2.4, 10), M.gold);
      finial.position.set(anchor.point.x, h + 2.1 + rDome * 0.56 + 1.1, anchor.point.z);
      libGrp.add(finial);
      detail.add(libGrp);
    } else if (kind === 'ab2' && entrance) {
      // Twin peach stair towers anchored safely just INSIDE the entrance wing!
      for (const side of [-1, 1]) {
        const u = side * Math.min(entrance.length * 0.34, 16);
        const tx = entrance.mid.x + entrance.tx * u - entrance.nx * 3.6;
        const tz = entrance.mid.z + entrance.tz * u - entrance.nz * 3.6;
        if (!pointInPolygon({ x: tx, z: tz }, b.polygon)) continue;
        addBox(detail, 6.8, 3.6, 6.8, M.peach, tx, h + 1.8, tz, entrance.rotY);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(5.2, 3.1, 4), M.terracotta);
        cap.rotation.y = entrance.rotY + Math.PI / 4;
        cap.position.set(tx, h + 5.15, tz);
        cap.castShadow = true;
        detail.add(cap);
      }
    } else if ((kind === 'auditorium' || kind === 'amriteshwari') && entrance) {
      // Ribbed bright silver-white barrel roof framed by terracotta gable eaves (procedural fallback;
      // cleanly hidden by glbLoader.ts when auditorium-vault.glb loads for the Auditorium!)
      const edgesSorted = [...edges].sort((a, b2) => b2.length - a.length);
      const mainEdge = edgesSorted[0];
      const wLen = mainEdge.length;
      const dSpan = Math.max(12, Math.min(38, area / Math.max(12, wLen)));
      const roofCol = kind === 'auditorium' ? M.steel : M.terracotta;
      const audGrp = new THREE.Group();
      if (kind === 'auditorium') {
        audGrp.name = 'procedural-auditorium-roof';
        audGrp.userData.anchor = {
          x: anchor.point.x, y: h, z: anchor.point.z,
          rotY: mainEdge.rotY + Math.PI / 2,
          scaleX: dSpan / 30.0,
          scaleZ: wLen / 82.0,
        };
      }
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(dSpan * 0.46, dSpan * 0.46, wLen * 0.88, 28, 1, false, 0, Math.PI),
        roofCol,
      );
      barrel.rotation.order = 'YXZ';
      barrel.rotation.y = mainEdge.rotY;
      barrel.rotation.z = Math.PI / 2;
      barrel.scale.set(0.32, 1, 1);
      barrel.position.set(anchor.point.x, h + 0.25, anchor.point.z);
      barrel.castShadow = true;
      audGrp.add(barrel);
      // Terracotta fascia eaves along both long sides
      for (const side of [-1, 1]) {
        const ex = anchor.point.x + mainEdge.nx * side * (dSpan * 0.44);
        const ez = anchor.point.z + mainEdge.nz * side * (dSpan * 0.44);
        addBox(audGrp, 2.2, 0.55, wLen * 0.94, M.terracotta, ex, h + 0.45, ez, mainEdge.rotY + Math.PI / 2);
      }
      detail.add(audGrp);
    } else if (kind === 'cir' && anchor.clearance >= 8) {
      // CIR grand central glazed skylight atrium (procedural fallback; replaced by cir-atrium.glb!)
      const rot = entrance?.rotY ?? 0;
      const sw = Math.min(26, anchor.clearance * 1.15);
      const sd = Math.min(14, anchor.clearance * 0.72);
      const cirGrp = new THREE.Group();
      cirGrp.name = 'procedural-cir-atrium';
      cirGrp.userData.anchor = {
        x: anchor.point.x, y: h, z: anchor.point.z,
        rotY: rot,
        scaleX: sw / 24.0,
        scaleZ: sd / 14.0,
      };
      addBox(cirGrp, sw + 1.4, 0.9, sd + 1.4, M.white, anchor.point.x, h + 0.45, anchor.point.z, rot);
      const sky = new THREE.Mesh(
        new THREE.BoxGeometry(sw, 0.45, sd),
        new THREE.MeshStandardMaterial({ color: '#6ba5cc', roughness: 0.16, metalness: 0.48 }),
      );
      sky.position.set(anchor.point.x, h + 1.05, anchor.point.z);
      sky.rotation.y = rot;
      cirGrp.add(sky);
      for (let m = -2; m <= 2; m++) {
        addBox(cirGrp, 0.35, 0.55, sd + 0.2, M.white,
          anchor.point.x + Math.cos(rot) * (m * sw * 0.2), h + 1.12, anchor.point.z - Math.sin(rot) * (m * sw * 0.2), rot);
      }
      detail.add(cirGrp);
    } else if (kind === 'hostel' && area >= 2100 && anchor.clearance >= 14) {
      // REAL open-air courtyard punched out in osmWorld.ts — add inner parapets,
      // terracotta sloped coping eaves, and GROUND-LEVEL courtyard trees (zero rooftop turf!).
      const court = computeCourtyardHole(b.polygon, 10.5, 14);
      if (court) {
        const innerEdges = polygonEdges(court.hole);
        for (const e of innerEdges) {
          push(parapetMats, e.mid.x, h + 0.45, e.mid.z, e.rotY, e.length + 0.35, 0.9, 0.42);
          push(bandMats, e.mid.x - e.nx * 0.12, h + 0.92, e.mid.z - e.nz * 0.12, e.rotY, e.length + 0.45, 0.28, 0.95);
        }
        const cc = Math.cos(court.rotY), ss = Math.sin(court.rotY);
        for (const sx of [-0.26, 0.26]) for (const sz of [-0.24, 0.24]) {
          const lx = sx * court.width;
          const lz = sz * court.depth;
          const tx = court.cx + lx * cc + lz * ss;
          const tz = court.cz - lx * ss + lz * cc;
          push(courtTrunkMats, tx, 1.5, tz, 0, 1, 1, 1);
          push(courtTreeMats, tx, 3.6, tz, 0, 1.15, 0.95, 1.15);
        }
      }
    } else if (kind === 'canteen') {
      // Terracotta pitched pavilion cap inside roof
      const rCap = new THREE.Mesh(new THREE.ConeGeometry(Math.min(14, Math.max(6, anchor.clearance * 1.1)), 3.2, 4), M.terracotta);
      rCap.rotation.y = Math.PI / 4 + (entrance?.rotY ?? 0);
      rCap.position.set(anchor.point.x, h + 1.6, anchor.point.z);
      rCap.castShadow = true;
      detail.add(rCap);
    } else if (kind === 'worship') {
      // Stepped South-Indian shrine spire (vimana/shikhara)
      const shBase = Math.min(6, Math.max(2.6, anchor.clearance * 0.8));
      for (let tier = 0; tier < 3; tier++) {
        const s = shBase * (1 - tier * 0.25);
        addBox(detail, s * 1.8, 1.4, s * 1.8, tier % 2 ? M.cream : M.terracotta, anchor.point.x, h + 0.7 + tier * 1.4, anchor.point.z);
      }
      const kalasha = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.8, 10), M.gold);
      kalasha.position.set(anchor.point.x, h + 5.2, anchor.point.z);
      detail.add(kalasha);
    } else if (isAcademicOrHostel && anchor.clearance >= 6) {
      // Rooftop stair bulkhead + overhead water tank safely inside the footprint
      const rot = entrance?.rotY ?? 0;
      addBox(detail, 5.8, 2.5, 4.8, M.cream, anchor.point.x, h + 1.25, anchor.point.z, rot);
      const tx = anchor.point.x + Math.cos(rot) * Math.min(6.5, anchor.clearance * 0.5);
      const tz = anchor.point.z - Math.sin(rot) * Math.min(6.5, anchor.clearance * 0.5);
      if (pointInPolygon({ x: tx, z: tz }, b.polygon)) {
        push(tankMats, tx, h + 1.2, tz, 0, 1, 1, 1);
      }
    }

    // 6. Tilted rooftop PV solar arrays — STRICTLY INSIDE the real polygon!
    if (isAcademicOrHostel && area >= 800 && kind !== 'library' && kind !== 'cir' && !(kind === 'hostel' && area >= 2200)) {
      const rot = entrance?.rotY ?? 0;
      const spacingU = kind === 'ab3' ? 5.6 : 7.8;
      const spacingV = kind === 'ab3' ? 3.8 : 5.8;
      const edgeMargin = kind === 'ab3' ? 4.2 : 4.6;
      const pts = interiorGridPoints(b.polygon, spacingU, spacingV, edgeMargin, rot);
      const maxPanels = kind === 'ab3' ? 96 : kind === 'ab2' ? 60 : 32;
      let count = 0;
      for (const p of pts) {
        if (count >= maxPanels) break;
        if (Math.hypot(p.x - anchor.point.x, p.z - anchor.point.z) < 5.5) continue;
        push(solarMats, p.x, h + 0.98, p.z, 0, 1, 1, 1, 0.34);
        push(solarFrameMats, p.x, h + 0.92, p.z, 0, 1, 1, 1, 0.34);
        count++;
      }
    }
  }

  // ---- Helper to create instanced meshes cleanly
  const makeInstanced = (
    geo: THREE.BufferGeometry, mat: THREE.Material, mats: THREE.Matrix4[], cast = true,
  ) => {
    const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, mats.length));
    mats.forEach((mm, i) => mesh.setMatrixAt(i, mm));
    mesh.count = mats.length;
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    detail.add(mesh);
    return mesh;
  };

  makeInstanced(new THREE.BoxGeometry(1, 1, 1), M.white, parapetMats, true);
  makeInstanced(new THREE.BoxGeometry(1, 1, 1), M.peach, bandMats, false);
  makeInstanced(new THREE.BoxGeometry(1, 1, 1), M.peach, pierMats, true);
  makeInstanced(new THREE.BoxGeometry(2.1, 2.35, 0.2), M.recess, winFrameMats, false);
  makeInstanced(new THREE.BoxGeometry(1.78, 2.02, 0.16), M.glass, winGlassMats, false);
  makeInstanced(new THREE.CylinderGeometry(0.32, 0.4, 4.4, 12), M.white, colMats, true);
  makeInstanced(new THREE.CylinderGeometry(0.08, 0.11, 1.0, 6), M.white, balMats, false);
  makeInstanced(new THREE.BoxGeometry(4.8, 0.14, 2.5), M.solar, solarMats, false);
  makeInstanced(new THREE.BoxGeometry(5.05, 0.1, 2.72), M.solarFrame, solarFrameMats, false);
  makeInstanced(new THREE.CylinderGeometry(1.5, 1.5, 2.1, 14), M.steel, tankMats, true);
  if (flowerMats.length) {
    const flMesh = makeInstanced(
      new THREE.IcosahedronGeometry(0.32, 0),
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.88 }),
      flowerMats, false,
    );
    flowerColors.forEach((col, i) => flMesh.setColorAt(i, col));
  }
  if (courtTrunkMats.length) {
    makeInstanced(
      new THREE.CylinderGeometry(0.16, 0.24, 3.0, 6),
      new THREE.MeshStandardMaterial({ color: '#6b4d34', roughness: 0.96 }),
      courtTrunkMats, false,
    );
  }
  if (courtTreeMats.length) {
    makeInstanced(
      new THREE.SphereGeometry(2.05, 9, 7),
      new THREE.MeshStandardMaterial({ color: '#3f7d3a', roughness: 0.88 }),
      courtTreeMats, true,
    );
  }
  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  for (const [mat, bucket] of boxBuckets) {
    if (bucket.mats.length) makeInstanced(unitBoxGeo, mat, bucket.mats, bucket.cast);
  }

  const fallbackStats: StructureLayer["stats"][] = [];
  if (!onlyId) {
    for (const b of data.buildings) {
      if (!FULL_EXTERIOR_IDS.has(b.id)) continue;
      const fallback = buildStructureLayer(data, isSmall, b.id);
      fallback.group.name = `building-details-${b.id}`;
      detail.add(fallback.group);
      fallbackStats.push(fallback.stats);
    }
  }

  // ---- Generalized decorative campus perimeter wall (convex hull of real OSM features,
  // +36 m buffer, automatic openings wherever drivable roads cross — illustrative, non-security).
  if (!onlyId) {
    const hullPts: LocalPoint[] = [];
    for (const b of data.buildings) {
      for (const p of b.polygon) hullPts.push(p);
    }
    for (const a of data.areas ?? []) {
      if (a.kind === 'sports' || a.kind === 'water') {
        for (const p of a.polygon) hullPts.push(p);
      }
    }
    if (hullPts.length >= 6) {
      // Andrew's monotone chain convex hull
      const sorted = [...hullPts].sort((p, q) => p.x - q.x || p.z - q.z);
      const cross = (o: LocalPoint, a: LocalPoint, b: LocalPoint) =>
        (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x);
      const lower: LocalPoint[] = [];
      for (const p of sorted) {
        while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
        lower.push(p);
      }
      const upper: LocalPoint[] = [];
      for (let i = sorted.length - 1; i >= 0; i--) {
        const p = sorted[i];
        while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
        upper.push(p);
      }
      const rawHull = [...lower.slice(0, -1), ...upper.slice(0, -1)];
      const cx = rawHull.reduce((s, p) => s + p.x, 0) / rawHull.length;
      const cz = rawHull.reduce((s, p) => s + p.z, 0) / rawHull.length;
      const hull = rawHull.map((p) => {
        const dx = p.x - cx, dz = p.z - cz;
        const l = Math.hypot(dx, dz) || 1;
        return { x: p.x + (dx / l) * 36, z: p.z + (dz / l) * 36 };
      });
      const wallMats: THREE.Matrix4[] = [];
      const plinthMats: THREE.Matrix4[] = [];
      const capMats: THREE.Matrix4[] = [];
      const pillarMats: THREE.Matrix4[] = [];
      const pillarCapMats: THREE.Matrix4[] = [];
      const drivableSegs = data.roads.filter((r) => r.drivable).flatMap((r) =>
        r.points.slice(0, -1).map((p, i) => ({ a: p, b: r.points[i + 1], w: r.width })),
      );
      const railSegs = (data.railways ?? []).flatMap((rw) =>
        rw.points.slice(0, -1).map((p, i) => ({ a: p, b: rw.points[i + 1] })),
      );
      const clearOfCorridors = (x: number, z: number) => {
        if (Math.hypot(x - 42.9, z - 512.3) < 28) return false;
        if (Math.hypot(x - 66.5, z - 491.5) < 20) return false;
        if (drivableSegs.some((s) => distanceToSegment({ x, z }, s.a, s.b).dist < s.w / 2 + 6.5)) return false;
        if (railSegs.some((s) => Math.abs(s.a.x - x) < 90 && Math.abs(s.a.z - z) < 90 && distanceToSegment({ x, z }, s.a, s.b).dist < 7.5)) return false;
        return true;
      };

      for (let i = 0; i < hull.length; i++) {
        const a = hull[i];
        const b = hull[(i + 1) % hull.length];
        const dx = b.x - a.x, dz = b.z - a.z;
        const len = Math.hypot(dx, dz);
        if (len < 6) continue;
        const steps = Math.max(1, Math.round(len / 14));
        const segLen = len / steps;
        const ry = Math.atan2(dx, dz);
        for (let k = 0; k < steps; k++) {
          const t0 = k / steps, t1 = (k + 1) / steps;
          const mx = a.x + dx * ((t0 + t1) / 2);
          const mz = a.z + dz * ((t0 + t1) / 2);
          if (!clearOfCorridors(mx, mz)) continue;
          // Continuous foundation plinth grounded cleanly below grade (-0.35 m)
          push(plinthMats, mx, 0.12, mz, ry, 0.96, 0.85, segLen + 0.14);
          // Cream/ivory masonry bay
          push(wallMats, mx, 1.42, mz, ry, 0.72, 2.15, segLen - 0.14);
          // Warm terracotta/sandstone coping cap
          push(capMats, mx, 2.58, mz, ry, 0.98, 0.24, segLen + 0.12);
          const px = a.x + dx * t0;
          const pz = a.z + dz * t0;
          if (clearOfCorridors(px, pz)) {
            push(pillarMats, px, 1.45, pz, ry, 1.08, 3.15, 1.08);
            push(pillarCapMats, px, 3.12, pz, ry, 1.32, 0.24, 1.32);
          }
        }
      }
      if (wallMats.length) {
        makeInstanced(unitBoxGeo, M.cream, plinthMats, false);
        makeInstanced(unitBoxGeo, M.white, wallMats, true);
        makeInstanced(unitBoxGeo, M.terracotta, capMats, false);
        makeInstanced(unitBoxGeo, M.cream, pillarMats, true);
        makeInstanced(unitBoxGeo, M.terracotta, pillarCapMats, false);
      }
    }
  }

  stats.windows = winFrameMats.length;
  stats.columns = colMats.length;
  stats.solarPanels = solarMats.length;
  for (const fallback of fallbackStats) for (const key of Object.keys(stats) as (keyof typeof stats)[]) stats[key] += fallback[key];
  void rand;

  let lastLod: LodLevel = 'near';
  const update = (_t: number, cameraDistance: number) => {
    const lod = lodLevel(cameraDistance);
    if (lod !== lastLod) {
      lastLod = lod;
      detail.visible = lod !== 'far';
    }
  };

  return { group, detail, update, stats };
}
