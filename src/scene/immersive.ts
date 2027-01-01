import * as THREE from 'three';
import type { OsmData } from '../gis/osm';

export interface VrLandmark {
  id: string;
  label: string;
  x: number;
  z: number;
}

/** Comfortable stationary ground-level viewpoints (approximate public zones; zero forced locomotion). */
export const VR_LANDMARKS: readonly VrLandmark[] = [
  { id: 'saraswati', label: 'Saraswati Plaza (AB-1)', x: 338, z: 382 },
  { id: 'library', label: 'Central Library Plaza', x: -64, z: -26 },
  { id: 'gargi', label: 'Gargi Courtyard Approach', x: -34, z: 120 },
  { id: 'playground', label: 'Main Playground Track', x: 165, z: -55 },
  { id: 'entrance', label: 'Main Entrance Approach', x: 66, z: 472 },
];

export function clampTabletopScale(scale: number): number {
  return Math.max(0.5, Math.min(2.0, Number.isFinite(scale) ? scale : 1));
}

export function wrapYawDeg(deg: number): number {
  const n = deg % 360;
  return n < 0 ? n + 360 : n;
}

export function stepLandmarkIndex(current: number, delta: number, count = VR_LANDMARKS.length): number {
  if (count <= 0) return 0;
  return (((current + delta) % count) + count) % count;
}

export function tabletopScale(bounds: OsmData['bounds']): number {
  return 0.85 / Math.max(1, bounds.maxX-bounds.minX, bounds.maxZ-bounds.minZ);
}

/** Lightweight metric model of the same map data; no camera imagery is recorded. */
export function createTabletop(data: OsmData): THREE.Group {
  const root = new THREE.Group(), map = new THREE.Group();
  const {minX,maxX,minZ,maxZ}=data.bounds;
  const cx=(minX+maxX)/2, cz=(minZ+maxZ)/2;
  const base = new THREE.Mesh(new THREE.BoxGeometry(maxX-minX, 8, maxZ-minZ),
    new THREE.MeshStandardMaterial({color:0x739354,roughness:1}));
  base.position.set(cx,-4,cz); map.add(base);
  const materials = new Map<string,THREE.MeshStandardMaterial>();
  for(const b of data.buildings) {
    if(b.polygon.length<3) continue;
    const shape = new THREE.Shape(b.polygon.map(p=>new THREE.Vector2(p.x,-p.z)));
    const geo = new THREE.ExtrudeGeometry(shape,{depth:b.height,bevelEnabled:false}); geo.rotateX(-Math.PI/2);
    const key=b.category;
    if(!materials.has(key)) materials.set(key,new THREE.MeshStandardMaterial({color:key==='hostel'?0xc37b55:0xe5d6bb,roughness:.85}));
    map.add(new THREE.Mesh(geo,materials.get(key)!));
  }
  const roadMat=new THREE.LineBasicMaterial({color:0x364a57});
  for(const r of data.roads) {
    map.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(r.points.map(p=>new THREE.Vector3(p.x,0.9,p.z))),roadMat));
  }
  if(data.campusBoundary) map.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(data.campusBoundary.polygon.map(p=>new THREE.Vector3(p.x,1.4,p.z))),new THREE.LineBasicMaterial({color:0xf6eddb})));
  map.position.set(-cx,0,-cz); root.add(map); root.scale.setScalar(tabletopScale(data.bounds)); root.visible=false;
  return root;
}
