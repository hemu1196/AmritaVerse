import * as THREE from 'three';
import { QUALITY_AGENT_BUDGETS, SIMULATION_PRESET_FACTORS, type SimulationPreset } from './authorizedCoord';

export interface WalkGraphData {
  nodes: [number, number, number][];
  edges: [number, number, number, number, number][];
}

export interface LivingConfig {
  enabled: boolean;
  quality: 'low' | 'medium' | 'high' | 'ultra';
  pedDensity: number; // 0..2
  vehDensity: number; // 0..2
  electricOnly: boolean;
  preset: SimulationPreset;
  nightLights: boolean;
  windEnabled: boolean;
}

interface AgentEdgeState {
  u: number;
  v: number;
  t: number;
  speed: number;
  phase: number;
  laneSign: number; // -1 left-hand Indian lane offset
  kind: number;
}

const PED_CLOTHING = [0x2563eb, 0x0d9488, 0xd97706, 0x9333ea, 0xe11d48, 0xf8fafc, 0x475569, 0x16a34a];
const VEH_COLORS = [0x1d4ed8, 0x0f766e, 0xe2e8f0, 0xdc2626, 0xf59e0b, 0x334155, 0x22c55e];

/**
 * Pure headway-yielding speed multiplier for vehicles travelling along the same
 * directed graph edge (u -> v). Returns 0 when within stopGapM, scales smoothly
 * from 0..1 across stopGapM..safeGapM, and returns 1 when unobstructed or behind.
 */
export function computeYieldFactor(
  myT: number,
  aheadT: number,
  edgeLenM: number,
  safeGapM = 11.5,
  stopGapM = 5.2,
): number {
  const delta = aheadT - myT;
  if (delta <= 0) return 1;
  const distM = delta * Math.max(1, edgeLenM);
  if (distM <= stopGapM) return 0;
  if (distM >= safeGapM) return 1;
  return (distM - stopGapM) / (safeGapM - stopGapM);
}

export function computeActiveCounts(cfg: LivingConfig): { pedestrians: number; vehicles: number } {
  if (!cfg.enabled) return { pedestrians: 0, vehicles: 0 };
  const budget = QUALITY_AGENT_BUDGETS[cfg.quality];
  const pf = SIMULATION_PRESET_FACTORS[cfg.preset];
  return {
    pedestrians: Math.min(budget.pedestrians, Math.round(budget.pedestrians * pf.pedFactor * Math.min(2, Math.max(0, cfg.pedDensity)))),
    vehicles: Math.min(budget.vehicles, Math.round(budget.vehicles * pf.vehFactor * Math.min(2, Math.max(0, cfg.vehDensity)))),
  };
}

/**
 * GPU-instanced Living Campus agents riding the exact authorized walk_graph.json
 * coordinates (with real undulating terrain Y). Strictly fictional simulation.
 */
export class LivingCampus {
  readonly group = new THREE.Group();
  private graph: WalkGraphData;
  private adj: number[][];
  private peds: AgentEdgeState[] = [];
  private vehs: AgentEdgeState[] = [];
  private pedBody: THREE.InstancedMesh;
  private pedHead: THREE.InstancedMesh;
  private pedBag: THREE.InstancedMesh;
  private vehBody: THREE.InstancedMesh;
  private vehCabin: THREE.InstancedMesh;
  private vehHeadlight: THREE.InstancedMesh;
  private vehBrakeLight: THREE.InstancedMesh;
  private dummy = new THREE.Object3D();
  private maxPeds = QUALITY_AGENT_BUDGETS.ultra.pedestrians;
  private maxVehs = QUALITY_AGENT_BUDGETS.ultra.vehicles;
  private activePeds = 0;
  private activeVehs = 0;
  private nightLights = false;
  private elapsed = 0;
  private cfg: LivingConfig = {
    enabled: true,
    quality: 'medium',
    pedDensity: 1,
    vehDensity: 1,
    electricOnly: false,
    preset: 'morning',
    nightLights: false,
    windEnabled: true,
  };

  constructor(graph: WalkGraphData) {
    this.graph = graph;
    this.group.name = 'living-campus-authorized';
    const n = graph.nodes.length;
    this.adj = Array.from({ length: n }, () => []);
    for (const [u, v] of graph.edges) {
      if (u < n && v < n) {
        this.adj[u].push(v);
        this.adj[v].push(u);
      }
    }

    // Seed deterministic agents on connected nodes
    let seed = 1337;
    const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const connected = this.adj.map((nbrs, i) => (nbrs.length > 0 ? i : -1)).filter((i) => i >= 0);

    const makeAgent = (minSpd: number, maxSpd: number, kind: number): AgentEdgeState => {
      const u = connected[Math.floor(rand() * connected.length)] ?? 0;
      const nbrs = this.adj[u];
      const v = nbrs[Math.floor(rand() * nbrs.length)] ?? u;
      return { u, v, t: rand(), speed: minSpd + rand() * (maxSpd - minSpd), phase: rand() * Math.PI * 2, laneSign: -1, kind };
    };

    for (let i = 0; i < this.maxPeds; i++) this.peds.push(makeAgent(1.1, 1.85, i % 4));
    for (let i = 0; i < this.maxVehs; i++) this.vehs.push(makeAgent(4.5, 9.5, i % 5));

    // GPU-instanced fictional pedestrians (torso + head + backpack)
    this.pedBody = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.18, 0.22, 0.85, 6),
      new THREE.MeshStandardMaterial({ roughness: 0.78 }),
      this.maxPeds,
    );
    this.pedHead = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.17, 6, 5),
      new THREE.MeshStandardMaterial({ color: 0xc69470, roughness: 0.85 }),
      this.maxPeds,
    );
    this.pedBag = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.26, 0.36, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.88 }),
      this.maxPeds,
    );
    const col = new THREE.Color();
    for (let i = 0; i < this.maxPeds; i++) {
      col.setHex(PED_CLOTHING[i % PED_CLOTHING.length]);
      this.pedBody.setColorAt(i, col);
    }
    this.pedBody.instanceColor!.needsUpdate = true;

    // GPU-instanced fictional vehicles (chassis + cabin + night headlight glow)
    this.vehBody = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.75, 0.8, 3.8),
      new THREE.MeshStandardMaterial({ roughness: 0.36, metalness: 0.45 }),
      this.maxVehs,
    );
    this.vehCabin = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.55, 0.75, 2.2),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.18, metalness: 0.65 }),
      this.maxVehs,
    );
    this.vehHeadlight = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.24, 6, 5),
      new THREE.MeshBasicMaterial({ color: 0xfff4c2 }),
      this.maxVehs,
    );
    this.vehBrakeLight = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.95, 0.16, 0.12),
      new THREE.MeshBasicMaterial({ color: 0xff2d2d }),
      this.maxVehs,
    );
    for (let i = 0; i < this.maxVehs; i++) {
      col.setHex(VEH_COLORS[i % VEH_COLORS.length]);
      this.vehBody.setColorAt(i, col);
    }
    this.vehBody.instanceColor!.needsUpdate = true;

    this.pedBody.frustumCulled = false;
    this.pedHead.frustumCulled = false;
    this.pedBag.frustumCulled = false;
    this.vehBody.frustumCulled = false;
    this.vehCabin.frustumCulled = false;
    this.vehHeadlight.frustumCulled = false;
    this.vehBrakeLight.frustumCulled = false;

    this.group.add(this.pedBody, this.pedHead, this.pedBag, this.vehBody, this.vehCabin, this.vehHeadlight, this.vehBrakeLight);
    this.applyConfig(this.cfg);
  }

  applyConfig(next: Partial<LivingConfig>) {
    this.cfg = { ...this.cfg, ...next };
    const counts = computeActiveCounts(this.cfg);
    this.activePeds = counts.pedestrians;
    this.activeVehs = counts.vehicles;
    this.nightLights = this.cfg.nightLights;
    this.pedBody.count = this.activePeds;
    this.pedHead.count = this.activePeds;
    this.pedBag.count = this.activePeds;
    this.vehBody.count = this.activeVehs;
    this.vehCabin.count = this.activeVehs;
    this.vehHeadlight.count = this.nightLights ? this.activeVehs : 0;

    // Tint electric shuttles eco-teal when electricOnly toggled
    const col = new THREE.Color();
    for (let i = 0; i < this.maxVehs; i++) {
      col.setHex(this.cfg.electricOnly ? (i % 2 === 0 ? 0x10b981 : 0x06b6d4) : VEH_COLORS[i % VEH_COLORS.length]);
      this.vehBody.setColorAt(i, col);
    }
    this.vehBody.instanceColor!.needsUpdate = true;
    this.update(0);
  }

  private advance(a: AgentEdgeState, dt: number, speedFactor = 1) {
    const na = this.graph.nodes[a.u];
    const nb = this.graph.nodes[a.v];
    if (!na || !nb) return;
    const len = Math.max(1, Math.hypot(nb[0] - na[0], nb[2] - na[2]));
    a.t += (a.speed * speedFactor * dt) / len;
    if (a.t >= 1) {
      const prev = a.u;
      a.u = a.v;
      const nbrs = this.adj[a.u];
      const choices = nbrs.filter((x) => x !== prev);
      const pool = choices.length ? choices : nbrs;
      a.v = pool.length ? pool[Math.floor((a.phase * 100 + this.elapsed * 3.7) % pool.length)] : a.u;
      a.t = 0;
    }
  }

  update(dt: number) {
    this.elapsed += dt;
    const d = this.dummy;
    const nodes = this.graph.nodes;

    for (let i = 0; i < this.activePeds; i++) {
      const a = this.peds[i];
      if (dt > 0) this.advance(a, dt);
      const na = nodes[a.u], nb = nodes[a.v];
      if (!na || !nb) continue;
      const dx = nb[0] - na[0], dz = nb[2] - na[2];
      const len = Math.max(0.01, Math.hypot(dx, dz));
      const nx = -dz / len, nz = dx / len;
      const side = (i % 2 === 0 ? 1 : -1) * 1.45;
      const px = na[0] + dx * a.t + nx * side;
      const py = na[1] + (nb[1] - na[1]) * a.t;
      const pz = na[2] + dz * a.t + nz * side;
      const yaw = Math.atan2(dx, dz);
      const bob = Math.abs(Math.sin(this.elapsed * 5.2 + a.phase)) * 0.08;

      d.position.set(px, py + 0.85 + bob, pz);
      d.rotation.set(0, yaw, 0);
      d.scale.set(1, 1, 1);
      d.updateMatrix();
      this.pedBody.setMatrixAt(i, d.matrix);

      d.position.set(px, py + 1.46 + bob, pz);
      d.updateMatrix();
      this.pedHead.setMatrixAt(i, d.matrix);

      d.position.set(px - Math.sin(yaw) * 0.22, py + 0.96 + bob, pz - Math.cos(yaw) * 0.22);
      d.updateMatrix();
      this.pedBag.setMatrixAt(i, d.matrix);
    }

    let brakeCount = 0;
    for (let i = 0; i < this.activeVehs; i++) {
      const a = this.vehs[i];
      const na = nodes[a.u], nb = nodes[a.v];
      if (!na || !nb) continue;
      const dx = nb[0] - na[0], dz = nb[2] - na[2];
      const len = Math.max(0.01, Math.hypot(dx, dz));
      let yieldFactor = 1;
      if (dt > 0) {
        // Same-edge headway yielding (prevents vehicles clipping through each other)
        for (let j = 0; j < this.activeVehs; j++) {
          if (i === j) continue;
          const b = this.vehs[j];
          if (b.u === a.u && b.v === a.v && b.t > a.t) {
            const yf = computeYieldFactor(a.t, b.t, len);
            if (yf < yieldFactor) yieldFactor = yf;
          }
        }
        this.advance(a, dt, yieldFactor);
      }
      const na2 = nodes[a.u], nb2 = nodes[a.v];
      if (!na2 || !nb2) continue;
      const dx2 = nb2[0] - na2[0], dz2 = nb2[2] - na2[2];
      const len2 = Math.max(0.01, Math.hypot(dx2, dz2));
      // Indian left-hand lane offset (~1.15 m left of travel vector)
      const lx = dz2 / len2, lz = -dx2 / len2;
      const vx = na2[0] + dx2 * a.t + lx * 1.15;
      const vy = na2[1] + (nb2[1] - na2[1]) * a.t;
      const vz = na2[2] + dz2 * a.t + lz * 1.15;
      const yaw = Math.atan2(dx2, dz2);
      const isBus = a.kind === 0;
      const sx = isBus ? 1.25 : a.kind === 4 ? 0.55 : 0.95;
      const sy = isBus ? 1.85 : a.kind === 4 ? 0.8 : 0.95;
      const sz = isBus ? 2.15 : a.kind === 4 ? 0.55 : 1.0;

      d.position.set(vx, vy + 0.45 * sy, vz);
      d.rotation.set(0, yaw, 0);
      d.scale.set(sx, sy, sz);
      d.updateMatrix();
      this.vehBody.setMatrixAt(i, d.matrix);

      d.position.set(vx, vy + 1.0 * sy, vz);
      d.scale.set(sx * 0.92, sy * 0.72, sz * 0.75);
      d.updateMatrix();
      this.vehCabin.setMatrixAt(i, d.matrix);

      if (this.nightLights) {
        d.position.set(vx + Math.sin(yaw) * (1.9 * sz), vy + 0.55, vz + Math.cos(yaw) * (1.9 * sz));
        d.scale.set(1.2, 0.7, 1.4);
        d.updateMatrix();
        this.vehHeadlight.setMatrixAt(i, d.matrix);
      }

      if (yieldFactor < 0.85) {
        d.position.set(vx - Math.sin(yaw) * (1.92 * sz), vy + 0.55 * sy, vz - Math.cos(yaw) * (1.92 * sz));
        d.rotation.set(0, yaw, 0);
        d.scale.set(sx, 1, 1);
        d.updateMatrix();
        this.vehBrakeLight.setMatrixAt(brakeCount++, d.matrix);
      }
    }
    this.vehBrakeLight.count = brakeCount;

    this.pedBody.instanceMatrix.needsUpdate = true;
    this.pedHead.instanceMatrix.needsUpdate = true;
    this.pedBag.instanceMatrix.needsUpdate = true;
    this.vehBody.instanceMatrix.needsUpdate = true;
    this.vehCabin.instanceMatrix.needsUpdate = true;
    if (this.nightLights) this.vehHeadlight.instanceMatrix.needsUpdate = true;
    if (brakeCount > 0) this.vehBrakeLight.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.group.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        ms.forEach((m) => m.dispose());
      }
    });
  }
}
