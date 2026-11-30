import type { JSX } from 'react';
import type { PlayerView } from '@tarot/engine';
import { useI18n } from '../i18n/index.ts';
import { tally, type BoutWhere } from '../state/insight.ts';
import { formatPoints } from '../state/labels.ts';

export interface RoundScoreProps {
  view: PlayerView;
}

/**
 * Where the hand in progress stands: card points won in tricks so far against
 * what the taker would need with the bouts won so far, and where each of the
 * three bouts has gone. Live for the whole round — the ecart (and, on a Garde
 * Sans, the chien) only settle the final score once the hand is over, so this
 * is a running look at the tricks alone, exactly what a player at a real table
 * could count for themselves.
 */
export function RoundScore({ view }: RoundScoreProps): JSX.Element | null {
  const { t } = useI18n();
  const live = tally(view);
  if (!live) return null;

  const taker = live.takerPoints2 / 2;
  const share = (n: number) => `${Math.min(100, (n / 91) * 100).toFixed(1)}%`;
  const bouts: Array<{ key: 'petit' | 'vingtEtUn' | 'excuse'; glyph: string; where: BoutWhere }> = [
    { key: 'petit', glyph: '1', where: live.bouts.petit },
    { key: 'vingtEtUn', glyph: '21', where: live.bouts.vingtEtUn },
    { key: 'excuse', glyph: '★', where: live.bouts.excuse },
  ];

  return (
    <div className="round-score" data-testid="round-score" role="group" aria-label={t.a11y.tally}>
      <div className="tally">
        <span>
          <b>{t.table.takerHas(formatPoints(taker), live.target)}</b>
          {' · '}
          {t.table.defenceHas(formatPoints(live.defencePoints2 / 2))}
        </span>
        <span className="bar" aria-hidden="true">
          <span className="fill" style={{ width: share(taker) }} />
          <span className="mark" style={{ left: share(live.target) }} />
        </span>
      </div>
      <div className="bouts" role="list" aria-label={t.table.boutCount(live.takerBouts)}>
        {bouts.map((b) => (
          <span
            key={b.key}
            role="listitem"
            className={`bout ${b.where}${b.key === 'excuse' ? ' excuse' : ''}`}
            title={`${t.table.bouts[b.key]} : ${t.table.boutWhere[b.where]}`}
            aria-label={`${t.table.bouts[b.key]} : ${t.table.boutWhere[b.where]}`}
          >
            {b.glyph}
          </span>
        ))}
      </div>
    </div>
  );
}
