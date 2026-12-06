import * as THREE from 'three';

// Procedural textures are built once and shared. Materials are created per
// enemy (see createEnemyMaterials) so the hit-flash emissive change only
// affects the enemy that was actually shot.

const SIZE = 256;

export interface EnemyTextures {
  camo: THREE.CanvasTexture;
  fabric: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  rough: THREE.CanvasTexture;
}

export interface EnemyMaterials {
  uniform: THREE.MeshStandardMaterial;
  helmet: THREE.MeshStandardMaterial;
  vest: THREE.MeshStandardMaterial;
  gear: THREE.MeshStandardMaterial;
  skin: THREE.MeshStandardMaterial;
  glove: THREE.MeshStandardMaterial;
  boot: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  eye: THREE.MeshBasicMaterial;
  flash: THREE.MeshBasicMaterial;
}

interface TextureOptions {
  srgb?: boolean;
  repeat?: number;
}

let cached: EnemyTextures | null = null;

const smooth = (t: number): number => t * t * (3 - 2 * t);

// Tileable value noise: a random lattice of `cells` x `cells`, bilinearly
// interpolated. Returns values in [0, 1].
function valueNoise(cells: number): Float32Array {
  const lattice = new Float32Array(cells * cells);
  for (let i = 0; i < lattice.length; i++) lattice[i] = Math.random();
  const out = new Float32Array(SIZE * SIZE);
  const s = SIZE / cells;
  for (let y = 0; y < SIZE; y++) {
    const gy = y / s,
      y0 = Math.floor(gy),
      fy = smooth(gy - y0);
    const r0 = (y0 % cells) * cells,
      r1 = ((y0 + 1) % cells) * cells;
    for (let x = 0; x < SIZE; x++) {
      const gx = x / s,
        x0 = Math.floor(gx),
        fx = smooth(gx - x0);
      const c0 = x0 % cells,
        c1 = (x0 + 1) % cells;
      const top = lattice[r0 + c0]! + (lattice[r0 + c1]! - lattice[r0 + c0]!) * fx;
      const bot = lattice[r1 + c0]! + (lattice[r1 + c1]! - lattice[r1 + c0]!) * fx;
      out[y * SIZE + x] = top + (bot - top) * fy;
    }
  }
  return out;
}

function makeCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  return c;
}

function makeTexture(
  canvas: HTMLCanvasElement,
  { srgb = false, repeat = 2 }: TextureOptions = {},
): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function buildTextures(): EnemyTextures {
  const blotch = valueNoise(4);
  const mid = valueNoise(16);
  const fine = valueNoise(64);

  // Multicam-style camo: four earth tones, blotchy at two scales.
  const CAMO: readonly (readonly [number, number, number])[] = [
    [34, 40, 26],
    [66, 76, 44],
    [112, 100, 70],
    [78, 84, 66],
  ];
  const camoC = makeCanvas();
  const camoCtx = camoC.getContext('2d') as CanvasRenderingContext2D;
  const camoImg = camoCtx.createImageData(SIZE, SIZE);

  // Fabric: fine weave on a dark ballistic-nylon base.
  const fabC = makeCanvas();
  const fabCtx = fabC.getContext('2d') as CanvasRenderingContext2D;
  const fabImg = fabCtx.createImageData(SIZE, SIZE);

  // Height (bump) and roughness (G channel) maps.
  const bumpC = makeCanvas();
  const bumpCtx = bumpC.getContext('2d') as CanvasRenderingContext2D;
  const bumpImg = bumpCtx.createImageData(SIZE, SIZE);
  const roughC = makeCanvas();
  const roughCtx = roughC.getContext('2d') as CanvasRenderingContext2D;
  const roughImg = roughCtx.createImageData(SIZE, SIZE);

  for (let i = 0; i < SIZE * SIZE; i++) {
    const p = i * 4;
    const f = fine[i]!;
    const m = mid[i]!;
    const b = blotch[i]! * 0.65 + m * 0.35;

    // camo
    const t = Math.min(0.999, Math.max(0, (b - 0.25) / 0.5));
    const col = CAMO[Math.floor(t * 4)]!;
    const jit = (f - 0.5) * 18;
    camoImg.data[p] = col[0] + jit;
    camoImg.data[p + 1] = col[1] + jit;
    camoImg.data[p + 2] = col[2] + jit;
    camoImg.data[p + 3] = 255;

    // fabric weave (4px period in both directions, tiles cleanly)
    const x = i % SIZE,
      y = (i - x) / SIZE;
    const weave = 0.5 + 0.5 * Math.sin((x * Math.PI) / 2) * Math.sin((y * Math.PI) / 2);
    const k = (0.85 + 0.15 * weave) * (0.92 + 0.16 * f);
    fabImg.data[p] = 38 * k;
    fabImg.data[p + 1] = 42 * k;
    fabImg.data[p + 2] = 48 * k;
    fabImg.data[p + 3] = 255;

    // bump: grain plus a little weave relief
    const h = (f * 0.5 + m * 0.35 + weave * 0.15) * 255;
    bumpImg.data[p] = bumpImg.data[p + 1] = bumpImg.data[p + 2] = h;
    bumpImg.data[p + 3] = 255;

    // roughness: 0.6..1.0 patchy wear, stored in G
    const r = (0.6 + 0.4 * (0.5 * f + 0.5 * b)) * 255;
    roughImg.data[p] = 255;
    roughImg.data[p + 1] = r;
    roughImg.data[p + 2] = 255;
    roughImg.data[p + 3] = 255;
  }
  camoCtx.putImageData(camoImg, 0, 0);
  fabCtx.putImageData(fabImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);

  return {
    camo: makeTexture(camoC, { srgb: true }),
    fabric: makeTexture(fabC, { srgb: true }),
    bump: makeTexture(bumpC, { repeat: 2 }),
    rough: makeTexture(roughC, { repeat: 2 }),
  };
}

function getTextures(): EnemyTextures {
  if (!cached) cached = buildTextures();
  return cached;
}

// Fresh material set for one enemy. Textures are shared; materials are not.
export function createEnemyMaterials(): EnemyMaterials {
  const t = getTextures();
  const std = (opts: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial =>
    new THREE.MeshStandardMaterial(opts);
  const gear = std({ color: 0x1b1e22, roughness: 0.7, metalness: 0.05 });
  return {
    uniform: std({
      map: t.camo,
      bumpMap: t.bump,
      bumpScale: 0.6,
      roughnessMap: t.rough,
      roughness: 1,
      metalness: 0,
    }),
    helmet: std({
      map: t.camo,
      bumpMap: t.bump,
      bumpScale: 0.8,
      roughnessMap: t.rough,
      roughness: 0.6,
      metalness: 0.05,
    }),
    vest: std({
      map: t.fabric,
      bumpMap: t.bump,
      bumpScale: 0.4,
      roughness: 0.9,
      metalness: 0,
    }),
    gear,
    skin: std({ color: 0xc08a6a, roughness: 0.62, metalness: 0 }),
    glove: std({ color: 0x1c1f22, roughness: 0.85, bumpMap: t.bump, bumpScale: 0.3 }),
    boot: std({ color: 0x16130f, roughness: 0.5, bumpMap: t.bump, bumpScale: 0.3 }),
    metal: std({ color: 0x25282c, roughness: 0.4, metalness: 0.65 }),
    eye: new THREE.MeshBasicMaterial({ color: 0xff2020 }),
    // muzzle flash: additive, unlit (per enemy so nothing is shared mutably)
    flash: new THREE.MeshBasicMaterial({
      color: 0xffb347,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  };
}
