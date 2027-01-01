import * as THREE from 'three';
import type { OsmData } from '../gis/osm';

export type ImmersiveMode = 'immersive-ar' | 'immersive-vr';
export async function supportsImmersive(mode: ImmersiveMode): Promise<boolean> {
  try { return !!(globalThis.isSecureContext && navigator.xr && await navigator.xr.isSessionSupported(mode)); }
  catch { return false; }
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
