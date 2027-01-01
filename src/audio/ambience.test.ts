import { describe, expect, it } from 'vitest';
import { DEFAULT_AMBIENCE, distanceAttenuation } from './ambience';

describe('spatial campus ambience attenuation', () => {
  it('attenuates smoothly from 1 inside refDist to 0 past maxDist', () => {
    expect(distanceAttenuation(10, 25, 280)).toBe(1);
    expect(distanceAttenuation(25, 25, 280)).toBe(1);
    expect(distanceAttenuation(152.5, 25, 280)).toBeCloseTo(0.5, 4);
    expect(distanceAttenuation(300, 25, 280)).toBe(0);
    expect(distanceAttenuation(Number.NaN)).toBe(1);
  });

  it('starts muted by default until user enables audio', () => {
    expect(DEFAULT_AMBIENCE.enabled).toBe(false);
    expect(DEFAULT_AMBIENCE.masterVolume).toBeGreaterThan(0);
    expect(DEFAULT_AMBIENCE.masterVolume).toBeLessThanOrEqual(1);
  });
});
