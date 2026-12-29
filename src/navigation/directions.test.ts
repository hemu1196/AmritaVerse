import { describe, expect, it } from 'vitest';
import { bearingOf, compassOf, directionsFromRoute } from './directions';

describe('turn-by-turn directions', () => {
  it('bearings follow north-up local metres', () => {
    expect(bearingOf(0, -10)).toBeCloseTo(0); // north
    expect(bearingOf(10, 0)).toBeCloseTo(90); // east
    expect(bearingOf(0, 10)).toBeCloseTo(180); // south
    expect(compassOf(45)).toBe('north-east');
  });
  it('straight route is one head step plus arrival', () => {
    const steps = directionsFromRoute([[0, 0], [0, -50], [1, -120]], 'Central Library');
    expect(steps).toHaveLength(2);
    expect(steps[0].instruction).toContain('Head north');
    expect(steps[1].instruction).toContain('Central Library');
  });
  it('detects left and right turns with distances', () => {
    const right = directionsFromRoute([[0, 0], [0, -100], [80, -100]]);
    expect(right[1].kind).toBe('right');
    expect(right[1].distanceM).toBeCloseTo(80);
    const left = directionsFromRoute([[0, 0], [0, -100], [-60, -100]]);
    expect(left[1].kind).toBe('left');
  });
  it('handles degenerate routes honestly', () => {
    const steps = directionsFromRoute([[5, 5]], 'AB III');
    expect(steps[0].kind).toBe('arrive');
  });
});
