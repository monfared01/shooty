// Shape-checking of everything that arrives from the network. Never trust remote data.
import type { ClientMsg, HostMsg, LobbyState, PlayerInfo, PoseState, TeamId } from './protocol';
import { DEFAULT_MAP, isMapKey } from '../maps/definitions';

const COORD_LIMIT = 10000;

export function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function num(v: unknown, lim = COORD_LIMIT): number | null {
  if (typeof v !== 'number' || !Number.isFinite(v)) return null;
  return Math.max(-lim, Math.min(lim, v));
}

export function parseTeam(v: unknown): TeamId | null {
  return v === 0 || v === 1 ? v : null;
}

export function cleanName(v: unknown): string {
  if (typeof v !== 'string') return 'Player';
  const s = v
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f<>]/g, '')
    .trim()
    .slice(0, 16);
  return s || 'Player';
}

function str(v: unknown, max: number): string | null {
  return typeof v === 'string' && v.length > 0 ? v.slice(0, max) : null;
}

export function parsePose(v: unknown): PoseState | null {
  if (!isRecord(v)) return null;
  const x = num(v.x),
    y = num(v.y),
    z = num(v.z);
  const yaw = num(v.yaw, 1e6),
    pitch = num(v.pitch, 1e6);
  const weapon = str(v.weapon, 32);
  if (x === null || y === null || z === null || yaw === null || pitch === null || weapon === null)
    return null;
  return {
    x,
    y,
    z,
    yaw,
    pitch,
    moving: v.moving === true,
    sprinting: v.sprinting === true,
    crouched: v.crouched === true,
    prone: v.prone === true,
    sliding: v.sliding === true,
    weapon,
  };
}

export function parseClientMsg(raw: unknown): ClientMsg | null {
  if (!isRecord(raw)) return null;
  switch (raw.t) {
    case 'join': {
      const team = parseTeam(raw.team);
      return team === null
        ? { t: 'join', name: cleanName(raw.name) }
        : { t: 'join', name: cleanName(raw.name), team };
    }
    case 'setTeam': {
      const team = parseTeam(raw.team);
      return team === null ? null : { t: 'setTeam', team };
    }
    case 'pose': {
      const s = parsePose(raw.s);
      return s ? { t: 'pose', s } : null;
    }
    case 'shot': {
      const weapon = str(raw.weapon, 32);
      const ox = num(raw.ox),
        oy = num(raw.oy),
        oz = num(raw.oz);
      const dx = num(raw.dx, 1000),
        dy = num(raw.dy, 1000),
        dz = num(raw.dz, 1000);
      if (
        weapon === null ||
        ox === null ||
        oy === null ||
        oz === null ||
        dx === null ||
        dy === null ||
        dz === null
      )
        return null;
      return { t: 'shot', weapon, ox, oy, oz, dx, dy, dz };
    }
    case 'hit': {
      const target = str(raw.target, 64);
      const damage = num(raw.damage, 1e6);
      if (target === null || damage === null) return null;
      return { t: 'hit', target, damage };
    }
    case 'start':
      return { t: 'start' };
    default:
      return null;
  }
}

function parseScores(v: unknown): [number, number] | null {
  if (!Array.isArray(v)) return null;
  const a = num(v[0], 1e6),
    b = num(v[1], 1e6);
  return a === null || b === null ? null : [a, b];
}

function parsePlayer(v: unknown): PlayerInfo | null {
  if (!isRecord(v)) return null;
  const id = str(v.id, 64);
  const team = parseTeam(v.team);
  const kills = num(v.kills, 1e6),
    deaths = num(v.deaths, 1e6);
  if (id === null || team === null || kills === null || deaths === null) return null;
  return { id, name: cleanName(v.name), team, kills, deaths, alive: v.alive !== false };
}

export function parseLobby(v: unknown): LobbyState | null {
  if (!isRecord(v) || !isRecord(v.config) || !Array.isArray(v.players)) return null;
  const scores = parseScores(v.scores);
  const phase = v.phase;
  if (scores === null || (phase !== 'lobby' && phase !== 'playing' && phase !== 'ended'))
    return null;
  const maxScore = num(v.config.maxScore, 1e6),
    maxPlayers = num(v.config.maxPlayers, 64);
  if (maxScore === null || maxPlayers === null) return null;
  const players: PlayerInfo[] = [];
  for (const p of v.players.slice(0, 64)) {
    const pi = parsePlayer(p);
    if (pi) players.push(pi);
  }
  return {
    config: {
      name: typeof v.config.name === 'string' ? v.config.name.slice(0, 32) : 'Room',
      maxScore,
      maxPlayers,
      map: isMapKey(v.config.map) ? v.config.map : DEFAULT_MAP,
    },
    players,
    scores,
    phase,
  };
}

export function parseHostMsg(raw: unknown): HostMsg | null {
  if (!isRecord(raw)) return null;
  switch (raw.t) {
    case 'welcome': {
      const you = str(raw.you, 64);
      const lobby = parseLobby(raw.lobby);
      return you !== null && lobby ? { t: 'welcome', you, lobby } : null;
    }
    case 'lobby': {
      const lobby = parseLobby(raw.lobby);
      return lobby ? { t: 'lobby', lobby } : null;
    }
    case 'reject':
      return {
        t: 'reject',
        reason: typeof raw.reason === 'string' ? raw.reason.slice(0, 100) : 'Rejected',
      };
    case 'start':
      return { t: 'start' };
    case 'poses': {
      if (!isRecord(raw.poses)) return null;
      const poses: Record<string, PoseState> = {};
      for (const [id, p] of Object.entries(raw.poses)) {
        const pose = parsePose(p);
        if (pose && id.length <= 64) poses[id] = pose;
      }
      return { t: 'poses', poses };
    }
    case 'shot': {
      const id = str(raw.id, 64);
      const m = parseClientMsg({ ...raw, t: 'shot' });
      if (id === null || !m || m.t !== 'shot') return null;
      return {
        t: 'shot',
        id,
        weapon: m.weapon,
        ox: m.ox,
        oy: m.oy,
        oz: m.oz,
        dx: m.dx,
        dy: m.dy,
        dz: m.dz,
      };
    }
    case 'damage': {
      const target = str(raw.target, 64),
        attacker = str(raw.attacker, 64);
      const hp = num(raw.hp, 1e6);
      if (target === null || attacker === null || hp === null) return null;
      return { t: 'damage', target, attacker, hp, zoneKill: raw.zoneKill === true };
    }
    case 'kill': {
      const victim = str(raw.victim, 64),
        killer = str(raw.killer, 64);
      const scores = parseScores(raw.scores);
      return victim !== null && killer !== null && scores
        ? { t: 'kill', victim, killer, scores }
        : null;
    }
    case 'respawn': {
      const id = str(raw.id, 64);
      const x = num(raw.x),
        y = num(raw.y),
        z = num(raw.z),
        yaw = num(raw.yaw, 1e6);
      if (id === null || x === null || y === null || z === null || yaw === null) return null;
      return { t: 'respawn', id, x, y, z, yaw };
    }
    case 'end': {
      const winner = parseTeam(raw.winner);
      const scores = parseScores(raw.scores);
      return winner !== null && scores ? { t: 'end', winner, scores } : null;
    }
    default:
      return null;
  }
}
