import { describe, expect, it } from 'vitest';
import { createSimulation, isPedestrian } from './agents';
import { buildRoadGraph, distanceToSegment, routeOnRoads, type OsmRoad } from '../gis/osm';

const road = (
  id: string,
  points: [number, number][],
  drivable = true,
): OsmRoad => ({
  id,
  highway: drivable ? 'residential' : 'footway',
  tags: {},
  points: points.map(([x, z]) => ({ x, z })),
  width: drivable ? 7 : 2,
  drivable,
  walkable: true,
});

/** Small grid: two east-west roads, two north-south, one footpath diagonal. */
const ROADS: OsmRoad[] = [
  road('r1', [[0, 0], [100, 0], [200, 0]]),
  road('r2', [[0, 100], [100, 100], [200, 100]]),
  road('r3', [[0, 0], [0, 100]]),
  road('r4', [[100, 0], [100, 100]]),
  road('r5', [[200, 0], [200, 100]]),
  road('p1', [[0, 100], [100, 50], [200, 0]], false),
];

describe('seeded NPC simulation', () => {
  it('is deterministic for the same seed and step sequence', () => {
    const a = createSimulation(ROADS, { seed: 42, students: 20, vehicles: 8 });
    const b = createSimulation(ROADS, { seed: 42, students: 20, vehicles: 8 });
    for (let i = 0; i < 600; i++) {
      a.step(1 / 30);
      b.step(1 / 30);
    }
    expect(a.agents.map((x) => [x.x, x.z, x.edge])).toEqual(
      b.agents.map((x) => [x.x, x.z, x.edge]),
    );
  });

  it('different seeds diverge', () => {
    const a = createSimulation(ROADS, { seed: 1, students: 10, vehicles: 4 });
    const b = createSimulation(ROADS, { seed: 2, students: 10, vehicles: 4 });
    for (let i = 0; i < 300; i++) {
      a.step(1 / 30);
      b.step(1 / 30);
    }
    expect(a.agents.map((x) => x.x)).not.toEqual(b.agents.map((x) => x.x));
  });

  it('agents stay on their graph segment and never teleport (2 min run)', () => {
    const sim = createSimulation(ROADS, { seed: 7, students: 30, vehicles: 12 });
    const prev = sim.agents.map((a) => ({ x: a.x, z: a.z }));
    let maxDist = 0;
    let maxOvershoot = 0;
    for (let i = 0; i < 3600; i++) {
      sim.step(1 / 30);
      sim.agents.forEach((agent, idx) => {
        const edge = sim.edges[agent.edge];
        const { dist } = distanceToSegment({ x: agent.x, z: agent.z }, edge.a, edge.b);
        maxDist = Math.max(maxDist, dist);
        const moved = Math.hypot(agent.x - prev[idx].x, agent.z - prev[idx].z);
        maxOvershoot = Math.max(maxOvershoot, moved - agent.speed / 30);
        prev[idx] = { x: agent.x, z: agent.z };
      });
    }
    expect(maxDist).toBeLessThan(0.01);
    expect(maxOvershoot).toBeLessThanOrEqual(0.05);
  }, 30_000);

  it('vehicles only use drivable edges; students use walkable edges', () => {
    const sim = createSimulation(ROADS, { seed: 9, students: 25, vehicles: 10 });
    let violations = 0;
    for (let i = 0; i < 1800; i++) {
      sim.step(1 / 30);
      for (const agent of sim.agents) {
        const edge = sim.edges[agent.edge];
        if (isPedestrian(agent.kind) ? !edge.walkable : !edge.drivable) violations++;
      }
    }
    expect(violations).toBe(0);
  }, 30_000);

  it('3.0 variety: groups, sitting/standing, faculty, bus/bicycle/scooter/SUV', () => {
    const sim = createSimulation(ROADS, { seed: 11, students: 60, vehicles: 20 });
    const kinds = new Set(sim.agents.map((a) => a.kind));
    for (const k of ['student','faculty','bicycle','bus','scooter','suv','auto','van','car']) {
      expect(kinds.has(k as never)).toBe(true);
    }
    expect(sim.agents.some((a) => a.groupId >= 0)).toBe(true);
    expect(sim.agents.some((a) => a.posture === 'sitting' || a.posture === 'standing')).toBe(true);
    // Acceleration is smooth: speed never exceeds target, ramps from rest.
    const vehicle = sim.agents.find((a) => a.kind === 'bus')!;
    sim.step(1 / 30);
    expect(vehicle.currentSpeed).toBeGreaterThan(0);
    expect(vehicle.currentSpeed).toBeLessThan(vehicle.speed);
    for (let i = 0; i < 900; i++) sim.step(1 / 30);
    for (const a of sim.agents) expect(a.currentSpeed).toBeLessThanOrEqual(a.speed + 0.001);
  });

  it('existing road routing still valid after upgrade modules', () => {
    const walk = buildRoadGraph(ROADS, 'walk');
    const drive = buildRoadGraph(ROADS, 'drive');
    const w = routeOnRoads(walk, { x: 2, z: 2 }, { x: 198, z: 98 }, 'walk');
    const d = routeOnRoads(drive, { x: 2, z: 2 }, { x: 198, z: 98 }, 'drive');
    expect(w).not.toBeNull();
    expect(d).not.toBeNull();
    expect(w!.distanceM).toBeGreaterThan(250);
    expect(d!.distanceM).toBeGreaterThan(250);
  });
});
