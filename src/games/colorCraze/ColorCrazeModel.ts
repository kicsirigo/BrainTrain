import type { ColorCrazeParams } from '../../config/gameConfigs/colorCraze.ts';
import type { Rect } from '../shared/geometry.ts';

export type ColorCrazeColorKey =
  | 'red'
  | 'blue'
  | 'green'
  | 'yellow'
  | 'purple'
  | 'orange';

export const COLOR_CRAZE_COLOR_KEYS: readonly ColorCrazeColorKey[] = [
  'red',
  'blue',
  'green',
  'yellow',
  'purple',
  'orange',
];

export const COLOR_CRAZE_HEX: Record<ColorCrazeColorKey, string> = {
  red: '#EF4444',
  blue: '#2563EB',
  green: '#10B981',
  yellow: '#CA8A04',
  purple: '#8B5CF6',
  orange: '#F97316',
};

export type ColorCrazeSymbol =
  | 'circle'
  | 'triangle'
  | 'square'
  | 'diamond'
  | 'star'
  | 'hexagon';

export const COLOR_CRAZE_SYMBOLS: readonly ColorCrazeSymbol[] = [
  'circle',
  'triangle',
  'square',
  'diamond',
  'star',
  'hexagon',
];

export interface ColorCrazeCard {
  inkColor: ColorCrazeColorKey;
  symbol: ColorCrazeSymbol;
  textColorKey: ColorCrazeColorKey;
}

export type ColorCrazeRule = 'COLOR' | 'SYMBOL';

export interface ColorCrazeRound {
  activeRule: ColorCrazeRule;
  isNegated: boolean;
  reference: ColorCrazeCard;
  cards: ColorCrazeCard[];
  correctIndex: number;
}

export interface ColorCrazeLayout {
  cueRect: Rect;
  referenceRect: Rect;
  cardRects: Rect[];
  cols: number;
}

function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function pickDifferent<T>(
  pool: readonly T[],
  exclude: T,
  rng: () => number,
): T {
  const filtered = pool.filter((item) => item !== exclude);
  if (filtered.length === 0) {
    return pool[0];
  }
  return filtered[Math.floor(rng() * filtered.length)];
}

export function isColorCrazeCardValid(
  card: ColorCrazeCard,
  reference: ColorCrazeCard,
  activeRule: ColorCrazeRule,
  isNegated: boolean,
): boolean {
  const matches =
    activeRule === 'COLOR'
      ? card.inkColor === reference.inkColor
      : card.symbol === reference.symbol;
  return isNegated ? !matches : matches;
}

export function generateColorCrazeRound(
  params: ColorCrazeParams,
  rng: () => number,
  overrides?: { activeRule?: ColorCrazeRule; isNegated?: boolean },
): ColorCrazeRound {
  const activeColors = COLOR_CRAZE_COLOR_KEYS.slice(
    0,
    Math.max(3, Math.min(COLOR_CRAZE_COLOR_KEYS.length, params.numColors)),
  );
  const activeRule: ColorCrazeRule =
    overrides?.activeRule ??
    (params.matchDimension === 'BOTH'
      ? rng() < 0.5
        ? 'COLOR'
        : 'SYMBOL'
      : params.matchDimension);
  const isNegated =
    overrides?.isNegated ?? rng() < params.negationProbability;

  const refInk = activeColors[Math.floor(rng() * activeColors.length)];
  const refSym =
    COLOR_CRAZE_SYMBOLS[Math.floor(rng() * COLOR_CRAZE_SYMBOLS.length)];
  const refText =
    rng() < params.incongruentProbability
      ? pickDifferent(activeColors, refInk, rng)
      : refInk;

  const reference: ColorCrazeCard = {
    inkColor: refInk,
    symbol: refSym,
    textColorKey: refText,
  };

  const makeTextColor = (ink: ColorCrazeColorKey): ColorCrazeColorKey =>
    rng() < params.incongruentProbability
      ? pickDifferent(activeColors, ink, rng)
      : ink;

  // Build exactly 1 unique valid target card
  let targetCard: ColorCrazeCard;
  if (activeRule === 'COLOR') {
    const targetInk = isNegated
      ? pickDifferent(activeColors, refInk, rng)
      : refInk;
    const targetSym = isNegated
      ? COLOR_CRAZE_SYMBOLS[Math.floor(rng() * COLOR_CRAZE_SYMBOLS.length)]
      : pickDifferent(COLOR_CRAZE_SYMBOLS, refSym, rng);
    targetCard = {
      inkColor: targetInk,
      symbol: targetSym,
      textColorKey: makeTextColor(targetInk),
    };
  } else {
    const targetSym = isNegated
      ? pickDifferent(COLOR_CRAZE_SYMBOLS, refSym, rng)
      : refSym;
    const targetInk = isNegated
      ? activeColors[Math.floor(rng() * activeColors.length)]
      : pickDifferent(activeColors, refInk, rng);
    targetCard = {
      inkColor: targetInk,
      symbol: targetSym,
      textColorKey: makeTextColor(targetInk),
    };
  }

  // Build (numCards - 1) invalid distractor cards so targetCard is strictly unique
  const distractors: ColorCrazeCard[] = [];
  const distractorCount = Math.max(2, params.numCards - 1);
  for (let i = 0; i < distractorCount; i++) {
    if (activeRule === 'COLOR') {
      const dInk = isNegated
        ? refInk
        : pickDifferent(activeColors, refInk, rng);
      const dSym =
        i === 0
          ? refSym
          : COLOR_CRAZE_SYMBOLS[
              Math.floor(rng() * COLOR_CRAZE_SYMBOLS.length)
            ];
      distractors.push({
        inkColor: dInk,
        symbol: dSym,
        textColorKey: i === 0 && !isNegated ? refInk : makeTextColor(dInk),
      });
    } else {
      const dSym = isNegated
        ? refSym
        : pickDifferent(COLOR_CRAZE_SYMBOLS, refSym, rng);
      const dInk =
        i === 0
          ? refInk
          : activeColors[Math.floor(rng() * activeColors.length)];
      distractors.push({
        inkColor: dInk,
        symbol: dSym,
        textColorKey: makeTextColor(dInk),
      });
    }
  }

  const tagged = shuffleWithRng(
    [
      { card: targetCard, isTarget: true },
      ...distractors.map((card) => ({ card, isTarget: false })),
    ],
    rng,
  );

  const cards = tagged.map((item) => item.card);
  const correctIndex = tagged.findIndex((item) => item.isTarget);

  return {
    activeRule,
    isNegated,
    reference,
    cards,
    correctIndex,
  };
}

export function computeColorCrazeLayout(
  width: number,
  height: number,
  numCards: number,
): ColorCrazeLayout {
  const safeW = Math.max(240, width);
  const safeH = Math.max(320, height);
  const marginX = 14;

  const cueRect: Rect = {
    x: marginX,
    y: 10,
    width: safeW - marginX * 2,
    height: 44,
  };

  const refW = Math.min(180, Math.round(safeW * 0.48));
  const refH = Math.min(84, Math.max(66, Math.round(safeH * 0.16)));
  const referenceRect: Rect = {
    x: Math.round((safeW - refW) / 2),
    y: cueRect.y + cueRect.height + 10,
    width: refW,
    height: refH,
  };

  const cols = numCards <= 3 ? numCards : numCards <= 9 ? 3 : 4;
  const rows = Math.ceil(numCards / cols);
  const gridTop = referenceRect.y + referenceRect.height + 14;
  const availH = Math.max(120, safeH - gridTop - 14);
  const availW = safeW - marginX * 2;
  const gap = 8;

  const cardW = Math.floor((availW - gap * (cols - 1)) / cols);
  const cardH = Math.min(
    92,
    Math.floor((availH - gap * (rows - 1)) / rows),
  );
  const totalW = cardW * cols + gap * (cols - 1);
  const startX = Math.round((safeW - totalW) / 2);

  const cardRects: Rect[] = [];
  for (let i = 0; i < numCards; i++) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    cardRects.push({
      x: startX + c * (cardW + gap),
      y: gridTop + r * (cardH + gap),
      width: cardW,
      height: cardH,
    });
  }

  return {
    cueRect,
    referenceRect,
    cardRects,
    cols,
  };
}
