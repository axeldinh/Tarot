import { Bid, type PlayerCount, type PlayerView } from '@tarot/engine';
import { CONFIG, type BotConfig } from './config.ts';
import { evaluateHand, shapeOf } from './evaluate.ts';
import { chooseBid } from './bidding.ts';

/** The counts the bid evaluation looks at, for a human to read. */
export interface BidFacts {
  bouts: number;
  trumps: number;
  highTrumps: number;
  kings: number;
  /** Non-trump suits with no card in the hand. */
  voids: number;
  singletons: number;
}

/**
 * What the bot engine would say from a player's own seat, with the numbers
 * behind it. Built from a `PlayerView` alone, so it knows exactly what a bot
 * knows and nothing more. The bots' own entry point stays `decide(view)`.
 */
export interface BidAdvice {
  /** What the engine would bid now: `Pass` when nothing beats the table. */
  bid: Bid;
  /** The contract the hand alone justifies, before the table is considered. */
  wanted: Bid;
  /** The hand's value in bid points, to one decimal. */
  score: number;
  /** The score the `wanted` contract needs; for a pass, what a Petite needs. */
  needed: number;
  /** The score the next contract up needs, or null at the top of the ladder. */
  nextAt: number | null;
  /** The contract `nextAt` stands for. */
  next: Bid | null;
  /** The best bid already made. */
  highest: Bid;
  facts: BidFacts;
}

/** The score each contract needs at this table size, lowest first. */
function ladder(playerCount: PlayerCount, config: BotConfig): [Bid, number][] {
  const t = config.thresholds[playerCount];
  return [
    [Bid.Petite, t.petite],
    [Bid.Garde, t.garde],
    [Bid.GardeSans, t.gardeSans],
    [Bid.GardeContre, t.gardeContre],
  ];
}

/** Round to one decimal, the precision the thresholds are quoted in. */
const round1 = (n: number): number => Math.round(n * 10) / 10;

export function adviseBid(view: PlayerView, config: BotConfig = CONFIG.normal): BidAdvice {
  let highest: Bid = Bid.Pass;
  for (const b of view.bids) if (b !== null && b > highest) highest = b;

  const shape = shapeOf(view.hand);
  const score = evaluateHand(view.hand, config.bidding);
  const rungs = ladder(view.playerCount, config);

  let wanted: Bid = Bid.Pass;
  let needed = (rungs[0] as [Bid, number])[1];
  let nextIndex = 0;
  rungs.forEach(([bid, at], i) => {
    if (score >= at) {
      wanted = bid;
      needed = at;
      nextIndex = i + 1;
    }
  });
  const next = rungs[nextIndex] ?? null;

  return {
    bid: chooseBid(view.hand, view.playerCount, highest, config),
    wanted,
    score: round1(score),
    needed,
    nextAt: next ? next[1] : null,
    next: next ? next[0] : null,
    highest,
    facts: {
      bouts: shape.bouts,
      trumps: shape.trumps.length,
      highTrumps: shape.highTrumps.length,
      kings: shape.kings,
      voids: shape.voids,
      singletons: shape.singletons,
    },
  };
}
