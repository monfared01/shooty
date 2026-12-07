import * as THREE from 'three';
import { scene, camera } from '../../core/scene';
import { buildPistol } from './pistols/deset-eagle';
import { buildAR } from './assault/m4a1';
import { buildSniper } from './snipe/awp';
import { buildMP5 } from './smg/mp5';
import type { WeaponKey } from '../../weapons/definitions';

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

// Hip-fire rest position of each viewmodel in camera space
export const REST_POS: Record<WeaponKey, THREE.Vector3> = {
  pistol: new THREE.Vector3(0.22, -0.2, -0.36),
  ar: new THREE.Vector3(0.25, -0.22, -0.3),
  sniper: new THREE.Vector3(0.25, -0.23, -0.3),
  mp5: new THREE.Vector3(0.25, -0.22, -0.3),
};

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

  gunGroup.position.copy(REST_POS[key]);
  gunGroup.rotation.y = 0.05;
}
