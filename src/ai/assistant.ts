/**
 * AmritaVerse Campus Assistant — ON-DEVICE retrieval, not a hosted LLM.
 *
 * It parses intent (English + Telugu + Tamil keywords), looks places up in
 * the live directory (real OSM names or schematic fallback), and returns a
 * typed action the UI executes (focus / route / tour / list). Answers cite
 * their source and say "not verified" instead of inventing facts. The
 * future server-side RAG design is documented in docs/ai-architecture.md;
 * no backend, API key or fake RAG claim exists in this build.
 */

export interface AssistantPlace {
  id: string;
  name: string;
  category: string;
  aliases?: string[];
}

export type AssistantAction =
  | { type: 'focus'; placeId: string }
  | { type: 'route'; fromId: string | null; toId: string }
  | { type: 'tour'; tourId: string }
  | { type: 'list'; category: string }
  | { type: 'mode'; mode: 'aerial' | 'walk' | 'drive' }
  | { type: 'env'; env: 'morning' | 'midday' | 'golden' | 'rain' }
  | { type: 'none' };

export type AssistantLanguage = 'en' | 'te' | 'ta';

export interface AssistantReply {
  text: string;
  language: AssistantLanguage;
  action: AssistantAction;
  citations: string[];
  confidence: 'verified' | 'directory' | 'unknown';
}

export const ASSISTANT_CITATIONS = {
  osm: 'OpenStreetMap contributors (ODbL), live directory in this app',
  official: 'Amrita Vishwa Vidyapeetham, Coimbatore campus infrastructure page (amrita.edu)',
  schematic: 'AmritaVerse schematic fallback registry (public names only)',
} as const;

/** Small verified fact base. Anything outside this + the directory is
 * answered as not verified rather than fabricated. */
export const CAMPUS_FACTS: { keywords: string[]; text: string; citation: string }[] = [
  {
    keywords: ['library', 'books', 'గ్రంథాలయం', 'நூலகம்'],
    text: 'The Central Library has a carpet area of about 81,000 sq ft with open-access shelving, periodicals and a digital library section.',
    citation: ASSISTANT_CITATIONS.official,
  },
  {
    keywords: ['campus size', 'acres', 'how big', 'ఎంత పెద్దది', 'எவ்வளவு பெரியது'],
    text: 'The Coimbatore campus at Ettimadai is about 400 acres in the foothills of the Western Ghats, with academic buildings, hostels, a central library, swimming pool and playgrounds.',
    citation: ASSISTANT_CITATIONS.official,
  },
  {
    keywords: ['pool', 'swimming', 'ఈత', 'நீச்சல்'],
    text: 'The campus has a swimming pool built to Olympic standards, used by students and staff.',
    citation: ASSISTANT_CITATIONS.official,
  },
  {
    keywords: ['hostel', 'bhavanam', 'హాస్టల్', 'விடுதி'],
    text: 'Hostels (Bhavanams) include Adithi, Mythreyi, Gargi and Savithri for girls and Kashyapa, Yagnavalkya, Agasthya, Vasishta, Nachiketas, Vyasa Maharshi, Gauthama, Kapila and Bhrigu for boys. Exteriors only are shown here; ask me for a hostel by name to see it on the map.',
    citation: ASSISTANT_CITATIONS.official,
  },
];

const ROUTE_WORDS = [
  'route', 'reach', 'how do i get', 'how to get', 'directions', 'way to', 'go to',
  'ఎలా వెళ్ళాలి', 'దారి', 'చేరుకోవాలి', 'ela vellali', 'dari',
  'எப்படி செல்வது', 'வழி', 'eppadi selvathu', 'vazhi',
];
const LOCATE_WORDS = [
  'where', 'show', 'find', 'locate', 'ఎక్కడ', 'చూపించు', 'ekkada', 'choopinchu',
  'எங்கே', 'காட்டு', 'enge', 'kaattu',
];
const TOUR_WORDS = ['tour', 'visit', 'పర్యటన', 'சுற்றுலா', 'paryatana', 'suttrula'];
const FACILITY_WORDS = ['facilities', 'what is in', "what's in", 'inside', 'సౌకర్యాలు', 'வசதிகள்'];

export function detectLanguage(text: string): AssistantLanguage {
  if (/[\u0C00-\u0C7F]/.test(text)) return 'te';
  if (/[\u0B80-\u0BFF]/.test(text)) return 'ta';
  const lower = text.toLowerCase();
  if (/\b(ekkada|ela vellali|choopinchu|dari)\b/.test(lower)) return 'te';
  if (/\b(enge|eppadi|kaattu|vazhi)\b/.test(lower)) return 'ta';
  return 'en';
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9\u0B80-\u0BFF\u0C00-\u0C7F ]+/g, ' ').replace(/\s+/g, ' ').trim();

/** Verified alias normalization for academic blocks, hostels and landmarks.
 *  Every entry matches against the normalized query (`q`, where hyphens/punctuation
 *  become spaces) and resolves against candidate normalized place-name substrings
 *  covering both Arabic and Roman numerals used across OSM and campus signage. */
const SYNONYMS: { pattern: RegExp; needles: string[]; category?: string; exactName?: string }[] = [
  { pattern: /\bab\s*(4|iv)\b|\bacademic\s*block\s*(4|iv)\b/, needles: ['academic block 4', 'academic block iv', 'ab 4', 'ab4'] },
  { pattern: /\bab\s*(3|iii)\b|\bacademic\s*block\s*(3|iii)\b/, needles: ['academic block 3', 'academic block iii', 'ab 3', 'ab3'] },
  { pattern: /\bab\s*(2|ii)\b|\bacademic\s*block\s*(2|ii)\b/, needles: ['academic block 2', 'academic block ii', 'ab 2', 'ab2'] },
  { pattern: /\bab\s*(1|i)\b|\bacademic\s*block\s*(1|i)\b/, needles: ['academic block 1', 'academic block i', 'ab 1', 'ab1'] },
  { pattern: /\b(central\s*lib|library)\b|గ్రంథాలయ|நூலக/, needles: ['central library', 'library'], category: 'library' },
  { pattern: /\basb\b|\bbusiness\s*school\b/, needles: ['amrita school of business', 'asb'] },
  { pattern: /\bcir\b|\bcorporate\s*(and|&)?\s*industry\b/, needles: ['corporate and industry relations', 'cir'] },
  { pattern: /\bswimming\s*pool\b|\bpool\b|ఈత|நீச்சல்/, needles: ['swimming pool', 'university pool', 'pool'] },
  { pattern: /\bsports\s*ground\b|\bplayground\b|\bstadium\b|క్రీడా|விளையாட்டு/, needles: ['amrita playground', 'playground', 'stadium'], category: 'sports' },
  { pattern: /\bmba\s*canteen\b/, needles: ['mba canteen'] },
  { pattern: /\bit\s*canteen\b/, needles: ['it canteen'] },
  { pattern: /\bmain\s*canteen\b|\bcanteen\b|క్యాంటీన్|உணவகம்/, needles: ['main canteen', 'canteen'], category: 'food' },
  { pattern: /\b(mythreyi|maithreyi|maitheyi)\b/, needles: ['maitheyi', 'mythreyi', 'maithreyi'] },
  { pattern: /\b(agasthya|agastya)\b/, needles: ['agasthya bhavanam', 'agastya bhavanam', 'agasthya', 'agastya'] },
  { pattern: /\b(gauthama|gautama)\b/, needles: ['gauthama bhavanam', 'gautama bhavanam', 'gauthama', 'gautama'] },
  { pattern: /\bvyasa\b/, needles: ['vyasa maharishi', 'vyasa maharshi', 'vyasa'] },
  { pattern: /\bnatarajar?\b/, needles: ['natarajar', 'nataraja'] },
  { pattern: /\bsaraswath?i\b/, needles: ['saraswati', 'saraswathi'] },
  { pattern: /\bamriteshwari\b|\bmain\s*hall\b/, needles: ['amriteshwari hall', 'amriteshwari'] },
  { pattern: /\bguest\s*house\b/, needles: ['guest house'] },
  { pattern: /\bmain\s*gate\b|\bentrance\b|ప్రధాన గేట్|முதன்மை வாயில்/, needles: ['main gate', 'entrance'] },
];

export function findPlace(query: string, places: AssistantPlace[]): AssistantPlace | null {
  const q = norm(query);
  if (!q) return null;

  // 1. Canonical alias/synonym pass for explicit academic block & library shorthand
  //    (prevents "AB III" / "AB-3" / "library" from weakly matching unrelated tokens).
  const rawLower = query.toLowerCase();
  const matchedBlock = SYNONYMS.find((s) =>
    (s.needles[0]?.startsWith('academic block') || s.category === 'library') &&
    (s.pattern.test(q) || s.pattern.test(rawLower)));
  if (matchedBlock) {
    for (const needle of matchedBlock.needles) {
      const hit = places.find((p) => {
        const pn = norm(p.name);
        const pa = (p.aliases ?? []).map(norm);
        return pn.includes(needle) || pa.includes(needle);
      });
      if (hit) return hit;
    }
    if (matchedBlock.category) {
      const catHit = places.find((p) => p.category === matchedBlock.category);
      if (catHit) return catHit;
    }
    // Requested numbered Academic Block (e.g. AB4 / AB IV) is absent — never guess another block.
    if (matchedBlock.needles[0]?.startsWith('academic block')) return null;
  }

  // 2. Direct name / alias scoring pass.
  let best: { place: AssistantPlace; score: number } | null = null;
  for (const place of places) {
    const names = [place.name, ...(place.aliases ?? [])].map(norm).filter(Boolean);
    for (const name of names) {
      let score = 0;
      if (q.includes(name) && name.length > 2) score = name.length + 20;
      else {
        const tokens = name.split(' ').filter((t) => t.length > 2);
        const hits = tokens.filter((t) => q.includes(t)).length;
        if (hits) score = hits * 6 + (hits === tokens.length ? 10 : 0);
      }
      if (score && (!best || score > best.score)) best = { place, score };
    }
  }
  if (best && best.score >= 12) return best.place;

  // 3. Fallback synonym pass for spelling variants & landmarks (Mythreyi, Nataraja, ASB, CIR…).
  for (const syn of SYNONYMS) {
    if (!syn.pattern.test(q) && !syn.pattern.test(rawLower)) continue;
    for (const needle of syn.needles) {
      const hit = places.find((p) => {
        const pn = norm(p.name);
        const pa = (p.aliases ?? []).map(norm);
        return pn.includes(needle) || pa.includes(needle);
      });
      if (hit) return hit;
    }
    if (syn.category) {
      const catHit = places.find((p) => p.category === syn.category);
      if (catHit) return catHit;
    }
  }
  return best?.place ?? null;
}

const T = {
  en: {
    unknown: "I don't have verified information about that in the campus directory, so I won't guess. Try a building or hostel name, or ask “Where is AB III?”",
    located: (n: string) => `${n} is highlighted on the map. Tap its card for provenance and accuracy status.`,
    routing: (n: string) => `Routing you to ${n} along mapped public paths. Follow the highlighted route and turn-by-turn steps.`,
    tour: 'Starting a guided campus tour. You can pause, skip or exit at any time.',
    facilitiesUnknown: (n: string) => `Interior facilities for ${n} are not verified in my sources, so I can't list rooms or floors. The exterior, category and provenance are on its card.`,
    hello: 'Namaste! Ask me where a building is, how to reach the library, or say “start a tour”. I answer from the campus directory and cite my sources.',
  },
  te: {
    unknown: 'ఆ విషయం గురించి ధృవీకరించిన సమాచారం నా దగ్గర లేదు, కాబట్టి ఊహించను. ఒక భవనం లేదా హాస్టల్ పేరు అడగండి.',
    located: (n: string) => `${n} మ్యాప్‌లో చూపించాను. వివరాల కోసం దాని కార్డు చూడండి.`,
    routing: (n: string) => `${n} కి మ్యాప్ చేసిన దారుల్లో రూట్ చూపిస్తున్నాను.`,
    tour: 'గైడెడ్ క్యాంపస్ టూర్ ప్రారంభిస్తున్నాను.',
    facilitiesUnknown: (n: string) => `${n} లోపలి సౌకర్యాలు నా మూలాల్లో ధృవీకరించబడలేదు.`,
    hello: 'నమస్తే! ఒక భవనం ఎక్కడ ఉందో, లైబ్రరీకి ఎలా వెళ్ళాలో అడగండి.',
  },
  ta: {
    unknown: 'அதைப் பற்றி சரிபார்க்கப்பட்ட தகவல் என்னிடம் இல்லை; ஊகிக்க மாட்டேன். ஒரு கட்டிடம் அல்லது விடுதி பெயரைக் கேளுங்கள்.',
    located: (n: string) => `${n} வரைபடத்தில் காட்டப்பட்டுள்ளது. விவரங்களுக்கு அதன் அட்டையைப் பாருங்கள்.`,
    routing: (n: string) => `${n} க்கு வரைபடப் பாதைகளில் வழி காட்டுகிறேன்.`,
    tour: 'வழிகாட்டும் வளாகச் சுற்றுலாவைத் தொடங்குகிறேன்.',
    facilitiesUnknown: (n: string) => `${n} உள்ளே உள்ள வசதிகள் என் மூலங்களில் சரிபார்க்கப்படவில்லை.`,
    hello: 'வணக்கம்! ஒரு கட்டிடம் எங்கே உள்ளது, நூலகத்திற்கு எப்படி செல்வது என்று கேளுங்கள்.',
  },
} as const;

export interface AssistantContext {
  places: AssistantPlace[];
  /** True when places come from live OSM data. */
  isReal: boolean;
  /** Current route origin id, if any (routes default from Main Gate/library). */
  fromId?: string | null;
}

export function askAssistant(question: string, ctx: AssistantContext): AssistantReply {
  const language = detectLanguage(question);
  const t = T[language];
  const lower = question.toLowerCase();
  const source = ctx.isReal ? ASSISTANT_CITATIONS.osm : ASSISTANT_CITATIONS.schematic;
  const has = (words: string[]) => words.some((w) => lower.includes(w) || question.includes(w));

  if (/^(hi|hello|hey|namaste|నమస్తే|வணக்கம்)\b/i.test(question.trim()) || has(['help', 'what can you do'])) {
    return { text: t.hello, language, action: { type: 'none' }, citations: [source], confidence: 'directory' };
  }

  // Executable simulation mode commands
  if (/\b(walk|walking)\s*mode\b|\bswitch to walk\b|\benter walk\b/.test(lower)) {
    return { text: 'Switching to Walk mode. Use WASD or the joystick to explore campus on foot.', language, action: { type: 'mode', mode: 'walk' }, citations: [source], confidence: 'directory' };
  }
  if (/\b(drive|driving)\s*mode\b|\bswitch to drive\b|\benter drive\b/.test(lower)) {
    return { text: 'Switching to Drive mode. Pick a vehicle and use W/S/A/D or touch pedals on campus roads.', language, action: { type: 'mode', mode: 'drive' }, citations: [source], confidence: 'directory' };
  }
  if (/\b(aerial|drone|overview)\s*mode\b|\bswitch to aerial\b|\breturn to aerial\b/.test(lower)) {
    return { text: 'Returning to Aerial explorer mode.', language, action: { type: 'mode', mode: 'aerial' }, citations: [source], confidence: 'directory' };
  }

  // Executable environment mode commands
  if (/\brainy?\s*mode\b|\bchange to rain|\bswitch to rain|\bmake it rain/.test(lower)) {
    return { text: 'Switched to Rainy mode with overcast sky, animated rainfall, and wet-road ambience.', language, action: { type: 'env', env: 'rain' }, citations: [source], confidence: 'directory' };
  }
  if (/\bmorning\s*mode\b|\bchange to morning|\bswitch to morning/.test(lower)) {
    return { text: 'Switched to Morning mode with soft golden sunlight.', language, action: { type: 'env', env: 'morning' }, citations: [source], confidence: 'directory' };
  }
  if (/\bafternoon\s*mode\b|\bmidday\s*mode\b|\bchange to afternoon|\bswitch to afternoon/.test(lower)) {
    return { text: 'Switched to Afternoon mode with bright daylight.', language, action: { type: 'env', env: 'midday' }, citations: [source], confidence: 'directory' };
  }
  if (/\bevening\s*mode\b|\bsunset\s*mode\b|\bchange to evening|\bswitch to evening/.test(lower)) {
    return { text: 'Switched to Evening mode with warm sunset lighting and campus lamps on.', language, action: { type: 'env', env: 'golden' }, citations: [source], confidence: 'directory' };
  }

  if (/\bsports\s*facilit|\bnearby\s*sports/.test(lower)) {
    return { text: 'Showing sports facilities in the campus directory.', language, action: { type: 'list', category: 'sports' }, citations: [source], confidence: 'directory' };
  }

  const place = findPlace(question, ctx.places);

  if (has(TOUR_WORDS) && !place) {
    const tourId = /parent|family|తల్లిదండ్రులు|பெற்றோர்/.test(lower + question) ? 'parents'
      : /sport|క్రీడా|விளையாட்டு/.test(lower + question) ? 'sports'
      : /food|canteen|ఆహారం|உணவு/.test(lower + question) ? 'food'
      : /first day|new student|orientation/.test(lower) ? 'first-day'
      : 'guided';
    return { text: t.tour, language, action: { type: 'tour', tourId }, citations: [source], confidence: 'directory' };
  }

  if (place && has(FACILITY_WORDS)) {
    const fact = CAMPUS_FACTS.find((f) => f.keywords.some((k) => norm(place.name).includes(norm(k)) || lower.includes(k)));
    if (fact && place.category !== 'library') {
      return { text: fact.text, language, action: { type: 'focus', placeId: place.id }, citations: [fact.citation], confidence: 'verified' };
    }
    if (fact && /library/i.test(place.name)) {
      return { text: fact.text, language, action: { type: 'focus', placeId: place.id }, citations: [fact.citation], confidence: 'verified' };
    }
    return { text: t.facilitiesUnknown(place.name), language, action: { type: 'focus', placeId: place.id }, citations: [source], confidence: 'unknown' };
  }

  if (has(ROUTE_WORDS)) {
    const fromTo = lower.match(/from (.+?) to (.+)/);
    if (fromTo) {
      const origin = findPlace(fromTo[1], ctx.places);
      const dest = findPlace(fromTo[2], ctx.places);
      if (dest) {
        const fromId = origin && origin.id !== dest.id ? origin.id : (ctx.fromId ?? null);
        return { text: t.routing(dest.name), language, action: { type: 'route', fromId, toId: dest.id }, citations: [source], confidence: 'directory' };
      }
    }
  }

  if (place && has(ROUTE_WORDS)) {
    // Fallback route when query only specifies a destination.
    return { text: t.routing(place.name), language, action: { type: 'route', fromId: ctx.fromId ?? null, toId: place.id }, citations: [source], confidence: 'directory' };
  }

  if (place && (has(LOCATE_WORDS) || question.trim().split(/\s+/).length <= 4)) {
    return { text: t.located(place.name), language, action: { type: 'focus', placeId: place.id }, citations: [source], confidence: 'directory' };
  }

  const fact = CAMPUS_FACTS.find((f) => f.keywords.some((k) => lower.includes(k) || question.includes(k)));
  if (fact) {
    return {
      text: fact.text, language,
      action: place ? { type: 'focus', placeId: place.id } : { type: 'none' },
      citations: [fact.citation], confidence: 'verified',
    };
  }

  if (has(['hostel', 'bhavanam', 'హాస్టల్', 'விடுதி'])) {
    return { text: CAMPUS_FACTS[3].text, language, action: { type: 'list', category: 'hostel' }, citations: [ASSISTANT_CITATIONS.official], confidence: 'verified' };
  }

  return { text: t.unknown, language, action: { type: 'none' }, citations: [], confidence: 'unknown' };
}

export const ASSISTANT_CHIPS = [
  'Where is AB III?',
  'How do I reach the library?',
  'Show me the sports ground',
  'Start a virtual campus tour',
  'AB3 ఎక్కడ ఉంది?',
  'நூலகத்திற்கு எப்படி செல்வது?',
];
