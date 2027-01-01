import { describe, expect, it } from 'vitest';
import { THEMED_TOURS, encyclopediaFor } from './themed';
import { accessibilityCost, buildRoadGraph, routeOnRoads, type OsmRoad } from '../gis/osm';

describe('themed tours + encyclopedia', () => {
  it('ships first-day, parents, sports, cultural and food tours with stops', () => {
    expect(THEMED_TOURS.map((t) => t.id)).toEqual(['first-day', 'parents', 'sports', 'cultural', 'food']);
    for (const tour of THEMED_TOURS) expect(tour.stops.length).toBeGreaterThanOrEqual(3);
  });
  it('encyclopedia uses tagged floors, labels estimates, never invents interiors', () => {
    expect(encyclopediaFor({
      name: 'Mythreyi Bhavanam', category: 'hostel', tags: { 'building:levels': '5' },
    }).floors).toContain('5 floors (OSM');
    expect(encyclopediaFor({
      name: 'Academic Block III', category: 'academic', height: 24, heightSource: 'tag',
    }).floors).toContain('not verified');
    expect(encyclopediaFor({ name: 'Shed', category: 'other' }).whatsInside)
      .toContain('Not verified');
  });
});

describe('accessibility-preference routing', () => {
  const road = (id: string, highway: string, pts: [number, number][], tags = {}): OsmRoad => ({
    id, highway, tags, points: pts.map(([x, z]) => ({ x, z })),
    width: highway === 'path' ? 1.5 : 7, drivable: highway !== 'path', walkable: true,
  });
  // Direct narrow path (100 m) vs longer main-road detour (140 m).
  const roads = [
    road('path', 'path', [[0, 0], [100, 0]]),
    road('main1', 'residential', [[0, 0], [0, 20], [100, 20], [100, 0]]),
  ];
  it('cost model penalises narrow/steps/unpaved, prefers wheelchair=yes', () => {
    expect(accessibilityCost(roads[0])).toBeGreaterThan(accessibilityCost(roads[1]));
    expect(accessibilityCost(road('s', 'steps', [[0, 0], [1, 1]]))).toBeGreaterThan(3);
    expect(accessibilityCost(road('w', 'footway', [[0, 0], [1, 1]], { wheelchair: 'yes' })))
      .toBeLessThan(1);
  });
  it('preferAccessible takes the main road; default takes the shortcut', () => {
    const graph = buildRoadGraph(roads, 'walk');
    const plain = routeOnRoads(graph, { x: 0, z: 0 }, { x: 100, z: 0 }, 'walk');
    const pref = routeOnRoads(graph, { x: 0, z: 0 }, { x: 100, z: 0 }, 'walk',
      { preferAccessible: true });
    expect(plain).not.toBeNull();
    expect(pref).not.toBeNull();
    expect(plain!.distanceM).toBeLessThan(110);
    expect(pref!.distanceM).toBeGreaterThan(plain!.distanceM);
    expect(pref!.points.some(([, z]) => z > 15)).toBe(true);
  });
});
