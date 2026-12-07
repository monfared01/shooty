// Run: bun js/net/host.test.ts
import { Host } from './host';
import type { HostConn } from './host';
import type { HostMsg } from './protocol';

function conn(id: string): HostConn & { log: HostMsg[] } {
  const log: HostMsg[] = [];
  return {
    id,
    log,
    send: (m) => {
      log.push(m);
    },
    close: () => undefined,
  };
}
function ok(c: boolean, m: string): void {
  if (!c) {
    console.error('FAIL', m);
    process.exitCode = 1;
  } else console.log('ok', m);
}

const h = new Host(
  'tfps-AAAA',
  'host',
  { name: 'r', maxScore: 2, maxPlayers: 3, map: 'foundry' },
  { manualPoseFlush: true },
);
const a = conn('a'),
  b = conn('b'),
  c = conn('c');
for (const x of [a, b, c]) {
  h.addConn(x);
  h.handleMessage(x.id, { t: 'join', name: x.id, team: 0 });
}
const l = h.lobby;
ok(l.players.length === 3, 'full at 3');
ok(c.log[0]?.t === 'reject', 'third rejected');
ok(
  Math.abs(
    l.players.filter((p) => p.team === 0).length - l.players.filter((p) => p.team === 1).length,
  ) <= 1,
  'balanced',
);
h.handleMessage('zzz', { t: 'hit', target: 'a', damage: 5 });
h.startMatch();
const team = (id: string) => h.lobby.players.find((p) => p.id === id)!.team;
const host = 'tfps-AAAA';
const enemy = team('a') !== team(host) ? 'a' : null;
ok(enemy !== null, 'a is enemy of host');
h.hit(host, 'a', 50);
ok(h.hpOf('a') === 50, 'damage applied');
h.hit(host, host, 50);
ok(h.hpOf(host) === 100, 'no self damage');
h.handleMessage('a', { t: 'hit', target: host, damage: 500 });
ok(h.hpOf(host) === 0 || h.hpOf(host) === 0, 'clamped to 120 kills');
h.hit(host, 'a', 50);
ok(h.lobby.scores[team(host)] === 0, 'dead shooter cannot score');
h.stop();
