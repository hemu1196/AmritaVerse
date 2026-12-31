/**
 * High-performance GPU-instanced render layer for the seeded NPC simulation
 * (src/simulation/agents.ts). Cuts ~280 per-agent child Mesh draw calls down
 * to ~10 InstancedMesh draw calls while preserving smooth walking bob, limb
 * swing, varied shirts/vehicles, and left-hand lane offsets.
 * Fictional movement only — no real people or real license plates.
 */
import * as THREE from 'three';
import { isPedestrian, type Agent, type Simulation } from '../simulation/agents';

const SKIN = ['#8d5a3b', '#a06a42', '#6f452a', '#b57e52'];
const SHIRTS = ['#2e6fb7', '#c94f4f', '#3d9970', '#e0a32e', '#7a5fa8', '#e8e4da', '#34495e'];
const PANTS = ['#2c3e50', '#4a4a4a', '#6b543a', '#274156'];
const VEHICLE_COLORS = ['#e8eef2', '#b91c1c', '#2456a6', '#3d9970', '#e0a32e', '#5d6d7e', '#f2f2f2'];

export class LifeLayer {
  readonly group = new THREE.Group();
  private peds: Agent[] = [];
  private vehs: Agent[] = [];
  private headings = new Map<number, number>();

  // Pedestrian instanced buckets (6 draw calls for ALL students & faculty!)
  private torsoMesh: THREE.InstancedMesh;
  private headMesh: THREE.InstancedMesh;
  private hairMesh: THREE.InstancedMesh;
  private packMesh: THREE.InstancedMesh;
  private legMesh: THREE.InstancedMesh;
  private benchMesh: THREE.InstancedMesh;

  // Vehicle instanced buckets (4 draw calls for ALL cars, SUVs, vans, buses, autos!)
  private vehBodyMesh: THREE.InstancedMesh;
  private vehCabinMesh: THREE.InstancedMesh;
  private vehWheelMesh: THREE.InstancedMesh;
  private vehPlateMesh: THREE.InstancedMesh;

  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private q2 = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();

  constructor(sim: Simulation) {
    this.peds = sim.agents.filter((a) => isPedestrian(a.kind) && a.kind !== 'bicycle');
    this.vehs = sim.agents.filter((a) => !isPedestrian(a.kind) || a.kind === 'bicycle');
    for (const a of sim.agents) this.headings.set(a.id, a.heading);

    const stdMat = (roughness = 0.85, metalness = 0) =>
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness, metalness });

    const pN = Math.max(1, this.peds.length);
    const sittingCount = this.peds.filter((a) => a.posture === 'sitting').length;
    const packCount = this.peds.filter((a) => a.kind === 'student').length;

    this.torsoMesh = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.24, 0.55, 3, 7), stdMat(0.85), pN);
    this.headMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.19, 8, 6), stdMat(0.8), pN);
    this.hairMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.55), new THREE.MeshStandardMaterial({ color: '#1c1713', roughness: 1 }), pN);
    this.packMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.54, 0.24), stdMat(0.85), Math.max(1, packCount));
    this.legMesh = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.1, 0.62, 2, 6), stdMat(0.9), pN * 2);
    this.benchMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1.7, 0.14, 0.5), new THREE.MeshStandardMaterial({ color: '#7a5a3a', roughness: 0.92 }), Math.max(1, sittingCount));

    this.torsoMesh.count = this.peds.length;
    this.headMesh.count = this.peds.length;
    this.hairMesh.count = this.peds.length;
    this.packMesh.count = packCount;
    this.legMesh.count = this.peds.length * 2;
    this.benchMesh.count = sittingCount;

    const c = new THREE.Color();
    let pi = 0;
    this.peds.forEach((a, i) => {
      const faculty = a.kind === 'faculty';
      this.torsoMesh.setColorAt(i, c.set(faculty ? ['#e8e4da', '#dfe7ee', '#f0e6d8'][a.id % 3] : SHIRTS[a.id % SHIRTS.length]));
      this.headMesh.setColorAt(i, c.set(SKIN[a.id % SKIN.length]));
      const pCol = c.set(PANTS[a.id % PANTS.length]);
      this.legMesh.setColorAt(i * 2, pCol);
      this.legMesh.setColorAt(i * 2 + 1, pCol);
      if (!faculty) {
        this.packMesh.setColorAt(pi++, c.set(SHIRTS[(a.id + 3) % SHIRTS.length]));
      }
    });

    const vN = Math.max(1, this.vehs.length);
    this.vehBodyMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), stdMat(0.38, 0.35), vN);
    this.vehCabinMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#243542', roughness: 0.16, metalness: 0.55 }), vN);
    this.vehWheelMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 10), new THREE.MeshStandardMaterial({ color: '#1c1c1e', roughness: 0.9 }), vN * 4);
    this.vehPlateMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.66, 0.18, 0.04), new THREE.MeshStandardMaterial({ color: '#f7f7f7', roughness: 0.6 }), vN);
    this.vehBodyMesh.count = this.vehs.length;
    this.vehCabinMesh.count = this.vehs.length;
    this.vehWheelMesh.count = this.vehs.length * 4;
    this.vehPlateMesh.count = this.vehs.length;

    this.vehs.forEach((a, i) => {
      const col = a.kind === 'auto' ? '#f2b705' : a.kind === 'bus' ? '#e8eef2' : VEHICLE_COLORS[a.id % VEHICLE_COLORS.length];
      this.vehBodyMesh.setColorAt(i, c.set(col));
    });

    this.torsoMesh.castShadow = true;
    this.vehBodyMesh.castShadow = true;

    this.group.add(
      this.torsoMesh, this.headMesh, this.hairMesh, this.packMesh, this.legMesh, this.benchMesh,
      this.vehBodyMesh, this.vehCabinMesh, this.vehWheelMesh, this.vehPlateMesh,
    );
    this.sync(sim, 0, 0);
  }

  private vehicleDims(kind: Agent['kind']) {
    switch (kind) {
      case 'bus': return { bw: 2.5, bh: 2.6, bd: 10.2, by: 1.8, cw: 2.54, ch: 0.85, cd: 9.8, cy: 2.45, cz: 0, wx: 1.12, wz: 3.5, wr: 0.5, ww: 0.28 };
      case 'van': return { bw: 2.05, bh: 1.9, bd: 5.4, by: 1.4, cw: 1.95, ch: 0.72, cd: 1.2, cy: 1.9, cz: -2.0, wx: 0.94, wz: 1.85, wr: 0.4, ww: 0.24 };
      case 'suv': return { bw: 1.95, bh: 0.85, bd: 4.6, by: 0.76, cw: 1.8, ch: 0.72, cd: 2.6, cy: 1.48, cz: 0.25, wx: 0.92, wz: 1.55, wr: 0.42, ww: 0.26 };
      case 'auto': return { bw: 1.42, bh: 1.1, bd: 2.65, by: 0.9, cw: 1.35, ch: 0.72, cd: 1.75, cy: 1.78, cz: 0.3, wx: 0.65, wz: 1.0, wr: 0.29, ww: 0.2 };
      case 'scooter': return { bw: 0.46, bh: 0.48, bd: 1.7, by: 0.55, cw: 0.44, ch: 0.65, cd: 0.14, cy: 0.92, cz: -0.68, wx: 0.0, wz: 0.72, wr: 0.26, ww: 0.14 };
      case 'bicycle': return { bw: 0.16, bh: 0.55, bd: 1.35, by: 0.58, cw: 0.28, ch: 0.14, cd: 0.28, cy: 0.92, cz: 0.05, wx: 0.0, wz: 0.55, wr: 0.32, ww: 0.08 };
      default: return { bw: 1.82, bh: 0.62, bd: 4.2, by: 0.62, cw: 1.62, ch: 0.56, cd: 2.05, cy: 1.16, cz: 0.15, wx: 0.84, wz: 1.4, wr: 0.35, ww: 0.24 };
    }
  }

  private smoothHeading(a: Agent, dt: number): number {
    const prev = this.headings.get(a.id) ?? a.heading;
    let diff = a.heading - prev;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const h = prev + diff * Math.min(1, dt * 4 + 0.04);
    this.headings.set(a.id, h);
    return h;
  }

  private placeLocal(ox: number, oz: number, heading: number, lx: number, ly: number, lz: number, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    const ch = Math.cos(heading), sh = Math.sin(heading);
    this.v.set(ox + lx * ch + lz * sh, ly, oz - lx * sh + lz * ch);
    this.e.set(rx, heading, rz, 'YXZ');
    this.q.setFromEuler(this.e);
    this.s.set(sx, sy, sz);
    this.m.compose(this.v, this.q, this.s);
  }

  sync(sim: Simulation, dt: number, t: number) {
    let pi = 0;
    let bi = 0;
    this.peds.forEach((a, i) => {
      const edge = sim.edges[a.edge];
      const h = this.smoothHeading(a, dt);
      const rightX = Math.cos(a.heading), rightZ = -Math.sin(a.heading);
      let off = edge.drivable
        ? -(edge.roadWidth / 2 + 1.7) * (a.id % 3 === 0 ? -1 : 1)
        : (a.id % 2 === 0 ? 0.55 : -0.55);
      if (a.groupId >= 0) off += ((a.id % 3) - 1) * 0.85;
      const ox = a.x + rightX * off;
      const oz = a.z + rightZ * off;
      const sitting = a.posture === 'sitting';
      const walking = a.idleFor <= 0 && !sitting;
      const bob = walking ? Math.abs(Math.sin(t * 7 + a.seedPhase)) * 0.05 : 0;

      this.placeLocal(ox, oz, h, 0, (sitting ? 0.78 : 1.12) + bob, 0);
      this.torsoMesh.setMatrixAt(i, this.m);
      this.placeLocal(ox, oz, h, 0, (sitting ? 1.34 : 1.68) + bob, 0);
      this.headMesh.setMatrixAt(i, this.m);
      this.placeLocal(ox, oz, h, 0, (sitting ? 1.37 : 1.71) + bob, 0);
      this.hairMesh.setMatrixAt(i, this.m);
      if (a.kind === 'student') {
        this.placeLocal(ox, oz, h, 0, (sitting ? 0.82 : 1.18) + bob, 0.3);
        this.packMesh.setMatrixAt(pi++, this.m);
      }
      const swing = walking ? Math.sin(t * 7 + a.seedPhase) * 0.5 : 0;
      this.placeLocal(ox, oz, h, -0.14, sitting ? 0.45 : 0.48, sitting ? 0.22 : 0, sitting ? -1.25 : swing);
      this.legMesh.setMatrixAt(i * 2, this.m);
      this.placeLocal(ox, oz, h, 0.14, sitting ? 0.45 : 0.48, sitting ? 0.22 : 0, sitting ? -1.25 : -swing);
      this.legMesh.setMatrixAt(i * 2 + 1, this.m);
      if (sitting) {
        this.placeLocal(ox, oz, h, 0, 0.48, 0.06);
        this.benchMesh.setMatrixAt(bi++, this.m);
      }
    });
    this.torsoMesh.instanceMatrix.needsUpdate = true;
    this.headMesh.instanceMatrix.needsUpdate = true;
    this.hairMesh.instanceMatrix.needsUpdate = true;
    this.packMesh.instanceMatrix.needsUpdate = true;
    this.legMesh.instanceMatrix.needsUpdate = true;
    this.benchMesh.instanceMatrix.needsUpdate = true;

    this.vehs.forEach((a, i) => {
      const edge = sim.edges[a.edge];
      const h = this.smoothHeading(a, dt);
      const rightX = Math.cos(a.heading), rightZ = -Math.sin(a.heading);
      const off = a.kind === 'bicycle'
        ? (a.id % 2 === 0 ? 0.55 : -0.55)
        : -Math.min(1.7, edge.roadWidth / 4);
      const ox = a.x + rightX * off;
      const oz = a.z + rightZ * off;
      const d = this.vehicleDims(a.kind);

      this.placeLocal(ox, oz, h, 0, d.by, 0, 0, 0, d.bw, d.bh, d.bd);
      this.vehBodyMesh.setMatrixAt(i, this.m);
      this.placeLocal(ox, oz, h, 0, d.cy, d.cz, 0, 0, d.cw, d.ch, d.cd);
      this.vehCabinMesh.setMatrixAt(i, this.m);
      this.placeLocal(ox, oz, h, 0, Math.max(0.55, d.by - 0.08), -d.bd / 2 - 0.03);
      this.vehPlateMesh.setMatrixAt(i, this.m);

      const corners: [number, number][] = [
        [-d.wx, -d.wz], [d.wx, -d.wz], [-d.wx, d.wz], [d.wx, d.wz],
      ];
      corners.forEach(([lx, lz], wi) => {
        const ch = Math.cos(h), sh = Math.sin(h);
        this.v.set(ox + lx * ch + lz * sh, d.wr, oz - lx * sh + lz * ch);
        this.e.set(0, h, 0, 'YXZ');
        this.q.setFromEuler(this.e);
        this.q2.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
        this.q.multiply(this.q2);
        this.s.set(d.wr, d.ww, d.wr);
        this.m.compose(this.v, this.q, this.s);
        this.vehWheelMesh.setMatrixAt(i * 4 + wi, this.m);
      });
    });
    this.vehBodyMesh.instanceMatrix.needsUpdate = true;
    this.vehCabinMesh.instanceMatrix.needsUpdate = true;
    this.vehWheelMesh.instanceMatrix.needsUpdate = true;
    this.vehPlateMesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.geometry.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => m.dispose());
      }
    });
  }
}
