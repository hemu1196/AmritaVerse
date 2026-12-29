/**
 * 3.0 landmark treatments on real OSM footprints: distinct AB II / AB III /
 * Central Library fronts, running track, courtyards, parking markings,
 * wayfinding signs and labelled demo speed breakers. All procedural and
 * original; identities come from OSM names (never relabelled), treatments
 * are photo-referenced approximations (R05 facade kit), exteriors only.
 */
import * as THREE from 'three';
import { nearestRoadPoint, type OsmBuilding, type OsmData } from '../gis/osm';

const MAT = {
  white: new THREE.MeshStandardMaterial({ color: '#f7f3ea', roughness: 0.85 }),
  cream: new THREE.MeshStandardMaterial({ color: '#f3dfc2', roughness: 0.9 }),
  peach: new THREE.MeshStandardMaterial({ color: '#d98d63', roughness: 0.9 }),
  terracotta: new THREE.MeshStandardMaterial({ color: '#b45a38', roughness: 0.92 }),
  glass: new THREE.MeshStandardMaterial({
    color: '#2c4a5a', roughness: 0.16, metalness: 0.45,
    emissive: '#ffca6a', emissiveIntensity: 0,
  }),
  hedge: new THREE.MeshStandardMaterial({ color: '#2f5d33', roughness: 1, flatShading: true }),
  paving: new THREE.MeshStandardMaterial({ color: '#cbbfa5', roughness: 0.95 }),
  track: new THREE.MeshStandardMaterial({ color: '#a8503c', roughness: 0.95 }),
  line: new THREE.MeshBasicMaterial({ color: '#f5f2e4' }),
  signPost: new THREE.MeshStandardMaterial({ color: '#3d454c', roughness: 0.7 }),
};
MAT.glass.name = 'lit-window';

function box(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function textPlane(text: string, width: number, fg = '#4a2c17', bg = '#f7f3ea'): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = fg;
  g.font = '600 58px Georgia, serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, c.width / 2, c.height / 2 + 2, c.width - 40);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return new THREE.Mesh(
    new THREE.PlaneGeometry(width, width / 8),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }),
  );
}

interface Frame { cx: number; cz: number; axis: { x: number; z: number }; front: { x: number; z: number }; w: number; d: number }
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
  };
}

function courtyard(g: THREE.Group, f: Frame, width: number) {
  // Paved court in front of the building with hedges + benches.
  const court = new THREE.Group();
  court.position.set(f.cx, 0, f.cz);
  court.rotation.y = Math.atan2(f.front.x, f.front.z);
  const slab = box(width, 0.14, 16, MAT.paving, 0, 0.07, f.d / 2 + 8);
  slab.castShadow = false;
  court.add(slab);
  for (const side of [-1, 1]) {
    court.add(box(1.1, 0.95, 15, MAT.hedge, side * (width / 2 - 0.6), 0.48, f.d / 2 + 8));
    for (let i = 0; i < 3; i++) {
      const bench = box(2.2, 0.12, 0.55, MAT.peach, side * (width / 2 - 2.6), 0.5, f.d / 2 + 3.5 + i * 4.5);
      court.add(bench);
    }
  }
  g.add(court);
}

/** Distinct front treatment; `kind` changes silhouette, never the name. */
function landmarkFront(
  g: THREE.Group, b: OsmBuilding, data: OsmData,
  kind: 'ab2' | 'ab3' | 'library',
) {
  const f = frameOf(b, data);
  const h = Math.max(9, b.height);
  const model = new THREE.Group();
  model.position.set(f.cx, 0, f.cz);
  model.rotation.y = Math.atan2(f.front.x, f.front.z);
  const frontZ = f.d / 2;
  const label = kind === 'library' ? 'CENTRAL LIBRARY'
    : kind === 'ab2' ? 'ACADEMIC BLOCK II' : 'ACADEMIC BLOCK III';

  if (kind === 'library') {
    // Glazed reading-room front + shallow dome + colonnade.
    const glass = box(Math.min(f.w * 0.62, 54), h * 0.62, 0.6, MAT.glass, 0, h * 0.38, frontZ + 0.35);
    model.add(glass);
    for (let i = 0; i < 9; i++) {
      model.add(box(0.3, h * 0.62, 0.25, MAT.white,
        -Math.min(f.w * 0.62, 54) / 2 + (i * Math.min(f.w * 0.62, 54)) / 8, h * 0.38, frontZ + 0.72));
    }
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(Math.min(f.w, f.d) * 0.24, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      MAT.terracotta,
    );
    dome.position.y = h + 0.4;
    dome.castShadow = true;
    model.add(dome);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), MAT.peach);
    finial.position.y = h + Math.min(f.w, f.d) * 0.24 + 0.8;
    model.add(finial);
  } else {
    // AB II: twin peach towers; AB III: wide terracotta roof + taller centre.
    const towerW = kind === 'ab2' ? 7 : 9;
    for (const side of [-1, 1]) {
      const tower = box(towerW, h + (kind === 'ab2' ? 3.2 : 1.6), 5, MAT.peach,
        side * (f.w / 2 - towerW / 2 - 1), (h + (kind === 'ab2' ? 3.2 : 1.6)) / 2, frontZ - 1.2);
      model.add(tower);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(towerW * 0.72, 3.4, 4), MAT.terracotta);
      cap.rotation.y = Math.PI / 4;
      cap.position.set(side * (f.w / 2 - towerW / 2 - 1), h + (kind === 'ab2' ? 3.2 : 1.6) + 1.7, frontZ - 1.2);
      cap.castShadow = true;
      model.add(cap);
    }
    if (kind === 'ab3') {
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.72, 5.5, 4, 1), MAT.terracotta);
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(f.w * 0.72, 1, f.d * 0.9);
      roof.position.y = h + 2.6;
      roof.castShadow = true;
      model.add(roof);
    }
    // Recessed window band + covered entrance passage (R05).
    model.add(box(f.w * 0.7, h * 0.34, 0.5, MAT.glass, 0, h * 0.62, frontZ + 0.3));
  }

  // Portico: white columns + fascia sign for all three.
  const porticoW = Math.min(f.w * 0.66, 58);
  model.add(box(porticoW + 2, 1.5, 6.5, MAT.white, 0, 6.4, frontZ + 3));
  const sign = textPlane(label, porticoW * 0.92);
  sign.position.set(0, 6.4, frontZ + 6.3);
  model.add(sign);
  const cols = 6;
  for (let i = 0; i < cols; i++) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 5.7, 12), MAT.white);
    col.position.set(-porticoW / 2 + (i * porticoW) / (cols - 1), 2.85, frontZ + 5.6);
    col.castShadow = true;
    model.add(col);
  }
  model.add(box(porticoW, 5.4, 0.5, MAT.glass, 0, 2.7, frontZ + 0.4));
  g.add(model);
  courtyard(g, f, Math.min(f.w * 0.9, 72));
}

function runningTrack(g: THREE.Group, data: OsmData) {
  const sports = data.areas.filter((a) => a.kind === 'sports');
  if (!sports.length) return;
  const area = sports.sort((a, b) => {
    const areaOf = (x: typeof a) =>
      (Math.max(...x.polygon.map((p) => p.x)) - Math.min(...x.polygon.map((p) => p.x))) *
      (Math.max(...x.polygon.map((p) => p.z)) - Math.min(...x.polygon.map((p) => p.z)));
    return areaOf(b) - areaOf(a);
  })[0];
  const xs = area.polygon.map((p) => p.x);
  const zs = area.polygon.map((p) => p.z);
  const w = Math.max(...xs) - Math.min(...xs);
  const d = Math.max(...zs) - Math.min(...zs);
  const rx = Math.max(18, w / 2 - 6);
  const rz = Math.max(12, d / 2 - 6);
  const track = new THREE.Group();
  track.position.set(area.centroid.x, 0, area.centroid.z);
  if (d > w) track.rotation.y = Math.PI / 2;
  const R = Math.min(rx, rz);
  const straight = Math.max(10, Math.max(rx, rz) - R);
  // Track surface: two straights + two semicircles, 6 lanes.
  const laneW = 1.22;
  const lanes = 6;
  const outer = R;
  const inner = Math.max(6, R - lanes * laneW);
  for (const side of [-1, 1]) {
    const s = box(straight * 2, 0.1, outer - inner, MAT.track, 0, 0.12, side * ((outer + inner) / 2));
    s.castShadow = false;
    track.add(s);
    const cap = new THREE.Mesh(
      new THREE.RingGeometry(inner, outer, 40, 1, side > 0 ? 0 : Math.PI, Math.PI),
      MAT.track,
    );
    cap.rotation.x = -Math.PI / 2;
    cap.rotation.z = side > 0 ? 0 : 0;
    cap.position.set(side * straight, 0.12, 0);
    cap.receiveShadow = true;
    track.add(cap);
  }
  // Lane lines.
  for (let lane = 0; lane <= lanes; lane++) {
    const r = inner + lane * laneW;
    for (const side of [-1, 1]) {
      const line = box(straight * 2, 0.04, 0.09, MAT.line, 0, 0.19, side * r);
      line.castShadow = false;
      track.add(line);
      const arc = new THREE.Mesh(new THREE.RingGeometry(r - 0.05, r + 0.05, 40, 1, 0, Math.PI), MAT.line);
      arc.rotation.x = -Math.PI / 2;
      arc.rotation.z = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      arc.position.set(side * straight, 0.19, 0);
      track.add(arc);
    }
  }
  // Infield pitch markings.
  const pitch = box(straight * 1.5, 0.04, inner * 1.1, MAT.line, 0, 0.1, 0);
  pitch.castShadow = false;
  pitch.scale.set(1, 1, 1);
  track.add(pitch);
  const centre = new THREE.Mesh(new THREE.RingGeometry(4.4, 4.6, 36), MAT.line);
  centre.rotation.x = -Math.PI / 2;
  centre.position.y = 0.16;
  track.add(centre);
  g.add(track);
}

function parkingMarkings(g: THREE.Group, data: OsmData) {
  for (const area of data.areas.filter((a) => a.kind === 'parking')) {
    const xs = area.polygon.map((p) => p.x);
    const zs = area.polygon.map((p) => p.z);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minZ = Math.min(...zs), maxZ = Math.max(...zs);
    if (maxX - minX < 12 || maxZ - minZ < 10) continue;
    const alongX = maxX - minX >= maxZ - minZ;
    const bays = Math.floor((alongX ? maxX - minX : maxZ - minZ) / 2.6);
    for (let i = 0; i <= Math.min(bays, 40); i++) {
      const line = alongX
        ? box(0.12, 0.04, Math.min(5.2, maxZ - minZ - 1), MAT.line, minX + 1 + i * 2.6, 0.14, (minZ + maxZ) / 2)
        : box(Math.min(5.2, maxX - minX - 1), 0.04, 0.12, MAT.line, (minX + maxX) / 2, 0.14, minZ + 1 + i * 2.6);
      line.castShadow = false;
      g.add(line);
    }
  }
}

function wayfindingSigns(g: THREE.Group, data: OsmData) {
  const wanted = data.places.filter((p) =>
    ['academic', 'library', 'hostel', 'hall', 'sports'].includes(p.category)).slice(0, 26);
  for (const place of wanted) {
    const near = nearestRoadPoint({ x: place.x, z: place.z }, data.roads, false);
    if (!near || near.dist > 90) continue;
    const sign = new THREE.Group();
    sign.position.set(near.point.x + 2.2, 0, near.point.z + 2.2);
    sign.rotation.y = Math.atan2(place.x - near.point.x, place.z - near.point.z);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 2.6, 8), MAT.signPost);
    post.position.y = 1.3;
    post.castShadow = true;
    sign.add(post);
    const board = textPlane(place.name.toUpperCase().slice(0, 34), 4.6, '#ffffff', '#274156');
    board.position.y = 2.45;
    sign.add(board);
    g.add(sign);
  }
}

function demoSpeedBreakers(g: THREE.Group, data: OsmData) {
  // Labelled demo/unverified in docs + About: positions are illustrative,
  // placed on main roads away from junctions. Striped humps only.
  const mains = data.roads.filter((r) => r.drivable && r.width >= 7);
  let placed = 0;
  for (const road of mains) {
    if (placed >= 10) break;
    for (let i = 1; i < road.points.length - 1 && placed < 10; i += 3) {
      const a = road.points[i];
      const b = road.points[i + 1];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len < 26) continue;
      const mx = (a.x + b.x) / 2;
      const mz = (a.z + b.z) / 2;
      const hump = new THREE.Group();
      hump.position.set(mx, 0, mz);
      hump.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
      for (let s = 0; s < 6; s++) {
        const stripe = box(road.width / 6, 0.22, 1.1,
          new THREE.MeshStandardMaterial({ color: s % 2 ? '#232323' : '#e9c46a', roughness: 0.9 }),
          -road.width / 2 + (s + 0.5) * (road.width / 6), 0.2, 0);
        stripe.castShadow = false;
        hump.add(stripe);
      }
      g.add(hump);
      placed++;
    }
  }
}

export function buildLandmarkLayer(data: OsmData): THREE.Group {
  const g = new THREE.Group();
  const find = (re: RegExp) => data.buildings.find((b) => b.name && re.test(b.name));
  const ab2 = find(/academic block (2|ii)\b|\bab ?2\b/i);
  const ab3 = find(/academic block (3|iii)\b|\bab ?3\b/i);
  const library = data.buildings.find((b) => b.category === 'library' || /library/i.test(b.name ?? ''));
  if (ab2) landmarkFront(g, ab2, data, 'ab2');
  if (ab3) landmarkFront(g, ab3, data, 'ab3');
  if (library) landmarkFront(g, library, data, 'library');
  runningTrack(g, data);
  parkingMarkings(g, data);
  wayfindingSigns(g, data);
  demoSpeedBreakers(g, data);
  return g;
}
