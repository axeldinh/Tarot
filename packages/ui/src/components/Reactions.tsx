import { useEffect, useRef, useState, type JSX } from 'react';
import { REACTIONS, type ReactionId } from '@tarot/net';
import { useI18n } from '../i18n/index.ts';
import type { GameApi } from '../state/gameApi.ts';

/** How long a bubble stays up. */
export const BUBBLE_MS = 3000;

/**
 * The reaction a seat has just made, as a bubble above whatever it is placed
 * in (the caller's `position: relative` box). Renders nothing when the game has
 * no reactions (solo) or the seat has said nothing lately.
 *
 * Reactions are events, not state: this component hears them as they happen
 * and forgets them, so a reload shows an empty table rather than stale chatter.
 */
export function SeatReaction({ game, seat }: { game: GameApi; seat: number }): JSX.Element | null {
  const { t } = useI18n();
  const [shown, setShown] = useState<{ id: ReactionId; n: number } | null>(null);
  // The api object is rebuilt every render; subscribe to the current one without
  // resubscribing each time.
  const latest = useRef(game.onReaction);
  latest.current = game.onReaction;
  const subscribed = game.onReaction !== undefined;

  useEffect(() => {
    if (!subscribed) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let n = 0;
    const off = latest.current?.((from, id) => {
      if (from !== seat) return;
      clearTimeout(timer);
      setShown({ id, n: ++n });
      timer = setTimeout(() => setShown(null), BUBBLE_MS);
    });
    return () => {
      off?.();
      clearTimeout(timer);
    };
  }, [subscribed, seat]);

  if (!shown) return null;
  return (
    <span className="reaction-bubble" role="status" data-testid={`reaction-${seat}`} key={shown.n}>
      {t.social.reactions[shown.id]}
    </span>
  );
}

/** A compact row of the preset reactions. Absent where nobody could hear them. */
export function ReactionPicker({ game, self }: { game: GameApi; self: number }): JSX.Element | null {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  if (!game.react) return null;
  return (
    <div className="reaction-picker" data-testid="reaction-picker">
      <SeatReaction game={game} seat={self} />
      {open ? (
        <div role="group" aria-label={t.social.reactionsLabel} className="row-buttons">
          {REACTIONS.map((id) => (
            <button
              key={id}
              type="button"
              className="small"
              onClick={() => {
                game.react?.(id);
                setOpen(false);
              }}
            >
              {t.social.reactions[id]}
            </button>
          ))}
        </div>
      ) : (
        <button type="button" className="small ghost" onClick={() => setOpen(true)}>
          {t.social.reactionsOpen}
        </button>
      )}
    </div>
  );
}
