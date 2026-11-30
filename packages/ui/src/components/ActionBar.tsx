import type { JSX } from 'react';
import { Bid, isTrump, suitOf, type Card, type PlayerView, type Suit } from '@tarot/engine';
import { CardFace } from '../cards/CardFace.tsx';
import { Pip } from '../cards/pips.tsx';
import { useI18n } from '../i18n/index.ts';
import { bidLabel, cardLabel, formatPoints, poigneeLabel } from '../state/labels.ts';
import { CONTRACTS, MULTIPLIER, handStats } from '../state/insight.ts';

const DOT = '\u00b7';
const ELLIPSIS = '\u2026';
import type { Affordances, EcartState } from '../state/moves.ts';

export interface ActionBarProps {
  view: PlayerView;
  can: Affordances;
  ecart: EcartState;
  seatName(seat: number): string;
  onBid(bid: Bid): void;
  onCall(card: Card): void;
  onConfirmEcart(): void;
  onAutoEcart(): void;
  onChelem(announce: boolean): void;
  onPoignee(show: boolean): void;
  /** With confirm-before-play on: the card lifted by a first tap. */
  selected?: Card | null;
  onConfirmPlay?(): void;
  onCancelPlay?(): void;
}

/**
 * What the player is being asked for right now. One question at a time, with
 * the buttons big enough to hit with a thumb.
 */
export function ActionBar(props: ActionBarProps): JSX.Element {
  const { view, can, ecart } = props;
  const { t } = useI18n();

  if (!can.myTurn && view.phase !== 'playing') {
    return (
      <div className="actions">
        <div className="prompt">{props.seatName(view.currentPlayer)}…</div>
      </div>
    );
  }

  switch (view.phase) {
    case 'bidding': {
      const stats = handStats(view.hand);
      const fate = (bid: Bid): string =>
        bid === Bid.Petite
          ? t.bid.chienFate.petite
          : bid === Bid.Garde
            ? t.bid.chienFate.garde
            : bid === Bid.GardeSans
              ? t.bid.chienFate.gardeSans
              : t.bid.chienFate.gardeContre;
      return (
        <div className="actions">
          <div className="prompt turn">{t.bid.yourTurn}</div>
          <div className="hand-stats">
            {t.bid.handStats(stats.bouts, stats.trumps, stats.kings, formatPoints(stats.points))}
          </div>
          {/* The whole ladder, with what each contract does to the chien and
              how much it multiplies; the ones already outbid stay visible but
              cannot be chosen. */}
          <div className="ladder">
            {CONTRACTS.map((bid) => (
              <button
                key={bid}
                type="button"
                className="rung"
                aria-label={bidLabel(bid, t)}
                disabled={!can.bids.includes(bid)}
                onClick={() => props.onBid(bid)}
              >
                <span className="x">×{MULTIPLIER[bid]}</span>
                <span className="t">
                  <b>{bidLabel(bid, t)}</b>
                  <span>{fate(bid)}</span>
                </span>
              </button>
            ))}
            <button type="button" className="ghost pass" onClick={() => props.onBid(Bid.Pass)}>
              {bidLabel(Bid.Pass, t)}
            </button>
          </div>
        </div>
      );
    }

    case 'calling':
      return (
        <div className="actions">
          <div className="prompt">
            {t.call.heading}. {t.call.detail}
          </div>
          <div className="king-choices">
            {can.calls.map((card) => (
              <button
                key={card}
                type="button"
                className="king-choice"
                onClick={() => props.onCall(card)}
                aria-label={`${t.call.confirm} : ${cardLabel(card, t)}`}
              >
                <CardFace card={card} width={52} />
                {/* The suit, large: it is the whole of the choice. */}
                <svg className="king-suit" viewBox="0 0 20 20" aria-hidden="true">
                  <Pip suit={suitOf(card) as Suit} x={10} y={10} size={19} />
                </svg>
              </button>
            ))}
          </div>
        </div>
      );

    case 'discard':
      return (
        <div className="actions">
          <div className="prompt">
            {t.ecart.heading} · {t.ecart.remaining(ecart.remaining)}
            {ecart.trumpsAllowed > 0 ? ` · ${t.ecart.trumpsShown}` : ''}
          </div>
          <div className="row">
            <button type="button" className="ghost" onClick={props.onAutoEcart}>
              {t.ecart.auto}
            </button>
            <button
              type="button"
              className="primary"
              disabled={!ecart.complete || ecart.error !== null}
              onClick={props.onConfirmEcart}
            >
              {t.ecart.confirm}
            </button>
          </div>
        </div>
      );

    case 'chelem':
      return (
        <div className="actions">
          <div className="prompt">
            {t.chelem.heading} {t.chelem.detail}
          </div>
          <div className="row">
            <button type="button" className="ghost" onClick={() => props.onChelem(false)}>
              {t.chelem.no}
            </button>
            <button type="button" className="primary" onClick={() => props.onChelem(true)}>
              {t.chelem.yes}
            </button>
          </div>
        </div>
      );

    case 'playing':
      if (can.poignee) {
        return (
          <div className="actions">
            <div className="prompt">
              {t.poignee.offer(poigneeLabel(can.poignee, t))}
              <span className="shown-cards">
                {view.hand.filter(isTrump).slice(0, 3).map((c) => (
                  <CardFace key={c} card={c} width={22} />
                ))}
              </span>
            </div>
            <div className="row">
              <button type="button" className="ghost" onClick={() => props.onPoignee(false)}>
                {t.poignee.skip}
              </button>
              <button type="button" className="primary" onClick={() => props.onPoignee(true)}>
                {t.poignee.show}
              </button>
            </div>
          </div>
        );
      }
      if (can.myTurn && props.selected !== undefined && props.selected !== null) {
        const name = cardLabel(props.selected, t);
        return (
          <div className="actions">
            <div className="prompt turn">{t.table.tapAgain}</div>
            <div className="row">
              <button type="button" className="ghost" onClick={props.onCancelPlay}>
                {t.table.otherCard}
              </button>
              <button type="button" className="primary" onClick={props.onConfirmPlay}>
                {t.table.playCard(name)}
              </button>
            </div>
          </div>
        );
      }
      return (
        <div className="actions">
          <div className={`prompt${can.myTurn ? ' turn' : ''}`}>
            {can.myTurn ? t.table.yourTurn : `${props.seatName(view.currentPlayer)}…`}
          </div>
        </div>
      );

    /* c8 ignore next 3 -- finished hands are handled by the score screen */
    default:
      return <div className="actions" />;
  }
}
