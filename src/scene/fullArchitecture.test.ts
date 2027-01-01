import { describe, expect, it } from 'vitest';
import { footprintMatches } from './fullArchitecture';

describe('snapshot exterior placement', () => {
  const footprint = [[1, 2], [4, 2], [4, 6]];
  it('accepts reordered footprint vertices within tolerance', () => {
    expect(footprintMatches(footprint, [{x:4,z:6},{x:1.02,z:2},{x:4,z:2}])).toBe(true);
  });
  it('rejects changed topology and geometry', () => {
    expect(footprintMatches(footprint, [{x:1,z:2},{x:4,z:2},{x:5,z:6}])).toBe(false);
    expect(footprintMatches(footprint, [{x:1,z:2}])).toBe(false);
  });
});
