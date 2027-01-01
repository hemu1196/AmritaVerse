import type { LocalPoint } from '../gis/projection';

/** IDs authored from the bundled OSM snapshot. Never substitute by name alone. */
export const FULL_EXTERIOR_IDS = new Set(['way/380702789', 'way/380829415']);

/** Snapshot model must not silently replace changed geography. Winding/start independent. */
export function footprintMatches(expected: readonly number[][], current: readonly LocalPoint[], tolerance = 0.15): boolean {
  if (expected.length !== current.length || !expected.length) return false;
  const used = new Set<number>();
  return expected.every(([x, z]) => {
    const index = current.findIndex((p, i) => !used.has(i) && Math.hypot(p.x - x, p.z - z) <= tolerance);
    if (index < 0) return false;
    used.add(index);
    return true;
  });
}
