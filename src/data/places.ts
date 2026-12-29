/**
 * Typed registry of PUBLIC landmarks at Amrita Vishwa Vidyapeetham, Coimbatore.
 *
 * Provenance & honesty rules (see docs/data-sources.md):
 * - Names/categories come from Amrita's official public infrastructure page.
 * - Positions/footprints/heights are a geographically credible SCHEMATIC layout
 *   authored for this project (foothills to the west/northwest, academic core
 *   in the middle, sports to the east). They are NOT surveyed, NOT extracted
 *   from OpenStreetMap/satellite imagery, and must not be used for real
 *   navigation. Replace with authorized GeoJSON in the GIS phase.
 * - No security infrastructure, hostel interiors, or restricted/private
 *   spaces are modelled.
 */

export type PlaceCategory =
  | 'academic'
  | 'library'
  | 'hall'
  | 'food'
  | 'sports'
  | 'garden';

export type RoofStyle = 'flat' | 'pitched' | 'barrel' | 'open';

export interface Place {
  id: string;
  name: string;
  aliases: string[];
  category: PlaceCategory;
  description: string;
  /** Local metres [x, z]. X = east, Z = south (so north is -Z). Schematic. */
  position: [number, number];
  /** Footprint width (x, metres) and depth (z, metres). Schematic. */
  footprint: { width: number; depth: number };
  /** Approximate building height in metres (0 for open-air places). */
  height: number;
  /** Yaw in degrees, clockwise seen from above. */
  rotationDeg: number;
  /** Facade colour (hex). */
  color: string;
  roof: RoofStyle;
  /** 'multi-wing' renders side wings around a central block. */
  form: 'multi-wing' | 'block' | 'hall' | 'pool' | 'ground' | 'garden';
  source: string;
  sourceChecked: string;
  accuracy: 'schematic-position/public-name';
  permission: string;
}

export const OFFICIAL_SOURCE =
  'https://www.amrita.edu/campus/coimbatore/infrastructure/';
export const SOURCE_CHECKED = '2026-12-24';
export const PERMISSION_NOTE =
  'Public landmark name only; schematic geometry authored for AmritaVerse. No restricted, residential-interior, or security detail.';

const base = {
  source: OFFICIAL_SOURCE,
  sourceChecked: SOURCE_CHECKED,
  accuracy: 'schematic-position/public-name' as const,
  permission: PERMISSION_NOTE,
};

export const PLACES: Place[] = [
  {
    ...base,
    id: 'academic-block-1',
    name: 'Academic Block I',
    aliases: ['AB1', 'AB 1', 'Academic Block 1'],
    category: 'academic',
    description:
      'One of the main academic blocks of the Coimbatore campus, housing classrooms and department spaces. Schematic massing only — interior layout is not modelled.',
    position: [-95, -55],
    footprint: { width: 96, depth: 38 },
    height: 21,
    rotationDeg: -6,
    color: '#c8a37e',
    roof: 'pitched',
    form: 'multi-wing',
  },
  {
    ...base,
    id: 'academic-block-2',
    name: 'Academic Block II',
    aliases: ['AB2', 'AB 2', 'Academic Block 2'],
    category: 'academic',
    description:
      'Academic block in the northern part of the schematic campus core, with lecture halls and labs. Exterior massing is approximate.',
    position: [75, -85],
    footprint: { width: 88, depth: 36 },
    height: 19,
    rotationDeg: 5,
    color: '#bf9a72',
    roof: 'pitched',
    form: 'multi-wing',
  },
  {
    ...base,
    id: 'academic-block-3',
    name: 'Academic Block III',
    aliases: ['AB3', 'AB 3', 'Academic Block 3'],
    category: 'academic',
    description:
      'The third academic block, planned as the first detailed Blender/GLB model in the roadmap. Shown here as a detailed procedural massing model.',
    position: [-35, 85],
    footprint: { width: 100, depth: 40 },
    height: 23,
    rotationDeg: 3,
    color: '#cfa87f',
    roof: 'pitched',
    form: 'multi-wing',
  },
  {
    ...base,
    id: 'central-library',
    name: 'Central Library',
    aliases: ['Library', 'Central Lib'],
    category: 'library',
    description:
      'The central library at the heart of the schematic campus, fronted by the library garden. A quiet study landmark — opening hours are not shown here; check official channels.',
    position: [0, -18],
    footprint: { width: 58, depth: 34 },
    height: 16,
    rotationDeg: 0,
    color: '#e3d3b8',
    roof: 'barrel',
    form: 'block',
  },
  {
    ...base,
    id: 'school-of-business',
    name: 'School of Business',
    aliases: ['ASB', 'Business School', 'Amrita School of Business'],
    category: 'academic',
    description:
      'Home of management programmes on the Coimbatore campus, placed east of the academic core in this schematic layout.',
    position: [125, 25],
    footprint: { width: 64, depth: 34 },
    height: 18,
    rotationDeg: -4,
    color: '#c19a6b',
    roof: 'flat',
    form: 'block',
  },
  {
    ...base,
    id: 'amriteshwari-hall',
    name: 'Amriteshwari Hall',
    aliases: ['Amriteshwari', 'Main Hall', 'Auditorium'],
    category: 'hall',
    description:
      'A large hall used for gatherings and events. Modelled as an exterior massing form only; no interior or access detail.',
    position: [-140, 45],
    footprint: { width: 70, depth: 44 },
    height: 15,
    rotationDeg: 8,
    color: '#d9c29a',
    roof: 'barrel',
    form: 'hall',
  },
  {
    ...base,
    id: 'main-canteen',
    name: 'Main Canteen',
    aliases: ['Canteen', 'Food Court'],
    category: 'food',
    description:
      'A public canteen landmark for students and visitors. Menus and timings change — this card does not claim current opening hours.',
    position: [65, 80],
    footprint: { width: 48, depth: 30 },
    height: 9,
    rotationDeg: -3,
    color: '#d8b48c',
    roof: 'pitched',
    form: 'block',
  },
  {
    ...base,
    id: 'sports-ground',
    name: 'Sports Ground',
    aliases: ['Ground', 'Playground', 'Stadium', 'Track'],
    category: 'sports',
    description:
      'Open sports ground with a running track and field, placed on the flatter eastern side of the schematic campus.',
    position: [195, -55],
    footprint: { width: 120, depth: 80 },
    height: 0,
    rotationDeg: 0,
    color: '#5d9c4e',
    roof: 'open',
    form: 'ground',
  },
  {
    ...base,
    id: 'swimming-pool',
    name: 'Swimming Pool',
    aliases: ['Pool'],
    category: 'sports',
    description:
      'Outdoor swimming pool shown as a public sports landmark. Access rules and timings are not represented here.',
    position: [150, 105],
    footprint: { width: 52, depth: 30 },
    height: 4,
    rotationDeg: 0,
    color: '#3e9fd8',
    roof: 'open',
    form: 'pool',
  },
  {
    ...base,
    id: 'library-garden',
    name: 'Library Garden',
    aliases: ['Garden', 'Library Lawn'],
    category: 'garden',
    description:
      'Green garden space in front of the Central Library — a calm meeting point in the middle of the academic core.',
    position: [0, 28],
    footprint: { width: 64, depth: 34 },
    height: 0,
    rotationDeg: 0,
    color: '#6fae56',
    roof: 'open',
    form: 'garden',
  },
];

export const CATEGORIES: { id: PlaceCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'All places' },
  { id: 'academic', label: 'Academic' },
  { id: 'library', label: 'Library' },
  { id: 'hall', label: 'Hall' },
  { id: 'food', label: 'Food' },
  { id: 'sports', label: 'Sports' },
  { id: 'garden', label: 'Garden' },
];

export function getPlace(id: string): Place | undefined {
  return PLACES.find((p) => p.id === id);
}

/** Case/space-insensitive search over name, aliases, category, description. */
export function searchPlaces(
  query: string,
  category: PlaceCategory | 'all' = 'all',
  places: Place[] = PLACES,
): Place[] {
  const norm = (s: string) => s.toLowerCase().replace(/[\s_-]+/g, '');
  const q = norm(query.trim());
  return places.filter((p) => {
    if (category !== 'all' && p.category !== category) return false;
    if (!q) return true;
    const haystack = [p.name, p.category, p.description, ...p.aliases].map(norm);
    return haystack.some((h) => h.includes(q));
  });
}
