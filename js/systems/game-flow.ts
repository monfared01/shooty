import { player } from '../entities/player';
import { game, createWeaponState, createMagAmmo } from '../state';
import { setActiveWeaponModel } from '../models/weapons/viewmodel';
import { clearCorpses, updateCorpses } from './corpses';
import { updateImpacts } from './projectiles';
import { input } from './input';
import { startDeathCam, updateDeathCam, resetDeathCam } from './death-cam';
import { spawnEnemies } from '../entities/enemies';
import { clearImpacts } from '../entities/impacts';
import { updateHUD, msgEl, showMenu } from '../ui/hud';
import { resetArmor, cancelArmorUse } from './armor';
import { applyMap } from '../world/map';
import { KITS } from '../weapons/definitions';
import { hideSlideLegs } from '../models/slide-legs';

const DEATH_MENU_DELAY = 3; // seconds of watching yourself fall before the menu appears
let deathTimer = -1; // < 0 when not dying

export function endGame(): void {
  if (game.gameOver) return;
  cancelArmorUse();
  hideSlideLegs();
  input.mouseDown = false;
  input.adsHeld = false;
  game.gameOver = true; // freezes input / shooting; update.ts keeps running the death sequence
  deathTimer = 0;
  startDeathCam();
}

// Per frame while game.gameOver in solo mode: the player falls, then the menu shows.
export function updateDeathSequence(dt: number): void {
  if (deathTimer < 0) return;
  updateDeathCam(dt);
  updateCorpses(dt);
  updateImpacts(dt);
  deathTimer += dt;
  if (deathTimer >= DEATH_MENU_DELAY) {
    deathTimer = -1;
    document.exitPointerLock();
    showMenu();
  }
}

export function resetGame(): void {
  deathTimer = -1;
  resetDeathCam();
  hideSlideLegs();
  applyMap();
  player.pos.set(0, 1.6, 0);
  player.stance = 'standing';
  player.stanceHeight = 1.6;
  player.sliding = false;
  player.slideTimer = 0;
  player.slideDirection.set(0, 0, -1);
  player.velY = 0;
  player.onGround = true;
  player.yaw = 0;
  player.pitch = 0;
  player.hp = 100;

  game.currentWeaponKey = KITS[game.kit].weapons[1];
  Object.assign(game.weapon, createWeaponState(game.currentWeaponKey));
  game.magAmmo = createMagAmmo();
  setActiveWeaponModel(game.currentWeaponKey);

  clearImpacts();
  resetArmor();

  game.score = 0;
  game.armor = 2;
  game.gameOver = false;
  clearCorpses();
  spawnEnemies();
  updateHUD();
}

export function startGame(): void {
  game.started = true;
  resetGame();
  msgEl.classList.add('hidden');
  void document.body.requestPointerLock();
}

// Menu button: START / PLAY AGAIN begin a fresh run, RESUME just re-locks the mouse
msgEl.addEventListener('click', (e: MouseEvent) => {
  if ((e.target as Element).closest('#quitBtn')) {
    game.started = false;
    game.gameOver = false;
    showMenu();
    return;
  }
  if (!(e.target as Element).closest('#menuBtn')) return;
  if (game.mode === 'mp') {
    // multiplayer: the button only re-locks the mouse (the UI module owns leaving / the end screen)
    if (!game.gameOver) void document.body.requestPointerLock();
    return;
  }
  if (!game.started || game.gameOver) startGame();
  else void document.body.requestPointerLock();
});

// R restarts after game over
document.addEventListener('keydown', (e: KeyboardEvent) => {
  if ((e.key === 'r' || e.key === 'R') && game.gameOver && game.mode === 'solo') startGame();
});
