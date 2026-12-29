import { describe, expect, it } from 'vitest';
import { PLACES, searchPlaces } from './places';

describe('place registry integrity', () => {
  it('has unique ids and complete provenance on every record', () => {
    const ids = new Set(PLACES.map((p) => p.id));
    expect(ids.size).toBe(PLACES.length);
    for (const p of PLACES) {
      expect(p.source).toMatch(/^https:\/\/www\.amrita\.edu\//);
      expect(p.accuracy).toBe('schematic-position/public-name');
      expect(p.permission.length).toBeGreaterThan(10);
      expect(p.footprint.width).toBeGreaterThan(0);
    }
  });

  it('contains the blueprint landmark set', () => {
    const ids = PLACES.map((p) => p.id);
    for (const id of [
      'academic-block-1', 'academic-block-2', 'academic-block-3', 'central-library',
      'school-of-business', 'amriteshwari-hall', 'main-canteen', 'sports-ground',
      'swimming-pool', 'library-garden',
    ]) expect(ids).toContain(id);
  });
});

describe('searchPlaces', () => {
  it('finds AB3 by alias, case and space insensitive', () => {
    expect(searchPlaces('ab3').map((p) => p.id)).toEqual(['academic-block-3']);
    expect(searchPlaces('AB 1').map((p) => p.id)).toEqual(['academic-block-1']);
  });
  it('filters by category', () => {
    const sports = searchPlaces('', 'sports').map((p) => p.id);
    expect(sports).toContain('sports-ground');
    expect(sports).toContain('swimming-pool');
    expect(sports).not.toContain('central-library');
  });
  it('empty query returns everything; nonsense returns nothing', () => {
    expect(searchPlaces('').length).toBe(PLACES.length);
    expect(searchPlaces('zzzzqq').length).toBe(0);
  });
});
