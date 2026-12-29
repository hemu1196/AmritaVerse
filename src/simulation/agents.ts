/**
 * Seeded synthetic campus life (Master Prompt §04).
 *
 * Generic students walk the walkable OSM path graph; generic cars/vans/autos
 * drive the drivable graph. The simulation is pure and deterministic for a
 * given seed: same seed + same step sequence => identical positions. Agents
 * always sit exactly on a graph segment (rendering may offset them to a lane
 * or sidewalk), move at bounded speed (no teleportation), and turn smoothly
 * via heading interpolation in the render layer. Density/movement are
 * fictional — no real schedules or crowd patterns are inferred.
 */
import type { OsmRoad } from '../gis/osm';
import type { LocalPoint } from '../gis/projection';

export type AgentKind = 'student' | 'faculty' | 'car' | 'van' | 'auto' | 'bus' | 'bicycle' | 'scooter' | 'suv';
export const PEDESTRIAN_KINDS: AgentKind[] = ['student', 'faculty', 'bicycle'];
export const isPedestrian = (k: AgentKind) => PEDESTRIAN_KINDS.includes(k);

export interface SimEdge {
  a: LocalPoint;
  b: LocalPoint;
  length: number;
  walkable: boolean;
  drivable: boolean;
  roadWidth: number;
}

export interface Agent {
  id: number;
  kind: AgentKind;
  edge: number;
  /** 0..1 along the edge, in the direction of travel. */
  t: number;
  /** +1 = a->b, -1 = b->a. */
  dir: 1 | -1;
  speed: number; // m/s
  /** Current position, always on the edge segment. */
  x: number;
  z: number;
  /** Heading radians, 0 = north (-Z), matching scene convention. */
  heading: number;
  /** Seconds remaining standing idle (pedestrians only). */
  idleFor: number;
  seedPhase: number;
  /** Walking group id (students in small groups share edge/direction). */
  groupId: number;
  posture: 'walking' | 'standing' | 'sitting' | 'driving';
  /** Current speed after acceleration/braking (m/s). */
  currentSpeed: number;
}

export interface Simulation {
  edges: SimEdge[];
  agents: Agent[];
  step: (dt: number) => void;
}

/** Deterministic RNG (mulberry32). */
export function mulberry32(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const nodeKey = (p: LocalPoint) => `${Math.round(p.x * 2)},${Math.round(p.z * 2)}`;

export function buildSimEdges(roads: OsmRoad[]): SimEdge[] {
  const edges: SimEdge[] = [];
  for (const road of roads) {
    for (let i = 0; i < road.points.length - 1; i++) {
      const a = road.points[i];
      const b = road.points[i + 1];
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      if (length < 1) continue;
      edges.push({
        a, b, length,
        walkable: road.walkable,
        drivable: road.drivable,
        roadWidth: road.width,
      });
    }
  }
  return edges;
}

export interface SimOptions {
  seed?: number;
  students?: number;
  vehicles?: number;
}

export function createSimulation(roads: OsmRoad[], opts: SimOptions = {}): Simulation {
  const seed = opts.seed ?? 20261224;
  const rand = mulberry32(seed);
  const edges = buildSimEdges(roads);
  const walkEdges = edges.map((e, i) => (e.walkable ? i : -1)).filter((i) => i >= 0);
  const driveEdges = edges.map((e, i) => (e.drivable ? i : -1)).filter((i) => i >= 0);

  // Adjacency: node key -> edge indices touching it.
  const adjacency = new Map<string, number[]>();
  edges.forEach((e, i) => {
    for (const p of [e.a, e.b]) {
      const k = nodeKey(p);
      const list = adjacency.get(k) ?? [];
      list.push(i);
      adjacency.set(k, list);
    }
  });

  const agents: Agent[] = [];
  let nextId = 0;
  const spawn = (kind: AgentKind, pool: number[], speed: number, fixed?: { edge: number; t: number; dir: 1 | -1; groupId: number; posture: Agent['posture'] }) => {
    if (!pool.length) return;
    const edge = fixed?.edge ?? pool[Math.floor(rand() * pool.length)];
    const t = fixed ? Math.max(0, Math.min(0.98, fixed.t)) : rand();
    const dir = fixed?.dir ?? (rand() < 0.5 ? 1 : -1);
    const e = edges[edge];
    const tt = dir === 1 ? t : 1 - t;
    agents.push({
      id: nextId++,
      kind,
      edge,
      t,
      dir,
      speed: speed * (0.85 + rand() * 0.3),
      x: e.a.x + (e.b.x - e.a.x) * tt,
      z: e.a.z + (e.b.z - e.a.z) * tt,
      heading: headingOf(e, dir),
      idleFor: fixed && fixed.posture !== 'walking' ? Number.POSITIVE_INFINITY : 0,
      seedPhase: rand() * Math.PI * 2,
      groupId: fixed?.groupId ?? -1,
      posture: fixed?.posture ?? (isPedestrian(kind) ? 'walking' : 'driving'),
      currentSpeed: 0,
    });
  };

  const students = opts.students ?? 36;
  const vehicles = opts.vehicles ?? 14;
  // Students: ~60% in small groups of 2-4 sharing an edge/direction,
  // a few sitting/standing, plus faculty-style walkers and bicycles.
  let spawned = 0;
  let groupSeq = 0;
  while (spawned < students) {
    const roll = rand();
    if (roll < 0.14 && walkEdges.length) {
      const edge = walkEdges[Math.floor(rand() * walkEdges.length)];
      spawn('student', walkEdges, 0, {
        edge, t: rand(), dir: rand() < 0.5 ? 1 : -1, groupId: -1,
        posture: rand() < 0.5 ? 'sitting' : 'standing',
      });
      spawned++;
    } else if (roll < 0.72 && walkEdges.length) {
      const size = Math.min(students - spawned, 2 + Math.floor(rand() * 3));
      const edge = walkEdges[Math.floor(rand() * walkEdges.length)];
      const dir = rand() < 0.5 ? 1 : -1;
      const baseT = rand() * 0.8;
      const gid = groupSeq++;
      for (let k = 0; k < size; k++) {
        spawn('student', walkEdges, 1.3, {
          edge, t: baseT + k * 0.012, dir, groupId: gid, posture: 'walking',
        });
        spawned++;
      }
    } else {
      spawn('student', walkEdges, 1.35);
      spawned++;
    }
  }
  const faculty = Math.max(2, Math.round(students * 0.16));
  for (let i = 0; i < faculty; i++) spawn('faculty', walkEdges, 1.25);
  const bicycles = Math.max(2, Math.round(students * 0.14));
  for (let i = 0; i < bicycles; i++) spawn('bicycle', walkEdges, 3.6);
  const vehicleKinds: AgentKind[] = ['car', 'suv', 'van', 'auto', 'car', 'scooter', 'bus', 'car', 'suv', 'auto'];
  const vehicleSpeeds: Partial<Record<AgentKind, number>> = {
    car: 6.8, suv: 6.4, van: 5.8, auto: 5.2, scooter: 6.0, bus: 5.0,
  };
  for (let i = 0; i < vehicles; i++) {
    const kind = vehicleKinds[i % vehicleKinds.length];
    spawn(kind, driveEdges, vehicleSpeeds[kind] ?? 6.5);
  }

  function headingOf(e: SimEdge, dir: 1 | -1): number {
    const dx = (e.b.x - e.a.x) * dir;
    const dz = (e.b.z - e.a.z) * dir;
    return Math.atan2(-dx, -dz);
  }

  /** Pick the next edge at a junction; avoid U-turns unless it is a dead end. */
  function nextEdge(agent: Agent): { edge: number; dir: 1 | -1 } {
    const e = edges[agent.edge];
    const atB = agent.dir === 1;
    const node = atB ? e.b : e.a;
    const pool = isPedestrian(agent.kind) ? walkEdges : driveEdges;
    const poolSet = new Set(pool);
    const candidates = (adjacency.get(nodeKey(node)) ?? []).filter(
      (i) => i !== agent.edge && poolSet.has(i),
    );
    if (!candidates.length) {
      return { edge: agent.edge, dir: agent.dir === 1 ? -1 : 1 };
    }
    // Prefer continuing roughly straight (smooth, believable turns).
    const scored = candidates.map((i) => {
      const c = edges[i];
      const dir: 1 | -1 = nodeKey(c.a) === nodeKey(node) ? 1 : -1;
      let diff = Math.abs(headingOf(c, dir) - agent.heading) % (Math.PI * 2);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      return { i, dir, score: diff + rand() * 0.9 };
    });
    scored.sort((p, q) => p.score - q.score);
    const pick = scored[Math.floor(rand() * Math.min(2, scored.length))];
    return { edge: pick.i, dir: pick.dir };
  }

  const step = (dtRaw: number) => {
    const dt = Math.min(dtRaw, 0.1);
    for (const agent of agents) {
      if (agent.idleFor > 0) {
        if (Number.isFinite(agent.idleFor)) agent.idleFor -= dt;
        agent.currentSpeed = 0;
        continue;
      }
      // Simple collision avoidance: slow down if another agent is just
      // ahead on the same edge/direction (deterministic, graph-bound).
      let target = agent.speed;
      const myEdge = edges[agent.edge];
      for (const other of agents) {
        if (other === agent || other.edge !== agent.edge || other.dir !== agent.dir) continue;
        if (agent.groupId >= 0 && other.groupId === agent.groupId) continue;
        const gap = (other.t - agent.t) * myEdge.length;
        const safeGap = isPedestrian(agent.kind) ? 1.6 : 7;
        if (gap > 0 && gap < safeGap) target = Math.min(target, other.currentSpeed * 0.85);
      }
      // Smooth acceleration / braking toward the target speed.
      const accel = isPedestrian(agent.kind) ? 2.2 : 2.6;
      const brake = isPedestrian(agent.kind) ? 3.5 : 4.5;
      agent.currentSpeed += Math.max(-brake * dt, Math.min(accel * dt, target - agent.currentSpeed));
      let remaining = agent.currentSpeed * dt;
      let guard = 0;
      while (remaining > 0 && guard++ < 8) {
        const e = edges[agent.edge];
        const distLeft = (1 - agent.t) * e.length;
        if (remaining < distLeft) {
          agent.t += remaining / e.length;
          remaining = 0;
        } else {
          remaining -= distLeft;
          const nxt = nextEdge(agent);
          agent.edge = nxt.edge;
          agent.dir = nxt.dir;
          agent.t = 0;
          // Students occasionally pause at a junction (conversational idle).
          if (agent.kind === 'student' && agent.groupId < 0 && rand() < 0.06) {
            agent.idleFor = 2 + rand() * 5;
            remaining = 0;
          }
        }
      }
      const e = edges[agent.edge];
      const tt = agent.dir === 1 ? agent.t : 1 - agent.t;
      agent.x = e.a.x + (e.b.x - e.a.x) * tt;
      agent.z = e.a.z + (e.b.z - e.a.z) * tt;
      agent.heading = headingOf(e, agent.dir);
    }
  };

  return { edges, agents, step };
}
