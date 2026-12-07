import * as THREE from 'three';
import { camera } from '../core/scene';
import { player } from '../entities/player';
import { input } from './input';
import { collidesWithWall, getGroundHeight } from '../world/collision';
import { getMapHalf } from '../world/map';
import { sounds } from '../audio/sounds';
import { updateRecoil, getRecoilKick, getViewAngles, timeSinceLastShot } from './recoil';
import { game } from '../state';
import { WEAPONS } from '../weapons/definitions';
import { updateAds, lerp, HIP_FOV } from './ads';
import { isUsingArmor } from './armor';
import { updateCrosshair } from '../ui/hud';
import { updateScope } from '../ui/scope';

// sprinting is suspended while firing and for this long after the last shot
const SPRINT_SHOT_BLOCK = 0.3;

export interface PlayerUpdateResult {
  moving: boolean;
  sprinting: boolean;
}

export function updatePlayer(dt: number): PlayerUpdateResult {
  updateRecoil(dt);
  const adsT = updateAds(dt);

  const forward = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  const right = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));

  const move = new THREE.Vector3();
  if (input.keys['w']) move.add(forward);
  if (input.keys['s']) move.sub(forward);
  if (input.keys['d']) move.add(right);
  if (input.keys['a']) move.sub(right);

  const weapon = WEAPONS[game.currentWeaponKey];
  const firing = input.mouseDown || timeSinceLastShot() < SPRINT_SHOT_BLOCK;
  // sprinting cancels aiming (a fresh right-click while sprinting starts aim, which stops the sprint)
  const sprintWanted =
    input.keys['shift'] === true && move.lengthSq() > 0 && !firing && !isUsingArmor();
  if (sprintWanted) input.adsHeld = false;
  const sprinting = sprintWanted && !input.adsHeld;
  const speed =
    (sprinting ? player.sprintSpeed : player.walkSpeed) * lerp(1, weapon.adsMoveMul, adsT);

  if (move.lengthSq() > 0) {
    move.normalize().multiplyScalar(speed * dt);
    const newX = player.pos.x + move.x;
    if (!collidesWithWall(newX, player.pos.z, player.radius, player.pos.y - 1.6)) {
      player.pos.x = newX;
    }
    const newZ = player.pos.z + move.z;
    if (!collidesWithWall(player.pos.x, newZ, player.radius, player.pos.y - 1.6)) {
      player.pos.z = newZ;
    }

    // footsteps
    player.stepTimer -= dt * (sprinting ? 1.6 : 1);
    if (player.stepTimer <= 0 && player.onGround) {
      sounds.step();
      player.stepTimer = 0.45;
    }
  }

  // clamp to arena
  const bound = getMapHalf() - 1;
  player.pos.x = Math.max(-bound, Math.min(bound, player.pos.x));
  player.pos.z = Math.max(-bound, Math.min(bound, player.pos.z));

  // jump
  if (input.keys[' '] && player.onGround) {
    player.velY = player.jumpForce;
    player.onGround = false;
    sounds.jump();
  }

  // gravity
  player.velY -= player.gravity * dt;
  player.pos.y += player.velY * dt;

  // ground collision (height-aware: basements and upper floors)
  const groundY = getGroundHeight(player.pos.x, player.pos.z, player.pos.y - 1.6) + 1.6;
  if (player.pos.y <= groundY) {
    if (!player.onGround && player.velY < -3) {
      sounds.land();
    }
    player.pos.y = groundY;
    player.velY = 0;
    player.onGround = true;
  } else {
    player.onGround = false;
  }

  // camera
  camera.position.copy(player.pos);
  const view = getViewAngles(player.pitch, player.yaw);
  camera.rotation.set(view.pitch, view.yaw, 0, 'YXZ');

  // zoom: only touch the projection matrix when the FOV actually changes
  // scoped weapons: modest zoom while the gun comes up, then the scope zoom once the eyepiece is at the eye
  let fov: number;
  if (weapon.scoped) {
    const p = Math.min(1, adsT / 0.5);
    const z = Math.min(1, Math.max(0, (adsT - 0.4) / 0.35));
    const zs = z * z * (3 - 2 * z);
    fov = lerp(lerp(HIP_FOV, weapon.adsFov, p), weapon.scopeFov as number, zs);
  } else {
    fov = lerp(HIP_FOV, weapon.adsFov, adsT);
  }
  if (camera.fov !== fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  updateCrosshair(adsT, getRecoilKick());
  updateScope(adsT);

  return {
    moving: move.lengthSq() > 0 && player.onGround,
    sprinting,
  };
}
