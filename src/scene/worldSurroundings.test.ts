import { describe, expect, it } from 'vitest';
import {
  approachRoadSlope,
  approachRoadZ,
  surfacePolygonOffsetBias,
  surroundingsElevation,
} from './worldSurroundings';

describe('worldSurroundings continuous horizon terrain', () => {
  it('tucks beneath campus.glb core to prevent z-fighting and rises smoothly into surrounding terrain', () => {
    const core = surroundingsElevation(0, 0);
    const edge = surroundingsElevation(1250, 0);
    const ghatsWest = surroundingsElevation(-2900, -400);
    const eastRim = surroundingsElevation(4800, 0);

    expect(core).toBeLessThan(-14);
    expect(edge).toBeGreaterThan(core);
    expect(ghatsWest).toBeGreaterThan(edge + 40);
    expect(eastRim).toBeGreaterThan(edge);
  });

  it('produces continuous finite elevations in all four cardinal directions', () => {
    for (const [x, z] of [
      [0, -4000],
      [0, 4000],
      [4000, 0],
      [-4000, 0],
    ]) {
      const y = surroundingsElevation(x, z);
      expect(Number.isFinite(y)).toBe(true);
      expect(y).toBeGreaterThan(-25);
    }
  });

  it('keeps outer mountain rim higher than campus base so no sky gap opens under terrain', () => {
    const campusBase = -12.8;
    for (let deg = 0; deg < 360; deg += 45) {
      const rad = (deg * Math.PI) / 180;
      const rim = surroundingsElevation(Math.cos(rad) * 6500, Math.sin(rad) * 6500);
      expect(rim).toBeGreaterThan(campusBase + 25);
    }
  });

  it('computes tangent slope matching extended southern approach road curvature', () => {
    const x = -1200;
    const dx = 1;
    const approx = (approachRoadZ(x + dx) - approachRoadZ(x - dx)) / (2 * dx);
    expect(approachRoadSlope(x)).toBeCloseTo(approx, 4);
  });

  it('assigns non-destructive polygonOffset priority to athletics track and road overlays above terrain', () => {
    const track = surfacePolygonOffsetBias('GROUND_MainSports');
    const road = surfacePolygonOffsetBias('ROADS_Network');
    const terrain = surfacePolygonOffsetBias('TERRAIN_Campus');
    const building = surfacePolygonOffsetBias('Academic_Block_1');

    expect(track).not.toBeNull();
    expect(road).not.toBeNull();
    expect(terrain).not.toBeNull();
    expect(building).toBeNull();
    expect(track!.factor).toBeLessThan(terrain!.factor);
    expect(road!.factor).toBeLessThan(terrain!.factor);
  });
});
