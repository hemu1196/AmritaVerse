/**
 * Exact polygon-faithful geometry helpers for architectural reconstruction.
 * Keeps parapets, floor bands, recessed windows, solar panels, domes, and
 * entrance porticos strictly aligned with real OpenStreetMap building
 * footprints (including concave, L-shaped, U-shaped, and courtyard blocks
 * like AB 1, AB 2, and Central Library).
 *
 * Coordinate convention: X = east, Y = up, Z = south (north = -Z).
 */
import type { LocalPoint } from '../gis/projection';
import { nearestRoadPoint, pointInPolygon, type OsmRoad } from '../gis/osm';

export interface PolyEdge {
  a: LocalPoint;
  b: LocalPoint;
  mid: LocalPoint;
  /** Unit tangent along a -> b. */
  tx: number;
  tz: number;
  /** Unit outward normal in XZ plane. */
  nx: number;
  nz: number;
  length: number;
  /** Yaw rotation (radians) so a local +Z face aligns with the outward normal. */
  rotY: number;
}

/** Twice the signed area in XZ (positive = CCW when viewed from +Y? note Y-up XZ is mirrored). */
export function signedAreaXZ(polygon: LocalPoint[]): number {
  let sum = 0;
  for (let i = 0; i < polygon.length; i++) {
    const p = polygon[i];
    const q = polygon[(i + 1) % polygon.length];
    sum += p.x * q.z - q.x * p.z;
  }
  return sum;
}

/** Return the polygon's edges with guaranteed OUTWARD unit normals. */
export function polygonEdges(polygon: LocalPoint[]): PolyEdge[] {
  const area = signedAreaXZ(polygon);
  // Test normal orientation using a tiny offset on the longest edge so even
  // concave footprints always get true exterior normals.
  let flip = area < 0 ? -1 : 1;
  let longest = 0;
  let testIdx = 0;
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len > longest) { longest = len; testIdx = i; }
  }
  if (longest > 0.2) {
    const a = polygon[testIdx];
    const b = polygon[(testIdx + 1) % polygon.length];
    const tx = (b.x - a.x) / longest;
    const tz = (b.z - a.z) / longest;
    const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    const nx = -tz * flip;
    const nz = tx * flip;
    const probe = { x: mid.x + nx * 0.25, z: mid.z + nz * 0.25 };
    if (pointInPolygon(probe, polygon)) flip = -flip;
  }

  const edges: PolyEdge[] = [];
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const length = Math.hypot(dx, dz);
    if (length < 0.15) continue;
    const tx = dx / length;
    const tz = dz / length;
    const nx = -tz * flip;
    const nz = tx * flip;
    edges.push({
      a, b,
      mid: { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 },
      tx, tz, nx, nz, length,
      rotY: Math.atan2(nx, nz),
    });
  }
  return edges;
}

/** True polygon area in m². */
export function polygonAreaM2(polygon: LocalPoint[]): number {
  return Math.abs(signedAreaXZ(polygon)) * 0.5;
}

/** Minimum distance from point p to the polygon boundary edges. */
export function distanceToPolygonBoundary(p: LocalPoint, polygon: LocalPoint[]): number {
  let best = Infinity;
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const lenSq = dx * dx + dz * dz;
    const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / lenSq));
    const d = Math.hypot(p.x - (a.x + dx * t), p.z - (a.z + dz * t));
    if (d < best) best = d;
  }
  return best;
}

/** Check that a point is strictly inside the polygon with at least `margin` clearance from every edge. */
export function pointInsideWithMargin(p: LocalPoint, polygon: LocalPoint[], margin: number): boolean {
  if (!pointInPolygon(p, polygon)) return false;
  return distanceToPolygonBoundary(p, polygon) >= margin;
}

/**
 * Find a guaranteed interior point (approximated pole of inaccessibility) by
 * sampling a grid over the polygon bounding box. Falls back to centroid.
 */
export function interiorAnchor(
  polygon: LocalPoint[],
  centroid: LocalPoint,
  steps = 12,
): { point: LocalPoint; clearance: number } {
  if (pointInPolygon(centroid, polygon)) {
    const cClear = distanceToPolygonBoundary(centroid, polygon);
    if (cClear >= 4) return { point: centroid, clearance: cClear };
  }
  const minX = Math.min(...polygon.map((p) => p.x));
  const maxX = Math.max(...polygon.map((p) => p.x));
  const minZ = Math.min(...polygon.map((p) => p.z));
  const maxZ = Math.max(...polygon.map((p) => p.z));
  let best = centroid;
  let bestClear = pointInPolygon(centroid, polygon) ? distanceToPolygonBoundary(centroid, polygon) : -1;
  for (let ix = 1; ix < steps; ix++) {
    for (let iz = 1; iz < steps; iz++) {
      const p = {
        x: minX + ((maxX - minX) * ix) / steps,
        z: minZ + ((maxZ - minZ) * iz) / steps,
      };
      if (!pointInPolygon(p, polygon)) continue;
      const d = distanceToPolygonBoundary(p, polygon);
      if (d > bestClear) {
        bestClear = d;
        best = p;
      }
    }
  }
  return { point: best, clearance: Math.max(0, bestClear) };
}

/**
 * Choose the best exterior edge to host the building's entrance portico:
 * prefers long edges whose outward normal points toward the nearest drivable road.
 */
export function selectEntranceEdge(
  polygon: LocalPoint[],
  centroid: LocalPoint,
  roads: OsmRoad[],
  minLen = 10,
): PolyEdge | null {
  const edges = polygonEdges(polygon);
  if (!edges.length) return null;
  const near = nearestRoadPoint(centroid, roads, true);
  let best: PolyEdge | null = null;
  let bestScore = -Infinity;
  for (const e of edges) {
    if (e.length < Math.min(minLen, 4)) continue;
    let score = Math.min(e.length, 60) * 0.6;
    if (near) {
      const vx = near.point.x - e.mid.x;
      const vz = near.point.z - e.mid.z;
      const dist = Math.hypot(vx, vz) || 1;
      const facing = (vx * e.nx + vz * e.nz) / dist;
      score += facing * 42 - Math.min(dist, 200) * 0.18;
    }
    if (score > bestScore) {
      bestScore = score;
      best = e;
    }
  }
  return best ?? edges.sort((a, b) => b.length - a.length)[0] ?? null;
}

/** Sample grid points strictly inside the polygon with edge clearance (for rooftop solar/equipment). */
export function interiorGridPoints(
  polygon: LocalPoint[],
  spacingU: number,
  spacingV: number,
  edgeMargin: number,
  rotY = 0,
): LocalPoint[] {
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  // Transform into rotated frame aligned with building orientation
  const toRot = (p: LocalPoint) => ({ x: p.x * cos - p.z * sin, z: p.x * sin + p.z * cos });
  const fromRot = (u: number, v: number) => ({ x: u * cos + v * sin, z: -u * sin + v * cos });
  const rp = polygon.map(toRot);
  const minU = Math.min(...rp.map((p) => p.x));
  const maxU = Math.max(...rp.map((p) => p.x));
  const minV = Math.min(...rp.map((p) => p.z));
  const maxV = Math.max(...rp.map((p) => p.z));
  const out: LocalPoint[] = [];
  for (let u = minU + edgeMargin; u <= maxU - edgeMargin; u += spacingU) {
    for (let v = minV + edgeMargin; v <= maxV - edgeMargin; v += spacingV) {
      const w = fromRot(u, v);
      if (pointInsideWithMargin(w, polygon, edgeMargin)) out.push(w);
    }
  }
  return out;
}

export interface CourtyardHole {
  /** Inset courtyard polygon strictly inside the outer footprint (clockwise/reversed winding handled by caller). */
  hole: LocalPoint[];
  cx: number;
  cz: number;
  rotY: number;
  width: number;
  depth: number;
}

/**
 * Compute a real open-air architectural courtyard hole inside a large outer-envelope
 * building (e.g. square/rectangular South-Indian hostels mapped in OSM without inner
 * relation rings). Guarantees every courtyard corner stays strictly inside the
 * real footprint with at least `minWing` metres of perimeter wing wall!
 */
export function computeCourtyardHole(
  polygon: LocalPoint[],
  wingWidth = 10.5,
  minClearance = 14,
): CourtyardHole | null {
  if (polygon.length < 4 || polygon.length > 20) return null;
  const area = polygonAreaM2(polygon);
  if (area < 2100) return null;

  // Align courtyard axes with the longest exterior edge.
  let ax = 1, az = 0, bestLen = 0;
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i], b = polygon[(i + 1) % polygon.length];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len > bestLen) { bestLen = len; ax = (b.x - a.x) / len; az = (b.z - a.z) / len; }
  }
  const fx = -az, fz = ax;
  const cx0 = polygon.reduce((s, p) => s + p.x, 0) / polygon.length;
  const cz0 = polygon.reduce((s, p) => s + p.z, 0) / polygon.length;

  const anchor = interiorAnchor(polygon, { x: cx0, z: cz0 }, 10);
  if (anchor.clearance < minClearance) return null;

  const cx = anchor.point.x;
  const cz = anchor.point.z;
  const us = polygon.map((p) => (p.x - cx) * ax + (p.z - cz) * az);
  const vs = polygon.map((p) => (p.x - cx) * fx + (p.z - cz) * fz);
  const spanU = Math.max(...us) - Math.min(...us);
  const spanV = Math.max(...vs) - Math.min(...vs);
  if (Math.min(spanU, spanV) < wingWidth * 2 + 12) return null;

  // Start from wing-inset dimensions and shrink gently if any corner gets too close to a concave edge.
  const maxHalfU = (spanU - wingWidth * 2) * 0.5;
  const maxHalfV = (spanV - wingWidth * 2) * 0.5;
  const minWing = Math.max(7.2, wingWidth * 0.68);
  const toWorld = (u: number, v: number): LocalPoint => ({
    x: cx + u * ax + v * fx,
    z: cz + u * az + v * fz,
  });

  for (const scale of [1.0, 0.88, 0.76, 0.64, 0.52]) {
    const hu = Math.min(maxHalfU * scale, 26);
    const hv = Math.min(maxHalfV * scale, 22);
    if (hu < 6.5 || hv < 6.5) break;
    const corners: LocalPoint[] = [
      toWorld(-hu, -hv),
      toWorld(hu, -hv),
      toWorld(hu, hv),
      toWorld(-hu, hv),
    ];
    if (corners.every((c) => pointInsideWithMargin(c, polygon, minWing))) {
      // Also check edge midpoints so no concave notch slices the courtyard
      const mids = corners.map((c, i) => ({
        x: (c.x + corners[(i + 1) % 4].x) * 0.5,
        z: (c.z + corners[(i + 1) % 4].z) * 0.5,
      }));
      if (mids.every((m) => pointInsideWithMargin(m, polygon, minWing))) {
        return {
          hole: corners,
          cx,
          cz,
          rotY: -Math.atan2(az, ax),
          width: hu * 2,
          depth: hv * 2,
        };
      }
    }
  }
  return null;
}
