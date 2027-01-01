import { describe,expect,it } from 'vitest';
import { residenceBays,residencePalette } from './residenceFacade';
describe('original residence layouts',()=>{
  it('keeps windows inside each footprint edge and storey',()=>{
    for(const height of [3.2,9,16,22]) for(const len of [3.1,7,45,96]){
      const bays=residenceBays(len,height,residencePalette('way/42',false,height));
      expect(bays.length).toBeGreaterThan(0);
      for(const b of bays){
        expect(b.left).toBeGreaterThan(b.cellLeft); expect(b.right).toBeLessThan(b.cellRight);
        expect(b.bottom).toBeGreaterThan(b.floorBottom);expect(b.top).toBeLessThan(b.floorTop);
        expect(b.cellLeft).toBeGreaterThanOrEqual(0);expect(b.cellRight).toBeLessThanOrEqual(len+1e-7);
        expect(b.floorTop).toBeLessThanOrEqual(height+1e-7);
      }
    }
  });
  it('uses a distinct courtyard style and excludes very short edges',()=>{
    expect(residencePalette('x',true,18).style).toBe('court');
    expect(residenceBays(2.5,12,residencePalette('x',false,12))).toEqual([]);
  });
});
