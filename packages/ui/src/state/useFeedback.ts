import { useEffect, useMemo, useRef } from 'react';
import type { PlayerView } from '@tarot/engine';
import { useSettings } from './settings.ts';
import { browserEnv, createFeedback, cuesBetween, snapshotOf, type CueSnapshot, type Feedback } from './sound.ts';

/**
 * Plays the table's cues (sound, haptics) as the view changes. Does nothing
 * unless the player switched them on. The audio context is created on the
 * first touch or key press, as autoplay policies require.
 */
export function useFeedback(view: PlayerView, feedback?: Feedback): void {
  const { settings } = useSettings();
  const fb = useMemo(() => feedback ?? createFeedback(browserEnv()), [feedback]);
  const prev = useRef<CueSnapshot | null>(null);
  const enabled = useRef({ sound: settings.sound, haptics: settings.haptics });
  enabled.current = { sound: settings.sound, haptics: settings.haptics };

  useEffect(() => {
    if (!settings.sound) return;
    const unlock = () => fb.unlock();
    document.addEventListener('pointerdown', unlock, { passive: true });
    document.addEventListener('keydown', unlock);
    return () => {
      document.removeEventListener('pointerdown', unlock);
      document.removeEventListener('keydown', unlock);
    };
  }, [fb, settings.sound]);

  useEffect(() => {
    const next = snapshotOf(view);
    const cues = cuesBetween(prev.current, next);
    prev.current = next;
    if (cues.length > 0 && (enabled.current.sound || enabled.current.haptics)) {
      fb.play(cues, enabled.current);
    }
  }, [view, fb]);
}
