import { sounds } from '../../audio/sounds';
import type { WeaponDefinition } from '../types';

export const ar: WeaponDefinition = {
  name: 'M4A1',
  magSize: 35,
  fireRate: 0.08,
  damage: 25,
  zoneDamage: { head: 50, torso: 20, arm: 10, leg: 10 },
  recoilKick: 0.03,
  recoilRecovery: 12,
  hipSpread: 0.08,
  // COD-style assault-rifle scope: the gun stays visible and you look through the scope's
  // eyepiece (adsEyeDist = distance from the eye to the eyepiece lens). ~2.4x zoom.
  adsFov: 35,
  adsEyeDist: 0.34,
  scopeSensMul: 0.8,
  // Sniper rifles: set `scoped: true` and `scopeFov` to show the full-screen
  // circular scope overlay (js/ui/scope.ts) and hide the viewmodel while aimed.
  scoped: false,
  adsSpreadMul: 0.25,
  adsRecoilMul: 0.6,
  adsMoveMul: 0.6,
  adsSpeed: 10,
  recoilPattern: {
    pitch: 0.01,
    sway: 0.005,
    growth: 0.04,
    maxScale: 2.5,
    maxPitch: 0.3,
    spreadGrowth: 0.05,
    maxSpreadScale: 2.0,
  },
  sound: sounds.arShot,
  reloadTime: 2.2,
};
