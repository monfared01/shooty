import type { WeaponKey } from './types';

// Player kits: each one is a loadout of a sidearm (slot 1) and a primary (slot 2).
export type KitKey = 'assault' | 'recon' | 'engineer';

export interface KitDefinition {
  name: string;
  desc: string;
  weapons: [WeaponKey, WeaponKey];
}

export const KITS: Record<KitKey, KitDefinition> = {
  assault: { name: 'ASSAULT', desc: 'Pistol + Assault Rifle', weapons: ['pistol', 'ar'] },
  recon: { name: 'RECON', desc: 'Pistol + Sniper Rifle', weapons: ['pistol', 'sniper'] },
  engineer: { name: 'ENGINEER', desc: 'Pistol + MP5', weapons: ['pistol', 'mp5'] },
};

export const KIT_KEYS = Object.keys(KITS) as KitKey[];
