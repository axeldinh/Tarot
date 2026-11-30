import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import jsQR from 'jsqr';
import type { ReactionId, SessionSnapshot } from '@tarot/net';
import { InviteQr, qrPath } from '../src/components/InviteQr.tsx';
import { BUBBLE_MS, ReactionPicker, SeatReaction } from '../src/components/Reactions.tsx';
import { LobbyScreen, inviteLink } from '../src/screens/LobbyScreen.tsx';
import { I18nContext, en, fr } from '../src/i18n/index.ts';
import type { GameApi } from '../src/state/gameApi.ts';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const withFrench = (node: React.ReactNode) => (
  <I18nContext.Provider value={{ lang: 'fr', t: fr, setLang: () => {} }}>{node}</I18nContext.Provider>
);

/** Rasterise the SVG path the component draws, then run a real QR decoder over it. */
function decode(d: string, size: number): string | null {
  const scale = 6;
  const px = size * scale;
  const data = new Uint8ClampedArray(px * px * 4).fill(255);
  for (const [, x, y] of d.matchAll(/M(\d+) (\d+)h1v1h-1z/g)) {
    for (let dy = 0; dy < scale; dy++) {
      for (let dx = 0; dx < scale; dx++) {
        const i = ((Number(y) * scale + dy) * px + Number(x) * scale + dx) * 4;
        data[i] = data[i + 1] = data[i + 2] = 0;
      }
    }
  }
  return jsQR(data, px, px)?.data ?? null;
}

describe('the invite QR code', () => {
  it('decodes back to exactly the invite link', () => {
    for (const link of [
      'https://axeldinh.github.io/Tarot/?table=k7m2xq',
      'http://localhost:5173/?table=abc123',
      'https://example.test/some/longer/path/Tarot/?table=zzzzzz',
    ]) {
      const { d, size } = qrPath(link);
      expect(decode(d, size)).toBe(link);
    }
  });

  it('is drawn inline, as SVG, with a label', () => {
    render(withFrench(<InviteQr link="https://x.test/?table=abc123" />));
    const svg = screen.getByTestId('invite-qr');
    expect(svg.tagName.toLowerCase()).toBe('svg');
    expect(svg.getAttribute('aria-label')).toBe(fr.social.qrLabel);
  });

  it('appears in the lobby of the table owner, and only there', () => {
    const session: SessionSnapshot = {
      id: 's',
      playerCount: 4,
      phase: 'lobby',
      seats: [],
      totals: [],
      hands: [],
      handsDealt: 0,
      dealer: 0,
      undoAvailable: false,
    };
    const props = {
      session,
      self: 0,
      onSetSeat: () => {},
      onStart: () => {},
      onLeave: () => {},
      rejection: null,
    };
    const { rerender } = render(withFrench(<LobbyScreen {...props} isOwner code="abc123" />));
    const svg = screen.getByTestId('invite-qr');
    const { d, size } = qrPath(inviteLink('abc123'));
    expect(svg.querySelector('path')?.getAttribute('d')).toBe(d);
    expect(size).toBeGreaterThan(20);
    rerender(withFrench(<LobbyScreen {...props} isOwner={false} code="abc123" />));
    expect(screen.queryByTestId('invite-qr')).toBeNull();
  });
});

describe('quick reactions on the table', () => {
  function fakeGame() {
    const listeners = new Set<(seat: number, id: ReactionId) => void>();
    const sent: ReactionId[] = [];
    const game = {
      react: (id: ReactionId) => sent.push(id),
      onReaction: (l: (seat: number, id: ReactionId) => void) => {
        listeners.add(l);
        return () => listeners.delete(l);
      },
    } as unknown as GameApi;
    return { game, sent, emit: (seat: number, id: ReactionId) => listeners.forEach((l) => l(seat, id)) };
  }

  it('sends the chosen id, not words', () => {
    const { game, sent } = fakeGame();
    render(withFrench(<ReactionPicker game={game} self={0} />));
    fireEvent.click(screen.getByText(fr.social.reactionsOpen));
    fireEvent.click(screen.getByText(fr.social.reactions.oops));
    expect(sent).toEqual(['oops']);
  });

  it('shows a bubble for the seat that spoke, then takes it down', () => {
    vi.useFakeTimers();
    const { game, emit } = fakeGame();
    render(withFrench(<SeatReaction game={game} seat={2} />));
    act(() => emit(1, 'thanks'));
    expect(screen.queryByTestId('reaction-2')).toBeNull();
    act(() => emit(2, 'nice-hand'));
    expect(screen.getByTestId('reaction-2').textContent).toBe('Belle main');
    act(() => void vi.advanceTimersByTime(BUBBLE_MS + 1));
    expect(screen.queryByTestId('reaction-2')).toBeNull();
  });

  it('is absent in solo play, where the game has no reactions', () => {
    render(withFrench(<ReactionPicker game={{} as GameApi} self={0} />));
    expect(screen.queryByTestId('reaction-picker')).toBeNull();
  });

  it('has a French and an English label for every preset', () => {
    for (const dict of [fr, en]) {
      for (const id of ['well-played', 'oops', 'nice-hand', 'thanks'] as const) {
        expect(dict.social.reactions[id].length).toBeGreaterThan(0);
      }
    }
  });
});

describe('the better-hands notice', () => {
  const base = {
    id: 't',
    playerCount: 4 as const,
    phase: 'lobby' as const,
    seats: [],
    totals: [],
    hands: [],
    handsDealt: 0,
    dealer: 0,
    undoAvailable: false,
  };
  const props = { self: 0, onSetSeat: () => {}, onStart: () => {}, onLeave: () => {}, rejection: null };

  it('tells the whole table in the lobby when the host has it on, and says nothing otherwise', () => {
    const { rerender } = render(withFrench(<LobbyScreen {...props} session={{ ...base, betterHands: true }} isOwner={false} />));
    expect(screen.getByTestId('better-hands-note').textContent).toContain('Meilleures donnes');
    rerender(withFrench(<LobbyScreen {...props} session={base} isOwner={false} />));
    expect(screen.queryByTestId('better-hands-note')).toBeNull();
  });
});
