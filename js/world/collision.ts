import { WALL_H } from '../config/constants';
import {
  walls,
  collidesWithPlatform,
  collidesWithProp,
  collidesWithStairs,
  getGroundHeight,
} from './map';

export { getGroundHeight };

export function collidesWithWall(x: number, z: number, radius: number, y: number = 0): boolean {
  // Can't walk through platform/floor sides, staircases or solid props.
  if (collidesWithPlatform(x, z, y)) return true;
  if (collidesWithStairs(x, z, radius, y)) return true;
  if (collidesWithProp(x, z, radius, y)) return true;

  const head = y + 1.8;
  for (const [wx, wz, w, d, y0 = 0, y1 = WALL_H + 4] of walls) {
    // Wall only blocks bodies whose vertical span overlaps it.
    if (y >= y1 - 0.05 || head <= y0) continue;
    const hw = w / 2 + radius;
    const hd = d / 2 + radius;
    if (x > wx - hw && x < wx + hw && z > wz - hd && z < wz + hd) return true;
  }
  return false;
}
