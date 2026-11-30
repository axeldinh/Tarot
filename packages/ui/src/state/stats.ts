import { Bid, type HandResult } from '@tarot/engine';
import type { HandRecord } from '@tarot/net';

const KEY = 'tarot.stats.v1';

/** Contracts as they are counted, one bucket each. */
export type ContractKey = 'petite' | 'garde' | 'gardeSans' | 'gardeContre';

export interface ContractTally {
  taken: number;
  made: number;
}

/**
 * What the player has done over every solo hand on this device, counted from
 * the player's own seat. It is plain data in local storage and goes nowhere:
 * there is no account and no telemetry, so this is the only place it exists.
 */
export interface Stats {
  hands: number;
  passedOut: number;
  taken: number;
  takenMade: number;
  /** Hands played as the taker's partner or as a defender. */
  defended: number;
  defendedWon: number;
  points: number;
  best: number;
  worst: number;
  contracts: Record<ContractKey, ContractTally>;
}

export const CONTRACT_KEYS: readonly ContractKey[] = ['petite', 'garde', 'gardeSans', 'gardeContre'];

export function emptyStats(): Stats {
  return {
    hands: 0,
    passedOut: 0,
    taken: 0,
    takenMade: 0,
    defended: 0,
    defendedWon: 0,
    points: 0,
    best: 0,
    worst: 0,
    contracts: {
      petite: { taken: 0, made: 0 },
      garde: { taken: 0, made: 0 },
      gardeSans: { taken: 0, made: 0 },
      gardeContre: { taken: 0, made: 0 },
    },
  };
}

function contractKey(bid: Bid): ContractKey | null {
  switch (bid) {
    case Bid.Petite:
      return 'petite';
    case Bid.Garde:
      return 'garde';
    case Bid.GardeSans:
      return 'gardeSans';
    case Bid.GardeContre:
      return 'gardeContre';
    default:
      return null;
  }
}

/** Fold one finished hand into the totals, from `seat`'s point of view. Pure. */
export function foldHand(stats: Stats, result: HandResult | null, seat: number): Stats {
  if (!result) return { ...stats, hands: stats.hands + 1, passedOut: stats.passedOut + 1 };
  const delta = result.deltas[seat] ?? 0;
  const next: Stats = {
    ...stats,
    hands: stats.hands + 1,
    points: stats.points + delta,
    best: Math.max(stats.best, delta),
    worst: Math.min(stats.worst, delta),
    contracts: { ...stats.contracts },
  };
  if (result.taker === seat) {
    next.taken = stats.taken + 1;
    next.takenMade = stats.takenMade + (result.made ? 1 : 0);
    const key = contractKey(result.contract);
    if (key) {
      const tally = stats.contracts[key];
      next.contracts[key] = { taken: tally.taken + 1, made: tally.made + (result.made ? 1 : 0) };
    }
  } else {
    next.defended = stats.defended + 1;
    next.defendedWon = stats.defendedWon + (result.made ? 0 : 1);
  }
  return next;
}

/** Fold every record not yet counted. `counted` is how many were counted before. */
export function foldRecords(stats: Stats, records: readonly HandRecord[], counted: number, seat: number): Stats {
  let next = stats;
  for (const record of records.slice(counted)) next = foldHand(next, record.result, seat);
  return next;
}

function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export function loadStats(): Stats {
  try {
    const raw = storage()?.getItem(KEY);
    if (!raw) return emptyStats();
    const p = JSON.parse(raw) as Partial<Stats> | null;
    const base = emptyStats();
    if (!p || typeof p !== 'object') return base;
    const out: Stats = { ...base };
    for (const field of ['hands', 'passedOut', 'taken', 'takenMade', 'defended', 'defendedWon', 'points', 'best', 'worst'] as const) {
      const v = p[field];
      if (isCount(v)) out[field] = v;
    }
    for (const key of CONTRACT_KEYS) {
      const c = p.contracts?.[key];
      if (c && isCount(c.taken) && isCount(c.made)) out.contracts[key] = { taken: c.taken, made: c.made };
    }
    return out;
  } catch {
    return emptyStats();
  }
}

export function saveStats(stats: Stats): void {
  try {
    storage()?.setItem(KEY, JSON.stringify(stats));
  } catch {
    // A full or blocked store is not worth interrupting a game for.
  }
}

export function clearStats(): void {
  try {
    storage()?.removeItem(KEY);
  } catch {
    // Nothing to do.
  }
}

/** Whole-number percentage, or null while there is nothing to divide. */
export function percent(part: number, whole: number): number | null {
  return whole > 0 ? Math.round((100 * part) / whole) : null;
}
