import { afterEach, describe, expect, it } from 'vitest';
import { Bid, type HandResult } from '@tarot/engine';
import type { HandRecord } from '@tarot/net';
import { clearStats, emptyStats, foldHand, foldRecords, loadStats, percent, saveStats } from '../src/state/stats.ts';

afterEach(() => localStorage.clear());

function result(over: Partial<HandResult>): HandResult {
  return { taker: 0, contract: Bid.Garde, made: true, deltas: [60, -20, -20, -20], ...over } as HandResult;
}

describe('the statistics', () => {
  it('count a made contract for the taker', () => {
    const s = foldHand(emptyStats(), result({}), 0);
    expect(s).toMatchObject({ hands: 1, taken: 1, takenMade: 1, points: 60, best: 60, worst: 0 });
    expect(s.contracts.garde).toEqual({ taken: 1, made: 1 });
  });

  it('count a lost contract against the taker, and a win for the defence', () => {
    const lost = result({ made: false, deltas: [-60, 20, 20, 20] });
    const taker = foldHand(emptyStats(), lost, 0);
    expect(taker).toMatchObject({ taken: 1, takenMade: 0, worst: -60 });
    const defender = foldHand(emptyStats(), lost, 2);
    expect(defender).toMatchObject({ defended: 1, defendedWon: 1, taken: 0, points: 20 });
  });

  it('count a hand everyone passed, and leave the points alone', () => {
    expect(foldHand(emptyStats(), null, 0)).toMatchObject({ hands: 1, passedOut: 1, points: 0 });
  });

  it('fold only the hands not yet counted', () => {
    const rec = (i: number): HandRecord => ({ index: i, dealer: 0, result: result({}), totalsAfter: [] });
    const s = foldRecords(emptyStats(), [rec(0), rec(1), rec(2)], 1, 0);
    expect(s.hands).toBe(2);
  });

  it('survive a round trip, and shrug off junk', () => {
    const s = foldHand(emptyStats(), result({}), 0);
    saveStats(s);
    expect(loadStats()).toEqual(s);
    localStorage.setItem('tarot.stats.v1', '{nope');
    expect(loadStats()).toEqual(emptyStats());
    localStorage.setItem('tarot.stats.v1', JSON.stringify({ hands: 'many', contracts: { garde: { taken: 1 } } }));
    expect(loadStats()).toEqual(emptyStats());
    saveStats(s);
    clearStats();
    expect(loadStats()).toEqual(emptyStats());
  });

  it('give no percentage for nothing', () => {
    expect(percent(0, 0)).toBeNull();
    expect(percent(1, 3)).toBe(33);
  });
});
