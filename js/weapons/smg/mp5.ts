import { sounds } from '../../audio/sounds';
import type { WeaponDefinition } from '../types';

export const mp5: WeaponDefinition = {
  name: 'MP5',
  magSize: 30,
  fireRate: 0.035,
  damage: 22,
  zoneDamage: { head: 44, torso: 15, arm: 6, leg: 6 },
  recoilKick: 0.025,
  recoilRecovery: 14,
  hipSpread: 0.065,
  adsFov: 48,
  adsSpreadMul: 0.3,
  adsRecoilMul: 0.55,
  adsMoveMul: 0.8,
  adsSpeed: 14,
  recoilPattern: {
    pitch: 0.012,
    sway: 0.007,
    growth: 0.05,
    maxScale: 2,
    maxPitch: 0.2,
    spreadGrowth: 0.035,
    maxSpreadScale: 1.7,
  },
  sound: sounds.arShot,
  reloadTime: 1.8,
};
