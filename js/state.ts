import { WEAPONS, TIERS } from './weapons/definitions';
import type { WeaponKey, TierKey } from './weapons/definitions';

export interface WeaponState {
  ammo: number;
  reserve: number;
  reloading: boolean;
  reloadTimer: number;
  reloadOnRelease: boolean;
  shootCooldown: number;
  recoil: number;
  recoilVel: number;
  switching: boolean;
  switchTimer: number;
  switchSwapped: boolean;
}

export interface GameState {
  score: number;
  gameOver: boolean;
  tier: TierKey;
  currentWeaponKey: WeaponKey;
  weapon: WeaponState;
  magAmmo: Record<WeaponKey, number>;
  started: boolean;
  armor: number;
  mode: 'solo' | 'mp';
  mpScores: [number, number]; // team kills (red, blue), mp only
}

export function createWeaponState(key: WeaponKey = 'pistol'): WeaponState {
  return {
    ammo: WEAPONS[key].magSize,
    reserve: Infinity,
    reloading: false,
    reloadTimer: 0,
    reloadOnRelease: false,
    shootCooldown: 0,
    recoil: 0,
    recoilVel: 0,
    switching: false,
    switchTimer: 0,
    switchSwapped: false,
  };
}

// Rounds left in each weapon's mag, remembered while another weapon is equipped
export function createMagAmmo(): Record<WeaponKey, number> {
  const mags = {} as Record<WeaponKey, number>;
  for (const key in WEAPONS) mags[key as WeaponKey] = WEAPONS[key as WeaponKey].magSize;
  return mags;
}

const TIER_STORAGE_KEY = 'fps.tier';

function loadTier(): TierKey {
  try {
    const v = localStorage.getItem(TIER_STORAGE_KEY);
    if (v && v in TIERS) return v as TierKey;
  } catch {
    /* storage unavailable */
  }
  return 'assault';
}

// The tier is chosen in the menus before a game starts (solo or multiplayer)
export function setTier(tier: TierKey): void {
  game.tier = tier;
  try {
    localStorage.setItem(TIER_STORAGE_KEY, tier);
  } catch {
    /* ignore */
  }
}

export const game: GameState = {
  score: 0,
  gameOver: false,
  tier: loadTier(),
  currentWeaponKey: 'pistol',
  weapon: createWeaponState('pistol'),
  magAmmo: createMagAmmo(),
  started: false,
  armor: 2,
  mode: 'solo',
  mpScores: [0, 0],
};
