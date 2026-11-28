import type { FormulaParams } from '../../config/gameConfigs/formula.ts';
import type { Rect } from '../shared/geometry.ts';

export type FormulaOp = '+' | '-' | '*' | '/';

export interface FormulaRound {
  op: FormulaOp;
  target: number;
  tiles: number[];
  solutionIndices: [number, number];
}

export interface FormulaLayout {
  cueRect: Rect;
  equationRect: Rect;
  tileRects: Rect[];
}

export function formatFormulaOp(op: FormulaOp): string {
  switch (op) {
    case '+':
      return '+';
    case '-':
      return '−';
    case '*':
      return '×';
    case '/':
      return '÷';
  }
}

export function isValidFormulaPair(
  tiles: readonly number[],
  firstIdx: number,
  secondIdx: number,
  op: FormulaOp,
  target: number,
): boolean {
  if (
    firstIdx === secondIdx ||
    firstIdx < 0 ||
    secondIdx < 0 ||
    firstIdx >= tiles.length ||
    secondIdx >= tiles.length
  ) {
    return false;
  }
  const a = tiles[firstIdx];
  const b = tiles[secondIdx];
  switch (op) {
    case '+':
      return a + b === target;
    case '-':
      return a - b === target;
    case '*':
      return a * b === target;
    case '/':
      return b !== 0 && a % b === 0 && Math.trunc(a / b) === target;
  }
}

function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function generateFormulaRound(
  params: FormulaParams,
  rng: () => number,
): FormulaRound {
  const numTiles = Math.max(3, Math.min(6, Math.floor(params.numTiles)));
  const minTarget = Math.max(2, Math.floor(params.minTarget));
  const maxTarget = Math.max(minTarget + 5, Math.floor(params.maxTarget));
  const op =
    params.operations[Math.floor(rng() * params.operations.length)] ?? '+';

  let target = minTarget;
  let a = 1;
  let b = 1;

  for (let attempt = 0; attempt < 100; attempt++) {
    if (op === '+') {
      target =
        minTarget + Math.floor(rng() * (maxTarget - minTarget + 1));
      a = 1 + Math.floor(rng() * (target - 1));
      b = target - a;
      if (a !== b) {
        break;
      }
    } else if (op === '-') {
      target =
        minTarget + Math.floor(rng() * (maxTarget - minTarget + 1));
      b = 2 + Math.floor(rng() * Math.max(10, Math.floor(target * 0.75)));
      a = target + b;
      if (a !== b) {
        break;
      }
    } else if (op === '*') {
      const maxFactor = Math.max(3, Math.floor(Math.sqrt(maxTarget)) + 4);
      const fa = 2 + Math.floor(rng() * Math.max(2, maxFactor - 1));
      const minFb = Math.max(2, Math.ceil(minTarget / fa));
      const maxFb = Math.max(minFb, Math.floor(maxTarget / fa));
      const fb = minFb + Math.floor(rng() * (maxFb - minFb + 1));
      const prod = fa * fb;
      if (fa !== fb && prod >= minTarget && prod <= maxTarget) {
        a = fa;
        b = fb;
        target = prod;
        break;
      }
    } else {
      // Division: A / B = target (B >= 2, distinct A & B)
      target =
        minTarget + Math.floor(rng() * (maxTarget - minTarget + 1));
      b = 2 + Math.floor(rng() * 8);
      a = target * b;
      if (a !== b) {
        break;
      }
    }
  }

  // Fallback safeguard in case '*' didn't hit inside the loop
  if (!isValidFormulaPair([a, b], 0, 1, op, target) || a === b) {
    if (op === '*') {
      a = 3;
      b = 4;
      target = 12;
    } else if (op === '/') {
      b = 3;
      target = Math.max(10, minTarget);
      a = target * b;
    } else if (op === '-') {
      target = Math.max(10, minTarget);
      b = 5;
      a = target + b;
    } else {
      target = Math.max(10, minTarget);
      a = 4;
      b = target - a;
    }
  }

  const tileSet = new Set<number>([a, b]);
  const baseMax = Math.max(a, b, target, 20);
  let guard = 0;
  while (tileSet.size < numTiles && guard < 120) {
    guard += 1;
    const anchor = rng() < 0.5 ? a : b;
    const delta =
      (rng() < 0.5 ? -1 : 1) * (1 + Math.floor(rng() * Math.max(6, Math.floor(baseMax * 0.35))));
    const candidate =
      guard < 50
        ? anchor + delta
        : 1 + Math.floor(rng() * (baseMax + 10));
    if (candidate > 0 && Number.isInteger(candidate) && !tileSet.has(candidate)) {
      tileSet.add(candidate);
    }
  }
  let nextFallback = 1;
  while (tileSet.size < numTiles) {
    if (!tileSet.has(nextFallback)) {
      tileSet.add(nextFallback);
    }
    nextFallback += 1;
  }

  const tagged = shuffleWithRng(
    Array.from(tileSet).map((val, i) => ({
      val,
      role: i === 0 ? 'a' : i === 1 ? 'b' : 'd',
    })),
    rng,
  );

  const tiles = tagged.map((t) => t.val);
  const idxA = tagged.findIndex((t) => t.role === 'a');
  const idxB = tagged.findIndex((t) => t.role === 'b');

  return {
    op,
    target,
    tiles,
    solutionIndices: [idxA, idxB],
  };
}

export function computeFormulaLayout(
  width: number,
  height: number,
  numTiles: number,
): FormulaLayout {
  const w = Math.max(240, width);
  const h = Math.max(320, height);
  const padX = 16;

  const cueRect: Rect = {
    x: padX,
    y: 12,
    width: w - padX * 2,
    height: 36,
  };

  const equationRect: Rect = {
    x: padX,
    y: cueRect.y + cueRect.height + 24,
    width: w - padX * 2,
    height: 76,
  };

  const count = Math.max(3, Math.min(6, Math.floor(numTiles)));
  const cols = count <= 3 ? 3 : count === 4 ? 2 : 3;
  const rows = Math.ceil(count / cols);
  const gap = 12;

  const gridTop = equationRect.y + equationRect.height + 28;
  const gridBottom = h - 24;
  const tileW = Math.floor((w - padX * 2 - gap * (cols - 1)) / cols);
  const tileH = Math.min(
    84,
    Math.max(54, Math.floor((gridBottom - gridTop - gap * (rows - 1)) / rows)),
  );
  const totalH = rows * tileH + (rows - 1) * gap;
  const startY = gridTop + Math.max(0, (gridBottom - gridTop - totalH) / 2);

  const tileRects: Rect[] = [];
  for (let i = 0; i < count; i++) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const rowItems =
      r === rows - 1 && count % cols !== 0 ? count % cols : cols;
    const rowWidth = rowItems * tileW + (rowItems - 1) * gap;
    const rowStartX = (w - rowWidth) / 2;
    tileRects.push({
      x: rowStartX + c * (tileW + gap),
      y: startY + r * (tileH + gap),
      width: tileW,
      height: tileH,
    });
  }

  return {
    cueRect,
    equationRect,
    tileRects,
  };
}
