import { useState, type JSX } from 'react';
import { useI18n } from '../i18n/index.ts';
import { formatSigned } from '../state/labels.ts';
import { BACK_LEVEL, useBackHandler } from '../state/back.ts';
import { CONTRACT_KEYS, clearStats, emptyStats, loadStats, percent } from '../state/stats.ts';

/**
 * The player's record against the bots. It is read once when the screen opens:
 * nothing is being played behind it, so there is nothing to keep in step with.
 */
export function StatsScreen({ onBack }: { onBack(): void }): JSX.Element {
  const { t } = useI18n();
  const [stats, setStats] = useState(loadStats);
  const [confirming, setConfirming] = useState(false);
  useBackHandler(onBack, BACK_LEVEL.screen);

  const rate = (part: number, whole: number): string => {
    const p = percent(part, whole);
    return p === null ? '–' : `${p} %`;
  };

  return (
    <div className="screen stats">
      <div className="screen-head">
        <button type="button" className="small ghost" onClick={onBack}>
          {t.rules.back}
        </button>
      </div>
      <h2>{t.stats.heading}</h2>
      <p className="muted">{t.stats.intro}</p>

      {stats.hands === 0 ? (
        <p className="panel">{t.stats.empty}</p>
      ) : (
        <>
          <div className="stat-grid">
            <div>
              <b>{stats.hands - stats.passedOut}</b>
              <span>{t.stats.hands}</span>
            </div>
            <div>
              <b className={stats.points < 0 ? 'neg' : undefined}>{formatSigned(stats.points)}</b>
              <span>{t.stats.points}</span>
            </div>
            <div>
              <b>{formatSigned(stats.best)}</b>
              <span>{t.stats.best}</span>
            </div>
            <div>
              <b className={stats.worst < 0 ? 'neg' : undefined}>{formatSigned(stats.worst)}</b>
              <span>{t.stats.worst}</span>
            </div>
          </div>

          <section className="panel">
            <h3>{t.stats.asTaker}</h3>
            <div className="stat-row">
              <span>{stats.taken === 0 ? '–' : t.stats.madeOf(stats.takenMade, stats.taken)}</span>
              {stats.taken > 0 && <b>{rate(stats.takenMade, stats.taken)}</b>}
            </div>
            <h3>{t.stats.asDefender}</h3>
            <div className="stat-row">
              <span>{stats.defended === 0 ? '–' : t.stats.wonOf(stats.defendedWon, stats.defended)}</span>
              {stats.defended > 0 && <b>{rate(stats.defendedWon, stats.defended)}</b>}
            </div>
          </section>

          <section className="panel">
            <h3>{t.stats.byContract}</h3>
            {CONTRACT_KEYS.map((key) => {
              const c = stats.contracts[key];
              return (
                <div className="stat-row" key={key}>
                  <span>{t.bid[key]}</span>
                  {c.taken === 0 ? (
                    <span>–</span>
                  ) : (
                    <span>
                      {t.stats.madeOf(c.made, c.taken)} · <b>{rate(c.made, c.taken)}</b>
                    </span>
                  )}
                </div>
              );
            })}
          </section>

          {stats.passedOut > 0 && <p className="muted">{t.stats.passedOut(stats.passedOut)}</p>}

          <button
            type="button"
            className="ghost"
            onClick={() => {
              if (!confirming) return setConfirming(true);
              clearStats();
              setStats(emptyStats());
              setConfirming(false);
            }}
          >
            {confirming ? t.stats.resetConfirm : t.stats.reset}
          </button>
        </>
      )}
    </div>
  );
}
