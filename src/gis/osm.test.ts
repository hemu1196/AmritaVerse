import { describe, expect, it } from 'vitest';
import { localToLatLon } from './projection';
import {
  CAMPUS_CENTRE, buildRoadGraph, buildingHeight, classify, fetchOsmCampus, overpassQuery,
  parseOsm, pointInPolygon, resolveCirclePolygon, roadWidth, routeOnRoads,
  searchDirectory, type OverpassResponse,
} from './osm';

/** Synthetic OSM fixture: geometry authored in local metres, converted to lat/lon. */
const ll = (x: number, z: number) => localToLatLon({ x, z }, CAMPUS_CENTRE);
const rect = (cx: number, cz: number, w: number, d: number) => [
  ll(cx - w / 2, cz - d / 2), ll(cx + w / 2, cz - d / 2),
  ll(cx + w / 2, cz + d / 2), ll(cx - w / 2, cz + d / 2),
  ll(cx - w / 2, cz - d / 2),
];

const fixture: OverpassResponse = {
  elements: [
    { // hostel with levels
      type: 'way', id: 1,
      tags: { building: 'dormitory', name: 'Mythreyi Bhavanam', 'building:levels': '5' },
      geometry: rect(-100, -50, 60, 20),
    },
    { // academic block with tagged height
      type: 'way', id: 2,
      tags: { building: 'university', name: 'Academic Block III', height: '24' },
      geometry: rect(100, -50, 80, 30),
    },
    { // unnamed shed, estimated height
      type: 'way', id: 3, tags: { building: 'shed' }, geometry: rect(0, 80, 10, 8),
    },
    { // east-west main road through z=0
      type: 'way', id: 10,
      tags: { highway: 'tertiary', name: 'Campus Main Road', lanes: '2' },
      geometry: [ll(-200, 0), ll(0, 0), ll(200, 0)],
    },
    { // north-south road crossing at (0,0) WITHOUT a shared node (offset vertices)
      type: 'way', id: 11,
      tags: { highway: 'residential' },
      geometry: [ll(0, -150), ll(0, -40), ll(0, 60), ll(0, 150)],
    },
    { // footway shortcut that driving must not use
      type: 'way', id: 12,
      tags: { highway: 'footway' },
      geometry: [ll(-200, 0), ll(-100, -50), ll(100, -50), ll(200, 0)],
    },
    { // green area + pool
      type: 'way', id: 20, tags: { leisure: 'park', name: 'Library Garden' },
      geometry: rect(0, 120, 90, 40),
    },
    {
      type: 'way', id: 21, tags: { leisure: 'swimming_pool', name: 'Swimming Pool' },
      geometry: rect(160, 90, 50, 25),
    },
    { // named canteen node
      type: 'node', id: 30, ...ll(60, 40),
      tags: { amenity: 'restaurant', name: 'Main Canteen' },
    },
    { // duplicate node for the hostel (dedupe check)
      type: 'node', id: 31, ...ll(-98, -48),
      tags: { amenity: 'dormitory', name: 'Mythreyi Bhavanam' },
    },
  ],
};

describe('overpass query', () => {
  it('targets the campus bbox and requests geometry', () => {
    const q = overpassQuery();
    expect(q).toContain('10.894,76.888,10.913,76.908');
    expect(q).toContain('way["building"]');
    expect(q).toContain('way["highway"]');
    expect(q).toContain('out geom');
  });
});

describe('parseOsm', () => {
  const data = parseOsm(fixture, 'fixture', '2026-12-24T00:00:00Z');

  it('parses buildings, roads, areas and a deduped A-Z directory', () => {
    expect(data.buildings).toHaveLength(3);
    expect(data.roads).toHaveLength(3);
    expect(data.areas).toHaveLength(2);
    const names = data.places.map((p) => p.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
    expect(names.filter((n) => n === 'Mythreyi Bhavanam')).toHaveLength(1);
    expect(names).toContain('Campus Main Road');
    expect(names).toContain('Main Canteen');
  });

  it('projects geometry to local metres around the centre', () => {
    const hostel = data.buildings.find((b) => b.name === 'Mythreyi Bhavanam')!;
    expect(hostel.centroid.x).toBeCloseTo(-100, 0);
    expect(hostel.centroid.z).toBeCloseTo(-50, 0);
    expect(hostel.polygon).toHaveLength(4); // closing point dropped
  });

  it('classifies hostels first-class, incl. known-name matching', () => {
    expect(data.places.find((p) => p.name === 'Mythreyi Bhavanam')?.category).toBe('hostel');
    expect(classify({ building: 'yes' }, 'Gauthama Bhavanam')).toBe('hostel');
    expect(classify({ building: 'yes' }, 'Kapila Hostel')).toBe('hostel');
    expect(classify({ building: 'university' }, 'Academic Block I')).toBe('academic');
    expect(classify({ amenity: 'restaurant' }, 'Main Canteen')).toBe('food');
    const hostels = searchDirectory(data.places, '', 'hostel');
    expect(hostels.map((h) => h.name)).toEqual(['Mythreyi Bhavanam']);
  });

  it('derives height from tag, then levels, then estimate', () => {
    const byName = (n: string) => data.buildings.find((b) => b.name === n)!;
    expect(byName('Academic Block III')).toMatchObject({ height: 24, heightSource: 'tag' });
    expect(byName('Mythreyi Bhavanam').height).toBeCloseTo(5 * 3.2 + 1);
    expect(byName('Mythreyi Bhavanam').heightSource).toBe('levels');
    const shed = data.buildings.find((b) => !b.name)!;
    expect(shed).toMatchObject({ height: 3.5, heightSource: 'estimated' });
    expect(buildingHeight({ 'building:levels': '3' }, 'academic').height).toBeCloseTo(10.6);
  });

  it('sizes roads by lanes/class and flags drivability', () => {
    const main = data.roads.find((r) => r.name === 'Campus Main Road')!;
    expect(main.width).toBeCloseTo(2 * 3.3 + 0.6);
    expect(main.drivable).toBe(true);
    const foot = data.roads.find((r) => r.highway === 'footway')!;
    expect(foot.drivable).toBe(false);
    expect(foot.walkable).toBe(true);
    expect(roadWidth({ highway: 'primary' })).toBe(10);
    expect(roadWidth({ highway: 'path' })).toBe(1.8);
  });
});

describe('real-road routing', () => {
  const data = parseOsm(fixture);

  it('routes through a crossing that has no shared OSM node', () => {
    const graph = buildRoadGraph(data.roads, 'drive');
    const route = routeOnRoads(graph, { x: -190, z: 2 }, { x: 2, z: -140 }, 'drive');
    expect(route).not.toBeNull();
    // ~190 m east along main road + ~140 m north, plus small spurs.
    expect(route!.distanceM).toBeGreaterThan(320);
    expect(route!.distanceM).toBeLessThan(360);
    expect(route!.seconds).toBeGreaterThan(0);
  });

  it('drive mode excludes footways, walk mode may use them', () => {
    const from = { x: -195, z: 0 };
    const to = { x: 195, z: 0 };
    const drive = routeOnRoads(buildRoadGraph(data.roads, 'drive'), from, to, 'drive')!;
    expect(drive.distanceM).toBeCloseTo(390, -1); // straight main road
    const walk = routeOnRoads(buildRoadGraph(data.roads, 'walk'), from, to, 'walk')!;
    expect(walk.distanceM).toBeLessThanOrEqual(drive.distanceM + 1);
    expect(walk.seconds).toBeGreaterThan(drive.seconds);
  });

  it('returns null for a disconnected destination', () => {
    const isolated = parseOsm({
      elements: [
        { type: 'way', id: 1, tags: { highway: 'residential' }, geometry: [ll(-100, 0), ll(0, 0)] },
        { type: 'way', id: 2, tags: { highway: 'residential' }, geometry: [ll(500, 500), ll(600, 500)] },
      ],
    });
    const route = routeOnRoads(buildRoadGraph(isolated.roads, 'walk'), { x: -90, z: 0 }, { x: 590, z: 500 }, 'walk');
    expect(route).toBeNull();
  });
});

describe('polygon geometry', () => {
  const square = [
    { x: -10, z: -10 }, { x: 10, z: -10 }, { x: 10, z: 10 }, { x: -10, z: 10 },
  ];
  it('point-in-polygon', () => {
    expect(pointInPolygon({ x: 0, z: 0 }, square)).toBe(true);
    expect(pointInPolygon({ x: 20, z: 0 }, square)).toBe(false);
    expect(pointInPolygon({ x: -11, z: 5 }, square)).toBe(false);
  });
  it('pushes a circle out of a footprint, incl. from inside', () => {
    const near = resolveCirclePolygon({ x: 10.2, z: 0, radius: 0.5 }, square);
    expect(near.x).toBeCloseTo(10.5);
    const inside = resolveCirclePolygon({ x: 8, z: 0, radius: 0.5 }, square);
    expect(inside.x).toBeCloseTo(10.5);
    const far = resolveCirclePolygon({ x: 30, z: 0, radius: 0.5 }, square);
    expect(far).toEqual({ x: 30, z: 0 });
  });
});

describe('fetchOsmCampus cache & fallback resilience', () => {
  const makeStorage = () => {
    const store = new Map<string, string>();
    return {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
      removeItem: (k: string) => { store.delete(k); },
      clear: () => store.clear(),
    } as Storage;
  };

  it('tags live Overpass fetch as sourceKind=live and subsequent fresh read as cache', async () => {
    const orig = globalThis.localStorage;
    Object.defineProperty(globalThis, 'localStorage', { value: makeStorage(), configurable: true });
    try {
      const mockFetch = async () => new Response(JSON.stringify(fixture), { status: 200 });
      const live = await fetchOsmCampus(mockFetch as typeof fetch, 2000);
      expect(live.sourceKind).toBe('live');
      expect(live.buildings.length).toBeGreaterThan(0);

      const cached = await fetchOsmCampus(async () => { throw new Error('should not call network'); }, 2000);
      expect(cached.sourceKind).toBe('cache');
      expect(cached.buildings.length).toBe(live.buildings.length);
    } finally {
      Object.defineProperty(globalThis, 'localStorage', { value: orig, configurable: true });
    }
  });

  it('falls back to stale localStorage cache before snapshot when Overpass mirrors fail', async () => {
    const orig = globalThis.localStorage;
    const storage = makeStorage();
    const staleData = parseOsm(fixture, 'https://overpass-api.de/api/interpreter', '2025-01-01T00:00:00Z');
    storage.setItem('amritaverse-osm-v2', JSON.stringify({ at: 1, data: staleData }));
    Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
    try {
      const data = await fetchOsmCampus(async () => new Response('gateway timeout', { status: 504 }), 200);
      expect(data.sourceKind).toBe('cache');
      expect(data.buildings.length).toBe(staleData.buildings.length);
    } finally {
      Object.defineProperty(globalThis, 'localStorage', { value: orig, configurable: true });
    }
  });

  it('falls back to bundled OSM snapshot marked sourceKind=snapshot when mirrors fail and no cache exists', async () => {
    const orig = globalThis.localStorage;
    Object.defineProperty(globalThis, 'localStorage', { value: makeStorage(), configurable: true });
    try {
      const mockFetch = async (input: RequestInfo | URL) => {
        if (String(input).includes('amrita-osm-snapshot.json')) {
          return new Response(JSON.stringify(fixture), { status: 200 });
        }
        return new Response('down', { status: 504 });
      };
      const data = await fetchOsmCampus(mockFetch as typeof fetch, 200);
      expect(data.sourceKind).toBe('snapshot');
      expect(data.endpoint).toContain('snapshot');
    } finally {
      Object.defineProperty(globalThis, 'localStorage', { value: orig, configurable: true });
    }
  });
});

describe('mapped campus boundary', () => {
  it('preserves a closed university way without duplicate closure', () => {
    const data=parseOsm({elements:[{type:'way',id:128964693,tags:{amenity:'university',name:'Amrita Vishwa Vidyapeetham'},geometry:rect(0,0,100,200)}]});
    expect(data.campusBoundary?.polygon).toHaveLength(4);
    expect(data.campusBoundary?.id).toBe('way/128964693');
  });
  it('does not invent a boundary when the mapped way is missing',()=>{
    expect(parseOsm(fixture).campusBoundary).toBeUndefined();
  });
});
