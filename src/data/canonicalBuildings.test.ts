import { describe, expect, it } from 'vitest';
import meta from '../../public/authorized/data/campus_meta.json';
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

  it('keeps verified campus_meta.json IDs aligned and does not merge separate facilities', () => {
    const metaIds = new Set(meta.buildings.map((b) => b.id));
    expect(resolveCanonicalBuilding('AB-4')?.id).toBe('custom/academic-block-4');
    expect(resolveCanonicalBuilding('Gargi Bhavanam')?.id).toBe('way/380702791');
    expect(resolveCanonicalBuilding('Mythreyi Bhavanam')?.id).toBe('way/380702807');
    expect(resolveCanonicalBuilding('Agasthya Bhavanam')?.id).toBe('way/380829421');
    expect(resolveCanonicalBuilding('Gauthama Bhavanam')?.id).toBe('way/380829420');
    expect(resolveCanonicalBuilding('AARTC')?.id).toBe('way/380829419');
    expect(resolveCanonicalBuilding('Arogya Sadhanam')?.id).toBe('way/380829426');
    expect(resolveCanonicalBuilding('Vyasa')?.id).toBe('way/380925375');
    expect(resolveCanonicalBuilding('Central Kitchen')?.id).toBe('way/380702809');
    expect(resolveCanonicalBuilding('Main Gate')?.id).toBe('hero/south-entrance');

    const mainCanteen = resolveCanonicalBuilding('Main Canteen');
    const mbaCanteen = resolveCanonicalBuilding('MBA Canteen');
    expect(mainCanteen).not.toBeNull();
    expect(mbaCanteen).not.toBeNull();
    expect(mainCanteen!.id).not.toBe(mbaCanteen!.id);
    expect(mbaCanteen!.id).toBe('way/380829760');

    for (const id of [
      'custom/academic-block-4',
      'way/380702791',
      'way/380702807',
      'way/380829421',
      'way/380829420',
      'way/380829419',
      'way/380829426',
      'way/380925375',
      'way/380702809',
      'way/380829760',
      'hero/south-entrance',
    ]) {
      expect(metaIds.has(id)).toBe(true);
    }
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
