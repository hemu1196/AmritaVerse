/**
 * Sports complex, swimming pool, parking markings, wayfinding signage &
 * demo speed breakers on real OpenStreetMap polygons.
 * (No duplicate AB2/AB3/Library bounding-box facades here — those live
 * cleanly and polygon-faithfully in src/scene/structure.ts!)
 */
import * as THREE from 'three';
import { nearestRoadPoint, pointInPolygon, type OsmData } from '../gis/osm';

/** Procedural shimmering cerulean tile texture for the swimming pool. */
function poolWaterTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#1ca5dc';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(220, 248, 255, 0.28)';
  g.lineWidth = 2;
  for (let i = 0; i <= 256; i += 16) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke();
  }
  const grad = g.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, 'rgba(180,245,255,0.22)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.04)');
  grad.addColorStop(1, 'rgba(10,90,140,0.18)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const MAT = {
  white: new THREE.MeshStandardMaterial({ color: '#faf6ee', roughness: 0.85 }),
  cream: new THREE.MeshStandardMaterial({ color: '#e6dcc6', roughness: 0.92 }),
  peach: new THREE.MeshStandardMaterial({ color: '#d98d63', roughness: 0.9 }),
  terracotta: new THREE.MeshStandardMaterial({ color: '#c45b3e', roughness: 0.92 }),
  infield: new THREE.MeshStandardMaterial({ color: '#8ab063', roughness: 0.96 }),
  courtBlue: new THREE.MeshStandardMaterial({ color: '#2b61a4', roughness: 0.86 }),
  courtGreen: new THREE.MeshStandardMaterial({ color: '#31845f', roughness: 0.86 }),
  courtRed: new THREE.MeshStandardMaterial({ color: '#ad4f3c', roughness: 0.88 }),
  poolWater: new THREE.MeshStandardMaterial({
    color: '#2dc2f2', map: poolWaterTexture(), roughness: 0.08, metalness: 0.14,
    emissive: '#0c5c88', emissiveIntensity: 0.25,
  }),
  line: new THREE.MeshBasicMaterial({ color: '#f7f4ea', side: THREE.DoubleSide }),
  laneRed: new THREE.MeshBasicMaterial({ color: '#e04f4f' }),
  signPost: new THREE.MeshStandardMaterial({ color: '#3e4750', roughness: 0.65 }),
  floodSteel: new THREE.MeshStandardMaterial({ color: '#9aa4ad', roughness: 0.45, metalness: 0.65 }),
  floodLamp: new THREE.MeshStandardMaterial({ color: '#fff8e1', emissive: '#fff1c2', emissiveIntensity: 0.4 }),
};

function box(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.receiveShadow = true;
  return m;
}

function textPlane(text: string, width: number, fg = '#ffffff', bg = '#5b162a'): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = '#d4af37'; g.lineWidth = 6;
  g.strokeRect(3, 3, c.width - 6, c.height - 6);
  g.fillStyle = fg;
  g.font = '600 54px system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, c.width / 2, c.height / 2 + 2, c.width - 40);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return new THREE.Mesh(
    new THREE.PlaneGeometry(width, width / 8),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }),
  );
}

/** Properly oriented bounding frame along a polygon's longest edge. */
function areaFrame(polygon: { x: number; z: number }[]) {
  const cx = polygon.reduce((s, p) => s + p.x, 0) / polygon.length;
  const cz = polygon.reduce((s, p) => s + p.z, 0) / polygon.length;
  let ax = 1, az = 0, best = 0;
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i], b = polygon[(i + 1) % polygon.length];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len > best) { best = len; ax = (b.x - a.x) / len; az = (b.z - a.z) / len; }
  }
  const fx = -az, fz = ax;
  const us = polygon.map((p) => (p.x - cx) * ax + (p.z - cz) * az);
  const vs = polygon.map((p) => (p.x - cx) * fx + (p.z - cz) * fz);
  return {
    cx, cz,
    w: Math.max(...us) - Math.min(...us),
    d: Math.max(...vs) - Math.min(...vs),
    rotY: -Math.atan2(az, ax),
  };
}

/** Stadium-shaped 400m-style running track + football pitch + spectator stand inside Amrita Playground. */
function runningTrack(g: THREE.Group, data: OsmData) {
  const sports = data.areas.filter((a) => a.kind === 'sports');
  if (!sports.length) return;
  const area = [...sports].sort((a, b) => {
    const bb = (x: typeof a) =>
      (Math.max(...x.polygon.map((p) => p.x)) - Math.min(...x.polygon.map((p) => p.x))) *
      (Math.max(...x.polygon.map((p) => p.z)) - Math.min(...x.polygon.map((p) => p.z)));
    return bb(b) - bb(a);
  })[0];

  const f = areaFrame(area.polygon);
  if (f.w < 60 || f.d < 40) return;

  const track = new THREE.Group();
  track.position.set(f.cx, 0, f.cz);
  track.rotation.y = f.rotY;

  const lanes = 6;
  const laneW = 1.25;
  const trackBand = lanes * laneW;
  const outerR = Math.min(f.d * 0.43, f.w * 0.34);
  const innerR = Math.max(16, outerR - trackBand);
  const straightHalf = Math.max(14, Math.min(f.w * 0.43 - outerR, 52));

  // Track shape using Extrude/Shape with hole for crisp seamless oval!
  const stadiumPath = (r: number) => {
    const s = new THREE.Shape();
    s.absarc(straightHalf, 0, r, -Math.PI / 2, Math.PI / 2, false);
    s.lineTo(-straightHalf, r);
    s.absarc(-straightHalf, 0, r, Math.PI / 2, Math.PI * 1.5, false);
    s.closePath();
    return s;
  };
  const outerShape = stadiumPath(outerR);
  const holePath = new THREE.Path();
  holePath.absarc(straightHalf, 0, innerR, -Math.PI / 2, Math.PI / 2, false);
  holePath.lineTo(-straightHalf, innerR);
  holePath.absarc(-straightHalf, 0, innerR, Math.PI / 2, Math.PI * 1.5, false);
  holePath.closePath();
  outerShape.holes.push(holePath);

  const trackGeo = new THREE.ShapeGeometry(outerShape, 40);
  trackGeo.rotateX(-Math.PI / 2);
  const trackMesh = new THREE.Mesh(trackGeo, MAT.terracotta);
  trackMesh.position.y = 0.12;
  trackMesh.receiveShadow = true;
  track.add(trackMesh);

  // Clean manicured green infield
  const infieldGeo = new THREE.ShapeGeometry(stadiumPath(innerR), 40);
  infieldGeo.rotateX(-Math.PI / 2);
  const infield = new THREE.Mesh(infieldGeo, MAT.infield);
  infield.position.y = 0.115;
  infield.receiveShadow = true;
  track.add(infield);

  // Crisp lane markings merged into ONE LineSegments draw call (saves 6 draw calls!)
  const laneVerts: THREE.Vector3[] = [];
  for (let lane = 0; lane <= lanes; lane++) {
    const r = innerR + lane * laneW;
    const pts: THREE.Vector3[] = [];
    const segs = 32;
    for (let i = 0; i <= segs; i++) {
      const a = -Math.PI / 2 + (i / segs) * Math.PI;
      pts.push(new THREE.Vector3(straightHalf + Math.cos(a) * r, 0.15, Math.sin(a) * r));
    }
    for (let i = 0; i <= segs; i++) {
      const a = Math.PI / 2 + (i / segs) * Math.PI;
      pts.push(new THREE.Vector3(-straightHalf + Math.cos(a) * r, 0.15, Math.sin(a) * r));
    }
    for (let i = 0; i < pts.length; i++) {
      laneVerts.push(pts[i], pts[(i + 1) % pts.length]);
    }
  }
  track.add(new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(laneVerts),
    new THREE.LineBasicMaterial({ color: '#f7f4ea' }),
  ));

  // Football pitch lines + penalty boxes batched into ONE InstancedMesh!
  const pw = Math.max(40, straightHalf * 1.9);
  const pd = Math.max(24, innerR * 1.32);
  const lineBoxes: [number, number, number, number, number, number][] = [];
  for (const s of [-1, 1]) {
    lineBoxes.push([pw, 0.03, 0.25, 0, 0.15, s * pd / 2]);
    lineBoxes.push([0.25, 0.03, pd, s * pw / 2, 0.15, 0]);
    const penW = 12;
    const penD = 22;
    const px = s * (pw / 2 - penW / 2);
    lineBoxes.push([0.24, 0.03, penD, s * (pw / 2 - penW), 0.15, 0]);
    lineBoxes.push([penW, 0.03, 0.24, px, 0.15, penD / 2]);
    lineBoxes.push([penW, 0.03, 0.24, px, 0.15, -penD / 2]);
    // Goalposts
    const gx = s * (pw / 2 + 0.4);
    for (const gz of [-3.6, 3.6]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.5, 8), MAT.white);
      post.position.set(gx, 1.25, gz);
      track.add(post);
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 7.3, 8), MAT.white);
    bar.rotation.x = Math.PI / 2;
    bar.position.set(gx, 2.5, 0);
    track.add(bar);
  }
  lineBoxes.push([0.25, 0.03, pd, 0, 0.15, 0]);
  const lineIm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), MAT.line, lineBoxes.length);
  const lm = new THREE.Matrix4(), lq = new THREE.Quaternion();
  lineBoxes.forEach(([w, h, d, x, y, z], i) => {
    lm.compose(new THREE.Vector3(x, y, z), lq, new THREE.Vector3(w, h, d));
    lineIm.setMatrixAt(i, lm);
  });
  track.add(lineIm);
  const centerCircle = new THREE.Mesh(new THREE.RingGeometry(7.2, 7.5, 42), MAT.line);
  centerCircle.rotation.x = -Math.PI / 2;
  centerCircle.position.y = 0.15;
  track.add(centerCircle);

  // Covered stadium spectator grandstand along one straight + 4 instanced floodlight masts
  const stand = new THREE.Group();
  stand.position.set(0, 0, -outerR - 6.5);
  for (let tier = 0; tier < 5; tier++) {
    const step = box(46, 0.55, 1.45, tier % 2 ? MAT.cream : MAT.white, 0, 0.28 + tier * 0.52, -tier * 1.2);
    step.castShadow = true;
    stand.add(step);
  }
  const canopy = box(48, 0.4, 8.2, MAT.terracotta, 0, 5.7, -2.5);
  canopy.rotation.x = -0.1; canopy.castShadow = true;
  stand.add(canopy);
  const colIm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.22, 5.7, 8), MAT.white, 7);
  for (let i = -3; i <= 3; i++) {
    lm.compose(new THREE.Vector3(i * 7.0, 2.85, -5.6), lq, new THREE.Vector3(1, 1, 1));
    colIm.setMatrixAt(i + 3, lm);
  }
  colIm.castShadow = true;
  stand.add(colIm);
  track.add(stand);

  // Corner flags & floodlight masts instanced
  const flagIm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 6), MAT.white, 4);
  const mastIm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.36, 17, 8), MAT.floodSteel, 4);
  const bankIm = new THREE.InstancedMesh(new THREE.BoxGeometry(3.6, 1.6, 0.6), MAT.floodLamp, 4);
  let fi = 0;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    lm.compose(new THREE.Vector3(sx * pw / 2, 0.85, sz * pd / 2), lq, new THREE.Vector3(1, 1, 1));
    flagIm.setMatrixAt(fi, lm);
    const mx = sx * (straightHalf + outerR * 0.65);
    const mz = sz * (outerR + 8.5);
    lm.compose(new THREE.Vector3(mx, 8.5, mz), lq, new THREE.Vector3(1, 1, 1));
    mastIm.setMatrixAt(fi, lm);
    const bq = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(-mx, -mz), 0));
    lm.compose(new THREE.Vector3(mx, 17.2, mz), bq, new THREE.Vector3(1, 1, 1));
    bankIm.setMatrixAt(fi, lm);
    fi++;
  }
  mastIm.castShadow = true;
  track.add(flagIm, mastIm, bankIm);

  g.add(track);
}

/** Basketball / volleyball / tennis courts on the remaining OSM sports pitches. */
function sportsCourts(g: THREE.Group, data: OsmData) {
  const sports = data.areas.filter((a) => a.kind === 'sports');
  if (sports.length <= 1) return;
  const biggest = [...sports].sort((a, b) => {
    const bb = (x: typeof a) =>
      (Math.max(...x.polygon.map((p) => p.x)) - Math.min(...x.polygon.map((p) => p.x))) *
      (Math.max(...x.polygon.map((p) => p.z)) - Math.min(...x.polygon.map((p) => p.z)));
    return bb(b) - bb(a);
  })[0];

  const courtMats = [MAT.courtBlue, MAT.courtGreen, MAT.courtRed];
  const clm = new THREE.Matrix4(), clq = new THREE.Quaternion();
  sports.filter((s) => s !== biggest).forEach((area, idx) => {
    const f = areaFrame(area.polygon);
    if (f.w < 14 || f.d < 9) return;
    const court = new THREE.Group();
    court.position.set(f.cx, 0, f.cz);
    court.rotation.y = f.rotY;
    const cw = Math.min(34, f.w * 0.84);
    const cd = Math.min(20, f.d * 0.82);
    court.add(box(cw, 0.08, cd, courtMats[idx % 3], 0, 0.12, 0));
    const lines = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), MAT.line, 5);
    const bars: [number, number, number, number, number][] = [
      [0.18, 0.03, cd - 0.6, 0, 0],
      [0.18, 0.03, cd - 0.6, -(cw / 2 - 0.4), 0],
      [0.18, 0.03, cd - 0.6, cw / 2 - 0.4, 0],
      [cw - 0.6, 0.03, 0.18, 0, -(cd / 2 - 0.4)],
      [cw - 0.6, 0.03, 0.18, 0, cd / 2 - 0.4],
    ];
    bars.forEach(([bw, bh, bd, bx, bz], bi) => {
      clm.compose(new THREE.Vector3(bx, 0.175, bz), clq, new THREE.Vector3(bw, bh, bd));
      lines.setMatrixAt(bi, clm);
    });
    court.add(lines);
    const circ = new THREE.Mesh(new THREE.RingGeometry(1.8, 2.0, 28), MAT.line);
    circ.rotation.x = -Math.PI / 2;
    circ.position.y = 0.18;
    court.add(circ);
    g.add(court);
  });
}

/** Tiled swimming pool deck + shimmering lanes + starting blocks. */
function swimmingPools(g: THREE.Group, data: OsmData) {
  for (const area of data.areas.filter((a) => a.kind === 'water')) {
    const f = areaFrame(area.polygon);
    if (f.w < 18 || f.d < 10) continue;
    const pool = new THREE.Group();
    pool.position.set(f.cx, 0, f.cz);
    pool.rotation.y = f.rotY;
    const pw = Math.min(f.w, 52);
    const pd = Math.min(f.d, 26);
    // Wide tiled deck apron + low red/white perimeter coping + starting blocks
    pool.add(box(pw + 8, 0.26, pd + 8, MAT.white, 0, 0.08, 0));
    pool.add(box(pw + 0.8, 0.34, pd + 0.8, MAT.terracotta, 0, 0.12, 0));
    pool.add(box(pw, 0.3, pd, MAT.poolWater, 0, 0.17, 0));
    const lanes = Math.max(4, Math.min(8, Math.floor(pd / 3.0)));
    const pm = new THREE.Matrix4(), pq = new THREE.Quaternion();
    const laneIm = new THREE.InstancedMesh(new THREE.BoxGeometry(pw - 1.2, 0.06, 0.2), MAT.laneRed, Math.max(1, lanes - 1));
    for (let i = 1; i < lanes; i++) {
      const z = -pd / 2 + (i * pd) / lanes;
      pm.compose(new THREE.Vector3(0, 0.34, z), pq, new THREE.Vector3(1, 1, 1));
      laneIm.setMatrixAt(i - 1, pm);
    }
    laneIm.count = Math.max(0, lanes - 1);
    pool.add(laneIm);
    const blkBaseIm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.85, 0.58, 0.85), MAT.white, lanes);
    const blkTopIm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 0.12, 0.72), MAT.courtBlue, lanes);
    for (let i = 0; i < lanes; i++) {
      const z = -pd / 2 + ((i + 0.5) * pd) / lanes;
      pm.compose(new THREE.Vector3(-pw / 2 - 1.0, 0.38, z), pq, new THREE.Vector3(1, 1, 1));
      blkBaseIm.setMatrixAt(i, pm);
      pm.compose(new THREE.Vector3(-pw / 2 - 0.95, 0.69, z), pq, new THREE.Vector3(1, 1, 1));
      blkTopIm.setMatrixAt(i, pm);
    }
    pool.add(blkBaseIm, blkTopIm);
    // Procedural fallback pavilion — automatically hidden by glbLoader.ts once
    // public/models/landmarks/pool-pavilion.glb loads (ZERO duplicate geometry!)
    const pav = new THREE.Group();
    pav.name = 'procedural-pool-pavilion';
    pav.position.set(0, 0, -pd / 2 - 5.4);
    pav.add(box(pw * 0.82, 4.1, 6.2, MAT.white, 0, 2.05, 0));
    const maroonMat = new THREE.MeshStandardMaterial({ color: '#153e8a', roughness: 0.58 });
    const glassStrip = new THREE.MeshStandardMaterial({ color: '#6ba5cc', roughness: 0.18, metalness: 0.45 });
    pav.add(box(pw * 0.72, 1.35, 0.2, glassStrip, 0, 2.4, 3.16));
    pav.add(box(pw * 0.86, 0.65, 7.6, maroonMat, 0, 4.35, 0.5));
    pav.add(box(pw * 0.82, 0.38, 5.2, MAT.terracotta, 0, 4.82, 0.2));
    for (let c = -4; c <= 4; c++) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 4.1, 8), MAT.white);
      post.position.set(c * (pw * 0.095), 2.05, 3.6);
      post.castShadow = true;
      pav.add(post);
    }
    pav.add(box(pw * 0.6, 0.25, 1.4, MAT.cream, 0, 0.18, 3.85));
    pool.add(pav);
    g.add(pool);
  }
}

function parkingMarkings(g: THREE.Group, data: OsmData) {
  const mats: THREE.Matrix4[] = [];
  const m = new THREE.Matrix4();
  for (const area of data.areas.filter((a) => a.kind === 'parking')) {
    const xs = area.polygon.map((p) => p.x);
    const zs = area.polygon.map((p) => p.z);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minZ = Math.min(...zs), maxZ = Math.max(...zs);
    if (maxX - minX < 12 || maxZ - minZ < 10) continue;
    const alongX = maxX - minX >= maxZ - minZ;
    const bays = Math.floor((alongX ? maxX - minX : maxZ - minZ) / 2.7);
    for (let i = 0; i <= Math.min(bays, 38); i++) {
      const x = alongX ? minX + 1.2 + i * 2.7 : (minX + maxX) / 2;
      const z = alongX ? (minZ + maxZ) / 2 : minZ + 1.2 + i * 2.7;
      if (!pointInPolygon({ x, z }, area.polygon)) continue;
      const sx = alongX ? 0.11 : Math.min(5.0, maxX - minX - 1.2);
      const sz = alongX ? Math.min(5.0, maxZ - minZ - 1.2) : 0.11;
      m.compose(new THREE.Vector3(x, 0.12, z), new THREE.Quaternion(), new THREE.Vector3(sx, 0.03, sz));
      mats.push(m.clone());
    }
  }
  if (!mats.length) return;
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), MAT.line, mats.length);
  mats.forEach((mm, i) => im.setMatrixAt(i, mm));
  g.add(im);
}

function wayfindingSigns(g: THREE.Group, data: OsmData) {
  const wanted = data.places.filter((p) =>
    ['academic', 'library', 'hostel', 'hall', 'sports'].includes(p.category)).slice(0, 22);
  const postMats: THREE.Matrix4[] = [];
  const pm = new THREE.Matrix4(), pq = new THREE.Quaternion();
  for (const place of wanted) {
    const near = nearestRoadPoint({ x: place.x, z: place.z }, data.roads, false);
    if (!near || near.dist > 85) continue;
    const sx = near.point.x + 2.2, sz = near.point.z + 2.2;
    const ry = Math.atan2(place.x - near.point.x, place.z - near.point.z);
    pm.compose(new THREE.Vector3(sx, 1.25, sz), pq, new THREE.Vector3(1, 1, 1));
    postMats.push(pm.clone());
    const board = textPlane(place.name.toUpperCase().slice(0, 32), 4.4);
    board.position.set(sx, 2.4, sz);
    board.rotation.y = ry;
    g.add(board);
  }
  if (postMats.length) {
    const postIm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.09, 2.5, 8), MAT.signPost, postMats.length);
    postMats.forEach((mm, i) => postIm.setMatrixAt(i, mm));
    postIm.castShadow = true;
    g.add(postIm);
  }
}

function demoSpeedBreakers(g: THREE.Group, data: OsmData) {
  const mains = data.roads.filter((r) => r.drivable && r.width >= 7);
  const darkMats: THREE.Matrix4[] = [];
  const yellowMats: THREE.Matrix4[] = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  let placed = 0;
  for (const road of mains) {
    if (placed >= 8) break;
    for (let i = 1; i < road.points.length - 1 && placed < 8; i += 3) {
      const a = road.points[i];
      const b = road.points[i + 1];
      if (Math.hypot(b.x - a.x, b.z - a.z) < 28) continue;
      const mx = (a.x + b.x) / 2;
      const mz = (a.z + b.z) / 2;
      const ry = Math.atan2(b.x - a.x, b.z - a.z);
      e.set(0, ry, 0); q.setFromEuler(e);
      const sw = road.width / 6;
      for (let s = 0; s < 6; s++) {
        const lx = -road.width / 2 + (s + 0.5) * sw;
        const wx = mx + lx * Math.cos(ry);
        const wz = mz - lx * Math.sin(ry);
        m.compose(new THREE.Vector3(wx, 0.16, wz), q, new THREE.Vector3(sw, 0.14, 0.9));
        (s % 2 ? darkMats : yellowMats).push(m.clone());
      }
      placed++;
    }
  }
  const geo = new THREE.BoxGeometry(1, 1, 1);
  if (darkMats.length) {
    const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: '#292929', roughness: 0.9 }), darkMats.length);
    darkMats.forEach((mm, i) => im.setMatrixAt(i, mm));
    g.add(im);
  }
  if (yellowMats.length) {
    const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: '#e6bd56', roughness: 0.9 }), yellowMats.length);
    yellowMats.forEach((mm, i) => im.setMatrixAt(i, mm));
    g.add(im);
  }
}

export function buildLandmarkLayer(data: OsmData): THREE.Group {
  const g = new THREE.Group();
  runningTrack(g, data);
  sportsCourts(g, data);
  swimmingPools(g, data);
  parkingMarkings(g, data);
  wayfindingSigns(g, data);
  demoSpeedBreakers(g, data);
  return g;
}
