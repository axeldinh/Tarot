import { describe, expect, it } from 'vitest';
import {
  CLOSE_FRAME_TOO_LARGE,
  CLOSE_RATE_LIMITED,
  CLOSE_ROOM_FULL,
  HOST_ID,
  MAX_FRAME_BYTES,
  MAX_PEERS,
  TableRoom, type RoomSocket, type ServerFrame,
} from '../src/room.ts';

class FakeSocket implements RoomSocket {
  readonly received: ServerFrame[] = [];
  closed: { code?: number; reason?: string } | null = null;

  send(data: string): void {
    this.received.push(JSON.parse(data) as ServerFrame);
  }

  close(code?: number, reason?: string): void {
    this.closed = { code, reason };
  }
}

function send(room: TableRoom, from: string, to: string | 'all', body: unknown): void {
  room.receive(from, JSON.stringify({ t: 'msg', to, body }));
}

describe('a table room', () => {
  it('welcomes the host and gives it the fixed host id', () => {
    const room = new TableRoom();
    const socket = new FakeSocket();
    const id = room.join(socket, 'host');
    expect(id).toBe(HOST_ID);
    expect(socket.received).toEqual([{ t: 'welcome', id: HOST_ID }]);
    expect(room.empty).toBe(false);
  });

  it('gives guests distinct ids and tells everyone already seated', () => {
    const room = new TableRoom();
    const host = new FakeSocket();
    room.join(host, 'host');

    const a = new FakeSocket();
    const idA = room.join(a, 'guest');
    expect(idA).toBe('g1');
    expect(host.received).toContainEqual({ t: 'peer-joined', id: 'g1' });

    const b = new FakeSocket();
    const idB = room.join(b, 'guest');
    expect(idB).toBe('g2');
    expect(host.received).toContainEqual({ t: 'peer-joined', id: 'g2' });
    expect(a.received).toContainEqual({ t: 'peer-joined', id: 'g2' });
    // A newcomer does not hear about itself.
    expect(b.received.filter((f) => f.t === 'peer-joined')).toEqual([]);
  });

  it('routes a message addressed to the host, from whoever holds that seat', () => {
    const room = new TableRoom();
    const host = new FakeSocket();
    room.join(host, 'host');
    const guest = new FakeSocket();
    room.join(guest, 'guest');

    send(room, 'g1', 'host', { hello: 'from guest' });
    expect(host.received).toContainEqual({ t: 'msg', from: 'g1', body: { hello: 'from guest' } });
  });

  it('routes a message addressed to one peer id', () => {
    const room = new TableRoom();
    room.join(new FakeSocket(), 'host');
    const a = new FakeSocket();
    room.join(a, 'guest');
    const b = new FakeSocket();
    room.join(b, 'guest');

    send(room, 'host', 'g2', { to: 'b only' });
    expect(a.received.filter((f) => f.t === 'msg')).toEqual([]);
    expect(b.received).toContainEqual({ t: 'msg', from: 'host', body: { to: 'b only' } });
  });

  it('broadcasts to everyone but the sender', () => {
    const room = new TableRoom();
    const host = new FakeSocket();
    room.join(host, 'host');
    const a = new FakeSocket();
    room.join(a, 'guest');
    const b = new FakeSocket();
    room.join(b, 'guest');

    send(room, 'g1', 'all', { shout: true });
    expect(host.received).toContainEqual({ t: 'msg', from: 'g1', body: { shout: true } });
    expect(b.received).toContainEqual({ t: 'msg', from: 'g1', body: { shout: true } });
    expect(a.received.filter((f) => f.t === 'msg')).toEqual([]);
  });

  it('tells the room when a peer leaves', () => {
    const room = new TableRoom();
    const host = new FakeSocket();
    room.join(host, 'host');
    const a = new FakeSocket();
    room.join(a, 'guest');

    room.leave('g1');
    expect(host.received).toContainEqual({ t: 'peer-left', id: 'g1' });
    expect(room.empty).toBe(false);
    room.leave(HOST_ID);
    expect(room.empty).toBe(true);
  });

  it('leaving twice, or a peer that was never there, is harmless', () => {
    const room = new TableRoom();
    room.join(new FakeSocket(), 'host');
    expect(() => room.leave('nobody')).not.toThrow();
    room.leave(HOST_ID);
    expect(() => room.leave(HOST_ID)).not.toThrow();
  });

  it('replaces the previous host connection when a new one claims the seat', () => {
    const room = new TableRoom();
    const first = new FakeSocket();
    room.join(first, 'host');
    const guest = new FakeSocket();
    room.join(guest, 'guest');

    const second = new FakeSocket();
    const id = room.join(second, 'host');
    expect(id).toBe(HOST_ID);
    expect(first.closed).toEqual({ code: 4000, reason: 'superseded' });
    // The seat is live again under the new socket.
    send(room, 'g1', 'host', { ping: true });
    expect(second.received).toContainEqual({ t: 'msg', from: 'g1', body: { ping: true } });
    expect(first.received).not.toContainEqual({ t: 'msg', from: 'g1', body: { ping: true } });
  });

  it('drops a message with nowhere to go, without throwing', () => {
    const room = new TableRoom();
    const host = new FakeSocket();
    room.join(host, 'host');
    expect(() => send(room, 'host', 'g9', { lost: true })).not.toThrow();
    // A client before any host has connected: the message has nowhere to land.
    const empty = new TableRoom();
    empty.join(new FakeSocket(), 'guest');
    expect(() => send(empty, 'g1', 'host', { early: true })).not.toThrow();
  });

  it('survives a garbled frame rather than taking the room down', () => {
    const room = new TableRoom();
    const host = new FakeSocket();
    room.join(host, 'host');
    expect(() => room.receive('host', '{not json')).not.toThrow();
    expect(() => room.receive('host', JSON.stringify({ t: 'nonsense' }))).not.toThrow();
    expect(host.received).toEqual([{ t: 'welcome', id: HOST_ID }]);
  });
});

describe('limits', () => {
  it('refuses a join beyond the peer cap, cleanly', () => {
    const room = new TableRoom();
    const host = new FakeSocket();
    room.join(host, 'host');
    const guests: FakeSocket[] = [];
    for (let i = 0; i < MAX_PEERS - 1; i++) {
      const g = new FakeSocket();
      expect(room.join(g, 'guest')).not.toBeNull();
      guests.push(g);
    }
    const before = host.received.length;
    const extra = new FakeSocket();
    expect(room.join(extra, 'guest')).toBeNull();
    expect(extra.closed?.code).toBe(CLOSE_ROOM_FULL);
    expect(extra.received).toEqual([]);
    expect(host.received.length).toBe(before); // nobody was told
    expect(guests.every((g) => g.closed === null)).toBe(true);
    // A seat freeing up lets the next one in.
    room.leave('g1');
    expect(room.join(new FakeSocket(), 'guest')).not.toBeNull();
  });

  it('lets a host take the seat back even when the room is full', () => {
    const room = new TableRoom({ maxPeers: 2 });
    const old = new FakeSocket();
    room.join(old, 'host');
    room.join(new FakeSocket(), 'guest');
    const fresh = new FakeSocket();
    expect(room.join(fresh, 'host')).toBe(HOST_ID);
    expect(old.closed?.reason).toBe('superseded');
  });

  it('does not let a superseded host socket evict its replacement when it finally closes', () => {
    const room = new TableRoom();
    const old = new FakeSocket();
    room.join(old, 'host');
    const fresh = new FakeSocket();
    room.join(fresh, 'host');
    room.leave(HOST_ID, old);
    room.join(new FakeSocket(), 'guest');
    send(room, 'g1', 'host', { still: 'here' });
    expect(fresh.received).toContainEqual({ t: 'msg', from: 'g1', body: { still: 'here' } });
  });

  it('closes only the socket that sends an oversize frame', () => {
    const room = new TableRoom();
    const host = new FakeSocket();
    room.join(host, 'host');
    const bad = new FakeSocket();
    room.join(bad, 'guest');
    const good = new FakeSocket();
    room.join(good, 'guest');

    room.receive('g1', JSON.stringify({ t: 'msg', to: 'all', body: 'x'.repeat(MAX_FRAME_BYTES) }));
    expect(bad.closed?.code).toBe(CLOSE_FRAME_TOO_LARGE);
    expect(host.received).toContainEqual({ t: 'peer-left', id: 'g1' });
    expect(host.received.some((f) => f.t === 'msg')).toBe(false);
    expect(good.closed).toBeNull();
    send(room, 'g2', 'host', 'ok');
    expect(host.received).toContainEqual({ t: 'msg', from: 'g2', body: 'ok' });
  });

  it('measures frames in bytes, not UTF-16 units', () => {
    const room = new TableRoom();
    const host = new FakeSocket();
    room.join(host, 'host');
    const g = new FakeSocket();
    room.join(g, 'guest');
    // 30k three-byte characters: 30k units but 90k bytes.
    room.receive('g1', JSON.stringify({ t: 'msg', to: 'host', body: '€'.repeat(30_000) }));
    expect(g.closed?.code).toBe(CLOSE_FRAME_TOO_LARGE);
    // Just under the cap is fine.
    const h = new FakeSocket();
    room.join(h, 'guest');
    room.receive('g2', JSON.stringify({ t: 'msg', to: 'host', body: 'x'.repeat(MAX_FRAME_BYTES - 100) }));
    expect(h.closed).toBeNull();
  });

  it('rate-limits a flooding socket without touching the others', () => {
    const t = 0;
    const room = new TableRoom({ rateBurst: 10, ratePerSecond: 5, now: () => t });
    const host = new FakeSocket();
    room.join(host, 'host');
    const flood = new FakeSocket();
    room.join(flood, 'guest');
    const calm = new FakeSocket();
    room.join(calm, 'guest');

    for (let i = 0; i < 10; i++) send(room, 'g1', 'host', i);
    expect(flood.closed).toBeNull();
    send(room, 'g1', 'host', 'one too many');
    expect(flood.closed?.code).toBe(CLOSE_RATE_LIMITED);
    expect(host.received.filter((f) => f.t === 'msg')).toHaveLength(10);
    send(room, 'g2', 'host', 'fine');
    expect(calm.closed).toBeNull();
    expect(host.received).toContainEqual({ t: 'msg', from: 'g2', body: 'fine' });
  });

  it('refills the bucket over time, so a steady pace never trips it', () => {
    let t = 0;
    const room = new TableRoom({ rateBurst: 10, ratePerSecond: 5, now: () => t });
    room.join(new FakeSocket(), 'host');
    const g = new FakeSocket();
    room.join(g, 'guest');
    for (let i = 0; i < 200; i++) {
      t += 250; // 4 per second, under the 5 per second refill
      send(room, 'g1', 'host', i);
    }
    expect(g.closed).toBeNull();
  });

  it('ignores frames from an id that is not seated', () => {
    const room = new TableRoom();
    const host = new FakeSocket();
    room.join(host, 'host');
    expect(() => send(room, 'g9', 'host', 'ghost')).not.toThrow();
    expect(host.received).toEqual([{ t: 'welcome', id: HOST_ID }]);
  });
});
