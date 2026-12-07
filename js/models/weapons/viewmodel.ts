import * as THREE from 'three';
import { scene, camera } from '../../core/scene';
import { buildPistol } from './pistols/deset-eagle';
import { buildAR } from './assault/m4a1';
import { buildSniper } from './snipe/awp';
import { buildMP5 } from './smg/mp5';
import type { WeaponKey } from '../../weapons/definitions';
import { WEAPONS } from '../../weapons/definitions';

export const gunGroup = new THREE.Group();
camera.add(gunGroup);
scene.add(camera);

const pistolModel = buildPistol();
const arModel = buildAR();
const sniperModel = buildSniper();
const mp5Model = buildMP5();

const MODELS: Record<WeaponKey, THREE.Group> = {
  pistol: pistolModel,
  ar: arModel,
  sniper: sniperModel,
  mp5: mp5Model,
};

export function getWeaponRestPosition(key: WeaponKey): THREE.Vector3 {
  const { x, y, z } = WEAPONS[key].presentation.restPosition;
  return new THREE.Vector3(x, y, z);
}

// Each model is built in gun-group space: the group's own position/rotation
// (set below and in weaponUpdate) places it in front of the camera.
// userData on the group: flash, muzzle, adsOffset, scope (AR only), scopeEyepiece.
export function setActiveWeaponModel(key: WeaponKey): void {
  while (gunGroup.children.length) gunGroup.remove(gunGroup.children[0]!);
  const model = MODELS[key];
  gunGroup.add(model);
  gunGroup.userData.activeModel = model;
  gunGroup.userData.key = key;
  gunGroup.userData.flash = model.userData.flash;
  gunGroup.userData.muzzle = model.userData.muzzle;
  gunGroup.userData.adsOffset = model.userData.adsOffset;
  gunGroup.userData.scope = !!model.userData.scope;
  gunGroup.userData.scopeEyepiece = model.userData.scopeEyepiece || null;

  gunGroup.position.copy(getWeaponRestPosition(key));
  gunGroup.rotation.y = 0.05;
}
