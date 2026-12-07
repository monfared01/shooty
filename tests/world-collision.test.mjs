import { expect, mock, test } from 'bun:test';
import * as THREE from 'three';

mock.module('../js/core/scene', () => ({ scene: new THREE.Scene() }));
mock.module('../js/core/lighting', () => ({ LAMPS: [], setLampRing: () => {} }));
mock.module('../js/settings/quality', () => ({ applyQuality: () => {}, setArenaHalf: () => {} }));
mock.module('../js/maps/selection', () => ({ getSelectedMapKey: () => 'downtown' }));
mock.module('three/examples/jsm/utils/BufferGeometryUtils.js', () => ({
  mergeGeometries: (geometries) => geometries[0] ?? new THREE.BufferGeometry(),
}));
mock.module('../js/utils/textures', () => ({
  makeConcreteFloorMaps: () => ({}),
  makePanelWallMaps: () => ({}),
  makeDiamondPlateMaps: () => ({}),
  makeHazardMaps: () => ({}),
  makeStainTexture: () => null,
  worldUV: (geometry) => geometry,
}));

const { blocksWorldMove, collidesWithWall, getGroundHeight } =
  await import('../js/world/collision');

test('a fall into a rooftop parapet allows movement out but blocks movement deeper in', () => {
  const y = 10.4;
  expect(collidesWithWall(24, -32.2, 0.4, y)).toBe(true);
  expect(blocksWorldMove(24, -32.2, 24, -32.3, 0.4, y)).toBe(false);
  expect(blocksWorldMove(24, -32.2, 24, -32.1, 0.4, y)).toBe(true);
  expect(blocksWorldMove(24, -32.72, 24, -32.69, 0.4, y)).toBe(true);
});

test('a fall into a crate allows movement away from it', () => {
  expect(collidesWithWall(12.7, 8, 0.4, 0.5)).toBe(true);
  expect(blocksWorldMove(12.7, 8, 12.8, 8, 0.4, 0.5)).toBe(false);
  expect(blocksWorldMove(12.7, 8, 12.6, 8, 0.4, 0.5)).toBe(true);
});

test('a fast fall can still find the rooftop surface from its previous feet height', () => {
  expect(getGroundHeight(24, -22, 9.7)).toBeCloseTo(9.6);
  expect(getGroundHeight(24, -22, 8.8)).toBeCloseTo(6.4);
});
