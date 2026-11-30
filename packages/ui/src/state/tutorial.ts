import { useCallback, useState } from 'react';

const KEY = 'tarot.tutorial.v1';

/** The moments of a hand the guide speaks at, in the order a hand reaches them. */
export const GUIDE_STEPS = [
  'bidding',
  'calling',
  'chien',
  'ecart',
  'firstLead',
  'bouts',
  'scoring',
] as const;
export type GuideStep = (typeof GUIDE_STEPS)[number];

/**
 * Where the first-hand guide stands on this device. Plain data in local storage
 * and nowhere else, like the statistics: there is no account to put it in.
 */
export interface Tutorial {
  /** A solo hand has been played to its score. */
  finished: boolean;
  /** The player waved the guide away. */
  skipped: boolean;
  /** Steps already shown, so each speaks once. */
  seen: GuideStep[];
}

export function freshTutorial(): Tutorial {
  return { finished: false, skipped: false, seen: [] };
}

function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** What was last saved while the store was unreachable, so a step still reads once. */
let unreachable: Tutorial | null = null;

/** Anything unreadable is a player who has not been guided yet. */
export function loadTutorial(): Tutorial {
  try {
    const store = storage();
    if (!store) return unreachable ?? freshTutorial();
    const raw = store.getItem(KEY);
    if (!raw) return freshTutorial();
    const p = JSON.parse(raw) as Partial<Tutorial> | null;
    if (!p || typeof p !== 'object') return freshTutorial();
    const seen = Array.isArray(p.seen)
      ? p.seen.filter((s): s is GuideStep => (GUIDE_STEPS as readonly unknown[]).includes(s))
      : [];
    return { finished: p.finished === true, skipped: p.skipped === true, seen };
  } catch {
    return unreachable ?? freshTutorial();
  }
}

export function saveTutorial(tutorial: Tutorial): void {
  try {
    const store = storage();
    if (!store) unreachable = tutorial;
    else store.setItem(KEY, JSON.stringify(tutorial));
  } catch {
    // A full or blocked store is not worth interrupting a game for.
    unreachable = tutorial;
  }
}

/** Show the guide again from the first step, on the next solo game. */
export function restartTutorial(): void {
  saveTutorial(freshTutorial());
}

export const guideActive = (t: Tutorial): boolean => !t.finished && !t.skipped;

export interface GuideApi {
  /** False at a shared table, once the guide is finished, or once it is skipped. */
  active: boolean;
  /** The first of `candidates` not yet shown, in the order given. */
  pending(candidates: readonly GuideStep[]): GuideStep | null;
  /** This step has been read. */
  dismiss(step: GuideStep): void;
  /** Stop the guide for good (until it is restarted from the rules). */
  skip(): void;
  /** A hand has been played to its score: the player has seen it all. */
  finish(): void;
}

/** The guide for this screen. `enabled` is false wherever it must never appear. */
export function useGuide(enabled: boolean): GuideApi {
  const [state, setState] = useState<Tutorial>(() => (enabled ? loadTutorial() : freshTutorial()));
  const update = useCallback((change: (t: Tutorial) => Tutorial) => {
    // Change what is stored, not this copy: another screen may have moved it on.
    const next = change(loadTutorial());
    saveTutorial(next);
    setState(next);
  }, []);
  const active = enabled && guideActive(state);
  return {
    active,
    pending: (candidates) => (active ? (candidates.find((c) => !state.seen.includes(c)) ?? null) : null),
    dismiss: (step) =>
      update((t) => (t.seen.includes(step) ? t : { ...t, seen: [...t.seen, step] })),
    skip: () => update((t) => ({ ...t, skipped: true })),
    finish: () => update((t) => ({ ...t, finished: true })),
  };
}
