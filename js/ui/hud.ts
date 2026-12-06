import * as THREE from 'three';
import { player } from '../entities/player';
import { enemies } from '../entities/enemies';
import { game, setKit } from '../state';
import { WEAPONS, KITS, KIT_KEYS } from '../weapons/definitions';
import { TEAM_NAMES } from '../net/protocol';
import { graphicsMenuHtml } from '../settings/quality';

export const msgEl = document.getElementById('msg') as HTMLElement;
export const dmgFlashEl = document.getElementById('dmgFlash') as HTMLElement;
const hpEl = document.getElementById('hp') as HTMLElement;
const scoreEl = document.getElementById('score') as HTMLElement;
const enemyCountEl = document.getElementById('enemyCount') as HTMLElement;
const ammoEl = document.getElementById('ammo') as HTMLElement;
const reserveEl = document.getElementById('reserve') as HTMLElement;
const weaponNameEl = document.getElementById('weaponName') as HTMLElement;
const crosshairEl = document.getElementById('crosshair') as HTMLElement;
const hitMarkerEl = document.getElementById('hitMarker') as HTMLElement;
const armorEl = document.getElementById('armor') as HTMLElement;
const armorPillEl = document.getElementById('armorPill') as HTMLElement;
const toastEl = document.getElementById('toast') as HTMLElement;
let toastTimer: ReturnType<typeof setTimeout> | undefined;

// Short centered notice (e.g. "+1 armor"), fades out on its own
export function flashMessage(text: string): void {
  toastEl.textContent = text;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1600);
}

// Directional damage indicators: a red arc on a ring around the crosshair pointing at the attacker.
// Each hit remembers the attacker's world position, so the arc keeps tracking as you turn.
const DMG_DIR_LIFE = 1.2; // seconds
interface DmgMarker {
  pos: THREE.Vector3;
  born: number;
  el: HTMLElement;
}
const dmgMarkers: DmgMarker[] = [];
const dmgDirRoot = document.createElement('div');
dmgDirRoot.id = 'dmgDir';
document.getElementById('hud')?.appendChild(dmgDirRoot);

export function showDamageDirection(source: THREE.Vector3): void {
  // refresh an existing marker for (nearly) the same spot instead of stacking
  const now = performance.now() / 1000;
  const near = dmgMarkers.find((m) => m.pos.distanceToSquared(source) < 4);
  if (near) {
    near.pos.copy(source);
    near.born = now;
    return;
  }
  const el = document.createElement('div');
  el.className = 'dmgArc';
  dmgDirRoot.appendChild(el);
  dmgMarkers.push({ pos: source.clone(), born: now, el });
}

export function clearDamageDirections(): void {
  for (const m of dmgMarkers) m.el.remove();
  dmgMarkers.length = 0;
}

function updateDamageDirections(): void {
  const now = performance.now() / 1000;
  for (let i = dmgMarkers.length - 1; i >= 0; i--) {
    const m = dmgMarkers[i]!;
    const age = now - m.born;
    if (age > DMG_DIR_LIFE) {
      m.el.remove();
      dmgMarkers.splice(i, 1);
      continue;
    }
    // bearing of the attacker (0 = world -Z, clockwise) minus where we face (-yaw) => angle from screen-up
    const rel = Math.atan2(m.pos.x - player.pos.x, -(m.pos.z - player.pos.z)) + player.yaw;
    m.el.style.transform = 'rotate(' + rel.toFixed(3) + 'rad)';
    m.el.style.opacity = Math.min(1, (1 - age / DMG_DIR_LIFE) * 1.5).toFixed(3);
  }
}

export function updateHUD(): void {
  updateDamageDirections();
  hpEl.textContent = String(Math.max(0, Math.floor(player.hp)));
  if (game.mode === 'mp') {
    // repurposed pills: team scores and my kills
    scoreEl.textContent =
      TEAM_NAMES[0] + ' ' + game.mpScores[0] + ' / ' + TEAM_NAMES[1] + ' ' + game.mpScores[1];
    enemyCountEl.textContent = String(game.score);
  } else {
    scoreEl.textContent = String(game.score);
    enemyCountEl.textContent = String(enemies.length);
  }
  armorEl.textContent = String(game.armor);
  armorPillEl.classList.toggle('empty', game.armor <= 0);
  ammoEl.textContent = String(game.weapon.ammo);
  reserveEl.textContent = String(game.weapon.reserve === Infinity ? '∞' : game.weapon.reserve);
  weaponNameEl.textContent = WEAPONS[game.currentWeaponKey].name;
}

// Kit selector (ASSAULT / RECON) shown on the menus before a game starts, solo or multiplayer.
// The choice is stored in game.kit and applied when the run / match begins.
export function buildKitPicker(): HTMLElement {
  const root = document.createElement('div');
  root.className = 'kitPicker';
  const label = document.createElement('div');
  label.className = 'kitLabel';
  label.textContent = 'CHOOSE YOUR KIT';
  const row = document.createElement('div');
  row.className = 'kitRow';
  const buttons: HTMLButtonElement[] = [];
  for (const key of KIT_KEYS) {
    const t = KITS[key];
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'kitOpt' + (game.kit === key ? ' selected' : '');
    const name = document.createElement('span');
    name.className = 'kitName';
    name.textContent = t.name;
    const desc = document.createElement('span');
    desc.className = 'kitDesc';
    desc.textContent = t.desc;
    b.append(name, desc);
    b.addEventListener('click', () => {
      setKit(key);
      buttons.forEach((o, i) => o.classList.toggle('selected', KIT_KEYS[i] === key));
    });
    buttons.push(b);
    row.append(b);
  }
  root.append(label, row);
  return root;
}

// Extension points for js/ui/multiplayer.ts (registered there; avoids a circular import).
// override: return true if it rendered its own screen (multiplayer pause etc.) so showMenu stops.
// extra: extra menu HTML (multiplayer buttons) placed under the main button.
let menuOverride: (() => boolean) | null = null;
let menuExtra: (() => string) | null = null;
export function registerMenuHooks(override: () => boolean, extra: () => string): void {
  menuOverride = override;
  menuExtra = extra;
}

// Start / pause / game-over screen. The button is the only clickable element.
export function showMenu(): void {
  if (menuOverride?.()) return;
  let title: string, sub: string, label: string;
  if (game.gameOver) {
    title = 'GAME OVER';
    sub = 'Score: ' + game.score;
    label = 'PLAY AGAIN';
  } else if (!game.started) {
    title = 'Shooty';
    sub = 'Survive the waves';
    label = 'START GAME';
  } else {
    title = 'PAUSED';
    sub = game.mode === 'mp' ? 'Match in progress' : '';
    label = 'RESUME';
  }
  const key = (k: string, action: string): string =>
    '<div class="keyRow"><kbd>' + k + '</kbd><span>' + action + '</span></div>';
  msgEl.innerHTML =
    '<div class="menuWrap">' +
    '<div class="menuMain">' +
    '<div class="menuKicker">// ' +
    (game.gameOver ? 'MISSION FAILED' : !game.started ? 'TACTICAL SHOOTER' : 'MISSION PAUSED') +
    '</div>' +
    '<h1' +
    (title === 'Shooty' ? ' class="logo"' : '') +
    '>' +
    title +
    '</h1>' +
    (sub ? '<h2>' + sub + '</h2>' : '') +
    '<button id="menuBtn">' +
    label +
    '</button>' +
    (game.started && !game.gameOver && game.mode === 'solo'
      ? '<button id="quitBtn">QUIT GAME</button>'
      : '') +
    (game.gameOver || !game.started ? (menuExtra?.() ?? '') : '') +
    '</div>' +
    '<div class="menuSide">' +
    graphicsMenuHtml() +
    '<div class="menuKeys"><div class="gfxLabel">CONTROLS</div>' +
    key('W A S D', 'Move') +
    key('MOUSE', 'Look') +
    key('LMB', 'Shoot') +
    key('RMB', 'Aim') +
    key('SPACE', 'Jump') +
    key('SHIFT', 'Sprint') +
    key('R', 'Reload') +
    key('Q / 1 / 2', 'Switch weapon') +
    key('4', 'Use armor') +
    key('ESC', 'Pause') +
    '</div></div></div>';
  if (game.gameOver || !game.started) {
    msgEl.querySelector('#menuBtn')?.before(buildKitPicker());
  }
  msgEl.classList.remove('hidden');
}

// Crosshair fades out as the player aims down sights (the weapon's sights are used instead).
// The hit marker is a separate element, so hit feedback still shows while aimed.
export function updateCrosshair(adsT: number, recoilKick = 0): void {
  crosshairEl.style.opacity = (1 - adsT).toFixed(3);
  // the centre gap opens up with the weapon's current recoil
  crosshairEl.style.setProperty('--gap', (5 + recoilKick * 120).toFixed(1) + 'px');
}

export function showHitMarker(kill: boolean): void {
  hitMarkerEl.classList.remove('kill');
  if (kill) hitMarkerEl.classList.add('kill');
  hitMarkerEl.style.opacity = '1';
  crosshairEl.classList.remove('hit', 'kill');
  crosshairEl.classList.add(kill ? 'kill' : 'hit');
  setTimeout(() => {
    hitMarkerEl.style.opacity = '0';
    crosshairEl.classList.remove('hit', 'kill');
  }, 150);
}
