import { sounds } from '../../audio/sounds';
import type { WeaponDefinition } from '../types';

export const pistol: WeaponDefinition = {
  name: 'Desert Eagle',
  magSize: 12,
  fireRate: 0.25,
  damage: 20,
  zoneDamage: { head: 60, torso: 20, arm: 10, leg: 10 },
  recoilKick: 0.06,
  recoilRecovery: 8,
  hipSpread: 0.05,
  adsFov: 55,
  adsSpreadMul: 0.25,
  adsRecoilMul: 0.6,
  adsMoveMul: 0.6,
  adsSpeed: 25,
  recoilPattern: {
    pitch: 0.035,
    sway: 0.012,
    growth: 0.1,
    maxScale: 1.8,
    maxPitch: 0.25,
    spreadGrowth: 0.04,
    maxSpreadScale: 1.5,
  },
  sound: sounds.pistolShot,
  reloadTime: 1.4,
};
