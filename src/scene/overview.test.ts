import {describe,it,expect} from 'vitest';
import {campusOverview} from './overview';
import {parseAccent,campusColor} from '../data/visualPalette';
describe('campus overview and accents',()=>{
  it('centres the mapped outline and adjusts for portrait',()=>{
    const p=[{x:-400,z:-350},{x:500,z:-350},{x:500,z:450},{x:-400,z:450}];
    const wide=campusOverview(p,1.8),portrait=campusOverview(p,.55);
    expect(wide.x).toBe(50);expect(wide.z).toBe(50);
    expect(portrait.radius).toBeGreaterThan(wide.radius);expect(portrait.radius).toBeLessThanOrEqual(3000);
  });
  it('validates saved accents and unknown categories',()=>{
    expect(parseAccent('jade')).toBe('jade');expect(parseAccent('invalid')).toBe('midnight');
    expect(campusColor('unknown')).toMatch(/^#[0-9a-f]{6}$/i);
  });
});
