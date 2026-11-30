import type { JSX } from 'react';
import {
  CAVALIER,
  DAME,
  ROI,
  VALET,
  cardId,
  isBout,
  isExcuse,
  isTrump,
  rankOf,
  suitOf,
  type Card,
  type Suit,
} from '@tarot/engine';
import { useI18n } from '../i18n/index.ts';
import { cardLabel } from '../state/labels.ts';
import { Court, FIGURE_HEIGHT, FIGURE_WIDTH } from './courts.tsx';
import { Pip, SUIT_COLOUR } from './pips.tsx';
import { ExcuseScene, SCENE_HEIGHT, SCENE_WIDTH, TrumpScene } from './trumps.tsx';

/**
 * Card faces drawn from scratch: no deck artwork, nothing traced, no image
 * files. Every card is geometry, so the whole 78-card deck costs a few
 * kilobytes, scales to any screen without blurring, and carries no licence.
 *
 * The cards are tall, the shape of a real tarot deck rather than a bridge
 * deck. Two things drive the layout. The corner index is the only part of a
 * card that survives being fanned, so it is large, set in the deck's serif and
 * always present. The middle of the card is only ever read at full size — in
 * the trick, in the chien — so it carries the pips, a double-ended figure for
 * the courts, and an illustrated scene under an arch for each trump.
 */

const COURT_LETTERS: Record<number, string> = {
  [VALET]: 'V',
  [CAVALIER]: 'C',
  [DAME]: 'D',
  [ROI]: 'R',
};

export const CARD_WIDTH = 60;
export const CARD_HEIGHT = 105;

/** Half-way down the card: pips below this line are drawn upside down. */
const MIDLINE = CARD_HEIGHT / 2;

/** Where a trump's scene sits: an arch 45.6 wide, from y=18 to y=87. */
const SCENE_SCALE = 0.6;
const SCENE_X = (CARD_WIDTH - SCENE_WIDTH * SCENE_SCALE) / 2;
const SCENE_Y = 18;
const ARCH = `M0 ${SCENE_HEIGHT} V${SCENE_WIDTH / 2} A${SCENE_WIDTH / 2} ${SCENE_WIDTH / 2} 0 0 1 ${SCENE_WIDTH} ${SCENE_WIDTH / 2} V${SCENE_HEIGHT} Z`;

/** Where a court's figure sits: centred, nearly the full width of the card. */
const FIGURE_SCALE = 0.6;
const FIGURE_X = (CARD_WIDTH - FIGURE_WIDTH * FIGURE_SCALE) / 2;
const FIGURE_Y = (CARD_HEIGHT - FIGURE_HEIGHT * FIGURE_SCALE) / 2;

export interface CardFaceProps {
  card: Card;
  /** Rendered width in CSS pixels; the height follows. */
  width?: number;
  className?: string;
  /** Overrides the spoken name, e.g. to add who played the card. */
  ariaLabel?: string;
}

/**
 * The gold seal on the Petit, the 21 and the Excuse, top right where the
 * index is not: a bout is told apart in a fan before its number is read.
 */
function BoutSeal(): JSX.Element {
  return (
    <>
      <path d="M51.5 5.2 a4.3 4.3 0 1 0 0.01 0 Z" fill="var(--bout)" />
      <Star cx={51.5} cy={9.5} r={2.4} fill="var(--card-bg)" />
    </>
  );
}

/**
 * The index top-left, repeated upside down bottom-right by rotating a copy
 * about the middle of the card — which is exactly how a real card is printed.
 */
function Corners({ index, colour, suit }: { index: string | null; colour: string; suit?: Suit }): JSX.Element {
  const pair = (
    <>
      {index !== null ? (
        <text x={8.5} y={14.5} className="card-index" fill={colour}>
          {index}
        </text>
      ) : (
        <Star cx={8.5} cy={10.5} r={4.6} fill={colour} />
      )}
      {suit !== undefined && <Pip suit={suit} x={8.5} y={23} size={10} />}
    </>
  );
  return (
    <>
      {pair}
      <g transform={`rotate(180 ${CARD_WIDTH / 2} ${CARD_HEIGHT / 2})`}>{pair}</g>
    </>
  );
}

/**
 * Where the pips go on a numbered card, in the traditional arrangement: the
 * ace alone and large, 2-3 down the middle, 4-10 in columns with the spare
 * pips filling the gaps. Authored on a 92-high card and stretched to the tall
 * one about its middle.
 */
const PIP_LAYOUT: Record<number, ReadonlyArray<readonly [number, number]>> = {
  1: [[30, 46]],
  2: [
    [30, 28],
    [30, 64],
  ],
  3: [
    [30, 28],
    [30, 46],
    [30, 64],
  ],
  4: [
    [22.5, 28],
    [37.5, 28],
    [22.5, 64],
    [37.5, 64],
  ],
  5: [
    [22.5, 28],
    [37.5, 28],
    [30, 46],
    [22.5, 64],
    [37.5, 64],
  ],
  6: [
    [22.5, 28],
    [37.5, 28],
    [22.5, 46],
    [37.5, 46],
    [22.5, 64],
    [37.5, 64],
  ],
  7: [
    [22.5, 28],
    [37.5, 28],
    [30, 37],
    [22.5, 46],
    [37.5, 46],
    [22.5, 64],
    [37.5, 64],
  ],
  8: [
    [22.5, 28],
    [37.5, 28],
    [30, 37],
    [22.5, 46],
    [37.5, 46],
    [30, 55],
    [22.5, 64],
    [37.5, 64],
  ],
  9: [
    [22.5, 27],
    [37.5, 27],
    [22.5, 39],
    [37.5, 39],
    [30, 46],
    [22.5, 53],
    [37.5, 53],
    [22.5, 65],
    [37.5, 65],
  ],
  10: [
    [22.5, 27],
    [37.5, 27],
    [30, 33],
    [22.5, 39],
    [37.5, 39],
    [22.5, 53],
    [37.5, 53],
    [30, 59],
    [22.5, 65],
    [37.5, 65],
  ],
};

function pipSize(rank: number): number {
  if (rank === 1) return 30;
  return rank >= 9 ? 11 : 13.5;
}

function Pips({ suit, rank }: { suit: Suit; rank: number }): JSX.Element {
  const size = pipSize(rank);
  return (
    <>
      {(PIP_LAYOUT[rank] ?? []).map(([x, y], i) => {
        const tall = MIDLINE + (y - 46) * 1.25;
        return <Pip key={i} suit={suit} x={x} y={tall} size={size} flip={tall > MIDLINE} />;
      })}
    </>
  );
}

/** A scene clipped to the arch, with a fine rule round it. */
function Arch({ children }: { children: JSX.Element }): JSX.Element {
  return (
    <g transform={`translate(${SCENE_X} ${SCENE_Y}) scale(${SCENE_SCALE})`}>
      <clipPath id="card-arch">
        <path d={ARCH} />
      </clipPath>
      <g clipPath="url(#card-arch)">{children}</g>
      <path d={ARCH} fill="none" stroke="var(--card-edge)" strokeWidth={1.6} />
    </g>
  );
}

export function CardFace({ card, width = CARD_WIDTH, className, ariaLabel }: CardFaceProps): JSX.Element {
  const height = (width / CARD_WIDTH) * CARD_HEIGHT;
  const { t } = useI18n();
  const id = cardId(card);
  const label = ariaLabel ?? cardLabel(card, t);
  const bout = isBout(card);
  const shared = {
    className,
    width,
    height,
    viewBox: `0 0 ${CARD_WIDTH} ${CARD_HEIGHT}`,
    role: 'img' as const,
    'aria-label': label,
    'data-card': id,
  };

  if (isExcuse(card)) {
    return (
      <svg {...shared}>
        <Frame fill="var(--excuse-bg)" bout />
        <Arch>
          <ExcuseScene />
        </Arch>
        <Corners index="★" colour="var(--excuse-ink)" />
        <text x={30} y={97} className="card-name" fill="var(--excuse-ink)">
          EXCUSE
        </text>
        <BoutSeal />
      </svg>
    );
  }

  if (isTrump(card)) {
    const rank = rankOf(card);
    return (
      <svg {...shared}>
        <Frame fill="var(--trump-bg)" bout={bout} />
        <Arch>
          <TrumpScene rank={rank} />
        </Arch>
        <Corners index={String(rank)} colour="var(--trump-ink)" />
        {bout && <BoutSeal />}
      </svg>
    );
  }

  const suit = suitOf(card) as Suit;
  const rank = rankOf(card);
  const colour = SUIT_COLOUR[suit];
  const letter = COURT_LETTERS[rank];

  return (
    <svg {...shared}>
      <Frame fill="var(--card-bg)" />
      {letter !== undefined ? (
        <g transform={`translate(${FIGURE_X} ${FIGURE_Y}) scale(${FIGURE_SCALE})`}>
          <Court rank={rank} suit={suit} />
        </g>
      ) : (
        <Pips suit={suit} rank={rank} />
      )}
      <Corners index={letter ?? String(rank)} colour={colour} suit={suit} />
    </svg>
  );
}

function Frame({ fill, bout = false }: { fill: string; bout?: boolean }): JSX.Element {
  return (
    <>
      <rect
        x={0.75}
        y={0.75}
        width={CARD_WIDTH - 1.5}
        height={CARD_HEIGHT - 1.5}
        rx={5}
        fill={fill}
        stroke="var(--card-edge)"
        strokeWidth={1.2}
      />
      <rect
        x={3}
        y={3}
        width={CARD_WIDTH - 6}
        height={CARD_HEIGHT - 6}
        rx={3.4}
        fill="none"
        stroke={bout ? 'var(--bout)' : 'var(--card-edge)'}
        strokeWidth={bout ? 1.3 : 0.6}
        opacity={bout ? 1 : 0.5}
      />
    </>
  );
}

function Star({ cx, cy, r, fill }: { cx: number; cy: number; r: number; fill: string }): JSX.Element {
  const points: string[] = [];
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? r : r * 0.44;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    points.push(`${(cx + radius * Math.cos(angle)).toFixed(2)},${(cy + radius * Math.sin(angle)).toFixed(2)}`);
  }
  return <polygon points={points.join(' ')} fill={fill} />;
}

/** The back: a lattice in cream on cobalt, an oval medallion with a star. */
export function CardBack({ width = CARD_WIDTH, className }: { width?: number; className?: string }): JSX.Element {
  const height = (width / CARD_WIDTH) * CARD_HEIGHT;
  const lines: string[] = [];
  for (let k = -CARD_HEIGHT; k < CARD_WIDTH + CARD_HEIGHT; k += 6) {
    lines.push(`M${k} 0 L${k + CARD_HEIGHT} ${CARD_HEIGHT}`, `M${k} ${CARD_HEIGHT} L${k + CARD_HEIGHT} 0`);
  }
  return (
    <svg
      className={className}
      width={width}
      height={height}
      viewBox={`0 0 ${CARD_WIDTH} ${CARD_HEIGHT}`}
      aria-hidden="true"
    >
      <rect x={0.75} y={0.75} width={CARD_WIDTH - 1.5} height={CARD_HEIGHT - 1.5} rx={5} fill="var(--back-bg)" />
      <clipPath id="card-back-lattice">
        <rect x={4} y={4} width={CARD_WIDTH - 8} height={CARD_HEIGHT - 8} rx={3} />
      </clipPath>
      <path d={lines.join(' ')} stroke="var(--back-edge)" strokeWidth={0.6} opacity={0.45} clipPath="url(#card-back-lattice)" />
      <rect x={4} y={4} width={CARD_WIDTH - 8} height={CARD_HEIGHT - 8} rx={3} fill="none" stroke="var(--back-edge)" strokeWidth={0.8} />
      <ellipse cx={CARD_WIDTH / 2} cy={CARD_HEIGHT / 2} rx={14} ry={9} fill="var(--card-bg)" />
      <Star cx={CARD_WIDTH / 2} cy={CARD_HEIGHT / 2} r={6} fill="var(--back-bg)" />
    </svg>
  );
}
