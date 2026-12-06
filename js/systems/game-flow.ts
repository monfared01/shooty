import { player } from '../entities/player';
import { game, createWeaponState, createMagAmmo } from '../state';
import { setActiveWeaponModel } from '../models/weapons/viewmodel';
import { spawnEnemies } from '../entities/enemies';
import { clearImpacts } from '../entities/impacts';
import { updateHUD, msgEl, showMenu } from '../ui/hud';
import { resetArmor, cancelArmorUse } from './armor';

export function endGame(): void {
  cancelArmorUse();
  game.gameOver = true;
  document.exitPointerLock();
  showMenu();
}

export function resetGame(): void {
  player.pos.set(0, 1.6, 0);
  player.velY = 0;
  player.onGround = true;
  player.yaw = 0;
  player.pitch = 0;
  player.hp = 100;

  game.currentWeaponKey = 'pistol';
  Object.assign(game.weapon, createWeaponState('pistol'));
  game.magAmmo = createMagAmmo();
  setActiveWeaponModel(game.currentWeaponKey);

  clearImpacts();
  resetArmor();

  game.score = 0;
  game.armor = 2;
  game.gameOver = false;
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
