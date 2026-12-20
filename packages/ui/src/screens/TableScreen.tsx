import { useCallback, useEffect, useMemo, useRef, useState, type JSX } from 'react';
import { auction, standing } from '../state/insight.ts';
import { useWakeLock } from '../state/useWakeLock.ts';
import { useFeedback } from '../state/useFeedback.ts';
import { useSettings } from '../state/settings.ts';
import { BACK_LEVEL, useBackHandler } from '../state/back.ts';
import {
  Bid,
  LAYOUT,
  isBout,
  isKing,
  isTrump,
  type Card,
  type PlayerView,
  type PoigneeDeclaration,
  type PoigneeKind,
} from '@tarot/engine';
import { CONFIG, chooseEcart } from '@tarot/bots';
import type { SessionSnapshot } from '@tarot/net';
import { ActionBar } from '../components/ActionBar.tsx';
import { CardFace } from '../cards/CardFace.tsx';
import { BidHint } from '../components/BidHint.tsx';
import { CalledKing } from '../components/CalledKing.tsx';
import { GuideCoach } from '../components/GuideCoach.tsx';
import { Hand } from '../components/Hand.tsx';
import { TrickHistory } from '../components/LastTrick.tsx';
import { PlayerBadge } from '../components/PlayerBadge.tsx';
import { ReactionPicker, SeatReaction } from '../components/Reactions.tsx';
import { RoundScore } from '../components/RoundScore.tsx';
import { Scoreboard } from '../components/Scoreboard.tsx';
import { Sheet } from '../components/Sheet.tsx';
import { LiveAnnouncer } from '../components/LiveAnnouncer.tsx';
import { Toast } from '../components/Toast.tsx';
import { TrickArea, seatAnchor } from '../components/TrickArea.tsx';
import { useI18n } from '../i18n/index.ts';
import { bidLabel, cardLabel, illegalLabel, poigneeLabel } from '../state/labels.ts';
import { affordances, ecartState, reasonFor } from '../state/moves.ts';
import type { GameApi } from '../state/gameApi.ts';

const DOT = '·';

export interface TableScreenProps {
  game: GameApi;
  view: PlayerView;
  session: SessionSnapshot;
  onRules(): void;
  /** Absent where there is no settings screen to go to (tests). */
  onSettings?(): void;
  onQuit(): void;
  /** Solo play: the first-hand guide and the bid hint exist here and nowhere else. */
  solo?: boolean;
}

export function TableScreen({ game, view, session, onRules, onSettings, onQuit, solo = false }: TableScreenProps): JSX.Element {
  const { t } = useI18n();
  const { settings } = useSettings();
  const [chosen, setChosen] = useState<Card[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [lastTrickOpen, setLastTrickOpen] = useState(false);
  /** The menu's quit button asks once more before it throws a game away. */
  const [confirmQuit, setConfirmQuit] = useState(false);

  // Phones dim and lock between turns; keep the screen on while a hand is dealt.
  useWakeLock(settings.keepAwake);
  useFeedback(view);
  // Back during a hand opens the menu, where quitting is one more deliberate tap.
  useBackHandler(() => setMenuOpen(true), BACK_LEVEL.screen);
  /** With confirm-before-play on, the card a first tap has lifted. */
  const [selected, setSelected] = useState<Card | null>(null);
  /** Which hand the player waved the poignee offer away in. */
  const [poigneeDeclined, setPoigneeDeclined] = useState<number | null>(null);
  /** The poignee just declared, laid face up on the felt for a few seconds. */
  const [poigneeShown, setPoigneeShown] = useState<PoigneeDeclaration | null>(null);

  // A new hand starts every trick count back at zero; carrying the sheet's
  // open flag across that would pop up the previous hand's last trick again
  // the moment this hand's own first trick lands.
  useEffect(() => setLastTrickOpen(false), [session.handsDealt]);

  const lastTrick = view.tricks[view.tricks.length - 1] ?? null;
  // On a Petite or a Garde the chien was turned face up, so the taker's chien
  // stays consultable for the rest of the hand (a Garde sans / contre never shows it).
  const hasChien = view.revealedChien.length > 0 && view.taker !== null;

  const base = affordances(view);
  const can =
    base.poignee && poigneeDeclined === session.handsDealt ? { ...base, poignee: null } : base;
  const chienSize = LAYOUT[view.playerCount].chienSize;
  const ecart = ecartState(view.hand, chosen, chienSize);

  const seatName = useCallback(
    (seat: number) => session.seats[seat]?.name ?? `#${seat + 1}`,
    [session],
  );

  const tricksBy = useMemo(() => {
    const counts = new Array<number>(view.playerCount).fill(0);
    for (const trick of view.tricks) counts[trick.winner] = (counts[trick.winner] as number) + 1;
    return counts;
  }, [view.tricks, view.playerCount]);

  // Seats other than yours, running anticlockwise from your left.
  const others = useMemo(
    () =>
      Array.from({ length: view.playerCount - 1 }, (_, i) => (view.self + i + 1) % view.playerCount),
    [view.self, view.playerCount],
  );

  const playable = useMemo<Set<Card>>(() => {
    if (view.phase === 'discard' && can.myTurn) {
      return new Set(view.hand.filter((c) => !ecart.forbidden.has(c)));
    }
    return new Set(can.legal);
  }, [view.phase, view.hand, can.myTurn, can.legal, ecart.forbidden]);

  const onCardTap = useCallback(
    (card: Card) => {
      if (view.phase === 'discard') {
        setChosen((current) =>
          current.includes(card)
            ? current.filter((c) => c !== card)
            : current.length < chienSize
              ? [...current, card]
              : current,
        );
        return;
      }
      if (settings.confirmPlay) {
        // First tap lifts it; tapping the lifted card again plays it.
        if (selected !== card) {
          setSelected(card);
          return;
        }
      }
      setSelected(null);
      game.play({ type: 'PlayCard', player: view.self, card });
    },
    [view.phase, view.self, chienSize, game, settings.confirmPlay, selected],
  );

  // A poignee's trumps are shown to the whole table: keep them on the felt long
  // enough to read (tap to dismiss), and in the sheet for the rest of the hand.
  useEffect(() => {
    if (!poigneeShown) return;
    const timer = setTimeout(() => setPoigneeShown(null), 7000);
    return () => clearTimeout(timer);
  }, [poigneeShown]);
  useEffect(() => setPoigneeShown(null), [session.handsDealt]);

  // What another player declares is news: say it once, as it happens.
  const seen = useRef({ poignees: view.poignees.length, partner: view.partner, chelem: view.chelemAnnouncedBy });
  useEffect(() => {
    const before = seen.current;
    seen.current = { poignees: view.poignees.length, partner: view.partner, chelem: view.chelemAnnouncedBy };
    const news: string[] = [];
    for (const declared of view.poignees.slice(before.poignees)) {
      // The trumps are laid on the table for everyone, the declarer included.
      setPoigneeShown(declared);
      if (declared.player !== view.self) {
        news.push(t.poignee.shownBy(seatName(declared.player), poigneeLabel(declared.kind, t)));
      }
    }
    if (before.chelem === null && view.chelemAnnouncedBy !== null && view.chelemAnnouncedBy !== view.self) {
      news.push(t.chelem.announcedBy(seatName(view.chelemAnnouncedBy)));
    }
    if (
      before.partner === null &&
      view.partner !== null &&
      view.partner !== view.taker &&
      view.partner !== view.self
    ) {
      news.push(t.table.partnerRevealed(seatName(view.partner)));
    }
    if (news.length > 0) setNote(news.join(' · '));
  }, [view.poignees, view.partner, view.chelemAnnouncedBy, view.self, view.taker, seatName, t]);

  // A lifted card is only good for the turn it was lifted in.
  const playsSoFar = (view.currentTrick?.plays.length ?? 0) + view.tricks.length * view.playerCount;
  useEffect(() => setSelected(null), [playsSoFar, view.phase, session.handsDealt]);

  const onBlocked = useCallback(
    (card: Card) => {
      // The ecart has its own reasons for refusing a card, not the ones about
      // following suit.
      if (view.phase === 'discard') {
        if (isKing(card)) setNote(t.ecart.noKing);
        else if (isBout(card)) setNote(t.ecart.noBout);
        else if (isTrump(card)) setNote(t.ecart.tooManyTrumps);
        return;
      }
      if (!can.myTurn) return;
      const reason = reasonFor(view, card);
      if (reason) setNote(illegalLabel(reason, t));
    },
    [view, can.myTurn, t],
  );

  // Only while a card is actually being asked for. During the bidding the
  // action bar is already carrying it, and two things saying the same thing is
  // one too many.
  const yourTurn = can.myTurn && view.phase === 'playing';

  const contractChip =
    view.contract !== null ? (
      <>
        {bidLabel(view.contract as Bid, t)} <span className="by">{DOT} {seatName(view.taker as number)}</span>
      </>
    ) : (
      t.phase[view.phase]
    );

  const auctionSoFar = view.phase === 'bidding' ? auction(view) : [];
  const best = view.phase === 'bidding' ? standing(view) : null;
  const selfRole =
    view.taker === view.self
      ? t.table.taker
      : view.partner === view.self && view.partner !== view.taker
        ? t.table.partner
        : view.taker !== null && view.phase !== 'discard'
          ? t.table.defence
          : null;

  return (
    <>
      <div className="topbar">
        <span className="contract-chip">{contractChip}</span>
        <span className="spacer" />
        {session.undoAvailable && game.undo && (
          <button type="button" className="small ghost" onClick={game.undo}>
            {t.table.undo}
          </button>
        )}
        <button type="button" className="small ghost" onClick={() => setMenuOpen(true)}>
          {t.table.menu}
        </button>
      </div>

      <LiveAnnouncer view={view} seatName={seatName} />

      <RoundScore view={view} />

      {view.phase === 'bidding' && (
        <div className="auction" aria-label={t.phase.bidding}>
          {auctionSoFar.map((entry) => (
            <span
              key={entry.seat}
              className={`chip${entry.current ? ' current' : ''}${entry.bid !== null && entry.bid !== Bid.Pass ? ' bid' : ''}`}
            >
              {entry.current ? (
                `${seatName(entry.seat)}…`
              ) : (
                <>
                  {seatName(entry.seat)} <b>{bidLabel(entry.bid as Bid, t)}</b>
                </>
              )}
            </span>
          ))}
          <span className="chip">
            {best ? t.bid.toBeat(bidLabel(best.bid, t), seatName(best.seat)) : t.bid.nothingYet}
          </span>
        </div>
      )}

      <div className="table">
        {lastTrick && (
          <button
            type="button"
            className="last-trick-mini"
            aria-label={t.table.lastTrick}
            aria-describedby="last-trick-desc"
            onClick={() => setLastTrickOpen(true)}
          >
            <span className="title">{t.table.lastTrick}</span>
            <span id="last-trick-desc" className="sr-only">
              {lastTrick.plays
                .map((p) => t.a11y.cardBy(cardLabel(p.card as Card, t), seatName(p.player)))
                .join(', ')}
            </span>
            <span className="cards">
              {lastTrick.plays.map((play) => (
                <span
                  key={play.card}
                  className={play.player === lastTrick.winner ? 'winner' : undefined}
                >
                  <CardFace card={play.card as Card} width={22} />
                </span>
              ))}
            </span>
          </button>
        )}
        {hasChien && !view.chien && (
          <button
            type="button"
            className="last-trick-mini chien-mini"
            onClick={() => setLastTrickOpen(true)}
          >
            <span className="title">{t.chien.button}</span>
          </button>
        )}
        <TrickArea
          view={view}
          cardWidth={54}
          waitingFor={seatName(view.currentPlayer)}
          seatName={seatName}
        />
        {poigneeShown && (
          <button
            type="button"
            className="poignee-shown"
            data-testid="poignee-shown"
            onClick={() => setPoigneeShown(null)}
          >
            <span className="title">
              {t.poignee.shownCards(seatName(poigneeShown.player), poigneeLabel(poigneeShown.kind, t))}
            </span>
            <span className="cards">
              {poigneeShown.cards.map((card) => (
                <CardFace key={card} card={card as Card} width={30} />
              ))}
            </span>
          </button>
        )}
        {others.map((seat, i) => {
          const info = session.seats[seat];
          if (!info) return null;
          const anchor = seatAnchor(i + 1, view.playerCount);
          return (
            <div key={seat} className={`seat seat-${anchor.side}`} style={anchor.style}>
              <SeatReaction game={game} seat={seat} />
              <PlayerBadge seat={info} view={view} tricks={tricksBy[seat] as number} />
            </div>
          );
        })}
      </div>

      <div className="actions-wrap">
        <Toast
          message={note ?? game.rejection?.message ?? null}
          onDone={() => {
            setNote(null);
            game.dismissRejection();
          }}
        />
        {solo && <GuideCoach view={view} myTurn={can.myTurn} solo />}
        {solo && view.phase === 'bidding' && can.myTurn && <BidHint view={view} />}
        <ActionBar
        view={view}
        can={can}
        ecart={ecart}
        seatName={seatName}
        onBid={(bid) => game.play({ type: 'Bid', player: view.self, bid })}
        onCall={(card) => game.play({ type: 'CallKing', player: view.self, card })}
        onAutoEcart={() =>
          setChosen(chooseEcart(view.hand, chienSize, CONFIG.normal.ecart))
        }
        onConfirmEcart={() => {
          game.play({ type: 'Discard', player: view.self, cards: chosen });
          setChosen([]);
        }}
        onChelem={(announce) =>
          game.play({ type: 'AnnounceChelem', player: view.self, announce })
        }
        selected={settings.confirmPlay ? selected : null}
        onConfirmPlay={() => selected !== null && onCardTap(selected)}
        onCancelPlay={() => setSelected(null)}
        onPoignee={(show) => {
          // Waving the offer away just puts the hand back in charge; the window
          // closes for real when the first card is played.
          if (!show || !can.poignee) {
            setPoigneeDeclined(session.handsDealt);
            return;
          }
          game.play({
            type: 'AnnouncePoignee',
            player: view.self,
            kind: can.poignee as PoigneeKind,
          });
        }}
        />
      </div>

      <ReactionPicker game={game} self={view.self} />

      <div className="self-strip">
        <span className="name">{seatName(view.self)}</span>
        {selfRole && <span className="role">{selfRole}</span>}
        {view.taker === view.self && view.calledCard !== null && <CalledKing card={view.calledCard} />}
        {view.tricks.length > 0 && <span>{t.table.tricks(tricksBy[view.self] as number)}</span>}
        {view.dealer === view.self && <span>{t.table.dealer}</span>}
      </div>

      <Hand
        cards={view.hand}
        playable={playable}
        chosen={new Set(view.phase === 'discard' ? chosen : selected !== null ? [selected] : [])}
        fromChien={view.phase === 'discard' && view.chien ? new Set(view.chien) : undefined}
        cardWidth={58}
        choosing={can.myTurn && (view.phase === 'playing' || view.phase === 'discard')}
        onPlay={onCardTap}
        onBlocked={onBlocked}
        highlight={yourTurn}
      />


      {menuOpen && (
        <Sheet
          title={t.table.menu}
          onClose={() => {
            setMenuOpen(false);
            setConfirmQuit(false);
          }}
        >
          <Scoreboard session={session} />
          <div className="stack" style={{ marginTop: 16 }}>
            <button type="button" onClick={onRules}>
              {t.table.rules}
            </button>
            {onSettings && (
              <button type="button" onClick={onSettings}>
                {t.settings.open}
              </button>
            )}
            {confirmQuit ? (
              <>
                <p className="note" role="alert">
                  {game.undo ? t.table.quitSoloNote : t.table.quitTableNote}
                </p>
                <button type="button" className="danger" onClick={onQuit}>
                  {t.table.quitConfirm}
                </button>
              </>
            ) : (
              <button type="button" className="ghost" onClick={() => setConfirmQuit(true)}>
                {t.table.quit}
              </button>
            )}
          </div>
        </Sheet>
      )}

      {lastTrickOpen && (lastTrick || hasChien || view.poignees.length > 0) && (
        <Sheet title={t.table.allTricks} onClose={() => setLastTrickOpen(false)}>
          {hasChien && view.taker !== null && (
            <div className="sheet-section" data-testid="sheet-chien">
              <h3>{t.chien.ofTaker(seatName(view.taker))}</h3>
              <div className="sheet-cards">
                {view.revealedChien.map((card) => (
                  <CardFace key={card} card={card as Card} width={44} ariaLabel={cardLabel(card as Card, t)} />
                ))}
              </div>
            </div>
          )}
          {view.poignees.length > 0 && (
            <div className="sheet-section" data-testid="sheet-poignees">
              <h3>{t.poignee.heading}</h3>
              {view.poignees.map((p) => (
                <div key={`${p.player}-${p.kind}`}>
                  <p className="note">{t.poignee.shownCards(seatName(p.player), poigneeLabel(p.kind, t))}</p>
                  <div className="sheet-cards">
                    {p.cards.map((card) => (
                      <CardFace key={card} card={card as Card} width={30} ariaLabel={cardLabel(card as Card, t)} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
          <TrickHistory tricks={view.tricks} seatName={seatName} />
        </Sheet>
      )}
    </>
  );
}
