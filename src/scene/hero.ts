/**
 * Signature scenery, all procedural/original, modelled from Hem's photos:
 *  - AB I hero on its REAL OpenStreetMap footprint (R02 front / R03 oblique):
 *    white centre, red-orange tiled hip roof, white centre gable, 7 dark
 *    bronze ridge finials, square-pane glazing, wood window, baluster
 *    balconies, deep white fascia lettered AMRITA VISHWA VIDYAPEETHAM, dark
 *    beamed underside, dark columns grouped L/R, tall white side columns,
 *    flagpole, cream/peach 4-storey wings.
 *  - White veena statue on lotus base, curved white planter, spiky plants,
 *    fountain jets/ripples/splash (R02/R03).
 *  - Royal-palm avenue + clipped hedges (R04), instanced.
 *  - Bronze-green Nataraja with flame aureole (R08) in fountain/gardens in
 *    front of AB II per the reference-project caption; exact spot still
 *    pending Hem's confirmation (labelled in-scene).
 *  - Conceptual welcome pavilion + railway vignette (labelled fictional).
 * Exteriors only. No copied assets, no Google data, no photo textures.
 */
import * as THREE from 'three';
import {
  nearestRoadPoint, pointInPolygon,
  type OsmBuilding, type OsmData,
} from '../gis/osm';
import { isAcademicBlockOne } from '../data/confidence';
import { AB1, letteringRuns } from '../data/ab1';
import { interiorGridPoints, polygonEdges } from './polyGeom';

export interface Bookmark {
  id: 'ab1-front' | 'ab1-oblique' | 'palm-avenue' | 'rail-crossing' | 'main-entrance';
  label: string;
  target: { x: number; z: number };
  azimuth: number;
  polar: number;
  radius: number;
  caption: string;
  /** Reference photo for compare slider. */
  photo: string;
}

export interface HeroLayer {
  group: THREE.Group;
  ab1: OsmBuilding | null;
  bookmarks: Bookmark[];
  /** World position of the statue/fountain (arrival tour stop). */
  statuePoint: { x: number; z: number } | null;
  /** World position at the far end of the palm avenue (arrival start). */
  avenuePoint: { x: number; z: number } | null;
  layers: { life: THREE.Group; railway: THREE.Group; hero: THREE.Group };
  update: (dt: number, t: number) => void;
}

const C = AB1.colors;
const MAT = {
  white: new THREE.MeshStandardMaterial({ color: C.centreWhite, roughness: 0.82 }),
  cream: new THREE.MeshStandardMaterial({ color: C.wingCream, roughness: 0.9 }),
  peach: new THREE.MeshStandardMaterial({ color: C.wingPeach, roughness: 0.9 }),
  trim: new THREE.MeshStandardMaterial({ color: C.wingTrim, roughness: 0.9 }),
  darkColumn: new THREE.MeshStandardMaterial({ color: C.columnDark, roughness: 0.6 }),
  beamDark: new THREE.MeshStandardMaterial({ color: '#1f1d1c', roughness: 0.9 }),
  stone: new THREE.MeshStandardMaterial({ color: '#d8d2c2', roughness: 0.95 }),
  bronze: new THREE.MeshStandardMaterial({ color: C.finialBronze, roughness: 0.5, metalness: 0.6 }),
  bronzeGreen: new THREE.MeshStandardMaterial({ color: '#3d5c55', roughness: 0.42, metalness: 0.72 }),
  statue: new THREE.MeshStandardMaterial({ color: C.statueWhite, roughness: 0.55 }),
  hedge: new THREE.MeshStandardMaterial({ color: C.hedge, roughness: 1, flatShading: true }),
  hedgeTop: new THREE.MeshStandardMaterial({ color: '#3a7040', roughness: 1, flatShading: true }),
  palmTrunk: new THREE.MeshStandardMaterial({ color: '#7d7a72', roughness: 0.95 }),
  crownshaft: new THREE.MeshStandardMaterial({ color: '#5d7d4a', roughness: 0.8 }),
  palmLeaf: new THREE.MeshStandardMaterial({ color: '#2e5d33', roughness: 1, flatShading: true, side: THREE.DoubleSide }),
  glassDark: new THREE.MeshStandardMaterial({ color: '#1c2a30', roughness: 0.18, metalness: 0.45 }),
  wood: new THREE.MeshStandardMaterial({ color: '#7a4a28', roughness: 0.8 }),
  water: new THREE.MeshStandardMaterial({
    color: '#5db8e8', roughness: 0.12, metalness: 0.1,
    emissive: '#1c5f8a', emissiveIntensity: 0.3, transparent: true, opacity: 0.92,
  }),
};

function box(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
function cyl(rTop: number, rBottom: number, h: number, mat: THREE.Material, x = 0, y = 0, z = 0, seg = 14): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, seg), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Red-orange roof tile texture (procedural): rows of curved tiles. */
function roofTileTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = C.roofTileDark;
  g.fillRect(0, 0, 256, 256);
  let seed = 4242;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let row = 0; row < 10; row++) {
    for (let col = 0; col < 12; col++) {
      const v = rand() * 26 - 13;
      g.fillStyle = `rgb(${200 + v},${80 + v * 0.6},${46 + v * 0.4})`;
      const x = col * 22 + (row % 2) * 11 - 11;
      g.beginPath();
      g.roundRect(x + 1, row * 26, 20, 27, 7);
      g.fill();
      g.fillStyle = 'rgba(255,225,200,0.28)';
      g.fillRect(x + 5, row * 26 + 2, 4, 22);
      g.fillStyle = 'rgba(90,30,10,0.35)';
      g.fillRect(x + 1, row * 26 + 23, 20, 3);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
let _cachedRoofMat: THREE.MeshStandardMaterial | null = null;
const roofMat = () => {
  if (!_cachedRoofMat) {
    _cachedRoofMat = new THREE.MeshStandardMaterial({
      map: roofTileTexture(), roughness: 0.88, flatShading: true,
    });
  }
  return _cachedRoofMat;
};

/** Hip roof: 4-sided cone scaled to rectangle (ridge runs along X). */
function hipRoof(w: number, d: number, h: number): THREE.Mesh {
  const geo = new THREE.ConeGeometry(0.72, h, 4, 1);
  geo.rotateY(Math.PI / 4);
  const mesh = new THREE.Mesh(geo, roofMat());
  mesh.scale.set(w, 1, d);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Dark bronze ridge finial: stacked orbs on a spike (R02 silhouette). */
function finial(x: number, y: number, z: number, s = 1): THREE.Group {
  const g = new THREE.Group();
  g.add(cyl(0.16, 0.26, 0.5, MAT.bronze, 0, 0.25, 0, 8));
  const orb1 = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), MAT.bronze);
  orb1.position.y = 0.85; orb1.castShadow = true;
  const orb2 = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), MAT.bronze);
  orb2.position.y = 1.35; orb2.castShadow = true;
  g.add(orb1, orb2, cyl(0.015, 0.12, 0.85, MAT.bronze, 0, 1.95, 0, 8));
  g.position.set(x, y, z);
  g.scale.setScalar(s);
  return g;
}

/**
 * Top-floor glazing (R02): pale square panes, white grid, a few brown-framed
 * openings low in the middle.
 */
function glazingTexture(): THREE.CanvasTexture {
  const cols = AB1.glazingCols;
  const rows = AB1.glazingRows;
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 320;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, 320);
  grad.addColorStop(0, '#d7e6ea');
  grad.addColorStop(0.6, '#b9d2da');
  grad.addColorStop(1, '#93b4c0');
  g.fillStyle = grad;
  g.fillRect(0, 0, 1024, 320);
  g.fillStyle = 'rgba(255,255,255,0.35)';
  g.beginPath();
  g.moveTo(120, 320); g.lineTo(420, 0); g.lineTo(560, 0); g.lineTo(260, 320);
  g.closePath(); g.fill();
  const cw = 1024 / cols;
  const ch = 320 / rows;
  // Brown-framed openings, low centre.
  const startCol = Math.floor((cols - AB1.glazingBrownOpenings) / 2);
  for (let i = 0; i < AB1.glazingBrownOpenings; i++) {
    const x = (startCol + i) * cw;
    const y = (rows - 1) * ch;
    g.fillStyle = '#6e4526';
    g.fillRect(x + 3, y + 3, cw - 6, ch - 3);
    g.fillStyle = '#4a5a52';
    g.fillRect(x + 10, y + 10, cw - 20, ch - 14);
  }
  g.fillStyle = '#f7f2e6';
  for (let i = 0; i <= cols; i++) g.fillRect(i * cw - 3, 0, 6, 320);
  for (let i = 0; i <= rows; i++) g.fillRect(0, i * ch - 3, 1024, 6);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Wide wood-framed window below the glazing (R02). */
function woodWindowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 640; c.height = 200;
  const g = c.getContext('2d')!;
  g.fillStyle = '#7a4a28';
  g.fillRect(0, 0, 640, 200);
  const cols = 6;
  const rows = 2;
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < cols; i++) {
      const x = 14 + i * ((640 - 28) / cols);
      const y = 14 + r * ((200 - 28) / rows);
      const w = (640 - 28) / cols - 10;
      const h = (200 - 28) / rows - 10;
      const grad = g.createLinearGradient(x, y, x, y + h);
      grad.addColorStop(0, '#c3d9de');
      grad.addColorStop(1, '#7fa3ae');
      g.fillStyle = grad;
      g.fillRect(x, y, w, h);
      g.fillStyle = 'rgba(255,255,255,0.4)';
      g.fillRect(x, y, w, 5);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Wing facade (R03/R05): cream wall, peach piers, 4 storeys of windows. */
function wingTexture(cream: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 448;
  const g = c.getContext('2d')!;
  g.fillStyle = cream ? C.wingCream : '#f3dfc2';
  g.fillRect(0, 0, 512, 448);
  // Peach vertical piers + floor bands (R03/R05).
  g.fillStyle = C.wingPeach;
  g.fillRect(0, 0, 34, 448);
  g.fillRect(512 - 34, 0, 34, 448);
  g.fillRect(239, 0, 34, 448);
  for (let f = 0; f <= AB1.wingStoreys; f++) {
    g.fillStyle = 'rgba(217,141,99,0.55)';
    g.fillRect(0, f * 112 - 3, 512, 6);
  }
  for (let floor = 0; floor < AB1.wingStoreys; floor++) {
    for (let col = 0; col < 6; col++) {
      if (col === 2 || col === 3) continue; // centre pier bay
      const x = 52 + col * 72;
      const y = 24 + floor * 112;
      g.fillStyle = 'rgba(120,70,35,0.4)';
      g.fillRect(x + 3, y + 4, 44, 62);
      g.fillStyle = '#fdf8ec';
      g.fillRect(x - 3, y - 3, 50, 68);
      const grad = g.createLinearGradient(x, y, x, y + 62);
      grad.addColorStop(0, '#9dbfcb');
      grad.addColorStop(1, '#47626f');
      g.fillStyle = grad;
      g.fillRect(x, y, 44, 62);
      g.fillStyle = '#8a5a34';
      g.fillRect(x + 20, y, 4, 62);
      g.fillRect(x, y + 29, 44, 4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Fascia lettering plane: serif, larger initials (R02). */
function letteringPlane(w: number): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 2048; c.height = 160;
  const g = c.getContext('2d')!;
  g.fillStyle = C.centreWhite;
  g.fillRect(0, 0, 2048, 160);
  g.fillStyle = '#4a3a2a';
  g.textBaseline = 'middle';
  const runs = letteringRuns();
  const measure = (scale: number) => runs.reduce((sum, r) => {
    g.font = `${r.initial ? 700 : 600} ${Math.round((r.initial ? 96 : 74) * scale)}px Georgia, 'Times New Roman', serif`;
    return sum + g.measureText(r.text).width + 10 * scale;
  }, 0);
  const scale = Math.min(1, 1900 / measure(1));
  let x = (2048 - measure(scale)) / 2;
  for (const r of runs) {
    g.font = `${r.initial ? 700 : 600} ${Math.round((r.initial ? 96 : 74) * scale)}px Georgia, 'Times New Roman', serif`;
    g.fillText(r.text, x, 86);
    x += g.measureText(r.text).width + 10 * scale;
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return new THREE.Mesh(
    new THREE.PlaneGeometry(w, w * (160 / 2048)),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }),
  );
}

function textPlane(text: string, w: number): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = C.centreWhite;
  g.fillRect(0, 0, 1024, 128);
  g.fillStyle = '#5a3418';
  g.font = '700 64px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 512, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return new THREE.Mesh(
    new THREE.PlaneGeometry(w, w / 8),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }),
  );
}

function labelSprite(text: string, scale = 30): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 768; c.height = 96;
  const g = c.getContext('2d')!;
  g.font = '600 36px system-ui, sans-serif';
  const w = Math.min(750, g.measureText(text).width + 44);
  g.fillStyle = 'rgba(20,32,28,0.82)';
  g.beginPath();
  g.roundRect((768 - w) / 2, 14, w, 66, 33);
  g.fill();
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 384, 49);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }),
  );
  sprite.scale.set(scale, scale / 8, 1);
  sprite.renderOrder = 11;
  return sprite;
}

/** Balustrade run: rails + instanced balusters (reusable part). */
function balustrade(length: number): THREE.Group {
  const g = new THREE.Group();
  const count = Math.max(6, Math.floor(length / 0.55));
  const balusters = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.07, 0.11, 0.85, 7), MAT.white, count,
  );
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    m4.makeTranslation(-length / 2 + (i * length) / (count - 1), 0.55, 0);
    balusters.setMatrixAt(i, m4);
  }
  balusters.castShadow = true;
  g.add(balusters);
  g.add(box(length, 0.14, 0.34, MAT.white, 0, 1.04, 0));
  g.add(box(length, 0.16, 0.34, MAT.white, 0, 0.08, 0));
  return g;
}

/** Classical column with base + capital (reusable part). */
function column(h: number, r: number, mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  g.add(cyl(r * 0.88, r, h - 0.7, mat, 0, h / 2, 0, 16));
  g.add(box(r * 3.1, 0.35, r * 3.1, mat, 0, 0.18, 0));
  g.add(box(r * 2.9, 0.35, r * 2.9, mat, 0, h - 0.18, 0));
  return g;
}

/**
 * White veena statue on a lotus base (R02/R03), original stylised figure:
 * seated robe, torso, crowned head, arms to a diagonal veena with two gourds.
 * All white like the photo — no gold/bronze accents.
 */
function statue(): THREE.Group {
  const g = new THREE.Group();
  const W = MAT.statue;
  // Lotus base: petal ring + plinth.
  g.add(cyl(2.3, 1.5, 0.9, W, 0, 0.45, 0, 20));
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const petal = new THREE.Mesh(new THREE.SphereGeometry(0.85, 10, 8), W);
    petal.scale.set(1, 0.5, 0.5);
    petal.position.set(Math.cos(a) * 2.35, 0.95, Math.sin(a) * 2.35);
    petal.rotation.y = -a;
    petal.rotation.z = Math.cos(a) * 0.35;
    petal.castShadow = true;
    g.add(petal);
  }
  g.add(cyl(1.9, 2.1, 0.55, W, 0, 1.3, 0, 20));
  // Seated figure.
  g.add(cyl(0.62, 1.55, 1.9, W, 0, 2.5, 0, 18)); // robe / crossed legs mass
  const lap = new THREE.Mesh(new THREE.SphereGeometry(1.15, 16, 12), W);
  lap.scale.set(1.25, 0.55, 0.9);
  lap.position.set(0, 2.15, 0.35);
  lap.castShadow = true;
  g.add(lap);
  g.add(cyl(0.46, 0.64, 1.45, W, 0, 4.15, 0, 16)); // torso
  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12), W);
  shoulders.scale.set(1.35, 0.7, 0.8);
  shoulders.position.y = 4.85;
  shoulders.castShadow = true;
  g.add(shoulders);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.44, 18, 14), W);
  head.position.y = 5.55;
  head.castShadow = true;
  g.add(head);
  g.add(cyl(0.05, 0.34, 0.8, W, 0, 6.25, 0, 12)); // crown
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.07, 10, 36), W);
  halo.position.set(0, 5.6, -0.38);
  g.add(halo);
  // Arms reaching to the veena.
  for (const [x, rz] of [[-0.95, 0.95], [1.0, -1.05]] as const) {
    const arm = cyl(0.14, 0.18, 1.9, W, x, 4.15, 0.45, 10);
    arm.rotation.z = rz;
    arm.rotation.x = -0.45;
    g.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), W);
    hand.position.set(x * 1.75, 3.55, 0.85);
    g.add(hand);
  }
  // Veena diagonal across the lap, gourd at each end (white, R02).
  const veena = new THREE.Group();
  veena.add(cyl(0.1, 0.13, 4.4, W, 0, 0, 0, 10));
  const gourdLow = new THREE.Mesh(new THREE.SphereGeometry(0.78, 16, 12), W);
  gourdLow.position.y = -2.0;
  gourdLow.castShadow = true;
  const gourdHigh = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), W);
  gourdHigh.position.y = 1.85;
  gourdHigh.castShadow = true;
  const scroll = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.09, 8, 18), W);
  scroll.position.y = 2.45;
  veena.add(gourdLow, gourdHigh, scroll);
  veena.position.set(0.35, 3.7, 0.95);
  veena.rotation.z = 0.98;
  veena.rotation.x = 0.12;
  g.add(veena);
  return g;
}

/**
 * Bronze-green Nataraja (R08): dancing figure in a flame aureole on a lotus
 * pedestal, white pebble bed. Placement unverified — labelled in-scene.
 */
function nataraja(): THREE.Group {
  const g = new THREE.Group();
  const B = MAT.bronzeGreen;
  // Dark stone plinth + white pebbles.
  g.add(box(7.2, 0.55, 5.2, new THREE.MeshStandardMaterial({ color: '#3a3f42', roughness: 0.7 }), 0, 0.28, 0));
  const pebbles = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.16, 8, 6),
    new THREE.MeshStandardMaterial({ color: '#f2efe6', roughness: 0.9 }),
    220,
  );
  const m4 = new THREE.Matrix4();
  let seed = 99;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 220; i++) {
    const a = rand() * Math.PI * 2;
    const r = 1.9 + rand() * 1.5;
    m4.makeTranslation(Math.cos(a) * r * 1.25, 0.62, Math.sin(a) * r * 0.8);
    pebbles.setMatrixAt(i, m4);
  }
  g.add(pebbles);
  // Lotus pedestal.
  g.add(cyl(1.55, 2.05, 0.85, B, 0, 0.95, 0, 20));
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const petal = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), B);
    petal.scale.set(1, 0.55, 0.5);
    petal.position.set(Math.cos(a) * 1.75, 1.35, Math.sin(a) * 1.75);
    petal.rotation.y = -a;
    petal.castShadow = true;
    g.add(petal);
  }
  g.add(cyl(1.85, 1.6, 0.6, B, 0, 1.65, 0, 20));
  const baseY = 1.95;
  // Aureole ring + flame tips pointing outward.
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.24, 12, 56), B);
  ring.position.y = baseY + 3.1;
  ring.castShadow = true;
  g.add(ring);
  const flames = new THREE.InstancedMesh(new THREE.ConeGeometry(0.2, 0.85, 7), B, 28);
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    e.set(0, 0, a - Math.PI / 2);
    q.setFromEuler(e);
    m4.compose(
      new THREE.Vector3(Math.cos(a) * 3.55, baseY + 3.1 + Math.sin(a) * 3.55, 0),
      q, new THREE.Vector3(1, 1, 1),
    );
    flames.setMatrixAt(i, m4);
  }
  flames.castShadow = true;
  g.add(flames);
  // Crown flame at the top of the aureole.
  const crownFlame = cyl(0.03, 0.34, 1.3, B, 0, baseY + 7.0, 0, 10);
  g.add(crownFlame);
  // Dancing figure: torso, head, four arms, one leg down, one raised.
  const fig = new THREE.Group();
  fig.position.y = baseY;
  fig.add(cyl(0.4, 0.58, 1.9, B, 0, 3.3, 0, 14));
  const hips = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 10), B);
  hips.scale.set(1.15, 0.75, 0.8);
  hips.position.y = 2.45;
  hips.castShadow = true;
  fig.add(hips);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), B);
  head.position.y = 4.75;
  head.castShadow = true;
  fig.add(head);
  fig.add(cyl(0.04, 0.3, 0.95, B, 0, 5.55, 0, 10)); // tall crown
  for (const [x, y, rz] of [
    [-1.25, 4.15, 1.25], [-1.35, 3.55, 0.7], [1.25, 4.15, -1.25], [1.35, 3.55, -0.7],
  ] as const) {
    const arm = cyl(0.1, 0.14, 2.1, B, x, y, 0, 9);
    arm.rotation.z = rz;
    fig.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), B);
    hand.position.set(x + Math.sign(x) * 0.75, y + (rz > 0 ? 0.55 : -0.55) * Math.sign(rz), 0);
    fig.add(hand);
  }
  const legDown = cyl(0.15, 0.2, 2.5, B, -0.35, 1.25, 0, 10);
  legDown.rotation.z = 0.16;
  const legUp = cyl(0.15, 0.2, 2.5, B, 1.15, 2.3, 0, 10);
  legUp.rotation.z = -1.2;
  fig.add(legDown, legUp);
  // Sash arc.
  const sash = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.09, 8, 32, Math.PI * 1.1), B);
  sash.position.set(0.5, 3.1, 0.25);
  sash.rotation.z = -0.7;
  fig.add(sash);
  g.add(fig);
  // No duplicate 3D label here — the real OSM directory pill already labels Natarajar statue.
  return g;
}

export interface PalmSpot { x: number; z: number; h: number; rot: number }

/**
 * Royal palms (R04) as three InstancedMeshes: smooth grey trunks, green
 * crownshafts, drooping fronds. One draw call each regardless of count.
 */
function royalPalms(spots: PalmSpot[]): THREE.Group {
  const g = new THREE.Group();
  if (!spots.length) return g;
  const FRONDS = 11;
  const trunks = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.17, 0.3, 1, 8), MAT.palmTrunk, spots.length,
  );
  const shafts = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.24, 0.2, 1.15, 8), MAT.crownshaft, spots.length,
  );
  const frondGeo = new THREE.ConeGeometry(0.5, 4.6, 5);
  frondGeo.translate(0, 2.3, 0);
  frondGeo.scale(1, 1, 0.28); // flattened frond blade
  const fronds = new THREE.InstancedMesh(frondGeo, MAT.palmLeaf, spots.length * FRONDS);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const one = new THREE.Vector3(1, 1, 1);
  spots.forEach((p, i) => {
    e.set(0, p.rot, 0.02);
    q.setFromEuler(e);
    m4.compose(new THREE.Vector3(p.x, p.h / 2, p.z), q, new THREE.Vector3(1, p.h, 1));
    trunks.setMatrixAt(i, m4);
    m4.compose(new THREE.Vector3(p.x, p.h + 0.5, p.z), q, one);
    shafts.setMatrixAt(i, m4);
    for (let f = 0; f < FRONDS; f++) {
      const a = p.rot + (f / FRONDS) * Math.PI * 2;
      const droop = 0.85 + (f % 3) * 0.22; // varied droop
      e.set(Math.sin(a) * droop, 0, -Math.cos(a) * droop, 'XYZ');
      q.setFromEuler(e);
      const s = 0.9 + ((i + f) % 4) * 0.12;
      m4.compose(
        new THREE.Vector3(p.x, p.h + 1.05, p.z), q, new THREE.Vector3(s, s, s),
      );
      fronds.setMatrixAt(i * FRONDS + f, m4);
    }
  });
  trunks.castShadow = true;
  fronds.castShadow = true;
  g.add(trunks, shafts, fronds);
  return g;
}

function hedgeRun(length: number): THREE.Group {
  const g = new THREE.Group();
  const body = box(length, 0.95, 1.15, MAT.hedge, 0, 0.48, 0);
  const top = box(length, 0.28, 1.0, MAT.hedgeTop, 0, 1.05, 0);
  g.add(body, top);
  return g;
}

export function buildHeroLayer(data: OsmData): HeroLayer {
  const group = new THREE.Group();
  const hero = new THREE.Group();
  const railway = new THREE.Group();
  const life = new THREE.Group();
  group.add(hero, railway, life);
  const bookmarks: Bookmark[] = [];
  const updaters: ((dt: number, t: number) => void)[] = [];
  let statuePoint: HeroLayer['statuePoint'] = null;
  let avenuePoint: HeroLayer['avenuePoint'] = null;

  const ab1 =
    data.buildings.find((b) => isAcademicBlockOne(b.name)) ??
    data.buildings
      .filter((b) => b.category === 'academic')
      .sort((a, b) =>
        (b.bbox.maxX - b.bbox.minX) * (b.bbox.maxZ - b.bbox.minZ) -
        (a.bbox.maxX - a.bbox.minX) * (a.bbox.maxZ - a.bbox.minZ))[0] ??
    null;

  if (ab1) {
    const c = ab1.centroid;
    const realSaraswati = data.places.find((p) => /saraswati/i.test(p.name));
    const nearRoad = nearestRoadPoint(c, data.roads, true);
    // Align AB-1's ceremonial front toward Saraswati Statue (exact OSM node/10845289548) or nearest road
    let front = { x: 0, z: 1 };
    if (realSaraswati) {
      const dx = realSaraswati.x - c.x;
      const dz = realSaraswati.z - c.z;
      const len = Math.hypot(dx, dz) || 1;
      front = { x: dx / len, z: dz / len };
    } else if (nearRoad) {
      const dx = nearRoad.point.x - c.x;
      const dz = nearRoad.point.z - c.z;
      const len = Math.hypot(dx, dz) || 1;
      front = { x: dx / len, z: dz / len };
    }
    const axis = { x: front.z, z: -front.x };
    const frontAz = Math.atan2(front.x, front.z);
    const wingH = THREE.MathUtils.clamp(ab1.height || 14.2, 13.0, 15.5);
    const H = wingH + 2.6;
    const centreW = 24;
    const centreD = 22;

    // 1. TRUE 25-vertex OSM multi-wing polygon base (eliminates boxy red pyramid covering wings!)
    const polyGroup = new THREE.Group();
    polyGroup.name = "procedural-ab1-wings";
    polyGroup.userData.buildingId = ab1.id;
    polyGroup.userData.footprint = ab1.polygon;
    const shape = new THREE.Shape(ab1.polygon.map((p) => new THREE.Vector2(p.x, -p.z)));
    const wingGeo = new THREE.ExtrudeGeometry(shape, { depth: wingH, bevelEnabled: false });
    wingGeo.rotateX(-Math.PI / 2);
    // Fix world-space UVs for crisp window rhythm on every wing edge
    const uvAttr = wingGeo.attributes.uv as THREE.BufferAttribute;
    const posAttr = wingGeo.attributes.position as THREE.BufferAttribute;
    const normAttr = wingGeo.attributes.normal as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      const ny = Math.abs(normAttr.getY(i));
      const px = posAttr.getX(i), py = posAttr.getY(i), pz = posAttr.getZ(i);
      if (ny > 0.7) uvAttr.setXY(i, px / 18, pz / 18);
      else uvAttr.setXY(i, (px + pz) / 14, py / wingH);
    }
    const wingWallMat = new THREE.MeshStandardMaterial({ map: wingTexture(true), roughness: 0.88 });
    const wingRoofMat = new THREE.MeshStandardMaterial({ color: '#d4cfc4', roughness: 0.92 });
    const wingMesh = new THREE.Mesh(wingGeo, [wingRoofMat, wingWallMat]);
    wingMesh.castShadow = true;
    wingMesh.receiveShadow = true;
    polyGroup.add(wingMesh);

    // Crisp terracotta perimeter hipped-eave border + white parapet + floor bands (INSTANCED: 3 draw calls!)
    const abEdges = polygonEdges(ab1.polygon);
    const eaveMat = roofMat();
    const wingSolarMat = new THREE.MeshStandardMaterial({ color: '#1b3556', roughness: 0.22, metalness: 0.58 });
    const eaveArr: THREE.Matrix4[] = [];
    const paraArr: THREE.Matrix4[] = [];
    const bandArr: THREE.Matrix4[] = [];
    const em = new THREE.Matrix4();
    const eq = new THREE.Quaternion();
    const ee = new THREE.Euler();
    const pushM = (arr: THREE.Matrix4[], x: number, y: number, z: number, ry: number, sx: number, sy: number, sz: number) => {
      ee.set(0, ry, 0); eq.setFromEuler(ee);
      em.compose(new THREE.Vector3(x, y, z), eq, new THREE.Vector3(sx, sy, sz));
      arr.push(em.clone());
    };
    for (const e of abEdges) {
      pushM(eaveArr, e.mid.x - e.nx * 0.9, wingH + 0.36, e.mid.z - e.nz * 0.9, e.rotY, e.length + 1.2, 0.72, 2.6);
      pushM(paraArr, e.mid.x + e.nx * 0.1, wingH + 0.48, e.mid.z + e.nz * 0.1, e.rotY, e.length + 0.5, 0.95, 0.45);
      if (e.length >= 6) {
        for (let fl = 1; fl <= 3; fl++) {
          pushM(bandArr, e.mid.x + e.nx * 0.12, (wingH / 4) * fl, e.mid.z + e.nz * 0.12, e.rotY, e.length + 0.2, 0.32, 0.3);
        }
      }
    }
    const unitGeo = new THREE.BoxGeometry(1, 1, 1);
    const makeAbInst = (mat: THREE.Material, arr: THREE.Matrix4[], cast: boolean) => {
      if (!arr.length) return;
      const im = new THREE.InstancedMesh(unitGeo, mat, arr.length);
      arr.forEach((mm, idx) => im.setMatrixAt(idx, mm));
      im.castShadow = cast; im.receiveShadow = true;
      polyGroup.add(im);
    };
    makeAbInst(eaveMat, eaveArr, true);
    makeAbInst(MAT.white, paraArr, false);
    makeAbInst(MAT.peach, bandArr, false);
    // Neat solar panel banks strictly inside AB 1's multi-wing roof footprint
    // (skip central white gabled portico zone so nothing sits on the white front block)
    const portOriginX = c.x + front.x * 16.5;
    const portOriginZ = c.z + front.z * 16.5;
    const abSolarPts = interiorGridPoints(ab1.polygon, 6.2, 4.4, 4.8, frontAz)
      .filter((p) => Math.hypot(p.x - portOriginX, p.z - portOriginZ) > 17);
    if (abSolarPts.length) {
      const spMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(4.4, 0.14, 2.3), wingSolarMat, abSolarPts.length);
      const sm4 = new THREE.Matrix4();
      const sq = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.32, 0, 0));
      abSolarPts.forEach((p, idx) => {
        sm4.compose(new THREE.Vector3(p.x, wingH + 0.95, p.z), sq, new THREE.Vector3(1, 1, 1));
        spMesh.setMatrixAt(idx, sm4);
      });
      spMesh.castShadow = true;
      polyGroup.add(spMesh);
    }
    hero.add(polyGroup);

    // 2. Iconic SOUTH-facing white central gabled entrance block + portico
    // Named 'procedural-ab1-portico' so glbLoader.ts seamlessly swaps in ab1-flagship.glb!
    const model = new THREE.Group();
    model.name = 'procedural-ab1-portico';
    model.position.set(portOriginX, 0, portOriginZ);
    model.rotation.y = frontAz;
    model.userData.buildingId = ab1.id;
    model.userData.anchor = { x: portOriginX, y: 0, z: portOriginZ, rotY: frontAz };
    const frontZ = centreD * 0.5;
    const W = centreW * 2.8;

    // ---------- Centre white volume.
    model.add(box(centreW, H, centreD, MAT.white, 0, H / 2, 0));
    // Tall WHITE side-bay columns flanking the centre (R02/R03).
    for (const side of [-1, 1]) {
      for (let i = 0; i < AB1.sideBayColumnsPerSide; i++) {
        const col = column(wingH * 0.98, 0.5, MAT.white);
        col.position.set(side * (centreW / 2 + 1.4 + i * 2.5), 0, frontZ + 0.6);
        model.add(col);
      }
    }
    // Ground floor: dark glazed recess behind the portico (R02).
    model.add(box(centreW * 0.94, 6.0, 0.5, MAT.glassDark, 0, 3.0, frontZ - 0.35));
    for (let i = 0; i < 7; i++) {
      model.add(box(0.28, 6.0, 0.2, MAT.wood,
        -centreW * 0.42 + (i * centreW * 0.84) / 6, 3.0, frontZ - 0.05));
    }
    // Floor 2: wide wood window + baluster balconies both sides (R02).
    const woodWin = new THREE.Mesh(
      new THREE.PlaneGeometry(centreW * 0.52, H * 0.17),
      new THREE.MeshStandardMaterial({ map: woodWindowTexture(), roughness: 0.5 }),
    );
    woodWin.position.set(0, H * 0.55, frontZ + 0.06);
    model.add(woodWin);
    model.add(box(centreW * 0.56, 0.3, 0.5, MAT.white, 0, H * 0.55 - H * 0.095, frontZ + 0.15));
    for (const side of [-1, 1]) {
      const bal = balustrade(centreW * 0.3);
      bal.position.set(side * centreW * 0.36, H * 0.46, frontZ + 0.9);
      model.add(bal);
      model.add(box(centreW * 0.32, 0.3, 1.6, MAT.white, side * centreW * 0.36, H * 0.455, frontZ + 0.55));
      const balTop = balustrade(centreW * 0.3);
      balTop.position.set(side * centreW * 0.36, H * 0.72, frontZ + 0.9);
      model.add(balTop);
    }
    // Floor 3: square-pane glazing grid with brown openings (R02).
    const glazing = new THREE.Mesh(
      new THREE.PlaneGeometry(centreW * 0.82, H * 0.24),
      new THREE.MeshStandardMaterial({
        map: glazingTexture(), roughness: 0.22, metalness: 0.3,
      }),
    );
    glazing.position.set(0, H * 0.845, frontZ + 0.06);
    model.add(glazing);
    // White pilasters framing the glazing.
    for (const side of [-1, 1]) {
      model.add(box(0.9, H * 0.3, 0.7, MAT.white, side * centreW * 0.45, H * 0.845, frontZ + 0.2));
    }
    // Deep white eave fascia under the roof.
    model.add(box(centreW + 2.6, 0.7, centreD + 2.6, MAT.white, 0, H + 0.35, 0));

    // ---------- Red-orange tiled hip roof + white gable + 7 finials.
    const roofH = H * 0.32;
    const mainRoof = hipRoof(centreW + 2.2, centreD + 2.2, roofH);
    mainRoof.position.set(0, H + 0.7 + roofH / 2, 0);
    model.add(mainRoof);
    // White triangular centre gable on the front slope (R02/R03).
    const gableShape = new THREE.Shape();
    const gw = centreW * 0.2;
    gableShape.moveTo(-gw, 0);
    gableShape.lineTo(gw, 0);
    gableShape.lineTo(0, roofH * 0.56);
    gableShape.closePath();
    const gable = new THREE.Mesh(
      new THREE.ExtrudeGeometry(gableShape, { depth: 0.9, bevelEnabled: false }),
      MAT.white,
    );
    gable.position.set(0, H + 0.72, frontZ - 3.6);
    gable.castShadow = true;
    model.add(gable);
    const gableTrim = box(gw * 2 + 0.9, 0.35, 1.1, MAT.white, 0, H + 0.78, frontZ - 3.2);
    model.add(gableTrim);
    // 7 dark bronze finials along the ridge.
    for (let i = 0; i < AB1.ridgeFinials; i++) {
      const fx = (i / (AB1.ridgeFinials - 1) - 0.5) * centreW * 0.86;
      const ridgeY = H + 0.7 + roofH - Math.abs(i / (AB1.ridgeFinials - 1) - 0.5) * roofH * 0.52;
      model.add(finial(fx, ridgeY - 0.25, 0, 1.05));
    }

    // ---------- Portico: deep fascia + lettering, dark beams, dark columns.
    const fasciaY = 7.0;
    const porticoZ = frontZ + 4.4;
    model.add(box(centreW * 1.18, 1.7, 9.2, MAT.white, 0, fasciaY, porticoZ));
    const lettering = letteringPlane(centreW * 1.05);
    lettering.position.set(0, fasciaY, porticoZ + 4.66);
    model.add(lettering);
    // Dark beamed underside.
    model.add(box(centreW * 1.1, 0.35, 8.6, MAT.beamDark, 0, fasciaY - 1.0, porticoZ));
    for (let i = 0; i < 11; i++) {
      model.add(box(0.42, 0.55, 8.4, MAT.beamDark,
        -centreW * 0.5 + (i * centreW) / 10, fasciaY - 1.35, porticoZ));
    }
    // Dark columns grouped left and right; centre stays open (R02).
    for (const side of [-1, 1]) {
      for (let i = 0; i < AB1.porticoColumnsPerSide; i++) {
        const x = side * centreW * (0.34 + i * 0.085);
        model.add(cyl(0.46, 0.52, fasciaY - 1.6, MAT.darkColumn, x, (fasciaY - 1.6) / 2, porticoZ + 3.6, 16));
        model.add(cyl(0.46, 0.52, fasciaY - 1.6, MAT.darkColumn, x, (fasciaY - 1.6) / 2, porticoZ - 3.4, 16));
      }
    }
    // Entrance steps.
    for (let i = 0; i < 3; i++) {
      model.add(box(centreW * 0.62 - i * 1.4, 0.3, 1.15, MAT.stone,
        0, 0.15 + i * 0.28, porticoZ + 5.6 - i * 0.9));
    }
    // Thin flagpole in front of the centre (R02), rising past floor 2.
    const poleH = H * 0.78;
    model.add(cyl(0.045, 0.07, poleH, new THREE.MeshStandardMaterial({ color: '#9aa0a4', metalness: 0.7, roughness: 0.4 }),
      centreW * 0.06, poleH / 2 + 5.2, frontZ + 1.6, 8));
    const flag = box(1.5, 0.95, 0.04,
      new THREE.MeshStandardMaterial({ color: '#f3e9d2', roughness: 0.9, side: THREE.DoubleSide }),
      centreW * 0.06 + 0.78, poleH + 4.55, frontZ + 1.6);
    model.add(flag);
    updaters.push((_dt, t) => {
      flag.rotation.y = Math.sin(t * 1.7) * 0.28;
      flag.scale.x = 1 - Math.abs(Math.sin(t * 2.3)) * 0.12;
    });

    hero.add(model);

    // ---------- Statue, curved planter, fountain (R02/R03).
    // Snap to exact real OSM node for Saraswati Statue when available!
    const roadDist = nearRoad?.dist ?? 70;
    const statueDist = THREE.MathUtils.clamp(roadDist * 0.55, frontZ + 16, frontZ + 34);
    const fx = realSaraswati ? realSaraswati.x : c.x + front.x * statueDist;
    const fz = realSaraswati ? realSaraswati.z : c.z + front.z * statueDist;
    statuePoint = { x: fx, z: fz };
    const court = new THREE.Group();
    court.position.set(fx, 0, fz);
    court.rotation.y = Math.atan2(front.x, front.z);
    // Curved white planter wall (arc facing the avenue) + soil + lawn disc.
    const planter = new THREE.Mesh(
      new THREE.CylinderGeometry(11.5, 11.9, 1.5, 40, 1, true, -Math.PI * 0.62, Math.PI * 1.24),
      new THREE.MeshStandardMaterial({ color: C.centreWhite, roughness: 0.85, side: THREE.DoubleSide }),
    );
    planter.position.y = 0.75;
    planter.rotation.y = Math.PI;
    planter.castShadow = true;
    planter.receiveShadow = true;
    court.add(planter);
    const soil = cyl(11.4, 11.4, 0.35, new THREE.MeshStandardMaterial({ color: '#4a3a28', roughness: 1 }), 0, 1.35, 0, 36);
    court.add(soil);
    const lawn = cyl(11.2, 11.2, 0.18, new THREE.MeshStandardMaterial({ color: '#5d9450', roughness: 1 }), 0, 1.55, 0, 36);
    court.add(lawn);
    // Fountain basin ring around the statue base.
    const basin = cyl(5.4, 5.8, 0.8, MAT.stone, 0, 1.95, 0, 30);
    court.add(basin);
    const basinWater = cyl(4.9, 4.9, 0.22, MAT.water.clone(), 0, 2.32, 0, 30);
    court.add(basinWater);
    const statueGroup = statue();
    statueGroup.position.y = 2.35;
    statueGroup.scale.setScalar(1.3);
    court.add(statueGroup);
    // Row of small spiky plants along the planter front (R02).
    const spiky = new THREE.InstancedMesh(
      new THREE.ConeGeometry(0.55, 1.15, 7),
      new THREE.MeshStandardMaterial({ color: '#7fae4a', roughness: 1, flatShading: true }),
      17,
    );
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    for (let i = 0; i < 17; i++) {
      const a = Math.PI * (0.18 + (i / 16) * 0.64); // front arc
      e.set(Math.cos(a) * 0.18, 0, Math.sin(a) * 0.18);
      q.setFromEuler(e);
      m4.compose(
        new THREE.Vector3(Math.sin(a) * 12.6, 0.55, Math.cos(a) * 12.6),
        q, new THREE.Vector3(1, 1, 1),
      );
      spiky.setMatrixAt(i, m4);
    }
    spiky.castShadow = true;
    court.add(spiky);
    // Clipped hedges flanking the court.
    for (const side of [-1, 1]) {
      const hedge = hedgeRun(17);
      hedge.position.set(side * 14.5, 0, 6);
      hedge.rotation.y = Math.PI / 2.4 * side;
      court.add(hedge);
    }
    // Fountain jets + ripples + splash.
    const JET_COUNT = 640;
    const jetPos = new Float32Array(JET_COUNT * 3);
    const jetSeed = new Float32Array(JET_COUNT * 2);
    for (let i = 0; i < JET_COUNT; i++) {
      jetSeed[i * 2] = (i % 10) / 10;
      jetSeed[i * 2 + 1] = (i * 0.618) % 1;
    }
    const jetGeo = new THREE.BufferGeometry();
    jetGeo.setAttribute('position', new THREE.BufferAttribute(jetPos, 3));
    const jets = new THREE.Points(jetGeo, new THREE.PointsMaterial({
      color: '#dff4ff', size: 0.3, transparent: true, opacity: 0.9, depthWrite: false,
    }));
    court.add(jets);
    const ripples: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.92, 1, 40),
        new THREE.MeshBasicMaterial({ color: '#eaf8ff', transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 2.46;
      court.add(ring);
      ripples.push(ring);
    }
    hero.add(court);
    updaters.push((_dt, t) => {
      for (let i = 0; i < JET_COUNT; i++) {
        const nozzle = jetSeed[i * 2] * Math.PI * 2;
        const phase = (jetSeed[i * 2 + 1] + t * 0.6) % 1;
        const r = 4.3 * (1 - phase) + 0.8;
        jetPos[i * 3] = Math.cos(nozzle) * r;
        jetPos[i * 3 + 1] = 2.45 + Math.sin(phase * Math.PI) * 3.1;
        jetPos[i * 3 + 2] = Math.sin(nozzle) * r;
      }
      jetGeo.attributes.position.needsUpdate = true;
      ripples.forEach((ring, i) => {
        const phase = (t * 0.45 + i / 3) % 1;
        const s = 1 + phase * 3.9;
        ring.scale.set(s, s, 1);
        (ring.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - phase);
      });
      const wm = basinWater.material as THREE.MeshStandardMaterial;
      wm.emissiveIntensity = 0.28 + Math.sin(t * 2.1) * 0.09;
    });

    // ---------- Nataraja in fountain/gardens in front of AB II (R08).
    // Strictly checks polygon clearance so it never intersects AB II's wings.
    const ab2 = data.buildings.find((b) =>
      /academic block (2|ii)\b|\bab ?2\b/i.test(b.name ?? ''));
    const realNataraja = data.places.find((p) => /nataraj/i.test(p.name));
    const nat = nataraja();
    if (realNataraja) {
      // Exact verified OpenStreetMap node location (node/5155700011)
      nat.position.set(realNataraja.x, 0, realNataraja.z);
      nat.rotation.y = Math.PI * 0.15;
      const basin = cyl(7.2, 7.8, 0.72, MAT.stone, realNataraja.x, 0.36, realNataraja.z, 36);
      const basinWaterDisc = cyl(6.6, 6.6, 0.16, MAT.water, realNataraja.x, 0.78, realNataraja.z, 36);
      hero.add(basin, basinWaterDisc);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const hedge = hedgeRun(5.2);
        hedge.position.set(
          realNataraja.x + Math.cos(a) * 10.2, 0, realNataraja.z + Math.sin(a) * 10.2);
        hedge.rotation.y = -a + Math.PI / 2;
        hero.add(hedge);
      }
    } else if (ab2) {
      const bc = ab2.centroid;
      const near = nearestRoadPoint(bc, data.roads, true);
      let dir = { x: front.x, z: front.z };
      if (near) {
        const dx = near.point.x - bc.x;
        const dz = near.point.z - bc.z;
        const len = Math.hypot(dx, dz) || 1;
        dir = { x: dx / len, z: dz / len };
      }
      // Step outward from AB 2 along the road-facing vector until strictly clear of ALL buildings
      let placed = { x: bc.x + dir.x * 24, z: bc.z + dir.z * 24 };
      for (let step = 18; step <= 130; step += 6) {
        const cand = { x: bc.x + dir.x * step, z: bc.z + dir.z * step };
        const blocked = data.buildings.some((bb) =>
          cand.x > bb.bbox.minX - 11 && cand.x < bb.bbox.maxX + 11 &&
          cand.z > bb.bbox.minZ - 11 && cand.z < bb.bbox.maxZ + 11 &&
          pointInPolygon(cand, bb.polygon));
        if (!blocked) { placed = cand; break; }
      }
      nat.position.set(placed.x, 0, placed.z);
      nat.rotation.y = Math.atan2(dir.x, dir.z);
      const basin = cyl(8.2, 8.8, 0.78, MAT.stone, placed.x, 0.39, placed.z, 36);
      const basinWaterDisc = cyl(7.6, 7.6, 0.16, MAT.water, placed.x, 0.86, placed.z, 36);
      hero.add(basin, basinWaterDisc);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const hedge = hedgeRun(6.2);
        hedge.position.set(
          placed.x + Math.cos(a) * 11.4, 0, placed.z + Math.sin(a) * 11.4);
        hedge.rotation.y = -a + Math.PI / 2;
        hero.add(hedge);
      }
    } else {
      nat.position.set(
        c.x + axis.x * (W / 2 + 22) + front.x * (frontZ + 10),
        0,
        c.z + axis.z * (W / 2 + 22) + front.z * (frontZ + 10),
      );
      nat.rotation.y = Math.atan2(front.x, front.z);
    }
    hero.add(nat);

    // ---------- Royal-palm avenue + hedges along nearest main road (R04).
    const mainRoads = data.roads.filter((r) => r.drivable && r.width >= 6);
    let avenueRoad = mainRoads[0];
    let avenueDist = Infinity;
    for (const r of mainRoads) {
      for (const p of r.points) {
        const d = Math.hypot(p.x - c.x, p.z - c.z);
        if (d < avenueDist) { avenueDist = d; avenueRoad = r; }
      }
    }
    const palmSpots: PalmSpot[] = [];
    const hedgeBodyMats: THREE.Matrix4[] = [];
    const hedgeTopMats: THREE.Matrix4[] = [];
    const hm = new THREE.Matrix4();
    const hq = new THREE.Quaternion();
    const he = new THREE.Euler();
    let bestAvenue: { x: number; z: number } | null = null;
    if (avenueRoad) {
      let carry = 0;
      let stepIndex = 0;
      for (let i = 0; i < avenueRoad.points.length - 1; i++) {
        const a = avenueRoad.points[i];
        const b = avenueRoad.points[i + 1];
        const len = Math.hypot(b.x - a.x, b.z - a.z);
        if (!len) continue;
        const ux = (b.x - a.x) / len;
        const uz = (b.z - a.z) / len;
        for (let d = carry; d < len; d += 13) {
          stepIndex++;
          const px = a.x + ux * d;
          const pz = a.z + uz * d;
          if (Math.hypot(px - c.x, pz - c.z) > 460) continue;
          for (const s of [-1, 1]) {
            const ox = px + -uz * s * (avenueRoad.width / 2 + 4.6);
            const oz = pz + ux * s * (avenueRoad.width / 2 + 4.6);
            if (data.buildings.some((bb) =>
              ox > bb.bbox.minX - 2 && ox < bb.bbox.maxX + 2 &&
              oz > bb.bbox.minZ - 2 && oz < bb.bbox.maxZ + 2 &&
              pointInPolygon({ x: ox, z: oz }, bb.polygon))) continue;
            palmSpots.push({
              x: ox, z: oz,
              h: 11 + ((stepIndex * 7 + (s > 0 ? 3 : 0)) % 5) * 0.9,
              rot: (stepIndex * 1.31 + s) % Math.PI,
            });
            const hx = px + -uz * s * (avenueRoad.width / 2 + 3.2);
            const hz = pz + ux * s * (avenueRoad.width / 2 + 3.2);
            he.set(0, Math.atan2(ux, uz) + Math.PI / 2, 0);
            hq.setFromEuler(he);
            hm.compose(new THREE.Vector3(hx, 0.48, hz), hq, new THREE.Vector3(10.5, 0.95, 1.15));
            hedgeBodyMats.push(hm.clone());
            hm.compose(new THREE.Vector3(hx, 1.05, hz), hq, new THREE.Vector3(10.5, 0.28, 1.0));
            hedgeTopMats.push(hm.clone());
          }
          if (!bestAvenue || Math.hypot(px - c.x, pz - c.z) > Math.hypot(bestAvenue.x - c.x, bestAvenue.z - c.z)) {
            if (Math.hypot(px - c.x, pz - c.z) < 300) bestAvenue = { x: px, z: pz };
          }
        }
        carry = (carry + len) % 13;
      }
    }
    if (hedgeBodyMats.length) {
      const unitBox = new THREE.BoxGeometry(1, 1, 1);
      const hb = new THREE.InstancedMesh(unitBox, MAT.hedge, hedgeBodyMats.length);
      hedgeBodyMats.forEach((mm, idx) => hb.setMatrixAt(idx, mm));
      hb.castShadow = true; hb.receiveShadow = true;
      const ht = new THREE.InstancedMesh(unitBox, MAT.hedgeTop, hedgeTopMats.length);
      hedgeTopMats.forEach((mm, idx) => ht.setMatrixAt(idx, mm));
      hero.add(hb, ht);
    }
    hero.add(royalPalms(palmSpots));
    avenuePoint = bestAvenue ?? { x: fx + front.x * 90, z: fz + front.z * 90 };

    // Remove duplicate `const frontAz` declaration below (already computed above)
    bookmarks.push(
      {
        id: 'ab1-front', label: 'AB1 Front (R02)',
        target: { x: c.x, z: c.z }, azimuth: frontAz, polar: 1.22,
        radius: Math.max(96, W * 1.55),
        caption:
          'AB I front: true 25-vertex multi-wing footprint, AMRITA VISHWA VIDYAPEETHAM fascia, ' +
          'dark grouped columns, Saraswati statue on lotus fountain.',
        photo: 'reference/R02_AB1_front.jpg',
      },
      {
        id: 'ab1-oblique', label: 'AB1 Oblique (R03)',
        target: { x: c.x, z: c.z }, azimuth: frontAz + 0.72, polar: 0.96,
        radius: Math.max(135, W * 2.0),
        caption:
          'AB I oblique: 6-wing diagonal footprint, terracotta eaves, solar panels, ' +
          'fountain court and palm avenue.',
        photo: 'reference/R03_AB1_oblique.jpg',
      },
      {
        id: 'palm-avenue', label: 'Palm Avenue (R04)',
        target: { x: fx, z: fz }, azimuth: frontAz, polar: 1.32,
        radius: 120,
        caption:
          'Palm avenue: royal palms, clipped hedges, subtle arrival plaza leading to AB I.',
        photo: 'reference/R04_palm_avenue.jpg',
      },
    );
  }

  // ---------- Conceptual welcome pavilion (fictional, not security layout).
  const centreRoad = nearestRoadPoint({ x: 0, z: 0 }, data.roads, true);
  if (centreRoad) {
    let placed: { x: number; z: number } | null = null;
    for (const off of [20, -20, 30, -30, 42, -42]) {
      const x = centreRoad.point.x + off;
      const z = centreRoad.point.z + off * 0.4;
      const inside = data.buildings.some((b) =>
        x > b.bbox.minX - 7 && x < b.bbox.maxX + 7 &&
        z > b.bbox.minZ - 7 && z < b.bbox.maxZ + 7 &&
        pointInPolygon({ x, z }, b.polygon));
      if (!inside) { placed = { x, z }; break; }
    }
    if (placed) {
      const pavilion = new THREE.Group();
      pavilion.position.set(placed.x, 0, placed.z);
      pavilion.add(box(16, 0.5, 12, MAT.stone, 0, 0.25, 0));
      for (const [x, z] of [[-7, -5], [7, -5], [-7, 5], [7, 5], [-7, 0], [7, 0]] as const) {
        const col = column(5.2, 0.34, MAT.white);
        col.position.set(x, 0.5, z);
        pavilion.add(col);
      }
      pavilion.add(box(17.5, 0.5, 13.5, MAT.white, 0, 5.9, 0));
      const roof = hipRoof(18, 14, 4.2);
      roof.position.y = 8.25;
      pavilion.add(roof);
      pavilion.add(finial(0, 10.35, 0));
      const sign = textPlane('WELCOME', 10);
      sign.position.set(0, 4.5, 6.05);
      pavilion.add(sign);
      const label = labelSprite('Welcome pavilion — concept demo', 30);
      label.position.y = 13;
      pavilion.add(label);
      pavilion.add(royalPalms([
        { x: -11, z: 5, h: 10.5, rot: 0.4 },
        { x: 11, z: 5, h: 11.5, rot: 1.9 },
      ]));
      hero.add(pavilion);
    }
  }

  // ---------- Animated passenger train on the REAL south OSM railway (optional layer)
  //            + generic crossing barrier demonstration at real OSM crossing (42.9, 512.3).
  {
    const trainRoot = new THREE.Group();
    const procTrain = new THREE.Group();
    const locoMat = new THREE.MeshStandardMaterial({ color: '#1f539e', roughness: 0.42, metalness: 0.35 });
    const coachMat = new THREE.MeshStandardMaterial({ color: '#8f242e', roughness: 0.5, metalness: 0.2 });
    const loco = new THREE.Group();
    loco.add(box(15, 3.4, 3.1, locoMat, 0, 2.5, 0));
    loco.add(box(15.2, 0.5, 3.3, MAT.white, 0, 4.45, 0));
    loco.add(box(15.2, 0.8, 3.3,
      new THREE.MeshStandardMaterial({ color: '#f2b705', roughness: 0.55 }), 0, 1.15, 0));
    procTrain.add(loco);
    for (let i = 0; i < 4; i++) {
      const coach = new THREE.Group();
      coach.add(box(14, 3.1, 3.0, coachMat, 0, 2.35, 0));
      coach.add(box(14.2, 0.45, 3.2, MAT.stone, 0, 4.1, 0));
      coach.add(box(13.6, 0.88, 3.06, MAT.glassDark, 0, 3.0, 0));
      coach.position.x = -16.5 - i * 15.5;
      procTrain.add(coach);
    }
    trainRoot.add(procTrain);
    railway.add(trainRoot);

    // Dynamically load original articulated passenger-train.glb (zero duplicate geometry!)
    void import('three/examples/jsm/loaders/GLTFLoader.js').then(({ GLTFLoader }) => {
      const loader = new GLTFLoader();
      loader.loadAsync('models/railway/passenger-train.glb').then((gltf) => {
        gltf.scene.traverse((child) => {
          const m = child as THREE.Mesh;
          if (m.isMesh) {
            m.castShadow = true;
            m.receiveShadow = true;
          }
        });
        procTrain.visible = false;
        trainRoot.add(gltf.scene);
      }).catch(() => { /* keep procedural fallback train visible */ });
    }).catch(() => { /* offline fallback */ });

    // ---------- Curated public welcome plaza beside main-entrance.glb (66.5, 491.5)
    //            (photo-inspired decorative exterior — zero security/biometric systems).
    {
      const plaza = new THREE.Group();
      plaza.position.set(66.5, 0, 491.5);
      plaza.rotation.y = -0.35;
      const paverMat = new THREE.MeshStandardMaterial({ color: '#b5aea0', roughness: 0.92 });
      const apron = new THREE.Mesh(new THREE.BoxGeometry(28, 0.14, 16), paverMat);
      apron.position.set(0, 0.07, 1.0);
      apron.receiveShadow = true;
      plaza.add(apron);
      // Low decorative hedge planters flanking welcome signage wing walls
      const hedgeMat = new THREE.MeshStandardMaterial({ color: '#2f5d32', roughness: 0.95 });
      const flowerMat = new THREE.MeshStandardMaterial({ color: '#c44d34', roughness: 0.9 });
      for (const side of [-1, 1]) {
        const bed = box(4.8, 0.52, 1.35, hedgeMat, side * 9.8, 0.34, 3.6);
        bed.receiveShadow = true;
        plaza.add(bed);
        for (let fi = -1; fi <= 1; fi++) {
          const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.28, 7, 5), flowerMat);
          bloom.position.set(side * 9.8 + fi * 1.4, 0.68, 3.6);
          plaza.add(bloom);
        }
      }
      // Subtle public university welcome monument board beside approach road
      const signCanvas = document.createElement('canvas');
      signCanvas.width = 512; signCanvas.height = 128;
      const sg = signCanvas.getContext('2d')!;
      sg.fillStyle = '#3b2419';
      sg.fillRect(0, 0, 512, 128);
      sg.strokeStyle = '#d4af37';
      sg.lineWidth = 6;
      sg.strokeRect(8, 8, 496, 112);
      sg.fillStyle = '#f8e6a8';
      sg.font = 'bold 46px system-ui, sans-serif';
      sg.textAlign = 'center';
      sg.textBaseline = 'middle';
      sg.fillText('AMRITA', 256, 52);
      sg.font = '600 22px system-ui, sans-serif';
      sg.fillStyle = '#f0e6d2';
      sg.fillText('VISHWA VIDYAPEETHAM', 256, 92);
      const signTex = new THREE.CanvasTexture(signCanvas);
      signTex.colorSpace = THREE.SRGBColorSpace;
      const signBoard = new THREE.Mesh(
        new THREE.PlaneGeometry(5.8, 1.45),
        new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.6 }),
      );
      signBoard.position.set(-9.8, 1.25, 2.55);
      plaza.add(signBoard);
      const signBack = signBoard.clone();
      signBack.rotation.y = Math.PI;
      signBack.position.set(9.8, 1.25, 2.55);
      plaza.add(signBack);
      hero.add(plaza);
      // Add curated royal entrance palms framing the welcome pavilion
      hero.add(royalPalms([
        { x: 52.0, z: 486.0, h: 11.2, rot: 0.4 },
        { x: 54.5, z: 481.5, h: 10.6, rot: 1.5 },
        { x: 81.0, z: 488.5, h: 11.0, rot: 2.3 },
        { x: 83.5, z: 494.0, h: 10.2, rot: 0.9 },
      ]));
    }

    // Add real-world arrival tour bookmarks (public entrance & crossing demo)
    bookmarks.push(
      {
        id: 'rail-crossing',
        label: 'Crossing (Demo)',
        photo: 'photos/r04-avenue.jpg',
        caption: 'Generic railway crossing & animated passenger train demonstration on real OSM double track (illustrative timing).',
        target: { x: 42.9, z: 512.3 },
        radius: 68,
        polar: 1.06,
        azimuth: -0.45,
      },
      {
        id: 'main-entrance',
        label: 'Welcome Pavilion',
        photo: 'photos/r04-avenue.jpg',
        caption: 'Photo-inspired public campus welcome pavilion exterior (approximate GLB model, terracotta tiled roof, non-security exterior).',
        target: { x: 64.0, z: 493.0 },
        radius: 44,
        polar: 1.15,
        azimuth: -0.35,
      },
    );

    const realRail = data.railways?.[0];
    if (realRail && realRail.points.length >= 2) {
      // Clip the real OSM north railway polyline near campus bounds so the train runs cleanly
      const clipped = realRail.points.filter(
        (p) => p.x >= data.bounds.minX - 450 && p.x <= data.bounds.maxX + 450 &&
               p.z >= data.bounds.minZ - 200 && p.z <= data.bounds.maxZ + 600,
      );
      if (clipped.length >= 2) {
        const curve = new THREE.CatmullRomCurve3(
          clipped.map((p) => new THREE.Vector3(p.x, 0.34, p.z)),
        );
        const totalLen = Math.max(200, curve.getLength());
        // Find exact parameter `crossU` along track closest to real OSM level crossing (42.9, 512.3)
        let crossU = 0.5;
        let bestDist = Infinity;
        for (let si = 0; si <= 240; si++) {
          const su = si / 240;
          const sp = curve.getPointAt(su);
          const dd = Math.hypot(sp.x - 42.9, sp.z - 507.9);
          if (dd < bestDist) { bestDist = dd; crossU = su; }
        }
        const label = labelSprite('Passenger train — demo simulation', 36);
        label.position.set(42.9, 14, 507.9);
        railway.add(label);

        // Generic animated crossing boom barriers at ACTUAL OSM level crossing (42.9, 512.3)
        const crossing = new THREE.Group();
        crossing.position.set(42.9, 0, 512.3);
        const barrierArms: THREE.Group[] = [];
        const lampMats: THREE.MeshStandardMaterial[] = [];
        const whiteMat = new THREE.MeshStandardMaterial({ color: '#f7f5ee', roughness: 0.55 });
        const redMat = new THREE.MeshStandardMaterial({ color: '#c4322e', roughness: 0.5 });
        const yellowMat = new THREE.MeshStandardMaterial({ color: '#e6b800', roughness: 0.55 });
        const postMat = new THREE.MeshStandardMaterial({ color: '#2e343a', roughness: 0.65 });
        for (const side of [-1, 1]) {
          // Road sits along Z across the east-west double track; mount barrier posts on ±X road shoulders
          const postX = -side * 5.2;
          const postZ = side * 9.8;
          const base = box(0.75, 0.35, 0.75, postMat, postX, 0.18, postZ);
          crossing.add(base);
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.9, 8), yellowMat);
          post.position.set(postX, 1.15, postZ);
          crossing.add(post);
          // Flashing crossing warning lamp mast (generic prop)
          const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.3, 8), postMat);
          mast.position.set(postX, 1.65, postZ + side * 0.55);
          crossing.add(mast);
          const lampMat = new THREE.MeshStandardMaterial({
            color: '#ef4444', emissive: '#ef4444', emissiveIntensity: 0.1, roughness: 0.25,
          });
          lampMats.push(lampMat);
          const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), lampMat);
          lamp.position.set(postX, 3.38, postZ + side * 0.55);
          crossing.add(lamp);
          // Red & white striped boom arm spanning across the approach road
          const armPivot = new THREE.Group();
          armPivot.position.set(postX, 1.48, postZ);
          for (let seg = 0; seg < 8; seg++) {
            const stripe = new THREE.Mesh(
              new THREE.BoxGeometry(1.18, 0.15, 0.12),
              seg % 2 === 0 ? redMat : whiteMat,
            );
            stripe.position.set(side * (0.68 + seg * 1.18), 0, 0);
            armPivot.add(stripe);
          }
          crossing.add(armPivot);
          barrierArms.push(armPivot);
        }
        // Subtle painted road stop lines before crossing
        const stopMat = new THREE.MeshBasicMaterial({ color: '#e5e7eb' });
        for (const side of [-1, 1]) {
          const stop = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 0.42), stopMat);
          stop.rotation.x = -Math.PI / 2;
          stop.position.set(0, 0.18, side * 12.2);
          crossing.add(stop);
        }
        railway.add(crossing);

        // Fictional crossing demonstration state machine (independent of real operations!)
        updaters.push((_dt, t) => {
          const u = ((t * 20) / totalLen) % 1;
          const pos = curve.getPointAt(u);
          const tan = curve.getTangentAt(u);
          trainRoot.position.copy(pos);
          trainRoot.rotation.y = Math.atan2(-tan.z, tan.x);
          // Distance along spline to crossing (wrap-aware)
          let du = Math.abs(u - crossU);
          if (du > 0.5) du = 1 - du;
          const metersToCross = du * totalLen;
          // Warning (<180 m), Closed (<115 m), Smoothly opening (115..180 m)
          const closed = THREE.MathUtils.clamp(1 - (metersToCross - 95) / 85, 0, 1);
          const liftAngle = (1 - closed) * 1.24;
          barrierArms[0].rotation.z = liftAngle;
          barrierArms[1].rotation.z = -liftAngle;
          const flash = closed > 0.08 && Math.floor(t * 3.5) % 2 === 0;
          const em = flash ? 2.4 : closed > 0.08 ? 0.35 : 0.08;
          lampMats[0].emissiveIntensity = em;
          lampMats[1].emissiveIntensity = em;
          // Keep label unobtrusive when train is close/far
          label.position.set(pos.x, 12.5, pos.z);
        });
      }
    } else {
      const z = data.bounds.maxZ - 36;
      const x0 = data.bounds.minX + 60;
      const x1 = data.bounds.maxX - 60;
      const length = Math.max(300, x1 - x0);
      const cx = (x0 + x1) / 2;
      railway.add(box(length, 0.5, 7,
        new THREE.MeshStandardMaterial({ color: '#8d8578', roughness: 1 }), cx, 0.25, z));
      const railMat = new THREE.MeshStandardMaterial({ color: '#b9c0c6', roughness: 0.3, metalness: 0.85 });
      for (const dz of [-1.45, 1.45]) railway.add(box(length, 0.22, 0.18, railMat, cx, 0.78, z + dz));
      const label = labelSprite('Railway vignette — conceptual, not to scale', 40);
      label.position.set(cx, 16, z);
      railway.add(label);
      trainRoot.position.set(x0, 0.85, z);
      updaters.push((_dt, t) => {
        const span = length + 160;
        trainRoot.position.x = x0 - 80 + ((t * 17) % span);
      });
    }
  }

  // ---------- Soaring ambient campus birds (1 InstancedMesh draw call, circling foothills)
  {
    const birdCount = 16;
    const wingGeo = new THREE.ConeGeometry(0.9, 2.2, 3);
    wingGeo.rotateX(Math.PI / 2);
    wingGeo.scale(2.8, 0.14, 0.7);
    const birdMesh = new THREE.InstancedMesh(
      wingGeo,
      new THREE.MeshBasicMaterial({ color: '#1f2937', side: THREE.DoubleSide }),
      birdCount,
    );
    const bm = new THREE.Matrix4();
    const bq = new THREE.Quaternion();
    const be = new THREE.Euler();
    const bs = new THREE.Vector3();
    const bp = new THREE.Vector3();
    life.add(birdMesh);
    updaters.push((_dt, t) => {
      for (let i = 0; i < birdCount; i++) {
        const flock = i < 9 ? 0 : 1;
        const ang = t * (0.14 + (i % 5) * 0.015) + i * 0.68;
        const rad = (flock === 0 ? 140 : 210) + (i % 4) * 28;
        const cx = flock === 0 ? -40 : 220;
        const cz = flock === 0 ? -90 : 240;
        const x = cx + Math.cos(ang) * rad;
        const z = cz + Math.sin(ang) * rad;
        const y = (flock === 0 ? 64 : 78) + Math.sin(t * 0.7 + i) * 5.5;
        bp.set(x, y, z);
        be.set(Math.sin(t * 5.2 + i * 1.4) * 0.22, -ang, Math.cos(t * 5.2 + i * 1.4) * 0.18);
        bq.setFromEuler(be);
        bs.set(1, 0.65 + Math.abs(Math.sin(t * 4.5 + i)) * 0.7, 1);
        bm.compose(bp, bq, bs);
        birdMesh.setMatrixAt(i, bm);
      }
      birdMesh.instanceMatrix.needsUpdate = true;
    });
  }

  return {
    group,
    ab1,
    bookmarks,
    statuePoint,
    avenuePoint,
    layers: { life, railway, hero },
    update: (dt, t) => {
      for (const u of updaters) u(dt, t);
    },
  };
}
