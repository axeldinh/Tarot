import type { Action, PlayerView } from '@tarot/engine';
import type {
  ClientMessage,
  JoinRequest,
  ReactionId,
  SeatKind,
  ServerMessage,
  SessionSnapshot,
} from './protocol.ts';
import { HOST, type Transport } from './transport.ts';

export interface ClientState {
  /** Null until the host has seated us. */
  seat: number | null;
  /** How this seat is reclaimed if the link drops. Worth keeping on disk. */
  token: string | null;
  view: PlayerView | null;
  session: SessionSnapshot | null;
  /** The last thing the host refused, for the one-line reason in the UI. */
  rejection: { code: string; message: string } | null;
  /** The table is out of reach for now, and the link is being re-established. */
  reconnecting?: boolean;
}

const EMPTY: ClientState = {
  seat: null,
  token: null,
  view: null,
  session: null,
  rejection: null,
};

/**
 * A seat's whole window onto the game. It holds a `PlayerView` and a scoreboard
 * and nothing else, so no screen can render a card it is not entitled to see.
 */
export class TableClient {
  private readonly transport: Transport;
  private state: ClientState = EMPTY;
  private readonly listeners = new Set<() => void>();
  private readonly join: JoinRequest;
  private readonly unsubscribe: (() => void)[];
  private readonly reactionListeners = new Set<(seat: number, id: ReactionId) => void>();

  constructor(transport: Transport, join: JoinRequest) {
    this.transport = transport;
    this.join = join;
    this.unsubscribe = [
      this.transport.on('message', (_from, message) => this.receive(message as ServerMessage)),
      // The host went out of reach and is back: either of us may have been the
      // one that dropped, and the host may even be a freshly reloaded page, so
      // sit down again rather than assume it still knows this connection.
      this.transport.on('peer-joined', (peer) => {
        if (peer === HOST) this.rejoin();
      }),
      this.transport.on('peer-left', (peer) => {
        if (peer !== HOST) return;
        this.state = { ...this.state, reconnecting: true };
        this.emit();
      }),
    ];
    this.send({ type: 'join', join });
  }

  private rejoin(): void {
    const { seat, token } = this.state;
    this.send({
      type: 'join',
      join: token === null || seat === null ? this.join : { name: this.join.name, token, seat },
    });
  }

  /** The seat this client holds. Null until the host has answered. */
  get seat(): number | null {
    return this.state.seat;
  }

  private receive(message: ServerMessage): void {
    switch (message.type) {
      case 'seated':
        this.state = {
          ...this.state,
          seat: message.seat,
          token: message.token,
          rejection: null,
          reconnecting: false,
        };
        break;
      case 'view':
        if (message.seat !== this.state.seat) return;
        this.state = { ...this.state, view: message.view, rejection: null };
        break;
      case 'session':
        this.state = { ...this.state, session: message.session };
        break;
      case 'reaction':
        // An event, not state: it is heard once and forgotten.
        for (const listener of this.reactionListeners) listener(message.seat, message.id);
        return;
      case 'rejected':
        this.state = {
          ...this.state,
          rejection: { code: message.code, message: message.message },
        };
        break;
      /* c8 ignore next 2 */
      default:
        return;
    }
    this.emit();
  }

  private send(message: ClientMessage): void {
    this.transport.send(HOST, message);
  }

  getState(): ClientState {
    return this.state;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    for (const listener of this.listeners) listener();
  }

  play(action: Action): void {
    this.send({ type: 'intent', action });
  }

  undo(): void {
    this.send({ type: 'undo' });
  }

  nextHand(): void {
    this.send({ type: 'next-hand' });
  }

  /** Host device only: fill a seat with a bot, or open it up again. */
  setSeat(seat: number, kind: SeatKind, level?: string): void {
    this.send({ type: 'set-seat', seat, kind, ...(level ? { level } : {}) });
  }

  /** Host device only: deal the first hand. */
  start(): void {
    this.send({ type: 'start' });
  }

  /** Say one of the preset things to the table. */
  react(id: ReactionId): void {
    this.send({ type: 'react', id });
  }

  /** Hear what others (and this seat) say. Returns an unsubscribe. */
  onReaction(listener: (seat: number, id: ReactionId) => void): () => void {
    this.reactionListeners.add(listener);
    return () => this.reactionListeners.delete(listener);
  }

  /** Give up the seat deliberately. */
  leave(): void {
    this.send({ type: 'leave' });
  }

  /** Clear a refusal once the player has read it. */
  dismissRejection(): void {
    if (!this.state.rejection) return;
    this.state = { ...this.state, rejection: null };
    this.emit();
  }

  close(): void {
    for (const off of this.unsubscribe) off();
    this.transport.close();
  }
}
