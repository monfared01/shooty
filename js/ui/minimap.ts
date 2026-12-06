// Rotating minimap (lower right). The player is a fixed arrow in the centre; the map turns
// around it. Solo: enemies show for 2 s after they fire. Multiplayer: teammates always,
// opponents for 2 s after they fire.

import { game } from '../state';
import { player } from '../entities/player';
import { enemies } from '../entities/enemies';
import { walls } from '../world/map';
import { getAvatarList } from '../net/remote-players';
import { getMyTeam } from '../systems/mp-game';
import { TEAM_COLORS } from '../net/protocol';

const SIZE = 160;
const RANGE = 20; // world units from centre to edge
const SCALE = SIZE / 2 / RANGE;
const REVEAL = 2; // seconds an enemy stays visible after firing

const hudEl = document.getElementById('hud') as HTMLElement;
const canvas = document.createElement('canvas');
canvas.id = 'minimap';
const dpr = Math.min(2, window.devicePixelRatio || 1);
canvas.width = canvas.height = SIZE * dpr;
hudEl.appendChild(canvas);
const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;

const hex = (c: number): string => '#' + c.toString(16).padStart(6, '0');

function dot(x: number, z: number, color: string, alpha: number): void {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 1.5 / SCALE;
  ctx.beginPath();
  ctx.arc(x, z, 4 / SCALE, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.globalAlpha = 1;
}

export function updateMinimap(): void {
  canvas.style.display = game.started ? 'block' : 'none';
  if (!game.started) return;
  const now = performance.now() / 1000;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, SIZE, SIZE);
  ctx.save();
  ctx.translate(SIZE / 2, SIZE / 2);
  ctx.scale(SCALE, SCALE);
  ctx.rotate(player.yaw); // forward (-sin yaw, -cos yaw) ends up pointing up
  ctx.translate(-player.pos.x, -player.pos.z);

  ctx.fillStyle = '#9aa7c2';
  for (const [x, z, w, d] of walls) ctx.fillRect(x - w / 2, z - d / 2, w, d);

  const revealAlpha = (t: number | undefined): number => {
    if (t === undefined) return 0;
    const age = now - t;
    return age >= 0 && age < REVEAL ? Math.min(1, (REVEAL - age) * 2) : 0;
  };

  if (game.mode === 'mp') {
    const my = getMyTeam();
    for (const a of getAvatarList()) {
      if (!a.alive) continue;
      const { x, z } = a.group.position;
      if (a.team === my) dot(x, z, hex(TEAM_COLORS[a.team]), 1);
      else {
        const al = revealAlpha(a.group.userData.lastShotAt);
        if (al > 0) dot(x, z, hex(TEAM_COLORS[a.team]), al);
      }
    }
  } else {
    for (const e of enemies) {
      const al = revealAlpha(e.userData.lastShotAt);
      if (al > 0) dot(e.position.x, e.position.z, '#ff3b30', al);
    }
  }
  ctx.restore();

  // player arrow, fixed pointing up
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(SIZE / 2, SIZE / 2 - 9);
  ctx.lineTo(SIZE / 2 + 6, SIZE / 2 + 7);
  ctx.lineTo(SIZE / 2, SIZE / 2 + 3);
  ctx.lineTo(SIZE / 2 - 6, SIZE / 2 + 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}
