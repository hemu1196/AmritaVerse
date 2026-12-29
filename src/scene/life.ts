/**
 * Render layer for the seeded NPC simulation (src/simulation/agents.ts).
 * Generic students with backpacks; generic cars/vans/autos with blank plates.
 * No real people, no real plates, fictional density/movement.
 */
import * as THREE from 'three';
import { isPedestrian, type Agent, type Simulation } from '../simulation/agents';

const SKIN = ['#8d5a3b', '#a06a42', '#6f452a', '#b57e52'];
const SHIRTS = ['#2e6fb7', '#c94f4f', '#3d9970', '#e0a32e', '#7a5fa8', '#e8e4da', '#34495e'];
const PANTS = ['#2c3e50', '#4a4a4a', '#6b543a', '#274156'];
const VEHICLE_COLORS = ['#e8e8e8', '#b91c1c', '#2456a6', '#3d9970', '#e0a32e', '#5d6d7e', '#f2f2f2'];

function mat(color: string, roughness = 0.85): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness });
}

function studentMesh(agent: Agent): THREE.Group {
  const g = new THREE.Group();
  const faculty = agent.kind === 'faculty';
  const sitting = agent.posture === 'sitting';
  const shirt = mat(faculty ? ['#e8e4da','#dfe7ee','#f0e6d8'][agent.id % 3] : SHIRTS[agent.id % SHIRTS.length]);
  const pants = mat(PANTS[agent.id % PANTS.length]);
  const skin = mat(SKIN[agent.id % SKIN.length]);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.55, 4, 10), shirt);
  torso.position.y = sitting ? 0.78 : 1.12;
  torso.castShadow = true;
  g.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), skin);
  head.position.y = sitting ? 1.34 : 1.68;
  head.castShadow = true;
  g.add(head);
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
    mat('#1c1713', 1),
  );
  hair.position.y = sitting ? 1.37 : 1.71;
  g.add(hair);
  // Backpack (students; faculty carry none).
  if (!faculty) {
  const pack = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.55, 0.24),
    mat(SHIRTS[(agent.id + 3) % SHIRTS.length]),
  );
  pack.position.set(0, 1.18, 0.3);
  pack.castShadow = true;
  g.add(pack);
  }
  if (sitting) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.12, 0.5), mat('#7a5a3a', 0.9));
    bench.position.set(0, 0.48, 0.08);
    bench.castShadow = true;
    g.add(bench);
    for (const side of [-1, 1]) {
      const legPost = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 0.42), mat('#4a4a4a', 0.9));
      legPost.position.set(side * 0.72, 0.24, 0.08);
      g.add(legPost);
    }
  }
  // Legs + arms pivot at hip/shoulder for walk swing.
  const limbs: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.62, 3, 8), pants);
    leg.geometry.translate(0, -0.36, 0);
    leg.position.set(side * 0.14, sitting ? 0.55 : 0.82, 0);
    if (sitting) leg.rotation.x = -1.25;
    leg.castShadow = true;
    g.add(leg);
    limbs.push(leg);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.5, 3, 8), shirt);
    arm.geometry.translate(0, -0.3, 0);
    arm.position.set(side * 0.34, sitting ? 1.04 : 1.38, 0);
    arm.castShadow = true;
    g.add(arm);
    limbs.push(arm);
  }
  g.userData.limbs = limbs;
  return g;
}

function vehicleMesh(agent: Agent): THREE.Group {
  const g = new THREE.Group();
  const color = VEHICLE_COLORS[agent.id % VEHICLE_COLORS.length];
  const bodyMat = new THREE.MeshStandardMaterial({
    color, roughness: 0.35, metalness: 0.35,
  });
  const glass = new THREE.MeshStandardMaterial({
    color: '#22303a', roughness: 0.15, metalness: 0.5,
  });
  const wheelMat = mat('#1c1c1e', 0.9);
  const addWheels = (xs: number, zs: number, r: number) => {
    const geo = new THREE.CylinderGeometry(r, r, 0.26, 14);
    for (const [x, z] of [[-xs, -zs], [xs, -zs], [-xs, zs], [xs, zs]] as const) {
      const w = new THREE.Mesh(geo, wheelMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(x, r, z);
      g.add(w);
    }
  };
  const blankPlate = (w: number, y: number, z: number) => {
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(w, w * 0.28),
      new THREE.MeshStandardMaterial({ color: '#f7f7f7', roughness: 0.6 }),
    );
    plate.position.set(0, y, z);
    if (z > 0) plate.rotation.y = Math.PI;
    g.add(plate);
  };

  if (agent.kind === 'bus') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.55, 2.7, 10.5), mat('#e8eef2', 0.45));
    body.position.y = 1.85; body.castShadow = true; g.add(body);
    const band = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 10.54), glass);
    band.position.y = 2.55; g.add(band);
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 10.54), mat('#2456a6', 0.5));
    skirt.position.y = 0.78; g.add(skirt);
    addWheels(1.12, 3.6, 0.52);
    blankPlate(0.8, 0.95, -5.3); blankPlate(0.8, 0.95, 5.3);
  } else if (agent.kind === 'suv') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.85, 4.7), bodyMat);
    body.position.y = 0.78; body.castShadow = true; g.add(body);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.75, 2.7), glass);
    cabin.position.set(0, 1.52, 0.25); cabin.castShadow = true; g.add(cabin);
    addWheels(0.92, 1.6, 0.44);
    blankPlate(0.66, 0.62, -2.38); blankPlate(0.66, 0.62, 2.38);
  } else if (agent.kind === 'scooter') {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 1.75), bodyMat);
    deck.position.y = 0.48; deck.castShadow = true; g.add(deck);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.16, 0.8), mat('#222222', 0.9));
    seat.position.set(0, 0.82, 0.32); g.add(seat);
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.75, 0.1), bodyMat);
    shield.position.set(0, 0.85, -0.78); shield.rotation.x = -0.25; g.add(shield);
    const rider = studentMesh({ ...agent, kind: 'student', posture: 'sitting' });
    rider.position.set(0, 0.42, 0.18); rider.scale.setScalar(0.92); g.add(rider);
    const wg = new THREE.CylinderGeometry(0.27, 0.27, 0.14, 12);
    for (const z of [-0.85, 0.85]) {
      const w = new THREE.Mesh(wg, wheelMat);
      w.rotation.z = Math.PI / 2; w.position.set(0, 0.27, z); g.add(w);
    }
    blankPlate(0.4, 0.45, -0.95);
  } else if (agent.kind === 'bicycle') {
    const frameMat = mat(VEHICLE_COLORS[agent.id % VEHICLE_COLORS.length], 0.5);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.05, 6), frameMat);
    bar.rotation.x = Math.PI / 2.25; bar.position.set(0, 0.62, 0); g.add(bar);
    const wg = new THREE.TorusGeometry(0.34, 0.035, 8, 20);
    for (const z of [-0.55, 0.55]) {
      const w = new THREE.Mesh(wg, wheelMat);
      w.position.set(0, 0.34, z); g.add(w);
    }
    const rider = studentMesh({ ...agent, kind: 'student', posture: 'sitting' });
    rider.position.set(0, 0.55, 0.05); rider.scale.setScalar(0.94); g.add(rider);
  } else if (agent.kind === 'van') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.0, 5.6), bodyMat);
    body.position.y = 1.45;
    body.castShadow = true;
    g.add(body);
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.85, 0.1), glass);
    windshield.position.set(0, 1.95, -2.82);
    g.add(windshield);
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(2.14, 0.4, 5.64),
      mat('#2456a6', 0.5),
    );
    stripe.position.y = 0.95;
    g.add(stripe);
    addWheels(0.95, 1.95, 0.42);
    blankPlate(0.72, 0.85, -2.86);
    blankPlate(0.72, 0.85, 2.86);
  } else if (agent.kind === 'auto') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.15, 2.7), mat('#f2b705', 0.5));
    body.position.y = 0.95;
    body.castShadow = true;
    g.add(body);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.75, 1.7), mat('#222222', 0.9));
    canopy.position.set(0, 1.85, 0.35);
    canopy.castShadow = true;
    g.add(canopy);
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.7, 0.08), glass);
    windshield.position.set(0, 1.7, -1.28);
    windshield.rotation.x = -0.18;
    g.add(windshield);
    const wheelGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.2, 12);
    for (const [x, z] of [[0, -1.25], [-0.68, 1.05], [0.68, 1.05]] as const) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(x, 0.3, z);
      g.add(w);
    }
    blankPlate(0.55, 0.62, -1.4);
    blankPlate(0.55, 0.62, 1.4);
  } else {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.62, 4.3), bodyMat);
    body.position.y = 0.62;
    body.castShadow = true;
    g.add(body);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.58, 2.1), glass);
    cabin.position.set(0, 1.18, 0.15);
    cabin.castShadow = true;
    g.add(cabin);
    addWheels(0.85, 1.45, 0.36);
    blankPlate(0.62, 0.55, -2.17);
    blankPlate(0.62, 0.55, 2.17);
  }
  return g;
}

export class LifeLayer {
  readonly group = new THREE.Group();
  private meshes = new Map<number, THREE.Group>();
  private headings = new Map<number, number>();

  constructor(sim: Simulation) {
    for (const agent of sim.agents) {
      const mesh = agent.kind === 'student' || agent.kind === 'faculty' ? studentMesh(agent) : vehicleMesh(agent);
      this.meshes.set(agent.id, mesh);
      this.headings.set(agent.id, agent.heading);
      this.group.add(mesh);
    }
    this.sync(sim, 0, 0);
  }

  sync(sim: Simulation, dt: number, t: number) {
    for (const agent of sim.agents) {
      const mesh = this.meshes.get(agent.id);
      if (!mesh) continue;
      const edge = sim.edges[agent.edge];
      // Lane/sidewalk offset for rendering only; sim stays on the graph.
      // Left-hand traffic: vehicles keep left, students walk on sidewalks.
      const rightX = Math.cos(agent.heading);
      const rightZ = -Math.sin(agent.heading);
      let offset = 0;
      if (isPedestrian(agent.kind)) {
        offset = edge.drivable
          ? -(edge.roadWidth / 2 + 1.7) * (agent.id % 3 === 0 ? -1 : 1)
          : (agent.id % 2 === 0 ? 0.55 : -0.55);
      } else {
        offset = -Math.min(1.7, edge.roadWidth / 4);
      }
      const bob = (agent.kind === 'student' || agent.kind === 'faculty') && agent.idleFor <= 0
        ? Math.abs(Math.sin(t * 7 + agent.seedPhase)) * 0.05
        : 0;
      if (agent.groupId >= 0) offset += ((agent.id % 3) - 1) * 0.85;
      mesh.position.set(
        agent.x + rightX * offset,
        bob,
        agent.z + rightZ * offset,
      );
      // Smooth turns.
      const prev = this.headings.get(agent.id) ?? agent.heading;
      let diff = agent.heading - prev;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const heading = prev + diff * Math.min(1, dt * 4 + 0.02);
      this.headings.set(agent.id, heading);
      mesh.rotation.y = heading;
      // Walk swing / idle sway.
      const limbs = mesh.userData.limbs as THREE.Mesh[] | undefined;
      if (limbs) {
        const walking = agent.idleFor <= 0;
        const swing = walking
          ? Math.sin(t * 7 + agent.seedPhase) * 0.55
          : Math.sin(t * 1.4 + agent.seedPhase) * 0.05;
        limbs[0].rotation.x = swing;
        limbs[1].rotation.x = -swing * 0.7;
        limbs[2].rotation.x = -swing;
        limbs[3].rotation.x = swing * 0.7;
      }
    }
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
