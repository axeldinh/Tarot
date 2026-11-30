import { useEffect, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';

/**
 * The back button, on Android and in the browser alike, as a stack of
 * handlers. Whatever is on top answers it: an open sheet closes, a game in
 * progress opens its menu, the rules and the settings go back to where they
 * were opened from. With nothing registered — the home screen — back is left
 * alone, so Android closes the app and a browser leaves the page as usual.
 *
 * It works through the page's own history. While any handler is registered,
 * one extra history entry is kept on top; pressing back pops it, the top
 * handler runs, and the entry is put back if anything is still listening.
 */

type Handler = () => void;

/**
 * How far up the stack a handler sits. React runs a child's effects before its
 * parent's, so registration order alone would put a whole-game catch-all above
 * the screen it contains; a level keeps them in the order a player expects.
 */
export const BACK_LEVEL = {
  /** Swallow back during a game, so a stray press never closes it. */
  game: 0,
  /** A screen: rules, settings, the table. */
  screen: 1,
  /** A sheet open over a screen. */
  sheet: 2,
} as const;

interface Entry {
  run: Handler;
  level: number;
  seq: number;
}

const stack: Entry[] = [];
let seq = 0;

function top(): Entry | undefined {
  let best: Entry | undefined;
  for (const entry of stack) {
    if (!best || entry.level > best.level || (entry.level === best.level && entry.seq > best.seq)) best = entry;
  }
  return best;
}
let armed = false;
let ignoreNext = false;
let listening = false;
let pending = false;

function sync(): void {
  pending = false;
  if (stack.length > 0 && !armed) {
    globalThis.history?.pushState({ tarotBack: true }, '');
    armed = true;
  } else if (stack.length === 0 && armed) {
    armed = false;
    ignoreNext = true;
    globalThis.history?.back();
  }
}

/** Handlers come and go in batches as screens change; settle once they have. */
function scheduleSync(): void {
  if (pending) return;
  pending = true;
  setTimeout(sync, 0);
}

function onPopState(): void {
  if (ignoreNext) {
    ignoreNext = false;
    return;
  }
  armed = false;
  top()?.run();
  scheduleSync();
}

function listen(): void {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  window.addEventListener('popstate', onPopState);
}

/** Answer the back button with `handler` while `active`, ahead of anything registered earlier. */
export function useBackHandler(handler: Handler, level: number, active = true): void {
  const latest = useRef(handler);
  latest.current = handler;
  useEffect(() => {
    if (!active) return;
    listen();
    const entry: Entry = { run: () => latest.current(), level, seq: seq++ };
    stack.push(entry);
    scheduleSync();
    return () => {
      const at = stack.lastIndexOf(entry);
      if (at >= 0) stack.splice(at, 1);
      scheduleSync();
    };
  }, [active, level]);
}

/**
 * Inside the Android app, the hardware back key goes through the same
 * history; from the home screen, where there is none, it closes the app.
 */
export function installNativeBack(): void {
  if (!Capacitor.isNativePlatform()) return;
  void CapacitorApp.addListener('backButton', ({ canGoBack }) => {
    if (canGoBack) globalThis.history.back();
    else void CapacitorApp.exitApp();
  });
}

/** For tests: forget everything registered so far. */
export function resetBackStack(): void {
  stack.length = 0;
  armed = false;
  ignoreNext = false;
  pending = false;
}
