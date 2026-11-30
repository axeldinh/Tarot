import { useEffect } from 'react';

interface WakeLockSentinelLike {
  release(): Promise<void>;
}
interface WakeLockLike {
  request(type: 'screen'): Promise<WakeLockSentinelLike>;
}

/**
 * Keep the screen on while a hand is being played. Between turns a phone has
 * nothing to do and dims, then locks, in the middle of a game.
 *
 * Best effort and entirely local: where the browser has no Screen Wake Lock,
 * or refuses it (battery saver, an unfocused tab), nothing happens. The lock is
 * dropped by the browser whenever the page is hidden, so it is asked for again
 * each time the page comes back.
 */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    const wakeLock = (globalThis.navigator as Navigator & { wakeLock?: WakeLockLike } | undefined)?.wakeLock;
    if (!wakeLock) return;
    let sentinel: WakeLockSentinelLike | null = null;
    let cancelled = false;

    const acquire = (): void => {
      if (document.visibilityState !== 'visible') return;
      wakeLock
        .request('screen')
        .then((lock) => {
          if (cancelled) void lock.release().catch(() => {});
          else sentinel = lock;
        })
        .catch(() => {
          // Refused: the screen simply follows its usual timeout.
        });
    };

    acquire();
    document.addEventListener('visibilitychange', acquire);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', acquire);
      void sentinel?.release().catch(() => {});
    };
  }, [active]);
}
