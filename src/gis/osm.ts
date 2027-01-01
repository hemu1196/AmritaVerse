/**
 * Real campus geography from OpenStreetMap, fetched at runtime via the
 * Overpass API. OSM data is © OpenStreetMap contributors, licensed under the
 * Open Database License (ODbL) — attribution is shown in the UI wherever this
 * data is rendered. No Google Maps data or imagery is used anywhere.
 *
 * Everything in this module is pure/testable except fetchOsmCampus().
 * Coordinates are projected to local metres with src/gis/projection.ts
 * (X = east, Z = south, north = -Z) around CAMPUS_CENTRE.
 */
import { latLonToLocal, type LocalPoint } from './projection';

export const CAMPUS_CENTRE = { lat: 10.9036, lon: 76.8997 };
export const CAMPUS_BBOX = { south: 10.894, west: 76.888, north: 10.913, east: 76.908 };

export const OVERPASS_MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

export const OSM_ATTRIBUTION = '© OpenStreetMap contributors (ODbL)';

/** Publicly known hostel names — matched ONLY against real OSM names (incl. OSM spelling variants). */
export const KNOWN_HOSTELS = [
  'Adithi', 'Mythreyi', 'Maitheyi', 'Gargi', 'Savithri', 'Kashyapa', 'Yagnavalkya',
  'Agasthya', 'Agastya', 'Vasishta', 'Nachiketas', 'Sri Vyasa Maharshi', 'Vyasa Maharishi',
  'Gauthama', 'Gautama', 'Kapila', 'Bhrigu',
];

export type OsmCategory =
  | 'hostel' | 'academic' | 'library' | 'hall' | 'food' | 'sports'
  | 'health' | 'shop' | 'worship' | 'parking' | 'road' | 'other';

export const OSM_CATEGORIES: { id: OsmCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'All A–Z' },
  { id: 'hostel', label: 'Hostels' },
  { id: 'academic', label: 'Academic' },
  { id: 'library', label: 'Library' },
  { id: 'hall', label: 'Halls' },
  { id: 'food', label: 'Food' },
  { id: 'sports', label: 'Sports' },
  { id: 'health', label: 'Health' },
  { id: 'shop', label: 'Shops' },
  { id: 'worship', label: 'Worship' },
  { id: 'parking', label: 'Parking' },
  { id: 'road', label: 'Roads' },
  { id: 'other', label: 'Other' },
];

export type Tags = Record<string, string>;

export interface OsmBuilding {
  id: string;
  name?: string;
  category: OsmCategory;
  tags: Tags;
  polygon: LocalPoint[];
  centroid: LocalPoint;
  height: number;
  heightSource: 'tag' | 'levels' | 'estimated';
  bbox: { minX: number; maxX: number; minZ: number; maxZ: number };
}

export interface OsmRoad {
  id: string;
  name?: string;
  highway: string;
  tags: Tags;
  points: LocalPoint[];
  width: number;
  drivable: boolean;
  walkable: boolean;
}

export type AreaKind = 'green' | 'water' | 'parking' | 'sports' | 'other';

export interface OsmArea {
  id: string;
  name?: string;
  kind: AreaKind;
  tags: Tags;
  polygon: LocalPoint[];
  centroid: LocalPoint;
}

export interface OsmPlace {
  id: string;
  name: string;
  category: OsmCategory;
  x: number;
  z: number;
  tags: Tags;
  /** Feature this directory entry points at. */
  refId: string;
  source: 'building' | 'node' | 'area' | 'road';
}

export interface OsmRailway {
  id: string;
  name?: string;
  railway: string;
  points: LocalPoint[];
}

export type OsmSourceKind = 'live' | 'cache' | 'snapshot';

export interface OsmData {
  buildings: OsmBuilding[];
  roads: OsmRoad[];
  areas: OsmArea[];
  places: OsmPlace[];
  railways?: OsmRailway[];
  campusBoundary?: { id: string; polygon: LocalPoint[] };
  fetchedAt: string;
  endpoint: string;
  sourceKind?: OsmSourceKind;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

export function overpassQuery(bbox = CAMPUS_BBOX): string {
  const b = `${bbox.south},${bbox.west},${bbox.north},${bbox.east}`;
  return `[out:json][timeout:90];
(
  way["building"](${b});
  relation["building"](${b});
  way["highway"](${b});
  way["railway"](${b});
  way["leisure"](${b});
  way["landuse"](${b});
  way["natural"="water"](${b});
  way["amenity"](${b});
  node["amenity"](${b});
  node["leisure"](${b});
  node["tourism"](${b});
  node["shop"](${b});
);
out geom;`;
}

const CACHE_KEY = 'amritaverse-osm-v3';
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const SNAPSHOT_URL = 'geojson/amrita-osm-snapshot.json';

async function fetchWithTimeout(
  fetchImpl: typeof fetch,
  input: string,
  init: RequestInit | undefined,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fetch real OSM geometry: checks 24h localStorage cache, then tries Overpass
 * mirrors (with bounded timeout), then falls back to stale local cache (if any)
 * and finally the verified bundled OSM snapshot
 * (public/geojson/amrita-osm-snapshot.json, © OpenStreetMap contributors, ODbL).
 * Throws only when every source fails (caller shows schematic fallback).
 */
export async function fetchOsmCampus(
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 6_000,
): Promise<OsmData> {
  let staleCached: OsmData | null = null;
  try {
    const current = globalThis.localStorage?.getItem(CACHE_KEY);
    // Old cache is usable offline, but refresh it when online to obtain the mapped outline.
    const raw = current ?? globalThis.localStorage?.getItem('amritaverse-osm-v2');
    if (raw) {
      const cached = JSON.parse(raw) as { at: number; data: OsmData };
      if (cached?.data && Array.isArray(cached.data.buildings) && cached.data.buildings.length > 0) {
        if (current && Date.now() - cached.at < CACHE_TTL_MS) {
          return { ...cached.data, sourceKind: 'cache' };
        }
        staleCached = { ...cached.data, sourceKind: 'cache' };
      }
    }
  } catch { /* cache is best-effort */ }

  const query = overpassQuery();
  let lastError: unknown = null;
  for (const endpoint of OVERPASS_MIRRORS) {
    try {
      const res = await fetchWithTimeout(
        fetchImpl,
        endpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: `data=${encodeURIComponent(query)}`,
        },
        timeoutMs,
      );
      if (!res.ok) throw new Error(`Overpass ${endpoint} returned HTTP ${res.status}`);
      const json = (await res.json()) as OverpassResponse;
      if (!Array.isArray(json.elements) || json.elements.length === 0) {
        throw new Error(`Overpass ${endpoint} returned no elements`);
      }
      const data: OsmData = {
        ...parseOsm(json, endpoint, new Date().toISOString()),
        sourceKind: 'live',
      };
      if (data.buildings.length === 0) throw new Error('OSM response contained no buildings');
      try {
        globalThis.localStorage?.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), data }));
      } catch { /* quota — ignore */ }
      return data;
    } catch (err) {
      lastError = err;
    }
  }
  // If Overpass mirrors fail/timeout, reuse stale cached OSM data before static snapshot.
  if (staleCached) return staleCached;
  // Fallback to verified bundled OpenStreetMap snapshot (ODbL).
  try {
    const res = await fetchWithTimeout(fetchImpl, SNAPSHOT_URL, undefined, timeoutMs);
    if (res.ok) {
      const json = (await res.json()) as OverpassResponse;
      if (Array.isArray(json.elements) && json.elements.length > 0) {
        const stamped = json.osm3s?.timestamp_osm_base ?? '2026-12-30T07:23:09Z';
        return {
          ...parseOsm(json, 'Bundled OSM snapshot (ODbL)', stamped),
          sourceKind: 'snapshot',
        };
      }
    }
  } catch (err) {
    lastError = lastError ?? err;
  }
  throw lastError instanceof Error ? lastError : new Error('All Overpass mirrors failed');
}

// ------------------------------------------------------------------ parsing

export interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  tags?: Tags;
  geometry?: { lat: number; lon: number }[];
  members?: { type: string; ref: number; role: string; geometry?: { lat: number; lon: number }[] }[];
}

export interface OverpassResponse {
  elements: OverpassElement[];
  osm3s?: { timestamp_osm_base?: string };
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '');

export function isKnownHostelName(name: string): boolean {
  const n = norm(name);
  return KNOWN_HOSTELS.some((h) => n.includes(norm(h)));
}

export function classify(tags: Tags, name?: string): OsmCategory {
  const amenity = tags.amenity ?? '';
  const building = tags.building ?? '';
  const leisure = tags.leisure ?? '';
  const n = (name ?? '').toLowerCase();
  if (
    building === 'dormitory' || amenity === 'dormitory' ||
    n.includes('hostel') || n.includes('bhavanam') ||
    (name !== undefined && isKnownHostelName(name))
  ) return 'hostel';
  if (amenity === 'library' || n.includes('library')) return 'library';
  if (['restaurant', 'cafe', 'fast_food', 'food_court', 'canteen', 'bar'].includes(amenity) ||
      n.includes('canteen') || n.includes('mess') || n.includes('food court')) return 'food';
  if (['pitch', 'stadium', 'sports_centre', 'swimming_pool', 'track', 'sports_hall'].includes(leisure) ||
      building === 'sports_hall' || n.includes('stadium') || n.includes('swimming pool')) return 'sports';
  if (['hospital', 'clinic', 'pharmacy', 'doctors', 'dentist'].includes(amenity) ||
      building === 'hospital' || n.includes('hospital') || n.includes('dispensary')) return 'health';
  if (tags.shop || ['marketplace'].includes(amenity) || building === 'retail' || building === 'commercial') return 'shop';
  if (amenity === 'place_of_worship' || ['church', 'temple', 'mosque', 'chapel'].includes(building) ||
      n.includes('temple') || n.includes('mandir')) return 'worship';
  if (amenity === 'parking' || building === 'parking') return 'parking';
  if (['theatre', 'events_venue', 'conference_centre', 'cinema'].includes(amenity) ||
      n.includes('hall') || n.includes('auditorium')) return 'hall';
  if (
    ['university', 'school', 'college', 'kindergarten'].includes(building) ||
    ['university', 'school', 'college', 'research_institute'].includes(amenity) ||
    n.includes('academic block') || n.includes('school of') || n.includes('department') ||
    n.includes('block') || n.includes('laborator') || n.includes('centre') || n.includes('center')
  ) return 'academic';
  if (tags.highway) return 'road';
  return 'other';
}

export function buildingHeight(tags: Tags, category: OsmCategory): { height: number; source: OsmBuilding['heightSource'] } {
  const tagged = parseFloat(tags.height ?? '');
  if (Number.isFinite(tagged) && tagged > 0) {
    return { height: Math.min(80, Math.max(2.5, tagged)), source: 'tag' };
  }
  const levels = parseFloat(tags['building:levels'] ?? '');
  if (Number.isFinite(levels) && levels > 0) {
    return { height: Math.min(80, levels * 3.2 + 1), source: 'levels' };
  }
  const byType: Record<string, number> = {
    dormitory: 15, university: 16, school: 12, college: 14, apartments: 15,
    residential: 9, house: 7, detached: 7, industrial: 8, warehouse: 8,
    hospital: 14, church: 12, temple: 12, mosque: 12, sports_hall: 10,
    retail: 6, commercial: 9, office: 14, hotel: 15, civic: 10, public: 10,
    roof: 4, shed: 3.5, garage: 3.5, garages: 3.5, hut: 3.5, construction: 6,
  };
  const byCategory: Partial<Record<OsmCategory, number>> = {
    hostel: 15, academic: 15, library: 14, hall: 12, food: 6, health: 12, worship: 12,
  };
  return { height: byType[tags.building ?? ''] ?? byCategory[category] ?? 9, source: 'estimated' };
}

const ROAD_WIDTHS: Record<string, number> = {
  motorway: 14, trunk: 12, primary: 10, secondary: 9, tertiary: 8,
  unclassified: 7, residential: 6.5, living_street: 5.5, service: 4.5,
  track: 3.5, pedestrian: 4, footway: 2.2, path: 1.8, cycleway: 2.2,
  steps: 2, corridor: 2,
};
const NON_DRIVABLE = new Set(['footway', 'path', 'cycleway', 'steps', 'pedestrian', 'corridor', 'bridleway', 'construction', 'proposed']);
const NON_WALKABLE = new Set(['motorway', 'motorway_link', 'trunk', 'trunk_link']);

export function roadWidth(tags: Tags): number {
  const tagged = parseFloat(tags.width ?? '');
  if (Number.isFinite(tagged) && tagged > 0) return Math.min(24, tagged);
  const lanes = parseFloat(tags.lanes ?? '');
  if (Number.isFinite(lanes) && lanes > 0) return Math.min(24, lanes * 3.3 + 0.6);
  return ROAD_WIDTHS[tags.highway ?? ''] ?? 5;
}

function toLocal(geom: { lat: number; lon: number }[]): LocalPoint[] {
  return geom.map((p) => latLonToLocal(p, CAMPUS_CENTRE));
}

function centroidOf(points: LocalPoint[]): LocalPoint {
  // Area centroid for closed polygons; plain average fallback.
  let a = 0, cx = 0, cz = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const q = points[(i + 1) % points.length];
    const cross = p.x * q.z - q.x * p.z;
    a += cross;
    cx += (p.x + q.x) * cross;
    cz += (p.z + q.z) * cross;
  }
  if (Math.abs(a) < 1e-6) {
    const n = points.length || 1;
    return {
      x: points.reduce((s, p) => s + p.x, 0) / n,
      z: points.reduce((s, p) => s + p.z, 0) / n,
    };
  }
  return { x: cx / (3 * a), z: cz / (3 * a) };
}

function bboxOf(points: LocalPoint[]) {
  return {
    minX: Math.min(...points.map((p) => p.x)),
    maxX: Math.max(...points.map((p) => p.x)),
    minZ: Math.min(...points.map((p) => p.z)),
    maxZ: Math.max(...points.map((p) => p.z)),
  };
}

function areaKind(tags: Tags): AreaKind | null {
  if (tags.natural === 'water' || tags.leisure === 'swimming_pool') return 'water';
  if (tags.amenity === 'parking' || tags.landuse === 'parking') return 'parking';
  if (['pitch', 'track', 'stadium', 'sports_centre'].includes(tags.leisure ?? '')) return 'sports';
  if (
    ['park', 'garden', 'common', 'nature_reserve', 'recreation_ground'].includes(tags.leisure ?? '') ||
    ['grass', 'forest', 'meadow', 'recreation_ground', 'village_green', 'cemetery', 'orchard', 'farmland'].includes(tags.landuse ?? '') ||
    ['wood', 'scrub', 'grassland'].includes(tags.natural ?? '')
  ) return 'green';
  if (tags.landuse || tags.leisure) return 'other';
  return null;
}

export function parseOsm(
  json: OverpassResponse,
  endpoint = 'fixture',
  fetchedAt = new Date().toISOString(),
): OsmData {
  const buildings: OsmBuilding[] = [];
  const roads: OsmRoad[] = [];
  const areas: OsmArea[] = [];
  const places: OsmPlace[] = [];
  const railways: OsmRailway[] = [];
  let campusBoundary: OsmData["campusBoundary"];

  const addBuilding = (id: string, tags: Tags, polygon: LocalPoint[]) => {
    if (polygon.length < 3) return;
    // Drop duplicated closing point.
    const first = polygon[0];
    const last = polygon[polygon.length - 1];
    if (Math.hypot(first.x - last.x, first.z - last.z) < 0.01) polygon = polygon.slice(0, -1);
    if (polygon.length < 3) return;
    const name = tags.name || undefined;
    const category = classify(tags, name);
    const { height, source } = buildingHeight(tags, category);
    const centroid = centroidOf(polygon);
    buildings.push({
      id, name, category, tags, polygon, centroid, height,
      heightSource: source, bbox: bboxOf(polygon),
    });
    if (name) {
      places.push({ id: `place-${id}`, name, category, x: centroid.x, z: centroid.z, tags, refId: id, source: 'building' });
    }
  };

  for (const el of json.elements) {
    const tags = el.tags ?? {};
    if (el.type === 'node') {
      if (tags.name && el.lat !== undefined && el.lon !== undefined) {
        const p = latLonToLocal({ lat: el.lat, lon: el.lon }, CAMPUS_CENTRE);
        places.push({
          id: `place-node/${el.id}`, name: tags.name, category: classify(tags, tags.name),
          x: p.x, z: p.z, tags, refId: `node/${el.id}`, source: 'node',
        });
      }
      continue;
    }
    if (el.type === 'relation') {
      if (tags.building && el.members) {
        for (const m of el.members) {
          if (m.role === 'inner' || !m.geometry) continue;
          addBuilding(`relation/${el.id}`, tags, toLocal(m.geometry));
        }
      } else if (el.members && areaKind(tags)) {
        for (const m of el.members) {
          if (m.role === 'inner' || !m.geometry) continue;
          const polygon = toLocal(m.geometry);
          if (polygon.length >= 3) {
            areas.push({ id: `relation/${el.id}`, name: tags.name, kind: areaKind(tags)!, tags, polygon, centroid: centroidOf(polygon) });
          }
        }
      }
      continue;
    }
    // way
    if (!el.geometry || el.geometry.length < 2) continue;
    const points = toLocal(el.geometry);
    if (el.id === 128964693 && tags.amenity === "university" && points.length >= 4 &&
      Math.hypot(points[0].x - points[points.length - 1].x, points[0].z - points[points.length - 1].z) < 0.01) {
      campusBoundary = { id: "way/128964693", polygon: points.slice(0, -1) };
    }
    if (tags.building) {
      addBuilding(`way/${el.id}`, tags, points);
    } else if (tags.railway) {
      railways.push({
        id: `way/${el.id}`, name: tags.name || undefined, railway: tags.railway, points,
      });
    } else if (tags.highway) {
      const highway = tags.highway;
      roads.push({
        id: `way/${el.id}`, name: tags.name || undefined, highway, tags, points,
        width: roadWidth(tags),
        drivable: !NON_DRIVABLE.has(highway) && tags.motor_vehicle !== 'no' && tags.access !== 'private',
        walkable: !NON_WALKABLE.has(highway) && tags.foot !== 'no',
      });
      if (tags.name) {
        const c = centroidOf(points);
        places.push({
          id: `place-way/${el.id}`, name: tags.name, category: 'road',
          x: c.x, z: c.z, tags, refId: `way/${el.id}`, source: 'road',
        });
      }
    } else {
      const kind = areaKind(tags);
      if (kind && points.length >= 3) {
        const centroid = centroidOf(points);
        areas.push({ id: `way/${el.id}`, name: tags.name, kind, tags, polygon: points, centroid });
        if (tags.name) {
          places.push({
            id: `place-way/${el.id}`, name: tags.name,
            category: kind === 'sports' ? 'sports' : kind === 'parking' ? 'parking' : classify(tags, tags.name),
            x: centroid.x, z: centroid.z, tags, refId: `way/${el.id}`, source: 'area',
          });
        }
      } else if (tags.name && tags.amenity && points.length >= 3) {
        const centroid = centroidOf(points);
        places.push({
          id: `place-way/${el.id}`, name: tags.name, category: classify(tags, tags.name),
          x: centroid.x, z: centroid.z, tags, refId: `way/${el.id}`, source: 'area',
        });
      }
    }
  }

  // Dedupe directory: same name within 40 m (building + node duplicates).
  const deduped: OsmPlace[] = [];
  for (const p of places) {
    const dup = deduped.some(
      (q) => norm(q.name) === norm(p.name) && Math.hypot(q.x - p.x, q.z - p.z) < 40,
    );
    if (!dup) deduped.push(p);
  }
  deduped.sort((a, b) => a.name.localeCompare(b.name));

  const sw = latLonToLocal({ lat: CAMPUS_BBOX.south, lon: CAMPUS_BBOX.west }, CAMPUS_CENTRE);
  const ne = latLonToLocal({ lat: CAMPUS_BBOX.north, lon: CAMPUS_BBOX.east }, CAMPUS_CENTRE);
  return {
    buildings, roads, areas, places: deduped, railways, campusBoundary, fetchedAt, endpoint,
    bounds: { minX: sw.x, maxX: ne.x, minZ: ne.z, maxZ: sw.z },
  };
}

export function searchDirectory(
  places: OsmPlace[],
  query: string,
  category: OsmCategory | 'all' = 'all',
): OsmPlace[] {
  const q = norm(query.trim());
  return places.filter((p) => {
    if (category !== 'all' && p.category !== category) return false;
    if (!q) return true;
    return norm(p.name).includes(q) || norm(p.category).includes(q);
  });
}

// ------------------------------------------------------------------ geometry

export function pointInPolygon(p: LocalPoint, polygon: LocalPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];
    if (
      a.z > p.z !== b.z > p.z &&
      p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x
    ) inside = !inside;
  }
  return inside;
}

export function distanceToSegment(
  p: LocalPoint, a: LocalPoint, b: LocalPoint,
): { dist: number; point: LocalPoint; t: number } {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const lenSq = dx * dx + dz * dz;
  const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / lenSq));
  const point = { x: a.x + dx * t, z: a.z + dz * t };
  return { dist: Math.hypot(p.x - point.x, p.z - point.z), point, t };
}

/** Push a circle out of a polygon (walk/drive collision vs real footprints). */
export function resolveCirclePolygon(
  body: { x: number; z: number; radius: number },
  polygon: LocalPoint[],
): { x: number; z: number } {
  let nearest: { dist: number; point: LocalPoint } | null = null;
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    const r = distanceToSegment(body, a, b);
    if (!nearest || r.dist < nearest.dist) nearest = r;
  }
  if (!nearest) return { x: body.x, z: body.z };
  const inside = pointInPolygon(body, polygon);
  if (!inside && nearest.dist >= body.radius) return { x: body.x, z: body.z };
  const dx = body.x - nearest.point.x;
  const dz = body.z - nearest.point.z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-6) {
    // Centre exactly on an edge: push along +x by radius (rare, settles next frame).
    return { x: nearest.point.x + body.radius, z: body.z };
  }
  const sign = inside ? -1 : 1;
  const pushDist = inside ? nearest.dist + body.radius : body.radius - nearest.dist;
  return {
    x: body.x + (dx / d) * pushDist * sign,
    z: body.z + (dz / d) * pushDist * sign,
  };
}

export function resolvePolygonCollisions(
  body: { x: number; z: number; radius: number },
  buildings: OsmBuilding[],
  bounds: OsmData['bounds'],
): { x: number; z: number } {
  let { x, z } = body;
  for (let pass = 0; pass < 2; pass++) {
    for (const b of buildings) {
      if (
        x < b.bbox.minX - body.radius || x > b.bbox.maxX + body.radius ||
        z < b.bbox.minZ - body.radius || z > b.bbox.maxZ + body.radius
      ) continue;
      ({ x, z } = resolveCirclePolygon({ x, z, radius: body.radius }, b.polygon));
    }
  }
  x = Math.max(bounds.minX + body.radius, Math.min(bounds.maxX - body.radius, x));
  z = Math.max(bounds.minZ + body.radius, Math.min(bounds.maxZ - body.radius, z));
  return { x, z };
}

export function nearestRoadPoint(
  p: LocalPoint, roads: OsmRoad[], drivableOnly = false,
): { point: LocalPoint; dist: number; road: OsmRoad } | null {
  let best: { point: LocalPoint; dist: number; road: OsmRoad } | null = null;
  for (const road of roads) {
    if (drivableOnly && !road.drivable) continue;
    for (let i = 0; i < road.points.length - 1; i++) {
      const r = distanceToSegment(p, road.points[i], road.points[i + 1]);
      if (!best || r.dist < best.dist) best = { point: r.point, dist: r.dist, road };
    }
  }
  return best;
}

// ------------------------------------------------------------------ routing

export type RouteMode = 'walk' | 'drive';

export interface OsmRoute {
  points: [number, number][];
  distanceM: number;
  seconds: number;
  mode: RouteMode;
}

interface Seg { a: LocalPoint; b: LocalPoint; road: OsmRoad }

function segmentIntersection(s: Seg, t: Seg): LocalPoint | null {
  const d1x = s.b.x - s.a.x, d1z = s.b.z - s.a.z;
  const d2x = t.b.x - t.a.x, d2z = t.b.z - t.a.z;
  const denom = d1x * d2z - d1z * d2x;
  if (Math.abs(denom) < 1e-9) return null;
  const u = ((t.a.x - s.a.x) * d2z - (t.a.z - s.a.z) * d2x) / denom;
  const v = ((t.a.x - s.a.x) * d1z - (t.a.z - s.a.z) * d1x) / denom;
  if (u < -1e-6 || u > 1 + 1e-6 || v < -1e-6 || v > 1 + 1e-6) return null;
  return { x: s.a.x + d1x * Math.max(0, Math.min(1, u)), z: s.a.z + d1z * Math.max(0, Math.min(1, u)) };
}

export interface RoadGraph {
  nodes: LocalPoint[];
  adjacency: Map<number, { to: number; dist: number; speed: number; cost: number }[]>;
  /** Directed edges, for snapping route endpoints onto segments. */
  edges: { a: number; b: number; dist: number; speed: number; cost: number }[];
}

/**
 * Accessibility cost multiplier per metre (3.0): main/paved roads are
 * preferred, narrow/unknown paths penalised. This is a preference over
 * public OSM tags only — step-free status is NOT verified, and the UI
 * labels it unknown. Exported for tests.
 */
export function accessibilityCost(road: OsmRoad): number {
  const surface = (road.tags.surface ?? '').toLowerCase();
  if (['unpaved','gravel','dirt','grass','sand','ground'].includes(surface)) return 2.6;
  if (road.tags.wheelchair === 'yes') return 0.85;
  if (road.tags.wheelchair === 'no') return 3;
  switch (road.highway) {
    case 'primary': case 'secondary': case 'tertiary': return 1;
    case 'residential': case 'unclassified': case 'living_street': return 1.12;
    case 'service': return 1.3;
    case 'footway': case 'path': case 'pedestrian': return road.width >= 2.5 ? 1.35 : 1.8;
    case 'steps': return 6;
    case 'track': return 2.4;
    default: return 1.5;
  }
}

const DRIVE_SPEED: Record<string, number> = {
  motorway: 22, trunk: 19, primary: 14, secondary: 11, tertiary: 9,
  unclassified: 8, residential: 7, living_street: 4, service: 4.5, track: 3.5,
};

/**
 * Build a routable graph from real highway ways. Ways that cross without a
 * shared OSM node are split at their geometric intersection, so junctions
 * work even where mapping is imperfect.
 */
export function buildRoadGraph(roads: OsmRoad[], mode: RouteMode): RoadGraph {
  const usable = roads.filter((r) => (mode === 'drive' ? r.drivable : r.walkable));
  const segs: Seg[] = [];
  for (const road of usable) {
    for (let i = 0; i < road.points.length - 1; i++) {
      if (Math.hypot(road.points[i + 1].x - road.points[i].x, road.points[i + 1].z - road.points[i].z) > 0.05) {
        segs.push({ a: road.points[i], b: road.points[i + 1], road });
      }
    }
  }
  // Split points per segment (endpoints + intersections), via spatial grid.
  const splits: LocalPoint[][] = segs.map((s) => [s.a, s.b]);
  const CELL = 60;
  const grid = new Map<string, number[]>();
  segs.forEach((s, i) => {
    const minX = Math.floor(Math.min(s.a.x, s.b.x) / CELL);
    const maxX = Math.floor(Math.max(s.a.x, s.b.x) / CELL);
    const minZ = Math.floor(Math.min(s.a.z, s.b.z) / CELL);
    const maxZ = Math.floor(Math.max(s.a.z, s.b.z) / CELL);
    for (let gx = minX; gx <= maxX; gx++) {
      for (let gz = minZ; gz <= maxZ; gz++) {
        const key = `${gx},${gz}`;
        const arr = grid.get(key) ?? [];
        arr.push(i);
        grid.set(key, arr);
      }
    }
  });
  const checked = new Set<string>();
  for (const idxs of grid.values()) {
    for (let i = 0; i < idxs.length; i++) {
      for (let j = i + 1; j < idxs.length; j++) {
        const a = idxs[i], b = idxs[j];
        const key = a < b ? `${a}-${b}` : `${b}-${a}`;
        if (checked.has(key)) continue;
        checked.add(key);
        const hit = segmentIntersection(segs[a], segs[b]);
        if (hit) {
          splits[a].push(hit);
          splits[b].push(hit);
        }
      }
    }
  }

  const nodes: LocalPoint[] = [];
  const nodeIndex = new Map<string, number>();
  const adjacency = new Map<number, { to: number; dist: number; speed: number; cost: number }[]>();
  const edges: RoadGraph['edges'] = [];
  const nodeFor = (p: LocalPoint): number => {
    const key = `${Math.round(p.x * 2)},${Math.round(p.z * 2)}`; // 0.5 m snap
    let idx = nodeIndex.get(key);
    if (idx === undefined) {
      idx = nodes.length;
      nodes.push(p);
      nodeIndex.set(key, idx);
      adjacency.set(idx, []);
    }
    return idx;
  };

  segs.forEach((seg, i) => {
    const dx = seg.b.x - seg.a.x;
    const dz = seg.b.z - seg.a.z;
    const lenSq = dx * dx + dz * dz;
    const ordered = [...splits[i]].sort(
      (p, q) => ((p.x - seg.a.x) * dx + (p.z - seg.a.z) * dz) / lenSq -
                 ((q.x - seg.a.x) * dx + (q.z - seg.a.z) * dz) / lenSq,
    );
    const speed = mode === 'walk' ? 1.4 : DRIVE_SPEED[seg.road.highway] ?? 7;
    const cost = accessibilityCost(seg.road);
    const oneway = mode === 'drive' && (seg.road.tags.oneway === 'yes' || seg.road.tags.oneway === '1');
    const reverseOneway = mode === 'drive' && seg.road.tags.oneway === '-1';
    for (let k = 0; k < ordered.length - 1; k++) {
      const from = nodeFor(ordered[k]);
      const to = nodeFor(ordered[k + 1]);
      if (from === to) continue;
      const dist = Math.hypot(nodes[to].x - nodes[from].x, nodes[to].z - nodes[from].z);
      if (!reverseOneway) { adjacency.get(from)!.push({ to, dist, speed, cost }); edges.push({ a: from, b: to, dist, speed, cost }); }
      if (!oneway) { adjacency.get(to)!.push({ to: from, dist, speed, cost }); edges.push({ a: to, b: from, dist, speed, cost }); }
    }
  });
  return { nodes, adjacency, edges };
}

/** Dijkstra over the real road graph. Null = genuinely no connected route. */
export interface RouteOptions {
  /** Prefer main/paved paths (accessibility preference; step-free unverified). */
  preferAccessible?: boolean;
}

export function routeOnRoads(
  graph: RoadGraph,
  from: LocalPoint,
  to: LocalPoint,
  mode: RouteMode,
  opts: RouteOptions = {},
): OsmRoute | null {
  if (graph.nodes.length === 0 || graph.edges.length === 0) return null;

  // Snap endpoints onto the nearest road SEGMENT (virtual nodes), so routes
  // start/end at the true nearest point on a road, not a distant vertex.
  const nodes = [...graph.nodes];
  const adjacency = new Map<number, { to: number; dist: number; speed: number; cost: number }[]>();
  for (const [k, v] of graph.adjacency) adjacency.set(k, [...v]);
  const snap = (p: LocalPoint, isStart: boolean): { idx: number; spur: number } => {
    let best: { a: number; b: number; dist: number; speed: number; cost: number; point: LocalPoint; t: number } | null = null;
    for (const e of graph.edges) {
      const r = distanceToSegment(p, graph.nodes[e.a], graph.nodes[e.b]);
      if (!best || r.dist < best.dist) best = { ...e, dist: r.dist, point: r.point, t: r.t };
    }
    const idx = nodes.length;
    nodes.push(best!.point);
    adjacency.set(idx, []);
    const segLen = Math.hypot(
      graph.nodes[best!.b].x - graph.nodes[best!.a].x,
      graph.nodes[best!.b].z - graph.nodes[best!.a].z,
    );
    if (isStart) {
      // Can leave toward b always; toward a only if that direction exists.
      adjacency.get(idx)!.push({ to: best!.b, dist: segLen * (1 - best!.t), speed: best!.speed, cost: best!.cost });
      if (graph.edges.some((e) => e.a === best!.b && e.b === best!.a)) {
        adjacency.get(idx)!.push({ to: best!.a, dist: segLen * best!.t, speed: best!.speed, cost: best!.cost });
      }
    } else {
      adjacency.get(best!.a)!.push({ to: idx, dist: segLen * best!.t, speed: best!.speed, cost: best!.cost });
      if (graph.edges.some((e) => e.a === best!.b && e.b === best!.a)) {
        adjacency.get(best!.b)!.push({ to: idx, dist: segLen * (1 - best!.t), speed: best!.speed, cost: best!.cost });
      }
    }
    return { idx, spur: best!.dist };
  };
  const start = snap(from, true);
  const goal = snap(to, false);

  const dist = new Float64Array(nodes.length).fill(Infinity); // weighted cost
  const realDist = new Float64Array(nodes.length).fill(Infinity);
  const time = new Float64Array(nodes.length).fill(Infinity);
  const prev = new Int32Array(nodes.length).fill(-1);
  const done = new Uint8Array(nodes.length);
  dist[start.idx] = 0;
  realDist[start.idx] = 0;
  time[start.idx] = 0;
  const heap: [number, number][] = [[0, start.idx]];
  const push = (d: number, i: number) => {
    heap.push([d, i]);
    let c = heap.length - 1;
    while (c > 0) {
      const parent = (c - 1) >> 1;
      if (heap[parent][0] <= heap[c][0]) break;
      [heap[parent], heap[c]] = [heap[c], heap[parent]];
      c = parent;
    }
  };
  const pop = (): [number, number] | undefined => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let c = 0;
      for (;;) {
        const l = 2 * c + 1, r = l + 1;
        let smallest = c;
        if (l < heap.length && heap[l][0] < heap[smallest][0]) smallest = l;
        if (r < heap.length && heap[r][0] < heap[smallest][0]) smallest = r;
        if (smallest === c) break;
        [heap[smallest], heap[c]] = [heap[c], heap[smallest]];
        c = smallest;
      }
    }
    return top;
  };

  while (heap.length) {
    const entry = pop()!;
    const u = entry[1];
    if (done[u]) continue;
    done[u] = 1;
    if (u === goal.idx) break;
    for (const e of adjacency.get(u) ?? []) {
      const alt = dist[u] + e.dist * (opts.preferAccessible ? e.cost : 1);
      if (alt < dist[e.to]) {
        dist[e.to] = alt;
        realDist[e.to] = realDist[u] + e.dist;
        time[e.to] = time[u] + e.dist / e.speed;
        prev[e.to] = u;
        push(alt, e.to);
      }
    }
  }
  if (!Number.isFinite(dist[goal.idx])) return null;

  const idxPath: number[] = [goal.idx];
  let cur = goal.idx;
  while (cur !== start.idx) {
    cur = prev[cur];
    if (cur < 0) return null;
    idxPath.unshift(cur);
  }
  const points: [number, number][] = [
    [from.x, from.z],
    ...idxPath.map((i) => [nodes[i].x, nodes[i].z] as [number, number]),
    [to.x, to.z],
  ];
  const spurSpeed = mode === 'walk' ? 1.4 : 4;
  return {
    points,
    distanceM: realDist[goal.idx] + start.spur + goal.spur,
    seconds: time[goal.idx] + (start.spur + goal.spur) / spurSpeed,
    mode,
  };
}

export function formatRouteTime(seconds: number, mode: RouteMode): string {
  const min = Math.max(1, Math.round(seconds / 60));
  return mode === 'walk' ? `~${min} min walk` : `~${min} min drive`;
}
