import * as THREE from 'three';

export const TRAIN_SPACING_M = 21;
// Distance-based playback on the mapped track; the consist exits before restarting.
export function advanceTrain(distance: number, dt: number, trackLength: number, cars = 5) {
  const cycle = trackLength + (cars - 1) * TRAIN_SPACING_M + 20;
  return cycle > 0 ? (distance + Math.max(0, Math.min(dt, .1)) * 19) % cycle : 0;
}
export function trainCarDistance(head: number, index: number, length: number): number | null {
  const d = head - index * TRAIN_SPACING_M;
  return d >= 0 && d <= length ? d : null;
}
export function longestRailPath(paths: { points: { x: number; z: number }[] }[]) {
  let best: { x: number; z: number }[] = [], max = 0;
  for (const { points } of paths) {
    let length = 0;
    for (let i = 1; i < points.length; i++) length += Math.hypot(points[i].x - points[i-1].x, points[i].z - points[i-1].z);
    if (length > max) { best = points; max = length; }
  }
  return best;
}
/** Original simplified passenger stock; poses are updated independently on the curve. */
export function buildPassengerTrain() {
  const group = new THREE.Group();
  group.name = 'simulated-passenger-train';
  const body = new THREE.MeshStandardMaterial({color:0xe8e7dd, roughness:.55, metalness:.25});
  const engine = new THREE.MeshStandardMaterial({color:0x214c91, roughness:.5, metalness:.25});
  const trim = new THREE.MeshStandardMaterial({color:0x376b9c, roughness:.6});
  const glass = new THREE.MeshStandardMaterial({color:0x203b48, roughness:.25, metalness:.2});
  const frame = new THREE.MeshStandardMaterial({color:0x262c32, roughness:.8});
  const lamp = new THREE.MeshBasicMaterial({color:0xffedbd});
  const box = new THREE.BoxGeometry(1,1,1);
  const wheelGeo = new THREE.CylinderGeometry(.48,.48,.24,12); wheelGeo.rotateX(Math.PI/2);
  const cars: THREE.Group[] = [], wheels: THREE.Mesh[] = [];
  let headlight: THREE.Mesh | undefined;
  const add = (car: THREE.Group, mat: THREE.Material, x:number,y:number,z:number,sx:number,sy:number,sz:number) => {
    const m = new THREE.Mesh(box,mat); m.position.set(x,y,z); m.scale.set(sx,sy,sz); car.add(m); return m;
  };
  for (let i=0;i<5;i++) {
    const car = new THREE.Group(), length = i===0 ? 17 : 19.2;
    add(car,frame,0,.85,0,length,.35,2.55);
    add(car,i===0?engine:body,0,2.12,0,length,2.65,3.05);
    add(car,frame,0,3.56,0,length-.3,.24,2.94);
    add(car,trim,0,1.68,0,length,.32,3.08);
    // One shared instanced window mesh per vehicle keeps draw calls bounded.
    const n=i===0?2:9, windows=new THREE.InstancedMesh(box,glass,n*2);
    const dummy=new THREE.Object3D();
    for(let j=0;j<n;j++)for(let side=0;side<2;side++){
      dummy.position.set(i===0?4+j*2:-7.6+j*1.9,2.64,side===0?-1.535:1.535);
      dummy.scale.set(1.35,.78,.06);dummy.updateMatrix(); windows.setMatrixAt(j*2+side,dummy.matrix);
    }
    car.add(windows);
    for(const x of [-length*.34,length*.34])for(const z of [-1.03,1.03]){
      const w=new THREE.Mesh(wheelGeo,frame);w.position.set(x,.5,z);car.add(w);wheels.push(w);
    }
    if(i===0){
      add(car,glass,length*.5+.02,2.68,0,.06,.8,2.35);
      headlight=add(car,lamp,length*.5+.07,1.85,0,.1,.28,.45);
    }
    cars.push(car);group.add(car);
  }
  return {group,cars,wheels,headlight:headlight!};
}
