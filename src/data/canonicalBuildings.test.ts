import { describe, expect, it } from 'vitest';
import { CANONICAL_BUILDINGS, canonicalDisplayName, resolveCanonicalBuilding } from './canonicalBuildings';

describe('canonical building registry', () => {
  it('contains unique IDs and resolves major academic aliases consistently', () => {
    const ids = CANONICAL_BUILDINGS.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(resolveCanonicalBuilding('AB1')?.shortLabel).toBe('AB-1');
    expect(resolveCanonicalBuilding('AB I')?.shortLabel).toBe('AB-1');
    expect(resolveCanonicalBuilding('Academic Block 3')?.shortLabel).toBe('AB-3');
    expect(resolveCanonicalBuilding('AB-4')?.shortLabel).toBe('AB-4');
    expect(resolveCanonicalBuilding('Central Library')?.shortLabel).toBe('Library');
    expect(resolveCanonicalBuilding('Gargi Bhavanam')?.shortLabel).toBe('Gargi');
    expect(resolveCanonicalBuilding('')).toBeNull();
  });

  it('normalizes verified OSM spelling and casing corrections uniformly', () => {
    expect(canonicalDisplayName('Maitheyi Bhavanam')).toBe('Mythreyi Bhavanam');
    expect(canonicalDisplayName('Amrita Automative Research & Testing Centre')).toBe(
      'Amrita Automotive Research & Technology Centre (AARTC)',
    );
    expect(canonicalDisplayName('Aroyga Sadhanam - Boys Gym')).toBe('Arogya Sadhanam (Boys Gym)');
    expect(canonicalDisplayName('Vyasa Maharishi Bhavanam')).toBe('Sri Vyasa Maharshi Bhavanam');
    expect(canonicalDisplayName('school of agriculture -farm')).toBe('School of Agricultural Sciences — Farm');
  });
});
