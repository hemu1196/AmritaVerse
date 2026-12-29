/**
 * Source / confidence registry (Realistic Upgrade Master Prompt §01).
 *
 * Every rendered object distinguishes footprint, facade, height and location
 * status. Nothing here upgrades an approximation into a claim: OSM geometry is
 * "verified" only in the sense of "public mapped data, ODbL"; facades modelled
 * from the prompt's photo descriptions are photo-referenced approximations
 * until Hem uploads R02–R08 and reviews resemblance himself.
 */
import type { OsmBuilding, OsmPlace } from '../gis/osm';

export type ConfidenceStatus =
  | 'verified' // public mapped / official data (OSM geometry, ODbL)
  | 'photo-approx' // photo-referenced approximation (photos R02–R08 pending)
  | 'inferred' // inferred from type/tags, labelled approximate
  | 'fictional'; // fictional demo / concept, not a real-world claim

export interface ConfidenceRecord {
  footprint: ConfidenceStatus;
  facade: ConfidenceStatus;
  height: ConfidenceStatus;
  location: ConfidenceStatus;
  /** Human-readable provenance note shown in building cards. */
  note: string;
  /** Reference photo ids this object's appearance is based on, if any. */
  photoRefs: string[];
}

export const CONFIDENCE_LABELS: Record<ConfidenceStatus, string> = {
  verified: 'Verified public data',
  'photo-approx': 'Photo-referenced approximation',
  inferred: 'Inferred (approximate)',
  fictional: 'Fictional demo / concept',
};

/** AB I detection from OSM names — never relabel from uncertain screenshots. */
export function isAcademicBlockOne(name: string | undefined): boolean {
  if (!name) return false;
  const n = name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  return (
    /\bacademic block (1|i|one)\b/.test(n) ||
    /\bab ?1\b/.test(n) ||
    n === 'ab i'
  );
}

export function isAcademicBlock(name: string | undefined): boolean {
  if (!name) return false;
  return /academic block|\bab ?[123]\b/i.test(name);
}

/**
 * Confidence for a real OSM building. The AB I hero model sits on the real
 * footprint; its facade is modelled from Hem's photos R02/R03 (v4).
 * Resemblance approval is Hem's gate via the in-app compare slider.
 */
export function buildingConfidence(building: OsmBuilding): ConfidenceRecord {
  const height: ConfidenceStatus =
    building.heightSource === 'estimated' ? 'inferred' : 'verified';
  if (isAcademicBlockOne(building.name)) {
    return {
      footprint: 'verified',
      facade: 'photo-approx',
      height,
      location: 'verified',
      note:
        'Hero model on the real OpenStreetMap footprint, facade modelled ' +
        'from Hem\'s photos R02/R03. Use Compare photo to judge resemblance.',
      photoRefs: ['R02', 'R03'],
    };
  }
  if (building.category === 'academic' || building.category === 'hostel') {
    return {
      footprint: 'verified',
      facade: 'photo-approx',
      height,
      location: 'verified',
      note:
        'Cream/peach facade kit with tiled roof and covered passage, based ' +
        "on Hem's photo R05 — generic kit, not this building's surveyed facade.",
      photoRefs: ['R05'],
    };
  }
  return {
    footprint: 'verified',
    facade: 'inferred',
    height,
    location: 'verified',
    note: 'Real OpenStreetMap footprint; facade colours/materials are a generic approximation.',
    photoRefs: [],
  };
}

export function placeConfidence(
  _place: OsmPlace,
  building?: OsmBuilding,
): ConfidenceRecord {
  if (building) return buildingConfidence(building);
  return {
    footprint: 'inferred',
    facade: 'inferred',
    height: 'inferred',
    location: 'verified',
    note: 'Named place from OpenStreetMap; no building footprint attached to this entry.',
    photoRefs: [],
  };
}

/** Confidence for purely conceptual scenery (welcome pavilion, railway, Nataraja). */
export function conceptConfidence(what: string): ConfidenceRecord {
  return {
    footprint: 'fictional',
    facade: 'fictional',
    height: 'fictional',
    location: 'fictional',
    note: `${what} is a labelled concept/demo element — not a mapped real structure or layout.`,
    photoRefs: [],
  };
}

export const PROTOTYPE_BADGE =
  'Student prototype • not official • approximations labeled';
