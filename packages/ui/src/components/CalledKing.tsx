import type { JSX } from 'react';
import { rankOf, suitOf, type Card, type Suit } from '@tarot/engine';
import { Pip, SUIT_COLOUR } from '../cards/pips.tsx';
import { useI18n } from '../i18n/index.ts';
import { cardLabel } from '../state/labels.ts';

const COURT_LETTER: Record<number, string> = { 11: 'V', 12: 'C', 13: 'D', 14: 'R' };

/**
 * The called card at five players, read at a glance: the rank in the serif
 * and the suit drawn large. It sits on the taker's own name tag — beside the
 * player who made the call — rather than off in the top bar.
 */
export function CalledKing({ card }: { card: Card }): JSX.Element {
  const { t } = useI18n();
  const suit = suitOf(card) as Suit;
  return (
    <span
      className="called-king-chip"
      title={t.table.calledKing}
      role="img"
      aria-label={`${t.table.calledKing} : ${cardLabel(card, t)}`}
    >
      <span className="called-rank" style={{ color: SUIT_COLOUR[suit] }}>
        {COURT_LETTER[rankOf(card)] ?? rankOf(card)}
      </span>
      <svg className="called-suit" viewBox="0 0 20 20" aria-hidden="true">
        <Pip suit={suit} x={10} y={10} size={19} />
      </svg>
    </span>
  );
}
