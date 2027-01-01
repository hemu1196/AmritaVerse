import type { LocalPoint } from '../gis/projection';
/** Frame the mapped outline with a margin rather than cropping the university at a fixed radius. */
export function campusOverview(points:readonly LocalPoint[],aspect:number,azimuth=.56,polar=.78) {
  if(!points.length)return {x:0,z:0,radius:840,polar,azimuth};
  const xs=points.map(p=>p.x),zs=points.map(p=>p.z);
  const x=(Math.min(...xs)+Math.max(...xs))/2,z=(Math.min(...zs)+Math.max(...zs))/2;
  const tan=Math.tan(52*Math.PI/360), hw=tan*Math.max(.35,aspect)*.80, vh=tan*.82;
  let radius=340;
  for(const p of points){
    const dx=p.x-x,dz=p.z-z;
    const depth=(dx*Math.sin(azimuth)+dz*Math.cos(azimuth))*Math.sin(polar);
    const right=dx*Math.cos(azimuth)-dz*Math.sin(azimuth);
    const up=(dx*Math.sin(azimuth)+dz*Math.cos(azimuth))*Math.cos(polar);
    radius=Math.max(radius, depth+Math.abs(right)/hw,depth+Math.abs(up)/vh);
  }
  return {x,z,radius:Math.min(3000,radius+45),polar,azimuth};
}
