import type { JSX } from 'react';
import { Bid, type Card, type CompletedTrick, type HandResult } from '@tarot/engine';
import type { SessionSnapshot } from '@tarot/net';
import { CardFace } from '../cards/CardFace.tsx';
import { useI18n } from '../i18n/index.ts';
import { describeFact, summarize } from '../state/summary.ts';
import { bidLabel, formatPoints, formatSigned } from '../state/labels.ts';

export interface ScoreBreakdownProps {
  result: HandResult | null;
  session: SessionSnapshot;
  onNext(): void;
  /** This device's seat, so the screen can lead with what the hand cost it. */
  self?: number | null;
  /** The chien, when it was turned face up for everyone during the hand. */
  chien?: readonly Card[];
  /** The tricks played face up, for the "what decided it" lines. */
  tricks?: readonly CompletedTrick[];
}

function Line({ label, value, total }: { label: string; value: string; total?: boolean }): JSX.Element {
  return (
    <div className={`line${total ? ' total' : ''}`}>
      <span className="label">{label}</span>
      <span className="value">{value}</span>
    </div>
  );
}

/**
 * The screen people argue over, so every number that went into the score is on
 * it: points, bouts, target, difference, multiplier, each bonus, and who pays
 * whom. Nothing is rolled up. It opens on the one number a player looks for
 * first — what this hand did to them — and keeps "next hand" in reach however
 * long the breakdown runs.
 */
export function ScoreBreakdown({ result, session, onNext, self = null, chien = [], tricks = [] }: ScoreBreakdownProps): JSX.Element {
  const { t } = useI18n();
  const name = (seat: number): string => session.seats[seat]?.name ?? `#${seat + 1}`;

  if (!result) {
    return (
      <div className="screen centred">
        <h2>{t.score.heading}</h2>
        <p className="muted">{t.score.passed}</p>
        <button type="button" className="primary" onClick={onNext}>
          {t.score.next}
        </button>
      </div>
    );
  }

  const partner =
    result.partner !== null && result.partner !== result.taker
      ? t.score.withPartner(name(result.partner))
      : t.score.alone;
  const mine = self !== null ? result.deltas[self] : undefined;
  const contract = bidLabel(result.contract as Bid, t);
  const facts = summarize(result, tricks);

  return (
    <div className="screen" data-testid="score-breakdown">
      <h2>
        {t.score.sentence(
          name(result.taker),
          contract,
          result.made,
          formatPoints(Math.abs(result.diff)),
          self !== null && self === result.taker,
        )}
      </h2>
      <p className="muted" style={{ margin: 0 }}>
        {t.score.takerLabel(name(result.taker))} · {contract} · {partner}
      </p>

      {mine !== undefined && (
        <div className="result-hero" data-testid="your-result">
          <span className="muted">{t.score.forYou}</span>
          <span className={`amount ${mine > 0 ? 'pos' : mine < 0 ? 'neg' : ''}`}>{formatSigned(mine)}</span>
        </div>
      )}

      <div className={`verdict ${result.made ? 'made' : 'failed'}`}>
        {result.made ? t.score.made : t.score.failed}
      </div>

      {facts.length > 0 && (
        <section className="decided" data-testid="decided" aria-label={t.summary.heading}>
          <h3>{t.summary.heading}</h3>
          <ul>
            {facts.map((fact, i) => (
              <li key={i}>{describeFact(fact, t, name, formatPoints)}</li>
            ))}
          </ul>
        </section>
      )}

      {chien.length > 0 && (
        <div style={{ marginBottom: 12 }}>
          <div className="muted" style={{ marginBottom: 4 }}>
            {t.score.chien}
          </div>
          <div className="mini-cards">
            {chien.map((card) => (
              <CardFace key={card} card={card} width={30} />
            ))}
          </div>
        </div>
      )}

      <div className="lines">
        <Line label={t.score.points} value={formatPoints(result.takerPoints)} />
        <Line label={t.score.bouts} value={String(result.bouts)} />
        <Line label={t.score.target} value={String(result.target)} />
        <Line label={t.score.diff} value={formatSigned(result.diff)} />
        {result.petitAuBout !== 0 && (
          <Line label={t.score.petitAuBout} value={formatSigned(result.petitAuBout)} />
        )}
        <Line label={t.score.base} value={formatPoints(result.base)} />
        <Line label={t.score.multiplier} value={`×${result.multiplier}`} />
        {result.poigneeBonus !== 0 && (
          <Line label={t.score.poignee} value={formatSigned(result.poigneeBonus)} />
        )}
        {result.miseres.map((m) => (
          <Line
            key={`${m.player}-${m.kind}`}
            label={t.score.misere(m.kind, name(m.player))}
            value={formatSigned(10 * (result.deltas.length - 1))}
          />
        ))}
        {result.chelemBonus !== 0 && (
          <Line label={t.score.chelem} value={formatSigned(result.chelemBonus)} />
        )}
        <Line label={t.score.total} value={formatSigned(result.score)} total />
      </div>
      <p className="note">{t.score.formula}</p>

      <h3>{t.score.deltas}</h3>
      <table className="scores">
        <thead>
          <tr>
            <th scope="col">{t.score.player}</th>
            <th scope="col">{t.score.thisHand}</th>
            <th scope="col">{t.score.total2}</th>
          </tr>
        </thead>
        <tbody>
          {result.deltas.map((delta, seat) => (
            <tr key={seat} className={seat === self ? 'me' : undefined}>
              <td>{name(seat)}</td>
              <td className={delta > 0 ? 'pos' : delta < 0 ? 'neg' : ''}>{formatSigned(delta)}</td>
              <td>{formatSigned(session.totals[seat] ?? 0)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="sticky-actions">
        <button type="button" className="primary" style={{ width: '100%' }} onClick={onNext}>
          {t.score.next}
        </button>
      </div>
    </div>
  );
}
