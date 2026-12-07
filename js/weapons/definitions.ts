import type { HitZone, WeaponDefinition, WeaponKey } from './types';
import { ar } from './assault/m4a1';
import { mp5 } from './smg/mp5';
import { pistol } from './pistols/desert-eagle';
import { sniper } from './snipe/awp';

export type {
  HitZone,
  RecoilPattern,
  WeaponDefinition,
  WeaponKey,
  WeaponPresentation,
} from './types';
export type { KitDefinition, KitKey } from './kits';
export { KIT_KEYS, KITS } from './kits';

export const WEAPONS: Record<WeaponKey, WeaponDefinition> = { pistol, ar, sniper, mp5 };

/**
 * Sprint penalty based on weapon mass (kg): each kg above 1 kg adds 6% to
 * the denominator, with a 0.65 floor so even the heaviest weapon stays usable.
 */
export function getWeaponSprintMultiplier(weightKg: number): number {
  return Math.max(0.65, 1 / (1 + Math.max(0, weightKg - 1) * 0.06));
}

export function zoneDamage(weapon: WeaponDefinition, zone: HitZone): number {
  if (weapon.zoneDamage) return weapon.zoneDamage[zone];
  return weapon.damage * { head: 3, torso: 1, arm: 0.5, leg: 0.5 }[zone];
}
