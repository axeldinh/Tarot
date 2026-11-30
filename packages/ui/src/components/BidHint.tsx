import { useEffect, useState, type JSX } from 'react';
import { Bid, type PlayerView } from '@tarot/engine';
import { adviseBid, type BidAdvice } from '@tarot/bots';
import { useI18n, type Dict } from '../i18n/index.ts';
import { bidLabel } from '../state/labels.ts';

/** One decimal, in the language's own way of writing it. */
const num = (n: number, lang: string): string =>
  Number.isInteger(n) ? String(n) : lang === 'fr' ? n.toFixed(1).replace('.', ',') : n.toFixed(1);

/** The one line behind the advice: what the hand holds, and how that compares to the bar. */
export function hintReason(advice: BidAdvice, t: Dict, lang: string): string {
  const f = advice.facts;
  const held = t.hint.held(f.bouts, f.trumps, f.kings, f.voids);
  const score = num(advice.score, lang);
  if (advice.bid !== Bid.Pass) {
    return `${held} ${t.hint.reachesBid(score, bidLabel(advice.bid, t), num(advice.needed, lang))}`;
  }
  if (advice.wanted === Bid.Pass) {
    return `${held} ${t.hint.tooWeak(score, num(advice.needed, lang))}`;
  }
  return `${held} ${t.hint.outbid(bidLabel(advice.wanted, t), bidLabel(advice.highest, t))}`;
}

/**
 * An opt-in "Conseil" for the player's own bid, solo only. It asks the bot
 * engine what it would say about the player's own `PlayerView`: the same
 * hand evaluation the bots use, nothing hidden, and the player still chooses.
 */
export function BidHint({ view }: { view: PlayerView }): JSX.Element {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(false);
  // A new turn is a new question: close the answer to the last one.
  useEffect(() => setOpen(false), [view.hand, view.bids.length]);

  if (!open) {
    return (
      <button type="button" className="ghost small bid-hint-open" onClick={() => setOpen(true)}>
        {t.hint.button}
      </button>
    );
  }
  const advice = adviseBid(view);
  return (
    <div className="bid-hint" role="status">
      <div>
        <b>{advice.bid === Bid.Pass ? t.hint.sayPass : t.hint.say(bidLabel(advice.bid, t))}</b>{' '}
        <span>{hintReason(advice, t, lang)}</span>
      </div>
      <button type="button" className="ghost small" onClick={() => setOpen(false)}>
        {t.hint.hide}
      </button>
    </div>
  );
}
