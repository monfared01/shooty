import * as THREE from 'three';
import { scene, SUN_DIR } from './scene';
import { registerRenderTargets } from '../settings/quality';

export interface LampFixture {
  mount: [number, number, number];
  dir: [number, number, number];
}

// Wall-mounted lamps. `mount` is the fixture position on the inner wall face,
// `dir` points away from the wall into the room. map.js builds the fixtures from this.
export const LAMPS: LampFixture[] = [
  { mount: [-22.95, 2.9, 0], dir: [1, 0, 0] },
  { mount: [22.95, 2.9, 0], dir: [-1, 0, 0] },
  { mount: [0, 2.9, -22.95], dir: [0, 0, 1] },
  { mount: [0, 2.9, 22.95], dir: [0, 0, -1] },
];

// Cool sky fill from above, warm bounce from the ground.
scene.add(new THREE.HemisphereLight(0xb4c4e0, 0x3b322c, 0.9));

// Warm low sun. Map size, shadow frustum and normal bias come from the quality preset
// (applied by registerRenderTargets below). The frustum covers the 48 m arena.
const sun = new THREE.DirectionalLight(0xffd8ae, 2.2);
sun.position.copy(SUN_DIR).multiplyScalar(50);
sun.shadow.bias = -0.0004;
scene.add(sun);

// Warm practical lamps on the walls. No shadows (cheap), just atmosphere.
// Only the first N are visible; N comes from the quality preset (see settings/quality.js).
const pointLights: THREE.PointLight[] = LAMPS.map(({ mount, dir }: LampFixture) => {
  const light = new THREE.PointLight(0xffa860, 9, 16, 2);
  light.position.set(mount[0] + dir[0] * 0.5, mount[1] + dir[1] * 0.5, mount[2] + dir[2] * 0.5);
  scene.add(light);
  return light;
});

registerRenderTargets({ sun, pointLights });
