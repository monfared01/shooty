import * as THREE from 'three';
import { game } from '../state';
import { WEAPONS } from '../weapons/definitions';
import type { WeaponKey } from '../weapons/definitions';
import { sounds } from '../audio/sounds';
import { updateHUD } from '../ui/hud';
import { gunGroup, setActiveWeaponModel } from '../models/weapons/viewmodel';
import { input } from './input';
import { shoot } from './shooting';
import { startReload, SWITCH_TIME } from './weapon-actions';
import { sampleReloadPose, applyReloadPose, REST_POSE } from './animations';
import { REST_POS } from '../models/weapons/viewmodel';
import { getAds, lerp } from './ads';
import { getArmorLower } from './armor';

type FlashMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

interface SprintPose {
  posX: number;
  dip: number;
  posZ: number;
  rotX: number;
  rotY: number;
  rotZ: number;
}

interface AdsDefault {
  y: number;
  z: number;
}

// Sprint pose parameters per weapon. Blended by sp (0..1).
//   posX/posY/posZ: offsets added to the gun position (posY/dip lowers it)
//   rotX: muzzle tilt (+ up, - down); rotY: yaw; rotZ: roll
const SPRINT_POSE: Record<WeaponKey, SprintPose> = {
  pistol: { posX: 0.06, dip: 0.12, posZ: 0.05, rotX: 0.55, rotY: 0.35, rotZ: -0.2 },
  ar: { posX: 0.08, dip: 0.2, posZ: 0.04, rotX: -0.4, rotY: 0.3, rotZ: 0.12 },
  sniper: { posX: 0.08, dip: 0.22, posZ: 0.04, rotX: -0.45, rotY: 0.3, rotZ: 0.12 },
  mp5: { posX: 0.08, dip: 0.19, posZ: 0.04, rotX: -0.4, rotY: 0.3, rotZ: 0.12 },
};

// Aimed (ADS) gun position, used when the model has no userData.adsOffset.
// x is always centred and the gun is unrotated when aimed. y puts the sight line on
// the screen centre: pistol sights sit at local y 0.09 (x 0), AR red dot at local y 0.14.
const ADS_DEFAULT: Record<WeaponKey, AdsDefault> = {
  pistol: { y: -0.09, z: -0.25 },
  ar: { y: -0.14, z: -0.28 },
  sniper: { y: -0.16, z: -0.28 },
  mp5: { y: -0.13, z: -0.28 },
};

// 0 = weapon ready, 1 = fully sprint-posed (eased so it blends in and out)
let sprintT = 0;

const EYE_RIM_BACK = 0.005; // eyepiece bell rim sits this far behind the lens (sniper.ts)
const EYE_LENS_R = 0.021; // keep in sync with the eye lens in models/weapons/snipe/awp.ts

function smooth(e0: number, e1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

export function updateWeapon(dt: number, moving: boolean, sprinting: boolean): void {
  // ---- weapon cooldowns ----
  if (game.weapon.shootCooldown > 0) game.weapon.shootCooldown -= dt;

  // ---- reload ----
  if (game.weapon.reloading) {
    game.weapon.reloadTimer -= dt;
    if (game.weapon.reloadTimer <= 0) {
      game.weapon.reloading = false;
      game.weapon.ammo = WEAPONS[game.currentWeaponKey].magSize;
      game.magAmmo[game.currentWeaponKey] = game.weapon.ammo;
      sounds.reloadEnd();
      updateHUD();
    }
  }

  // ---- switch: the model is swapped at the midpoint, hidden by the dip ----
  if (game.weapon.switching) {
    game.weapon.switchTimer -= dt;
    if (!game.weapon.switchSwapped && game.weapon.switchTimer <= SWITCH_TIME / 2) {
      game.weapon.switchSwapped = true;
      setActiveWeaponModel(game.currentWeaponKey);
    }
    if (game.weapon.switchTimer <= 0) game.weapon.switching = false;
  }

  // ---- gun recoil ----
  game.weapon.recoilVel += -game.weapon.recoil * 0.5;
  game.weapon.recoilVel *= Math.exp(-8 * dt);
  game.weapon.recoil += game.weapon.recoilVel * dt;
  game.weapon.recoil = Math.max(0, game.weapon.recoil);

  // ---- animation poses ----
  const key = gunGroup.userData.key as WeaponKey;
  const model = gunGroup.userData.activeModel as THREE.Object3D | undefined;

  const pose = game.weapon.reloading
    ? sampleReloadPose(1 - game.weapon.reloadTimer / WEAPONS[key].reloadTime)
    : REST_POSE;

  const swing = game.weapon.switching
    ? Math.sin(Math.min(1, Math.max(0, 1 - game.weapon.switchTimer / SWITCH_TIME)) * Math.PI)
    : 0;

  // ---- gun bob & pose ----
  const adsT = getAds();
  const bobSpeed = moving ? (sprinting ? 16 : 12) : 4;
  const bobAmt = (moving ? 0.012 : 0.003) * lerp(1, 0.25, adsT); // bob ~25% when aimed
  const bobT = performance.now() * 0.001 * bobSpeed;

  const base = REST_POS[key];
  const baseGunX = base.x;
  const baseGunY = base.y;
  const baseGunZ = base.z;

  // aimed pose: sights centred on screen
  const adsOff = model && (model.userData.adsOffset as THREE.Vector3 | undefined);
  const adsDefault = ADS_DEFAULT[key] || ADS_DEFAULT.pistol;
  // adsOffset is a translation relative to the hip pose (models/weapons/*.js)
  let adsY = adsOff && adsOff.isVector3 ? baseGunY + adsOff.y : adsDefault.y;
  let adsZ = adsOff && adsOff.isVector3 ? baseGunZ + adsOff.z : adsDefault.z;
  // scoped weapons (AR): hold the gun so the scope's eyepiece sits `adsEyeDist` in front of the
  // eye (COD-style: the weapon stays visible and you look through the scope from a short distance)
  const eyepiece = model && (model.userData.scopeEyepiece as THREE.Object3D | null | undefined);
  const eyeDist = WEAPONS[key].adsEyeDist;
  // sniper: phase 1 (adsT 0..0.65) raises the gun to the eye, phase 2 pushes the eyepiece right up
  // to the camera as the full-screen scope fades in (see ui/scope.ts)
  const sniper = WEAPONS[key].scoped === true;
  const poseT = sniper ? smooth(0, 0.5, adsT) : adsT;
  if (eyepiece && eyeDist) {
    // end distance: the eyepiece lens (radius EYE_LENS_R) fills exactly the overlay window
    // (86vh diameter, see #scopeWindow) at the full scope FOV, so the hand-off is seamless
    const fovRad = ((WEAPONS[key].scopeFov ?? 12) * Math.PI) / 180;
    // (the rim of the eyepiece bell sits EYE_RIM_BACK behind the lens)
    const dEnd = EYE_LENS_R / (0.86 * Math.tan(fovRad / 2)) - EYE_RIM_BACK;
    const approach = smooth(0.4, 0.75, adsT);
    const d = sniper ? lerp(eyeDist, dEnd, approach) : eyeDist;
    // the scope tube / objective would otherwise be a narrower aperture than the eyepiece and
    // show up as a smaller circle: flare them outwards while the eye closes in
    const flare = model.userData.scopeFlare as
      | { obj: THREE.Object3D; axis: 'y' | 'z' }[]
      | undefined;
    if (sniper && flare) {
      const k = lerp(1, 6, approach);
      for (const f of flare) {
        if (f.axis === 'y') f.obj.scale.set(k, 1, k);
        else f.obj.scale.set(k, k, 1);
      }
    }
    adsZ = -d - eyepiece.position.z;
  }
  // recoil kick on the viewmodel is 40% weaker while aimed
  const kick = game.weapon.recoil * lerp(1, 0.6, adsT);

  // sprint: weapon drops to the right (CoD-style); per-weapon pose parameters.
  // rotX > 0 tips the muzzle up, < 0 points it down.
  sprintT += ((moving && sprinting ? 1 : 0) - sprintT) * Math.min(1, dt * 8);
  const sp = sprintT * sprintT * (3 - 2 * sprintT);
  const sprintPose = SPRINT_POSE[key] || SPRINT_POSE.pistol;

  // hipness: 1 at hip, 0 when fully aimed. Sprint / reload / switch tilts and the
  // hip yaw fade out so the aimed gun is perfectly straight. Recoil kick is kept.
  const hip = 1 - poseT;
  const dip = (pose.tilt * 0.25 + swing * 0.35 + sp * sprintPose.dip) * hip;
  const rot = (pose.tilt * 0.6 + swing * 0.4 + sp * sprintPose.rotX) * hip;

  gunGroup.position.x =
    lerp(baseGunX, 0, poseT) + Math.sin(bobT) * bobAmt + sp * sprintPose.posX * hip;
  gunGroup.position.y =
    lerp(baseGunY, adsY, poseT) + Math.abs(Math.cos(bobT)) * bobAmt - dip + kick * 0.3;
  gunGroup.position.z = lerp(baseGunZ, adsZ, poseT) + kick * 1.5 + sp * sprintPose.posZ * hip;
  gunGroup.rotation.x = -kick * 2 + rot;
  gunGroup.rotation.y = (0.05 + sp * sprintPose.rotY) * hip;
  gunGroup.rotation.z = (pose.tilt * 0.18 + sp * sprintPose.rotZ) * hip;

  // armor use: the gun drops out of view (0..1 blend from armor.js)
  const armorLow = getArmorLower();
  gunGroup.position.y -= armorLow * 0.9;
  gunGroup.position.x += armorLow * 0.15;
  gunGroup.rotation.x -= armorLow * 0.6;

  // reload: mags, left hand and slide/bolt (animations.js); rest pose when not reloading
  if (model) applyReloadPose(model, pose);

  // ---- shoot ----
  if (input.mouseDown) shoot();

  // ---- auto reload after emptying the mag, once the mouse is released ----
  if (
    game.weapon.reloadOnRelease &&
    !input.mouseDown &&
    !game.weapon.reloading &&
    !game.weapon.switching
  ) {
    game.weapon.reloadOnRelease = false;
    if (game.weapon.ammo <= 0) startReload();
  }

  // muzzle flash decay
  const flash = gunGroup.userData.flash as FlashMesh | undefined;
  if (flash && flash.visible) {
    flash.material.opacity -= dt * 12;
    if (flash.material.opacity <= 0) flash.visible = false;
  }
}
