import { describe, expect, it, vi } from 'vitest';
import { parseOsm, type OverpassResponse } from '../gis/osm';
import snapshot from '../../public/geojson/amrita-osm-snapshot.json';
import { buildOsmWorld } from './osmWorld';

describe('geographic world CPU mesh integration',()=>{
  it('builds the real bundled map and retains picking ranges on residence geometry',()=>{
    // Canvas paint is not a screenshot: stub only paint calls to test real buffer generation.
    const noop=()=>{};
    const gradient={addColorStop:noop};
    const ctx={
      fillRect:noop,strokeRect:noop,beginPath:noop,arc:noop,ellipse:noop,fill:noop,
      roundRect:noop,stroke:noop,fillText:noop,createLinearGradient:()=>gradient,
      createRadialGradient:()=>gradient,measureText:(s:string)=>({width:s.length*19}),
    };
    vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>ctx})});
    try{
      const data=parseOsm(snapshot as unknown as OverpassResponse);
      const world=buildOsmWorld(data,true);
      const geometry=world.buildingMesh.geometry;
      const pos=geometry.getAttribute('position'),uv=geometry.getAttribute('uv');
      expect(pos.count).toBe(uv.count);
      expect(pos.array.every(Number.isFinite)).toBe(true);
      expect(uv.array.every(Number.isFinite)).toBe(true);
      const named=data.buildings.filter(b=>b.category==='hostel'&&b.name);
      expect(named.length).toBeGreaterThan(5);
      for(const b of named){
        const range=world.faceRanges.find(r=>r.buildingId===b.id);
        expect(range).toBeDefined();
        expect(range!.endFace).toBeGreaterThan(range!.startFace);
        expect(range!.endFace*3).toBeLessThanOrEqual(pos.count);
        // Recesses and wall bands retain pickability and remain in the geographic footprint envelope.
        for(let v=range!.startFace*3;v<range!.endFace*3;v++){
          if(pos.getX(v)<b.bbox.minX-.5||pos.getX(v)>b.bbox.maxX+.5||
             pos.getZ(v)<b.bbox.minZ-.5||pos.getZ(v)>b.bbox.maxZ+.5) {
            throw new Error('Residence vertex escaped its mapped envelope');
          }
        }
      }
    }finally{vi.unstubAllGlobals();}
  },30000);
});
