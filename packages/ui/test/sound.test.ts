import { describe, expect, it, vi } from 'vitest';
import {
  HAPTIC_PATTERNS,
  TONES,
  createFeedback,
  cuesBetween,
  type AudioContextLike,
  type CueSnapshot,
  type FeedbackEnv,
} from '../src/state/sound.ts';

function fakeContext(state = 'suspended') {
  const param = () => ({
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  });
  const oscillators: { start: ReturnType<typeof vi.fn> }[] = [];
  const ctx = {
    currentTime: 1,
    destination: {},
    state,
    resume: vi.fn(async () => {}),
    createOscillator: vi.fn(() => {
      const osc = { type: '', frequency: param(), connect: vi.fn(), start: vi.fn(), stop: vi.fn() };
      oscillators.push(osc);
      return osc;
    }),
    createGain: vi.fn(() => ({ gain: param(), connect: vi.fn() })),
  };
  return { ctx: ctx as unknown as AudioContextLike & typeof ctx, oscillators };
}

const snap = (over: Partial<CueSnapshot> = {}): CueSnapshot => ({
  played: 0,
  tricks: 0,
  done: false,
  myTurn: false,
  ...over,
});

describe('the cues', () => {
  it('say nothing the first time a view is seen', () => {
    expect(cuesBetween(null, snap({ played: 5, myTurn: true }))).toEqual([]);
  });

  it('tick for a card, chime for a finished trick, close the hand, call your turn', () => {
    expect(cuesBetween(snap({ played: 1 }), snap({ played: 2 }))).toEqual(['card']);
    expect(cuesBetween(snap({ played: 3 }), snap({ played: 4, tricks: 1 }))).toEqual(['trick']);
    expect(cuesBetween(snap({ played: 70, tricks: 17 }), snap({ played: 72, tricks: 18, done: true }))).toEqual([
      'handEnd',
    ]);
    expect(cuesBetween(snap({ played: 1 }), snap({ played: 2, myTurn: true }))).toEqual(['card', 'turn']);
    expect(cuesBetween(snap(), snap({ myTurn: true }))).toEqual(['turn']);
    expect(cuesBetween(snap({ myTurn: true }), snap({ myTurn: true }))).toEqual([]);
  });

  it('stay quiet when a new hand is dealt, except for your turn', () => {
    expect(cuesBetween(snap({ played: 72, tricks: 18, done: true }), snap({ played: 0, myTurn: true }))).toEqual([
      'turn',
    ]);
    expect(cuesBetween(snap({ done: true }), snap())).toEqual([]);
  });
});

describe('the feedback', () => {
  it('does nothing at all when both channels are off', () => {
    const { ctx } = fakeContext();
    const vibrate = vi.fn();
    const fb = createFeedback({ createContext: () => ctx, vibrate });
    fb.play(['card', 'turn'], { sound: false, haptics: false });
    expect(ctx.createOscillator).not.toHaveBeenCalled();
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('synthesises each tone of a cue and resumes a suspended context', () => {
    const { ctx, oscillators } = fakeContext('suspended');
    const fb = createFeedback({ createContext: () => ctx, vibrate: null });
    fb.play(['trick'], { sound: true, haptics: false });
    expect(oscillators).toHaveLength(TONES.trick.length);
    expect(oscillators.every((o) => o.start.mock.calls.length === 1)).toBe(true);
    expect(ctx.resume).toHaveBeenCalled();
  });

  it('creates the context on the first gesture, once', () => {
    const { ctx } = fakeContext();
    const createContext = vi.fn(() => ctx);
    const fb = createFeedback({ createContext, vibrate: null });
    expect(createContext).not.toHaveBeenCalled();
    fb.unlock();
    fb.unlock();
    expect(createContext).toHaveBeenCalledTimes(1);
    expect(ctx.resume).toHaveBeenCalled();
  });

  it('vibrates with the most significant cue only', () => {
    const vibrate = vi.fn();
    const fb = createFeedback({ createContext: () => null, vibrate });
    fb.play(['trick', 'turn'], { sound: true, haptics: true });
    expect(vibrate).toHaveBeenCalledTimes(1);
    expect(vibrate).toHaveBeenCalledWith(HAPTIC_PATTERNS.trick);
  });

  it('degrades silently without Web Audio, without vibration, or when they throw', () => {
    const none: FeedbackEnv = { createContext: () => null, vibrate: null };
    expect(() => createFeedback(none).play(['handEnd'], { sound: true, haptics: true })).not.toThrow();
    const boom: FeedbackEnv = {
      createContext: () => {
        throw new Error('no audio');
      },
      vibrate: () => {
        throw new Error('no gesture');
      },
    };
    const fb = createFeedback(boom);
    expect(() => fb.unlock()).not.toThrow();
    expect(() => fb.play(['card'], { sound: true, haptics: true })).not.toThrow();
  });

  it('keeps every haptic pattern short', () => {
    for (const p of Object.values(HAPTIC_PATTERNS)) {
      const total = typeof p === 'number' ? p : p.reduce((a, b) => a + b, 0);
      expect(total).toBeLessThan(300);
    }
  });
});
