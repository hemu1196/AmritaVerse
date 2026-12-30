/**
 * Local tangent-plane projection for the campus.
 *
 * Convention (used everywhere in AmritaVerse):
 *   X = metres east of origin
 *   Y = metres up
 *   Z = metres south of origin  (so north is negative Z, matching Three.js
 *       right-handed coordinates with Y up)
 *
 * The origin is an APPROXIMATE point near the Ettimadai campus
 * (Amrita Vishwa Vidyapeetham, Coimbatore). It is a documented reference for
 * future authorized GIS import — current place positions are schematic and
 * were NOT derived from this origin by surveying. Accuracy of this simple
 * equirectangular approximation is well under a metre within ~1 km, which is
 * plenty for a campus-scale scene; use a proper projected CRS (e.g. UTM 43N)
 * in QGIS when preparing real data.
 */

export interface LatLon {
  lat: number;
  lon: number;
}

export interface LocalPoint {
  x: number; // east, metres
  z: number; // south, metres (north = -z)
}

/** Unified campus reference origin at Ettimadai, Coimbatore (matches OSM projection). */
export const CAMPUS_ORIGIN: LatLon = { lat: 10.9036, lon: 76.8997 };

const EARTH_RADIUS_M = 6_371_008.8;
const DEG = Math.PI / 180;

export function latLonToLocal(point: LatLon, origin: LatLon = CAMPUS_ORIGIN): LocalPoint {
  const dLat = (point.lat - origin.lat) * DEG;
  const dLon = (point.lon - origin.lon) * DEG;
  const x = dLon * EARTH_RADIUS_M * Math.cos(origin.lat * DEG);
  const north = dLat * EARTH_RADIUS_M;
  return { x, z: -north };
}

export function localToLatLon(point: LocalPoint, origin: LatLon = CAMPUS_ORIGIN): LatLon {
  const lat = origin.lat + (-point.z / EARTH_RADIUS_M) / DEG;
  const lon =
    origin.lon + (point.x / (EARTH_RADIUS_M * Math.cos(origin.lat * DEG))) / DEG;
  return { lat, lon };
}

/** Straight-line distance in metres between two local points. */
export function localDistance(a: LocalPoint, b: LocalPoint): number {
  return Math.hypot(b.x - a.x, b.z - a.z);
}

/** Haversine distance in metres between two lat/lon points. */
export function haversineDistance(a: LatLon, b: LatLon): number {
  const dLat = (b.lat - a.lat) * DEG;
  const dLon = (b.lon - a.lon) * DEG;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * DEG) * Math.cos(b.lat * DEG) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

/** Compass bearing in degrees (0 = north, clockwise) from a to b, local coords. */
export function localBearing(a: LocalPoint, b: LocalPoint): number {
  const east = b.x - a.x;
  const north = -(b.z - a.z);
  const deg = Math.atan2(east, north) / DEG;
  return (deg + 360) % 360;
}
