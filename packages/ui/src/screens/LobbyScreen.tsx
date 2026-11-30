import { useState, type JSX } from 'react';
import type { SessionSnapshot, SeatKind } from '@tarot/net';
import { InviteQr } from '../components/InviteQr.tsx';
import { SeatList } from '../components/SeatList.tsx';
import { useI18n } from '../i18n/index.ts';

export interface LobbyScreenProps {
  session: SessionSnapshot;
  self: number | null;
  isOwner: boolean;
  onSetSeat(seat: number, kind: SeatKind, level?: string): void;
  onStart(): void;
  onLeave(): void;
  rejection: string | null;
  /** The code to read out to other players, for the device running an online table. */
  code?: string | null;
}

/** Who is at the table, and — for the device running it — the deal button. */
export function LobbyScreen({
  session,
  self,
  isOwner,
  onSetSeat,
  onStart,
  onLeave,
  rejection,
  code,
}: LobbyScreenProps): JSX.Element {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const invite = code ? inviteLink(code) : '';
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const waiting = session.seats.filter(
    (s) => s.kind === 'human' && !s.connected && !s.standIn && !s.awaitingReturn,
  ).length;

  return (
    <div className="screen">
      <h2>{t.table_play.lobby}</h2>
      {code && (
        <p className="muted">
          {t.table_play.shareCode}
          <br />
          <strong data-testid="table-code" className="table-code">
            {code}
          </strong>
        </p>
      )}
      {code && (
        <div className="row-buttons">
          {canShare && (
            <button
              type="button"
              className="primary"
              onClick={() =>
                void navigator.share({ title: t.app.title, text: t.table_play.shareText(code), url: invite }).catch(() => {})
              }
            >
              {t.table_play.shareLink}
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              void navigator.clipboard
                ?.writeText(invite)
                .then(() => setCopied(true))
                .catch(() => {})
            }
          >
            {copied ? t.table_play.copied : t.table_play.copyCode}
          </button>
        </div>
      )}
      {code && isOwner && <InviteQr link={invite} />}
      <p className="muted">{waiting > 0 ? t.table_play.waiting : ''}</p>
      {session.betterHands && (
        <p className="note" data-testid="better-hands-note">
          {t.table_play.betterHandsNote}
        </p>
      )}

      <SeatList seats={session.seats} self={self} canArrange={isOwner} onSetSeat={onSetSeat} />

      {rejection && <p className="note" style={{ color: 'var(--danger)' }}>{rejection}</p>}

      <div className="stack" style={{ marginTop: 20 }}>
        {isOwner && (
          <button type="button" className="primary" disabled={waiting > 0} onClick={onStart}>
            {t.table_play.startGame}
          </button>
        )}
        <button type="button" className="ghost" onClick={onLeave}>
          {t.table_play.leaveTable}
        </button>
      </div>
    </div>
  );
}

/**
 * A link that opens this app straight on the join screen with the code filled
 * in: the same page, with `?table=` added. Nothing about the table travels in
 * it but the code the players would otherwise read out.
 */
export function inviteLink(code: string): string {
  const here = globalThis.location;
  if (!here) return `?table=${code}`;
  return `${here.origin}${here.pathname}?table=${encodeURIComponent(code)}`;
}

/** The code an invite link carries, if this page was opened from one. */
export function codeFromLink(search: string): string | null {
  const code = new URLSearchParams(search).get('table');
  return code && /^[a-z0-9]{4,12}$/i.test(code) ? code.toLowerCase() : null;
}
