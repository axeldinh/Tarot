import type { JSX } from 'react';
import { HEARTS, SPADES, CLUBS, DIAMONDS, ROI, DAME, CAVALIER, VALET, suitCard } from '@tarot/engine';
import { CardFace } from '../cards/CardFace.tsx';
import { useI18n } from '../i18n/index.ts';
import { useSettings, type Pace, type Settings } from '../state/settings.ts';
import { BACK_LEVEL, useBackHandler } from '../state/back.ts';

const PACES: Pace[] = ['slow', 'normal', 'fast'];

/** One on/off row, as a real switch: the whole row is the target. */
function Toggle({
  label,
  hint,
  on,
  onChange,
}: {
  label: string;
  hint: string;
  on: boolean;
  onChange(on: boolean): void;
}): JSX.Element {
  return (
    <button type="button" className="setting" role="switch" aria-checked={on} onClick={() => onChange(!on)}>
      <span className="text">
        <b>{label}</b>
        <span>{hint}</span>
      </span>
      <span className="switch" aria-hidden="true" />
    </button>
  );
}

/**
 * The player's preferences, saved on this device. The card preview at the top
 * shows the deck as it will be drawn, so the two display switches can be tried
 * before going back to the table.
 */
export function SettingsScreen({ onBack }: { onBack(): void }): JSX.Element {
  const { t, lang, setLang } = useI18n();
  const { settings, update } = useSettings();
  useBackHandler(onBack, BACK_LEVEL.screen);
  const flag = (key: keyof Omit<Settings, 'pace'>) => ({
    on: settings[key],
    onChange: (on: boolean) => update({ [key]: on }),
  });

  return (
    <div className="screen settings">
      <div className="screen-head">
        <button type="button" className="small ghost" onClick={onBack}>
          {t.rules.back}
        </button>
      </div>
      <h2>{t.settings.heading}</h2>

      <h3>{t.settings.game}</h3>
      <div className="group">
        <div className="setting static">
          <span className="text">
            <b id="pace-label">{t.settings.pace}</b>
            <span>{t.settings.paceHint}</span>
          </span>
        </div>
        <div className="choices" role="group" aria-labelledby="pace-label" style={{ margin: '0 12px 12px' }}>
          {PACES.map((pace) => (
            <button
              key={pace}
              type="button"
              aria-pressed={settings.pace === pace}
              onClick={() => update({ pace })}
            >
              {t.settings.paces[pace]}
            </button>
          ))}
        </div>
        <Toggle label={t.settings.confirmPlay} hint={t.settings.confirmPlayHint} {...flag('confirmPlay')} />
        <Toggle label={t.settings.betterHands} hint={t.settings.betterHandsHint} {...flag('betterHands')} />
      </div>

      <h3>{t.settings.display}</h3>
      <div className="group">
        <div className="settings-preview" aria-hidden="true">
          <CardFace card={suitCard(SPADES, ROI)} width={46} />
          <CardFace card={suitCard(HEARTS, DAME)} width={46} />
          <CardFace card={suitCard(CLUBS, CAVALIER)} width={46} />
          <CardFace card={suitCard(DIAMONDS, VALET)} width={46} />
          <CardFace card={suitCard(CLUBS, 7)} width={46} />
          <CardFace card={suitCard(DIAMONDS, 9)} width={46} />
        </div>
        <Toggle label={t.settings.largeCards} hint={t.settings.largeCardsHint} {...flag('largeCards')} />
        <Toggle label={t.settings.fourColour} hint={t.settings.fourColourHint} {...flag('fourColour')} />
        <Toggle label={t.settings.leftHanded} hint={t.settings.leftHandedHint} {...flag('leftHanded')} />
        <div className="setting static">
          <span className="text">
            <b id="lang-label">{t.settings.language}</b>
          </span>
          <div className="choices" role="group" aria-labelledby="lang-label">
            <button type="button" aria-pressed={lang === 'fr'} onClick={() => setLang('fr')} lang="fr">
              Français
            </button>
            <button type="button" aria-pressed={lang === 'en'} onClick={() => setLang('en')} lang="en">
              English
            </button>
          </div>
        </div>
      </div>

      <h3>{t.settings.device}</h3>
      <div className="group">
        <Toggle label={t.settings.keepAwake} hint={t.settings.keepAwakeHint} {...flag('keepAwake')} />
        <Toggle label={t.settings.sound} hint={t.settings.soundHint} {...flag('sound')} />
        <Toggle label={t.settings.haptics} hint={t.settings.hapticsHint} {...flag('haptics')} />
      </div>
    </div>
  );
}
