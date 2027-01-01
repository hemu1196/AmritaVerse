import type { OsmData } from '../gis/osm';

const smooth = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };

/** Illustrative continuous landscape; not surveyed elevation or DEM. Keeps the entire mapped rectangle flat. */
export function landscapeHeight(x: number, z: number, bounds: OsmData['bounds']): number {
  const dx = Math.max(bounds.minX - x, 0, x - bounds.maxX);
  const dz = Math.max(bounds.minZ - z, 0, z - bounds.maxZ);
  const distance = Math.hypot(dx, dz);
  const blend = smooth((distance - 220) / 1700);
  const ridge = (cx: number, cz: number, wx: number, wz: number, h: number) =>
    h * Math.exp(-(((x - cx) / wx) ** 2) - ((z - cz) / wz) ** 2);
  const hills = ridge(-3350,-1550,1250,2200,620) + ridge(-4450,600,1650,1800,490)
    + ridge(-1700,-4550,2300,1250,540) + ridge(650,-5100,2000,1500,420);
  return blend * (hills * (0.88 + 0.12 * Math.sin(x * .004 + z * .003) * Math.cos(z * .004)) +
    20 + 12 * Math.sin(x * .002) * Math.cos(z * .0029));
}
