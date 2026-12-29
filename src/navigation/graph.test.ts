import { describe, expect, it } from 'vitest';
import { PedestrianGraph, campusGraph, formatDistance, formatWalkTime } from './graph';

describe('PedestrianGraph Dijkstra', () => {
  // Fixture: A(0,0) - B(30,0) - C(30,40), plus a long direct A-C edge via D.
  const g = new PedestrianGraph(
    [
      { id: 'a', x: 0, z: 0 },
      { id: 'b', x: 30, z: 0 },
      { id: 'c', x: 30, z: 40 },
      { id: 'd', x: -60, z: 60 },
      { id: 'island', x: 500, z: 500 },
    ],
    [
      { a: 'a', b: 'b' },
      { a: 'b', b: 'c' },
      { a: 'a', b: 'd' },
      { a: 'd', b: 'c' },
    ],
  );

  it('finds the known shortest fixture route A->B->C = 70 m', () => {
    const r = g.route('a', 'c');
    expect(r).not.toBeNull();
    expect(r!.nodeIds).toEqual(['a', 'b', 'c']);
    expect(r!.distanceM).toBeCloseTo(70, 6);
    expect(r!.walkSeconds).toBeCloseTo(70 / 1.4, 6);
  });

  it('returns null for a disconnected destination (no straight line)', () => {
    expect(g.route('a', 'island')).toBeNull();
  });

  it('returns null for unknown nodes', () => {
    expect(g.route('a', 'nope')).toBeNull();
  });

  it('nearestNode snaps to the closest node', () => {
    expect(g.nearestNode(28, 3).id).toBe('b');
  });
});

describe('campus graph', () => {
  it('routes Library -> AB3 through the path network', () => {
    const r = campusGraph.routeBetweenPlaces('central-library', 'academic-block-3');
    expect(r).not.toBeNull();
    expect(r!.distanceM).toBeGreaterThan(50);
    expect(r!.points[0]).toEqual([0, 4]); // library entrance
    expect(r!.points[r!.points.length - 1]).toEqual([-35, 58]); // AB3 entrance
  });

  it('every registered place entrance is reachable from the library', () => {
    const ids = [
      'academic-block-1', 'academic-block-2', 'academic-block-3', 'school-of-business',
      'amriteshwari-hall', 'main-canteen', 'sports-ground', 'swimming-pool', 'library-garden',
    ];
    for (const id of ids) {
      expect(campusGraph.routeBetweenPlaces('central-library', id), id).not.toBeNull();
    }
  });

  it('same place route is zero distance', () => {
    const r = campusGraph.routeBetweenPlaces('central-library', 'central-library');
    expect(r!.distanceM).toBe(0);
  });

  it('unknown place returns null', () => {
    expect(campusGraph.routeBetweenPlaces('central-library', 'hostel')).toBeNull();
  });
});

describe('formatters', () => {
  it('formats distance and walk time', () => {
    expect(formatDistance(240)).toBe('240 m');
    expect(formatDistance(1250)).toBe('1.25 km');
    expect(formatWalkTime(42)).toBe('42 sec walk');
    expect(formatWalkTime(300)).toBe('~5 min walk');
  });
});
