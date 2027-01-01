import { describe, expect, it } from 'vitest';
import {
  computeDriveCameraRig,
  createVehicleState,
  stepVehiclePhysics,
  VEHICLE_ORDER,
  VEHICLE_SPECS,
} from './vehicleSim';

describe('vehicleSim physics & camera rigs', () => {
  it('exposes all 6 selectable vehicles with campus-safe speed caps', () => {
    expect(VEHICLE_ORDER).toHaveLength(6);
    for (const id of VEHICLE_ORDER) {
      expect(VEHICLE_SPECS[id].maxSpeedKmh).toBeLessThanOrEqual(45);
      expect(VEHICLE_SPECS[id].wheelbase).toBeGreaterThan(0.9);
    }
    expect(VEHICLE_SPECS['electric-car'].isElectric).toBe(true);
    expect(VEHICLE_SPECS.shuttle.isElectric).toBe(true);
    expect(VEHICLE_SPECS['e-scooter'].isElectric).toBe(true);
    expect(VEHICLE_SPECS.bicycle.isElectric).toBe(false);
  });

  it('accelerates forward in D, drains EV battery gently, steers, and respects speed cap', () => {
    let s = createVehicleState('electric-car', 0, 0, 0);
    const initialBattery = s.batteryPct;
    // First accelerate forward and steer gently right (2s), then continue straight to hit speed cap.
    for (let i = 0; i < 40; i++) {
      s = stepVehiclePhysics(s, { throttle: 1, brake: 0, steer: 0.25, parkingBrake: false }, 0.05);
    }
    expect(s.z).toBeLessThan(-5);
    expect(s.x).toBeGreaterThan(0);
    for (let i = 0; i < 120; i++) {
      s = stepVehiclePhysics(s, { throttle: 1, brake: 0, steer: 0, parkingBrake: false }, 0.05);
    }
    expect(s.gear).toBe('D');
    expect(s.speedMps * 3.6).toBeCloseTo(VEHICLE_SPECS['electric-car'].maxSpeedKmh, 1);
    expect(s.distanceKm).toBeGreaterThan(0.05);
    expect(s.headingRad).not.toBe(0);
    expect(s.batteryPct).toBeLessThan(initialBattery);
  });

  it('brakes to a stop with parking brake and allows reverse', () => {
    let s = createVehicleState('hatchback', 0, 0, 0);
    s.gear = 'D';
    s.speedMps = 8;
    for (let i = 0; i < 40; i++) {
      s = stepVehiclePhysics(s, { throttle: 0, brake: 0, steer: 0, parkingBrake: true }, 0.05);
    }
    expect(s.speedMps).toBe(0);
    expect(s.gear).toBe('P');

    for (let i = 0; i < 20; i++) {
      s = stepVehiclePhysics(s, { throttle: 0.8, brake: 0, steer: 0, parkingBrake: false, reverseHeld: true }, 0.05);
    }
    expect(s.gear).toBe('R');
    expect(s.speedMps).toBeLessThan(-1);
  });

  it('returns distinct driver, hood, chase, and orbit camera rigs', () => {
    const s = createVehicleState('electric-car', 5, 10, 0);
    const chase = computeDriveCameraRig(s, 'chase');
    const driver = computeDriveCameraRig(s, 'driver');
    const hood = computeDriveCameraRig(s, 'hood');
    const orbit = computeDriveCameraRig(s, 'orbit', Math.PI / 2);
    expect(chase.pos.z).toBeGreaterThan(s.z);
    expect(hood.pos.z).toBeLessThan(driver.pos.z);
    expect(orbit.pos.x).toBeGreaterThan(s.x);
  });
});
