import * as THREE from 'three';

// Graphics quality presets: persisted choice, live application, and the menu row.
// This module imports nothing from the game so core/, world/ and utils/ can import it
// without cycles. The renderer, scene, sun, lamps and env texture are handed over
// via registerRenderTargets() by scene.js / lighting.js.

export type QualityName = 'low' | 'medium' | 'high' | 'ultra';

export interface QualityPreset {
  label: string;
  pixelRatio: (dpr: number) => number;
  texSize: number;
  antialias: boolean;
  shadows: boolean;
  shadowSize: number;
  shadowType: THREE.ShadowMapType;
  shadowExtent: number;
  shadowNormalBias: number;
  pointLights: number;
  anisotropy: number;
  environment: boolean;
  decor: boolean;
}

export interface RenderTargets {
  renderer: THREE.WebGLRenderer | null;
  scene: THREE.Scene | null;
  sun: THREE.DirectionalLight | null;
  pointLights: THREE.PointLight[];
  envTexture: THREE.Texture | null;
}

const QUALITY_KEY = 'fps.quality';
const FPS_KEY = 'fps.showFps';
const DEFAULT_QUALITY = 'medium';

const SHADOW_NEAR = 10; // sun is ~50 m out; arena depth range is ~25..70 m
const SHADOW_FAR = 90;

// texSize: resolution of the procedural PBR maps. antialias: renderer creation option.
// Both are fixed when the page loads, so changing them in the menu needs a reload.
// Everything else (pixel ratio, shadows, lamps, anisotropy, decor, environment) applies live.
export const QUALITY_PRESETS: Record<QualityName, QualityPreset> = {
  low: {
    label: 'LOW',
    pixelRatio: () => 0.75,
    texSize: 256,
    antialias: false,
    shadows: false,
    shadowSize: 1024,
    shadowType: THREE.PCFShadowMap,
    shadowExtent: 36,
    shadowNormalBias: 0.05,
    pointLights: 0,
    anisotropy: 1,
    environment: false,
    decor: false,
  },
  medium: {
    label: 'MEDIUM',
    pixelRatio: () => 1,
    texSize: 256,
    antialias: true,
    shadows: true,
    shadowSize: 1024,
    shadowType: THREE.PCFShadowMap,
    shadowExtent: 36,
    shadowNormalBias: 0.05,
    pointLights: 2,
    anisotropy: 4,
    environment: true,
    decor: false,
  },
  high: {
    label: 'HIGH',
    pixelRatio: (dpr) => Math.min(dpr, 1.5),
    texSize: 512,
    antialias: true,
    shadows: true,
    shadowSize: 2048,
    shadowType: THREE.PCFSoftShadowMap,
    shadowExtent: 36,
    shadowNormalBias: 0.03,
    pointLights: 4,
    anisotropy: 8,
    environment: true,
    decor: true,
  },
  ultra: {
    label: 'ULTRA',
    pixelRatio: (dpr) => Math.min(dpr, 2),
    texSize: 512,
    antialias: true,
    shadows: true,
    shadowSize: 4096,
    shadowType: THREE.PCFSoftShadowMap,
    shadowExtent: 36,
    shadowNormalBias: 0.02,
    pointLights: 4,
    anisotropy: 16,
    environment: true,
    decor: true,
  },
};

function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function writeStored(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage unavailable: keep in memory only */
  }
}

const storedQuality = readStored(QUALITY_KEY);
let currentName: QualityName = Object.prototype.hasOwnProperty.call(
  QUALITY_PRESETS,
  storedQuality as string,
)
  ? (storedQuality as QualityName)
  : DEFAULT_QUALITY;
// The preset the renderer and textures were built with on this page load.
const loadedName = currentName;
let fpsShown: boolean = readStored(FPS_KEY) === '1';

const targets: RenderTargets = {
  renderer: null,
  scene: null,
  sun: null,
  pointLights: [],
  envTexture: null,
};

// Current arena half-width, used to widen the sun's shadow frustum on big maps.
let arenaHalf = 24;
export function setArenaHalf(half: number): void {
  arenaHalf = half;
}

export function getQuality(): QualityPreset {
  return QUALITY_PRESETS[currentName];
}

export function getQualityName(): QualityName {
  return currentName;
}

// True when the antialiasing or texture resolution differs from what is running now.
export function needsReload(): boolean {
  const a = QUALITY_PRESETS[currentName],
    b = QUALITY_PRESETS[loadedName];
  return a.antialias !== b.antialias || a.texSize !== b.texSize;
}

export function isFpsShown(): boolean {
  return fpsShown;
}

export function setFpsShown(on: boolean): void {
  fpsShown = !!on;
  writeStored(FPS_KEY, fpsShown ? '1' : '0');
  syncFpsCounter();
}

function syncFpsCounter(): void {
  const el = document.getElementById('fpsCounter');
  if (el) el.hidden = !fpsShown;
}

// Scene objects that live outside this module. Anything passed here is optional.
export function registerRenderTargets(t: Partial<RenderTargets>): void {
  Object.assign(targets, t);
  applyQuality();
}

export function setQuality(name: string): void {
  if (!Object.prototype.hasOwnProperty.call(QUALITY_PRESETS, name)) return;
  currentName = name as QualityName;
  writeStored(QUALITY_KEY, name);
  applyQuality();
}

// Pushes the current preset into the renderer, lights, scene and textures.
export function applyQuality(): void {
  const q = getQuality();
  const { renderer, scene, sun, pointLights, envTexture } = targets;

  if (renderer) {
    renderer.setPixelRatio(q.pixelRatio(devicePixelRatio));
    renderer.setSize(innerWidth, innerHeight);
    renderer.shadowMap.enabled = q.shadows;
    renderer.shadowMap.type = q.shadowType;
  }
  if (sun) applySun(sun, q);

  // Hidden lights are skipped by the renderer, so they also drop out of the shader light count.
  pointLights.forEach((light, i) => {
    light.visible = i < q.pointLights;
  });

  if (scene) {
    scene.environment = q.environment && envTexture ? envTexture : null;
    scene.traverse((o: THREE.Object3D) => {
      if (o.userData.decor) o.visible = q.decor;
    });
    setAnisotropy(scene, q.anisotropy);
  }
  syncFpsCounter();
}

function applySun(sun: THREE.DirectionalLight, q: QualityPreset): void {
  sun.castShadow = q.shadows;
  if (!q.shadows) {
    if (sun.shadow.map) {
      sun.shadow.map.dispose();
      sun.shadow.map = null;
    }
    return;
  }
  // The shadow map is allocated lazily at its current size, so drop it when the size changes.
  if (sun.shadow.mapSize.x !== q.shadowSize) {
    sun.shadow.mapSize.set(q.shadowSize, q.shadowSize);
    if (sun.shadow.map) {
      sun.shadow.map.dispose();
      sun.shadow.map = null;
    }
  }
  sun.shadow.normalBias = q.shadowNormalBias;
  const sc = sun.shadow.camera;
  const extent = Math.max(q.shadowExtent, arenaHalf + 8);
  sc.left = -extent;
  sc.right = extent;
  sc.top = extent;
  sc.bottom = -extent;
  sc.near = SHADOW_NEAR;
  sc.far = SHADOW_FAR + arenaHalf * 2;
  sc.updateProjectionMatrix();
}

// Updates every texture reachable from the scene. needsUpdate re-uploads the canvas data.
function setAnisotropy(root: THREE.Object3D, aniso: number): void {
  const seen = new Set<THREE.Texture>();
  root.traverse((o: THREE.Object3D) => {
    const m = o as THREE.Object3D & { material?: THREE.Material | THREE.Material[] };
    if (!m.material) return;
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
      for (const key in mat) {
        const t = mat[key as keyof THREE.Material] as unknown as THREE.Texture | null | undefined;
        if (!t || !t.isTexture || seen.has(t)) continue;
        seen.add(t);
        if (t.anisotropy !== aniso) {
          t.anisotropy = aniso;
          t.needsUpdate = true;
        }
      }
    }
  });
}

// ---------- menu ----------

// Markup for the GRAPHICS row. hud.js drops this into showMenu().
export function graphicsMenuHtml(): string {
  const buttons = (Object.keys(QUALITY_PRESETS) as QualityName[])
    .map((name) => {
      const on = name === currentName;
      return `<button class="qBtn${on ? ' active' : ''}" data-quality="${name}" aria-pressed="${on}">${QUALITY_PRESETS[name].label}</button>`;
    })
    .join('');
  return (
    '<div class="gfx">' +
    '<div class="gfxLabel">GRAPHICS</div>' +
    '<div class="qBtns">' +
    buttons +
    '</div>' +
    `<button class="qToggle${fpsShown ? ' active' : ''}" aria-pressed="${fpsShown}">SHOW FPS: ${fpsShown ? 'ON' : 'OFF'}</button>` +
    `<div class="qNote"${needsReload() ? '' : ' hidden'}>Antialiasing and texture resolution apply after reload</div>` +
    '</div>'
  );
}

// Re-highlights the menu controls without re-rendering the menu.
function refreshGraphicsMenu(): void {
  for (const b of document.querySelectorAll<HTMLButtonElement>('#msg .qBtn')) {
    const on = b.dataset.quality === currentName;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  }
  const t = document.querySelector<HTMLButtonElement>('#msg .qToggle');
  if (t) {
    t.classList.toggle('active', fpsShown);
    t.setAttribute('aria-pressed', String(fpsShown));
    t.textContent = 'SHOW FPS: ' + (fpsShown ? 'ON' : 'OFF');
  }
  const note = document.querySelector<HTMLElement>('#msg .qNote');
  if (note) note.hidden = !needsReload();
}

// One listener on the persistent #msg container (the menu's innerHTML is rebuilt on every showMenu()).
// Clicks here never reach the game-start handler, which only reacts to #menuBtn.
document.getElementById('msg')?.addEventListener('click', (e: MouseEvent) => {
  const qb = (e.target as Element).closest<HTMLElement>('.qBtn[data-quality]');
  if (qb) {
    setQuality(qb.dataset.quality as string);
    refreshGraphicsMenu();
    return;
  }
  if ((e.target as Element).closest('.qToggle')) {
    setFpsShown(!fpsShown);
    refreshGraphicsMenu();
  }
});

syncFpsCounter();
