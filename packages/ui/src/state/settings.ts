import { createContext, useContext } from 'react';
import { CHIEN_REVEAL_MS, TRICK_GATHER_MS, TRICK_HOLD_MS } from './timing.ts';

/**
 * The player's own preferences: how fast the table moves, whether a card needs
 * a second tap, and how the cards are drawn. Kept on this device only, like
 * everything else — there is no account to keep them anywhere else.
 */

export type Pace = 'slow' | 'normal' | 'fast';

export interface Settings {
  pace: Pace;
  /** A first tap lifts a card; a second tap (or the button) plays it. */
  confirmPlay: boolean;
  largeCards: boolean;
  /** Clubs green and diamonds orange, so all four suits differ at a glance. */
  fourColour: boolean;
  keepAwake: boolean;
  /** Synthesised card, trick and turn sounds. Off until asked for. */
  sound: boolean;
  /** Short vibrations for the same moments, where the device has a motor. */
  haptics: boolean;
  /** Mirrors the action buttons for a phone held in the left hand. */
  leftHanded: boolean;
  /** Solo only: deal the human better hands than chance. Fixed for a game when it starts. */
  betterHands: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  pace: 'normal',
  confirmPlay: false,
  largeCards: false,
  fourColour: false,
  keepAwake: true,
  sound: false,
  haptics: false,
  leftHanded: false,
  betterHands: false,
};

const KEY = 'tarot.settings.v1';

function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadSettings(): Settings {
  try {
    const raw = storage()?.getItem(KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<Settings>;
    const flag = (value: unknown, fallback: boolean): boolean =>
      typeof value === 'boolean' ? value : fallback;
    return {
      pace: parsed.pace === 'slow' || parsed.pace === 'fast' ? parsed.pace : 'normal',
      confirmPlay: flag(parsed.confirmPlay, DEFAULT_SETTINGS.confirmPlay),
      largeCards: flag(parsed.largeCards, DEFAULT_SETTINGS.largeCards),
      fourColour: flag(parsed.fourColour, DEFAULT_SETTINGS.fourColour),
      keepAwake: flag(parsed.keepAwake, DEFAULT_SETTINGS.keepAwake),
      sound: flag(parsed.sound, DEFAULT_SETTINGS.sound),
      haptics: flag(parsed.haptics, DEFAULT_SETTINGS.haptics),
      leftHanded: flag(parsed.leftHanded, DEFAULT_SETTINGS.leftHanded),
      betterHands: flag(parsed.betterHands, DEFAULT_SETTINGS.betterHands),
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: Settings): void {
  try {
    storage()?.setItem(KEY, JSON.stringify(settings));
  } catch {
    // A full or blocked store only means the choice is not remembered.
  }
}

export interface SettingsApi {
  settings: Settings;
  update(patch: Partial<Settings>): void;
}

export const SettingsContext = createContext<SettingsApi>({
  settings: DEFAULT_SETTINGS,
  update: () => {},
});

export function useSettings(): SettingsApi {
  return useContext(SettingsContext);
}

/**
 * How long the table lingers. The host's pause between tricks and the
 * gather animation on screen must agree — if the host is quicker, the next
 * card lands on cards still sliding away — so both come from here, and a
 * game keeps the pace it was dealt with: a change in the settings applies to
 * the next game, never half-way through one.
 */
export interface Timing {
  /** A finished trick stays face up this long before it is gathered. */
  hold: number;
  /** The slide to the winner. */
  gather: number;
  /** The least the host waits before anyone leads again. */
  pause: number;
  /** How long a bot taker leaves the chien face up. */
  chien: number;
}

const FACTOR: Record<Pace, number> = { slow: 1.6, normal: 1, fast: 0.55 };

export function timingFor(pace: Pace): Timing {
  const hold = Math.round(TRICK_HOLD_MS * FACTOR[pace]);
  return {
    hold,
    gather: TRICK_GATHER_MS,
    pause: hold + TRICK_GATHER_MS,
    chien: Math.round(CHIEN_REVEAL_MS * FACTOR[pace]),
  };
}

export const TimingContext = createContext<Timing>(timingFor('normal'));

export function useTiming(): Timing {
  return useContext(TimingContext);
}
