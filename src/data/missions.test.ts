import { describe, expect, it } from 'vitest';
import { CAMPUS_MISSIONS, matchMissionIdsForPlace, unlockedAchievements } from './missions';

describe('campus exploration missions & achievements', () => {
  it('matches verified campus landmark names cleanly', () => {
    expect(matchMissionIdsForPlace('Academic Block 1 - School of Engineering')).toContain('find-ab1');
    expect(matchMissionIdsForPlace('Central Library')).toContain('visit-library');
    expect(matchMissionIdsForPlace('Amrita University Pool')).toContain('visit-pool');
    expect(matchMissionIdsForPlace('Main Canteen')).toContain('find-canteen');
  });

  it('unlocks achievements based on progress and eco travel', () => {
    expect(unlockedAchievements([], false)).toEqual([]);
    expect(unlockedAchievements(['visit-library'], true)).toEqual(['library-explorer', 'green-traveler']);
    expect(unlockedAchievements(CAMPUS_MISSIONS.map((m) => m.id), false)).toContain('freshers-complete');
  });
});
