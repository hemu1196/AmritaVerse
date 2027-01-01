import { describe, expect, it } from 'vitest';
import {
  amritaVerseToRefXZ,
  QUALITY_AGENT_BUDGETS,
  REF_OFFSET_X,
  REF_OFFSET_Z,
  refToAmritaVerseXZ,
  SIMULATION_PRESET_FACTORS,
} from './authorizedCoord';

describe('authorized campus coordinate alignment & budgets', () => {
  it('aligns reference origin (10.9027, 76.9006) southeast of AmritaVerse origin (10.9036, 76.8997)', () => {
    expect(REF_OFFSET_X).toBeGreaterThan(95);
    expect(REF_OFFSET_X).toBeLessThan(102);
    expect(REF_OFFSET_Z).toBeGreaterThan(97);
    expect(REF_OFFSET_Z).toBeLessThan(103);
  });

  it('round-trips coordinates accurately between reference and AmritaVerse frames', () => {
    const [ax, az] = refToAmritaVerseXZ(243.776, 237.157);
    expect(ax).toBeCloseTo(342, 0);
    expect(az).toBeCloseTo(337, 0);
    const [rx, rz] = amritaVerseToRefXZ(ax, az);
    expect(rx).toBeCloseTo(243.776, 4);
    expect(rz).toBeCloseTo(237.157, 4);
  });

  it('enforces exact requested quality budgets and daily simulation presets', () => {
    expect(QUALITY_AGENT_BUDGETS.low.pedestrians).toBe(20);
    expect(QUALITY_AGENT_BUDGETS.low.vehicles).toBe(10);
    expect(QUALITY_AGENT_BUDGETS.medium.pedestrians).toBe(60);
    expect(QUALITY_AGENT_BUDGETS.medium.vehicles).toBe(25);
    expect(QUALITY_AGENT_BUDGETS.high.pedestrians).toBe(120);
    expect(QUALITY_AGENT_BUDGETS.high.vehicles).toBe(50);
    expect(QUALITY_AGENT_BUDGETS.ultra.pedestrians).toBe(200);
    expect(QUALITY_AGENT_BUDGETS.ultra.vehicles).toBe(80);
    expect(SIMULATION_PRESET_FACTORS.night.pedFactor).toBeLessThan(SIMULATION_PRESET_FACTORS.morning.pedFactor);
  });
});
