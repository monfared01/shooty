import { input } from './input';
import { game } from '../state';
import { isUsingArmor } from './armor';

// Aim-down-sights blend: 0 = hip, 1 = fully aimed.
const ADS_SPEED = 12; // exponential approach rate (per second)
let adsT = 0;

export const HIP_FOV = 75;

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

// Smooths adsT towards the held state. Aiming is cancelled while reloading or switching.
export function updateAds(dt: number): number {
  if (
    !game.started ||
    game.gameOver ||
    game.weapon.reloading ||
    game.weapon.switching ||
    isUsingArmor()
  ) {
    input.adsHeld = false;
  }
  const target = input.adsHeld ? 1 : 0;
  adsT += (target - adsT) * (1 - Math.exp(-ADS_SPEED * dt));
  if (Math.abs(target - adsT) < 1e-3) adsT = target;
  return adsT;
}

export function getAds(): number {
  return adsT;
}
