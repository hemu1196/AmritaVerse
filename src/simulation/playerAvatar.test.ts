import { describe, expect, it } from 'vitest';
import { computeWalkCameraRig, WALK_CAM_ORDER } from './playerAvatar';

describe('playerAvatar walk camera rigs', () => {
  const pos = { x: 10, y: 1.68, z: 20 };

  it('defines three ordered camera perspectives', () => {
    expect(WALK_CAM_ORDER).toEqual(['first-person', 'over-shoulder', 'third-person-orbit']);
  });

  it('keeps first-person camera at eye height facing forward', () => {
    const rig = computeWalkCameraRig(pos, 0, 0, 'first-person');
    expect(rig.pos.y).toBeCloseTo(1.68);
    expect(rig.look.z).toBeLessThan(rig.pos.z);
  });

  it('positions over-shoulder and orbit cameras behind the avatar above ground', () => {
    const ots = computeWalkCameraRig(pos, 0, 0, 'over-shoulder');
    const orb = computeWalkCameraRig(pos, 0, 0, 'third-person-orbit');
    expect(ots.pos.z).toBeGreaterThan(pos.z);
    expect(ots.pos.x).toBeGreaterThan(pos.x); // right shoulder
    expect(ots.pos.y).toBeGreaterThan(1.0);
    expect(orb.pos.z).toBeGreaterThan(ots.pos.z);
    expect(orb.pos.y).toBeGreaterThan(1.5);
  });
});
