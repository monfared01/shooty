import { sounds } from '../audio/sounds';
import { game } from '../state';
import { WEAPONS, TIERS } from '../weapons/definitions';
import type { WeaponKey } from '../weapons/definitions';
import { updateHUD } from '../ui/hud';
import { isUsingArmor, cancelArmorUse } from './armor';

export const SWITCH_TIME = 0.4;

export function switchWeapon(key?: WeaponKey): void {
  if (game.gameOver) return;

  // switching during armor use cancels the action (no armor consumed) and always draws the weapon
  const cancelledArmor = isUsingArmor();
  if (cancelledArmor) cancelArmorUse();
  else if (game.weapon.switching) return;

  const loadout = TIERS[game.tier].weapons;
  let target: WeaponKey | undefined = key;
  if (!target) {
    // with no key, an armor cancel re-draws the current weapon
    target = cancelledArmor
      ? game.currentWeaponKey
      : game.currentWeaponKey === loadout[0]
        ? loadout[1]
        : loadout[0];
  }
  // only the weapons of the chosen tier can be equipped
  if (!loadout.includes(target)) return;
  if (target === game.currentWeaponKey && !cancelledArmor) return;

  if (target !== game.currentWeaponKey) {
    // switching interrupts a reload and cancels a pending auto-reload,
    // so an empty mag stays empty until the player reloads it again
    game.weapon.reloading = false;
    game.weapon.reloadTimer = 0;
    game.weapon.reloadOnRelease = false;
    // save the current mag and restore the target weapon's mag
    game.magAmmo[game.currentWeaponKey] = game.weapon.ammo;
    game.currentWeaponKey = target;
    game.weapon.ammo = game.magAmmo[target];
    game.weapon.reserve = Infinity;
  }

  sounds.switchWeapon();
  game.weapon.switching = true;
  game.weapon.switchTimer = SWITCH_TIME;
  game.weapon.switchSwapped = false;
  updateHUD();
}

export function startReload(): void {
  // no reload while applying armor: the request is kept pending (reloadOnRelease)
  // so the auto-reload path retries it once the action ends
  if (isUsingArmor()) {
    game.weapon.reloadOnRelease = true;
    return;
  }
  game.weapon.reloading = true;
  game.weapon.reloadTimer = WEAPONS[game.currentWeaponKey].reloadTime;
  sounds.reloadStart();
}
