export const MAP_SIZE = 48;
export const WALL_H = 4;
export const PLATFORM_H = 2.2;
export const HALF = MAP_SIZE / 2;
export const ENEMY_COUNT = 8;

export interface PlatformBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const PLATFORM: PlatformBounds = {
  minX: 4,
  maxX: 20,
  minZ: -20,
  maxZ: -4,
};

export function onPlatform(x: number, z: number): boolean {
  return x > PLATFORM.minX && x < PLATFORM.maxX && z > PLATFORM.minZ && z < PLATFORM.maxZ;
}

export function onRamp(x: number, z: number): boolean {
  return x > 2 && x < 6 && z > -17 && z < -7;
}
