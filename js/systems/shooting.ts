import * as THREE from 'three';
import { scene, camera } from '../core/scene';
import { raycaster } from '../core/raycaster';
import { player } from '../entities/player';
import { enemies } from '../entities/enemies';
import { spawnImpact } from '../entities/impacts';
import { game } from '../state';
import type { HitZone } from '../weapons/definitions';
import { WEAPONS, zoneDamage } from '../weapons/definitions';
import { sounds } from '../audio/sounds';
import { updateHUD, showHitMarker } from '../ui/hud';
import { gunGroup } from '../models/weapons/viewmodel';
import { wallGroup, platform } from '../world/map';
import { spawnEnemies } from '../entities/enemies';
import { registerKill, isUsingArmor } from './armor';
import { recordShot, getViewAngles, getSpreadScale } from './recoil';
import { getAds, lerp } from './ads';
import type { EnemyUserData } from './enemy-ai';
import { getAvatarHitMeshes } from '../net/remote-players';
import { mpReportShot, mpRegisterHit } from './mp-game';

type FlashMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
// hip-fire spread is a little wider than the base weapon spread
const HIP_SPREAD_MUL = 1.3;

export function shoot(): void {
  if (game.gameOver || game.weapon.reloading || game.weapon.switching || isUsingArmor()) return;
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
  if (game.weapon.ammo <= 0) game.weapon.reloadOnRelease = true;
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

  // ray from camera, using the same recoiled view angles the camera shows
  const view = getViewAngles(player.pitch, player.yaw);
  const direction = new THREE.Vector3(0, 0, -1);
  direction.applyEuler(new THREE.Euler(view.pitch, view.yaw, 0, 'YXZ'));
  // add spread: hip fire uses HIP_SPREAD_MUL, aimed shots use the weapon's adsSpreadMul.
  // spread widens during sustained fire (less so while aimed).
  const adsT = getAds();
  const spreadMul = HIP_SPREAD_MUL * lerp(1, weapon.adsSpreadMul, adsT);
  const spread = weapon.spread * spreadMul * getSpreadScale(game.currentWeaponKey, adsT);
  direction.x += (Math.random() - 0.5) * spread;
  direction.y += (Math.random() - 0.5) * spread;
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

  const allTargets = [...enemyMeshes, ...wallGroup.children, platform];
  const hits = raycaster.intersectObjects(allTargets, false);

  if (hits.length > 0) {
    const hit = hits[0]!;
    const playerId = hit.object.userData.playerId as string | undefined;
    if (mp && playerId) {
      const zone = (hit.object.userData.zone as HitZone | undefined) || 'torso';
      mpRegisterHit(playerId, zoneDamage(weapon, zone));
    }
    const enemy = mp ? undefined : hit.object.userData.enemyRef as THREE.Group | undefined;
    if (enemy && !(enemy.userData as EnemyUserData).dead) {
      const eu = enemy.userData as EnemyUserData;
      const zone = (hit.object.userData.zone as HitZone | undefined) || 'torso';
      eu.hp -= zoneDamage(weapon, zone);
      eu.hitFlash = 0.1;
      const isKill = eu.hp <= 0;
      showHitMarker(isKill);
      if (isKill) {
        eu.dead = true;
        // capture position before the enemy leaves the scene
        registerKill(enemy.position.clone());
        sounds.kill();
        scene.remove(enemy);
        const idx = enemies.indexOf(enemy);
        if (idx !== -1) enemies.splice(idx, 1);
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
