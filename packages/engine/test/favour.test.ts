import { describe, expect, it } from 'vitest';
import { DECK, DECK_SIZE, LAYOUT, deal, handStrength, makeRng, type PlayerCount } from '../src/index.ts';

const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;

describe('a deal that favours a seat', () => {
  for (const players of [3, 4, 5] as PlayerCount[]) {
    it(`is still a complete, ordinary deal at ${players} players`, () => {
      for (let seed = 1; seed <= 50; seed++) {
        const d = deal(players, 0, makeRng(seed), { seats: [0], tries: 6 });
        const all = [...d.hands.flat(), ...d.chien];
        expect(all).toHaveLength(DECK_SIZE);
        expect(new Set(all).size).toBe(DECK_SIZE);
        expect(new Set(all)).toEqual(new Set(DECK));
        for (const h of d.hands) expect(h).toHaveLength(LAYOUT[players].cardsPerPlayer);
        expect(d.chien).toHaveLength(LAYOUT[players].chienSize);
      }
    });
  }

  it('is a pure function of the seed', () => {
    const a = deal(4, 1, makeRng(99), { seats: [0], tries: 6 });
    const b = deal(4, 1, makeRng(99), { seats: [0], tries: 6 });
    expect(a).toEqual(b);
  });

  it('with one try, or nobody to favour, is exactly the ordinary deal', () => {
    const plain = deal(4, 0, makeRng(7));
    expect(deal(4, 0, makeRng(7), { seats: [0], tries: 1 })).toEqual(plain);
    expect(deal(4, 0, makeRng(7), { seats: [], tries: 6 })).toEqual(plain);
  });

  it('gives the favoured seat clearly better hands on average, and nobody a sure thing', () => {
    const plain: number[] = [];
    const boosted: number[] = [];
    let identical = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const p = deal(4, 0, makeRng(seed));
      const b = deal(4, 0, makeRng(seed), { seats: [0], tries: 6 });
      plain.push(handStrength(p.hands[0] ?? []));
      boosted.push(handStrength(b.hands[0] ?? []));
      if (JSON.stringify(p) === JSON.stringify(b)) identical++;
    }
    expect(mean(boosted)).toBeGreaterThan(mean(plain) * 1.1);
    // Some deals are already the best of the six: it is a lean, not a rig.
    expect(identical).toBeGreaterThan(0);
    expect(identical).toBeLessThan(400);
  });
});
