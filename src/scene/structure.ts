/**
 * Structural reconstruction layer (2026-12-29): reusable procedural
 * architectural components instanced/merged over the real OSM footprints,
 * patchwork terrain texture, smoothed road geometry helpers, sports-court
 * detail, dense clustered vegetation and compound/railway context.
 * Original models/code only — reference screenshots were a quality
 * benchmark, never copied. Solar arrays / courtyards are labelled
 * plausible approximations where not photo-verified (see docs).
 */
import * as THREE from 'three';
import {
  distanceToSegment, nearestRoadPoint, pointInPolygon,
  type OsmBuilding, type OsmData,
} from '../gis/osm';
import type { LocalPoint } from '../gis/projection';
import { isAcademicBlockOne } from '../data/confidence';

export const COMPONENT_REGISTRY = [
  { id: 'window-unit', kind: 'instanced', detail: 'frame + recess + reflective glass' },
  { id: 'column', kind: 'instanced', detail: 'round entrance/corridor column with capital' },
  { id: 'railing-baluster', kind: 'instanced', detail: 'balcony balusters' },
  { id: 'parapet', kind: 'merged', detail: 'roof parapet band per footprint edge' },
  { id: 'floor-band', kind: 'merged', detail: 'peach floor separation bands' },
  { id: 'roof-tile', kind: 'merged', detail: 'terracotta hip/skirt roofs' },
  { id: 'solar-array', kind: 'instanced', detail: 'tilted dark PV panels (plausible, labelled)' },
  { id: 'entrance-canopy', kind: 'merged', detail: 'canopy + steps + signage' },
  { id: 'covered-corridor', kind: 'merged', detail: 'colonnaded ground corridor' },
  { id: 'stair-bulkhead', kind: 'merged', detail: 'rooftop stair/lift structures + tanks' },
  { id: 'courtyard', kind: 'merged', detail: 'hedged court, paving, benches' },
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

/** Deterministic terrain patch class: 0 grass, 1 dry grass, 2 soil, 3 lush. */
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
      out.push({
        x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        z: 0.5 * (2 * p1.z + (-p0.z + p2.z) * t +
          (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * t2 +
          (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * t3),
      });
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
  return distance < 420 ? 'near' : distance < 950 ? 'mid' : 'far';
}

/** Clearance test used by vegetation: outside buildings, off roads. */
export function vegetationClear(
  x: number, z: number, data: OsmData, margin = 2.6,
): boolean {
  for (const b of data.buildings) {
    if (x > b.bbox.minX - margin && x < b.bbox.maxX + margin &&
        z > b.bbox.minZ - margin && z < b.bbox.maxZ + margin &&
        pointInPolygon({ x, z }, b.polygon)) return false;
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

/** Patchwork grass/dry-soil terrain texture (procedural, deterministic). */
export function makeTerrainTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 1024;
  const g = c.getContext('2d')!;
  const rand = seeded(20261229);
  const palette = ['#6fa653', '#93a95c', '#a98a5f', '#4e8547'];
  const cell = 16;
  for (let y = 0; y < 1024; y += cell) {
    for (let x = 0; x < 1024; x += cell) {
      g.fillStyle = palette[terrainPatch(x * 2.2, y * 2.2)];
      g.fillRect(x, y, cell, cell);
    }
  }
  for (let i = 0; i < 2600; i++) { // soft blotches / dry patches
    const x = rand() * 1024;
    const y = rand() * 1024;
    const r = 8 + rand() * 52;
    const grad = g.createRadialGradient(x, y, 1, x, y, r);
    const dry = rand() > 0.45;
    grad.addColorStop(0, dry ? 'rgba(176,148,96,0.30)' : 'rgba(62,116,54,0.30)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  for (let i = 0; i < 24000; i++) { // grass speckle
    const v = 70 + Math.floor(rand() * 80);
    g.fillStyle = `rgba(${v * 0.55},${v + 30},${v * 0.45},0.5)`;
    g.fillRect(rand() * 1024, rand() * 1024, 2, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// ---------------------------------------------------------------- materials
const M = {
  white: new THREE.MeshStandardMaterial({ color: '#f7f1e3', roughness: 0.82 }),
  cream: new THREE.MeshStandardMaterial({ color: '#f0dcba', roughness: 0.9 }),
  peach: new THREE.MeshStandardMaterial({ color: '#d98a5f', roughness: 0.9 }),
  peachDark: new THREE.MeshStandardMaterial({ color: '#b96a44', roughness: 0.9 }),
  terracotta: new THREE.MeshStandardMaterial({ color: '#a8502f', roughness: 0.94 }),
  roofGrey: new THREE.MeshStandardMaterial({ color: '#8d8d89', roughness: 0.96 }),
  solar: new THREE.MeshStandardMaterial({
    color: '#16283e', roughness: 0.22, metalness: 0.55, envMapIntensity: 1.1,
  }),
  glass: new THREE.MeshStandardMaterial({
    color: '#33566b', roughness: 0.14, metalness: 0.5, envMapIntensity: 1.2,
    emissive: '#ffca6a', emissiveIntensity: 0,
  }),
  frame: new THREE.MeshStandardMaterial({ color: '#fdfaf0', roughness: 0.8 }),
  recess: new THREE.MeshStandardMaterial({ color: '#8a5a3c', roughness: 0.95 }),
  hedge: new THREE.MeshStandardMaterial({ color: '#2c5a30', roughness: 1, flatShading: true }),
  paving: new THREE.MeshStandardMaterial({ color: '#c9bda2', roughness: 0.96 }),
  courtBlue: new THREE.MeshStandardMaterial({ color: '#27548c', roughness: 0.9 }),
  courtGreen: new THREE.MeshStandardMaterial({ color: '#2e7d5b', roughness: 0.9 }),
  courtRed: new THREE.MeshStandardMaterial({ color: '#9c4a38', roughness: 0.92 }),
  line: new THREE.MeshBasicMaterial({ color: '#f7f3e6' }),
  wall: new THREE.MeshStandardMaterial({ color: '#e8e2d2', roughness: 0.95 }),
  rail: new THREE.MeshStandardMaterial({ color: '#5a5148', roughness: 0.6, metalness: 0.6 }),
  sleeper: new THREE.MeshStandardMaterial({ color: '#4c3d2e', roughness: 1 }),
  shadowDisc: new THREE.MeshBasicMaterial({
    color: '#1d3319', transparent: true, opacity: 0.28, depthWrite: false,
  }),
};
M.glass.name = 'lit-window';

function box(
  parent: THREE.Object3D, w: number, h: number, d: number,
  mat: THREE.Material, x = 0, y = 0, z = 0, ry = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

interface Frame {
  cx: number; cz: number;
  axis: { x: number; z: number }; front: { x: number; z: number };
  w: number; d: number; rotY: number;
}
function frameOf(b: OsmBuilding, data: OsmData): Frame {
  const c = b.centroid;
  let axis = { x: 1, z: 0 };
  let best = 0;
  for (let i = 0; i < b.polygon.length; i++) {
    const a = b.polygon[i];
    const q = b.polygon[(i + 1) % b.polygon.length];
    const len = Math.hypot(q.x - a.x, q.z - a.z);
    if (len > best) { best = len; axis = { x: (q.x - a.x) / len, z: (q.z - a.z) / len }; }
  }
  let front = { x: -axis.z, z: axis.x };
  const near = nearestRoadPoint(c, data.roads, true);
  if (near && (near.point.x - c.x) * front.x + (near.point.z - c.z) * front.z < 0) {
    front = { x: -front.x, z: -front.z };
  }
  const proj = b.polygon.map((p) => ({
    u: (p.x - c.x) * axis.x + (p.z - c.z) * axis.z,
    v: (p.x - c.x) * front.x + (p.z - c.z) * front.z,
  }));
  return {
    cx: c.x, cz: c.z, axis, front,
    w: Math.max(...proj.map((p) => p.u)) - Math.min(...proj.map((p) => p.u)),
    d: Math.max(...proj.map((p) => p.v)) - Math.min(...proj.map((p) => p.v)),
    rotY: Math.atan2(front.x, front.z),
  };
}

type BuildingKind =
  | 'ab2' | 'ab3' | 'ab4' | 'asb' | 'library' | 'hostel' | 'food'
  | 'hall' | 'academic' | 'generic';
function kindOf(b: OsmBuilding): BuildingKind {
  const n = (b.name ?? '').toLowerCase();
  if (/academic block (2|ii)\b|\bab ?2\b/.test(n)) return 'ab2';
  if (/academic block (3|iii)\b|\bab ?3\b/.test(n)) return 'ab3';
  if (/academic block (4|iv)\b|\bab ?4\b/.test(n)) return 'ab4';
  if (/school of business|\basb\b/.test(n)) return 'asb';
  if (b.category === 'library' || /library/.test(n)) return 'library';
  if (b.category === 'hostel') return 'hostel';
  if (b.category === 'food') return 'food';
  if (b.category === 'hall') return 'hall';
  if (b.category === 'academic') return 'academic';
  return 'generic';
}

export interface StructureLayer {
  group: THREE.Group;
  detail: THREE.Group;
  update: (t: number, cameraDistance: number) => void;
  stats: { windows: number; columns: number; solarPanels: number; trees: number };
}

export function buildStructureLayer(data: OsmData, isSmall: boolean): StructureLayer {
  const group = new THREE.Group();
  const detail = new THREE.Group();
  group.add(detail);
  const rand = seeded(987654);
  const stats = { windows: 0, columns: 0, solarPanels: 0, trees: 0 };

  // Collect instanced component transforms first.
  const winMats: THREE.Matrix4[] = [];
  const colMats: THREE.Matrix4[] = [];
  const balMats: THREE.Matrix4[] = [];
  const solarMats: THREE.Matrix4[] = [];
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
  const localToWorld = (f: Frame, u: number, v: number) => ({
    x: f.cx + f.axis.x * u + f.front.x * v,
    z: f.cz + f.axis.z * u + f.front.z * v,
  });

  const major = data.buildings.filter((b) => !isAcademicBlockOne(b.name));
  for (const b of major) {
    const kind = kindOf(b);
    const f = frameOf(b, data);
    const h = Math.max(6, b.height);
    const floors = Math.max(2, Math.round(h / 3.3));
    const isMajor = kind !== 'generic' || f.w * f.d > 900;
    const model = new THREE.Group();
    model.position.set(f.cx, 0, f.cz);
    model.rotation.y = f.rotY;
    detail.add(model);

    const accent = kind === 'ab3' || kind === 'hostel' ? M.peach
      : kind === 'library' || kind === 'asb' ? M.cream : M.peachDark;
    // Floor separation bands + parapet + terrace edge.
    for (let fl = 1; fl < floors; fl++) {
      const y = (h / floors) * fl;
      box(model, f.w + 0.35, 0.32, 0.35, accent, 0, y, f.d / 2 + 0.1);
      box(model, f.w + 0.35, 0.32, 0.35, accent, 0, y, -f.d / 2 - 0.1);
      box(model, 0.35, 0.32, f.d + 0.35, accent, f.w / 2 + 0.1, y, 0);
      box(model, 0.35, 0.32, f.d + 0.35, accent, -f.w / 2 - 0.1, y, 0);
    }
    box(model, f.w + 0.5, 0.85, 0.45, M.white, 0, h + 0.42, f.d / 2 + 0.12);
    box(model, f.w + 0.5, 0.85, 0.45, M.white, 0, h + 0.42, -f.d / 2 - 0.12);
    box(model, 0.45, 0.85, f.d + 0.5, M.white, f.w / 2 + 0.12, h + 0.42, 0);
    box(model, 0.45, 0.85, f.d + 0.5, M.white, -f.w / 2 - 0.12, h + 0.42, 0);
    // Roof slab tone: weathered grey (screenshot) or terracotta for halls/food.
    const roofMat = kind === 'hall' || kind === 'food' ? M.terracotta : M.roofGrey;
    const slab = box(model, f.w * 0.985, 0.28, f.d * 0.985, roofMat, 0, h + 0.14, 0);
    slab.castShadow = false;

    // Recessed window units on front/back/sides (instanced frame+glass).
    if (isMajor) {
      const cols = Math.max(3, Math.floor(f.w / 4.6));
      for (let fl = 0; fl < floors; fl++) {
        const y = 1.9 + fl * (h / floors);
        for (let ci = 0; ci < cols; ci++) {
          const u = -f.w / 2 + ((ci + 0.5) * f.w) / cols;
          for (const side of [1, -1]) {
            const p = localToWorld(f, u, side * (f.d / 2 + 0.16));
            push(winMats, p.x, y, p.z, f.rotY + (side > 0 ? 0 : Math.PI));
          }
        }
        const sideCols = Math.max(2, Math.floor(f.d / 4.6));
        for (let ci = 0; ci < sideCols; ci++) {
          const v = -f.d / 2 + ((ci + 0.5) * f.d) / sideCols;
          for (const side of [1, -1]) {
            const p = localToWorld(f, side * (f.w / 2 + 0.16), v);
            push(winMats, p.x, y, p.z, f.rotY + side * Math.PI / 2);
          }
        }
      }
    }

    // Entrance: canopy, columns, steps, covered corridor, signage band.
    if (isMajor) {
      const ew = Math.min(f.w * 0.42, 26);
      box(model, ew + 3, 0.5, 5.2, M.terracotta, 0, 4.6, f.d / 2 + 2.4);
      box(model, ew + 3, 0.9, 0.4, M.white, 0, 5.25, f.d / 2 + 4.9);
      for (let i = 0; i < 4; i++) {
        const u = -ew / 2 + (i * ew) / 3;
        const p = localToWorld(f, u, f.d / 2 + 4.4);
        push(colMats, p.x, 2.2, p.z, 0);
      }
      for (let s = 0; s < 3; s++) {
        box(model, ew * 0.7, 0.22, 1.1, M.paving, 0, 0.11 + s * 0.2, f.d / 2 + 5.6 - s * 0.85);
      }
      // Covered corridor colonnade along the front (hostels/academic).
      if (kind === 'hostel' || kind === 'academic' || kind === 'ab2' || kind === 'ab3' || kind === 'ab4') {
        box(model, f.w * 0.92, 0.35, 3.2, M.peach, 0, 3.55, f.d / 2 + 1.7);
        const n = Math.max(4, Math.floor(f.w / 7));
        for (let i = 0; i <= n; i++) {
          const u = -f.w * 0.46 + (i * f.w * 0.92) / n;
          const p = localToWorld(f, u, f.d / 2 + 3.1);
          push(colMats, p.x, 1.75, p.z, 0, 0.8, 0.8, 0.8);
        }
        // Balcony balusters on the top floor front.
        const bn = Math.min(90, Math.floor(f.w / 1.1));
        for (let i = 0; i < bn; i++) {
          const u = -f.w * 0.44 + (i * f.w * 0.88) / Math.max(1, bn - 1);
          const p = localToWorld(f, u, f.d / 2 + 0.85);
          push(balMats, p.x, h - 1.15, p.z, 0);
        }
        box(model, f.w * 0.9, 0.16, 0.3, M.white, 0, h - 0.62, f.d / 2 + 0.85);
      }
    }

    // Rooftop structures + solar arrays (plausible; AB3/ASB screenshot-led).
    if (isMajor && f.w > 22 && f.d > 14) {
      box(model, 7, 2.6, 6, M.cream, -f.w * 0.3, h + 1.55, -f.d * 0.22);
      box(model, 5, 2.1, 5, M.white, f.w * 0.32, h + 1.3, f.d * 0.18);
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 2.2, 14), M.roofGrey);
      tank.position.set(f.w * 0.18, h + 1.35, -f.d * 0.3);
      tank.castShadow = true;
      model.add(tank);
      const rows = kind === 'ab3' ? 4 : kind === 'asb' || kind === 'academic' ? 3 : 2;
      const perRow = Math.max(3, Math.floor(f.w / 9));
      for (let r = 0; r < rows; r++) {
        for (let i = 0; i < perRow; i++) {
          const u = -f.w * 0.38 + (i * f.w * 0.76) / Math.max(1, perRow - 1);
          const v = -f.d * 0.3 + r * (f.d * 0.6 / Math.max(1, rows - 1 || 1));
          if (Math.abs(u + f.w * 0.3) < 6 && Math.abs(v + f.d * 0.22) < 5) continue;
          const p = localToWorld(f, u, v);
          push(solarMats, p.x, h + 1.05, p.z, f.rotY, 1, 1, 1, -0.32);
        }
      }
    }

    // Kind-specific silhouettes.
    if (kind === 'ab4') {
      // Round tower element + inner courtyard (screenshot-led, labelled).
      const tower = new THREE.Mesh(
        new THREE.CylinderGeometry(8.5, 9.2, h + 4, 22), M.cream,
      );
      tower.position.set(-f.w * 0.36, (h + 4) / 2, -f.d * 0.18);
      tower.castShadow = true;
      model.add(tower);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(9.3, 9.3, 0.8, 22), M.roofGrey);
      cap.position.set(-f.w * 0.36, h + 4.4, -f.d * 0.18);
      model.add(cap);
      for (let fl = 0; fl < floors; fl++) {
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const p = localToWorld(
            f,
            -f.w * 0.36 + Math.sin(a) * 8.8,
            -f.d * 0.18 + Math.cos(a) * 8.8,
          );
          push(winMats, p.x, 2.1 + fl * (h / floors), p.z, f.rotY + a, 0.85, 0.9, 1);
        }
      }
    }
    if (kind === 'ab3') {
      // Peach-banded long block: vertical peach piers between window bays.
      const piers = Math.max(6, Math.floor(f.w / 9));
      for (let i = 0; i <= piers; i++) {
        const u = -f.w / 2 + (i * f.w) / piers;
        box(model, 1.15, h, 0.55, M.peach, u, h / 2, f.d / 2 + 0.28);
        box(model, 1.15, h, 0.55, M.peach, u, h / 2, -f.d / 2 - 0.28);
      }
    }
    if (kind === 'hostel' && f.w > 34) {
      // Courtyard court in front: hedges, paving, benches, flower beds.
      const cw = Math.min(f.w * 0.8, 64);
      box(model, cw, 0.14, 13, M.paving, 0, 0.07, f.d / 2 + 10);
      box(model, cw, 0.95, 1.1, M.hedge, 0, 0.48, f.d / 2 + 16.2);
      for (const side of [-1, 1]) {
        box(model, 1.1, 0.95, 13, M.hedge, side * cw / 2, 0.48, f.d / 2 + 10);
        for (let i = 0; i < 3; i++) {
          box(model, 2.3, 0.14, 0.6, M.peachDark, side * (cw / 2 - 2.4), 0.52, f.d / 2 + 6 + i * 4);
        }
      }
    }
  }

  // Instanced components.
  const makeInstanced = (
    geo: THREE.BufferGeometry, mat: THREE.Material, mats: THREE.Matrix4[],
  ) => {
    const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, mats.length));
    mats.forEach((mm, i) => mesh.setMatrixAt(i, mm));
    mesh.count = mats.length;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    detail.add(mesh);
    return mesh;
  };
  // Window unit: recess frame (slightly larger, behind) + glass pane.
  makeInstanced(new THREE.BoxGeometry(2.15, 2.5, 0.22), M.recess, winMats);
  const glassMats = winMats.map((mm) => {
    const m2 = mm.clone();
    const pos = new THREE.Vector3().setFromMatrixPosition(m2);
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    m2.decompose(pos, q, s);
    const fwd = new THREE.Vector3(0, 0, 0.14).applyQuaternion(q);
    pos.add(fwd);
    m2.compose(pos, q, s);
    return m2;
  });
  makeInstanced(new THREE.BoxGeometry(1.8, 2.15, 0.16), M.glass, glassMats);
  stats.windows = winMats.length;
  const colGeo = new THREE.CylinderGeometry(0.34, 0.42, 4.4, 12);
  makeInstanced(colGeo, M.white, colMats);
  stats.columns = colMats.length;
  makeInstanced(new THREE.CylinderGeometry(0.09, 0.13, 1.05, 7), M.white, balMats);
  makeInstanced(new THREE.BoxGeometry(6.4, 0.16, 3.1), M.solar, solarMats);
  stats.solarPanels = solarMats.length;

  // ---- Sports detail: courts, pool deck, benches.
  const sports = data.areas.filter((a) => a.kind === 'sports');
  const courtMats = [M.courtBlue, M.courtGreen, M.courtRed];
  sports.slice(0, 6).forEach((area, idx) => {
    const xs = area.polygon.map((p) => p.x);
    const zs = area.polygon.map((p) => p.z);
    const w = Math.max(...xs) - Math.min(...xs);
    const d = Math.max(...zs) - Math.min(...zs);
    if (w < 26 || d < 18) return;
    const court = new THREE.Group();
    court.position.set(area.centroid.x, 0, area.centroid.z);
    const cw = Math.min(30, w * 0.42);
    const cd = Math.min(17, d * 0.42);
    const slab = box(court, cw, 0.12, cd, courtMats[idx % 3], 0, 0.16, 0);
    slab.castShadow = false;
    box(court, cw, 0.05, 0.22, M.line, 0, 0.24, 0).castShadow = false;
    box(court, 0.22, 0.05, cd, M.line, 0, 0.24, 0).castShadow = false;
    const circle = new THREE.Mesh(new THREE.RingGeometry(2.7, 2.92, 30), M.line);
    circle.rotation.x = -Math.PI / 2;
    circle.position.y = 0.24;
    court.add(circle);
    for (const side of [-1, 1]) {
      box(court, 0.22, 0.05, cd, M.line, side * (cw / 2 - 0.3), 0.24, 0).castShadow = false;
      box(court, cw, 0.05, 0.22, M.line, 0, 0.24, side * (cd / 2 - 0.3)).castShadow = false;
    }
    detail.add(court);
  });
  // Pool deck + lane lines on large water areas.
  for (const area of data.areas.filter((a) => a.kind === 'water')) {
    const xs = area.polygon.map((p) => p.x);
    const zs = area.polygon.map((p) => p.z);
    const w = Math.max(...xs) - Math.min(...xs);
    const d = Math.max(...zs) - Math.min(...zs);
    if (w < 24 || d < 14) continue;
    const pool = new THREE.Group();
    pool.position.set(area.centroid.x, 0, area.centroid.z);
    box(pool, w + 5, 0.3, d + 5, M.paving, 0, 0.05, 0).castShadow = false;
    box(pool, w, 0.34, d, new THREE.MeshStandardMaterial({
      color: '#2fa8dd', roughness: 0.12, metalness: 0.1, envMapIntensity: 1.2,
    }), 0, 0.22, 0).castShadow = false;
    const lanes = Math.max(4, Math.floor(Math.min(w, d) / 2.6));
    for (let i = 1; i < lanes; i++) {
      const alongX = w >= d;
      const off = -Math.min(w, d) / 2 + (i * Math.min(w, d)) / lanes;
      const line = alongX
        ? box(pool, w - 1, 0.05, 0.18, M.courtRed, 0, 0.42, off)
        : box(pool, 0.18, 0.05, d - 1, M.courtRed, off, 0.42, 0);
      line.castShadow = false;
    }
    detail.add(pool);
  }

  // ---- Dense clustered vegetation + flower beds + contact shadows.
  const vegGroup = new THREE.Group();
  group.add(vegGroup);
  const spots: { x: number; z: number; s: number; kind: number }[] = [];
  const target = isSmall ? 1500 : 2600;
  let attempts = 0;
  while (spots.length < target && attempts < target * 16) {
    attempts++;
    // Cluster centres bias: pick a random building/area anchor then scatter.
    let x: number;
    let z: number;
    if (rand() < 0.62 && data.buildings.length) {
      const b = data.buildings[Math.floor(rand() * data.buildings.length)];
      const a = rand() * Math.PI * 2;
      const r = 16 + rand() * 85;
      x = b.centroid.x + Math.cos(a) * r;
      z = b.centroid.z + Math.sin(a) * r;
    } else {
      x = data.bounds.minX + rand() * (data.bounds.maxX - data.bounds.minX);
      z = data.bounds.minZ + rand() * (data.bounds.maxZ - data.bounds.minZ);
    }
    if (!vegetationClear(x, z, data)) continue;
    spots.push({ x, z, s: 0.75 + rand() * 1.25, kind: Math.floor(rand() * 4) });
  }
  stats.trees = spots.length;
  const byKind = [0, 1, 2, 3].map((k) => spots.filter((p) => p.kind === k));
  const swayMeshes: THREE.InstancedMesh[] = [];
  const addInstanced = (
    geo: THREE.BufferGeometry, mat: THREE.Material,
    list: typeof spots, y: (s: number) => number, scaleY = 1,
  ) => {
    const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
    const col = new THREE.Color();
    list.forEach((p, i) => {
      tmpE.set(0, rand() * Math.PI * 2, 0);
      tmpQ.setFromEuler(tmpE);
      tmpM.compose(
        new THREE.Vector3(p.x, y(p.s), p.z), tmpQ,
        new THREE.Vector3(p.s, p.s * scaleY, p.s),
      );
      mesh.setMatrixAt(i, tmpM);
      col.setHSL(0.27 + rand() * 0.06, 0.48, 0.24 + rand() * 0.14);
      mesh.setColorAt(i, col);
    });
    mesh.count = list.length;
    mesh.castShadow = true;
    vegGroup.add(mesh);
    return mesh;
  };
  // Broadleaf canopy (two stacked blobs via one geometry scale), coconut
  // palms, conical trees, bushes.
  swayMeshes.push(addInstanced(
    new THREE.IcosahedronGeometry(2.9, 1),
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true }),
    byKind[0], (s) => 5.6 * s, 0.92,
  ));
  addInstanced(
    new THREE.CylinderGeometry(0.2, 0.34, 4.6, 6),
    new THREE.MeshStandardMaterial({ color: '#6d4a32', roughness: 1 }),
    byKind[0], (s) => 2.3 * s,
  );
  swayMeshes.push(addInstanced(
    new THREE.ConeGeometry(2.5, 7.5, 8),
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true }),
    byKind[1], (s) => 5.4 * s,
  ));
  // Coconut palms: curved-look trunk + frond star (cone flattened).
  addInstanced(
    new THREE.CylinderGeometry(0.15, 0.28, 9.5, 7),
    new THREE.MeshStandardMaterial({ color: '#8a7f6d', roughness: 1 }),
    byKind[2], (s) => 4.75 * s,
  );
  swayMeshes.push(addInstanced(
    new THREE.ConeGeometry(3.6, 2.2, 9),
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true }),
    byKind[2], (s) => 9.9 * s, 0.7,
  ));
  addInstanced(
    new THREE.IcosahedronGeometry(1.25, 1),
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true }),
    byKind[3], (s) => 0.85 * s, 0.8,
  );
  // Contact shadow discs under every plant (cheap AO grounding).
  const discs = new THREE.InstancedMesh(
    new THREE.CircleGeometry(2.6, 18), M.shadowDisc, Math.max(1, spots.length),
  );
  spots.forEach((p, i) => {
    tmpE.set(-Math.PI / 2, 0, 0);
    tmpQ.setFromEuler(tmpE);
    tmpM.compose(
      new THREE.Vector3(p.x, 0.06, p.z), tmpQ,
      new THREE.Vector3(p.s, p.s, p.s),
    );
    discs.setMatrixAt(i, tmpM);
  });
  discs.count = spots.length;
  vegGroup.add(discs);
  // Flower beds near major entrances.
  const flowerCols = ['#c94f6d', '#e9a13b', '#e6e2f2', '#b83a48'];
  data.buildings
    .filter((b) => ['academic', 'library', 'hall', 'hostel'].includes(b.category))
    .slice(0, 40)
    .forEach((b, bi) => {
      const f = frameOf(b, data);
      for (const side of [-1, 1]) {
        const bed = new THREE.Group();
        const p = localToWorld(f, side * Math.min(f.w * 0.3, 18), f.d / 2 + 7.5);
        bed.position.set(p.x, 0, p.z);
        bed.rotation.y = f.rotY;
        box(bed, 9, 0.5, 2.2, M.hedge, 0, 0.25, 0);
        const fm = new THREE.MeshStandardMaterial({
          color: flowerCols[(bi + (side > 0 ? 1 : 0)) % flowerCols.length], roughness: 0.9,
        });
        for (let i = 0; i < 12; i++) {
          const fl = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 0), fm);
          fl.position.set(-4 + i * 0.72, 0.62, (i % 2 ? 0.45 : -0.45));
          bed.add(fl);
        }
        detail.add(bed);
      }
    });

  // ---- Compound wall (approximate, labelled) + southern railway context.
  const wallGroup = new THREE.Group();
  const { minX, maxX, minZ, maxZ } = data.bounds;
  const inset = 26;
  const wallSeg = (x1: number, z1: number, x2: number, z2: number) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const seg = box(
      wallGroup, len, 2.1, 0.5, M.wall,
      (x1 + x2) / 2, 1.05, (z1 + z2) / 2,
      -Math.atan2(z2 - z1, x2 - x1),
    );
    seg.castShadow = false;
  };
  wallSeg(minX + inset, minZ + inset, maxX - inset, minZ + inset);
  wallSeg(minX + inset, maxZ - inset, maxX - inset, maxZ - inset);
  wallSeg(minX + inset, minZ + inset, minX + inset, maxZ - inset);
  wallSeg(maxX - inset, minZ + inset, maxX - inset, maxZ - inset);
  group.add(wallGroup);
  const railGroup = new THREE.Group();
  const railZ = maxZ + 34;
  for (const dz of [-2.2, 2.2]) {
    for (const dx of [-0.75, 0.75]) {
      box(railGroup, maxX - minX + 500, 0.22, 0.18, M.rail,
        (minX + maxX) / 2, 0.32, railZ + dz + dx).castShadow = false;
    }
  }
  const sleeperCount = Math.floor((maxX - minX + 500) / 3.2);
  const sleepers = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.5, 0.16, 5.6), M.sleeper, sleeperCount * 2,
  );
  let si = 0;
  for (const dz of [-2.2, 2.2]) {
    for (let i = 0; i < sleeperCount; i++) {
      tmpE.set(0, 0, 0);
      tmpQ.setFromEuler(tmpE);
      tmpM.compose(
        new THREE.Vector3(minX - 250 + i * 3.2, 0.14, railZ + dz), tmpQ,
        new THREE.Vector3(1, 1, 1),
      );
      sleepers.setMatrixAt(si++, tmpM);
    }
  }
  railGroup.add(sleepers);
  box(railGroup, maxX - minX + 500, 0.1, 11,
    new THREE.MeshStandardMaterial({ color: '#9a8a72', roughness: 1 }),
    (minX + maxX) / 2, 0.02, railZ).castShadow = false;
  group.add(railGroup);

  let lastLod: LodLevel = 'near';
  const update = (t: number, cameraDistance: number) => {
    // Cheap foliage sway: whole-canopy micro-rotation, phase by mesh.
    swayMeshes.forEach((mesh, i) => {
      mesh.rotation.z = Math.sin(t * 0.7 + i * 1.7) * 0.006;
      mesh.rotation.x = Math.cos(t * 0.55 + i) * 0.005;
    });
    const lod = lodLevel(cameraDistance);
    if (lod !== lastLod) {
      lastLod = lod;
      // Far: hide fine detail (windows/columns stay in merged silhouettes
      // via facade texture); near/mid: full structural detail.
      detail.visible = lod !== 'far';
      discs.visible = lod === 'near';
    }
  };

  return { group, detail, update, stats };
}
