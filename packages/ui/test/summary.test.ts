import { describe, expect, it } from 'vitest';
import { Bid, type CompletedTrick, type HandResult } from '@tarot/engine';
import { MAX_LINES, describeFact, summarize } from '../src/state/summary.ts';
import { en, fr } from '../src/i18n/index.ts';

function result(over: Partial<HandResult> = {}): HandResult {
  return {
    taker: 0,
    contract: Bid.Garde,
    partner: null,
    takerPoints2: 100,
    takerPoints: 50,
    defencePoints: 41,
    bouts: 1,
    target: 51,
    diff: -1,
    made: false,
    multiplier: 2,
    petitAuBout: 0,
    petitAuBoutSide: null,
    base: 51,
    poigneeBonus: 0,
    miseres: [],
    chelemBonus: 0,
    score: -102,
    deltas: [-306, 102, 102, 102],
    ...over,
  };
}

const kinds = (r: HandResult | null, tricks: CompletedTrick[] = []): string[] =>
  summarize(r, tricks).map((f) => f.kind);
const trick = (winner: number): CompletedTrick => ({
  index: 0,
  leader: 0,
  plays: [],
  winner,
  followSuit: null,
  excuseKept: false,
});

describe('summarize', () => {
  it('says nothing for a passed-out deal', () => {
    expect(summarize(null)).toEqual([]);
  });

  it('always has the bouts and target, and calls out a narrow miss', () => {
    expect(kinds(result())).toEqual(['close', 'bouts']);
    expect(kinds(result({ diff: -20, takerPoints: 31 }))).toEqual(['bouts']);
  });

  it('puts the Petit au bout ahead of the rest, with the taker-signed points', () => {
    const f = summarize(result({ petitAuBout: -10, diff: -20 }));
    expect(f[0]).toEqual({ kind: 'petit', points: -10 });
    expect(describeFact(f[0]!, en, String, String)).toBe('The Petit was lost on the last trick (-10)');
    expect(describeFact({ kind: 'petit', points: 10 }, fr, String, String)).toContain('+10');
  });

  it('notes all three bouts or none', () => {
    expect(kinds(result({ bouts: 0, target: 56, diff: -30 }))[0]).toBe('allBouts');
    const f = summarize(result({ bouts: 3, target: 36, diff: 20, made: true }));
    expect(f[0]).toEqual({ kind: 'allBouts', side: 'taker', target: 36 });
  });

  it('reports a poignée for whichever side kept it', () => {
    expect(summarize(result({ diff: 20, made: true, poigneeBonus: 20 })).find((f) => f.kind === 'poignee')).toEqual({
      kind: 'poignee',
      points: 20,
      side: 'taker',
    });
    const lost = summarize(result({ diff: -20, poigneeBonus: -20 })).find((f) => f.kind === 'poignee');
    expect(lost).toEqual({ kind: 'poignee', points: 20, side: 'defence' });
  });

  it('names whoever declared a misère', () => {
    const f = summarize(result({ diff: 20, made: true, miseres: [{ player: 2, kind: 'tetes' }] }));
    const m = f.find((x) => x.kind === 'misere')!;
    expect(describeFact(m, en, (s) => `P${s}`, String)).toContain('P2');
    expect(describeFact(m, fr, (s) => `P${s}`, String)).toContain('têtes');
  });

  it('tells a failed announced chelem from a chelem made by the defence', () => {
    const failed = summarize(result({ chelemBonus: -200 }), [trick(0), trick(1)])[0];
    expect(failed).toMatchObject({ kind: 'chelem', announcedFailed: true });
    const swept = summarize(result({ chelemBonus: -200 }), [trick(1), trick(2)])[0];
    expect(swept).toMatchObject({ kind: 'chelem', side: 'defence', announcedFailed: false });
    const won = summarize(result({ chelemBonus: 200, made: true, diff: 30 }), [trick(0)])[0];
    expect(won).toMatchObject({ kind: 'chelem', side: 'taker' });
  });

  it('never shows more than three lines, most decisive first', () => {
    const f = summarize(
      result({
        bouts: 0,
        target: 56,
        diff: -2,
        petitAuBout: -10,
        poigneeBonus: -20,
        chelemBonus: -200,
        miseres: [{ player: 1, kind: 'atouts' }],
      }),
    );
    expect(f).toHaveLength(MAX_LINES);
    expect(f.map((x) => x.kind)).toEqual(['chelem', 'petit', 'allBouts']);
  });

  it('words every kind in both languages', () => {
    const all = summarize(
      result({ bouts: 3, target: 36, diff: 2, made: true, petitAuBout: 10, poigneeBonus: 20, chelemBonus: 200 }),
      [trick(0)],
    );
    for (const f of [...all, { kind: 'bouts', bouts: 1, target: 51, taken: 50 } as const]) {
      for (const d of [en, fr]) expect(describeFact(f, d, String, String).length).toBeGreaterThan(5);
    }
  });
});
