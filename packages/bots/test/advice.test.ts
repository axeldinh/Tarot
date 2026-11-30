import { describe, expect, it } from 'vitest';
import { Bid, parseHand, type PlayerView } from '@tarot/engine';
import { CONFIG, adviseBid, bidForHand, chooseBid } from '../src/index.ts';

const config = CONFIG.normal;

/** The only parts of a view the advice reads: the hand, the table size and the bids so far. */
function viewOf(hand: string, bids: (Bid | null)[] = [], playerCount: 3 | 4 | 5 = 4): PlayerView {
  return { phase: 'bidding', hand: parseHand(hand), bids, playerCount } as unknown as PlayerView;
}

const STRONG = 'T1 T21 EX T2 T3 T4 T5 T6 T7 T15 T16 T17 T18 T8 SR HR CR S2';
const WEAK = 'S2 S3 S4 S5 H2 H3 H4 H5 D2 D3 D4 D5 C2 C3 C4 C5 C6 C7';

describe('adviseBid', () => {
  it('agrees with what a bot would bid on the same hand', () => {
    for (const hand of [STRONG, WEAK]) {
      const view = viewOf(hand);
      const advice = adviseBid(view, config);
      expect(advice.wanted).toBe(bidForHand(view.hand, 4, config));
      expect(advice.bid).toBe(chooseBid(view.hand, 4, Bid.Pass, config));
    }
  });

  it('passes a weak hand and says what a Petite would need', () => {
    const advice = adviseBid(viewOf(WEAK), config);
    expect(advice.bid).toBe(Bid.Pass);
    expect(advice.wanted).toBe(Bid.Pass);
    expect(advice.needed).toBe(config.thresholds[4].petite);
    expect(advice.next).toBe(Bid.Petite);
    expect(advice.score).toBeLessThan(advice.needed);
    expect(advice.facts.bouts).toBe(0);
  });

  it('reads the hand it was given', () => {
    const advice = adviseBid(viewOf(STRONG), config);
    expect(advice.facts.bouts).toBe(3);
    expect(advice.facts.kings).toBe(3);
    expect(advice.facts.trumps).toBe(13);
    expect(advice.facts.voids).toBe(1);
    expect(advice.wanted).toBeGreaterThanOrEqual(Bid.Garde);
    expect(advice.score).toBeGreaterThanOrEqual(advice.needed);
  });

  it('passes when the hand is good but the table is already higher', () => {
    const advice = adviseBid(viewOf(STRONG, [Bid.GardeContre, null]), config);
    expect(advice.highest).toBe(Bid.GardeContre);
    expect(advice.bid).toBe(Bid.Pass);
    expect(advice.wanted).toBeGreaterThan(Bid.Pass);
  });

  it('has no next rung once the hand justifies the top contract', () => {
    const top =
      'T1 T2 T3 T4 T5 T6 T7 T8 T9 T10 T11 T12 T13 T14 T15 T16 T17 T18 T19 T20 T21 EX SR HR';
    const advice = adviseBid(viewOf(top, [], 3), config);
    expect(advice.wanted).toBe(Bid.GardeContre);
    expect(advice.next).toBeNull();
    expect(advice.nextAt).toBeNull();
  });
});
