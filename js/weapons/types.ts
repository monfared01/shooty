export type WeaponKey = 'pistol' | 'ar' | 'sniper' | 'mp5';
export type HitZone = 'head' | 'torso' | 'arm' | 'leg';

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
  hipSpread: number;
  adsFov: number;
  adsSpreadMul: number;
  adsRecoilMul: number;
  adsMoveMul: number;
  adsSpeed: number;
  adsEyeDist?: number;
  scopeSensMul?: number;
  scoped?: boolean;
  scopeFov?: number;
  zoneDamage?: Record<HitZone, number>;
  recoilPattern: RecoilPattern;
  sound: () => void;
  reloadTime: number;
}
