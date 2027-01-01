import { describe, expect, it } from 'vitest';
import { VR_LANDMARKS, clampTabletopScale, stepLandmarkIndex, tabletopScale, wrapYawDeg } from './immersive';

describe('immersive AR/VR transform & landmark helpers (automated — not hardware tested)', () => {
  it('clamps AR tabletop scale to comfortable bounds [0.5, 2.0]', () => {
    expect(clampTabletopScale(0.1)).toBe(0.5);
    expect(clampTabletopScale(1.25)).toBe(1.25);
    expect(clampTabletopScale(9)).toBe(2.0);
    expect(clampTabletopScale(Number.NaN)).toBe(1);
  });

  it('wraps rotation yaw cleanly to [0, 360)', () => {
    expect(wrapYawDeg(-15)).toBe(345);
    expect(wrapYawDeg(375)).toBe(15);
    expect(wrapYawDeg(0)).toBe(0);
  });

  it('cycles stationary VR landmarks smoothly in both directions', () => {
    expect(VR_LANDMARKS.length).toBeGreaterThanOrEqual(5);
    expect(stepLandmarkIndex(0, -1)).toBe(VR_LANDMARKS.length - 1);
    expect(stepLandmarkIndex(VR_LANDMARKS.length - 1, 1)).toBe(0);
  });

  it('computes 85 cm tabletop scale from campus metric bounds', () => {
    expect(tabletopScale({ minX: -500, maxX: 500, minZ: -500, maxZ: 500 })).toBeCloseTo(0.00085, 6);
  });
});
