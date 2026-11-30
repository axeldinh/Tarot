import type { JSX } from 'react';
import { CAVALIER, CLUBS, DAME, DIAMONDS, HEARTS, ROI, SPADES, VALET, type Suit } from '@tarot/engine';

/**
 * Court figures, drawn from scratch as flat geometry (no deck artwork, nothing
 * traced). Each is double-ended like a café playing card: one half-length
 * figure, mirrored about the middle, so the card reads the same either way up
 * in a hand or on the table.
 *
 *   Valet     feathered beret, sash, halberd
 *   Cavalier  crested helmet, lance with pennant, and the horse's head — the
 *             one figure only tarot has
 *   Dame      diadem, necklace, a flower in hand
 *   Roi       crown, beard, ermine collar, sceptre
 *
 * Each suit dresses its figures in its own colours, so the sixteen courts are
 * told apart at a glance. A half is authored in an 80 x 61.5 box; the card face
 * places the whole 80 x 123 figure.
 */

export const FIGURE_WIDTH = 80;
export const FIGURE_HEIGHT = 123;

const MID = FIGURE_HEIGHT / 2;
const SKIN = '#f1d9b8';
const INK = '#1c1a17';
const GOLD = '#c9962b';
const STEEL = '#9aa3b2';
const WOOD = '#8a5a2b';
const CREAM = '#fbf7ec';

interface Dress {
  /** The robe. */
  main: string;
  /** The plastron, the cap, the plume. */
  second: string;
  /** Jewels, sash, flower. */
  trim: string;
  hair: string;
}

const DRESS: Record<Suit, Dress> = {
  [HEARTS]: { main: '#c2381f', second: '#c9962b', trim: '#27408b', hair: '#8a5a2b' },
  [DIAMONDS]: { main: '#c9962b', second: '#c2381f', trim: '#2f6b55', hair: '#1c1a17' },
  [SPADES]: { main: '#27408b', second: '#1c1a17', trim: '#c9962b', hair: '#8a5a2b' },
  [CLUBS]: { main: '#2f6b55', second: '#27408b', trim: '#c2381f', hair: '#d9b062' },
};

function Bust({ d }: { d: Dress }): JSX.Element {
  return (
    <>
      <path d="M8 61.5 C10 44 22 38 40 38 C58 38 70 44 72 61.5 Z" fill={d.main} />
      <path d="M32 38.5 L40 58 L48 38.5 Z" fill={d.second} />
    </>
  );
}

function Head(): JSX.Element {
  return (
    <>
      <rect x={36} y={29} width={8} height={10} fill={SKIN} />
      <ellipse cx={40} cy={22} rx={8.5} ry={9.5} fill={SKIN} />
    </>
  );
}

function Face({ mouth = INK, eyesY = 22.5 }: { mouth?: string | null; eyesY?: number }): JSX.Element {
  return (
    <>
      <circle cx={36.8} cy={eyesY} r={0.9} fill={INK} />
      <circle cx={43.2} cy={eyesY} r={0.9} fill={INK} />
      {mouth && <path d="M38 27 Q40 28.3 42 27" stroke={mouth} strokeWidth={0.8} fill="none" />}
    </>
  );
}

function ValetHalf({ d }: { d: Dress }): JSX.Element {
  return (
    <>
      <Bust d={d} />
      <path d="M16 52 L58 39.5 L60 43.5 L18 56 Z" fill={d.trim} />
      <path d="M66 61.5 V18" stroke={WOOD} strokeWidth={1.6} />
      <path d="M66 20 L74 23 L74 31 L66 28 Z M66 18 L68 12 L64 12 Z" fill={STEEL} />
      <Head />
      <path d="M31.5 23 Q31 13 40 13 Q49 13 48.5 23 Q47 17 40 17 Q33 17 31.5 23 Z" fill={d.hair} />
      <path d="M29 16 Q38 4 52 11 Q50 16 29 16 Z" fill={d.second} />
      <path d="M48 11 C54 4 62 4 64 8 C58 7 53 9 50 13 Z" fill={GOLD} />
      <Face />
    </>
  );
}

function CavalierHalf({ d }: { d: Dress }): JSX.Element {
  return (
    <>
      <Bust d={d} />
      <circle cx={60} cy={47} r={5.5} fill={STEEL} />
      {/* the horse's head beside its rider, mane behind */}
      <path d="M2 61.5 L4 47 C4 39 10 33 17 34 L21 29 L22 35 C26 39 26 46 22 50 L21 61.5 Z" fill={WOOD} />
      <path d="M17 34 C12 38 10 46 12 61.5 L8 61.5 C6 48 9 38 17 34 Z" fill={INK} />
      <circle cx={18} cy={40} r={0.9} fill={CREAM} />
      <path d="M12 48 L24 46" stroke={d.second} strokeWidth={1.2} />
      <path d="M74 61.5 L68 8" stroke={INK} strokeWidth={1.2} />
      <path d="M68.3 10 L77 13 L68.8 16 Z" fill={d.main} />
      <Head />
      <path d="M30.5 19 Q30.5 6 40 6 Q49.5 6 49.5 19 Z" fill={STEEL} />
      <path d="M30 19 H50" stroke={INK} strokeWidth={0.9} />
      <path d="M40 6 V19" stroke="#7d8696" strokeWidth={0.8} />
      <path d="M45 8 C51 1 60 2 63 8 C57 6 51 8 47 11 Z" fill={d.second} />
      <Face />
    </>
  );
}

function DameHalf({ d }: { d: Dress }): JSX.Element {
  return (
    <>
      <Bust d={d} />
      <path d="M30 24 C28 9 52 9 50 24 L52 37 Q46 33 45 27 L35 27 Q34 33 28 37 Z" fill={d.hair} />
      <Head />
      <path d="M35 38 Q40 43 45 38" stroke={GOLD} strokeWidth={1} fill="none" />
      <circle cx={40} cy={42} r={1.3} fill={GOLD} />
      <path d="M31.5 19 Q34 11 40 11 Q46 11 48.5 19 Q44 15 40 15.5 Q36 15 31.5 19 Z" fill={d.hair} />
      <path d="M31 13.5 Q40 6 49 13.5" stroke={GOLD} strokeWidth={2.2} fill="none" />
      <circle cx={40} cy={8.8} r={1.8} fill={d.trim} />
      <Face mouth="#c2381f" />
      <path d="M20 61.5 V48" stroke="#2f6b55" strokeWidth={1.2} />
      {[
        [20, 43],
        [23.4, 45.6],
        [22, 49.4],
        [18, 49.4],
        [16.6, 45.6],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={2.4} fill={d.trim} />
      ))}
      <circle cx={20} cy={46.8} r={1.6} fill={CREAM} />
    </>
  );
}

function RoiHalf({ d }: { d: Dress }): JSX.Element {
  return (
    <>
      <Bust d={d} />
      <path d="M18 46 Q40 36 62 46 L63 50.5 Q40 41 17 50.5 Z" fill={CREAM} />
      {[
        [26, 45.2],
        [40, 41.5],
        [54, 45.2],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={0.8} fill={INK} />
      ))}
      <path d="M64 61.5 L68 27" stroke={GOLD} strokeWidth={2} />
      <circle cx={68.2} cy={24.5} r={3.2} fill={GOLD} />
      <circle cx={68.2} cy={24.5} r={1.3} fill={d.trim} />
      <Head />
      <path d="M31.5 24 Q32 35 40 36 Q48 35 48.5 24 Q46 30.5 40 31 Q34 30.5 31.5 24 Z" fill={d.hair} />
      <path d="M36.5 26.5 Q40 25 43.5 26.5 Q40 27.8 36.5 26.5 Z" fill={d.hair} />
      <path
        d="M30.5 15 L32 5 L36 10 L40 3 L44 10 L48 5 L49.5 15 Z"
        fill={GOLD}
        stroke={INK}
        strokeWidth={0.5}
      />
      <circle cx={40} cy={11.5} r={1.4} fill={d.trim} />
      <Face mouth={null} eyesY={21.5} />
    </>
  );
}

const HALVES: Record<number, (props: { d: Dress }) => JSX.Element> = {
  [VALET]: ValetHalf,
  [CAVALIER]: CavalierHalf,
  [DAME]: DameHalf,
  [ROI]: RoiHalf,
};

/** The whole double-ended figure, in an 80 x 123 box. */
export function Court({ rank, suit }: { rank: number; suit: Suit }): JSX.Element {
  const Half = HALVES[rank] ?? ValetHalf;
  const d = DRESS[suit];
  return (
    <g>
      <g>
        <Half d={d} />
      </g>
      <g transform={`rotate(180 ${FIGURE_WIDTH / 2} ${MID})`}>
        <Half d={d} />
      </g>
      <path d={`M6 ${MID} H74`} stroke={GOLD} strokeWidth={0.8} />
    </g>
  );
}

export const COURT_RANKS: readonly number[] = [VALET, CAVALIER, DAME, ROI];
