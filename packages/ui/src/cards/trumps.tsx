import type { JSX } from 'react';

/**
 * The 21 trump scenes and the Excuse, drawn from scratch as flat geometry — no
 * deck artwork, nothing traced. The trumps follow one original theme, a day
 * that runs from dawn to the cosmos:
 *
 *   1–7    the Earth   dawn, meadow, village, mill, vine, market, forest
 *   8–14   the Water   river, bridge, lighthouse, sail, wave, storm, island
 *   15–20  the Sky     kite, birds, balloon, moon, stars, comet
 *   21     the Cosmos  a gold sun with its planets
 *
 * so the two trump bouts bracket the series: the Petit is the sunrise and the
 * 21 is the whole sky. The Excuse is a harlequin lattice with a gold star.
 *
 * Every scene is authored in a 76 x 115 box and placed by the card face, which
 * clips it to an arch. Nothing here depends on where it ends up.
 */

export const SCENE_WIDTH = 76;
export const SCENE_HEIGHT = 115;

const INK = '#1c1a17';
const CREAM = '#fbf7ec';
const DAWN = '#f1e3bd';
const SKY = '#bcd0e6';
const NIGHT = '#1d2f66';
const RED = '#c2381f';
const BLUE = '#27408b';
const GOLD = '#c9962b';
const GREEN = '#2f6b55';
const LEAF = '#3f8a6a';
const PINE = '#1f4a3a';
const RIVER = '#6f8fc9';
const WOOD = '#8a5a2b';
const GRAPE = '#6b3f8f';

/** A wavy line across the whole box, `count` crests long. */
const WAVES = 'q6 -4 12 0 t12 0 t12 0 t12 0 t12 0 t12 0 t12 0';

function Sparkle({ x, y, r }: { x: number; y: number; r: number }): JSX.Element {
  const s = r * 0.4;
  return (
    <path
      d={`M${x} ${y - r} L${x + s} ${y - s} L${x + r} ${y} L${x + s} ${y + s} L${x} ${y + r} L${x - s} ${y + s} L${x - r} ${y} L${x - s} ${y - s} Z`}
      fill={CREAM}
    />
  );
}

const SCENES: Record<number, () => JSX.Element> = {
  // L'Aube — the Petit: the sun coming up over the hills.
  1: () => (
    <>
      <rect width={76} height={115} fill={DAWN} />
      <path
        d="M38 60 V42 M26 64 L16 52 M50 64 L60 52 M20 72 L6 66 M56 72 L70 66"
        stroke={GOLD}
        strokeWidth={1.6}
        strokeLinecap="round"
      />
      <circle cx={38} cy={80} r={16} fill={RED} />
      <path d="M0 80 Q38 70 76 80 V115 H0 Z" fill={BLUE} />
      <path d="M0 94 Q38 84 76 94 V115 H0 Z" fill={NIGHT} />
    </>
  ),
  // Le Pré
  2: () => (
    <>
      <rect width={76} height={115} fill={SKY} />
      <circle cx={56} cy={26} r={8} fill={GOLD} />
      <path d="M0 66 Q18 52 38 64 T76 58 V115 H0 Z" fill={GREEN} />
      <path d="M0 86 Q30 72 76 84 V115 H0 Z" fill={LEAF} />
      {[
        [16, 96, 3.2],
        [38, 103, 3.2],
        [60, 95, 3.2],
        [28, 88, 2.4],
        [50, 106, 2.4],
      ].map(([x, y, r]) => (
        <g key={`${x}-${y}`}>
          <circle cx={x} cy={y} r={r} fill={CREAM} />
          <circle cx={x} cy={y} r={(r as number) * 0.4} fill={RED} />
        </g>
      ))}
    </>
  ),
  // Le Village
  3: () => (
    <>
      <rect width={76} height={115} fill={SKY} />
      <rect y={88} width={76} height={27} fill={GREEN} />
      <rect x={6} y={66} width={20} height={22} fill={CREAM} />
      <path d="M4 66 L16 54 L28 66 Z" fill={RED} />
      <rect x={30} y={48} width={16} height={40} fill={CREAM} />
      <path d="M28 48 L38 26 L48 48 Z" fill={BLUE} />
      <path d="M38 26 V17 M35 20 H41" stroke={INK} strokeWidth={1.2} />
      <circle cx={38} cy={58} r={3.5} fill="none" stroke={INK} strokeWidth={1} />
      <rect x={50} y={70} width={20} height={18} fill={CREAM} />
      <path d="M48 70 L60 58 L72 70 Z" fill={RED} />
      <g fill={INK}>
        <rect x={10} y={72} width={4} height={5} />
        <rect x={18} y={78} width={4} height={10} />
        <rect x={35} y={76} width={6} height={12} />
        <rect x={54} y={75} width={4} height={5} />
        <rect x={62} y={75} width={4} height={5} />
      </g>
    </>
  ),
  // Le Moulin
  4: () => (
    <>
      <rect width={76} height={115} fill={DAWN} />
      <path d="M0 92 Q38 80 76 92 V115 H0 Z" fill={GREEN} />
      <path d="M31 96 L45 96 L42 54 L34 54 Z" fill={CREAM} stroke={INK} strokeWidth={1} />
      <path d="M32 54 L44 54 L38 44 Z" fill={RED} />
      <rect x={36} y={84} width={4} height={12} fill={INK} />
      <g transform="rotate(25 38 50)">
        <rect x={36.5} y={16} width={3} height={68} fill={BLUE} />
        <rect x={4} y={48.5} width={68} height={3} fill={BLUE} />
        <rect x={39.5} y={18} width={7} height={26} fill={CREAM} stroke={BLUE} strokeWidth={0.8} />
        <rect x={29.5} y={56} width={7} height={26} fill={CREAM} stroke={BLUE} strokeWidth={0.8} />
        <rect x={6} y={41.5} width={26} height={7} fill={CREAM} stroke={BLUE} strokeWidth={0.8} />
        <rect x={44} y={51.5} width={26} height={7} fill={CREAM} stroke={BLUE} strokeWidth={0.8} />
      </g>
      <circle cx={38} cy={50} r={2.5} fill={GOLD} />
    </>
  ),
  // La Vigne
  5: () => (
    <>
      <rect width={76} height={115} fill={DAWN} />
      <rect y={84} width={76} height={31} fill={GREEN} />
      <path d="M0 92 H76 M0 100 H76 M0 108 H76" stroke={CREAM} strokeWidth={1.2} opacity={0.5} />
      <path d="M10 84 V70 M66 84 V70" stroke={WOOD} strokeWidth={1.6} />
      <path d="M38 37 L41 26" stroke={INK} strokeWidth={1.5} />
      <path d="M38 36 C28 24 16 30 20 38 C24 44 34 40 38 36 Z" fill={LEAF} />
      <path d="M40 34 C50 22 62 28 58 36 C54 42 44 38 40 34 Z" fill={GREEN} />
      {[
        [29, 45],
        [38, 44],
        [47, 45],
        [33, 54],
        [43, 54],
        [38, 63],
      ].map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <circle cx={x} cy={y} r={5} fill={GRAPE} />
          <circle cx={(x as number) - 2} cy={(y as number) - 2} r={1.2} fill={CREAM} opacity={0.55} />
        </g>
      ))}
    </>
  ),
  // Le Marché
  6: () => (
    <>
      <rect width={76} height={115} fill={SKY} />
      <rect y={96} width={76} height={19} fill="#e0c78f" />
      <path d="M2 44 L38 32 L74 44 Z" fill={BLUE} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <g key={i}>
          <rect x={2 + i * 12} y={44} width={12} height={14} fill={i % 2 ? CREAM : RED} />
          <circle cx={8 + i * 12} cy={58} r={6} fill={i % 2 ? CREAM : RED} />
        </g>
      ))}
      <rect x={6} y={62} width={2.5} height={34} fill={INK} />
      <rect x={67.5} y={62} width={2.5} height={34} fill={INK} />
      <rect x={6} y={84} width={64} height={14} fill={WOOD} />
      {[
        [16, 80, GOLD],
        [25, 80, GOLD],
        [20.5, 74, GOLD],
        [38, 80, RED],
        [47, 80, RED],
        [42.5, 74, RED],
        [60, 80, LEAF],
      ].map(([x, y, fill]) => (
        <circle key={`${x}-${y}`} cx={x as number} cy={y as number} r={4.5} fill={fill as string} />
      ))}
    </>
  ),
  // La Forêt
  7: () => (
    <>
      <rect width={76} height={115} fill={DAWN} />
      <circle cx={56} cy={26} r={9} fill={RED} />
      <path d="M8 92 L20 40 L32 92 Z M42 92 L56 34 L70 92 Z" fill={PINE} />
      <path d="M-4 104 L12 52 L28 104 Z M24 104 L38 46 L52 104 Z M50 104 L66 58 L82 104 Z" fill={GREEN} />
      <rect y={100} width={76} height={15} fill={PINE} />
    </>
  ),
  // La Rivière
  8: () => (
    <>
      <rect width={76} height={115} fill={SKY} />
      <circle cx={16} cy={22} r={7} fill={GOLD} />
      <rect y={44} width={76} height={71} fill={LEAF} />
      <path d="M0 44 Q20 36 40 44 T76 42 V48 H0 Z" fill={GREEN} />
      <path
        d="M34 44 C44 58 22 68 32 82 C42 96 26 106 34 115 L58 115 C48 104 64 94 52 82 C40 68 58 58 44 44 Z"
        fill={RIVER}
      />
      <path d="M38 60 Q42 64 38 68 M44 92 Q48 96 44 100" stroke={CREAM} strokeWidth={1.2} fill="none" />
      <circle cx={12} cy={62} r={6} fill={PINE} />
      <circle cx={64} cy={72} r={7} fill={PINE} />
      <circle cx={14} cy={96} r={5} fill={PINE} />
    </>
  ),
  // Le Pont
  9: () => (
    <>
      <rect width={76} height={115} fill={DAWN} />
      <circle cx={58} cy={22} r={6} fill={RED} />
      <rect y={78} width={76} height={37} fill={BLUE} />
      <path d="M12 78 Q38 108 64 78" fill="none" stroke={GOLD} strokeWidth={2} opacity={0.55} />
      <path d="M6 92 H16 M50 98 H64 M24 106 H36" stroke={CREAM} strokeWidth={1} opacity={0.6} />
      <rect y={43} width={76} height={2.5} fill={WOOD} />
      {[4, 14, 24, 34, 44, 54, 64].map((x) => (
        <rect key={x} x={x} y={45} width={2} height={9} fill={GOLD} />
      ))}
      <path d="M0 54 H76 V78 H64 Q38 46 12 78 H0 Z" fill={GOLD} />
      <path d="M0 54 H76" stroke={INK} strokeWidth={1.2} />
      <path d="M0 62 H16 M60 62 H76 M0 70 H9 M67 70 H76" stroke={WOOD} strokeWidth={1} opacity={0.7} />
    </>
  ),
  // Le Phare
  10: () => (
    <>
      <rect width={76} height={115} fill={SKY} />
      <path d="M43 37 L76 22 L76 52 Z" fill={CREAM} opacity={0.85} />
      <rect y={88} width={76} height={27} fill={BLUE} />
      <path d={`M0 98 ${WAVES}`} stroke={CREAM} fill="none" strokeWidth={1} />
      <path d="M16 92 Q38 78 60 92 Z" fill={INK} />
      <path d="M31 88 L45 88 L43 44 L33 44 Z" fill={CREAM} />
      <path d="M32.3 74 L43.7 74 L43.4 66 L32.6 66 Z" fill={RED} />
      <path d="M32.9 58 L43.1 58 L42.9 51 L33.1 51 Z" fill={RED} />
      <rect x={32} y={36} width={12} height={8} fill={GOLD} />
      <path d="M31 36 L38 28 L45 36 Z" fill={INK} />
      <path d="M29 44 H47" stroke={INK} strokeWidth={1.5} />
    </>
  ),
  // La Voile
  11: () => (
    <>
      <rect width={76} height={115} fill={SKY} />
      <circle cx={16} cy={22} r={7} fill={GOLD} />
      <path d="M40 24 V80" stroke={INK} strokeWidth={1.5} />
      <path d="M42 26 L42 78 L66 78 Z" fill={CREAM} stroke={INK} strokeWidth={0.6} />
      <path d="M38 34 L38 78 L18 78 Z" fill={GOLD} />
      <path d="M40 24 L50 27 L40 30 Z" fill={RED} />
      <path d="M14 80 H66 L58 90 H22 Z" fill={RED} />
      <path d={`M0 90 ${WAVES} V115 H0 Z`} fill={BLUE} />
      <path d={`M0 102 ${WAVES}`} stroke={CREAM} fill="none" strokeWidth={1} opacity={0.6} />
    </>
  ),
  // La Vague
  12: () => (
    <>
      <rect width={76} height={115} fill={DAWN} />
      <circle cx={60} cy={22} r={8} fill={RED} />
      <path
        d="M0 115 V80 C4 48 40 26 60 44 C72 56 64 74 50 70 C42 67 43 56 51 56 C46 47 30 52 26 70 C23 84 32 96 44 100 L76 100 V115 Z"
        fill={BLUE}
      />
      <path d="M0 104 Q20 98 40 104 T76 102 V115 H0 Z" fill={NIGHT} />
      {[
        [20, 56, 2],
        [30, 46, 2.4],
        [42, 40, 2.2],
        [54, 41, 1.8],
        [63, 48, 1.6],
      ].map(([x, y, r]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={CREAM} />
      ))}
    </>
  ),
  // L'Orage
  13: () => (
    <>
      <rect width={76} height={115} fill="#2c3040" />
      <g fill="#d9d2c0">
        <circle cx={26} cy={40} r={11} />
        <circle cx={42} cy={34} r={14} />
        <circle cx={56} cy={42} r={10} />
        <rect x={18} y={40} width={44} height={12} rx={6} />
      </g>
      <path d="M42 54 L32 76 L40 76 L33 98 L52 68 L44 68 L50 54 Z" fill={GOLD} />
      <path
        d="M20 58 L16 70 M26 62 L22 74 M58 58 L54 70 M64 62 L60 74 M14 80 L10 92 M62 82 L58 94"
        stroke={RIVER}
        strokeWidth={1.4}
        strokeLinecap="round"
      />
      <rect y={104} width={76} height={11} fill={INK} />
    </>
  ),
  // L'Île
  14: () => (
    <>
      <rect width={76} height={115} fill={DAWN} />
      <circle cx={22} cy={64} r={12} fill={RED} />
      <rect y={70} width={76} height={45} fill={BLUE} />
      <path d="M4 86 H18 M46 92 H62 M20 102 H34" stroke={CREAM} strokeWidth={1} opacity={0.6} />
      <path d="M12 76 Q38 56 64 76 Z" fill={GOLD} />
      <path d="M40 72 C40 58 44 48 46 38" stroke={WOOD} strokeWidth={2.5} fill="none" />
      <g fill={GREEN}>
        <path d="M46 38 C38 30 28 32 24 38 C32 34 40 36 46 38 Z" />
        <path d="M46 38 C54 28 64 30 68 36 C60 33 52 35 46 38 Z" />
        <path d="M46 38 C44 28 48 22 54 20 C50 26 48 32 46 38 Z" />
        <path d="M46 38 C40 34 34 40 32 46 C36 40 42 38 46 38 Z" />
      </g>
    </>
  ),
  // Le Cerf-volant
  15: () => (
    <>
      <rect width={76} height={115} fill={SKY} />
      <ellipse cx={16} cy={22} rx={10} ry={4} fill={CREAM} />
      <ellipse cx={62} cy={64} rx={9} ry={3.5} fill={CREAM} />
      <path d="M0 96 Q38 82 76 96 V115 H0 Z" fill={GREEN} />
      <path d="M44 50 L12 104" stroke={INK} strokeWidth={0.6} opacity={0.6} />
      <path d="M44 14 L58 32 L44 50 L30 32 Z" fill={RED} />
      <path d="M44 14 L58 32 L44 32 Z" fill={GOLD} />
      <path d="M30 32 L44 32 L44 50 Z" fill={BLUE} />
      <path d="M30 32 H58 M44 14 V50" stroke={INK} strokeWidth={0.8} />
      <path d="M44 50 C40 60 50 66 44 74 C38 82 46 88 40 96" stroke={INK} strokeWidth={1} fill="none" />
      <path d="M42 60 l4 -3 v6 z M46 74 l-4 -3 v6 z M42 88 l4 -3 v6 z" fill={RED} />
    </>
  ),
  // Les Oiseaux
  16: () => (
    <>
      <rect width={76} height={115} fill={DAWN} />
      <circle cx={38} cy={80} r={22} fill={GOLD} />
      <rect y={92} width={76} height={23} fill={RED} />
      <path
        d="M10 30 q4 -4 8 0 q4 -4 8 0 M34 22 q5 -5 10 0 q5 -5 10 0 M50 40 q3 -3 6 0 q3 -3 6 0 M22 48 q3.5 -3.5 7 0 q3.5 -3.5 7 0 M58 16 q2.5 -2.5 5 0 q2.5 -2.5 5 0 M38 60 q3 -3 6 0 q3 -3 6 0"
        fill="none"
        stroke={INK}
        strokeWidth={1.6}
        strokeLinecap="round"
      />
    </>
  ),
  // La Montgolfière
  17: () => (
    <>
      <rect width={76} height={115} fill={SKY} />
      <ellipse cx={14} cy={80} rx={12} ry={4} fill={CREAM} />
      <ellipse cx={62} cy={24} rx={10} ry={3.5} fill={CREAM} />
      <path d="M18 46 L58 46 L46 64 L30 64 Z" fill={RED} />
      <circle cx={38} cy={40} r={21} fill={RED} />
      <ellipse cx={38} cy={40} rx={11} ry={21} fill={GOLD} />
      <ellipse cx={38} cy={40} rx={4} ry={21} fill={BLUE} />
      <path d="M31 64 L34 76 M45 64 L42 76" stroke={INK} strokeWidth={0.8} />
      <rect x={33} y={76} width={10} height={8} fill={WOOD} />
      <path d="M0 104 Q38 94 76 104 V115 H0 Z" fill={GREEN} />
    </>
  ),
  // La Lune
  18: () => (
    <>
      <rect width={76} height={115} fill={NIGHT} />
      <circle cx={40} cy={44} r={20} fill={GOLD} />
      <circle cx={48} cy={37} r={18} fill={NIGHT} />
      <Sparkle x={14} y={20} r={3.6} />
      <Sparkle x={62} y={64} r={3.6} />
      <Sparkle x={18} y={72} r={2.8} />
      <Sparkle x={60} y={15} r={2.8} />
      <path d="M0 96 Q20 84 40 94 T76 90 V115 H0 Z" fill={INK} />
    </>
  ),
  // Les Étoiles
  19: () => (
    <>
      <rect width={76} height={115} fill={NIGHT} />
      <path
        d="M12 30 L26 22 L40 34 L54 26 L66 40 M40 34 L36 56 L50 70 L62 62 M36 56 L20 66"
        stroke={CREAM}
        strokeWidth={0.7}
        opacity={0.55}
        fill="none"
      />
      {[
        [12, 30, 1.8],
        [26, 22, 2.2],
        [40, 34, 1.8],
        [54, 26, 2],
        [66, 40, 1.6],
        [36, 56, 2],
        [50, 70, 1.8],
        [62, 62, 1.6],
        [20, 66, 1.8],
      ].map(([x, y, r]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={CREAM} />
      ))}
      <path d="M58 82 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2 z" fill={GOLD} />
      <rect y={102} width={76} height={13} fill={INK} />
    </>
  ),
  // La Comète
  20: () => (
    <>
      <rect width={76} height={115} fill={INK} />
      {[
        [14, 20, 1],
        [30, 12, 0.8],
        [66, 70, 1],
        [50, 96, 0.8],
        [62, 104, 1.2],
      ].map(([x, y, r]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={CREAM} />
      ))}
      <path d="M54 30 L4 86 L14 92 Z" fill={RED} />
      <path d="M56 32 L12 98 L22 100 Z" fill={GOLD} opacity={0.85} />
      <path d="M58 30 L22 92 L28 92 Z" fill={CREAM} opacity={0.7} />
      <circle cx={57} cy={29} r={7} fill={CREAM} />
      <circle cx={57} cy={29} r={3.5} fill={GOLD} />
    </>
  ),
  // Le Cosmos — the 21: a gold sun with its planets on their orbits.
  21: () => (
    <>
      <rect width={76} height={115} fill={NIGHT} />
      <g fill="none" stroke={GOLD} strokeWidth={0.8} opacity={0.7}>
        <circle cx={38} cy={58} r={16} />
        <circle cx={38} cy={58} r={25} />
        <circle cx={38} cy={58} r={34} />
      </g>
      <g fill={GOLD}>
        <rect x={29} y={49} width={18} height={18} transform="rotate(45 38 58)" />
        <rect x={29} y={49} width={18} height={18} />
        <circle cx={38} cy={58} r={10} />
      </g>
      <circle cx={38} cy={58} r={6} fill={RED} />
      <circle cx={54} cy={58} r={3} fill={RED} />
      <circle cx={38} cy={33} r={3.5} fill={CREAM} />
      <circle cx={14} cy={34} r={3} fill={LEAF} />
      <circle cx={62} cy={82} r={2.2} fill={RIVER} />
      <circle cx={10} cy={100} r={0.9} fill={CREAM} />
      <circle cx={66} cy={14} r={0.9} fill={CREAM} />
    </>
  ),
};

/** Original titles, used for the accessible name of the scene only. */
export const TRUMP_TITLES: Record<number, { fr: string; en: string }> = {
  1: { fr: "L'Aube", en: 'Dawn' },
  2: { fr: 'Le Pré', en: 'The Meadow' },
  3: { fr: 'Le Village', en: 'The Village' },
  4: { fr: 'Le Moulin', en: 'The Mill' },
  5: { fr: 'La Vigne', en: 'The Vine' },
  6: { fr: 'Le Marché', en: 'The Market' },
  7: { fr: 'La Forêt', en: 'The Forest' },
  8: { fr: 'La Rivière', en: 'The River' },
  9: { fr: 'Le Pont', en: 'The Bridge' },
  10: { fr: 'Le Phare', en: 'The Lighthouse' },
  11: { fr: 'La Voile', en: 'The Sail' },
  12: { fr: 'La Vague', en: 'The Wave' },
  13: { fr: "L'Orage", en: 'The Storm' },
  14: { fr: "L'Île", en: 'The Island' },
  15: { fr: 'Le Cerf-volant', en: 'The Kite' },
  16: { fr: 'Les Oiseaux', en: 'The Birds' },
  17: { fr: 'La Montgolfière', en: 'The Balloon' },
  18: { fr: 'La Lune', en: 'The Moon' },
  19: { fr: 'Les Étoiles', en: 'The Stars' },
  20: { fr: 'La Comète', en: 'The Comet' },
  21: { fr: 'Le Cosmos', en: 'The Cosmos' },
};

export function TrumpScene({ rank }: { rank: number }): JSX.Element {
  const Scene = SCENES[rank] ?? SCENES[1] ?? (() => <></>);
  return <Scene />;
}

/** The Excuse: a harlequin lattice in the deck's three inks, a gold star at its heart. */
export function ExcuseScene(): JSX.Element {
  const colours = [RED, BLUE, GOLD];
  const diamonds: JSX.Element[] = [];
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 4; col++) {
      diamonds.push(
        <path
          key={`${row}-${col}`}
          d={`M${9.5 + col * 19} ${row * 23} l9.5 11.5 l-9.5 11.5 l-9.5 -11.5 Z`}
          fill={colours[(row + col) % 3]}
        />,
      );
    }
  }
  return (
    <>
      <rect width={76} height={115} fill={DAWN} />
      {diamonds}
      <circle cx={38} cy={57.5} r={15} fill={CREAM} stroke={GOLD} strokeWidth={1.5} />
      <polygon
        points="38,47.5 40.35,54.26 47.51,54.41 41.8,58.74 43.88,65.59 38,61.5 32.12,65.59 34.2,58.74 28.49,54.41 35.65,54.26"
        fill={GOLD}
      />
    </>
  );
}
