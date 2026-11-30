import {
  Bid,
  EXCUSE,
  PETIT,
  TRUMP_21,
  countBouts,
  isExcuse,
  isKing,
  isTrump,
  points2,
  sideOf,
  sumPoints2,
  targetForBouts,
  type Card,
  type PlayerView,
} from '@tarot/engine';

/**
 * What the table can see for itself, worked out from the player's own view.
 * Everything here comes from cards that have been played face up, or from the
 * player's own hand — never from anything hidden, so it reads nothing a player
 * at a real table could not count on their fingers.
 */

/** Where a bout has gone so far, from the point of view of the taker's side. */
export type BoutWhere = 'out' | 'taker' | 'defence' | 'mine';

export interface Tally {
  takerPoints2: number;
  defencePoints2: number;
  bouts: { petit: BoutWhere; vingtEtUn: BoutWhere; excuse: BoutWhere };
  /** Bouts the taker's side has won in tricks so far. */
  takerBouts: number;
  /** What the taker would need with the bouts won so far. */
  target: number;
}

/** Half-points the Excuse is worth, and the low card that is handed back for it. */
const EXCUSE2 = 9;
const LOW2 = 1;

export function tally(view: PlayerView): Tally | null {
  if (view.taker === null) return null;
  const taker = view.taker;
  const side = (player: number) => sideOf(player, taker, view.partner);
  const where = new Map<Card, BoutWhere>();
  let takerPoints2 = 0;
  let defencePoints2 = 0;
  const add = (s: 'taker' | 'defence', n: number) => {
    if (s === 'taker') takerPoints2 += n;
    else defencePoints2 += n;
  };

  for (const trick of view.tricks) {
    const winner = side(trick.winner);
    let pts = sumPoints2(trick.plays.map((p) => p.card));
    for (const play of trick.plays) {
      if (play.card === EXCUSE) {
        // The Excuse stays with whoever played it; a low card goes to the
        // trick's winner in its place.
        const owner = side(play.player);
        where.set(EXCUSE, owner);
        if (owner !== winner) {
          pts -= EXCUSE2 - LOW2;
          add(owner, EXCUSE2 - LOW2);
        }
      } else if (play.card === PETIT || play.card === TRUMP_21) {
        where.set(play.card, winner);
      }
    }
    add(winner, pts);
  }

  const place = (card: Card): BoutWhere => where.get(card) ?? (view.hand.includes(card) ? 'mine' : 'out');
  const bouts = { petit: place(PETIT), vingtEtUn: place(TRUMP_21), excuse: place(EXCUSE) };
  const takerBouts = [bouts.petit, bouts.vingtEtUn, bouts.excuse].filter((b) => b === 'taker').length;
  return { takerPoints2, defencePoints2, bouts, takerBouts, target: targetForBouts(takerBouts) };
}

export interface HandStats {
  bouts: number;
  trumps: number;
  kings: number;
  /** In card points, halves included. */
  points: number;
}

/** What a player weighs before bidding: their own hand, counted. */
export function handStats(hand: readonly Card[]): HandStats {
  return {
    bouts: countBouts(hand),
    trumps: hand.filter((c) => isTrump(c) && !isExcuse(c)).length,
    kings: hand.filter(isKing).length,
    points: hand.reduce((sum, c) => sum + points2(c), 0) / 2,
  };
}

export interface AuctionEntry {
  seat: number;
  bid: Bid | null;
  current: boolean;
}

/**
 * The auction in speaking order — from the player after the dealer round to
 * the dealer — up to whoever is speaking now.
 */
export function auction(view: PlayerView): AuctionEntry[] {
  const order = Array.from({ length: view.playerCount }, (_, i) => (view.dealer + 1 + i) % view.playerCount);
  const out: AuctionEntry[] = [];
  for (const seat of order) {
    const bid = view.bids[seat] ?? null;
    const current = view.phase === 'bidding' && seat === view.currentPlayer;
    if (bid === null && !current) continue;
    out.push({ seat, bid, current });
  }
  return out;
}

/** The highest contract said so far, and by whom. */
export function standing(view: PlayerView): { bid: Bid; seat: number } | null {
  let best: { bid: Bid; seat: number } | null = null;
  view.bids.forEach((bid, seat) => {
    if (bid !== null && bid !== undefined && bid !== Bid.Pass && (best === null || bid > best.bid)) {
      best = { bid, seat };
    }
  });
  return best;
}

export const MULTIPLIER: Record<Bid, number> = {
  [Bid.Pass]: 0,
  [Bid.Petite]: 1,
  [Bid.Garde]: 2,
  [Bid.GardeSans]: 4,
  [Bid.GardeContre]: 6,
};

export const CONTRACTS: readonly Bid[] = [Bid.Petite, Bid.Garde, Bid.GardeSans, Bid.GardeContre];
