import type { LocalPoint } from '../gis/projection';

/** IDs authored from the bundled OSM snapshot. Never substitute by name alone. */
export const FULL_EXTERIOR_IDS = new Set([
  'way/380702789', // AB-2 (v9.1 Blender GLB)
  'way/380829415', // AB-3 (v9.1 Blender GLB)
  'way/380702790', // Central Library (v9.2 complete GLB + copper dome)
  'way/380829759', // Amrita School of Business (v9.2 complete GLB + brise-soleil + solar)
  'way/380829757', // Corporate and Industry Relations (v9.2 complete GLB + glazed atrium)
  'way/380829758', // Auditorium (v9.2 complete GLB + ribbed barrel vault)
  'way/546394562', // Main Canteen (v9.2 complete GLB + terracotta hipped roof)
]);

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
