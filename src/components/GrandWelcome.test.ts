import { describe, expect, it } from 'vitest';
import {
  EXPERIENCE_OPTIONS,
  isWelcomeDone,
  markWelcomeDone,
  SHOWCASE_FEATURES,
  WELCOME_STORAGE_KEY,
} from './GrandWelcome';

describe('GrandWelcome experience & showcase', () => {
  it('lists 14 verified capabilities and 6 working experience launchers', () => {
    expect(SHOWCASE_FEATURES).toHaveLength(14);
    expect(EXPERIENCE_OPTIONS.map((e) => e.id)).toEqual([
      'aerial', 'walk', 'drive', 'tours', 'xr', 'learning',
    ]);
    // AR & VR are honestly marked as preview
    expect(SHOWCASE_FEATURES.find((f) => f.id === 'ar')?.status).toBe('preview');
    expect(SHOWCASE_FEATURES.find((f) => f.id === 'vr')?.status).toBe('preview');
  });

  it('persists welcome completion for returning visitors', () => {
    const map = new Map<string, string>();
    const store = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => { map.set(k, v); },
    };
    expect(isWelcomeDone(store)).toBe(false);
    markWelcomeDone(store);
    expect(map.get(WELCOME_STORAGE_KEY)).toBe('1');
    expect(isWelcomeDone(store)).toBe(true);
  });
});
