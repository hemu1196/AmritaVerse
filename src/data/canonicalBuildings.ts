export interface CanonicalBuilding {
  id: string;
  shortLabel: string;
  fullName: string;
  category: 'academic' | 'hostel' | 'library' | 'food' | 'sports' | 'hall' | 'landmark';
  aliases: readonly string[];
  verifiedSource: 'osm' | 'authorized-meta' | 'photo';
}

export const CANONICAL_BUILDINGS: readonly CanonicalBuilding[] = [
  { id: 'way/380925364', shortLabel: 'AB-1', fullName: 'Academic Block 1 — School of Engineering', category: 'academic', aliases: ['ab1', 'ab-1', 'ab i', 'academic block 1', 'soe'], verifiedSource: 'osm' },
  { id: 'way/380702789', shortLabel: 'AB-2', fullName: 'Academic Block 2', category: 'academic', aliases: ['ab2', 'ab-2', 'ab ii', 'academic block 2'], verifiedSource: 'osm' },
  { id: 'way/380829415', shortLabel: 'AB-3', fullName: 'Academic Block 3 — School of Law', category: 'academic', aliases: ['ab3', 'ab-3', 'ab iii', 'academic block 3', 'law'], verifiedSource: 'osm' },
  { id: 'custom/academic_block_4', shortLabel: 'AB-4', fullName: 'Academic Block 4', category: 'academic', aliases: ['ab4', 'ab-4', 'ab iv', 'academic block 4'], verifiedSource: 'authorized-meta' },
  { id: 'way/380702790', shortLabel: 'Library', fullName: 'Central Library', category: 'library', aliases: ['library', 'central library', 'amrita library'], verifiedSource: 'osm' },
  { id: 'way/380829759', shortLabel: 'ASB', fullName: 'Amrita School of Business', category: 'academic', aliases: ['asb', 'business school', 'school of business'], verifiedSource: 'osm' },
  { id: 'way/380829757', shortLabel: 'CIR', fullName: 'Corporate and Industry Relations', category: 'academic', aliases: ['cir', 'placements', 'corporate and industry relations'], verifiedSource: 'osm' },
  { id: 'way/380829758', shortLabel: 'Auditorium', fullName: 'Main Auditorium', category: 'hall', aliases: ['auditorium', 'main auditorium'], verifiedSource: 'osm' },
  { id: 'way/380925370', shortLabel: 'Amriteshwari', fullName: 'Amriteshwari Hall', category: 'hall', aliases: ['amriteshwari', 'amriteshwari hall'], verifiedSource: 'osm' },
  { id: 'way/546394562', shortLabel: 'Main Canteen', fullName: 'Main Canteen', category: 'food', aliases: ['main canteen', 'canteen', 'mba canteen'], verifiedSource: 'osm' },
  { id: 'way/1080744354', shortLabel: 'IT Canteen', fullName: 'IT Canteen', category: 'food', aliases: ['it canteen', 'tech canteen'], verifiedSource: 'osm' },
  { id: 'way/380829427', shortLabel: 'Guest House', fullName: 'Amrita Guest House', category: 'landmark', aliases: ['guest house', 'amrita guest house'], verifiedSource: 'osm' },
  { id: 'way/380829425', shortLabel: 'Vasishta', fullName: 'Vasishta Bhavanam', category: 'hostel', aliases: ['vasishta', 'vasishta bhavanam'], verifiedSource: 'osm' },
  { id: 'way/380829421', shortLabel: 'Gargi', fullName: 'Gargi Bhavanam', category: 'hostel', aliases: ['gargi', 'gargi bhavanam'], verifiedSource: 'osm' },
  { id: 'way/380829422', shortLabel: 'Mythreyi', fullName: 'Mythreyi Bhavanam', category: 'hostel', aliases: ['mythreyi', 'mythreyi bhavanam', 'maitheyi', 'maitheyi bhavanam', 'maitreyi'], verifiedSource: 'osm' },
  { id: 'way/aartc', shortLabel: 'AARTC', fullName: 'Amrita Automotive Research & Technology Centre', category: 'academic', aliases: ['aartc', 'automotive research', 'automative research'], verifiedSource: 'osm' },
  { id: 'way/arogya', shortLabel: 'Arogya', fullName: 'Arogya Sadhanam (Boys Gym)', category: 'sports', aliases: ['arogya', 'arogya sadhanam', 'aroyga', 'boys gym', 'gym'], verifiedSource: 'osm' },
  { id: 'way/vyasa', shortLabel: 'Vyasa', fullName: 'Sri Vyasa Maharshi Bhavanam', category: 'hostel', aliases: ['vyasa', 'vyasa maharshi', 'vyasa maharishi'], verifiedSource: 'osm' },
  { id: 'hero/main_gate', shortLabel: 'Main Gate', fullName: 'Amrita Main Entrance', category: 'landmark', aliases: ['main gate', 'entrance', 'gate'], verifiedSource: 'photo' },
  { id: 'hero/swimming_pool', shortLabel: 'Pool', fullName: 'Amrita University Swimming Pool', category: 'sports', aliases: ['pool', 'swimming pool', 'aquatic'], verifiedSource: 'osm' },
  { id: 'ground/playground', shortLabel: 'Playground', fullName: 'Main Athletic Playground', category: 'sports', aliases: ['playground', 'ground', 'track', 'sports ground'], verifiedSource: 'osm' },
];

export function resolveCanonicalBuilding(query: string): CanonicalBuilding | null {
  const q = query.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!q) return null;
  return (
    CANONICAL_BUILDINGS.find(
      (b) =>
        b.shortLabel.toLowerCase() === q ||
        b.fullName.toLowerCase() === q ||
        b.aliases.some((a) => a === q),
    ) ??
    CANONICAL_BUILDINGS.find(
      (b) =>
        b.fullName.toLowerCase().includes(q) ||
        b.aliases.some((a) => q.includes(a) || a.includes(q)),
    ) ??
    null
  );
}

/** Verified display-name normalization applied uniformly across Search, Labels, 2D Map & Missions. */
const DISPLAY_CORRECTIONS: [RegExp, string][] = [
  [/\bamrita automative research\s*&\s*testing centre\b/i, 'Amrita Automotive Research & Technology Centre (AARTC)'],
  [/\bmaitheyi bhavanam\b/i, 'Mythreyi Bhavanam'],
  [/\baroyga sadhanam\s*[-–]?\s*boys gym\b/i, 'Arogya Sadhanam (Boys Gym)'],
  [/\bvyasa maharishi bhavanam\b/i, 'Sri Vyasa Maharshi Bhavanam'],
  [/\bacademic block 3\s*[-–]\s*international school of law\b/i, 'Academic Block 3 — School of Law'],
  [/\bschool of agriculture\s*[-–]?\s*farm\b/i, 'School of Agricultural Sciences — Farm'],
  [/\bamrita playground\s*[-–]\s*agastya\/gautama bhavanam\b/i, 'Agasthya & Gauthama Playground'],
];

export function canonicalDisplayName(rawName: string): string {
  let name = rawName.trim();
  for (const [pattern, replacement] of DISPLAY_CORRECTIONS) {
    if (pattern.test(name)) {
      name = name.replace(pattern, replacement);
    }
  }
  return name;
}
