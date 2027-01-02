import * as THREE from 'three';

export type ParkedVehicleKind = 'car' | 'suv' | 'ev' | 'van' | 'bus' | 'two-wheeler';

export interface ParkedVehicleSlot {
  id: string;
  lot: string;
  kind: ParkedVehicleKind;
  x: number; // campus.glb local X
  z: number; // campus.glb local Z
  headingRad: number;
  color: number;
  radius: number; // collision clearance radius
}

const CAR_COLORS = [0xe2e8f0, 0x334155, 0x1d4ed8, 0xdc2626, 0x0ea5e9, 0x64748b, 0xf8fafc, 0x0f766e];
const BUS_COLORS = [0xf59e0b, 0x0d9488, 0xf8fafc];
const TWO_COLORS = [0x1e293b, 0x2563eb, 0xdc2626, 0x16a34a, 0xe2e8f0, 0x8b5cf6];

/**
 * Generates deterministic, realistically spaced parking slots inside verified
 * campus_meta.json parking/forecourt zones (with intentional empty bays!).
 */
export function generateCampusParkingSlots(): ParkedVehicleSlot[] {
  const slots: ParkedVehicleSlot[] = [];

  // 1. Bank & Post Office Forecourt — car parking (center [11.25, -9.86, 327.0], r=33.91)
  const carKinds: ParkedVehicleKind[] = ['car', 'ev', 'suv', 'car', 'car', 'ev'];
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 6; i++) {
      // Leave realistic empty bays!
      if ((row === 0 && i === 2) || (row === 1 && i === 4)) continue;
      slots.push({
        id: `bank-car-${row}-${i}`,
        lot: 'Bank & Post Office Forecourt',
        kind: carKinds[(row * 6 + i) % carKinds.length],
        x: -2.0 + i * 3.8,
        z: 317.5 + row * 12.5,
        headingRad: row === 0 ? 0 : Math.PI,
        color: CAR_COLORS[(row * 5 + i * 3) % CAR_COLORS.length],
        radius: 1.55,
      });
    }
  }

  // 2. Stores Parking & Ambulance Yard — buses & campus vans (center [112.74, -1.56, 79.27], r=13.23)
  const heavy: { kind: ParkedVehicleKind; dx: number; dz: number; r: number }[] = [
    { kind: 'bus', dx: -6.5, dz: -2.2, r: 2.3 },
    { kind: 'bus', dx: 0.2, dz: -2.2, r: 2.3 },
    { kind: 'van', dx: 6.4, dz: -2.0, r: 1.85 },
    { kind: 'van', dx: -3.2, dz: 6.8, r: 1.85 },
  ];
  heavy.forEach((h, i) => {
    slots.push({
      id: `stores-heavy-${i}`,
      lot: 'Stores Parking & Ambulance Yard',
      kind: h.kind,
      x: 112.74 + h.dx,
      z: 79.27 + h.dz,
      headingRad: Math.PI / 2,
      color: h.kind === 'bus' ? BUS_COLORS[i % BUS_COLORS.length] : 0xf8fafc,
      radius: h.r,
    });
  });

  // 3. Main Gate Cycle & Two-Wheeler Parking (center [-47.0, -11.66, 330.5], r=16.01)
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 8; i++) {
      if (row === 1 && (i === 2 || i === 6)) continue;
      slots.push({
        id: `gate-bike-${row}-${i}`,
        lot: 'Main Gate Cycle Parking',
        kind: 'two-wheeler',
        x: -54.0 + i * 1.9,
        z: 326.5 + row * 4.5,
        headingRad: 0,
        color: TWO_COLORS[(row * 7 + i) % TWO_COLORS.length],
        radius: 0.6,
      });
    }
  }

  return slots;
}

/** Pure test helper returning any overlapping pair of parked vehicle slots. */
export function findParkingOverlaps(slots: ParkedVehicleSlot[]): [string, string][] {
  const overlaps: [string, string][] = [];
  for (let i = 0; i < slots.length; i++) {
    for (let j = i + 1; j < slots.length; j++) {
      const a = slots[i];
      const b = slots[j];
      const d = Math.hypot(a.x - b.x, a.z - b.z);
      if (d < a.radius + b.radius + 0.15) overlaps.push([a.id, b.id]);
    }
  }
  return overlaps;
}

/**
 * Builds GPU-instanced parked campus vehicles with subtle ground contact shadows,
 * snapping every vehicle cleanly onto `campus.glb`'s real ground elevation.
 */
export function buildCampusParkingGroup(
  getLocalGroundY: (lx: number, lz: number) => number,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'campus-parking-instanced';

  const slots = generateCampusParkingSlots();
  const cars = slots.filter((s) => s.kind === 'car' || s.kind === 'ev' || s.kind === 'suv');
  const vans = slots.filter((s) => s.kind === 'van');
  const buses = slots.filter((s) => s.kind === 'bus');
  const bikes = slots.filter((s) => s.kind === 'two-wheeler');

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x090f18, transparent: true, opacity: 0.34, depthWrite: false });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.18, metalness: 0.65 });

  const makeBoxGroup = (
    list: ParkedVehicleSlot[],
    w: number,
    h: number,
    l: number,
    cabinH: number,
    cabinL: number,
  ) => {
    if (!list.length) return;
    const body = new THREE.InstancedMesh(
      new THREE.BoxGeometry(w, h, l),
      new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0.36 }),
      list.length,
    );
    const cabin = new THREE.InstancedMesh(
      new THREE.BoxGeometry(w * 0.88, cabinH, cabinL),
      glassMat,
      list.length,
    );
    const shadow = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(w + 0.35, l + 0.35).rotateX(-Math.PI / 2),
      shadowMat,
      list.length,
    );
    list.forEach((s, i) => {
      const gy = getLocalGroundY(s.x, s.z);
      const sy = s.kind === 'suv' ? 1.18 : 1.0;
      dummy.position.set(s.x, gy + 0.28 + (h * sy) / 2, s.z);
      dummy.rotation.set(0, s.headingRad, 0);
      dummy.scale.set(1, sy, 1);
      dummy.updateMatrix();
      body.setMatrixAt(i, dummy.matrix);
      col.setHex(s.color);
      body.setColorAt(i, col);

      dummy.position.set(s.x, gy + 0.28 + h * sy + cabinH / 2 - 0.05, s.z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      cabin.setMatrixAt(i, dummy.matrix);

      dummy.position.set(s.x, gy + 0.08, s.z);
      dummy.updateMatrix();
      shadow.setMatrixAt(i, dummy.matrix);
    });
    body.instanceMatrix.needsUpdate = true;
    body.instanceColor!.needsUpdate = true;
    body.castShadow = true;
    body.receiveShadow = true;
    cabin.instanceMatrix.needsUpdate = true;
    shadow.instanceMatrix.needsUpdate = true;
    group.add(shadow, body, cabin);
  };

  makeBoxGroup(cars, 1.78, 0.72, 4.15, 0.56, 2.15);
  makeBoxGroup(vans, 1.94, 0.92, 4.75, 0.78, 3.8);
  makeBoxGroup(buses, 2.35, 1.25, 8.2, 1.05, 7.6);

  if (bikes.length) {
    const bikeInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.45, 0.92, 1.65),
      new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.3 }),
      bikes.length,
    );
    bikes.forEach((s, i) => {
      const gy = getLocalGroundY(s.x, s.z);
      dummy.position.set(s.x, gy + 0.5, s.z);
      dummy.rotation.set(0, s.headingRad, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bikeInst.setMatrixAt(i, dummy.matrix);
      col.setHex(s.color);
      bikeInst.setColorAt(i, col);
    });
    bikeInst.instanceMatrix.needsUpdate = true;
    bikeInst.instanceColor!.needsUpdate = true;
    group.add(bikeInst);
  }

  return group;
}
