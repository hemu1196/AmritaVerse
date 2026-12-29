/**
 * Lightweight collision for the walk controller.
 *
 * The player capsule is approximated as a circle (radius in metres) on the
 * ground plane; buildings are axis-aligned bounding boxes (AABBs) in local
 * coordinates. Rotation of a building is handled by expanding its AABB to
 * the rotated footprint's bounding box — slightly conservative (you stop a
 * little early at corners) but simple, stable, and testable. A physics
 * engine (Rapier) is a later roadmap option; see docs/roadmap.md.
 */

export interface Aabb {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface CircleBody {
  x: number;
  z: number;
  radius: number;
}

/** AABB for a (possibly rotated) rectangular footprint centred at (cx, cz). */
export function footprintAabb(
  cx: number,
  cz: number,
  width: number,
  depth: number,
  rotationDeg = 0,
): Aabb {
  const rad = (rotationDeg * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const halfW = (width * cos + depth * sin) / 2;
  const halfD = (width * sin + depth * cos) / 2;
  return { minX: cx - halfW, maxX: cx + halfW, minZ: cz - halfD, maxZ: cz + halfD };
}

/**
 * Push a circle out of an AABB if they overlap. Returns the corrected
 * position (unchanged when there is no overlap). Handles the centre-inside
 * case by pushing out along the smallest penetration axis.
 */
export function resolveCircleAabb(body: CircleBody, box: Aabb): { x: number; z: number } {
  const closestX = Math.max(box.minX, Math.min(body.x, box.maxX));
  const closestZ = Math.max(box.minZ, Math.min(body.z, box.maxZ));
  const dx = body.x - closestX;
  const dz = body.z - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq > body.radius * body.radius) return { x: body.x, z: body.z };

  if (distSq > 1e-9) {
    const dist = Math.sqrt(distSq);
    const push = body.radius - dist;
    return { x: body.x + (dx / dist) * push, z: body.z + (dz / dist) * push };
  }

  // Centre inside (or exactly on) the box: exit via nearest face.
  const exits = [
    { axis: 'x' as const, value: box.minX - body.radius, depth: body.x - box.minX },
    { axis: 'x' as const, value: box.maxX + body.radius, depth: box.maxX - body.x },
    { axis: 'z' as const, value: box.minZ - body.radius, depth: body.z - box.minZ },
    { axis: 'z' as const, value: box.maxZ + body.radius, depth: box.maxZ - body.z },
  ].sort((a, b) => a.depth - b.depth);
  const exit = exits[0];
  return exit.axis === 'x' ? { x: exit.value, z: body.z } : { x: body.x, z: exit.value };
}

/** Resolve against every collider, then clamp inside world bounds. */
export function resolveCollisions(
  body: CircleBody,
  colliders: Aabb[],
  bounds: Aabb,
): { x: number; z: number } {
  let { x, z } = body;
  // Two passes so corners between two buildings settle instead of jittering.
  for (let pass = 0; pass < 2; pass++) {
    for (const box of colliders) {
      ({ x, z } = resolveCircleAabb({ x, z, radius: body.radius }, box));
    }
  }
  x = Math.max(bounds.minX + body.radius, Math.min(bounds.maxX - body.radius, x));
  z = Math.max(bounds.minZ + body.radius, Math.min(bounds.maxZ - body.radius, z));
  return { x, z };
}

/** Playable world bounds (metres). Foothills backdrop sits outside this. */
export const WORLD_BOUNDS: Aabb = { minX: -260, maxX: 300, minZ: -190, maxZ: 190 };
