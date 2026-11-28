import type { MemoflowParams } from '../../config/gameConfigs/memoflow.ts';
import type { Rect } from '../shared/geometry.ts';

export type MemoflowSymbol =
  | 'circle'
  | 'triangle'
  | 'square'
  | 'diamond'
  | 'star'
  | 'hexagon'
  | 'cross'
  | 'crescent';

export const MEMOFLOW_SYMBOLS: readonly MemoflowSymbol[] = [
  'circle',
  'triangle',
  'square',
  'diamond',
  'star',
  'hexagon',
  'cross',
  'crescent',
];

export const MEMOFLOW_PALETTE: readonly string[] = [
  '#0D77B5',
  '#10B981',
  '#F59E0B',
  '#8B5CF6',
  '#EF4444',
  '#06B6D4',
  '#EC4899',
  '#475569',
];

export interface MemoflowCard {
  id: number;
  symbol: MemoflowSymbol;
  color: string;
}

export interface MemoflowTrial {
  card: MemoflowCard;
  isPriming: boolean;
  isMatch: boolean;
  targetCardId: number | null;
  nBack: number;
}

export interface MemoflowLayout {
  cueRect: Rect;
  cardRect: Rect;
  matchRect: Rect;
  noMatchRect: Rect;
}

export function getMemoflowCard(cardId: number): MemoflowCard {
  const idx =
    ((Math.floor(cardId) % MEMOFLOW_SYMBOLS.length) + MEMOFLOW_SYMBOLS.length) %
    MEMOFLOW_SYMBOLS.length;
  return {
    id: idx,
    symbol: MEMOFLOW_SYMBOLS[idx],
    color: MEMOFLOW_PALETTE[idx],
  };
}

export function generateMemoflowTrial(
  params: MemoflowParams,
  history: readonly number[],
  rng: () => number,
): MemoflowTrial {
  const numCards = Math.max(
    2,
    Math.min(MEMOFLOW_SYMBOLS.length, Math.floor(params.numCards)),
  );
  const nBack = Math.max(1, Math.floor(params.nBack));

  if (history.length < nBack) {
    const cardId = Math.floor(rng() * numCards);
    return {
      card: getMemoflowCard(cardId),
      isPriming: true,
      isMatch: false,
      targetCardId: null,
      nBack,
    };
  }

  const targetCardId = history[history.length - nBack];
  const isMatch = rng() < params.matchProbability;

  let cardId: number;
  if (isMatch) {
    cardId = targetCardId;
  } else {
    const candidates: number[] = [];
    for (let i = 0; i < numCards; i++) {
      if (i !== targetCardId) {
        candidates.push(i);
      }
    }
    cardId = candidates[Math.floor(rng() * candidates.length)] ?? 0;
  }

  return {
    card: getMemoflowCard(cardId),
    isPriming: false,
    isMatch,
    targetCardId,
    nBack,
  };
}

export function computeMemoflowLayout(
  width: number,
  height: number,
): MemoflowLayout {
  const w = Math.max(240, width);
  const h = Math.max(320, height);
  const padX = 16;

  const cueRect: Rect = {
    x: padX,
    y: 12,
    width: w - padX * 2,
    height: 36,
  };

  const btnHeight = Math.min(60, Math.max(46, Math.floor(h * 0.13)));
  const btnY = h - btnHeight - 20;
  const gap = 14;
  const btnWidth = Math.floor((w - padX * 2 - gap) / 2);

  const matchRect: Rect = {
    x: padX,
    y: btnY,
    width: btnWidth,
    height: btnHeight,
  };

  const noMatchRect: Rect = {
    x: padX + btnWidth + gap,
    y: btnY,
    width: btnWidth,
    height: btnHeight,
  };

  const cardAreaTop = cueRect.y + cueRect.height + 24;
  const cardAreaBottom = btnY - 24;
  const cardSize = Math.max(
    110,
    Math.min(200, w - padX * 4, cardAreaBottom - cardAreaTop),
  );

  const cardRect: Rect = {
    x: (w - cardSize) / 2,
    y: cardAreaTop + (cardAreaBottom - cardAreaTop - cardSize) / 2,
    width: cardSize,
    height: cardSize,
  };

  return {
    cueRect,
    cardRect,
    matchRect,
    noMatchRect,
  };
}
