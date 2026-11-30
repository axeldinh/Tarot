import { describe, expect, it } from 'vitest';
import {
  Bid,
  EXCUSE,
  PETIT,
  TRUMP_21,
  parseCard,
  parseHand,
  type CompletedTrick,
  type PlayerView,
} from '@tarot/engine';
import { auction, handStats, standing, tally } from '../src/state/insight.ts';
import { loadPrefs, savePrefs } from '../src/state/storage.ts';

const base: PlayerView = {
  playerCount: 4,
  self: 0,
  dealer: 3,
  phase: 'playing',
  hand: parseHand('S2 S3'),
  chien: null,
  revealedChien: [],
  bids: [Bid.Pass, Bid.Garde, Bid.Pass, Bid.Pass],
  currentPlayer: 0,
  taker: 1,
  contract: Bid.Garde,
  calledCard: null,
  partner: null,
  ecart: null,
  ecartTrumpsShown: [],
  chelemAnnouncedBy: null,
  poignees: [],
  miseres: [],
  currentTrick: null,
  tricks: [],
  cardsLeft: [2, 2, 2, 2],
  result: null,
};

function trick(index: number, winner: number, cards: string): CompletedTrick {
  return {
    index,
    leader: 0,
    winner,
    plays: cards.split(' ').map((id, player) => ({ player, card: parseCard(id) })),
  } as CompletedTrick;
}

describe('the live tally', () => {
  it('needs 56 before any bout has fallen, and nothing is counted yet', () => {
    const live = tally(base);
    expect(live?.target).toBe(56);
    expect(live?.takerPoints2).toBe(0);
    expect(live?.bouts).toEqual({ petit: 'out', vingtEtUn: 'out', excuse: 'out' });
  });

  it('gives the trick to its winner and the bouts to the side that won them', () => {
    // Seat 1 is the taker and wins the 21 and the Petit.
    const live = tally({ ...base, tricks: [trick(0, 1, 'T1 T21 S4 S5')] });
    expect(live?.bouts.petit).toBe('taker');
    expect(live?.bouts.vingtEtUn).toBe('taker');
    expect(live?.takerBouts).toBe(2);
    expect(live?.target).toBe(41);
    // Petit 4.5 + 21 4.5 + two low cards 0.5 each = 10 points.
    expect(live?.takerPoints2).toBe(20);
    expect(live?.defencePoints2).toBe(0);
  });

  it('keeps the Excuse with whoever played it, a low card going the other way', () => {
    // Seat 0 (defence) plays the Excuse into a trick the taker wins.
    const live = tally({ ...base, hand: [], tricks: [trick(0, 1, 'EX S10 S4 S5')] });
    expect(live?.bouts.excuse).toBe('defence');
    expect(live?.takerBouts).toBe(0);
    // Trick worth 4.5 + 0.5 * 3 = 6; the Excuse's 4.5 stays with the defence,
    // which hands back half a point: taker 2, defence 4.
    expect(live?.takerPoints2).toBe(4);
    expect(live?.defencePoints2).toBe(8);
  });

  it('remembers which bouts are in your own hand', () => {
    const live = tally({ ...base, hand: [PETIT, EXCUSE] });
    expect(live?.bouts).toEqual({ petit: 'mine', vingtEtUn: 'out', excuse: 'mine' });
    expect(TRUMP_21).toBeGreaterThan(PETIT);
  });

  it('has nothing to say before there is a taker', () => {
    expect(tally({ ...base, taker: null })).toBeNull();
  });
});

describe('the bidding aids', () => {
  it('counts what a hand holds', () => {
    expect(handStats(parseHand('T1 T21 EX T5 SR HR D3'))).toEqual({
      bouts: 3,
      trumps: 3,
      kings: 2,
      points: 4.5 * 5 + 0.5 * 2,
    });
  });

  it('lists the auction in speaking order, up to whoever is speaking', () => {
    const view = { ...base, phase: 'bidding' as const, bids: [null, Bid.Petite, null, null], currentPlayer: 2 };
    // Dealer 3, so seat 0 speaks first; seat 0 has not been reached yet in
    // this made-up view, seat 1 took, seat 2 is speaking.
    expect(auction(view).map((e) => [e.seat, e.bid, e.current])).toEqual([
      [1, Bid.Petite, false],
      [2, null, true],
    ]);
    expect(standing(view)).toEqual({ bid: Bid.Petite, seat: 1 });
    expect(standing({ ...view, bids: [Bid.Pass, null, null, null] })).toBeNull();
  });
});

describe('the setup preferences', () => {
  it('come back as they were saved, and junk is ignored', () => {
    savePrefs({ name: 'Camille', playerCount: 5, level: 'confirme' });
    expect(loadPrefs()).toEqual({ name: 'Camille', playerCount: 5, level: 'confirme' });
    localStorage.setItem('tarot.prefs.v1', JSON.stringify({ name: 3, playerCount: 9, level: 'x' }));
    expect(loadPrefs()).toEqual({});
    localStorage.setItem('tarot.prefs.v1', '{oops');
    expect(loadPrefs()).toEqual({});
  });
});

describe('the called-king lead rule, as the seat sees it', () => {
  it('dims the called suit on the first lead, says why, and lifts it after the first trick', async () => {
    const { affordances, reasonFor } = await import('../src/state/moves.ts');
    const { illegalLabel } = await import('../src/state/labels.ts');
    const { fr } = await import('../src/i18n/index.ts');
    const hand = parseHand('H2 HR S4 T5');
    const view: PlayerView = {
      ...base,
      playerCount: 5,
      phase: 'playing',
      hand,
      calledCard: parseCard('HR'),
      currentPlayer: 0,
      currentTrick: { leader: 0, plays: [] },
      cardsLeft: [4, 4, 4, 4, 4],
    };
    expect(affordances(view).legal).toEqual(parseHand('HR S4 T5'));
    const reason = reasonFor(view, parseCard('H2'));
    expect(reason).toBe('called-suit-first-lead');
    expect(illegalLabel(reason as NonNullable<typeof reason>, fr)).toMatch(/roi appelé/);
    const later = { ...view, tricks: [trick(0, 0, 'S2 S3 S5 S6 S7')] };
    expect(affordances(later).legal).toContain(parseCard('H2'));
  });
});
