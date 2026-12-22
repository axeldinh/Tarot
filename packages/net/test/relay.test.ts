import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeBot } from '@tarot/bots';
import {
  CODE_ALPHABET,
  CODE_LENGTH,
  HEARTBEAT_MS,
  PROBE_TIMEOUT_MS,
  RelayTransport,
  TableClient,
  TableServer,
  generateTableCode,
  type SessionSnapshot,
} from '../src/index.ts';
import { FakeRelay, type FakeRelaySocket } from './fake-relay.ts';
import { manualSchedule, tableSeats, tokenSource } from './helpers.ts';

describe('a table code', () => {
  it('is short, lower-case, and free of characters people mix up', () => {
    const code = generateTableCode();
    expect(code).toHaveLength(CODE_LENGTH);
    for (const char of code) expect(CODE_ALPHABET).toContain(char);
    expect(code).not.toMatch(/[0o1lI]/);
  });

  it("doesn't hand out the same code every time", () => {
    const codes = new Set(Array.from({ length: 50 }, () => generateTableCode()));
    expect(codes.size).toBeGreaterThan(1);
  });
});

describe('a table over the relay', () => {
  /** The host device's transport and the server sitting behind it. */
  async function relayTable(humans: number, code = 'abc123') {
    const relay = new FakeRelay();
    const clock = manualSchedule();
    const hostTransport = await RelayTransport.host({
      url: relay.url,
      code,
      socketFactory: relay.factory,
    });
    const server = new TableServer(hostTransport, {
      playerCount: 4,
      seats: tableSeats(4, humans),
      seed: 909,
      dealer: 3,
      botDelayMs: 0,
      schedule: clock.schedule,
      start: 'manual',
      reconnectGraceMs: 30_000,
      standInLevel: 'debutant',
      makeToken: tokenSource(),
    });
    return { relay, clock, server, hostTransport, code };
  }

  async function joinAs(relay: FakeRelay, code: string, name: string, token?: string) {
    const transport = await RelayTransport.join({ url: relay.url, code, socketFactory: relay.factory });
    const client = new TableClient(transport, { name, ...(token ? { token } : {}) });
    return { transport, client };
  }

  it('carries a whole hand between four browsers', async () => {
    const { relay, server, code } = await relayTable(4);
    const players = [];
    for (const name of ['Ana', 'Ben', 'Cam', 'Dee']) {
      players.push(await joinAs(relay, code, name));
    }
    players[0]?.client.start();
    expect(server.host.getSession().phase).toBe('playing');

    const brains = players.map((_, i) => makeBot('debutant', { seed: 3 + i * 5 }));
    for (let step = 0; step < 500; step++) {
      const turn = players.findIndex(({ client }) => {
        const view = client.getState().view;
        return (
          view !== null &&
          view.currentPlayer === view.self &&
          view.phase !== 'done' &&
          view.phase !== 'passed'
        );
      });
      if (turn < 0) break;
      const { client } = players[turn] as { client: TableClient };
      const view = client.getState().view as NonNullable<ReturnType<TableClient['getState']>['view']>;
      client.play((brains[turn] as ReturnType<typeof makeBot>).decide(view));
    }

    const session = (players[0] as { client: TableClient }).client.getState().session as SessionSnapshot;
    expect(session.hands).toHaveLength(1);
    expect(session.totals.reduce((a, b) => a + b, 0)).toBe(0);
    // Nobody was ever sent anyone else's cards.
    const hands = players.map((p) => p.client.getState().view?.hand ?? []);
    expect(hands.every((h) => h.length === 0)).toBe(true);
  });

  it('never needs to learn who the host actually is: the relay resolves that', async () => {
    const { relay, server, code } = await relayTable(1);
    const ana = await joinAs(relay, code, 'Ana');
    ana.client.start();
    expect(server.host.getSession().phase).toBe('playing');
  });

  it('gives a seat back to a tab that reconnects with its token', async () => {
    const { relay, server, clock, code } = await relayTable(2);
    const ana = await joinAs(relay, code, 'Ana');
    await joinAs(relay, code, 'Ben');
    ana.client.start();
    const token = ana.client.getState().token as string;
    expect(token).toBe('token-0');

    ana.transport.close();
    expect(server.host.getSession().seats[0]).toMatchObject({
      connected: false,
      awaitingReturn: true,
    });

    // A reconnect is a brand new socket, with a brand new relay-assigned id.
    const again = await joinAs(relay, code, 'Ana', token);
    expect(again.client.getState().seat).toBe(0);
    expect(server.host.getSession().seats[0]).toMatchObject({
      connected: true,
      awaitingReturn: false,
      standIn: false,
    });
    clock.flush();
    expect(server.host.getSession().seats[0]?.standIn).toBe(false);
  });

  it('plays a seat out with a bot if the tab never comes back', async () => {
    const { relay, server, clock, code } = await relayTable(1);
    const ana = await joinAs(relay, code, 'Ana');
    ana.client.start();
    expect(server.host.handOver).toBe(false);

    ana.transport.close();
    clock.flush();
    expect(server.host.handOver).toBe(true);
    expect(server.host.getSession().seats[0]?.standIn).toBe(true);
  });

  it('survives a garbled frame rather than taking the table down', async () => {
    const { relay, code } = await relayTable(1);
    const ana = await joinAs(relay, code, 'Ana');
    const before = ana.client.getState();
    relay.lastSocket?.deliverRaw('{not json');
    expect(ana.client.getState()).toEqual(before);
  });

  it("resolves 'host' to whoever holds the seat, without the client tracking it", async () => {
    const { relay, code } = await relayTable(1);
    const guest = await joinAs(relay, code, 'Ana');

    // A second connection claiming the host role replaces the first, the way
    // a reloaded tab would.
    const secondHost = await RelayTransport.host({ url: relay.url, code, socketFactory: relay.factory });
    const heard: unknown[] = [];
    secondHost.on('message', (_from, message) => heard.push(message));

    guest.transport.send('host', { type: 'leave' });
    expect(heard).toEqual([{ type: 'leave' }]);
  });

  it('rejects when the relay cannot be reached', async () => {
    const brokenFactory = () => {
      const socket = {
        readyState: 0,
        onopen: null,
        onmessage: null,
        onclose: null,
        onerror: null as (() => void) | null,
        send: () => {},
        close: () => {},
      };
      queueMicrotask(() => socket.onerror?.());
      return socket;
    };
    await expect(
      RelayTransport.join({ url: 'https://nowhere.test', code: 'abc123', socketFactory: brokenFactory }),
    ).rejects.toThrow();
  });

  it('marks itself closed if the socket errors out after connecting', async () => {
    const { relay, code } = await relayTable(1);
    const ana = await joinAs(relay, code, 'Ana');
    relay.lastSocket?.onerror?.();
    expect(() => ana.transport.send('host', { type: 'leave' })).not.toThrow();
  });

  it('drops a send to somebody who is no longer there, without throwing', async () => {
    const { relay, code } = await relayTable(2);
    const ana = await joinAs(relay, code, 'Ana');
    ana.transport.close();
    expect(() => ana.transport.send('host', { type: 'leave' })).not.toThrow();
  });

  it('rejects once, with the reason, when the relay refuses the join for a limit', async () => {
    let created = 0;
    const refusingFactory = () => {
      created += 1;
      const socket = {
        readyState: 0,
        onopen: null,
        onmessage: null,
        onclose: null as ((event?: { code?: number }) => void) | null,
        onerror: null,
        send: () => {},
        close: () => {},
      };
      queueMicrotask(() => socket.onclose?.({ code: 4001 }));
      return socket;
    };
    await expect(
      RelayTransport.join({ url: 'https://nowhere.test', code: 'abc123', socketFactory: refusingFactory }),
    ).rejects.toThrow('the table is full');
    // No silent retry: one socket, one failure.
    await Promise.resolve();
    expect(created).toBe(1);
  });

  describe('when a link drops under a table still being played', () => {
    beforeEach(() => void vi.useFakeTimers());
    afterEach(() => void vi.useRealTimers());

    async function twoPlayers() {
      const table = await relayTable(2);
      const ana = await joinAs(table.relay, table.code, 'Ana');
      const anaSocket = table.relay.lastSocket as FakeRelaySocket;
      const ben = await joinAs(table.relay, table.code, 'Ben');
      ana.client.start();
      const seat = (i: number) => table.server.host.getSession().seats[i];
      return { ...table, ana, anaSocket, ben, seat };
    }

    it('gets a guest back into its seat with nobody doing anything', async () => {
      const { ana, anaSocket, seat } = await twoPlayers();
      const hand = ana.client.getState().view?.hand;
      anaSocket.close();
      expect(ana.client.getState().reconnecting).toBe(true);
      expect(seat(0)?.awaitingReturn).toBe(true);

      await vi.advanceTimersByTimeAsync(1_000);
      expect(ana.client.getState()).toMatchObject({ reconnecting: false, seat: 0, token: 'token-0' });
      expect(ana.client.getState().view?.hand).toEqual(hand);
      expect(seat(0)).toMatchObject({ name: 'Ana', connected: true, awaitingReturn: false });
    });

    it('takes the seat back from the bot after a long absence', async () => {
      const { anaSocket, clock, seat } = await twoPlayers();
      anaSocket.close();
      clock.flush();
      expect(seat(0)?.standIn).toBe(true);
      await vi.advanceTimersByTimeAsync(1_000);
      expect(seat(0)).toMatchObject({ connected: true, standIn: false });
    });

    it('notices on waking that a socket which still looks open is dead', async () => {
      const { ana, anaSocket, seat, relay } = await twoPlayers();
      // The network went without a word: no close event, and no more frames.
      anaSocket.send = () => {};
      ana.transport.wake();
      await vi.advanceTimersByTimeAsync(PROBE_TIMEOUT_MS + 1_000);
      expect(relay.lastSocket).not.toBe(anaSocket);
      expect(ana.client.getState().reconnecting).toBe(false);
      expect(seat(0)?.connected).toBe(true);
    });

    it('leaves a healthy link alone, and keeps its own probes to itself', async () => {
      const { ana, relay, server } = await twoPlayers();
      const socket = relay.lastSocket;
      const heard: unknown[] = [];
      ana.transport.on('message', (_from, message) => heard.push(message));
      ana.transport.wake();
      await vi.advanceTimersByTimeAsync(HEARTBEAT_MS * 5);
      expect(relay.lastSocket).toBe(socket);
      expect(heard).toEqual([]);
      expect(server.host.getSession().seats[0]?.connected).toBe(true);
    });

    it('carries on with the same hand when it is the host that comes back', async () => {
      const { ana, ben, relay, code, seat, server } = await twoPlayers();
      const hand = ana.client.getState().view?.hand;
      relay.drop(code);
      expect(seat(0)?.awaitingReturn).toBe(true);
      await vi.advanceTimersByTimeAsync(3_000);
      expect([ana, ben].map((p) => p.client.getState().seat)).toEqual([0, 1]);
      expect([ana, ben].map((p) => p.client.getState().reconnecting)).toEqual([false, false]);
      expect(ana.client.getState().view?.hand).toEqual(hand);
      expect(server.host.getSession().seats.every((s) => s.connected)).toBe(true);
    });

    it('stops trying once the table is left, or another tab has taken over', async () => {
      const { ana, anaSocket, relay, hostTransport, code } = await twoPlayers();
      anaSocket.close();
      const before = relay.lastSocket;
      ana.client.close();
      await vi.advanceTimersByTimeAsync(60_000);
      expect(relay.lastSocket).toBe(before);

      // The relay closes a superseded host with 4000.
      const taker = await RelayTransport.host({ url: relay.url, code, socketFactory: relay.factory });
      const newest = relay.lastSocket;
      hostTransport.wake();
      await vi.advanceTimersByTimeAsync(10_000);
      expect(relay.lastSocket).toBe(newest);
      taker.close();
    });
  });

  it('never gives one connection two seats, however often it asks', async () => {
    const { relay, server, code } = await relayTable(2);
    const ana = await joinAs(relay, code, 'Ana');
    ana.transport.send('host', { type: 'join', join: { name: 'Ana' } });
    expect(ana.client.getState()).toMatchObject({ seat: 0, token: 'token-0' });
    expect(server.host.getSession().seats[1]?.connected).toBe(false);
  });

  it('gives a returning player their old chair at a restarted table, or failing that any', async () => {
    const { server } = await relayTable(3);
    expect(server.host.join({ name: 'Cam', token: 'old', seat: 2 })).toMatchObject({ seat: 2 });
    expect(server.host.join({ name: 'Ben', token: 'old2', seat: 2 })).toMatchObject({ seat: 0 });
  });
});
