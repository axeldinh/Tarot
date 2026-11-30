import { sideOf, type CompletedTrick, type HandResult } from '@tarot/engine';
import type { Dict } from '../i18n/index.ts';

/**
 * "What decided this hand", worked out from the result and the tricks played
 * face up, nothing else. Kept apart from the wording so the choice of what to
 * say is testable without a dictionary.
 */
export type SummaryFact =
  | { kind: 'chelem'; points: number; side: 'taker' | 'defence'; announcedFailed: boolean }
  | { kind: 'petit'; points: number }
  | { kind: 'bouts'; bouts: number; target: number; taken: number }
  | { kind: 'allBouts'; side: 'taker' | 'defence'; target: number }
  | { kind: 'poignee'; points: number; side: 'taker' | 'defence' }
  | { kind: 'misere'; player: number; misere: 'atouts' | 'tetes' }
  | { kind: 'close'; by: number; made: boolean };

/** Lower comes first; only the first `MAX_LINES` facts are shown. */
const RANK: Record<SummaryFact['kind'], number> = {
  chelem: 0,
  petit: 1,
  allBouts: 2,
  close: 3,
  poignee: 4,
  misere: 5,
  bouts: 6,
};
export const MAX_LINES = 3;
/** A margin this small (in points) is worth calling out: one card decided it. */
export const CLOSE_MARGIN = 5;

export function summarize(
  result: HandResult | null,
  tricks: readonly CompletedTrick[] = [],
): SummaryFact[] {
  // A passed-out deal has no taker and nothing to explain.
  if (!result) return [];
  const facts: SummaryFact[] = [];

  if (result.chelemBonus !== 0) {
    const side = result.chelemBonus > 0 ? 'taker' : 'defence';
    // A negative bonus is either a failed announcement or a chelem made by the
    // defence; the tricks tell them apart.
    const defenceSweep =
      tricks.length > 0 &&
      tricks.every((tr) => sideOf(tr.winner, result.taker, result.partner) === 'defence');
    facts.push({
      kind: 'chelem',
      points: Math.abs(result.chelemBonus),
      side,
      announcedFailed: side === 'defence' && !defenceSweep,
    });
  }

  if (result.petitAuBout !== 0) facts.push({ kind: 'petit', points: result.petitAuBout });

  if (result.bouts === 3 || result.bouts === 0) {
    facts.push({ kind: 'allBouts', side: result.bouts === 3 ? 'taker' : 'defence', target: result.target });
  }
  facts.push({ kind: 'bouts', bouts: result.bouts, target: result.target, taken: result.takerPoints });

  if (Math.abs(result.diff) <= CLOSE_MARGIN) {
    facts.push({ kind: 'close', by: Math.abs(result.diff), made: result.made });
  }

  if (result.poigneeBonus !== 0) {
    facts.push({
      kind: 'poignee',
      points: Math.abs(result.poigneeBonus),
      side: result.poigneeBonus > 0 ? 'taker' : 'defence',
    });
  }
  for (const m of result.miseres) facts.push({ kind: 'misere', player: m.player, misere: m.kind });

  // Stable sort: facts of equal rank keep the order they were found in.
  return facts.sort((a, b) => RANK[a.kind] - RANK[b.kind]).slice(0, MAX_LINES);
}

/** Wording for one fact, in the current language. */
export function describeFact(
  fact: SummaryFact,
  t: Dict,
  name: (seat: number) => string,
  fmt: (n: number) => string,
): string {
  const s = t.summary;
  switch (fact.kind) {
    case 'chelem':
      return s.chelem(fact.side, fact.points, fact.announcedFailed);
    case 'petit':
      return s.petit(fact.points);
    case 'allBouts':
      return s.allBouts(fact.side, fact.target);
    case 'bouts':
      return s.bouts(fact.bouts, fmt(fact.taken), fact.target);
    case 'close':
      return s.close(fmt(fact.by), fact.made);
    case 'poignee':
      return s.poignee(fact.side, fact.points);
    case 'misere':
      return s.misere(name(fact.player), fact.misere);
  }
}
