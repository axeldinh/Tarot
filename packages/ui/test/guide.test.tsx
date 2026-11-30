import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Bid, type Action } from '@tarot/engine';
import { GameHost } from '@tarot/net';
import { I18nContext, en, fr } from '../src/i18n/index.ts';
import { RulesScreen } from '../src/screens/RulesScreen.tsx';
import { TableScreen } from '../src/screens/TableScreen.tsx';
import { ScoringCoach, stepsFor } from '../src/components/GuideCoach.tsx';
import { hintReason } from '../src/components/BidHint.tsx';
import type { SoloGameApi } from '../src/state/useSoloGame.ts';
import { resetBackStack } from '../src/state/back.ts';
import { adviseBid } from '@tarot/bots';
import {
  freshTutorial,
  guideActive,
  loadTutorial,
  restartTutorial,
  saveTutorial,
} from '../src/state/tutorial.ts';
import { installBrokenStorage, installStorage } from './setup.ts';

afterEach(cleanup);

function setup(playerCount: 3 | 4 | 5 = 4) {
  const host = new GameHost({
    playerCount,
    seats: Array.from({ length: playerCount }, (_, seat) => ({
      name: seat === 0 ? 'Moi' : `B${seat}`,
      kind: seat === 0 ? ('human' as const) : ('bot' as const),
      ...(seat === 0 ? {} : { level: 'debutant' as const }),
    })),
    seed: 4242,
    dealer: playerCount - 1,
    allowUndo: true,
    botDelayMs: 0,
    schedule: (fn) => fn(),
  });
  const api = (): SoloGameApi => ({
    seat: 0,
    token: 'test',
    view: host.viewFor(0),
    session: host.getSession(),
    rejection: null,
    play: (action: Action) => void host.submit(0, action),
    undo: () => void host.undo(0),
    nextHand: () => void host.nextHand(),
    dismissRejection: () => {},
  });
  return { host, api };
}

function show(api: () => SoloGameApi, solo: boolean, lang: 'fr' | 'en' = 'fr') {
  const game = api();
  return render(
    <I18nContext.Provider value={{ lang, t: lang === 'fr' ? fr : en, setLang: () => {} }}>
      <TableScreen
        solo={solo}
        game={game}
        view={game.view as NonNullable<SoloGameApi['view']>}
        session={game.session as NonNullable<SoloGameApi['session']>}
        onRules={() => {}}
        onQuit={() => {}}
      />
    </I18nContext.Provider>,
  );
}

beforeEach(() => {
  installStorage();
  resetBackStack();
});

describe('the guide state', () => {
  it('starts fresh, and shrugs off junk in storage', () => {
    expect(guideActive(loadTutorial())).toBe(true);
    for (const junk of ['not json', 'null', '7', '{"seen":"x","finished":"yes"}', '{"seen":["nope","bidding"]}']) {
      localStorage.setItem('tarot.tutorial.v1', junk);
      const t = loadTutorial();
      expect(t.finished).toBe(false);
      expect(t.skipped).toBe(false);
      expect(t.seen.every((s) => s === 'bidding')).toBe(true);
    }
  });

  it('is over once finished or skipped, and restarts from the rules', () => {
    saveTutorial({ ...freshTutorial(), finished: true });
    expect(guideActive(loadTutorial())).toBe(false);
    saveTutorial({ ...freshTutorial(), skipped: true });
    expect(guideActive(loadTutorial())).toBe(false);
    restartTutorial();
    expect(loadTutorial()).toEqual(freshTutorial());
  });

  it('survives a store that throws', () => {
    installBrokenStorage();
    expect(guideActive(loadTutorial())).toBe(true);
    expect(() => saveTutorial({ ...freshTutorial(), skipped: true })).not.toThrow();
  });
});

describe('the guide at the table', () => {
  it('explains the bidding in solo play, one step at a time, and remembers it', () => {
    const { api } = setup();
    show(api, true);
    expect(screen.getByRole('region', { name: fr.guide.label }).textContent).toContain(fr.guide.bidding.title);
    fireEvent.click(screen.getByText(fr.guide.gotIt));
    expect(screen.queryByRole('region', { name: fr.guide.label })).toBeNull();
    expect(loadTutorial().seen).toEqual(['bidding']);

    cleanup();
    show(api, true);
    expect(screen.queryByRole('region', { name: fr.guide.label })).toBeNull();
  });

  it('speaks English too', () => {
    const { api } = setup();
    show(api, true, 'en');
    expect(screen.getByRole('region', { name: en.guide.label }).textContent).toContain(en.guide.bidding.title);
  });

  it('can be skipped for good', () => {
    const { api } = setup();
    show(api, true);
    fireEvent.click(screen.getByText(fr.guide.skip));
    expect(screen.queryByRole('region', { name: fr.guide.label })).toBeNull();
    expect(guideActive(loadTutorial())).toBe(false);
  });

  it('never appears at a shared table', () => {
    const { api } = setup();
    show(api, false);
    expect(screen.queryByRole('region', { name: fr.guide.label })).toBeNull();
    expect(screen.queryByText(fr.hint.button)).toBeNull();
    expect(loadTutorial()).toEqual(freshTutorial());
  });

  it('picks its steps from the phase and the player count', () => {
    const { host } = setup(5);
    const view = host.viewFor(0)!;
    expect(stepsFor(view, true)).toEqual(['bidding']);
    expect(stepsFor({ ...view, phase: 'calling', contract: Bid.Garde, taker: 0 }, true)).toEqual(['calling']);
    expect(stepsFor({ ...view, phase: 'calling' }, false)).toEqual([]);
    const playing = { ...view, phase: 'playing' as const, contract: Bid.Garde, tricks: [] };
    expect(stepsFor(playing, false)).toEqual(['chien', 'firstLead']);
    expect(stepsFor({ ...playing, tricks: [{} as never] }, false)).toEqual(['chien', 'bouts']);
  });

  it('finishes the guide when the score is reached', () => {
    saveTutorial({ ...freshTutorial(), seen: ['bidding'] });
    render(
      <I18nContext.Provider value={{ lang: 'fr', t: fr, setLang: () => {} }}>
        <ScoringCoach solo />
      </I18nContext.Provider>,
    );
    expect(screen.getByRole('region', { name: fr.guide.label }).textContent).toContain(fr.guide.scoring.title);
    expect(loadTutorial().finished).toBe(true);
    fireEvent.click(screen.getByText(fr.guide.gotIt));
    expect(screen.queryByRole('region', { name: fr.guide.label })).toBeNull();
  });

  it('can be replayed from the rules', () => {
    saveTutorial({ finished: true, skipped: true, seen: ['bidding'] });
    render(
      <I18nContext.Provider value={{ lang: 'fr', t: fr, setLang: () => {} }}>
        <RulesScreen onBack={() => {}} />
      </I18nContext.Provider>,
    );
    fireEvent.click(screen.getByText(fr.guide.replay));
    expect(loadTutorial()).toEqual(freshTutorial());
  });
});

describe('the bid hint', () => {
  it('is offered on your bid in solo play only, and opens on request', () => {
    const { api } = setup();
    show(api, false);
    expect(screen.queryByText(fr.hint.button)).toBeNull();
    cleanup();

    show(api, true);
    expect(screen.queryByRole('status')).toBeNull();
    fireEvent.click(screen.getByText(fr.hint.button));
    const advice = adviseBid(api().view!);
    const hint = screen.getByRole('status');
    expect(advice.bid).toBeDefined();
    expect(hint.textContent).toMatch(/Un robot/);
    expect(hint.textContent).toMatch(/bouts?, \d+ atouts?/);
    fireEvent.click(screen.getByText(fr.hint.hide));
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('words each case from the numbers behind it', () => {
    const base = adviseBid(setup().host.viewFor(0)!);
    const strong = { ...base, bid: Bid.Garde, wanted: Bid.Garde, score: 17.5, needed: 16.5 };
    expect(hintReason(strong, fr, 'fr')).toContain('valeur 17,5');
    expect(hintReason(strong, fr, 'fr')).toContain('Garde demande 16,5');
    expect(hintReason(strong, en, 'en')).toContain('worth 17.5');
    const weak = { ...base, bid: Bid.Pass, wanted: Bid.Pass, score: 8, needed: 13.5 };
    expect(hintReason(weak, fr, 'fr')).toContain('Petite demande 13,5');
    const outbid = { ...base, bid: Bid.Pass, wanted: Bid.Garde, highest: Bid.GardeSans };
    expect(hintReason(outbid, en, 'en')).toContain('already been bid');
  });
});
