import { describe, expect, it } from 'vitest';
import { isOnboardingDone, markOnboardingDone, ONBOARDING_LESSONS, ONBOARDING_STORAGE_KEY } from './OnboardingTutorial';

describe('interactive onboarding tutorial', () => {
  it('defines all 10 sequential campus lessons', () => {
    expect(ONBOARDING_LESSONS).toHaveLength(10);
    expect(ONBOARDING_LESSONS[0].title).toContain('AmritaVerse');
    expect(ONBOARDING_LESSONS[9].title).toContain('AR/VR');
  });

  it('persists completion flag so tutorial does not repeat on every visit', () => {
    const store = new Map<string, string>();
    const s = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
    };
    expect(isOnboardingDone(s)).toBe(false);
    markOnboardingDone(s);
    expect(store.get(ONBOARDING_STORAGE_KEY)).toBe('1');
    expect(isOnboardingDone(s)).toBe(true);
  });
});
