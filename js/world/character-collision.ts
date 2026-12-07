export interface CharacterBody {
  x: number;
  y: number; // feet height
  z: number;
  radius: number;
  height: number;
}

// Bodies are upright cylinders. An overlapping character may still move away
// from another body, which lets players recover from latency or spawn overlap.
export function blocksCharacterMove(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  feetY: number,
  radius: number,
  height: number,
  bodies: readonly CharacterBody[],
): boolean {
  for (const body of bodies) {
    if (feetY >= body.y + body.height || feetY + height <= body.y) continue;
    const minDistance = radius + body.radius;
    const nextDistanceSq = (toX - body.x) ** 2 + (toZ - body.z) ** 2;
    if (nextDistanceSq >= minDistance * minDistance) continue;
    const currentDistanceSq = (fromX - body.x) ** 2 + (fromZ - body.z) ** 2;
    if (nextDistanceSq < currentDistanceSq - 1e-8) return true;
  }
  return false;
}
