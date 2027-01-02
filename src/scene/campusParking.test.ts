import { describe, expect, it } from 'vitest';
import { findParkingOverlaps, generateCampusParkingSlots } from './campusParking';

describe('campusParking layout integrity', () => {
  it('populates cars, buses, vans, and two-wheelers across 3 verified campus lots', () => {
    const slots = generateCampusParkingSlots();
    expect(slots.length).toBeGreaterThanOrEqual(20);
    const lots = new Set(slots.map((s) => s.lot));
    expect(lots.size).toBe(3);
    expect(slots.some((s) => s.kind === 'bus')).toBe(true);
    expect(slots.some((s) => s.kind === 'van')).toBe(true);
    expect(slots.some((s) => s.kind === 'ev')).toBe(true);
    expect(slots.some((s) => s.kind === 'two-wheeler')).toBe(true);
  });

  it('prevents any parked vehicle bounding overlaps', () => {
    const slots = generateCampusParkingSlots();
    expect(findParkingOverlaps(slots)).toEqual([]);
  });
});
