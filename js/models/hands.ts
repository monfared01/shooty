import * as THREE from 'three';
import { rbox, segment, ball } from './shared/shapes';
import { getWeaponMaterials } from './weapons/weapon-materials';

const FINGER_R = 0.0165;

export interface AddHandsOptions {
  skinMat: THREE.Material;
  sleeveMat: THREE.Material;
  rightPos: THREE.Vector3;
  rightRot: number;
  leftPos: THREE.Vector3;
  leftRot: number;
  leftWrap?: 'front' | 'tube';
  tubeCenter?: THREE.Vector3 | null;
  tubeRadius?: number;
}

export interface HandsResult {
  rightHand: THREE.Group;
  leftHand: THREE.Group;
}

// One finger as capsule phalanges. The chain starts at `start` along `dir`
// and each joint bends by `bend` radians about `axis`. A flat nail sits on
// the dorsal side (`dorsal`) of the distal phalanx.
function finger(
  parent: THREE.Object3D,
  start: THREE.Vector3,
  dir: THREE.Vector3,
  lens: readonly number[],
  bend: number,
  axis: THREE.Vector3,
  dorsal: THREE.Vector3,
  skin: THREE.Material,
  nail: THREE.Material,
  r = FINGER_R,
): void {
  const p = start.clone();
  const d = dir.clone().normalize();
  for (let i = 0; i < lens.length; i++) {
    const rr = r * (1 - i * 0.1);
    const end = p.clone().addScaledVector(d, lens[i]!);
    parent.add(segment(p, end, rr, skin, 10));
    p.copy(end);
    d.applyAxisAngle(axis, bend);
  }
  const n = ball(r * 0.6, nail, 8);
  n.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dorsal.clone().normalize());
  n.scale.set(1, 0.3, 1.1);
  n.position.copy(p).addScaledVector(dorsal.clone().normalize(), r * 0.7);
  parent.add(n);
}

// Left-hand fingers wrapping a round tube (AR handguard). The tube axis is z.
// Each finger is a short arc around the tube, stacked along z.
function tubeWrap(
  parent: THREE.Object3D,
  center: THREE.Vector3,
  radius: number,
  zs: readonly number[],
  skin: THREE.Material,
  nail: THREE.Material,
): void {
  const rf = 0.014;
  const R = radius + rf;
  for (const z of zs) {
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k < 4; k++) {
      const a = Math.PI + k * 0.9;
      pts.push(new THREE.Vector3(center.x + R * Math.cos(a), center.y + R * Math.sin(a), z));
    }
    for (let k = 0; k < pts.length - 1; k++)
      parent.add(segment(pts[k]!, pts[k + 1]!, rf, skin, 10));
    const a = Math.PI + 3 * 0.9;
    const dorsal = new THREE.Vector3(Math.cos(a), Math.sin(a), 0);
    const n = ball(rf * 0.6, nail, 8);
    n.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dorsal);
    n.scale.set(1, 0.3, 1.1);
    n.position.copy(pts[3]!).addScaledVector(dorsal, rf * 0.7);
    parent.add(n);
  }
}

// Builds the two hands and forearms for a viewmodel.
// Right hand wraps the grip. Left hand supports the weapon:
//   leftWrap 'front' - fingers wrap the front of a grip / frame (pistol)
//   leftWrap 'tube'  - fingers wrap a round handguard (AR), tubeCenter is in hand-local space
// Both hand groups are returned so animations can move them.
export function addHands(
  g: THREE.Object3D,
  {
    skinMat,
    sleeveMat,
    rightPos,
    rightRot,
    leftPos,
    leftRot,
    leftWrap = 'front',
    tubeCenter = null,
    tubeRadius = 0.045,
  }: AddHandsOptions,
): HandsResult {
  const M = getWeaponMaterials();
  const nail = M.nail;
  const Y = new THREE.Vector3(0, 1, 0);

  // ---- right hand (grip) ----
  const rh = new THREE.Group();
  rh.position.copy(rightPos);
  rh.rotation.x = rightRot;
  rh.add(rbox(0.095, 0.125, 0.125, skinMat, 0.04, 3)); // palm
  // fingers wrap the front of the grip: middle, ring, little (top to bottom)
  const gripYs = [0.012, -0.018, -0.046];
  for (const y of gripYs) {
    const knuckle = ball(0.019, skinMat, 10);
    knuckle.position.set(0.044, y, -0.06);
    rh.add(knuckle);
    finger(
      rh,
      new THREE.Vector3(0.044, y, -0.058),
      new THREE.Vector3(-1, 0, 0),
      [0.03, 0.024, 0.018],
      0.42,
      Y,
      new THREE.Vector3(0, 0, -1),
      skinMat,
      nail,
    );
  }
  // index finger, extended along the trigger guard
  finger(
    rh,
    new THREE.Vector3(-0.01, 0.045, -0.05),
    new THREE.Vector3(0, 0, -1),
    [0.03, 0.025],
    -0.5,
    new THREE.Vector3(1, 0, 0),
    new THREE.Vector3(0, 1, 0),
    skinMat,
    nail,
  );
  // thumb on the left flank of the grip
  finger(
    rh,
    new THREE.Vector3(-0.04, 0.035, -0.01),
    new THREE.Vector3(0, 0, -1),
    [0.03, 0.022],
    -0.2,
    new THREE.Vector3(1, 0, 0),
    new THREE.Vector3(-0.5, 0.8, 0),
    skinMat,
    nail,
    0.019,
  );
  rh.add(
    segment(
      new THREE.Vector3(0, -0.02, 0.06),
      new THREE.Vector3(0.14, -0.42, 0.36),
      0.05,
      sleeveMat,
      16,
    ),
  ); // forearm
  g.add(rh);

  // ---- left hand (support) ----
  const lh = new THREE.Group();
  lh.position.copy(leftPos);
  lh.rotation.x = leftRot;
  lh.add(rbox(0.095, 0.125, 0.12, skinMat, 0.04, 3)); // palm
  if (leftWrap === 'tube') {
    const c = tubeCenter || new THREE.Vector3(0.08, 0, 0);
    tubeWrap(lh, c, tubeRadius, [0.045, 0.015, -0.015, -0.045], skinMat, nail);
  } else {
    const leftYs = [0.01, -0.02, -0.05];
    for (const y of leftYs) {
      const knuckle = ball(0.019, skinMat, 10);
      knuckle.position.set(-0.044, y, -0.06);
      lh.add(knuckle);
      finger(
        lh,
        new THREE.Vector3(-0.044, y, -0.058),
        new THREE.Vector3(1, 0, 0),
        [0.03, 0.024, 0.018],
        -0.42,
        Y,
        new THREE.Vector3(0, 0, -1),
        skinMat,
        nail,
      );
    }
  }
  lh.add(
    segment(
      new THREE.Vector3(0, -0.02, 0.06),
      new THREE.Vector3(-0.1, -0.4, 0.34),
      0.048,
      sleeveMat,
      16,
    ),
  );
  g.add(lh);

  return { rightHand: rh, leftHand: lh };
}
