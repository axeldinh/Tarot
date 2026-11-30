import { describe, expect, it } from 'vitest';
import {
  NearbyTransport,
  REACTIONS,
  REACTION_GAP_MS,
  RelayTransport,
  TableClient,
  TableServer,
  type ReactionId,
  type ServerMessage,
} from '../src/index.ts';
import { FakeRadio } from './fake-nearby.ts';
import { FakeRelay } from './fake-relay.ts';
import { manualSchedule, tableSeats, tokenSource } from './helpers.ts';

const ADVERT = { id: 't', name: 'T', playerCount: 4 as const, freeSeats: 3, phase: 'lobby' as const };

type Rig = { server: TableServer; clients: TableClient[]; tick(ms: number): void };

async function over(kind: 'nearby' | 'relay'): Promise<Rig> {
  const clock = manualSchedule();
  let at = 10_000;
  const options = {
    playerCount: 4 as const,
    seats: tableSeats(4, 3),
    seed: 1,
    botDelayMs: 0 as const,
    schedule: clock.schedule,
    start: 'manual' as const,
    makeToken: tokenSource(),
    now: () => at,
  };
  const clients: TableClient[] = [];
  let server: TableServer;
  if (kind === 'nearby') {
    const radio = new FakeRadio();
    server = new TableServer(await NearbyTransport.host(radio.device('table'), ADVERT), options);
    for (const name of ['Ana', 'Ben', 'Cam']) {
      const transport = await NearbyTransport.join(
        radio.device(name),
        { ...ADVERT, endpoint: 'table' },
        name,
      );
      clients.push(new TableClient(transport, { name }));
    }
  } else {
    const relay = new FakeRelay();
    server = new TableServer(
      await RelayTransport.host({ url: relay.url, code: 'abc123', socketFactory: relay.factory }),
      options,
    );
    for (const name of ['Ana', 'Ben', 'Cam']) {
      const transport = await RelayTransport.join({
        url: relay.url,
        code: 'abc123',
        socketFactory: relay.factory,
      });
      clients.push(new TableClient(transport, { name }));
    }
  }
  return { server, clients, tick: (ms) => void (at += ms) };
}

describe.each(['nearby', 'relay'] as const)('quick reactions over %s', (kind) => {
  it('reach every seat, the sender included, as a seat and an id', async () => {
    const { clients } = await over(kind);
    const heard = clients.map(() => [] as [number, ReactionId][]);
    clients.forEach((c, i) => c.onReaction((seat, id) => heard[i]?.push([seat, id])));
    clients[1]?.react('nice-hand');
    for (const h of heard) expect(h).toEqual([[1, 'nice-hand']]);
  });

  it('are dropped when the id is not on the list, or the sender is not seated', async () => {
    const { clients, server } = await over(kind);
    const heard: unknown[] = [];
    clients[0]?.onReaction((s, id) => heard.push([s, id]));
    clients[1]?.react('<script>' as ReactionId);
    clients[1]?.react(undefined as unknown as ReactionId);
    expect(heard).toEqual([]);
    clients[2]?.leave();
    clients[2]?.react('thanks');
    expect(heard).toEqual([]);
    expect(server.host.getSession().phase).toBe('lobby');
  });

  it('are rate limited per seat, and one seat does not slow another', async () => {
    const { clients, tick } = await over(kind);
    const heard: [number, ReactionId][] = [];
    clients[0]?.onReaction((seat, id) => heard.push([seat, id]));
    clients[1]?.react('oops');
    clients[1]?.react('thanks');
    clients[1]?.react('thanks');
    clients[2]?.react('well-played');
    expect(heard).toEqual([
      [1, 'oops'],
      [2, 'well-played'],
    ]);
    tick(REACTION_GAP_MS);
    clients[1]?.react('thanks');
    expect(heard.at(-1)).toEqual([1, 'thanks']);
  });

  it('never change the game or the session snapshot', async () => {
    const { clients, server } = await over(kind);
    const before = JSON.stringify(server.host.getSession());
    let states = 0;
    clients[0]?.subscribe(() => states++);
    const beforeState = clients[0]?.getState();
    for (const id of REACTIONS) clients[0]?.react(id);
    expect(JSON.stringify(server.host.getSession())).toBe(before);
    expect(states).toBe(0);
    expect(clients[0]?.getState()).toBe(beforeState);
  });
});

describe('the wire format', () => {
  it('is a handful of bytes', () => {
    const message: ServerMessage = { type: 'reaction', seat: 3, id: 'well-played' };
    expect(JSON.stringify(message).length).toBeLessThan(60);
  });
});
