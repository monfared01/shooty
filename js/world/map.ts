import * as THREE from 'three';
import { scene } from '../core/scene';
import { LAMPS } from '../core/lighting';
import { MAP_SIZE, WALL_H, PLATFORM_H, HALF } from '../config/constants';
import {
  makeConcreteFloorMaps,
  makePanelWallMaps,
  makeDiamondPlateMaps,
  makeHazardMaps,
  makeStainTexture,
  worldUV,
} from '../utils/textures';
import { applyQuality } from '../settings/quality';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Meshes tagged userData.decor are hidden on low/medium (see settings/quality.js).
const addMesh = (
  geo: THREE.BufferGeometry,
  mat: THREE.Material | THREE.Material[],
  { decor = false, receiveShadow = false }: { decor?: boolean; receiveShadow?: boolean } = {},
): THREE.Mesh => {
  const m = new THREE.Mesh(geo, mat);
  if (decor) m.userData.decor = true;
  m.receiveShadow = receiveShadow;
  scene.add(m);
  return m;
};

// ---------- materials (procedural, shared) ----------

const floorMat = new THREE.MeshStandardMaterial({
  ...makeConcreteFloorMaps(),
  normalScale: new THREE.Vector2(0.8, 0.8),
});
const wallMat = new THREE.MeshStandardMaterial({
  ...makePanelWallMaps(),
  normalScale: new THREE.Vector2(1, 1),
});
const steelMat = new THREE.MeshStandardMaterial({ ...makeDiamondPlateMaps(), metalness: 0.7 });
const hazardMat = new THREE.MeshStandardMaterial({ ...makeHazardMaps() });
const outsideMat = new THREE.MeshStandardMaterial({ color: 0x23262c, roughness: 1 });
const trimMat = new THREE.MeshStandardMaterial({ color: 0x2b2d31, roughness: 0.6, metalness: 0.1 });
const pipeMat = new THREE.MeshStandardMaterial({
  color: 0x4a4f58,
  roughness: 0.45,
  metalness: 0.8,
});
const rustMat = new THREE.MeshStandardMaterial({
  color: 0x6e4428,
  roughness: 0.75,
  metalness: 0.3,
});
const housingMat = new THREE.MeshStandardMaterial({
  color: 0x2a2d33,
  roughness: 0.5,
  metalness: 0.6,
});
const lensMat = new THREE.MeshBasicMaterial({ color: 0xffdcaa });
const ventMat = new THREE.MeshStandardMaterial({ color: 0x3a3e46, roughness: 0.6, metalness: 0.5 });
const slatMat = new THREE.MeshStandardMaterial({ color: 0x0c0d0f, roughness: 1 });
const cableMat = new THREE.MeshStandardMaterial({ color: 0x121214, roughness: 0.8 });
const decalMats = [makeStainTexture(3), makeStainTexture(7)].map(
  (map) =>
    new THREE.MeshStandardMaterial({
      map,
      transparent: true,
      depthWrite: false,
      roughness: 0.35,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
);

// ---------- ground ----------

// Floor 0 (ground). 48 m concrete slab, tile 6 m.
const groundFloor = new THREE.Mesh(
  worldUV(new THREE.PlaneGeometry(MAP_SIZE, MAP_SIZE), 6),
  floorMat,
);
groundFloor.rotation.x = -Math.PI / 2;
groundFloor.receiveShadow = true;
scene.add(groundFloor);

// Dark ground beyond the arena so the open-sky horizon reads correctly.
const outside = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), outsideMat);
outside.rotation.x = -Math.PI / 2;
outside.position.y = -0.02;
outside.receiveShadow = true;
scene.add(outside);

// ---------- elevated platform (second floor) ----------

// Tile per face order: px, nx, py, ny, pz, nz. Top (py) is diamond plate at 1 m, sides are concrete at 3 m.
export const platform = new THREE.Mesh(
  worldUV(new THREE.BoxGeometry(16, PLATFORM_H, 16), [3, 3, 1, 3, 3, 3]),
  [wallMat, wallMat, steelMat, wallMat, wallMat, wallMat],
);
platform.position.set(12, PLATFORM_H / 2, -12);
platform.castShadow = true;
platform.receiveShadow = true;
scene.add(platform);

// ---------- ramp up to platform ----------

// Lateral edges (pz/nz faces, index 4/5) get hazard stripes.
const ramp = new THREE.Mesh(worldUV(new THREE.BoxGeometry(4, 0.4, 10), [3, 3, 1, 3, 1, 1]), [
  wallMat,
  wallMat,
  steelMat,
  wallMat,
  hazardMat,
  hazardMat,
]);
ramp.position.set(4, PLATFORM_H * 0.5 - 0.1, -12);
ramp.rotation.z = Math.atan2(PLATFORM_H, 8);
ramp.castShadow = true;
ramp.receiveShadow = true;
scene.add(ramp);

// ---------- walls (collision data, do not change) ----------

// [x, z, width, depth] footprint of a collision wall (world units)
export type Wall = [number, number, number, number];

export const walls: Wall[] = [];

// Outer border
walls.push([0, -HALF + 0.5, MAP_SIZE, 1]);
walls.push([0, HALF - 0.5, MAP_SIZE, 1]);
walls.push([-HALF + 0.5, 0, 1, MAP_SIZE]);
walls.push([HALF - 0.5, 0, 1, MAP_SIZE]);

// Interior obstacles
const interior: Wall[] = [
  [-8, -8, 1, 8],
  [-8, -8, 8, 1],
  [8, -8, 1, 8],
  [8, -8, 8, 1],
  [8, 8, 1, 8],
  [8, 8, 8, 1],
  [-8, 8, 1, 8],
  [-8, 8, 8, 1],
  [0, -14, 8, 1],
  [0, 14, 8, 1],
  [-14, 0, 1, 8],
  [14, 0, 1, 8],
  [-4, 0, 1, 4],
  [4, 0, 1, 4],
  [0, -4, 4, 1],
  [0, 4, 4, 1],
  [-18, -16, 4, 1],
  [-18, -16, 1, 4],
  [18, -16, 4, 1],
  [18, -16, 1, 4],
  [-18, 16, 4, 1],
  [-18, 16, 1, 4],
  [18, 16, 4, 1],
  [18, 16, 1, 4],
  [12, -3, 6, 1],
  [-14, 10, 1, 5],
];
for (const w of interior) walls.push(w);

// Wall meshes are plain boxes so the raycasters stay cheap. They stay separate
// because shooting.js and enemyAI.js hit-test against wallGroup.children by identity.
export const wallGroup = new THREE.Group();
for (const [x, z, w, d] of walls) {
  const mesh = new THREE.Mesh(worldUV(new THREE.BoxGeometry(w, WALL_H + 4, d), 3), wallMat);
  mesh.position.set(x, (WALL_H + 4) / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  wallGroup.add(mesh);
}
scene.add(wallGroup);

// ---------- decorative details (no collision, not in wallGroup, bullets pass through) ----------

const INNER = HALF - 1; // inner face of the outer border walls

// Baseboard trim along the base of every wall, on both faces. Merged into one mesh.
{
  const TRIM_H = 0.14,
    TRIM_T = 0.03;
  const geos: THREE.BoxGeometry[] = [];
  for (const [x, z, w, d] of walls) {
    const horizontal = w >= d;
    for (const s of [-1, 1]) {
      if (horizontal) {
        const zz = z + s * (d / 2 + TRIM_T / 2);
        if (Math.abs(zz) < HALF - 0.1)
          geos.push(new THREE.BoxGeometry(w, TRIM_H, TRIM_T).translate(x, TRIM_H / 2, zz));
      } else {
        const xx = x + s * (w / 2 + TRIM_T / 2);
        if (Math.abs(xx) < HALF - 0.1)
          geos.push(new THREE.BoxGeometry(TRIM_T, TRIM_H, d).translate(xx, TRIM_H / 2, z));
      }
    }
  }
  addMesh(mergeGeometries(geos), trimMat, { receiveShadow: true });
}

// Pipe runs along the four outer walls, with brackets. Merged by material. Decor.
{
  const greyGeos: THREE.BufferGeometry[] = [],
    rustGeos: THREE.BufferGeometry[] = [],
    bracketGeos: THREE.BufferGeometry[] = [];
  const span = 2 * INNER;
  const greyR = 0.07,
    greyY = 3.5,
    greyIn = 0.13;
  const rustR = 0.04,
    rustY = 3.8,
    rustIn = 0.1;
  const runs = [
    { axis: 'z', c: -INNER + greyIn }, // west
    { axis: 'z', c: INNER - greyIn }, // east
    { axis: 'x', c: -INNER + greyIn }, // north
    { axis: 'x', c: INNER - greyIn }, // south
  ];
  for (const { axis, c } of runs) {
    const along = axis === 'z';
    // grey pipe
    const g = new THREE.CylinderGeometry(greyR, greyR, span, 10);
    g.rotateX(along ? Math.PI / 2 : 0).rotateZ(along ? 0 : Math.PI / 2);
    greyGeos.push(
      g.translate(...((along ? [c, greyY, 0] : [0, greyY, c]) as [number, number, number])),
    );
    // rust pipe, slightly inboard and higher
    const r = new THREE.CylinderGeometry(rustR, rustR, span, 8);
    r.rotateX(along ? Math.PI / 2 : 0).rotateZ(along ? 0 : Math.PI / 2);
    const rc = c + (c < 0 ? greyIn - rustIn : -(greyIn - rustIn));
    rustGeos.push(
      r.translate(...((along ? [rc, rustY, 0] : [0, rustY, rc]) as [number, number, number])),
    );
    // brackets
    for (let t = -INNER + 2; t <= INNER - 2; t += 6) {
      const b = along
        ? new THREE.BoxGeometry(0.08, 0.3, 0.08).translate(c, greyY - 0.1, t)
        : new THREE.BoxGeometry(0.08, 0.3, 0.08).translate(t, greyY - 0.1, c);
      bracketGeos.push(b);
    }
  }
  addMesh(mergeGeometries(greyGeos), pipeMat, { decor: true, receiveShadow: true });
  addMesh(mergeGeometries(rustGeos), rustMat, { decor: true, receiveShadow: true });
  addMesh(mergeGeometries(bracketGeos), pipeMat, { decor: true, receiveShadow: true });
}

// Wall lamps: housing plus emissive lens, one merged mesh each. Matching PointLights are in lighting.js.
// Not decor: the lamps are part of the lit look on every quality level.
{
  const housingGeos: THREE.BufferGeometry[] = [],
    lensGeos: THREE.BufferGeometry[] = [];
  for (const { mount, dir } of LAMPS) {
    const xAxis = dir[0] !== 0;
    housingGeos.push(
      (xAxis
        ? new THREE.BoxGeometry(0.1, 0.36, 0.8)
        : new THREE.BoxGeometry(0.8, 0.36, 0.1)
      ).translate(mount[0], mount[1], mount[2]),
    );
    lensGeos.push(
      (xAxis
        ? new THREE.BoxGeometry(0.03, 0.26, 0.66)
        : new THREE.BoxGeometry(0.66, 0.26, 0.03)
      ).translate(mount[0] + dir[0] * 0.05, mount[1], mount[2] + dir[2] * 0.05),
    );
  }
  addMesh(mergeGeometries(housingGeos), housingMat);
  addMesh(mergeGeometries(lensGeos), lensMat);
}

// Wall vents: a frame with a dark grille, merged into two meshes. Decor.
{
  const frameGeos: THREE.BufferGeometry[] = [],
    grilleGeos: THREE.BufferGeometry[] = [];
  const vents: [number, number, number, number, number][] = [
    [-22.95, 1.4, -12, 1, 0],
    [22.95, 1.4, 12, -1, 0],
    [-12, 1.4, -22.95, 0, 1],
    [12, 1.4, 22.95, 0, -1],
  ];
  for (const [x, y, z, dx, dz] of vents) {
    const xAxis = dx !== 0;
    frameGeos.push(
      (xAxis
        ? new THREE.BoxGeometry(0.05, 0.5, 0.7)
        : new THREE.BoxGeometry(0.7, 0.5, 0.05)
      ).translate(x + dx * 0.025, y, z + dz * 0.025),
    );
    grilleGeos.push(
      (xAxis
        ? new THREE.BoxGeometry(0.02, 0.4, 0.56)
        : new THREE.BoxGeometry(0.56, 0.4, 0.02)
      ).translate(x + dx * 0.05, y, z + dz * 0.05),
    );
  }
  addMesh(mergeGeometries(frameGeos), ventMat, { decor: true });
  addMesh(mergeGeometries(grilleGeos), slatMat, { decor: true });
}

// Floor cable runs along the west and south walls. Merged. Decor.
{
  const a = new THREE.CylinderGeometry(0.025, 0.025, 44, 6)
    .rotateX(Math.PI / 2)
    .translate(-22.6, 0.025, 0);
  const b = new THREE.CylinderGeometry(0.025, 0.025, 44, 6)
    .rotateZ(Math.PI / 2)
    .translate(0, 0.025, 22.6);
  addMesh(mergeGeometries([a, b]), cableMat, { decor: true, receiveShadow: true });
}

// Oil and water stains on the floor (flat decals), merged into one mesh per stain texture. Decor.
{
  const spots: [number, number, number][] = [
    [-16, -4, 3.2],
    [-4, 10, 2.6],
    [10, 6, 3.4],
    [-6, -18, 2.2],
    [16, 2, 2.8],
    [-18, 6, 2.4],
  ];
  const geosPerMat: THREE.BufferGeometry[][] = decalMats.map((): THREE.BufferGeometry[] => []);
  spots.forEach(([x, z, size]: [number, number, number], i: number) => {
    // same transform as a mesh at (x, 0.004, z) with rotation.y = i * 1.7
    const geo = new THREE.PlaneGeometry(size, size)
      .rotateX(-Math.PI / 2)
      .rotateY(i * 1.7)
      .translate(x, 0.004, z);
    geosPerMat[i % decalMats.length]!.push(geo);
  });
  decalMats.forEach((mat, k) => addMesh(mergeGeometries(geosPerMat[k]!), mat, { decor: true }));
}

// Preset-dependent visibility, anisotropy and shadow setup for everything built above.
applyQuality();
