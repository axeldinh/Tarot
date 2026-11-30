import type { JSX } from 'react';
import type { PlayerView } from '@tarot/engine';
import type { SeatInfo } from '@tarot/net';
import { useI18n } from '../i18n/index.ts';
import { bidLabel } from '../state/labels.ts';
import { CalledKing } from './CalledKing.tsx';

export interface PlayerBadgeProps {
  seat: SeatInfo;
  view: PlayerView;
  tricks: number;
}

/** Name, bid and trick count for one of the other players. */
export function PlayerBadge({ seat, view, tricks }: PlayerBadgeProps): JSX.Element {
  const { t } = useI18n();
  const bid = view.bids[seat.seat];
  const isTaker = view.taker === seat.seat;
  const isPartner = view.partner === seat.seat && view.partner !== view.taker;
  const active = view.currentPlayer === seat.seat && view.phase !== 'done' && view.phase !== 'passed';

  // A seat whose phone has dropped is worth saying out loud: the table is
  // either waiting for them or being played by a stand-in.
  const away = seat.kind === 'human' && (seat.awaitingReturn || seat.standIn);

  return (
    <div
      className={`badge${active ? ' active' : ''}${away ? ' away' : ''}`}
      data-testid={`badge-${seat.seat}`}
    >
      <span className="name">
        {seat.name}
        {view.dealer === seat.seat && (
          <span className="dealer" title={t.table.dealer}>
            {t.table.dealerTag}
          </span>
        )}
      </span>
      <span className="meta">
        {/* The bid only means anything while bidding is still open — once the
            contract is set it is history, not news, and leaving it up reads
            as a lower bid that somehow beat the one that actually won. */}
        {view.phase === 'bidding' ? (bid === null || bid === undefined ? '—' : bidLabel(bid, t)) : ''}
        {view.tricks.length > 0 ? ` · ${t.table.tricks(tricks)}` : ''}
      </span>
      {(isTaker || isPartner) && (
        <span className="role">
          {isTaker ? t.table.taker : t.table.partner}
          {/* The call belongs with whoever made it. */}
          {isTaker && view.calledCard !== null && <CalledKing card={view.calledCard} />}
        </span>
      )}
      {away && (
        <span className="away-note">
          {seat.awaitingReturn ? t.table_play.reconnecting : t.table_play.standIn}
        </span>
      )}
    </div>
  );
}
