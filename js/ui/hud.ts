import { player } from '../entities/player';
import { enemies } from '../entities/enemies';
import { game, setTier } from '../state';
import { WEAPONS, TIERS, TIER_KEYS } from '../weapons/definitions';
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

export function updateHUD(): void {
  hpEl.textContent = String(Math.max(0, Math.floor(player.hp)));
  if (game.mode === 'mp') {
    // repurposed pills: team scores and my kills
    scoreEl.textContent = TEAM_NAMES[0] + ' ' + game.mpScores[0] + ' / ' + TEAM_NAMES[1] + ' ' + game.mpScores[1];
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

// Tier selector (ASSAULT / RECON) shown on the menus before a game starts, solo or multiplayer.
// The choice is stored in game.tier and applied when the run / match begins.
export function buildTierPicker(): HTMLElement {
  const root = document.createElement('div');
  root.className = 'tierPicker';
  const label = document.createElement('div');
  label.className = 'tierLabel';
  label.textContent = 'CHOOSE YOUR TIER';
  const row = document.createElement('div');
  row.className = 'tierRow';
  const buttons: HTMLButtonElement[] = [];
  for (const key of TIER_KEYS) {
    const t = TIERS[key];
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tierOpt' + (game.tier === key ? ' selected' : '');
    const name = document.createElement('span');
    name.className = 'tierName';
    name.textContent = t.name;
    const desc = document.createElement('span');
    desc.className = 'tierDesc';
    desc.textContent = t.desc;
    b.append(name, desc);
    b.addEventListener('click', () => {
      setTier(key);
      buttons.forEach((o, i) => o.classList.toggle('selected', TIER_KEYS[i] === key));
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
    (game.started && !game.gameOver && game.mode === 'solo' ? '<button id="quitBtn">QUIT GAME</button>' : '') +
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
    msgEl.querySelector('#menuBtn')?.before(buildTierPicker());
  }
  msgEl.classList.remove('hidden');
}

// Crosshair fades out as the player aims down sights (the weapon's sights are used instead).
// The hit marker is a separate element, so hit feedback still shows while aimed.
export function updateCrosshair(adsT: number): void {
  crosshairEl.style.opacity = (1 - adsT).toFixed(3);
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
