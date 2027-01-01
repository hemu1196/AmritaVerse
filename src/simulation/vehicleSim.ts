import * as THREE from 'three';

export type VehicleType =
  | 'electric-car'
  | 'shuttle'
  | 'hatchback'
  | 'van'
  | 'bicycle'
  | 'e-scooter';

export type DriveGear = 'P' | 'R' | 'N' | 'D';
export type DriveCameraMode = 'chase' | 'driver' | 'hood' | 'orbit';

export const DRIVE_CAM_ORDER: readonly DriveCameraMode[] = ['chase', 'driver', 'hood', 'orbit'];
export const DRIVE_CAM_LABELS: Record<DriveCameraMode, string> = {
  chase: 'Chase',
  driver: 'Driver Eye',
  hood: 'Hood',
  orbit: 'Orbit',
};

export interface VehicleSpec {
  id: VehicleType;
  label: string;
  isElectric: boolean;
  maxSpeedKmh: number;
  reverseMaxKmh: number;
  accelMps2: number;
  brakeMps2: number;
  wheelRadius: number;
  wheelbase: number;
  width: number;
  length: number;
  bodyHeight: number;
  color: number;
  accent: number;
  driverEyeHeight: number;
  driverForwardOffset: number;
  hoodForwardOffset: number;
  hoodHeight: number;
  collisionRadius: number;
  batteryDrainPerKm: number;
}

export const VEHICLE_ORDER: readonly VehicleType[] = [
  'electric-car',
  'shuttle',
  'hatchback',
  'van',
  'bicycle',
  'e-scooter',
];

export const VEHICLE_SPECS: Record<VehicleType, VehicleSpec> = {
  'electric-car': {
    id: 'electric-car', label: 'EV Sedan', isElectric: true,
    maxSpeedKmh: 40, reverseMaxKmh: 14, accelMps2: 7.2, brakeMps2: 11.5,
    wheelRadius: 0.34, wheelbase: 2.65, width: 1.82, length: 4.35, bodyHeight: 1.44,
    color: 0x0ea5e9, accent: 0x38bdf8,
    driverEyeHeight: 1.24, driverForwardOffset: 0.25, hoodForwardOffset: 1.35, hoodHeight: 0.96,
    collisionRadius: 1.8, batteryDrainPerKm: 1.8,
  },
  shuttle: {
    id: 'shuttle', label: 'EV Shuttle', isElectric: true,
    maxSpeedKmh: 30, reverseMaxKmh: 10, accelMps2: 4.6, brakeMps2: 9.0,
    wheelRadius: 0.42, wheelbase: 3.85, width: 2.25, length: 6.4, bodyHeight: 2.65,
    color: 0x0d9488, accent: 0xfef3c7,
    driverEyeHeight: 1.98, driverForwardOffset: 2.15, hoodForwardOffset: 3.05, hoodHeight: 1.28,
    collisionRadius: 2.35, batteryDrainPerKm: 2.6,
  },
  hatchback: {
    id: 'hatchback', label: 'Hatchback', isElectric: false,
    maxSpeedKmh: 40, reverseMaxKmh: 14, accelMps2: 6.4, brakeMps2: 11.0,
    wheelRadius: 0.32, wheelbase: 2.45, width: 1.72, length: 3.85, bodyHeight: 1.48,
    color: 0xef4444, accent: 0xf8fafc,
    driverEyeHeight: 1.22, driverForwardOffset: 0.2, hoodForwardOffset: 1.25, hoodHeight: 0.95,
    collisionRadius: 1.65, batteryDrainPerKm: 0,
  },
  van: {
    id: 'van', label: 'Campus Van', isElectric: false,
    maxSpeedKmh: 35, reverseMaxKmh: 12, accelMps2: 5.0, brakeMps2: 9.8,
    wheelRadius: 0.36, wheelbase: 3.05, width: 1.96, length: 4.85, bodyHeight: 2.05,
    color: 0xf8fafc, accent: 0x2563eb,
    driverEyeHeight: 1.62, driverForwardOffset: 1.2, hoodForwardOffset: 2.2, hoodHeight: 1.15,
    collisionRadius: 1.95, batteryDrainPerKm: 0,
  },
  bicycle: {
    id: 'bicycle', label: 'Bicycle', isElectric: false,
    maxSpeedKmh: 20, reverseMaxKmh: 4, accelMps2: 3.2, brakeMps2: 7.5,
    wheelRadius: 0.34, wheelbase: 1.08, width: 0.56, length: 1.75, bodyHeight: 1.15,
    color: 0x22c55e, accent: 0x1e293b,
    driverEyeHeight: 1.56, driverForwardOffset: -0.05, hoodForwardOffset: 0.55, hoodHeight: 1.02,
    collisionRadius: 0.72, batteryDrainPerKm: 0,
  },
  'e-scooter': {
    id: 'e-scooter', label: 'E-Scooter', isElectric: true,
    maxSpeedKmh: 25, reverseMaxKmh: 5, accelMps2: 4.8, brakeMps2: 9.2,
    wheelRadius: 0.24, wheelbase: 1.26, width: 0.68, length: 1.82, bodyHeight: 1.14,
    color: 0x8b5cf6, accent: 0x38bdf8,
    driverEyeHeight: 1.54, driverForwardOffset: -0.1, hoodForwardOffset: 0.52, hoodHeight: 1.02,
    collisionRadius: 0.78, batteryDrainPerKm: 2.1,
  },
};

export interface VehiclePhysicsState {
  type: VehicleType;
  x: number;
  y: number;
  z: number;
  headingRad: number; // 0 = facing -Z (North)
  speedMps: number;
  gear: DriveGear;
  steerAngleRad: number;
  wheelSpinRad: number;
  batteryPct: number;
  suspensionPitch: number;
  suspensionRoll: number;
  distanceKm: number;
}

export interface VehicleInput {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1 (left) .. +1 (right)
  parkingBrake: boolean;
  reverseHeld?: boolean;
}

export function createVehicleState(type: VehicleType = 'electric-car', x = 0, z = 0, headingRad = 0): VehiclePhysicsState {
  return {
    type, x, y: 0, z, headingRad,
    speedMps: 0,
    gear: 'P',
    steerAngleRad: 0,
    wheelSpinRad: 0,
    batteryPct: 92,
    suspensionPitch: 0,
    suspensionRoll: 0,
    distanceKm: 0,
  };
}

/** Fixed/clamped pure vehicle physics step (km/h capped safely for campus simulation). */
export function stepVehiclePhysics(
  state: VehiclePhysicsState,
  input: VehicleInput,
  rawDt: number,
): VehiclePhysicsState {
  const dt = Math.min(0.05, Math.max(0.001, rawDt));
  const spec = VEHICLE_SPECS[state.type];
  const maxFwd = spec.maxSpeedKmh / 3.6;
  const maxRev = -spec.reverseMaxKmh / 3.6;

  let { speedMps, gear, headingRad, steerAngleRad, wheelSpinRad, batteryPct, suspensionPitch, suspensionRoll, distanceKm } = state;

  // Automatic friendly gear engagement when user presses throttle or reverse from P
  if (input.parkingBrake) {
    gear = 'P';
  } else if (input.reverseHeld && speedMps <= 0.4) {
    gear = 'R';
  } else if (input.throttle > 0.05 && (gear === 'P' || gear === 'N')) {
    gear = 'D';
  }

  const prevSpeed = speedMps;
  const throttle = Math.min(1, Math.max(0, input.throttle));
  const brake = Math.min(1, Math.max(0, input.brake));

  if (input.parkingBrake || gear === 'P') {
    const decel = spec.brakeMps2 * 1.45 * dt;
    speedMps = Math.abs(speedMps) <= decel ? 0 : speedMps - Math.sign(speedMps) * decel;
  } else if (gear === 'N') {
    const drag = (1.6 + brake * spec.brakeMps2) * dt;
    speedMps = Math.abs(speedMps) <= drag ? 0 : speedMps - Math.sign(speedMps) * drag;
  } else if (gear === 'R') {
    if (speedMps > 0.1) {
      const decel = spec.brakeMps2 * dt;
      speedMps = Math.max(0, speedMps - decel);
    } else if (input.reverseHeld || throttle > 0) {
      const eff = Math.max(throttle, input.reverseHeld ? 0.72 : 0);
      speedMps = Math.max(maxRev, speedMps - eff * spec.accelMps2 * 0.65 * dt);
    } else {
      const drag = 2.4 * dt;
      speedMps = Math.abs(speedMps) <= drag ? 0 : speedMps - Math.sign(speedMps) * drag;
    }
    if (brake > 0) {
      const decel = brake * spec.brakeMps2 * dt;
      speedMps = Math.abs(speedMps) <= decel ? 0 : speedMps - Math.sign(speedMps) * decel;
    }
  } else {
    // D — forward drive
    if (brake > 0 && speedMps > 0.15) {
      speedMps = Math.max(0, speedMps - brake * spec.brakeMps2 * dt);
    } else if (brake > 0 && speedMps <= 0.15) {
      // Smooth hold-brake to reverse feel (classic game UX)
      gear = 'R';
      speedMps = Math.max(maxRev, speedMps - brake * spec.accelMps2 * 0.5 * dt);
    } else if (throttle > 0) {
      speedMps = Math.min(maxFwd, speedMps + throttle * spec.accelMps2 * dt);
    } else {
      const drag = 2.2 * dt;
      speedMps = Math.abs(speedMps) <= drag ? 0 : speedMps - Math.sign(speedMps) * drag;
    }
  }

  // Smooth steering wheel response & bicycle-model yaw rate
  const maxSteerRad = 0.52;
  const targetSteer = -Math.max(-1, Math.min(1, input.steer)) * maxSteerRad;
  steerAngleRad += (targetSteer - steerAngleRad) * Math.min(1, dt * 8.5);
  if (Math.abs(speedMps) > 0.04) {
    const yawRate = (speedMps / spec.wheelbase) * Math.tan(steerAngleRad);
    headingRad += yawRate * dt;
  }

  // Integrate world position (heading 0 = -Z North)
  const fx = -Math.sin(headingRad);
  const fz = -Math.cos(headingRad);
  const ds = speedMps * dt;
  const x = state.x + fx * ds;
  const z = state.z + fz * ds;

  // Wheels & battery
  wheelSpinRad += ds / Math.max(0.18, spec.wheelRadius);
  const stepKm = Math.abs(ds) / 1000;
  distanceKm += stepKm;
  if (spec.isElectric && stepKm > 0) {
    const accelMag = (speedMps - prevSpeed) / dt;
    const regen = accelMag < -1.5 ? 0.008 * Math.abs(accelMag) * dt : 0;
    batteryPct = Math.max(5, Math.min(100, batteryPct - stepKm * spec.batteryDrainPerKm + regen));
  }

  // Subtle suspension squat / dive / body roll
  const longAccel = (speedMps - prevSpeed) / dt;
  const targetPitch = Math.max(-0.045, Math.min(0.045, -longAccel * 0.0045));
  const latAccel = speedMps * (Math.abs(steerAngleRad) * (speedMps >= 0 ? Math.sign(steerAngleRad) : -Math.sign(steerAngleRad))) * 0.45;
  const targetRoll = Math.max(-0.055, Math.min(0.055, -latAccel * 0.012));
  suspensionPitch += (targetPitch - suspensionPitch) * Math.min(1, dt * 10);
  suspensionRoll += (targetRoll - suspensionRoll) * Math.min(1, dt * 10);

  return {
    type: state.type,
    x, y: state.y, z,
    headingRad,
    speedMps,
    gear,
    steerAngleRad,
    wheelSpinRad,
    batteryPct,
    suspensionPitch,
    suspensionRoll,
    distanceKm,
  };
}

/** Pure helper returning camera position & look target for each Drive perspective. */
export function computeDriveCameraRig(
  state: VehiclePhysicsState,
  camMode: DriveCameraMode,
  orbitYawOffset = 0,
): { pos: { x: number; y: number; z: number }; look: { x: number; y: number; z: number } } {
  const spec = VEHICLE_SPECS[state.type];
  const fx = -Math.sin(state.headingRad);
  const fz = -Math.cos(state.headingRad);

  if (camMode === 'driver') {
    const px = state.x + fx * spec.driverForwardOffset;
    const pz = state.z + fz * spec.driverForwardOffset;
    const py = state.y + spec.driverEyeHeight;
    return { pos: { x: px, y: py, z: pz }, look: { x: px + fx * 18, y: py - 0.15, z: pz + fz * 18 } };
  }
  if (camMode === 'hood') {
    const px = state.x + fx * spec.hoodForwardOffset;
    const pz = state.z + fz * spec.hoodForwardOffset;
    const py = state.y + spec.hoodHeight;
    return { pos: { x: px, y: py, z: pz }, look: { x: px + fx * 22, y: py - 0.25, z: pz + fz * 22 } };
  }
  if (camMode === 'orbit') {
    const yaw = state.headingRad + orbitYawOffset;
    const dist = Math.max(7.2, spec.length * 1.9);
    return {
      pos: {
        x: state.x + Math.sin(yaw) * dist,
        y: state.y + Math.max(3.2, spec.bodyHeight * 1.85),
        z: state.z + Math.cos(yaw) * dist,
      },
      look: { x: state.x, y: state.y + spec.bodyHeight * 0.55, z: state.z },
    };
  }
  // Chase camera
  const back = Math.max(7.5, spec.length * 1.85) + Math.abs(state.speedMps) * 0.28;
  const yaw = state.headingRad + orbitYawOffset * 0.25;
  return {
    pos: {
      x: state.x + Math.sin(yaw) * back,
      y: state.y + Math.max(3.8, spec.bodyHeight * 2.0) + Math.abs(state.speedMps) * 0.08,
      z: state.z + Math.cos(yaw) * back,
    },
    look: { x: state.x + fx * 8, y: state.y + spec.bodyHeight * 0.58, z: state.z + fz * 8 },
  };
}

export interface VehicleRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Mesh[];
  frontWheelPivots: THREE.Group[];
  sync: (state: VehiclePhysicsState, nightOn: boolean) => void;
  dispose: () => void;
}

/** Original multi-part procedural 3D vehicle models with rotating wheels & headlights. */
export function buildVehicleRig(type: VehicleType): VehicleRig {
  const spec = VEHICLE_SPECS[type];
  const group = new THREE.Group();
  group.name = `player-vehicle-${type}`;

  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const primaryMat = new THREE.MeshStandardMaterial({ color: spec.color, roughness: 0.34, metalness: 0.42 });
  const accentMat = new THREE.MeshStandardMaterial({ color: spec.accent, roughness: 0.45, metalness: 0.25 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.14, metalness: 0.78 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfff8dc, emissive: 0xffe4a0, emissiveIntensity: 0.4 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.3 });

  const wheels: THREE.Mesh[] = [];
  const frontWheelPivots: THREE.Group[] = [];

  const addWheel = (x: number, y: number, z: number, front: boolean, thin = false) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    const wMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(spec.wheelRadius, spec.wheelRadius, thin ? 0.08 : 0.24, 12),
      tireMat,
    );
    wMesh.rotation.z = Math.PI / 2;
    wMesh.castShadow = true;
    pivot.add(wMesh);
    bodyGroup.add(pivot);
    wheels.push(wMesh);
    if (front) frontWheelPivots.push(pivot);
  };

  if (type === 'bicycle' || type === 'e-scooter') {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.12, type === 'bicycle' ? 0.1 : 0.18, spec.length * 0.72), primaryMat);
    frame.position.set(0, spec.wheelRadius + 0.18, 0);
    frame.castShadow = true;
    bodyGroup.add(frame);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.85, 6), accentMat);
    stem.position.set(0, spec.wheelRadius + 0.56, -spec.wheelbase * 0.42);
    bodyGroup.add(stem);

    const bar = new THREE.Mesh(new THREE.BoxGeometry(spec.width, 0.06, 0.06), accentMat);
    bar.position.set(0, spec.wheelRadius + 0.96, -spec.wheelbase * 0.42);
    bodyGroup.add(bar);

    // Rider silhouette
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.32), tireMat);
    seat.position.set(0, spec.wheelRadius + 0.46, spec.wheelbase * 0.18);
    bodyGroup.add(seat);

    const riderTorso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.48, 0.2), new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.75 }));
    riderTorso.position.set(0, spec.wheelRadius + 0.76, spec.wheelbase * 0.1);
    riderTorso.rotation.x = -0.18;
    bodyGroup.add(riderTorso);

    const riderHead = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshStandardMaterial({ color: 0xc89672, roughness: 0.8 }));
    riderHead.position.set(0, spec.wheelRadius + 1.12, spec.wheelbase * 0.05);
    bodyGroup.add(riderHead);

    addWheel(0, spec.wheelRadius, -spec.wheelbase / 2, true, true);
    addWheel(0, spec.wheelRadius, spec.wheelbase / 2, false, true);
  } else {
    const chassisH = type === 'shuttle' ? 1.05 : type === 'van' ? 0.78 : 0.56;
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(spec.width, chassisH, spec.length), primaryMat);
    chassis.position.y = spec.wheelRadius + chassisH * 0.45;
    chassis.castShadow = true;
    bodyGroup.add(chassis);

    const cabinH = spec.bodyHeight - chassisH - 0.18;
    const cabinL = type === 'shuttle' ? spec.length * 0.94 : type === 'van' ? spec.length * 0.84 : spec.length * 0.56;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.9, cabinH, cabinL), type === 'shuttle' ? accentMat : glassMat);
    cabin.position.set(0, spec.wheelRadius + chassisH + cabinH * 0.42, type === 'shuttle' ? 0 : 0.12);
    cabin.castShadow = true;
    bodyGroup.add(cabin);

    if (type === 'shuttle') {
      const band = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.92, cabinH * 0.42, cabinL * 0.98), glassMat);
      band.position.set(0, spec.wheelRadius + chassisH + cabinH * 0.46, 0);
      bodyGroup.add(band);
    }

    // Headlights & taillights
    [-spec.width * 0.34, spec.width * 0.34].forEach((hx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.08), headMat);
      hl.position.set(hx, spec.wheelRadius + chassisH * 0.48, -spec.length / 2 - 0.02);
      bodyGroup.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.08), tailMat);
      tl.position.set(hx, spec.wheelRadius + chassisH * 0.48, spec.length / 2 + 0.02);
      bodyGroup.add(tl);
    });

    const wx = spec.width / 2 - 0.04;
    addWheel(-wx, spec.wheelRadius, -spec.wheelbase / 2, true);
    addWheel(wx, spec.wheelRadius, -spec.wheelbase / 2, true);
    addWheel(-wx, spec.wheelRadius, spec.wheelbase / 2, false);
    addWheel(wx, spec.wheelRadius, spec.wheelbase / 2, false);
  }

  const sync = (state: VehiclePhysicsState, nightOn: boolean) => {
    group.position.set(state.x, state.y, state.z);
    group.rotation.y = state.headingRad;
    bodyGroup.rotation.x = state.suspensionPitch;
    bodyGroup.rotation.z = state.suspensionRoll;
    for (const w of wheels) w.rotation.x = -state.wheelSpinRad;
    for (const p of frontWheelPivots) p.rotation.y = state.steerAngleRad;
    headMat.emissiveIntensity = nightOn ? 2.4 : 0.4;
    tailMat.emissiveIntensity = nightOn ? 1.6 : 0.35;
  };

  const dispose = () => {
    group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.geometry.dispose();
        (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach((m) => m.dispose());
      }
    });
  };

  return { group, bodyGroup, wheels, frontWheelPivots, sync, dispose };
}
