import * as THREE from 'three';

export type WalkCameraMode = 'first-person' | 'over-shoulder' | 'third-person-orbit';
export type WalkAnimState = 'idle' | 'walk' | 'run' | 'turn';

export const WALK_CAM_ORDER: readonly WalkCameraMode[] = [
  'first-person',
  'over-shoulder',
  'third-person-orbit',
];

export const WALK_CAM_LABELS: Record<WalkCameraMode, string> = {
  'first-person': '1st Person',
  'over-shoulder': 'Over-Shoulder',
  'third-person-orbit': '3rd Orbit',
};

export interface AvatarRig {
  group: THREE.Group;
  body: THREE.Group;
  head: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  update: (dt: number, state: WalkAnimState, speedMps: number, headingRad: number) => void;
  dispose: () => void;
}

/** Pure helper returning camera offset & look target for each Walk camera rig. */
export function computeWalkCameraRig(
  playerPos: { x: number; y: number; z: number },
  yawRad: number,
  pitchRad: number,
  mode: WalkCameraMode,
  eyeHeight = 1.68,
): { pos: { x: number; y: number; z: number }; look: { x: number; y: number; z: number } } {
  const sinY = Math.sin(yawRad);
  const cosY = Math.cos(yawRad);
  const fwdX = -sinY;
  const fwdZ = -cosY;
  const rightX = cosY;
  const rightZ = -sinY;
  const groundY = playerPos.y - eyeHeight;

  if (mode === 'first-person') {
    return {
      pos: { x: playerPos.x, y: playerPos.y, z: playerPos.z },
      look: {
        x: playerPos.x + fwdX * Math.cos(pitchRad) * 10,
        y: playerPos.y + Math.sin(pitchRad) * 10,
        z: playerPos.z + fwdZ * Math.cos(pitchRad) * 10,
      },
    };
  }

  if (mode === 'over-shoulder') {
    const back = 3.2;
    const shoulderRight = 0.65;
    const camY = groundY + eyeHeight + 0.55 - Math.sin(pitchRad) * 1.1;
    return {
      pos: {
        x: playerPos.x - fwdX * back + rightX * shoulderRight,
        y: Math.max(groundY + 1.0, camY),
        z: playerPos.z - fwdZ * back + rightZ * shoulderRight,
      },
      look: {
        x: playerPos.x + fwdX * 6 + rightX * 0.25,
        y: groundY + 1.45 + Math.sin(pitchRad) * 4,
        z: playerPos.z + fwdZ * 6 + rightZ * 0.25,
      },
    };
  }

  // Third-person orbit
  const dist = 5.6;
  const elev = Math.max(0.18, Math.min(0.95, 0.36 - pitchRad * 0.55));
  return {
    pos: {
      x: playerPos.x + Math.sin(yawRad) * Math.cos(elev) * dist,
      y: groundY + 1.4 + Math.sin(elev) * dist,
      z: playerPos.z + Math.cos(yawRad) * Math.cos(elev) * dist,
    },
    look: {
      x: playerPos.x,
      y: groundY + 1.35,
      z: playerPos.z,
    },
  };
}

/** Original articulated student avatar with backpack (idle / walk / run / turn). */
export function buildStudentAvatar(): AvatarRig {
  const group = new THREE.Group();
  group.name = 'player-student-avatar';

  const body = new THREE.Group();
  group.add(body);

  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.72 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc89672, roughness: 0.8 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1f1916, roughness: 0.92 });
  const bagMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.78 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65 });

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.24), shirtMat);
  torso.position.y = 1.12;
  torso.castShadow = true;
  body.add(torso);

  // Backpack (signature student silhouette)
  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.16), bagMat);
  backpack.position.set(0, 1.14, 0.19);
  backpack.castShadow = true;
  body.add(backpack);

  const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.05), pantsMat);
  pocket.position.set(0, 1.03, 0.28);
  body.add(pocket);

  // Head + hair cap
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), skinMat);
  head.position.y = 1.56;
  head.castShadow = true;
  body.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.148, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat,
  );
  hair.position.y = 1.57;
  body.add(hair);

  // Articulated arms pivoting from shoulder height (y = 1.36)
  const makeArm = (x: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 1.36, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.28, 0.12), shirtMat);
    sleeve.position.y = -0.14;
    sleeve.castShadow = true;
    pivot.add(sleeve);
    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.26, 0.1), skinMat);
    forearm.position.y = -0.38;
    pivot.add(forearm);
    body.add(pivot);
    return pivot;
  };
  const leftArm = makeArm(-0.27);
  const rightArm = makeArm(0.27);

  // Articulated legs pivoting from hip height (y = 0.84)
  const makeLeg = (x: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.84, 0);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.72, 0.16), pantsMat);
    leg.position.y = -0.36;
    leg.castShadow = true;
    pivot.add(leg);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.24), shoeMat);
    shoe.position.set(0, -0.78, -0.04);
    shoe.castShadow = true;
    pivot.add(shoe);
    body.add(pivot);
    return pivot;
  };
  const leftLeg = makeLeg(-0.11);
  const rightLeg = makeLeg(0.11);

  let phase = 0;
  let lastHeading = 0;
  let turnTilt = 0;

  const update = (dt: number, state: WalkAnimState, speedMps: number, headingRad: number) => {
    let dh = headingRad - lastHeading;
    while (dh > Math.PI) dh -= Math.PI * 2;
    while (dh < -Math.PI) dh += Math.PI * 2;
    lastHeading = headingRad;
    const targetTilt = Math.max(-0.12, Math.min(0.12, dh * 0.45));
    turnTilt += (targetTilt - turnTilt) * Math.min(1, dt * 10);

    group.rotation.y = headingRad;
    body.rotation.z = turnTilt;

    if (state === 'walk' || state === 'run') {
      const rate = state === 'run' ? 11.5 : 7.0;
      const stride = state === 'run' ? 0.72 : 0.44;
      const speedScale = Math.min(1.25, Math.max(0.4, speedMps / (state === 'run' ? 6 : 2.6)));
      phase += dt * rate * speedScale;
      const swing = Math.sin(phase) * stride;
      leftLeg.rotation.x = swing;
      rightLeg.rotation.x = -swing;
      leftArm.rotation.x = -swing * 0.82;
      rightArm.rotation.x = swing * 0.82;
      body.position.y = Math.abs(Math.sin(phase)) * (state === 'run' ? 0.08 : 0.035);
      body.rotation.x = state === 'run' ? -0.14 : -0.04;
    } else {
      phase += dt * 1.8;
      const breath = Math.sin(phase) * 0.014;
      const decay = Math.min(1, dt * 10);
      leftLeg.rotation.x += (0 - leftLeg.rotation.x) * decay;
      rightLeg.rotation.x += (0 - rightLeg.rotation.x) * decay;
      leftArm.rotation.x += (breath - leftArm.rotation.x) * decay;
      rightArm.rotation.x += (-breath - rightArm.rotation.x) * decay;
      body.position.y = breath * 0.6;
      body.rotation.x += (0 - body.rotation.x) * decay;
    }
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

  return { group, body, head, leftArm, rightArm, leftLeg, rightLeg, update, dispose };
}
