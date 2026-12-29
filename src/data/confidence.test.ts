import { describe, expect, it } from 'vitest';
import {
  buildingConfidence, conceptConfidence, isAcademicBlockOne,
} from './confidence';
import type { OsmBuilding } from '../gis/osm';

const building = (over: Partial<OsmBuilding>): OsmBuilding => ({
  id: 'way/1',
  category: 'academic',
  tags: {},
  polygon: [{ x: 0, z: 0 }, { x: 40, z: 0 }, { x: 40, z: 20 }, { x: 0, z: 20 }],
  centroid: { x: 20, z: 10 },
  height: 15,
  heightSource: 'estimated',
  bbox: { minX: 0, maxX: 40, minZ: 0, maxZ: 20 },
  ...over,
});

describe('confidence registry', () => {
  it('detects AB I name variants without matching AB II/III', () => {
    expect(isAcademicBlockOne('Academic Block 1')).toBe(true);
    expect(isAcademicBlockOne('Academic Block I')).toBe(true);
    expect(isAcademicBlockOne('AB1')).toBe(true);
    expect(isAcademicBlockOne('Academic Block 2')).toBe(false);
    expect(isAcademicBlockOne('Academic Block III')).toBe(false);
    expect(isAcademicBlockOne(undefined)).toBe(false);
  });

  it('AB I: verified footprint/location, photo-approx facade with R02/R03 refs', () => {
    const c = buildingConfidence(building({ name: 'Academic Block 1' }));
    expect(c.footprint).toBe('verified');
    expect(c.location).toBe('verified');
    expect(c.facade).toBe('photo-approx');
    expect(c.photoRefs).toEqual(['R02', 'R03']);
    expect(c.note).toMatch(/R02/);
  });

  it('estimated height is inferred; tagged height is verified', () => {
    expect(buildingConfidence(building({})).height).toBe('inferred');
    expect(
      buildingConfidence(building({ heightSource: 'levels' })).height,
    ).toBe('verified');
  });

  it('hostels use the R05 facade kit label; concepts are fictional', () => {
    const hostel = buildingConfidence(
      building({ name: 'Gargi Bhavanam', category: 'hostel' }),
    );
    expect(hostel.facade).toBe('photo-approx');
    expect(hostel.photoRefs).toEqual(['R05']);
    const concept = conceptConfidence('Welcome pavilion');
    expect(concept.location).toBe('fictional');
    expect(concept.footprint).toBe('fictional');
  });
});
