import * as THREE from 'three';
import { addHands } from '../hands';
import { at, ball, cyl, rbox } from '../shared/shapes';
import { FIREARM_CATALOG, type FirearmKey } from '../../weapons/catalog';
import { WEAPONS } from '../../weapons/definitions';
import { buildAR } from './assault/m4a1';
import { buildPistol } from './pistols/deset-eagle';
import { buildMP5 } from './smg/mp5';
import { buildSniper } from './snipe/awp';
import { buildMag, triggerGuard } from './parts';
import { getWeaponMaterials } from './weapon-materials';

const existingModels = { ar: buildAR, pistol: buildPistol, mp5: buildMP5, sniper: buildSniper };
type NewFirearm = Exclude<FirearmKey, keyof typeof existingModels>;

// Original silhouettes drawn with the same materials and scale as the existing viewmodels.
// Lengths are receiver, muzzle distance and stock respectively.
const shapes: Record<NewFirearm, [number, number, number, 'black' | 'olive' | 'wood' | 'silver']> =
  {
    glock: [0.34, 0.4, 0, 'black'],
    usp: [0.38, 0.5, 0, 'black'],
    p228: [0.31, 0.38, 0, 'silver'],
    elites: [0.37, 0.45, 0, 'silver'],
    fiveseven: [0.4, 0.46, 0, 'olive'],
    m3: [0.52, 1.35, 0.4, 'black'],
    xm1014: [0.57, 1.24, 0.36, 'silver'],
    mac10: [0.45, 0.55, 0.28, 'black'],
    tmp: [0.37, 0.66, 0, 'black'],
    ump45: [0.54, 0.78, 0.4, 'black'],
    p90: [0.62, 0.74, 0.25, 'olive'],
    galil: [0.66, 1.1, 0.4, 'black'],
    famas: [0.68, 0.98, 0.38, 'black'],
    ak47: [0.55, 1.11, 0.42, 'wood'],
    sg552: [0.56, 1.04, 0.38, 'olive'],
    aug: [0.62, 1.04, 0.47, 'olive'],
    scout: [0.63, 1.5, 0.43, 'olive'],
    sg550: [0.68, 1.39, 0.43, 'olive'],
    g3sg1: [0.71, 1.43, 0.45, 'black'],
    m249: [0.72, 1.34, 0.44, 'olive'],
  };

const wood = new THREE.MeshStandardMaterial({ color: 0x84472b, roughness: 0.72 });
const olive = new THREE.MeshStandardMaterial({ color: 0x535738, roughness: 0.8 });
const SIGHT_HEIGHT = 0.151;

function isExistingModel(key: FirearmKey): key is keyof typeof existingModels {
  return Object.hasOwn(existingModels, key);
}

export function buildFirearmModel(key: FirearmKey, viewmodel: boolean): THREE.Group {
  if (isExistingModel(key)) return existingModels[key](viewmodel);
  const [receiverLength, muzzleZ, stock, finish] = shapes[key];
  const { category } = FIREARM_CATALOG[key];
  const pistol = category === 'Pistols';
  const shotgun = category === 'Shotguns';
  const sight = category === 'Sniper rifles' || key === 'aug' || key === 'sg552';
  const bullpup = key === 'aug' || key === 'famas';
  const width = pistol ? 0.076 : key === 'm249' || key === 'p90' ? 0.14 : 0.102;
  const material = getWeaponMaterials();
  const furniture = finish === 'wood' ? wood : finish === 'olive' ? olive : material.polymer;
  const receiverMaterial = finish === 'silver' ? material.steel : material.blackSteel;
  const model = new THREE.Group();
  const receiver = new THREE.Group();
  receiver.add(
    at(
      rbox(width, pistol ? 0.075 : 0.12, receiverLength, receiverMaterial, 0.017),
      0,
      0.034,
      -receiverLength * 0.37,
    ),
  );
  receiver.add(
    at(
      rbox(width * 0.91, 0.031, receiverLength * 0.68, furniture, 0.011),
      0,
      -0.035,
      -receiverLength * 0.34,
    ),
  );
  model.add(receiver);

  const grip = at(rbox(0.067, 0.145, 0.102, furniture, 0.021), 0, -0.112, 0.025);
  grip.rotation.x = -0.24;
  model.add(grip, triggerGuard(material.dark, 0.044, 0.009, -0.055, -0.094));
  if (stock > 0) {
    model.add(
      at(
        rbox(width * 0.8, bullpup ? 0.137 : 0.086, stock, furniture, 0.024),
        0,
        0.015,
        stock * 0.52,
      ),
    );
    model.add(at(rbox(width * 0.93, 0.128, 0.038, material.rubber, 0.012), 0, -0.014, stock));
  }
  if (!pistol) {
    const foreZ = -(receiverLength * 0.68 + muzzleZ * 0.57) * 0.5;
    model.add(
      at(
        rbox(width * 0.87, shotgun ? 0.069 : 0.083, muzzleZ * 0.29, furniture, 0.019),
        0,
        shotgun ? -0.037 : 0.01,
        foreZ,
      ),
    );
    if (shotgun) model.add(barrel(0.021, muzzleZ * 0.72, -0.046, -muzzleZ * 0.45));
  }
  const barrelRadius = key === 'tmp' ? 0.035 : shotgun ? 0.021 : 0.016;
  model.add(barrel(barrelRadius, muzzleZ * 0.8, 0.028, -muzzleZ * 0.59));
  model.add(barrel(barrelRadius * 1.42, 0.075, 0.028, -muzzleZ + 0.025));
  model.add(at(rbox(0.022, 0.034, 0.029, material.dark, 0.005), 0, 0.068, -muzzleZ * 0.87));
  model.add(at(rbox(0.047, 0.035, 0.037, material.dark, 0.006), 0, 0.082, -0.035));
  if (key === 'famas') {
    model.add(at(rbox(0.033, 0.026, 0.38, material.polymer, 0.008), 0, 0.149, -0.21));
    for (const z of [-0.06, -0.36])
      model.add(at(rbox(0.035, 0.072, 0.048, furniture, 0.01), 0, 0.111, z));
  }
  if (sight) {
    const scopeZ = category === 'Sniper rifles' ? -0.23 : -0.155;
    const length = category === 'Sniper rifles' ? 0.38 : 0.21;
    model.add(barrel(0.035, length, SIGHT_HEIGHT, scopeZ, true));
    model.add(at(rbox(0.047, 0.075, 0.16, material.blackSteel, 0.01), 0, 0.105, scopeZ));
    model.add(barrel(0.041, 0.058, SIGHT_HEIGHT, scopeZ - length * 0.48, true));
    const eyepiece = new THREE.Object3D();
    eyepiece.position.set(0, SIGHT_HEIGHT, scopeZ + length * 0.5);
    model.add(eyepiece);
    if (viewmodel) model.userData.scopeEyepiece = eyepiece;
  }

  const magOptions = {
    w: pistol ? 0.055 : width * 0.57,
    h: pistol ? 0.118 : 0.177,
    d: 0.089,
    r: 0.018,
    mat: material.mag,
    baseMat: material.polymer,
  };
  if (key === 'm249') Object.assign(magOptions, { w: 0.19, h: 0.14, d: 0.21 });
  if (key === 'p90') Object.assign(magOptions, { w: 0.09, h: 0.032, d: 0.48 });
  const magazine = buildMag(magOptions);
  magazine.position.set(
    key === 'm249' ? 0.035 : 0,
    key === 'p90' ? 0.111 : -0.143,
    pistol ? 0.025 : bullpup ? 0.22 : -0.2,
  );
  magazine.rotation.x = key === 'ak47' ? -0.29 : key === 'galil' ? -0.2 : 0;
  if (!shotgun) model.add(magazine);

  if (key === 'elites') {
    const second = model.clone();
    second.position.x = -0.27;
    second.position.y = -0.018;
    model.add(second);
  }
  if (!viewmodel) return model;

  const spare = buildMag(magOptions);
  spare.position.copy(magazine.position);
  spare.visible = false;
  if (!shotgun) model.add(spare);
  const { leftHand, rightHand } = addHands(model, {
    skinMat: material.skin,
    sleeveMat: material.sleeve,
    rightPos: new THREE.Vector3(0, -0.119, 0.023),
    rightRot: -0.29,
    leftPos: new THREE.Vector3(
      key === 'elites' ? -0.27 : -0.075,
      pistol ? -0.077 : -0.018,
      pistol ? -0.054 : -muzzleZ * 0.43,
    ),
    leftRot: 0,
  });
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.028, -muzzleZ);
  model.add(muzzle);
  const flash = ball(
    shotgun ? 0.17 : 0.11,
    new THREE.MeshBasicMaterial({ color: 0xffaa00, transparent: true, opacity: 0 }),
  );
  flash.position.copy(muzzle.position);
  flash.visible = false;
  model.add(flash);
  model.userData = {
    ...model.userData,
    muzzle,
    flash,
    mag: shotgun ? undefined : magazine,
    newMag: shotgun ? undefined : spare,
    magBasePos: magazine.position.clone(),
    leftHand,
    leftHandBasePos: leftHand.position.clone(),
    rightHand,
    rightHandBasePos: rightHand.position.clone(),
    slide: pistol ? receiver : undefined,
    slideBasePos: receiver.position.clone(),
    slideTravel: 0.055,
    boltPoint: new THREE.Vector3(0.048, 0.035, -0.085),
    adsOffset: new THREE.Vector3(
      0,
      sight ? -SIGHT_HEIGHT - WEAPONS[key].presentation.restPosition.y : 0.12,
      -0.06,
    ),
  };
  return model;

  function barrel(radius: number, length: number, y: number, z: number, open = false): THREE.Mesh {
    const mesh = open
      ? new THREE.Mesh(
          new THREE.CylinderGeometry(radius, radius, length, 18, 1, true),
          material.blackSteel,
        )
      : cyl(radius, length, material.blackSteel, 14);
    mesh.position.set(0, y, z);
    mesh.rotation.x = Math.PI / 2;
    return mesh;
  }
}

const worldModels = new Map<FirearmKey, THREE.Group>();

export function getWorldFirearmModel(key: FirearmKey): THREE.Group {
  let template = worldModels.get(key);
  if (!template) {
    template = buildFirearmModel(key, false);
    worldModels.set(key, template);
  }
  return template.clone();
}

export function displayHeldFirearm(mount: THREE.Object3D, key: FirearmKey): void {
  const previous = mount.getObjectByName('heldFirearm');
  if (previous?.userData.weapon === key) return;
  previous?.removeFromParent();
  for (const child of mount.children) {
    if (child instanceof THREE.Mesh) child.visible = false;
  }
  const model = getWorldFirearmModel(key);
  model.name = 'heldFirearm';
  model.userData.weapon = key;
  model.rotation.y = Math.PI;
  model.position.z = -0.1;
  const muzzle = mount.getObjectByName('muzzle');
  if (muzzle) {
    model.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(model);
    muzzle.position.z = bounds.max.z;
  }
  mount.add(model);
}
