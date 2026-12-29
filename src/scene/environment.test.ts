import { describe, expect, it } from 'vitest';
import { ENVIRONMENT_ORDER, ENVIRONMENT_PRESETS, istNowPreset, presetForIstHour, sunPosition } from './environment';

describe('environment presets', () => {
  it('defines every preset in order with sane values', () => {
    expect(ENVIRONMENT_ORDER).toHaveLength(7);
    for (const id of ENVIRONMENT_ORDER) {
      const p = ENVIRONMENT_PRESETS[id];
      expect(p.id).toBe(id);
      expect(p.sunIntensity).toBeGreaterThan(0);
      expect(p.fogFar).toBeGreaterThan(p.fogNear);
      expect(p.windowGlow).toBeGreaterThanOrEqual(0);
      expect(p.windowGlow).toBeLessThanOrEqual(1);
    }
    expect(ENVIRONMENT_PRESETS.rain.rain).toBe(true);
    expect(ENVIRONMENT_PRESETS.night.stars).toBe(1);
    expect(ENVIRONMENT_PRESETS.night.windowGlow).toBe(1);
  });
  it('maps IST hours to presets', () => {
    expect(presetForIstHour(7)).toBe('morning');
    expect(presetForIstHour(12)).toBe('midday');
    expect(presetForIstHour(17)).toBe('golden');
    expect(presetForIstHour(18.5)).toBe('sunset');
    expect(presetForIstHour(22)).toBe('night');
    expect(presetForIstHour(3)).toBe('night');
  });
  it('IST Now uses Asia/Kolkata (UTC+5:30)', () => {
    // 06:30 UTC = 12:00 IST -> midday; 15:00 UTC = 20:30 IST -> night.
    expect(istNowPreset(new Date('2026-12-29T06:30:00Z'))).toBe('midday');
    expect(istNowPreset(new Date('2026-12-29T15:00:00Z'))).toBe('night');
  });
  it('sun rises in the east and sets in the west', () => {
    expect(sunPosition(ENVIRONMENT_PRESETS.morning).x).toBeGreaterThan(0);
    expect(sunPosition(ENVIRONMENT_PRESETS.sunset).x).toBeLessThan(0);
    expect(sunPosition(ENVIRONMENT_PRESETS.midday).y).toBeGreaterThan(sunPosition(ENVIRONMENT_PRESETS.sunset).y);
  });
});
