import { player } from '../entities/player';
import { game } from '../state';
import { WEAPONS, KITS } from '../weapons/definitions';
import { switchWeapon, startReload } from './weapon-actions';
import { msgEl, showMenu } from '../ui/hud';
import { useArmor } from './armor';
import { camera } from '../core/scene';
import { getAds, HIP_FOV } from './ads';
import { hideSlideLegs } from '../models/slide-legs';

export interface InputState {
  keys: Record<string, boolean>;
  mouseDown: boolean;
  adsHeld: boolean;
  pointerLocked: boolean;
  crouchPressed: boolean;
  pronePressed: boolean;
  jumpBlockedUntilRelease: boolean;
}

export const input: InputState = {
  keys: {},
  mouseDown: false,
  adsHeld: false,
  pointerLocked: false,
  crouchPressed: false,
  pronePressed: false,
  jumpBlockedUntilRelease: false,
};

// right mouse button is hold-to-aim; the browser context menu is suppressed
document.addEventListener('contextmenu', (e: MouseEvent): void => e.preventDefault());

document.addEventListener('keydown', (e: KeyboardEvent): void => {
  input.keys[e.key.toLowerCase()] = true;
  if (e.key === 'Shift') input.keys['shift'] = true;
  if (!e.repeat && e.key.toLowerCase() === 'c') input.crouchPressed = true;
  if (!e.repeat && (e.key === 'Control' || e.key === 'ControlLeft' || e.key === 'ControlRight'))
    input.pronePressed = true;
  if (e.key === ' ') e.preventDefault();
});

document.addEventListener('keyup', (e: KeyboardEvent): void => {
  input.keys[e.key.toLowerCase()] = false;
  if (e.key === 'Shift') input.keys['shift'] = false;
  if (e.key === ' ') input.jumpBlockedUntilRelease = false;
});

// The held state of both buttons is derived from the event's `buttons` bitmask on every
// mouse event (1 = left, 2 = right), so pressing/releasing one button can never
// drop the other (e.g. firing with the left button must not cancel a held aim).
function syncButtons(e: MouseEvent): void {
  input.mouseDown = (e.buttons & 1) !== 0;
  const adsDown = (e.buttons & 2) !== 0;
  if (!adsDown) input.adsHeld = false;
  else if (
    input.pointerLocked &&
    !game.gameOver &&
    !input.adsHeld &&
    e.type === 'mousedown' &&
    e.button === 2
  )
    input.adsHeld = true;
}
document.addEventListener('mousedown', syncButtons);
document.addEventListener('mouseup', syncButtons);

document.addEventListener('mousemove', (e: MouseEvent): void => {
  if (!input.pointerLocked) return;
  // mouse look slows down while aiming
  const a = getAds();
  const weapon = WEAPONS[game.currentWeaponKey];
  // Match mouse movement to the current zoom: a smaller FOV magnifies the same
  // camera rotation on screen, so reduce sensitivity proportionally while ADS.
  const zoomScale = Math.tan((camera.fov * Math.PI) / 360) / Math.tan((HIP_FOV * Math.PI) / 360);
  const adsScale = 1 - (1 - weapon.adsSensMul * zoomScale) * a;
  const sens = 0.0022 * adsScale;
  player.yaw -= e.movementX * sens;
  player.pitch -= e.movementY * sens;
  player.pitch = Math.max(-Math.PI / 2 + 0.05, Math.min(Math.PI / 2 - 0.05, player.pitch));
});

// Weapon switching / reload
document.addEventListener('keydown', (e: KeyboardEvent): void => {
  const k = e.key.toLowerCase();
  if (k === 'q') switchWeapon();
  if (k === '1') switchWeapon(KITS[game.kit].weapons[0]);
  if (k === '2') switchWeapon(KITS[game.kit].weapons[1]);
  if (k === '4') useArmor();
  if (
    k === 'r' &&
    !game.weapon.reloading &&
    !game.weapon.switching &&
    game.weapon.ammo < WEAPONS[game.currentWeaponKey].magSize
  ) {
    startReload();
  }
  // a switch or reload cancels aiming
  if (game.weapon.switching || game.weapon.reloading) input.adsHeld = false;
});

document.addEventListener('pointerlockchange', (): void => {
  input.pointerLocked = document.pointerLockElement === document.body;
  if (input.pointerLocked) msgEl.classList.add('hidden');
  else {
    input.adsHeld = false;
    hideSlideLegs();
    if (!game.gameOver) showMenu();
  }
});
