export type PeerId = string;

/** The one seat every table has, whichever socket is currently sitting in it. */
export const HOST_ID: PeerId = 'host';

/**
 * Table codes are short and typed by hand, so the alphabet stays unambiguous
 * (lower-case only — nobody should have to care which case they used) and the
 * length stays pronounceable. Shared between the Worker's routing and
 * whatever generates a code for the host to read out.
 */
export const ROOM_CODE_PATTERN = /^[a-z0-9]{4,12}$/;

/**
 * Limits. Chosen against what a real table produces, not against what the
 * relay could bear (see README "Limits"):
 *
 * - `MAX_PEERS`: a table is at most 5 players, one of them the host. 8 leaves
 *   three spare slots for a guest whose old socket has not been noticed as dead
 *   yet when they reconnect (they get a fresh guest id, so briefly count twice).
 * - `MAX_FRAME_BYTES`: the largest legitimate frame is a full-table
 *   `PlayerView` (a few KB at 5 players); 64 KB is more than an order of
 *   magnitude of headroom and far below the platform's own 1 MiB cap.
 * - Rate: a token bucket of `RATE_BURST` frames refilling at `RATE_PER_SECOND`.
 *   The host sends one frame per seat per state change, so a whole table's
 *   fan-out for one deal or one trick is under 10 frames, and bots playing at
 *   natural speed produce a few state changes a second at most. 100 burst /
 *   50 per second is several times that and still stops a flood within 2 s.
 */
export const MAX_PEERS = 8;
export const MAX_FRAME_BYTES = 64 * 1024;
export const RATE_BURST = 100;
export const RATE_PER_SECOND = 50;

/** WebSocket close codes (4000-4999 are application-defined). */
export const CLOSE_SUPERSEDED = 4000;
export const CLOSE_ROOM_FULL = 4001;
export const CLOSE_FRAME_TOO_LARGE = 4002;
export const CLOSE_RATE_LIMITED = 4003;

export interface RoomOptions {
  maxPeers?: number;
  maxFrameBytes?: number;
  rateBurst?: number;
  ratePerSecond?: number;
  /** Milliseconds; injected in tests. */
  now?: () => number;
}

export function roomPath(code: string): string {
  return `/room/${code}`;
}

/** What the relay hands a connecting socket back, and what it forwards on. */
export interface RoomSocket {
  send(data: string): void;
  close(code?: number, reason?: string): void;
}

export type ClientFrame = { t: 'msg'; to: PeerId | 'all'; body: unknown };

export type ServerFrame =
  | { t: 'welcome'; id: PeerId }
  | { t: 'peer-joined'; id: PeerId }
  | { t: 'peer-left'; id: PeerId }
  | { t: 'msg'; from: PeerId; body: unknown };

interface Peer {
  id: PeerId;
  socket: RoomSocket;
  tokens: number;
  refilledAt: number;
}

/**
 * One table's worth of routing state, over a WebSocket instead of Nearby or an
 * in-process loopback: who is in the room, which of them holds the host seat,
 * and where a message addressed to a peer id (or `'all'`) goes.
 *
 * Deliberately dumb, the same way `LocalNetwork` and `NearbyTransport` are: it
 * carries bytes between a `TableServer` and each `TableClient` without knowing
 * a seat, a card, or a turn exist, so a bug here cannot leak a hand.
 */
export class TableRoom {
  private readonly peers = new Map<PeerId, Peer>();
  private hostId: PeerId | null = null;
  private guestCounter = 0;
  private readonly maxPeers: number;
  private readonly maxFrameBytes: number;
  private readonly rateBurst: number;
  private readonly ratePerSecond: number;
  private readonly now: () => number;

  constructor(options: RoomOptions = {}) {
    this.maxPeers = options.maxPeers ?? MAX_PEERS;
    this.maxFrameBytes = options.maxFrameBytes ?? MAX_FRAME_BYTES;
    this.rateBurst = options.rateBurst ?? RATE_BURST;
    this.ratePerSecond = options.ratePerSecond ?? RATE_PER_SECOND;
    this.now = options.now ?? Date.now;
  }

  /**
   * A socket asking to join, as host or guest. Returns the id it was given, or
   * `null` if the room is full — in which case the socket has been closed and
   * nobody else in the room has been told anything.
   */
  join(socket: RoomSocket, role: 'host' | 'guest'): PeerId | null {
    // A host replaces the previous host, so only a guest (or a host with no one
    // to replace) can push the room over its limit.
    const replacesHost = role === 'host' && this.hostId !== null;
    if (!replacesHost && this.peers.size >= this.maxPeers) {
      socket.close(CLOSE_ROOM_FULL, 'room full');
      return null;
    }
    const id = this.assignId(role);
    this.peers.set(id, { id, socket, tokens: this.rateBurst, refilledAt: this.now() });
    socket.send(encode({ t: 'welcome', id }));
    this.broadcast({ t: 'peer-joined', id }, id);
    return id;
  }

  private assignId(role: 'host' | 'guest'): PeerId {
    if (role !== 'host') {
      this.guestCounter += 1;
      return `g${this.guestCounter}`;
    }
    // A reload or a second tab replaces the previous host connection rather
    // than fighting over the seat: whichever one just spoke is the one
    // actually at the keyboard.
    if (this.hostId !== null) this.drop(this.hostId, CLOSE_SUPERSEDED, 'superseded');
    this.hostId = HOST_ID;
    return HOST_ID;
  }

  /** A frame that arrived on `fromId`'s socket. */
  receive(fromId: PeerId, raw: string): void {
    const peer = this.peers.get(fromId);
    if (!peer) return;
    if (this.tooLarge(raw)) {
      this.drop(fromId, CLOSE_FRAME_TOO_LARGE, 'frame too large');
      return;
    }
    if (!this.takeToken(peer)) {
      this.drop(fromId, CLOSE_RATE_LIMITED, 'rate limited');
      return;
    }
    let frame: ClientFrame;
    try {
      frame = JSON.parse(raw) as ClientFrame;
    } catch {
      // A garbled frame is dropped, not trusted, and must not take the room
      // down for everyone else in it.
      return;
    }
    if (!frame || frame.t !== 'msg') return;
    const out: ServerFrame = { t: 'msg', from: fromId, body: frame.body };
    if (frame.to === 'all') {
      this.broadcast(out, fromId);
      return;
    }
    const target = frame.to === HOST_ID ? this.hostId : frame.to;
    if (target === null) return;
    this.peers.get(target)?.socket.send(encode(out));
  }

  private tooLarge(raw: string): boolean {
    // UTF-8 is at most 3 bytes per UTF-16 unit, so only measure when it matters.
    if (raw.length > this.maxFrameBytes) return true;
    if (raw.length * 3 <= this.maxFrameBytes) return false;
    return new TextEncoder().encode(raw).length > this.maxFrameBytes;
  }

  private takeToken(peer: Peer): boolean {
    const now = this.now();
    const elapsed = Math.max(0, now - peer.refilledAt);
    peer.tokens = Math.min(this.rateBurst, peer.tokens + (elapsed * this.ratePerSecond) / 1000);
    peer.refilledAt = now;
    if (peer.tokens < 1) return false;
    peer.tokens -= 1;
    return true;
  }

  /**
   * A socket has gone, however it went. Pass the socket so that a late 'close'
   * event from a connection that was already replaced (a superseded host
   * keeps the id 'host') cannot evict whoever holds the seat now.
   */
  leave(id: PeerId, socket?: RoomSocket): void {
    const peer = this.peers.get(id);
    if (!peer || (socket !== undefined && peer.socket !== socket)) return;
    this.peers.delete(id);
    if (this.hostId === id) this.hostId = null;
    this.broadcast({ t: 'peer-left', id }, id);
  }

  /** Nobody left holding the line: the Durable Object can let this room go. */
  get empty(): boolean {
    return this.peers.size === 0;
  }

  private drop(id: PeerId, code: number, reason: string): void {
    const peer = this.peers.get(id);
    if (!peer) return;
    peer.socket.close(code, reason);
    this.leave(id);
  }

  private broadcast(frame: ServerFrame, exclude: PeerId): void {
    const encoded = encode(frame);
    for (const [id, peer] of this.peers) {
      if (id !== exclude) peer.socket.send(encoded);
    }
  }
}

function encode(frame: ServerFrame): string {
  return JSON.stringify(frame);
}
