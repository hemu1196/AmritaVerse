import { describe, expect, it } from 'vitest';
import { computeActiveCounts } from './livingCampus';

describe('living campus quality budgets & presets', () => {
  it('returns zero agents when disabled', () => {
    expect(computeActiveCounts({
      enabled: false, quality: 'ultra', pedDensity: 2, vehDensity: 2,
      electricOnly: false, preset: 'morning', nightLights: false, windEnabled: true,
    })).toEqual({ pedestrians: 0, vehicles: 0 });
  });

  it('caps agent counts strictly to quality tier budgets', () => {
    const low = computeActiveCounts({
      enabled: true, quality: 'low', pedDensity: 2, vehDensity: 2,
      electricOnly: false, preset: 'morning', nightLights: false, windEnabled: true,
    });
    expect(low.pedestrians).toBe(20);
    expect(low.vehicles).toBe(10);

    const night = computeActiveCounts({
      enabled: true, quality: 'high', pedDensity: 1, vehDensity: 1,
      electricOnly: true, preset: 'night', nightLights: true, windEnabled: false,
    });
    expect(night.pedestrians).toBeLessThan(60);
    expect(night.vehicles).toBeLessThan(30);
  });
});
