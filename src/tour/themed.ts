/**
 * Themed tours + landmark encyclopedia helpers (3.0). Pure data/logic:
 * tour stops are matched against the live directory at runtime, so no
 * coordinates are invented. Encyclopedia fields are verified-only:
 * floors come from OSM building:levels when tagged, otherwise the
 * estimate is labelled; interiors are "not verified" unless a public
 * fact exists.
 */

export interface ThemedTour {
  id: string;
  title: string;
  audience: string;
  /** Matchers tried in order against directory entries. */
  stops: { match: RegExp; category?: string; narration: string }[];
}

export const THEMED_TOURS: ThemedTour[] = [
  {
    id: 'first-day',
    title: 'First-day orientation',
    audience: 'New students',
    stops: [
      { match: /main gate|entrance/i, narration: 'Start at the main entrance. This tour covers the places you will use in your first week.' },
      { match: /academic block (1|i)\b/i, narration: 'Academic Block I — the flagship block with the Saraswati statue and palm avenue.' },
      { match: /library/i, narration: 'Central Library — your study home. Check official channels for hours.' },
      { match: /canteen/i, category: 'food', narration: 'A campus canteen for meals and breaks between classes.' },
      { match: /bhavanam|hostel/i, category: 'hostel', narration: 'Hostels (Bhavanams) — exteriors only in AmritaVerse; your allotment details come from the university.' },
      { match: /sports|ground|playground/i, category: 'sports', narration: 'Sports grounds for evening games and athletics.' },
    ],
  },
  {
    id: 'parents',
    title: 'Parents & admission tour',
    audience: 'Parents and visitors',
    stops: [
      { match: /main gate|entrance/i, narration: 'Welcome to Amrita Vishwa Vidyapeetham, Coimbatore — a residential campus at Ettimadai in the Western Ghats foothills.' },
      { match: /academic block (1|i)\b/i, narration: 'Academic Block I, the signature building, fronted by the Saraswati statue and fountain.' },
      { match: /library/i, narration: 'The Central Library spans about 81,000 sq ft with open-access shelving and digital resources.' },
      { match: /bhavanam|hostel/i, category: 'hostel', narration: 'Student hostels (Bhavanams) are separate for boys and girls; interiors are not modelled here.' },
      { match: /pool|swimming/i, narration: 'The campus swimming pool is built to Olympic standards.' },
      { match: /hall|auditorium/i, narration: 'Halls host lectures, cultural events and celebrations through the year.' },
    ],
  },
  {
    id: 'sports',
    title: 'Sports tour',
    audience: 'Athletes and fitness',
    stops: [
      { match: /sports|ground|playground|stadium/i, category: 'sports', narration: 'The main sports ground — running track lanes are drawn on the mapped sports area.' },
      { match: /pool|swimming/i, narration: 'Olympic-standard swimming pool.' },
      { match: /gym|fitness/i, narration: 'Fitness facilities on campus (verify current access rules officially).' },
      { match: /court|basketball|tennis|volleyball/i, category: 'sports', narration: 'Outdoor courts for team sports.' },
    ],
  },
  {
    id: 'cultural',
    title: 'Cultural & heritage tour',
    audience: 'Visitors and culture enthusiasts',
    stops: [
      { match: /saraswati/i, narration: 'Saraswati Statue on a lotus pedestal in the circular fountain court before Academic Block I.' },
      { match: /academic block (1|i)\b/i, narration: 'Academic Block I — traditional Mangalore terracotta roof, classical colonnade, and white gabled portico.' },
      { match: /nataraj/i, narration: 'Natarajar sculpture in the landscaped garden beside Academic Block II.' },
      { match: /arjuna/i, narration: 'Arjuna Statue landmark along the central campus walkway.' },
      { match: /library/i, narration: 'Central Library crowned with its ribbed copper dome and glazed clerestory drum.' },
      { match: /shrine|temple/i, category: 'worship', narration: 'Campus shrine with stepped South-Indian vimana roofline.' },
      { match: /amriteshwari|auditorium/i, category: 'hall', narration: 'Major auditorium halls hosting lectures, convocations and cultural celebrations.' },
    ],
  },
  {
    id: 'food',
    title: 'Food tour',
    audience: 'Hungry explorers',
    stops: [
      { match: /canteen/i, category: 'food', narration: 'Campus canteen — a daily stop for students between classes.' },
      { match: /mess|dining|restaurant|cafe|coffee/i, category: 'food', narration: 'Another dining spot mapped on campus. Menus and hours are not shown; check on site.' },
      { match: /shop|store|complex/i, category: 'shop', narration: 'Shops and amenities for daily essentials.' },
    ],
  },
];

export interface EncyclopediaEntry {
  floors: string;
  whatsInside: string;
  verified: boolean;
}

const CATEGORY_INSIDE: Record<string, string> = {
  library: 'Reading rooms, open-access stacks, periodicals and a digital library section (official campus page).',
  sports: 'Outdoor sports facilities; specific courts/pitches as mapped in OpenStreetMap.',
  food: 'Food service point as mapped in OpenStreetMap; menu and hours not verified.',
  hostel: 'Student residence (Bhavanam). Interior layout is private and not modelled.',
  academic: 'Classrooms, labs and department spaces in general; room-level detail is not verified.',
  hall: 'Auditorium / hall for lectures and events; seating detail not verified.',
};

export function encyclopediaFor(input: {
  name: string;
  category: string;
  tags?: Record<string, string>;
  height?: number;
  heightSource?: string;
}): EncyclopediaEntry {
  const levels = input.tags?.['building:levels'];
  let floors: string;
  if (levels && Number.isFinite(Number(levels))) {
    floors = `${levels} floors (OSM building:levels tag)`;
  } else if (input.height) {
    floors = `≈${Math.max(1, Math.round(input.height / 3.2))} floors (estimated from height — not verified)`;
  } else {
    floors = 'Not verified';
  }
  const inside = CATEGORY_INSIDE[input.category];
  return {
    floors,
    whatsInside: inside ?? 'Not verified in public sources — exterior and category only.',
    verified: Boolean(levels) || input.category === 'library',
  };
}
