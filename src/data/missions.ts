export interface CampusMission {
  id: string;
  title: string;
  hint: string;
  category: 'academic' | 'library' | 'sports' | 'food' | 'orientation';
  match: RegExp;
  reward: string;
}

export interface AchievementBadge {
  id: string;
  title: string;
  requirement: string;
}

export const MISSIONS_STORAGE_KEY = 'av-missions-v1';

export const CAMPUS_MISSIONS: readonly CampusMission[] = [
  { id: 'find-ab1', title: 'Find Academic Block 1', hint: 'Head to the iconic AB-1 School of Engineering & Saraswati Plaza.', category: 'academic', match: /academic block\s*(1|i)\b|\bab[\s-]?1\b/i, reward: 'Campus Landmark' },
  { id: 'visit-library', title: 'Reach Central Library', hint: 'Discover the central 81,000 sq ft library overlooking the garden.', category: 'library', match: /central library|\blibrary\b/i, reward: 'Library Explorer' },
  { id: 'visit-pool', title: 'Visit the Swimming Pool', hint: 'Locate the Olympic-standard campus pool beside AB-3.', category: 'sports', match: /swimming pool|\bpool\b/i, reward: 'Aquatic Tour' },
  { id: 'find-ab3', title: 'Explore Academic Block 3', hint: 'Visit the AB-3 School of Law & computing wing in the NW zone.', category: 'academic', match: /academic block\s*(3|iii)\b|\bab[\s-]?3\b/i, reward: 'Academic Scout' },
  { id: 'find-canteen', title: 'Find the Main Canteen', hint: 'Grab a break at the primary student canteen between AB-1 & AB-2.', category: 'food', match: /main canteen/i, reward: 'Foodie Guide' },
  { id: 'visit-ab2', title: 'Visit Academic Block 2', hint: 'Explore AB-2 beside the central lawn & Sandeepani Hall.', category: 'orientation', match: /academic block\s*(2|ii)\b|\bab[\s-]?2\b/i, reward: 'Freshers Orientation' },
];

export const ACHIEVEMENTS: readonly AchievementBadge[] = [
  { id: 'campus-explorer', title: 'Campus Explorer', requirement: 'Complete 3 campus missions' },
  { id: 'library-explorer', title: 'Library Explorer', requirement: 'Reach Central Library' },
  { id: 'green-traveler', title: 'Green Traveler', requirement: 'Drive an electric vehicle or ride a bicycle' },
  { id: 'freshers-complete', title: 'Freshers Orientation Complete', requirement: 'Complete all 6 campus missions' },
];

export function matchMissionIdsForPlace(placeName: string): string[] {
  return CAMPUS_MISSIONS.filter((m) => m.match.test(placeName)).map((m) => m.id);
}

export function unlockedAchievements(completedMissions: string[], usedGreenVehicle: boolean): string[] {
  const out: string[] = [];
  if (completedMissions.length >= 3) out.push('campus-explorer');
  if (completedMissions.includes('visit-library')) out.push('library-explorer');
  if (usedGreenVehicle) out.push('green-traveler');
  if (completedMissions.length >= CAMPUS_MISSIONS.length) out.push('freshers-complete');
  return out;
}

export function loadCompletedMissions(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): string[] {
  try {
    const raw = storage?.getItem(MISSIONS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export function saveCompletedMissions(ids: string[], storage: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage): void {
  try {
    storage?.setItem(MISSIONS_STORAGE_KEY, JSON.stringify([...new Set(ids)]));
  } catch { /* ignore */ }
}
