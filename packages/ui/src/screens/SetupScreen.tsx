import { useState, type JSX } from 'react';
import { EXCUSE, PETIT, TRUMP_21, type PlayerCount } from '@tarot/engine';
import type { Level } from '@tarot/bots';
import { CardFace } from '../cards/CardFace.tsx';
import { useI18n } from '../i18n/index.ts';
import { formatSigned, levelLabel } from '../state/labels.ts';
import { loadPrefs, savePrefs, type GameConfig, type SavedGame } from '../state/storage.ts';
import { useSettings } from '../state/settings.ts';

export interface SetupScreenProps {
  saved: SavedGame | null;
  onStart(config: GameConfig): void;
  onResume(saved: SavedGame): void;
  onDiscardSaved(): void;
  onRules(): void;
  onSettings(): void;
  onStats(): void;
  onTablePlay(name: string): void;
}

const COUNTS: PlayerCount[] = [3, 4, 5];
const LEVELS: Level[] = ['debutant', 'normal', 'confirme'];

/**
 * Home: the three bouts fanned over the title, the game in progress if there
 * is one, and a new game set up the way it was left last time.
 */
export function SetupScreen({
  saved,
  onStart,
  onResume,
  onDiscardSaved,
  onRules,
  onSettings,
  onStats,
  onTablePlay,
}: SetupScreenProps): JSX.Element {
  const { t, lang, setLang } = useI18n();
  const { settings } = useSettings();
  const [prefs] = useState(loadPrefs);
  const [playerCount, setPlayerCount] = useState<PlayerCount>(prefs.playerCount ?? 4);
  const [level, setLevel] = useState<Level>(prefs.level ?? 'normal');
  const [name, setName] = useState(prefs.name ?? t.setup.defaultName);
  const chosenName = (): string => name.trim() || t.setup.defaultName;

  return (
    <div className="screen">
      <div className="home-top">
        <button type="button" className="small ghost" onClick={onSettings}>
          {t.settings.open}
        </button>
        <button
          type="button"
          className="small ghost"
          onClick={() => setLang(lang === 'fr' ? 'en' : 'fr')}
        >
          {t.app.language}
        </button>
      </div>

      <div className="home-fan" aria-hidden="true">
        <CardFace card={PETIT} width={74} className="fan-left" />
        <CardFace card={EXCUSE} width={74} className="fan-right" />
        <CardFace card={TRUMP_21} width={74} className="fan-mid" />
      </div>

      <div className="home-title">
        <h1>{t.app.title}</h1>
        <span className="sub">{t.app.subtitle}</span>
        <div className="rule" aria-hidden="true">
          ★
        </div>
      </div>

      {saved && (
        <section className="panel" aria-label={t.setup.resume}>
          <div className="muted" style={{ marginBottom: 8 }}>
            {t.setup.playersAt(saved.config.playerCount)} · {t.setup.resumeDetail(saved.session.handsDealt)}
          </div>
          <div className="saved-totals">
            {saved.session.seats.map((seat) => {
              const total = saved.session.totals[seat.seat] ?? 0;
              return (
                <span key={seat.seat}>
                  <b className={total < 0 ? 'neg' : undefined}>{formatSigned(total)}</b>
                  {seat.name}
                </span>
              );
            })}
          </div>
          <div className="stack" style={{ marginTop: 12 }}>
            <button type="button" className="primary" onClick={() => onResume(saved)}>
              {t.setup.resume}
            </button>
            <button type="button" className="small ghost" onClick={onDiscardSaved}>
              {t.setup.discard}
            </button>
          </div>
        </section>
      )}

      <section className="panel" aria-label={t.setup.heading}>
        <h2>{t.setup.heading}</h2>

        <div className="field">
          <label htmlFor="players">{t.setup.players}</label>
          <div className="choices" id="players">
            {COUNTS.map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={playerCount === n}
                onClick={() => setPlayerCount(n)}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <label htmlFor="level">{t.setup.level}</label>
          <div className="choices" id="level">
            {LEVELS.map((l) => (
              <button key={l} type="button" aria-pressed={level === l} onClick={() => setLevel(l)}>
                {levelLabel(l, t)}
              </button>
            ))}
          </div>
          <p className="hint" aria-live="polite">
            {t.levelHint[level]}
          </p>
        </div>

        <div className="field">
          <label htmlFor="name">{t.setup.yourName}</label>
          <input
            id="name"
            type="text"
            value={name}
            maxLength={16}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <button
          type="button"
          className="primary"
          style={{ width: '100%' }}
          onClick={() => {
            savePrefs({ name: chosenName(), playerCount, level });
            onStart({
              playerCount,
              level,
              name: chosenName(),
              pace: settings.pace,
              ...(settings.betterHands ? { betterHands: true } : {}),
              seed: (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0,
            });
          }}
        >
          {t.setup.start}
        </button>
      </section>

      <div className="stack">
        <button type="button" onClick={() => onTablePlay(chosenName())}>
          {t.setup.table}
        </button>
        <button type="button" className="ghost" onClick={onRules}>
          {t.setup.rules}
        </button>
        <button type="button" className="ghost" onClick={onStats}>
          {t.stats.open}
        </button>
      </div>
    </div>
  );
}
