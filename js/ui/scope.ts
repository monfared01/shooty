// COD-style scope for weapons with `scoped: true` (the assault rifle).
// The overlay (#scopeOverlay, markup + CSS in index.html / assets/styles.css) is a
// black mask with a circular window; it fades in as the ADS blend goes 0.75 -> 1.
// When the scope is fully shown the gun viewmodel is hidden.
import { game } from '../state';
import { WEAPONS } from '../weapons/definitions';
import { gunGroup } from '../models/weapons/viewmodel';
import { input } from '../systems/input';
import { player } from '../entities/player';

export interface ScopeSway {
  pitch: number;
  yaw: number;
}

const overlayEl = document.getElementById('scopeOverlay') as HTMLElement;

const SCOPE_FADE_START = 0.75; // overlay starts fading in at this ADS blend
const GUN_HIDE_AT = 0.85; // viewmodel hidden once the scope is fully shown
const SWAY_AMP = 0.0015; // rad, peak breathing sway while scoped

let adsNow = 0; // last ADS blend seen by updateScope
let shownOpacity = '0'; // cached overlay opacity string (avoids style writes every frame)

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function isScopedWeapon(): boolean {
  return WEAPONS[game.currentWeaponKey].scoped === true;
}

function setOverlay(opacity: number): void {
  const s = opacity.toFixed(3);
  if (s !== shownOpacity) {
    overlayEl.style.opacity = s;
    shownOpacity = s;
  }
}

// Cancels the scope immediately (no fade) and gives the gun back to the player.
function forceScopeOff(): void {
  setOverlay(0);
  gunGroup.visible = true;
}

// Per-frame: called from playerUpdate after updateCrosshair(adsT).
export function updateScope(adsT: number): void {
  adsNow = adsT;
  // reloading / switching / armor use drop the scope straight away, even while the blend is still easing out
  const active =
    isScopedWeapon() &&
    adsT > 0 &&
    game.started &&
    !game.gameOver &&
    !game.weapon.reloading &&
    !game.weapon.switching;

  setOverlay(active ? smoothstep(SCOPE_FADE_START, GUN_HIDE_AT, adsT) : 0);

  if (active && adsT >= GUN_HIDE_AT) gunGroup.visible = false;
  else if (!active || adsT < SCOPE_FADE_START) gunGroup.visible = true;
}

// Breathing sway added to the view angles (see recoil.js getViewAngles).
// Scaled by the ADS blend and only applied while a scoped weapon is equipped.
export function getScopeSway(): ScopeSway {
  if (!isScopedWeapon() || adsNow <= 0) return { pitch: 0, yaw: 0 };
  const t = performance.now() / 1000;
  const k = SWAY_AMP * adsNow;
  return {
    pitch: k * Math.sin(t * 0.9),
    yaw: k * Math.sin(t * 0.6 + 1.7),
  };
}

// Releasing the pointer (ESC, pause, game over) stops the per-frame update,
// so the scope is dropped here instead.
document.addEventListener('pointerlockchange', (): void => {
  if (!document.pointerLockElement) {
    adsNow = 0;
    forceScopeOff();
  }
});

// Armor use cancels aiming, like reload and switch do (same condition as useArmor).
document.addEventListener('keydown', (e: KeyboardEvent): void => {
  if (e.key !== '4') return;
  if (game.armor > 0 && player.hp < player.maxHp) {
    input.adsHeld = false;
    forceScopeOff();
  }
});
