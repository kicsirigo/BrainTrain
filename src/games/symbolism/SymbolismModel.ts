import type { Rect } from '../shared/geometry.ts';

export interface SymbolPair {
  pairIdx: number;
  symbolId: number; // 0..11
  code: string; // '1'..'9', 'A', 'B', 'C'
}

export interface SymbolismDeck {
  pairs: SymbolPair[];
  buttonOrder: number[]; // indices into pairs
  pairCorrectCounts: number[];
  pairFlipped: boolean[];
  answersSinceShuffle: number;
}

export interface SymbolismLayout {
  cueRect: Rect;
  keyStripRects: Rect[];
  promptRect: Rect;
  buttonRects: Rect[];
}

export const SYMBOLISM_CODES: readonly string[] = [
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  'A',
  'B',
  'C',
];

export const TOTAL_SYMBOL_GLYPHS = 12;

export function shuffleDifferentOrder(
  order: readonly number[],
  rng: () => number,
): number[] {
  if (order.length <= 1) {
    return [...order];
  }
  const next = [...order];
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  // Guarantee at least one position changed when length >= 2
  const same = next.every((val, idx) => val === order[idx]);
  if (same) {
    [next[0], next[1]] = [next[1], next[0]];
  }
  return next;
}

export function createSymbolismDeck(
  numPairs: number,
  rng: () => number = Math.random,
): SymbolismDeck {
  const safePairs = Math.max(2, Math.min(SYMBOLISM_CODES.length, numPairs));
  const glyphPool = Array.from({ length: TOTAL_SYMBOL_GLYPHS }, (_, i) => i);
  for (let i = glyphPool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [glyphPool[i], glyphPool[j]] = [glyphPool[j], glyphPool[i]];
  }

  const pairs: SymbolPair[] = Array.from({ length: safePairs }, (_, idx) => ({
    pairIdx: idx,
    symbolId: glyphPool[idx],
    code: SYMBOLISM_CODES[idx],
  }));

  return {
    pairs,
    buttonOrder: Array.from({ length: safePairs }, (_, i) => i),
    pairCorrectCounts: Array.from({ length: safePairs }, () => 0),
    pairFlipped: Array.from({ length: safePairs }, () => false),
    answersSinceShuffle: 0,
  };
}

export function pickNextTargetPair(
  numPairs: number,
  previousTargetIdx: number | null,
  rng: () => number,
): number {
  if (numPairs <= 1) return 0;
  let candidate = Math.floor(rng() * numPairs) % numPairs;
  if (previousTargetIdx !== null && candidate === previousTargetIdx) {
    candidate = (candidate + 1 + Math.floor(rng() * (numPairs - 1))) % numPairs;
  }
  return candidate;
}

export function computeDsstScore(correct: number, total: number): number {
  if (total <= 0 || correct <= 0) {
    return 0;
  }
  const acc = correct / total;
  return Math.round(correct * acc * acc);
}

export function computeSymbolismLayout(
  width: number,
  height: number,
  numPairs: number,
): SymbolismLayout {
  const safeW = Math.max(240, width);
  const safeH = Math.max(340, height);
  const padX = 12;

  const cueRect: Rect = { x: padX, y: 8, width: safeW - padX * 2, height: 28 };

  // Top key strip (1 row if <= 6, 2 rows if > 6)
  const keyCols = numPairs <= 6 ? numPairs : Math.ceil(numPairs / 2);
  const keyRows = numPairs <= 6 ? 1 : 2;
  const keyTop = 42;
  const keyAreaH = keyRows === 1 ? 66 : 112;
  const keyGap = 6;
  const keyW = (safeW - padX * 2 - keyGap * (keyCols - 1)) / keyCols;
  const keyH = (keyAreaH - keyGap * (keyRows - 1)) / keyRows;

  const keyStripRects: Rect[] = [];
  for (let i = 0; i < numPairs; i++) {
    const r = Math.floor(i / keyCols);
    const c = i % keyCols;
    keyStripRects.push({
      x: padX + c * (keyW + keyGap),
      y: keyTop + r * (keyH + keyGap),
      width: keyW,
      height: keyH,
    });
  }

  // Center prompt area
  const promptTop = keyTop + keyAreaH + 12;
  const promptH = Math.max(76, Math.min(106, safeH * 0.22));
  const promptW = Math.min(180, safeW * 0.52);
  const promptRect: Rect = {
    x: (safeW - promptW) / 2,
    y: promptTop,
    width: promptW,
    height: promptH,
  };

  // Bottom answer buttons grid
  const btnTop = promptTop + promptH + 14;
  const btnAvailH = Math.max(96, safeH - btnTop - 10);
  const btnCols = numPairs <= 3 ? numPairs : 4;
  const btnRows = Math.max(1, Math.ceil(numPairs / btnCols));
  const btnGap = 8;
  const btnW = (safeW - padX * 2 - btnGap * (btnCols - 1)) / btnCols;
  const btnH = Math.max(46, (btnAvailH - btnGap * (btnRows - 1)) / btnRows);

  const buttonRects: Rect[] = [];
  for (let i = 0; i < numPairs; i++) {
    const r = Math.floor(i / btnCols);
    const c = i % btnCols;
    buttonRects.push({
      x: padX + c * (btnW + btnGap),
      y: btnTop + r * (btnH + btnGap),
      width: btnW,
      height: btnH,
    });
  }

  return {
    cueRect,
    keyStripRects,
    promptRect,
    buttonRects,
  };
}
