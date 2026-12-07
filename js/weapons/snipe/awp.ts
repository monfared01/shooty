import { sounds } from '../../audio/sounds';
import type { WeaponDefinition } from '../types';

// Bolt-action sniper rifle: full-screen scope, 30% hp on arm/leg, 65% on body, 100% on head.
export const sniper: WeaponDefinition = {
  name: 'AWP',
  magSize: 5,
  fireRate: 1.3,
  damage: 65,
  zoneDamage: { head: 100, torso: 65, arm: 30, leg: 30 },
  recoilKick: 0.09,
  recoilRecovery: 6,
  hipSpread: 0.2,
  adsFov: 20,
  adsEyeDist: 0.3,
  scoped: true,
  scopeFov: 12,
  scopeSensMul: 0.4,
  adsSpreadMul: 0.01,
  adsRecoilMul: 0.5,
  adsMoveMul: 0.45,
  adsSpeed: 3,
  recoilPattern: {
    pitch: 0.04,
    sway: 0.004,
    growth: 0,
    maxScale: 1,
    maxPitch: 0.1,
    spreadGrowth: 0,
    maxSpreadScale: 1,
  },
  sound: sounds.sniperShot,
  reloadTime: 2.8,
};
