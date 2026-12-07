import { camera } from '../core/scene';
import { gunGroup } from '../models/weapons/viewmodel';
import { updateScope } from '../ui/scope';
import { collidesWithWall, getGroundHeight } from '../world/collision';

// First-person death: the player collapses. The weapon drops out of view, the camera
// crumples forward, falls to the ground and rolls onto its side, then stays there.

const FALL_TIME = 1.0;
const LAND_HEIGHT = 0.28; // camera height above the ground once lying down
const DRIFT = 0.7; // how far the body stumbles forward while falling

let active = false;
let t = 0;
let x0 = 0;
let y0 = 0;
let z0 = 0;
let pitch0 = 0;
let yaw0 = 0;
let dirX = 0;
let dirZ = 0;
let roll = 1;

export function isDeathCamActive(): boolean {
  return active;
}

export function startDeathCam(): void {
  if (active) return;
  active = true;
  t = 0;
  x0 = camera.position.x;
  y0 = camera.position.y;
  z0 = camera.position.z;
  pitch0 = camera.rotation.x;
  yaw0 = camera.rotation.y;
  dirX = -Math.sin(yaw0);
  dirZ = -Math.cos(yaw0);
  roll = Math.random() < 0.5 ? -1 : 1;
  updateScope(0, 0);
  gunGroup.visible = false;
}

export function updateDeathCam(dt: number): void {
  if (!active) return;
  t = Math.min(FALL_TIME, t + dt);
  const k = t / FALL_TIME;
  const fall = k * k; // accelerates like a real fall
  const settle = 1 - (1 - k) * (1 - k);

  let x = x0 + dirX * DRIFT * settle;
  let z = z0 + dirZ * DRIFT * settle;
  if (collidesWithWall(x, z, 0.3, y0 - 1.6)) {
    x = x0;
    z = z0;
  }
  const floor = getGroundHeight(x, z, y0 - 1.6) + LAND_HEIGHT;
  camera.position.set(x, y0 + (floor - y0) * fall, z);
  camera.rotation.set(
    pitch0 + (-0.5 - pitch0) * settle,
    yaw0 + roll * 0.25 * settle,
    roll * 1.35 * settle,
    'YXZ',
  );
}

export function resetDeathCam(): void {
  if (!active) return;
  active = false;
  camera.rotation.z = 0;
  gunGroup.visible = true;
}
