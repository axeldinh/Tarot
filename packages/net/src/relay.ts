import {
  HOST,
  type MessageHandler,
  type PeerHandler,
  type PeerId,
  type Transport,
  type TransportEvent,
  type Unsubscribe,
} from './transport.ts';

/**
 * A `Transport` over the WebSocket relay in `packages/relay`: a Cloudflare
 * Worker and Durable Object that does nothing but hand out peer ids and
 * forward JSON frames between the sockets in one table's room — the same job
 * `LocalNetwork` does in-process and `NearbyTransport` does over Bluetooth/Wi-Fi
 * Direct. See docs/adr-transport.md.
 *
 * This is how a browser plays with other browsers: Nearby needs a radio no
 * WebView has, so a page open on someone else's phone or laptop reaches the
 * table over the relay instead. Nothing above `Transport` can tell which one
 * it is talking through.
 *
 * The wire contract with the relay is deliberately small: connect to
 * `<url>/room/<code>?role=host|guest`, receive one `{t:'welcome',id}`, then any
 * number of `{t:'peer-joined'|'peer-left',id}` and `{t:'msg',from,body}`; send
 * `{t:'msg',to,body}`. The relay resolves the address `'host'` to whichever
 * connection currently holds that seat, so — unlike `NearbyTransport` — this
 * transport never has to track the host's identity itself.
 */

export interface RelaySocket {
  send(data: string): void;
  close(code?: number, reason?: string): void;
  readonly readyState: number;
  onopen: (() => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onclose: ((event?: { code?: number }) => void) | null;
  onerror: (() => void) | null;
}

export type RelaySocketFactory = (url: string) => RelaySocket;

/* c8 ignore next 2 -- exercised by a real browser, not the test suite */
const defaultFactory: RelaySocketFactory = (url) =>
  new WebSocket(url) as unknown as RelaySocket;

export interface RelayConnectOptions {
  /** The relay's base URL, e.g. `https://tarot-relay.example.workers.dev`. */
  url: string;
  /** The table code both sides agree on: chosen by the host, typed by a guest. */
  code: string;
  /** Injected in tests; defaults to the real `WebSocket`. */
  socketFactory?: RelaySocketFactory;
}

type ServerFrame =
  | { t: 'welcome'; id: PeerId }
  | { t: 'peer-joined'; id: PeerId }
  | { t: 'peer-left'; id: PeerId }
  | { t: 'msg'; from: PeerId; body: unknown };

type AnyHandler = MessageHandler | PeerHandler;

/** Table codes read out loud, so the alphabet drops the pairs people mix up. */
export const CODE_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
export const CODE_LENGTH = 6;

export function generateTableCode(): string {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return code;
}

/** Close codes the relay uses for its limits (packages/relay/src/room.ts). */
function closeReason(code: number | undefined): string {
  switch (code) {
    case 4001:
      return 'the table is full';
    case 4002:
      return 'the relay refused an oversize message';
    case 4003:
      return 'the relay is rate-limiting this connection';
    default:
      return 'the relay closed the connection';
  }
}

function socketUrl(options: RelayConnectOptions, role: 'host' | 'guest'): string {
  const base = options.url.replace(/\/$/, '').replace(/^http/, 'ws');
  return `${base}/room/${options.code}?role=${role}`;
}

/** Close codes after which dialling again could only do harm. */
const CLOSE_SUPERSEDED = 4000;
const CLOSE_FRAME_TOO_LARGE = 4002;

/** Waits between attempts to get a lost link back; the last one repeats. */
export const RETRY_DELAYS_MS = [250, 1_000, 2_000, 4_000, 8_000];
/** How long one attempt gets: a socket opened on a dying network can hang for a minute. */
export const DIAL_TIMEOUT_MS = 8_000;
/** How often a quiet link is checked, and how long the relay has to answer. */
export const HEARTBEAT_MS = 20_000;
export const PROBE_TIMEOUT_MS = 4_000;

type Timer = ReturnType<typeof setTimeout>;

/**
 * The link outlives any one socket. A phone kills a backgrounded page's
 * WebSocket within seconds of the player opening another app, so losing one is
 * ordinary: the transport dials again until it is closed on purpose.
 *
 * What the layers above see of that is only `peer-left` and `peer-joined`. A
 * guest's one peer is `HOST`, which leaves when either end of the link goes and
 * joins when both are back; that is `TableClient`'s cue to reclaim its seat. A
 * host that loses the relay has lost everyone, and says so. Messages sent
 * meanwhile are dropped, never queued: a card played against a stale table
 * must not land on a later one.
 */
export class RelayTransport implements Transport {
  readonly role: 'host' | 'client';
  private readonly options: RelayConnectOptions;
  private readonly handlers = new Map<TransportEvent, Set<AnyHandler>>();
  /** The socket in use; null while the link is down. */
  private socket: RelaySocket | null = null;
  /** What the relay calls this connection. A guest gets a new one each time. */
  private wireId: PeerId;
  /** Host side: who has been heard from on this socket. */
  private readonly peers = new Set<PeerId>();
  private open = true;
  private attempts = 0;
  private upSince = 0;
  private cancelDial: (() => void) | null = null;
  private retryTimer: Timer | null = null;
  private probeTimer: Timer | null = null;
  private readonly heartbeat: ReturnType<typeof setInterval>;

  private constructor(options: RelayConnectOptions, role: 'host' | 'client', socket: RelaySocket, id: PeerId) {
    this.options = options;
    this.role = role;
    this.wireId = id;
    this.adopt(socket, id);
    this.heartbeat = setInterval(() => this.probe(), HEARTBEAT_MS);
  }

  get id(): PeerId {
    return this.role === 'host' ? HOST : this.wireId;
  }

  /** The device running the table. */
  static host(options: RelayConnectOptions): Promise<RelayTransport> {
    return RelayTransport.connect(options, 'host');
  }

  /** A device joining a table it was given the code for. */
  static join(options: RelayConnectOptions): Promise<RelayTransport> {
    return RelayTransport.connect(options, 'client');
  }

  /**
   * The first connection is one attempt, never a retry: somebody is looking at
   * the join screen and gets the reason once. Only a link that has worked is
   * worth getting back unasked.
   */
  private static connect(options: RelayConnectOptions, role: 'host' | 'client'): Promise<RelayTransport> {
    return new Promise((resolve, reject) => {
      dial(options, role, (socket, id) => resolve(new RelayTransport(options, role, socket, id)), reject);
    });
  }

  private adopt(socket: RelaySocket, id: PeerId): void {
    this.socket = socket;
    this.wireId = id;
    this.upSince = Date.now();
    socket.onmessage = (event) => this.onFrame(event.data);
    socket.onclose = (event) => this.lost(event?.code);
    socket.onerror = () => this.lost();
  }

  private lost(code?: number): void {
    const socket = this.socket;
    if (!socket) return;
    this.socket = null;
    this.stopProbe();
    discard(socket);

    const gone = this.role === 'host' ? [...this.peers] : [HOST];
    this.peers.clear();
    for (const peer of gone) this.emitPeer('peer-left', peer);

    // Another tab took this seat over, or the relay will refuse the same frame
    // again: coming back would start a fight, not a game.
    if (code === CLOSE_SUPERSEDED || code === CLOSE_FRAME_TOO_LARGE) return;
    // A link that dies as soon as it is up has not earned a fresh start.
    if (Date.now() - this.upSince > HEARTBEAT_MS) this.attempts = 0;
    this.retryLater();
  }

  private retryLater(): void {
    if (!this.open) return;
    const delay = RETRY_DELAYS_MS[Math.min(this.attempts, RETRY_DELAYS_MS.length - 1)];
    this.attempts += 1;
    this.retryTimer = setTimeout(() => this.redial(), delay);
  }

  private redial(): void {
    if (this.retryTimer !== null) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.cancelDial = dial(
      this.options,
      this.role,
      (socket, id) => {
        this.cancelDial = null;
        this.adopt(socket, id);
        // The relay does not say whether the host is there. Assume so: a join
        // sent to an empty seat is lost, and the host's arrival is announced.
        if (this.role === 'client') this.emitPeer('peer-joined', HOST);
      },
      () => {
        this.cancelDial = null;
        this.retryLater();
      },
    );
  }

  /**
   * The device is awake again, or back on a network: do not sit out a backoff,
   * and do not trust a socket that may have died without saying so.
   */
  wake(): void {
    if (!this.open) return;
    if (this.socket) this.probe();
    else if (this.retryTimer !== null) this.redial();
  }

  /**
   * Ask the relay whether the link is alive, by sending this connection a
   * message addressed to itself. A socket whose network vanished still reads as
   * open, for minutes, so silence is the only evidence there is.
   */
  private probe(): void {
    if (!this.socket || this.probeTimer !== null) return;
    this.probeTimer = setTimeout(() => this.lost(), PROBE_TIMEOUT_MS);
    this.transmit(this.wireId, null);
  }

  private stopProbe(): void {
    if (this.probeTimer !== null) clearTimeout(this.probeTimer);
    this.probeTimer = null;
  }

  private onFrame(data: unknown): void {
    // Anything at all from the relay proves the link is alive.
    this.stopProbe();
    const frame = parse(data);
    if (!frame) return;
    switch (frame.t) {
      case 'msg': {
        // Our own probe, come back.
        if (frame.from === this.wireId) return;
        // A client only ever addresses the host, whichever connection
        // physically holds that seat right now; the host itself needs the
        // real sender so `TableServer` knows which seat spoke.
        if (this.role === 'host') this.peers.add(frame.from);
        this.emitMessage(this.role === 'client' ? HOST : frame.from, frame.body);
        return;
      }
      case 'peer-joined':
        if (this.role === 'host') this.peers.add(frame.id);
        this.emitPeer(frame.t, frame.id);
        return;
      case 'peer-left':
        this.peers.delete(frame.id);
        this.emitPeer(frame.t, frame.id);
        return;
      /* c8 ignore next 2 -- 'welcome' only ever arrives once, before this handler is wired up */
      default:
        return;
    }
  }

  send(to: PeerId | 'all', message: unknown): void {
    // The relay itself resolves the address 'host' to whichever socket holds
    // that seat, so nothing here needs to track it.
    this.transmit(to, message);
  }

  private transmit(to: PeerId | 'all', body: unknown): void {
    this.socket?.send(JSON.stringify({ t: 'msg', to, body }));
  }

  on(event: 'message', handler: MessageHandler): Unsubscribe;
  on(event: 'peer-joined' | 'peer-left', handler: PeerHandler): Unsubscribe;
  on(event: TransportEvent, handler: AnyHandler): Unsubscribe {
    const set = this.handlers.get(event) ?? new Set<AnyHandler>();
    set.add(handler);
    this.handlers.set(event, set);
    return () => set.delete(handler);
  }

  close(): void {
    if (!this.open) return;
    this.open = false;
    clearInterval(this.heartbeat);
    this.stopProbe();
    if (this.retryTimer !== null) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.cancelDial?.();
    this.cancelDial = null;
    if (this.socket) discard(this.socket);
    this.socket = null;
  }

  private emitMessage(from: PeerId, message: unknown): void {
    if (!this.open) return;
    for (const handler of this.handlers.get('message') ?? []) {
      (handler as MessageHandler)(from, message);
    }
  }

  private emitPeer(event: 'peer-joined' | 'peer-left', peer: PeerId): void {
    if (!this.open) return;
    for (const handler of this.handlers.get(event) ?? []) (handler as PeerHandler)(peer);
  }
}

/** Let go of a socket: nothing it does from here on is heard. */
function discard(socket: RelaySocket): void {
  socket.onopen = null;
  socket.onmessage = null;
  socket.onclose = null;
  socket.onerror = null;
  socket.close();
}

/**
 * One attempt at a connection, settled exactly once. `onWelcome` runs inside
 * the welcome frame's own event, so the caller is listening before the next
 * frame can arrive. Returns a way to abandon the attempt.
 */
function dial(
  options: RelayConnectOptions,
  role: 'host' | 'client',
  onWelcome: (socket: RelaySocket, id: PeerId) => void,
  onFail: (error: Error) => void,
): () => void {
  const factory = options.socketFactory ?? defaultFactory;
  const socket = factory(socketUrl(options, role === 'host' ? 'host' : 'guest'));
  const fail = (reason: string): void => {
    clearTimeout(timer);
    discard(socket);
    onFail(new Error(reason));
  };
  const timer = setTimeout(() => fail('could not reach the relay'), DIAL_TIMEOUT_MS);
  socket.onerror = () => fail('could not reach the relay');
  socket.onclose = (event) => fail(closeReason(event?.code));
  socket.onmessage = (event) => {
    const frame = parse(event.data);
    if (!frame || frame.t !== 'welcome') return;
    clearTimeout(timer);
    onWelcome(socket, frame.id);
  };
  return () => {
    clearTimeout(timer);
    discard(socket);
  };
}

function parse(data: unknown): ServerFrame | null {
  if (typeof data !== 'string') return null;
  try {
    return JSON.parse(data) as ServerFrame;
  } catch {
    return null;
  }
}
