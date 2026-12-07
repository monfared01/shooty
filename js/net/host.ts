// Authoritative room logic. Transport-agnostic: connections are injected via HostConn so the
// rules can be tested without WebRTC.
import { Emitter } from './emitter';
import { parseClientMsg, cleanName } from './validate';
import { DEFAULT_MAP, isMapKey } from '../maps/definitions';
import { MAX_PLAYERS, RESPAWN_SECONDS, STATE_HZ, TEAM_SPAWNS } from './protocol';
import type {
  ClientMsg,
  HostMsg,
  LobbyState,
  PlayerInfo,
  PoseState,
  RoomConfig,
  SessionEvents,
  TeamId,
} from './protocol';

export interface HostConn {
  readonly id: string; // remote peer id
  send(m: HostMsg): void;
  close(): void;
}

export interface HostOptions {
  random?: () => number;
  now?: () => number; // ms
  /** Disable the pose-relay interval (tests call flushPoses()). */
  manualPoseFlush?: boolean;
  /** Returns a random wall-free spawn, or null if none was found (falls back to TEAM_SPAWNS). */
  spawnFinder?: (rand: () => number) => { x: number; y: number; z: number; yaw: number } | null;
}

interface Player {
  info: PlayerInfo;
  hp: number;
  pose: PoseState | null;
  poseDirty: boolean;
  conn: HostConn | null; // null = host's own local player
  hitTimes: number[];
  respawnTimer: ReturnType<typeof setTimeout> | null;
}

const MAX_HP = 100;
const MAX_HITS_PER_SEC = 20;
const MAX_DAMAGE = 120;
const JOIN_TIMEOUT_MS = 10000;

export class Host {
  readonly events = new Emitter<SessionEvents>();
  private readonly players = new Map<string, Player>();
  private readonly pending = new Map<
    string,
    { conn: HostConn; timer: ReturnType<typeof setTimeout> }
  >();
  private readonly config: RoomConfig;
  private scores: [number, number] = [0, 0];
  private phase: LobbyState['phase'] = 'lobby';
  private poseTimer: ReturnType<typeof setInterval> | null = null;
  private stopped = false;
  private readonly rand: () => number;
  private readonly spawnFinder: HostOptions['spawnFinder'] | null;
  private readonly now: () => number;

  constructor(
    readonly selfId: string,
    selfName: string,
    config: RoomConfig,
    opts: HostOptions = {},
  ) {
    this.rand = opts.random ?? Math.random;
    this.spawnFinder = opts.spawnFinder ?? null;
    this.now = opts.now ?? Date.now;
    this.config = {
      name: String(config.name).slice(0, 32) || 'Room',
      maxScore: Math.max(1, Math.floor(config.maxScore) || 1),
      maxPlayers: Math.max(2, Math.min(MAX_PLAYERS, Math.floor(config.maxPlayers) || MAX_PLAYERS)),
      map: isMapKey(config.map) ? config.map : DEFAULT_MAP,
    };
    this.addPlayer(selfId, cleanName(selfName), 0, null);
    if (!opts.manualPoseFlush)
      this.poseTimer = setInterval(() => this.flushPoses(), 1000 / STATE_HZ);
  }

  // ---------------------------------------------------------------- state access
  get lobby(): LobbyState {
    return {
      config: { ...this.config },
      players: [...this.players.values()].map((p) => ({ ...p.info })),
      scores: [this.scores[0], this.scores[1]],
      phase: this.phase,
    };
  }

  hpOf(id: string): number | undefined {
    return this.players.get(id)?.hp;
  }

  // ---------------------------------------------------------------- connections
  addConn(conn: HostConn): void {
    if (this.stopped || this.pending.has(conn.id) || this.players.has(conn.id)) {
      conn.close();
      return;
    }
    const timer = setTimeout(() => {
      this.pending.delete(conn.id);
      conn.close();
    }, JOIN_TIMEOUT_MS);
    this.pending.set(conn.id, { conn, timer });
  }

  removeConn(id: string): void {
    const pend = this.pending.get(id);
    if (pend) {
      clearTimeout(pend.timer);
      this.pending.delete(id);
    }
    const p = this.players.get(id);
    if (p && p.conn) {
      this.dropPlayer(p);
      this.broadcastLobby();
    }
  }

  /** Entry point for raw network data from connection `connId`. */
  handleMessage(connId: string, raw: unknown): void {
    if (this.stopped) return;
    const msg = parseClientMsg(raw);
    if (!msg) return;
    const player = this.players.get(connId);
    if (player && player.conn) {
      this.handlePlayerMsg(player, msg);
      return;
    }
    const pend = this.pending.get(connId);
    if (pend && msg.t === 'join') this.handleJoin(pend.conn, msg);
    // anything else from unknown conns is ignored
  }

  private handleJoin(conn: HostConn, msg: Extract<ClientMsg, { t: 'join' }>): void {
    const pend = this.pending.get(conn.id);
    if (pend) clearTimeout(pend.timer);
    this.pending.delete(conn.id);
    if (this.phase !== 'lobby') {
      conn.send({ t: 'reject', reason: 'Match already in progress' });
      this.closeLater(conn);
      return;
    }
    if (this.players.size >= this.config.maxPlayers) {
      conn.send({ t: 'reject', reason: 'Room is full' });
      this.closeLater(conn);
      return;
    }
    const team = this.pickTeam(msg.team);
    this.addPlayer(conn.id, msg.name, team, conn);
    conn.send({ t: 'welcome', you: conn.id, lobby: this.lobby });
    this.broadcastLobby();
  }

  private closeLater(conn: HostConn): void {
    // give the reject message a moment to flush
    setTimeout(() => conn.close(), 200);
  }

  private handlePlayerMsg(p: Player, msg: ClientMsg): void {
    switch (msg.t) {
      case 'setTeam':
        this.setTeam(p.info.id, msg.team);
        break;
      case 'pose':
        this.pose(p.info.id, msg.s);
        break;
      case 'shot':
        this.shot(p.info.id, msg);
        break;
      case 'hit':
        this.hit(p.info.id, msg.target, msg.damage);
        break;
      default:
        break; // join (dup) / start (host only) ignored
    }
  }

  // ---------------------------------------------------------------- local (host player) API
  setTeam(id: string, team: TeamId): void {
    const p = this.players.get(id);
    if (!p || this.phase !== 'lobby' || p.info.team === team) return;
    const counts = this.teamCounts();
    counts[p.info.team]--;
    counts[team]++;
    if (Math.abs(counts[0] - counts[1]) > 1) return;
    p.info.team = team;
    this.broadcastLobby();
  }

  startMatch(): void {
    if (this.phase !== 'lobby') return;
    this.phase = 'playing';
    this.scores = [0, 0];
    for (const p of this.players.values()) {
      p.info.kills = 0;
      p.info.deaths = 0;
      p.info.alive = true;
      p.hp = MAX_HP;
      p.pose = null;
      p.poseDirty = false;
    }
    this.broadcast({ t: 'start' });
    this.broadcastLobby();
    // initial team spawn positions
    for (const p of this.players.values()) {
      const s = this.randomSpawn(p.info.team);
      this.broadcast({ t: 'respawn', id: p.info.id, ...s });
    }
  }

  pose(id: string, s: PoseState): void {
    const p = this.players.get(id);
    if (!p || this.phase !== 'playing' || !p.info.alive) return;
    p.pose = s;
    p.poseDirty = true;
  }

  shot(id: string, m: Omit<Extract<ClientMsg, { t: 'shot' }>, 't'>): void {
    const p = this.players.get(id);
    if (!p || this.phase !== 'playing' || !p.info.alive) return;
    const out: HostMsg = {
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
    for (const o of this.players.values()) if (o !== p) this.sendTo(o, out);
  }

  hit(shooterId: string, targetId: string, damage: number): void {
    if (this.phase !== 'playing') return;
    const shooter = this.players.get(shooterId);
    const target = this.players.get(targetId);
    if (!shooter || !target || !shooter.info.alive || !target.info.alive) return;
    if (shooter.info.team === target.info.team) return; // no friendly fire (incl. self)
    if (!Number.isFinite(damage) || damage < 1) return;
    const t = this.now();
    shooter.hitTimes = shooter.hitTimes.filter((x) => t - x < 1000);
    if (shooter.hitTimes.length >= MAX_HITS_PER_SEC) return;
    shooter.hitTimes.push(t);
    target.hp = Math.max(0, target.hp - Math.min(MAX_DAMAGE, damage));
    this.broadcast({
      t: 'damage',
      target: targetId,
      attacker: shooterId,
      hp: target.hp,
      zoneKill: false,
    });
    if (target.hp > 0) return;

    target.info.alive = false;
    target.pose = null;
    target.poseDirty = false;
    target.info.deaths++;
    shooter.info.kills++;
    this.scores[shooter.info.team]++;
    this.broadcast({
      t: 'kill',
      victim: targetId,
      killer: shooterId,
      scores: [this.scores[0], this.scores[1]],
    });
    if (this.scores[shooter.info.team] >= this.config.maxScore) {
      this.phase = 'ended';
      this.clearRespawns();
      this.broadcast({
        t: 'end',
        winner: shooter.info.team,
        scores: [this.scores[0], this.scores[1]],
      });
      this.broadcastLobby();
      return;
    }
    this.broadcastLobby();
    target.respawnTimer = setTimeout(() => this.respawn(target), RESPAWN_SECONDS * 1000);
  }

  private respawn(p: Player): void {
    p.respawnTimer = null;
    if (this.stopped || this.phase !== 'playing' || !this.players.has(p.info.id)) return;
    p.hp = MAX_HP;
    p.info.alive = true;
    this.broadcast({ t: 'respawn', id: p.info.id, ...this.randomSpawn(p.info.team) });
    this.broadcastLobby();
  }

  // ---------------------------------------------------------------- pose relay
  flushPoses(): void {
    if (this.phase !== 'playing') return;
    const dirty: [string, PoseState][] = [];
    for (const p of this.players.values()) {
      if (p.poseDirty && p.pose) dirty.push([p.info.id, p.pose]);
      p.poseDirty = false;
    }
    if (dirty.length === 0) return;
    for (const r of this.players.values()) {
      const poses: Record<string, PoseState> = {};
      let any = false;
      for (const [id, s] of dirty) {
        if (id === r.info.id) continue;
        poses[id] = s;
        any = true;
      }
      if (any) this.sendTo(r, { t: 'poses', poses });
    }
  }

  // ---------------------------------------------------------------- lifecycle
  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    if (this.poseTimer) clearInterval(this.poseTimer);
    this.clearRespawns();
    for (const { conn, timer } of this.pending.values()) {
      clearTimeout(timer);
      conn.close();
    }
    this.pending.clear();
    for (const p of this.players.values()) if (p.conn) p.conn.close();
    this.players.clear();
    this.events.clear();
  }

  // ---------------------------------------------------------------- helpers
  private addPlayer(id: string, name: string, team: TeamId, conn: HostConn | null): void {
    this.players.set(id, {
      info: { id, name, team, kills: 0, deaths: 0, alive: true },
      hp: MAX_HP,
      pose: null,
      poseDirty: false,
      conn,
      hitTimes: [],
      respawnTimer: null,
    });
  }

  private dropPlayer(p: Player): void {
    if (p.respawnTimer) clearTimeout(p.respawnTimer);
    this.players.delete(p.info.id);
  }

  private clearRespawns(): void {
    for (const p of this.players.values()) {
      if (p.respawnTimer) clearTimeout(p.respawnTimer);
      p.respawnTimer = null;
    }
  }

  private teamCounts(): [number, number] {
    const c: [number, number] = [0, 0];
    for (const p of this.players.values()) c[p.info.team]++;
    return c;
  }

  private pickTeam(requested: TeamId | undefined): TeamId {
    const c = this.teamCounts();
    if (requested !== undefined) {
      const after: [number, number] = [c[0], c[1]];
      after[requested]++;
      if (Math.abs(after[0] - after[1]) <= 1) return requested;
    }
    return c[1] < c[0] ? 1 : 0;
  }

  private randomSpawn(team: TeamId): { x: number; y: number; z: number; yaw: number } {
    const found = this.spawnFinder?.(this.rand);
    if (found) return found;
    const list = TEAM_SPAWNS[team];
    const s = list[Math.floor(this.rand() * list.length) % list.length] ?? {
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
    };
    return { x: s.x, y: s.y, z: s.z, yaw: s.yaw };
  }

  private broadcastLobby(): void {
    this.broadcast({ t: 'lobby', lobby: this.lobby });
  }

  private broadcast(m: HostMsg): void {
    for (const p of [...this.players.values()]) this.sendTo(p, m);
  }

  private sendTo(p: Player, m: HostMsg): void {
    if (p.conn) {
      try {
        p.conn.send(m);
      } catch (e) {
        console.error('[host] send failed', e);
      }
      return;
    }
    this.emitLocal(m);
  }

  private emitLocal(m: HostMsg): void {
    const e = this.events;
    switch (m.t) {
      case 'lobby':
        e.emit('lobby', m.lobby);
        break;
      case 'start':
        e.emit('start');
        break;
      case 'poses':
        e.emit('poses', m.poses);
        break;
      case 'shot':
        e.emit('shot', m);
        break;
      case 'damage':
        e.emit('damage', m);
        break;
      case 'kill':
        e.emit('kill', m);
        break;
      case 'respawn':
        e.emit('respawn', m);
        break;
      case 'end':
        e.emit('end', m);
        break;
      default:
        break; // welcome / reject are remote-only
    }
  }
}
