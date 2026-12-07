import * as THREE from 'three';
import { camera } from '../core/scene';
import { raycaster } from '../core/raycaster';
import { player } from '../entities/player';
import { killEnemy } from './corpses';
import { enemies } from '../entities/enemies';
import { spawnImpact } from '../entities/impacts';
import { game } from '../state';
import type { HitZone } from '../weapons/definitions';
import { WEAPONS, zoneDamage } from '../weapons/definitions';
import { sounds } from '../audio/sounds';
import { updateHUD, showHitMarker } from '../ui/hud';
import { gunGroup } from '../models/weapons/viewmodel';
import { mapColliders } from '../world/map';
import { spawnEnemies } from '../entities/enemies';
import { registerKill, isUsingArmor } from './armor';
import { recordShot, getViewAngles, getSpreadScale } from './recoil';
import { getAds, lerp } from './ads';
import type { EnemyUserData } from './enemy-ai';
import { alertEnemy, alertEnemiesNear } from './enemy-ai';
import { getAvatarHitMeshes } from '../net/remote-players';
import { mpReportShot, mpRegisterHit } from './mp-game';
import { startReload } from './weapon-actions';

const GUNSHOT_HEARING = 14; // enemies this close hear an unsuppressed shot

type FlashMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

export function shoot(sprintingOrSliding = false): void {
  if (
    game.gameOver ||
    game.weapon.reloading ||
    game.weapon.switching ||
    game.weapon.boltCycleTimer > 0 ||
    isUsingArmor()
  )
    return;
  if (game.weapon.shootCooldown > 0) return;
  if (game.weapon.ammo <= 0) {
    sounds.empty();
    game.weapon.shootCooldown = 0.2;
    game.weapon.reloadOnRelease = true;
    return;
  }

  const weapon = WEAPONS[game.currentWeaponKey];
  game.weapon.shootCooldown = weapon.fireRate;
  game.weapon.ammo--;
  if (game.weapon.ammo <= 0) {
    if (game.currentWeaponKey === 'sniper') startReload(false);
    else game.weapon.reloadOnRelease = true;
  } else if (game.currentWeaponKey === 'sniper') {
    game.weapon.boltCycleTimer = 0.7;
    weapon.boltSound();
  }
  game.magAmmo[game.currentWeaponKey] = game.weapon.ammo;
  updateHUD();

  // recoil (viewmodel animation)
  game.weapon.recoilVel += weapon.recoilKick;

  // muzzle flash
  const flash = gunGroup.userData.flash as FlashMesh | undefined;
  if (flash) {
    flash.visible = true;
    flash.material.opacity = 1;
  }

  // sound
  weapon.sound();
  if (game.mode !== 'mp') alertEnemiesNear(camera.position, GUNSHOT_HEARING);

  // ray from camera, using the same recoiled view angles the camera shows
  const view = getViewAngles(player.pitch, player.yaw);
  // add spread: weapon.hipSpread when hip firing, scaled down by adsSpreadMul while aimed.
  // spread widens during sustained fire (less so while aimed).
  const adsT = sprintingOrSliding ? 0 : getAds();
  const spreadMul = lerp(1, weapon.adsSpreadMul, adsT);
  const spread =
    weapon.hipSpread *
    spreadMul *
    getSpreadScale(game.currentWeaponKey, adsT) *
    (sprintingOrSliding ? 2 : 1);
  // offset in view space (before rotating) so the spread is centred on the crosshair
  const direction = new THREE.Vector3(
    (Math.random() - 0.5) * spread,
    (Math.random() - 0.5) * spread,
    -1,
  );
  direction.applyEuler(new THREE.Euler(view.pitch, view.yaw, 0, 'YXZ'));
  direction.normalize();

  // the kick for this shot applies after its ray, so the crosshair was on target
  recordShot(game.currentWeaponKey, adsT);

  raycaster.set(camera.position, direction);
  raycaster.far = 100;

  const mp = game.mode === 'mp';
  const enemyMeshes: THREE.Mesh[] = [];
  if (mp) {
    // remote avatars of BOTH teams stop bullets; only the other team takes damage (mpRegisterHit)
    enemyMeshes.push(...getAvatarHitMeshes());
    mpReportShot(game.currentWeaponKey, camera.position, direction);
  } else {
    for (const e of enemies) {
      e.traverse((child: THREE.Object3D) => {
        if ((child as THREE.Mesh).isMesh) {
          child.userData.enemyRef = e;
          enemyMeshes.push(child as THREE.Mesh);
        }
      });
    }
  }

  const allTargets = [...enemyMeshes, ...mapColliders];
  const hits = raycaster.intersectObjects(allTargets, false);

  if (hits.length > 0) {
    const hit = hits[0]!;
    const playerId = hit.object.userData.playerId as string | undefined;
    if (mp && playerId) {
      const zone = (hit.object.userData.zone as HitZone | undefined) || 'torso';
      mpRegisterHit(playerId, zoneDamage(weapon, zone));
    }
    const enemy = mp ? undefined : (hit.object.userData.enemyRef as THREE.Group | undefined);
    if (enemy && !(enemy.userData as EnemyUserData).dead) {
      const eu = enemy.userData as EnemyUserData;
      const zone = (hit.object.userData.zone as HitZone | undefined) || 'torso';
      const dealt = zoneDamage(weapon, zone);
      eu.hp -= dealt;
      eu.hitFlash = 0.1;
      alertEnemy(enemy);
      const isKill = eu.hp <= 0;
      showHitMarker(isKill, zone === 'head');
      if (isKill) {
        eu.dead = true;
        // capture position before the enemy leaves the scene
        registerKill(enemy.position.clone());
        sounds.kill();
        const idx = enemies.indexOf(enemy);
        if (idx !== -1) enemies.splice(idx, 1);
        killEnemy(enemy, {
          dir: direction.clone(),
          damage: dealt,
          point: hit.point.clone(),
          object: hit.object,
        });
        game.score += 25;
        updateHUD();
        if (enemies.length === 0) setTimeout(spawnEnemies, 600);
      } else {
        sounds.hit();
      }
    }
    spawnImpact(hit.point, hit.face ? hit.face.normal : direction.clone().negate());
  } else {
    const far = camera.position.clone().add(direction.clone().multiplyScalar(80));
    spawnImpact(far, direction.clone().negate());
  }
}
