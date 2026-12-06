import { PLATFORM_H, onPlatform, onRamp } from '../config/constants';
import { walls } from './map';

export function collidesWithWall(x: number, z: number, radius: number, y: number = 0): boolean {
  // Can't walk through platform sides at ground level
  if (y < PLATFORM_H - 0.3 && onPlatform(x, z)) return true;

  for (const [wx, wz, w, d] of walls) {
    const hw = w / 2 + radius;
    const hd = d / 2 + radius;
    if (x > wx - hw && x < wx + hw && z > wz - hd && z < wz + hd) return true;
  }
  return false;
}

export function getGroundHeight(x: number, z: number): number {
  if (onPlatform(x, z)) return PLATFORM_H;
  if (onRamp(x, z)) {
    const t = (x - 2) / 4;
    return t * PLATFORM_H;
  }
  return 0;
}
