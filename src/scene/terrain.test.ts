import { describe,it,expect } from 'vitest';
import { landscapeHeight } from './terrain';
import { tabletopScale } from './immersive';
const bounds={minX:-1200,maxX:1000,minZ:-1050,maxZ:1050};
describe('continuous illustrative terrain',()=>{
  it('leaves the complete mapped region and a buffer flat',()=>{
    for(const x of [-1300,-1200,0,1000,1100]) for(const z of [-1050,0,1050]) expect(landscapeHeight(x,z,bounds)).toBe(0);
  });
  it('rises toward the distant west without abrupt elevation jumps',()=>{
    expect(landscapeHeight(-3350,-1550,bounds)).toBeGreaterThan(300);
    for(let x=-6000;x<6000;x+=50) expect(Math.abs(landscapeHeight(x+50,-2000,bounds)-landscapeHeight(x,-2000,bounds))).toBeLessThan(100);
  });
  it('fits the tabletop within 85 cm',()=>expect(tabletopScale(bounds)*2200).toBeCloseTo(.85));
});
