/** Guided tour definition: ordered stops over public landmarks only. */
export interface TourStop {
  placeId: string;
  narration: string;
  /** Auto-advance dwell time in seconds. */
  dwellSeconds: number;
}

export const GUIDED_TOUR: TourStop[] = [
  {
    placeId: 'central-library',
    narration:
      'Welcome to AmritaVerse. We start at the Central Library, the heart of this schematic campus. Positions are illustrative, not surveyed.',
    dwellSeconds: 8,
  },
  {
    placeId: 'library-garden',
    narration:
      'Just south of the library is the Library Garden — a green pause between classes in the academic core.',
    dwellSeconds: 7,
  },
  {
    placeId: 'academic-block-1',
    narration:
      'Academic Block I (AB1), one of the main teaching blocks. In the roadmap this becomes a detailed Blender model.',
    dwellSeconds: 8,
  },
  {
    placeId: 'academic-block-3',
    narration:
      'Academic Block III (AB3) is first in line for a custom GLB model with a recognizable facade.',
    dwellSeconds: 8,
  },
  {
    placeId: 'amriteshwari-hall',
    narration:
      'Amriteshwari Hall hosts large gatherings. Only its exterior massing is shown — no interiors are modelled.',
    dwellSeconds: 7,
  },
  {
    placeId: 'main-canteen',
    narration: 'The Main Canteen: a public food landmark. Timings and menus live on official channels, not here.',
    dwellSeconds: 7,
  },
  {
    placeId: 'school-of-business',
    narration: 'The School of Business sits east of the academic core in this schematic layout.',
    dwellSeconds: 7,
  },
  {
    placeId: 'sports-ground',
    narration:
      'The Sports Ground, with its track and field on the flatter eastern side, closes our tour. The Western Ghats foothills rise to the west behind us.',
    dwellSeconds: 9,
  },
];
