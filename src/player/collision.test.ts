import { describe, expect, it } from 'vitest';
import { footprintAabb, resolveCircleAabb, resolveCollisions, WORLD_BOUNDS } from './collision';

const box = { minX: -10, maxX: 10, minZ: -5, maxZ: 5 };

describe('resolveCircleAabb', () => {
  it('leaves a non-overlapping circle untouched', () => {
    expect(resolveCircleAabb({ x: 30, z: 0, radius: 0.4 }, box)).toEqual({ x: 30, z: 0 });
  });

  it('pushes a circle out of a wall to exactly radius distance', () => {
    const out = resolveCircleAabb({ x: 10.2, z: 0, radius: 0.4 }, box);
    expect(out.x).toBeCloseTo(10.4, 6);
    expect(out.z).toBe(0);
  });

  it('pushes diagonally out of a corner', () => {
    const out = resolveCircleAabb({ x: 10.2, z: 5.2, radius: 0.5 }, box);
    const d = Math.hypot(out.x - 10, out.z - 5);
    expect(d).toBeCloseTo(0.5, 6);
  });

  it('ejects a centre-inside circle through the nearest face', () => {
    const out = resolveCircleAabb({ x: 9, z: 0, radius: 0.4 }, box);
    expect(out.x).toBeCloseTo(10.4, 6);
  });
});

describe('footprintAabb', () => {
  it('unrotated footprint is exact', () => {
    expect(footprintAabb(0, 0, 40, 20)).toEqual({ minX: -20, maxX: 20, minZ: -10, maxZ: 10 });
  });
  it('90-degree rotation swaps width and depth', () => {
    const b = footprintAabb(0, 0, 40, 20, 90);
    expect(b.maxX).toBeCloseTo(10, 6);
    expect(b.maxZ).toBeCloseTo(20, 6);
  });
});

describe('resolveCollisions', () => {
  it('clamps the player inside world bounds', () => {
    const out = resolveCollisions({ x: 9999, z: -9999, radius: 0.4 }, [], WORLD_BOUNDS);
    expect(out.x).toBeCloseTo(WORLD_BOUNDS.maxX - 0.4, 6);
    expect(out.z).toBeCloseTo(WORLD_BOUNDS.minZ + 0.4, 6);
  });
  it('cannot end a step inside a building', () => {
    const out = resolveCollisions({ x: 0, z: 0, radius: 0.4 }, [box], WORLD_BOUNDS);
    const inside = out.x > box.minX && out.x < box.maxX && out.z > box.minZ && out.z < box.maxZ;
    expect(inside).toBe(false);
  });
});
