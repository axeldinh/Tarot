import { useEffect, useRef, useState, type JSX } from 'react';
import type { Card, PlayerView } from '@tarot/engine';
import { useI18n, type Dict } from '../i18n/index.ts';
import { cardLabel } from '../state/labels.ts';

/** What the announcer has already caught up with. */
export interface Seen {
  plays: number;
  tricks: number;
  turn: number;
  phase: PlayerView['phase'];
}

/** Every card on the table, oldest first: completed tricks, then the open one. */
function playsOf(view: PlayerView): Array<{ player: number; card: number }> {
  return [...view.tricks.flatMap((trick) => trick.plays), ...(view.currentTrick?.plays ?? [])];
}

export function seenOf(view: PlayerView): Seen {
  return {
    plays: playsOf(view).length,
    tricks: view.tricks.length,
    turn: view.currentPlayer,
    phase: view.phase,
  };
}

/**
 * What a sighted player would notice between two views: the cards just played,
 * a trick going to somebody, and whose turn it now is. Worked out from the
 * `PlayerView` alone (public plays and the player's own seat), so nothing that
 * is hidden can be spoken. Returns no sentences when the hand has been
 * replaced by a new one, rather than reading out the whole deal.
 */
export function announcements(
  before: Seen,
  view: PlayerView,
  seatName: (seat: number) => string,
  t: Dict,
): string[] {
  const now = seenOf(view);
  if (now.plays < before.plays || now.tricks < before.tricks) return [];
  const out: string[] = [];
  for (const play of playsOf(view).slice(before.plays)) {
    const card = cardLabel(play.card as Card, t);
    out.push(play.player === view.self ? t.a11y.youPlayed(card) : t.a11y.played(seatName(play.player), card));
  }
  for (const trick of view.tricks.slice(before.tricks)) {
    out.push(t.table.trickTo(seatName(trick.winner)));
  }
  if (view.phase === 'bidding' || view.phase === 'playing') {
    // After a trick the winner leads, and that is worth saying even when the
    // seat is the one that was up before.
    const moved = now.turn !== before.turn || now.phase !== before.phase || now.tricks !== before.tricks;
    if (moved) {
      if (view.currentPlayer === view.self) {
        out.push(view.phase === 'bidding' ? t.a11y.yourTurnBid : t.table.yourTurn);
      } else if (view.phase === 'playing') {
        out.push(t.a11y.turnOf(seatName(view.currentPlayer)));
      }
    }
  }
  return out;
}

export interface LiveAnnouncerProps {
  view: PlayerView;
  seatName(seat: number): string;
}

/**
 * A visually hidden polite live region. Several plays can land in one render
 * (bots are quick), so the sentences are joined into one message rather than
 * each interrupting the last.
 */
export function LiveAnnouncer({ view, seatName }: LiveAnnouncerProps): JSX.Element {
  const { t } = useI18n();
  const seen = useRef<Seen>(seenOf(view));
  const [message, setMessage] = useState('');

  useEffect(() => {
    const spoken = announcements(seen.current, view, seatName, t);
    seen.current = seenOf(view);
    if (spoken.length > 0) setMessage(spoken.join('. '));
  }, [view, seatName, t]);

  return (
    <div
      className="sr-only"
      aria-live="polite"
      aria-atomic="true"
      data-testid="live-announcer"
    >
      {message}
    </div>
  );
}
