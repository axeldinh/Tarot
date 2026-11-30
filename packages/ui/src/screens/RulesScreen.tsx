import { useState, type JSX } from 'react';
import { restartTutorial } from '../state/tutorial.ts';
import { useI18n } from '../i18n/index.ts';
import { RULES } from '../rules/content.ts';
import { BACK_LEVEL, useBackHandler } from '../state/back.ts';

/** The rules reference and scoring cheat sheet. All local, works offline. */
export function RulesScreen({ onBack }: { onBack(): void }): JSX.Element {
  const { lang, t } = useI18n();
  const sections = RULES[lang];
  const [replayed, setReplayed] = useState(false);
  useBackHandler(onBack, BACK_LEVEL.screen);

  return (
    <div className="screen rules">
      <div className="screen-head">
        <button type="button" className="small ghost" onClick={onBack}>
          {t.rules.back}
        </button>
      </div>
      <h2>{t.rules.heading}</h2>
      <nav aria-label={t.rules.contents} className="contents">
        {sections.map((section) => (
          <a
            key={section.id}
            href={`#rules-${section.id}`}
            onClick={(e) => {
              // Scroll without adding a history entry: back is the back
              // button's, and it should leave the rules, not the last section.
              e.preventDefault();
              document.getElementById(`rules-${section.id}`)?.scrollIntoView({ behavior: 'smooth' });
            }}
          >
            {section.title}
          </a>
        ))}
      </nav>
      {sections.map((section) => (
        <section key={section.id} id={`rules-${section.id}`}>
          <h3>{section.title}</h3>
          {section.blocks.map((block, i) => {
            if (block.kind === 'p') return <p key={i}>{block.text}</p>;
            if (block.kind === 'ul') {
              return (
                <ul key={i}>
                  {block.items.map((item, j) => (
                    <li key={j}>{item}</li>
                  ))}
                </ul>
              );
            }
            return (
              <table key={i}>
                <thead>
                  <tr>
                    {block.head.map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {block.rows.map((row, j) => (
                    <tr key={j}>
                      {row.map((cell, k) => (
                        <td key={k}>{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            );
          })}
        </section>
      ))}
      <div className="stack" style={{ marginTop: 20 }}>
        <button
          type="button"
          className="ghost"
          onClick={() => {
            restartTutorial();
            setReplayed(true);
          }}
        >
          {t.guide.replay}
        </button>
        <p className="note" role="status">
          {replayed ? t.guide.replayDone : t.guide.replayHint}
        </p>
        <button type="button" onClick={onBack}>
          {t.rules.back}
        </button>
      </div>
    </div>
  );
}
