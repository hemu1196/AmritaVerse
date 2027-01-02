import { describe, expect, it } from 'vitest';
import {
  EXTERNAL_ROAD_POINTS,
  MAIN_JUNCTION_XZ,
  buildExternalTrafficAgents,
  indianLeftLaneOffset,
  sampleRoadHeadway,
  stepExternalTraffic,
} from './externalRoadTraffic';

describe('external main road & T-junction', () => {
  it('forms a continuous East-West two-lane road spanning across the Main Entrance without gaps', () => {
    const xs = EXTERNAL_ROAD_POINTS.map((p) => p[0]);
    expect(Math.min(...xs)).toBeLessThanOrEqual(-1800);
    expect(Math.max(...xs)).toBeGreaterThanOrEqual(1500);

    // Confirm smooth spacing with no giant jump/gap right across -480..+480
    for (let i = 1; i < EXTERNAL_ROAD_POINTS.length; i++) {
      const dx = EXTERNAL_ROAD_POINTS[i][0] - EXTERNAL_ROAD_POINTS[i - 1][0];
      const dz = EXTERNAL_ROAD_POINTS[i][1] - EXTERNAL_ROAD_POINTS[i - 1][1];
      expect(Math.hypot(dx, dz)).toBeLessThan(360);
    }

    // Confirm road passes right through the verified OSM T-junction [-51.2, 567.6]
    const minDistToJunction = Math.min(
      ...EXTERNAL_ROAD_POINTS.map((p) => Math.hypot(p[0] - MAIN_JUNCTION_XZ[0], p[1] - MAIN_JUNCTION_XZ[1])),
    );
    expect(minDistToJunction).toBeLessThan(1.0);
  });

  it('uses Indian left-hand lane offset correctly in XZ metric space (+X East, -Z North)', () => {
    // Eastbound (+1, 0) -> left hand is North (0, -laneW)
    const [ex, ez] = indianLeftLaneOffset(1, 0, 2.35);
    expect(ex).toBeCloseTo(0, 4);
    expect(ez).toBeCloseTo(-2.35, 4);

    // Westbound (-1, 0) -> left hand is South (0, +laneW)
    const [wx, wz] = indianLeftLaneOffset(-1, 0, 2.35);
    expect(wx).toBeCloseTo(0, 4);
    expect(wz).toBeCloseTo(2.35, 4);

    // Northbound (0, -1) -> left hand is West (-laneW, 0)
    const [nx, nz] = indianLeftLaneOffset(0, -1, 2.35);
    expect(nx).toBeCloseTo(-2.35, 4);
    expect(nz).toBeCloseTo(0, 4);
  });

  it('includes cars, buses, campus vans, motorcycles, and EVs with headway collision avoidance', () => {
    const agents = buildExternalTrafficAgents();
    const kinds = new Set(agents.map((a) => a.kind));
    expect(kinds.has('car')).toBe(true);
    expect(kinds.has('bus')).toBe(true);
    expect(kinds.has('van')).toBe(true);
    expect(kinds.has('motorcycle')).toBe(true);
    expect(kinds.has('ev')).toBe(true);

    expect(sampleRoadHeadway(0.2, 0.205, 1000)).toBe(0);
    expect(sampleRoadHeadway(0.2, 0.211, 1000)).toBeLessThan(1);
    expect(sampleRoadHeadway(0.2, 0.4, 1000)).toBe(1);

    const before = agents.map((a) => ({ s: a.s, wheel: a.wheelAngle }));
    stepExternalTraffic(agents, 0.05, 1000);
    expect(agents.some((a, i) => a.s !== before[i].s && a.wheelAngle !== before[i].wheel)).toBe(true);
  });
});
