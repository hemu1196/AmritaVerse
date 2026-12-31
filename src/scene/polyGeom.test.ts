import { describe, expect, it } from 'vitest';
import {
  computeCourtyardHole, distanceToPolygonBoundary, interiorAnchor,
  interiorGridPoints, pointInsideWithMargin, polygonAreaM2, polygonEdges,
} from './polyGeom';

describe('polyGeom — polygon-faithful architecture helpers', () => {
  const rect = [
    { x: -10, z: -5 }, { x: 10, z: -5 }, { x: 10, z: 5 }, { x: -10, z: 5 },
  ];

  // L-shaped building with an empty courtyard corner (+x, +z)
  const lShape = [
    { x: 0, z: 0 }, { x: 30, z: 0 }, { x: 30, z: 10 },
    { x: 10, z: 10 }, { x: 10, z: 30 }, { x: 0, z: 30 },
  ];

  it('computes exact polygon area', () => {
    expect(polygonAreaM2(rect)).toBeCloseTo(200, 3);
    expect(polygonAreaM2(lShape)).toBeCloseTo(500, 3);
  });

  it('computes true outward normals for both CW and CCW winding', () => {
    for (const poly of [rect, [...rect].reverse()]) {
      const edges = polygonEdges(poly);
      expect(edges).toHaveLength(4);
      for (const e of edges) {
        const probe = { x: e.mid.x + e.nx * 0.5, z: e.mid.z + e.nz * 0.5 };
        expect(Math.hypot(e.nx, e.nz)).toBeCloseTo(1, 5);
        expect(distanceToPolygonBoundary(probe, poly)).toBeCloseTo(0.5, 2);
      }
    }
  });

  it('rejects solar/equipment points in the empty quadrant of an L-shaped block', () => {
    const pts = interiorGridPoints(lShape, 4, 4, 2, 0);
    expect(pts.length).toBeGreaterThan(5);
    for (const p of pts) {
      expect(pointInsideWithMargin(p, lShape, 1.99)).toBe(true);
      // Must NEVER fall inside empty courtyard corner (x>10 && z>10)
      expect(p.x > 10 && p.z > 10).toBe(false);
    }
  });

  it('finds a guaranteed interior anchor even for concave L-shapes', () => {
    const outsideCentroid = { x: 16, z: 16 };
    const anchor = interiorAnchor(lShape, outsideCentroid);
    expect(pointInsideWithMargin(anchor.point, lShape, 2)).toBe(true);
    expect(anchor.clearance).toBeGreaterThan(3);
  });

  it('punches a valid interior courtyard hole inside large square hostels', () => {
    const bigHostel = [
      { x: -34, z: -30 }, { x: 34, z: -30 }, { x: 34, z: 30 }, { x: -34, z: 30 },
    ];
    const court = computeCourtyardHole(bigHostel);
    expect(court).not.toBeNull();
    expect(court!.hole).toHaveLength(4);
    for (const c of court!.hole) {
      expect(pointInsideWithMargin(c, bigHostel, 7)).toBe(true);
    }
    expect(computeCourtyardHole(rect)).toBeNull();
    expect(computeCourtyardHole(lShape)).toBeNull();
  });
});
