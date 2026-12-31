/**
 * Compact royal-blue 3D/2D map label formatter.
 * Full verified building names are always shown when a user selects a place;
 * compact pills prevent overlapping clutter on aerial and mobile views.
 */
export function compactLabel(name: string): string {
  const n = name.trim();
  if (!n) return '';
  if (/academic block\s*(1|i)\b|\bab[\s-]?1\b/i.test(n)) return 'AB-1';
  if (/academic block\s*(2|ii)\b|\bab[\s-]?2\b/i.test(n)) return 'AB-2';
  if (/academic block\s*(3|iii)\b|\bab[\s-]?3\b/i.test(n)) return 'AB-3';
  if (/academic block\s*(4|iv)\b|\bab[\s-]?4\b/i.test(n)) return 'AB-4';
  if (/school of business|\basb\b/i.test(n)) return 'ASB';
  if (/corporate and industry|\bcir\b/i.test(n)) return 'CIR';
  if (/central library/i.test(n)) return 'Library';
  if (/main canteen/i.test(n)) return 'Canteen';
  if (/it canteen/i.test(n)) return 'IT Canteen';
  if (/mba canteen/i.test(n)) return 'MBA Canteen';
  if (/central kitchen/i.test(n)) return 'Kitchen';
  if (/playground/i.test(n)) return 'Playground';
  if (/university pool|swimming pool/i.test(n)) return 'Pool';
  if (/amriteshwari/i.test(n)) return 'Amriteshwari';
  if (/auditorium/i.test(n)) return 'Auditorium';
  if (/saraswati/i.test(n)) return 'Saraswati';
  if (/nataraj/i.test(n)) return 'Natarajar';
  if (/arjuna/i.test(n)) return 'Arjuna';
  if (/guest house/i.test(n)) return 'Guest House';
  if (/fabrication workshop/i.test(n)) return 'Workshop';
  if (/automative|automotive/i.test(n)) return 'Auto Lab';
  if (/aroyga|arogya/i.test(n)) return 'Boys Gym';
  if (/boys gym/i.test(n)) return 'Gym';
  if (/bhavanam\s+mess/i.test(n)) return 'Mess';
  if (/dhanlaxmi/i.test(n)) return 'Bank';
  // Shorten hostel names cleanly ("Maitheyi Bhavanam" -> "Maitheyi")
  const bhav = n.replace(/\s+maharishi\s+bhavanam$/i, '').replace(/\s+bhavanam$/i, '').trim();
  if (bhav.length <= 16) return bhav;
  return `${bhav.slice(0, 14).trim()}…`;
}
