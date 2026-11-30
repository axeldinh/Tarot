import { useEffect, useState, type JSX } from 'react';
import { Bid, LAYOUT, type PlayerView } from '@tarot/engine';
import { useI18n } from '../i18n/index.ts';
import { useGuide, type GuideStep } from '../state/tutorial.ts';

/**
 * The steps that apply to the table as it stands, in the order a hand reaches
 * them. The guide shows the first one not yet read, so a step that comes up
 * together with another (the chien and the ecart) waits its turn.
 */
export function stepsFor(view: PlayerView, myTurn: boolean): GuideStep[] {
  const steps: GuideStep[] = [];
  if (view.phase === 'bidding') steps.push('bidding');
  if (view.phase === 'calling' && myTurn) steps.push('calling');
  if (view.contract !== null && (view.phase === 'discard' || view.phase === 'chelem' || view.phase === 'playing')) {
    steps.push('chien');
  }
  if (view.phase === 'discard' && myTurn && view.taker === view.self) steps.push('ecart');
  if (view.phase === 'playing' && view.tricks.length === 0) steps.push('firstLead');
  if (view.phase === 'playing' && view.tricks.length >= 1) steps.push('bouts');
  return steps;
}

interface CardProps {
  step: GuideStep;
  title: string;
  body: string;
  onGotIt(): void;
  onSkip(): void;
  /** Over the score screen, which has no action bar to sit above. */
  floating?: boolean;
}

function CoachCard({ step, title, body, onGotIt, onSkip, floating }: CardProps): JSX.Element {
  const { t } = useI18n();
  return (
    <div className={floating ? 'coach floating' : 'coach'} role="region" aria-label={t.guide.label} data-step={step}>
      <div className="coach-head">
        <span className="coach-kicker">{t.guide.kicker}</span>
        <b>{title}</b>
      </div>
      <p>{body}</p>
      <div className="coach-actions">
        <button type="button" className="ghost small" onClick={onSkip}>
          {t.guide.skip}
        </button>
        <button type="button" className="primary small" onClick={onGotIt}>
          {t.guide.gotIt}
        </button>
      </div>
    </div>
  );
}

/**
 * The short card that explains each phase of a player's first hand. It is for
 * solo play only: at a shared table nobody is interrupted. It reads the same
 * `PlayerView` the table does and nothing else.
 */
export function GuideCoach({
  view,
  myTurn,
  solo,
}: {
  view: PlayerView;
  myTurn: boolean;
  solo: boolean;
}): JSX.Element | null {
  const { t } = useI18n();
  const guide = useGuide(solo);
  const step = guide.pending(stepsFor(view, myTurn));
  if (step === null) return null;

  const g = t.guide;
  const chienSize = LAYOUT[view.playerCount].chienSize;
  let title: string;
  let body: string;
  switch (step) {
    case 'bidding':
      title = g.bidding.title;
      body = g.bidding.body;
      break;
    case 'calling':
      title = g.calling.title;
      body = g.calling.body;
      break;
    case 'chien':
      title = g.chien.title;
      body =
        view.contract === Bid.GardeSans
          ? g.chien.toTaker(chienSize)
          : view.contract === Bid.GardeContre
            ? g.chien.toDefence(chienSize)
            : g.chien.shown(chienSize);
      break;
    case 'ecart':
      title = g.ecart.title;
      body = g.ecart.body(chienSize);
      break;
    case 'firstLead':
      title = g.firstLead.title;
      body = g.firstLead.body(view.playerCount === 5);
      break;
    case 'bouts':
      title = g.bouts.title;
      body = g.bouts.body;
      break;
    default:
      return null;
  }

  return (
    <CoachCard
      step={step}
      title={title}
      body={body}
      onGotIt={() => guide.dismiss(step)}
      onSkip={guide.skip}
    />
  );
}

/**
 * The last step, shown above the hand's score. Reaching the score is what
 * finishes the guide, so it is marked finished as this appears — the card
 * itself stays until it is read.
 */
export function ScoringCoach({ solo }: { solo: boolean }): JSX.Element | null {
  const { t } = useI18n();
  const guide = useGuide(solo);
  const [shown] = useState(() => guide.pending(['scoring']) === 'scoring');
  const [open, setOpen] = useState(true);

  // The guide is done once its last card has been put in front of the player.
  // Once only: the guide's functions are new on every render.
  useEffect(() => {
    if (!shown) return;
    guide.dismiss('scoring');
    guide.finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown]);

  if (!shown || !open) return null;
  return (
    <CoachCard
      step="scoring"
      floating
      title={t.guide.scoring.title}
      body={t.guide.scoring.body}
      onGotIt={() => setOpen(false)}
      onSkip={() => setOpen(false)}
    />
  );
}
