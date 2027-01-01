import { describe, expect, it } from 'vitest';
import {
  COMPONENT_REGISTRY, lodLevel, orthoFrustum, seeded,
  smoothRoadPoints, terrainPatch, vegetationClear,
} from './structure';
import type { OsmData } from '../gis/osm';

describe('structural component registry', () => {
  it('registers reusable instanced/merged components', () => {
    const ids = COMPONENT_REGISTRY.map((c) => c.id);
    for (const id of ['window-unit', 'column', 'parapet', 'solar-array', 'entrance-canopy']) {
      expect(ids).toContain(id);
    }
    expect(COMPONENT_REGISTRY.every((c) => c.detail.length > 4)).toBe(true);
  });
});

describe('terrain patchwork', () => {
  it('is deterministic and produces all patch classes', () => {
    expect(terrainPatch(120, -340)).toBe(terrainPatch(120, -340));
    const seen = new Set<number>();
    for (let x = -900; x < 900; x += 37) {
      for (let z = -900; z < 900; z += 41) seen.add(terrainPatch(x, z));
    }
    expect(seen.size).toBe(4);
  });
  it('seeded rng is deterministic', () => {
    const a = seeded(42);
    const b = seeded(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
});

describe('road smoothing', () => {
  it('preserves endpoints exactly and adds curve points', () => {
    const pts = [
      { x: 0, z: 0 }, { x: 50, z: 8 }, { x: 100, z: 30 }, { x: 160, z: 34 },
    ];
    const out = smoothRoadPoints(pts);
    expect(out[0]).toEqual(pts[0]);
    expect(out[out.length - 1]).toEqual(pts[pts.length - 1]);
    expect(out.length).toBeGreaterThan(pts.length);
  });
  it('keeps sharp junction vertices', () => {
    const pts = [{ x: 0, z: 0 }, { x: 100, z: 0 }, { x: 100, z: 100 }];
    const out = smoothRoadPoints(pts);
    expect(out.some((p) => Math.abs(p.x - 100) < 6 && Math.abs(p.z) < 6)).toBe(true);
    expect(out[out.length - 1]).toEqual({ x: 100, z: 100 });
  });
});

describe('road fidelity', () => {
  it('limits visual spline drift from mapped segments to half a metre', () => {
    const points = [{ x: 0, z: 0 }, { x: 150, z: 0 }, { x: 155, z: 3 }, { x: 160, z: 7 }];
    const out = smoothRoadPoints(points);
    for (const p of out) {
      const distance = Math.min(...points.slice(1).map((b, i) => {
        const a = points[i], dx = b.x - a.x, dz = b.z - a.z;
        const t = Math.max(0, Math.min(1, ((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz)));
        return Math.hypot(p.x-a.x-dx*t,p.z-a.z-dz*t);
      }));
      expect(distance).toBeLessThanOrEqual(0.50001);
    }
  });
});

describe('vegetation clearance', () => {
  const data = {
    buildings: [{
      id: 'b1', name: 'Block', category: 'academic', height: 12,
      polygon: [
        { x: -20, z: -20 }, { x: 20, z: -20 }, { x: 20, z: 20 }, { x: -20, z: 20 },
      ],
      centroid: { x: 0, z: 0 },
      bbox: { minX: -20, minZ: -20, maxX: 20, maxZ: 20 },
      tags: {},
    }],
    roads: [{
      id: 'r1', name: null, width: 8, drivable: true,
      points: [{ x: -100, z: 60 }, { x: 100, z: 60 }], tags: {},
    }],
  } as unknown as OsmData;
  it('rejects inside buildings and on roads, accepts clear ground', () => {
    expect(vegetationClear(0, 0, data)).toBe(false);
    expect(vegetationClear(0, 61, data)).toBe(false);
    expect(vegetationClear(80, -60, data)).toBe(true);
  });
});

describe('camera helpers', () => {
  it('orthographic frustum scales with radius and aspect', () => {
    const f = orthoFrustum(500, 1.6);
    expect(f.top).toBeCloseTo(310);
    expect(f.right).toBeCloseTo(496);
    expect(f.left).toBe(-f.right);
  });
  it('lod levels by distance', () => {
    expect(lodLevel(100)).toBe('near');
    expect(lodLevel(700)).toBe('mid');
    expect(lodLevel(1400)).toBe('far');
  });
});
