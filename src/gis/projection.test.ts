import { describe, expect, it } from 'vitest';
import {
  CAMPUS_ORIGIN,
  haversineDistance,
  latLonToLocal,
  localBearing,
  localDistance,
  localToLatLon,
} from './projection';

describe('latLonToLocal / localToLatLon', () => {
  it('maps the origin to (0, 0)', () => {
    const p = latLonToLocal(CAMPUS_ORIGIN);
    expect(p.x).toBeCloseTo(0, 6);
    expect(p.z).toBeCloseTo(0, 6);
  });

  it('puts a point north of origin at negative Z and east at positive X', () => {
    const north = latLonToLocal({ lat: CAMPUS_ORIGIN.lat + 0.001, lon: CAMPUS_ORIGIN.lon });
    expect(north.z).toBeLessThan(0);
    expect(north.x).toBeCloseTo(0, 6);
    const east = latLonToLocal({ lat: CAMPUS_ORIGIN.lat, lon: CAMPUS_ORIGIN.lon + 0.001 });
    expect(east.x).toBeGreaterThan(0);
    expect(east.z).toBeCloseTo(0, 6);
  });

  it('round-trips lat/lon -> local -> lat/lon', () => {
    const original = { lat: 10.9051, lon: 76.8977 };
    const back = localToLatLon(latLonToLocal(original));
    expect(back.lat).toBeCloseTo(original.lat, 8);
    expect(back.lon).toBeCloseTo(original.lon, 8);
  });

  it('agrees with haversine distance within a metre at campus scale', () => {
    const a = { lat: 10.9025, lon: 76.9003 };
    const b = { lat: 10.9055, lon: 76.9043 }; // ~540 m away
    const local = localDistance(latLonToLocal(a), latLonToLocal(b));
    expect(Math.abs(local - haversineDistance(a, b))).toBeLessThan(1);
  });
});

describe('localDistance / localBearing', () => {
  it('computes a 3-4-5 triangle', () => {
    expect(localDistance({ x: 0, z: 0 }, { x: 30, z: 40 })).toBe(50);
  });
  it('bearing: north is 0, east is 90, south is 180', () => {
    expect(localBearing({ x: 0, z: 0 }, { x: 0, z: -10 })).toBeCloseTo(0);
    expect(localBearing({ x: 0, z: 0 }, { x: 10, z: 0 })).toBeCloseTo(90);
    expect(localBearing({ x: 0, z: 0 }, { x: 0, z: 10 })).toBeCloseTo(180);
  });
});
