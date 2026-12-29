import { describe, expect, it } from 'vitest';
import { AB1, letteringRuns } from './ab1';

describe('AB1 photo-measured constants (R02/R03)', () => {
  it('facade lettering is the university name, not the block name', () => {
    expect(AB1.facadeLettering).toBe('AMRITA VISHWA VIDYAPEETHAM');
    expect(AB1.facadeLettering).not.toContain('ACADEMIC');
    expect(AB1.mapLabel).toBe('Academic Block I');
  });
  it('counts finials and grouped columns from the photos', () => {
    expect(AB1.ridgeFinials).toBe(7);
    expect(AB1.porticoColumnsPerSide).toBe(3);
    expect(AB1.sideBayColumnsPerSide).toBe(2);
    expect(AB1.wingStoreys).toBe(4);
  });
  it('lettering runs mark word initials for larger capitals', () => {
    const runs = letteringRuns();
    expect(runs.filter((r) => r.initial).map((r) => r.text)).toEqual(['A', 'V', 'V']);
    expect(runs.map((r) => r.text).join('')).toContain('MRITA');
  });
});
