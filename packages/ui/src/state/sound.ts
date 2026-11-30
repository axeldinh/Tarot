import type { PlayerView } from '@tarot/engine';

/**
 * Optional table sounds and haptics. Everything is synthesised on the spot with
 * the Web Audio API — no audio files, nothing downloaded, nothing for the
 * offline cache to hold — and both channels are off unless the player turns
 * them on. Where Web Audio or the Vibration API is missing (jsdom, some
 * browsers) every call quietly does nothing.
 */

export type Cue = 'card' | 'trick' | 'handEnd' | 'turn';

/** Short vibration patterns, in milliseconds. Kept brief on purpose. */
export const HAPTIC_PATTERNS: Record<Cue, number | number[]> = {
  card: 8,
  trick: [20, 40, 20],
  handEnd: [30, 50, 30, 50, 60],
  turn: [15, 60, 15],
};

/** The slice of an AudioContext the synthesis touches, so tests can fake it. */
export interface AudioParamLike {
  setValueAtTime(value: number, time: number): unknown;
  linearRampToValueAtTime(value: number, time: number): unknown;
  exponentialRampToValueAtTime(value: number, time: number): unknown;
}
export interface OscillatorLike {
  type: string;
  frequency: AudioParamLike;
  connect(destination: unknown): unknown;
  start(time?: number): void;
  stop(time?: number): void;
}
export interface GainLike {
  gain: AudioParamLike;
  connect(destination: unknown): unknown;
}
export interface AudioContextLike {
  readonly currentTime: number;
  readonly destination: unknown;
  readonly state: string;
  resume(): Promise<void> | void;
  createOscillator(): OscillatorLike;
  createGain(): GainLike;
}

export interface FeedbackEnv {
  /** Builds the audio context; null where Web Audio does not exist. */
  createContext(): AudioContextLike | null;
  /** navigator.vibrate, or null. */
  vibrate: ((pattern: number | number[]) => unknown) | null;
}

export interface FeedbackOptions {
  sound: boolean;
  haptics: boolean;
}

/** A tone: frequency, start offset and length in seconds, peak volume. */
interface Tone {
  freq: number;
  at: number;
  len: number;
  vol: number;
  type?: 'sine' | 'triangle';
}

/** Each cue is a few tones. Quiet by design: this is a tick, not a notification. */
export const TONES: Record<Cue, Tone[]> = {
  card: [{ freq: 220, at: 0, len: 0.045, vol: 0.12, type: 'triangle' }],
  trick: [
    { freq: 523.25, at: 0, len: 0.14, vol: 0.12 },
    { freq: 659.25, at: 0.09, len: 0.14, vol: 0.12 },
    { freq: 783.99, at: 0.18, len: 0.3, vol: 0.12 },
  ],
  handEnd: [
    { freq: 392, at: 0, len: 0.2, vol: 0.12 },
    { freq: 523.25, at: 0.16, len: 0.2, vol: 0.12 },
    { freq: 659.25, at: 0.32, len: 0.2, vol: 0.12 },
    { freq: 1046.5, at: 0.48, len: 0.5, vol: 0.12 },
  ],
  turn: [
    { freq: 880, at: 0, len: 0.08, vol: 0.08 },
    { freq: 1174.66, at: 0.09, len: 0.12, vol: 0.08 },
  ],
};

function playTones(ctx: AudioContextLike, tones: Tone[], delay: number): void {
  const t0 = ctx.currentTime + delay;
  for (const tone of tones) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = t0 + tone.at;
    const end = start + tone.len;
    osc.type = tone.type ?? 'sine';
    osc.frequency.setValueAtTime(tone.freq, start);
    // A short attack and a decay to near silence: no clicks at either end.
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(tone.vol, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(end + 0.02);
  }
}

export interface Feedback {
  /** Create/resume the audio context. Call from a user gesture (autoplay policy). */
  unlock(): void;
  /** Play the cues, in order; later ones are pushed a beat after earlier ones. */
  play(cues: Cue[], options: FeedbackOptions): void;
}

export function createFeedback(env: FeedbackEnv): Feedback {
  let ctx: AudioContextLike | null = null;
  let tried = false;

  function context(): AudioContextLike | null {
    if (!tried) {
      tried = true;
      try {
        ctx = env.createContext();
      } catch {
        ctx = null;
      }
    }
    return ctx;
  }

  function resume(c: AudioContextLike): void {
    if (c.state === 'suspended' || c.state === 'interrupted') {
      try {
        void Promise.resolve(c.resume()).catch(() => {});
      } catch {
        // Still blocked; the next gesture tries again.
      }
    }
  }

  return {
    unlock() {
      const c = context();
      if (c) resume(c);
    },
    play(cues, { sound, haptics }) {
      if (cues.length === 0) return;
      if (sound) {
        try {
          const c = context();
          if (c) {
            resume(c);
            let delay = 0;
            for (const cue of cues) {
              playTones(c, TONES[cue], delay);
              delay += 0.22;
            }
          }
        } catch {
          // Sound is a nicety; never let it break the table.
        }
      }
      if (haptics && env.vibrate) {
        try {
          // One pattern per event; the most significant cue wins.
          env.vibrate(HAPTIC_PATTERNS[cues[0] as Cue]);
        } catch {
          // Some browsers throw without a user gesture.
        }
      }
    },
  };
}

/** The real environment: Web Audio and navigator.vibrate where they exist. */
export function browserEnv(): FeedbackEnv {
  return {
    createContext() {
      const g = globalThis as unknown as {
        AudioContext?: new () => AudioContextLike;
        webkitAudioContext?: new () => AudioContextLike;
      };
      const Ctor = g.AudioContext ?? g.webkitAudioContext;
      return Ctor ? new Ctor() : null;
    },
    vibrate:
      typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'
        ? (p) => navigator.vibrate(p)
        : null,
  };
}

/** What a cue decision needs to remember between two views. */
export interface CueSnapshot {
  played: number;
  tricks: number;
  done: boolean;
  myTurn: boolean;
}

export function snapshotOf(view: PlayerView): CueSnapshot {
  const done = view.phase === 'done' || view.phase === 'passed';
  return {
    played: view.tricks.length * view.playerCount + (view.currentTrick?.plays.length ?? 0),
    tricks: view.tricks.length,
    done,
    myTurn: !done && view.currentPlayer === view.self,
  };
}

/**
 * The cues a change of view deserves, most significant first. Worked out from
 * the player's own view alone — cards face up on the table and whose turn it is.
 * A fresh hand (cards played going backwards, or leaving 'done') makes no
 * noise except for the turn cue.
 */
export function cuesBetween(prev: CueSnapshot | null, next: CueSnapshot): Cue[] {
  if (!prev) return [];
  const cues: Cue[] = [];
  const freshHand = next.played < prev.played || (prev.done && !next.done);
  if (!freshHand) {
    if (next.done && !prev.done) cues.push('handEnd');
    else if (next.tricks > prev.tricks) cues.push('trick');
    else if (next.played > prev.played) cues.push('card');
  }
  if (next.myTurn && !prev.myTurn) cues.push('turn');
  return cues;
}
