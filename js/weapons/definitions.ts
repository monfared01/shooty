import { sounds } from '../audio/sounds';

export type WeaponKey = 'pistol' | 'ar' | 'sniper' | 'mp5';
export type HitZone = 'head' | 'torso' | 'arm' | 'leg';

// Player kits: each one is a loadout of a sidearm (slot 1) and a primary (slot 2).
export type KitKey = 'assault' | 'recon' | 'engineer';

export interface KitDefinition {
  name: string;
  desc: string;
  weapons: [WeaponKey, WeaponKey]; // [sidearm, primary]
}

export const KITS: Record<KitKey, KitDefinition> = {
  assault: { name: 'ASSAULT', desc: 'Pistol + Assault Rifle', weapons: ['pistol', 'ar'] },
  recon: { name: 'RECON', desc: 'Pistol + Sniper Rifle', weapons: ['pistol', 'sniper'] },
  engineer: { name: 'ENGINEER', desc: 'Pistol + MP5', weapons: ['pistol', 'mp5'] },
};
export const KIT_KEYS = Object.keys(KITS) as KitKey[];

export interface RecoilPattern {
  pitch: number;
  sway: number;
  growth: number;
  maxScale: number;
  maxPitch: number;
  spreadGrowth: number;
  maxSpreadScale: number;
}

export interface WeaponDefinition {
  name: string;
  magSize: number;
  fireRate: number;
  damage: number;
  recoilKick: number;
  recoilRecovery: number;
  hipSpread: number; // hip-fire spread (total cone width, radians); ADS scales it by adsSpreadMul
  adsFov: number;
  adsSpreadMul: number;
  adsRecoilMul: number;
  adsMoveMul: number;
  adsSpeed: number;
  adsEyeDist?: number;
  scopeSensMul?: number;
  scoped?: boolean;
  scopeFov?: number;
  // absolute damage per hit zone (enemies / players have 100 hp); overrides damage * zone multiplier
  zoneDamage?: Record<HitZone, number>;
  recoilPattern: RecoilPattern;
  sound: () => void;
  reloadTime: number;
}

// damage is the base per-hit damage; hit zones multiply it (see shooting.js).
// Enemies have 100 hp: torso = 3 hits, headshot (x3) = one-shot.
// recoilPattern: per-shot view kick (rad, positive = up) and sway (rad), scaled
// by burst length (1 + shots * growth, capped at maxScale) and capped at maxPitch.
// spreadGrowth / maxSpreadScale widen accuracy spread during sustained fire.
// ADS (aim down sights) multipliers, applied by blend as the player aims:
//   adsFov: field of view when fully aimed (hip FOV is 75)
//   adsSpreadMul: spread multiplier when fully aimed (relative to hip spread)
//   adsRecoilMul: view kick / sway multiplier when fully aimed
//   adsMoveMul: walk speed multiplier when fully aimed
//   adsSpeed: ADS blend rate (per second, exponential); higher = faster aim in/out
export const WEAPONS: Record<WeaponKey, WeaponDefinition> = {
  pistol: {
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
  },
  ar: {
    name: 'M4A1',
    magSize: 35,
    fireRate: 0.08,
    damage: 25,
    zoneDamage: { head: 75, torso: 25, arm: 12.5, leg: 12.5 },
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
  },
  // Bolt-action sniper rifle: full-screen scope, 30% hp on arm/leg, 65% on body, 100% on head.
  sniper: {
    name: 'AWP Sniper',
    magSize: 5,
    fireRate: 1.3,
    damage: 65,
    zoneDamage: { head: 100, torso: 65, arm: 30, leg: 30 },
    recoilKick: 0.09,
    recoilRecovery: 6,
    hipSpread: 0.2, // very inaccurate when hip-fired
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
  },
  mp5: {
    name: 'MP5',
    magSize: 30,
    fireRate: 0.075,
    damage: 22,
    zoneDamage: { head: 66, torso: 22, arm: 11, leg: 11 },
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
  },
};

export function zoneDamage(weapon: WeaponDefinition, zone: HitZone): number {
  if (weapon.zoneDamage) return weapon.zoneDamage[zone];
  return weapon.damage * { head: 3, torso: 1, arm: 0.5, leg: 0.5 }[zone];
}
