import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, loadSettings, saveSettings, timingFor } from '../src/state/settings.ts';
import { TRICK_GATHER_MS, TRICK_HOLD_MS } from '../src/state/timing.ts';
import { codeFromLink, inviteLink } from '../src/screens/LobbyScreen.tsx';

afterEach(() => localStorage.clear());

describe('the better-hands setting', () => {
  it('is off by default, for old saves, and for junk', () => {
    expect(DEFAULT_SETTINGS.betterHands).toBe(false);
    localStorage.setItem('tarot.settings.v1', JSON.stringify({ pace: 'fast' }));
    expect(loadSettings().betterHands).toBe(false);
    localStorage.setItem('tarot.settings.v1', JSON.stringify({ betterHands: 'yes' }));
    expect(loadSettings().betterHands).toBe(false);
    localStorage.setItem('tarot.settings.v1', JSON.stringify({ betterHands: true }));
    expect(loadSettings().betterHands).toBe(true);
  });
});

describe('the settings', () => {
  it('start from the defaults and come back as they were saved', () => {
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    const saved = {
      pace: 'fast',
      confirmPlay: true,
      largeCards: true,
      fourColour: true,
      keepAwake: false,
      sound: true,
      haptics: true,
      leftHanded: true,
      betterHands: true,
    } as const;
    saveSettings(saved);
    expect(loadSettings()).toEqual(saved);
  });

  it('keep sound and haptics off by default, and for old saves that lack them', () => {
    expect(DEFAULT_SETTINGS.sound).toBe(false);
    expect(DEFAULT_SETTINGS.haptics).toBe(false);
    localStorage.setItem('tarot.settings.v1', JSON.stringify({ pace: 'fast', keepAwake: false }));
    const loaded = loadSettings();
    expect(loaded.pace).toBe('fast');
    expect(loaded.sound).toBe(false);
    expect(loaded.haptics).toBe(false);
    localStorage.setItem('tarot.settings.v1', JSON.stringify({ sound: 'loud', haptics: 1 }));
    expect(loadSettings().sound).toBe(false);
  });

  it('read an older save without the left-handed flag as off, and ignore a junk one', () => {
    localStorage.setItem('tarot.settings.v1', JSON.stringify({ pace: 'fast' }));
    expect(loadSettings().leftHanded).toBe(false);
    localStorage.setItem('tarot.settings.v1', JSON.stringify({ leftHanded: 'yes' }));
    expect(loadSettings().leftHanded).toBe(false);
  });

  it('ignore junk rather than trust it', () => {
    localStorage.setItem('tarot.settings.v1', JSON.stringify({ pace: 'warp', confirmPlay: 'yes' }));
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    localStorage.setItem('tarot.settings.v1', '{nope');
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  });
});

describe('the table pace', () => {
  it('keeps the host pause and the gather animation in step at every pace', () => {
    for (const pace of ['slow', 'normal', 'fast'] as const) {
      const t = timingFor(pace);
      expect(t.pause).toBe(t.hold + t.gather);
      expect(t.gather).toBe(TRICK_GATHER_MS);
    }
    expect(timingFor('normal').hold).toBe(TRICK_HOLD_MS);
    expect(timingFor('slow').hold).toBeGreaterThan(TRICK_HOLD_MS);
    expect(timingFor('fast').chien).toBeLessThan(timingFor('normal').chien);
  });
});

describe('the invite link', () => {
  it('carries the code and nothing else, and reads back what it carries', () => {
    const link = inviteLink('ab12cd');
    expect(link.endsWith('?table=ab12cd')).toBe(true);
    expect(codeFromLink('?table=AB12CD')).toBe('ab12cd');
    expect(codeFromLink('?table=<script>')).toBeNull();
    expect(codeFromLink('')).toBeNull();
  });
});
