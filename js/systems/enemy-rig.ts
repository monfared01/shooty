import * as THREE from 'three';

// Rig helpers for enemy poses. Everything here runs in the enemy's torso
// ("upper") frame, so a solve is a handful of vector ops per arm per frame.

const DOWN = new THREE.Vector3(0, -1, 0);
const UP = new THREE.Vector3(0, 1, 0);
const _m = new THREE.Matrix4();
const _x = new THREE.Vector3();
const _y = new THREE.Vector3();

// Orientation whose +Z axis is the unit vector f, with +Y as close to world up
// as possible (so the rifle never rolls).
export function lookQuat(f: THREE.Vector3, out: THREE.Quaternion): THREE.Quaternion {
  _x.crossVectors(UP, f);
  if (_x.lengthSq() < 1e-10) _x.set(1, 0, 0); // f is vertical: any sideways axis works
  _x.normalize();
  _y.crossVectors(f, _x);
  return out.setFromRotationMatrix(_m.makeBasis(_x, _y, f));
}

// Two-bone IK. S is the shoulder, T the wanted wrist position (same frame),
// pole the direction the elbow bends toward (kept mostly down so the elbow
// never flips up), a / b the upper-arm and forearm lengths.
// Writes the upper-arm and forearm orientations (each maps the bone's rest
// direction -Y onto the bone) into outUpperQ / outForeQ and the elbow
// position into outElbow. An unreachable T is clamped onto the reach sphere.
export function solveArm(
  S: THREE.Vector3,
  T: THREE.Vector3,
  pole: THREE.Vector3,
  a: number,
  b: number,
  outUpperQ: THREE.Quaternion,
  outForeQ: THREE.Quaternion,
  outElbow: THREE.Vector3,
): THREE.Vector3 {
  const dv = new THREE.Vector3().subVectors(T, S);
  if (dv.lengthSq() < 1e-10) dv.set(0, -1, 0);
  const reach = THREE.MathUtils.clamp(dv.length(), Math.abs(a - b) + 1e-3, a + b - 1e-3);
  const D = dv.normalize();

  // Elbow sits on a circle around the shoulder-wrist axis; put it on the pole side.
  const x = (a * a - b * b + reach * reach) / (2 * reach);
  const h = Math.sqrt(Math.max(0, a * a - x * x));
  const perp = pole.clone().addScaledVector(D, -pole.dot(D));
  if (perp.lengthSq() < 1e-8) perp.copy(DOWN).addScaledVector(D, -DOWN.dot(D));
  perp.normalize();

  outElbow.copy(S).addScaledVector(D, x).addScaledVector(perp, h);
  const upperDir = new THREE.Vector3().subVectors(outElbow, S).normalize();
  const foreDir = new THREE.Vector3().copy(S).addScaledVector(D, reach).sub(outElbow).normalize();
  outUpperQ.setFromUnitVectors(DOWN, upperDir);
  outForeQ.setFromUnitVectors(DOWN, foreDir);
  return outElbow;
}
