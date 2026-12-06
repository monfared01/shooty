// Thin wrapper over PeerJS with promise helpers and readable errors.
import Peer from 'peerjs';
import type { DataConnection, PeerOptions } from 'peerjs';
import type { NetMode } from './protocol';

export const NET_TIMEOUT_MS = 10000;

export function peerOptions(mode: NetMode): PeerOptions {
  if (mode === 'internet') return {};
  const port = Number(location.port) || (location.protocol === 'https:' ? 443 : 80);
  return {
    host: location.hostname,
    port,
    path: '/lan',
    secure: location.protocol === 'https:',
    config: { iceServers: [] },
  };
}

export function createPeer(mode: NetMode, id?: string): Peer {
  const opts = peerOptions(mode);
  return id ? new Peer(id, opts) : new Peer(opts);
}

export class NetError extends Error {
  readonly kind: string;
  constructor(message: string, kind: string) {
    super(message);
    this.name = 'NetError';
    this.kind = kind;
  }
}

function errKind(e: unknown): string {
  if (typeof e === 'object' && e !== null && 'type' in e) {
    const t = (e as { type: unknown }).type;
    if (typeof t === 'string') return t;
  }
  return 'unknown';
}

export function describePeerError(e: unknown): NetError {
  const kind = errKind(e);
  switch (kind) {
    case 'peer-unavailable':
      return new NetError('Room not found', kind);
    case 'unavailable-id':
      return new NetError('Room code already in use', kind);
    case 'network':
    case 'server-error':
    case 'socket-error':
    case 'socket-closed':
      return new NetError('Cannot reach the signalling server', kind);
    case 'browser-incompatible':
      return new NetError('Browser does not support WebRTC', kind);
    default:
      return new NetError(e instanceof Error ? e.message : 'Connection error', kind);
  }
}

/** Resolves with the assigned id once the peer is registered with the signalling server. */
export function waitPeerOpen(peer: Peer, timeoutMs = NET_TIMEOUT_MS): Promise<string> {
  return new Promise((resolve, reject) => {
    if (peer.open) {
      resolve(peer.id);
      return;
    }
    const timer = setTimeout(
      () => done(new NetError('Timed out contacting the signalling server', 'timeout')),
      timeoutMs,
    );
    const onOpen = (id: string): void => done(null, id);
    const onErr = (e: unknown): void => done(describePeerError(e));
    function done(err: NetError | null, id?: string): void {
      clearTimeout(timer);
      peer.off('open', onOpen);
      peer.off('error', onErr);
      if (err) reject(err);
      else resolve(id ?? peer.id);
    }
    peer.on('open', onOpen);
    peer.on('error', onErr);
  });
}

/** Resolves when the data connection is open. Peer errors (e.g. peer-unavailable) reject. */
export function waitConnOpen(
  peer: Peer,
  conn: DataConnection,
  timeoutMs = NET_TIMEOUT_MS,
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (conn.open) {
      resolve();
      return;
    }
    const timer = setTimeout(() => done(new NetError('Room not found', 'timeout')), timeoutMs);
    const onOpen = (): void => done(null);
    const onErr = (e: unknown): void => done(describePeerError(e));
    const onClose = (): void => done(new NetError('Connection closed', 'closed'));
    function done(err: NetError | null): void {
      clearTimeout(timer);
      conn.off('open', onOpen);
      conn.off('close', onClose);
      conn.off('error', onErr);
      peer.off('error', onErr);
      if (err) reject(err);
      else resolve();
    }
    conn.on('open', onOpen);
    conn.on('close', onClose);
    conn.on('error', onErr);
    peer.on('error', onErr);
  });
}
