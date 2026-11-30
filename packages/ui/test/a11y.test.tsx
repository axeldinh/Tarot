import type { ReactElement } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import {
  SPADES,
  parseCard,
  parseHand,
  type CompletedTrick,
  type PlayerView,
} from '@tarot/engine';
import { newSession } from '@tarot/net';
import { I18nContext, en, fr, type Dict } from '../src/i18n/index.ts';
import { Hand } from '../src/components/Hand.tsx';
import { LastTrick } from '../src/components/LastTrick.tsx';
import { LiveAnnouncer, announcements, seenOf } from '../src/components/LiveAnnouncer.tsx';
import { Scoreboard } from '../src/components/Scoreboard.tsx';
import { TrickArea } from '../src/components/TrickArea.tsx';

afterEach(cleanup);

const view: PlayerView = {
  playerCount: 4,
  self: 0,
  dealer: 3,
  phase: 'playing',
  hand: parseHand('S2 S3 H4'),
  chien: null,
  revealedChien: [],
  bids: [null, null, null, null],
  currentPlayer: 1,
  taker: 1,
  contract: null,
  calledCard: null,
  partner: null,
  ecart: null,
  ecartTrumpsShown: [],
  chelemAnnouncedBy: null,
  poignees: [],
  miseres: [],
  currentTrick: null,
  tricks: [],
  cardsLeft: [3, 3, 3, 3],
  result: null,
};

const trick: CompletedTrick = {
  index: 0,
  leader: 0,
  winner: 2,
  followSuit: SPADES,
  excuseKept: false,
  plays: [
    { player: 0, card: parseCard('S5') },
    { player: 1, card: parseCard('HR') },
    { player: 2, card: parseCard('T21') },
    { player: 3, card: parseCard('EX') },
  ],
};

const seatName = (seat: number): string => `Joueur ${seat + 1}`;

function inLang(t: Dict, lang: 'fr' | 'en', ui: ReactElement) {
  return render(
    <I18nContext.Provider value={{ lang, t, setLang: () => {} }}>{ui}</I18nContext.Provider>,
  );
}

describe('spoken card names', () => {
  it('name every card in the hand, in both languages', () => {
    const cards = parseHand('HR T21 EX');
    for (const [dict, lang, names] of [
      [fr, 'fr', ['Roi de cœur', 'Atout 21', 'L’Excuse']],
      [en, 'en', ['King of hearts', 'Trump 21', 'The Excuse']],
    ] as const) {
      const { container, unmount } = inLang(
        dict,
        lang,
        <Hand cards={cards} playable={new Set(cards)} cardWidth={40} choosing onPlay={() => {}} />,
      );
      const labels = [...container.querySelectorAll('button.hand-card')].map((b) =>
        b.getAttribute('aria-label'),
      );
      expect([...labels].sort()).toEqual([...names].sort());
      expect(container.querySelector('.hand')?.getAttribute('aria-label')).toBe(dict.a11y.hand);
      unmount();
    }
  });

  it('keeps the hand operable from the keyboard: real, focusable buttons that answer a click', () => {
    const played: number[] = [];
    const cards = parseHand('S2 S3');
    const { container } = render(
      <Hand cards={cards} playable={new Set(cards)} cardWidth={40} choosing onPlay={(c) => played.push(c)} />,
    );
    const buttons = [...container.querySelectorAll('button.hand-card')] as HTMLButtonElement[];
    expect(buttons).toHaveLength(2);
    for (const b of buttons) {
      expect(b.tabIndex).toBe(0);
      expect(b.type).toBe('button');
    }
    buttons[0]?.focus();
    expect(document.activeElement).toBe(buttons[0]);
    // A native button turns Enter and Space into a click, which is what this relies on.
    fireEvent.click(buttons[0] as HTMLElement);
    expect(played).toEqual([parseCard('S2')]);
  });

  it('say who played each card in the trick and the last trick', () => {
    const open = {
      ...view,
      currentTrick: { index: 0, leader: 0, plays: [{ player: 1, card: parseCard('HR') }] },
    } as PlayerView;
    const first = render(<TrickArea view={open} cardWidth={54} seatName={seatName} />);
    expect(first.container.querySelector('.trick')?.getAttribute('aria-label')).toBe('Pli en cours');
    expect(first.container.querySelector('.trick-card svg')?.getAttribute('aria-label')).toBe(
      'Roi de cœur, Joueur 2',
    );
    cleanup();

    const last = inLang(en, 'en', <LastTrick trick={trick} seatName={seatName} />);
    const names = [...last.container.querySelectorAll('svg')].map((s) => s.getAttribute('aria-label'));
    expect(names).toEqual([
      '5 of spades, Joueur 1',
      'King of hearts, Joueur 2',
      'Trump 21, Joueur 3',
      'The Excuse, Joueur 4',
    ]);
  });

  it('name the chien as a group of named cards', () => {
    const chien = { ...view, chien: parseHand('S2 H3') } as PlayerView;
    const { getByTestId } = render(<TrickArea view={chien} cardWidth={54} />);
    expect(getByTestId('chien').getAttribute('aria-label')).toBe(fr.chien.heading);
    const names = [...getByTestId('chien').querySelectorAll('svg')].map((s) => s.getAttribute('aria-label'));
    expect(names).toEqual(['2 de pique', '3 de cœur']);
  });
});

describe('the live announcer', () => {
  const before = seenOf(view);

  it('says the cards just played, the trick winner and whose turn it is', () => {
    const after = { ...view, currentPlayer: 0, tricks: [trick] } as PlayerView;
    const start = seenOf({ ...view, currentPlayer: 3 } as PlayerView);
    expect(announcements(start, after, seatName, fr)).toEqual([
      'Vous jouez 5 de pique',
      'Joueur 2 joue Roi de cœur',
      'Joueur 3 joue Atout 21',
      'Joueur 4 joue L’Excuse',
      'Pli pour Joueur 3',
      'À vous de jouer',
    ]);
  });

  it('announces another seat’s turn, in English too, and nothing when nothing moved', () => {
    expect(announcements(before, { ...view, currentPlayer: 2 } as PlayerView, seatName, en)).toEqual([
      'Joueur 3 to play',
    ]);
    expect(announcements(before, view, seatName, en)).toEqual([]);
  });

  it('stays quiet when a new hand replaces the old one', () => {
    const late = seenOf({ ...view, tricks: [trick] } as PlayerView);
    expect(announcements(late, view, seatName, fr)).toEqual([]);
  });

  it('speaks no card unless it is on the table', () => {
    // The hand is S2 S3 H4; none of them may ever be spoken.
    const spoken = announcements(before, { ...view, currentPlayer: 0 } as PlayerView, seatName, fr).join(' ');
    expect(spoken).toBe('À vous de jouer');
  });

  it('is a polite live region that updates as the table moves', () => {
    const { rerender, getByTestId } = render(<LiveAnnouncer view={view} seatName={seatName} />);
    const region = getByTestId('live-announcer');
    expect(region.getAttribute('aria-live')).toBe('polite');
    expect(region.textContent).toBe('');
    act(() => {
      rerender(<LiveAnnouncer view={{ ...view, currentPlayer: 0 } as PlayerView} seatName={seatName} />);
    });
    expect(region.textContent).toBe('À vous de jouer');
  });
});

describe('panels', () => {
  it('label the scoreboard and give its headers a scope', () => {
    const seats = [0, 1].map((seat) => ({
      seat,
      name: `S${seat}`,
      kind: 'bot' as const,
      connected: true,
      awaitingReturn: false,
      standIn: false,
    }));
    const session = newSession({ id: 'x', playerCount: 3, seats, dealer: 0 });
    session.hands.push({ index: 0, result: null } as never);
    const board = render(<Scoreboard session={session} />);
    expect(board.getByTestId('scoreboard').getAttribute('aria-label')).toBe(fr.a11y.scores);
    expect(board.container.querySelectorAll('th[scope="col"]').length).toBe(3);
    expect(board.container.querySelectorAll('th[scope="row"]').length).toBe(1);
  });
});
