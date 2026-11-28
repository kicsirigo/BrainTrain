import type { ChainReactionParams } from '../../config/gameConfigs/chainReaction.ts';
import type { Rect } from '../shared/geometry.ts';

export type ChainOp = '+' | '-' | '*' | '/';

export const CHAIN_SYMBOLS: readonly string[] = ['★', '◆', '▲', '●', '■'];

export interface ChainSymbolSubstitution {
  id: number;
  glyph: string;
  value: number;
  introStep: number;
  vanishAfterSteps: number;
}

export interface ChainReactionStep {
  stepIndex: number;
  leftValue: number;
  op: ChainOp;
  rhsValue: number;
  rhsSymbolId: number | null;
  rhsDisplay: string;
  result: number;
  choices: number[];
  correctChoiceIdx: number;
}

export interface ChainReactionRound {
  startValue: number;
  steps: ChainReactionStep[];
  symbols: ChainSymbolSubstitution[];
}

export interface ChainReactionLayout {
  cueRect: Rect;
  legendRect: Rect;
  equationRect: Rect;
  choiceRects: Rect[];
}

export function formatChainOp(op: ChainOp): string {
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

function buildStepChoices(
  correctVal: number,
  maxOperand: number,
  numChoices: number,
  rng: () => number,
): { choices: number[]; correctChoiceIdx: number } {
  const set = new Set<number>([correctVal]);
  const offsets = [-10, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 10];
  let guard = 0;
  while (set.size < numChoices && guard < 100) {
    guard += 1;
    let cand: number;
    if (guard < 45) {
      cand = correctVal + offsets[Math.floor(rng() * offsets.length)];
    } else {
      cand = Math.floor(rng() * Math.max(20, correctVal + maxOperand));
    }
    if (cand >= 0 && Number.isInteger(cand) && !set.has(cand)) {
      set.add(cand);
    }
  }
  let fallback = 0;
  while (set.size < numChoices) {
    if (!set.has(fallback)) {
      set.add(fallback);
    }
    fallback += 1;
  }

  const shuffled = shuffleWithRng(Array.from(set), rng);
  return {
    choices: shuffled,
    correctChoiceIdx: shuffled.indexOf(correctVal),
  };
}

export function getVisibleChainSymbols(
  round: ChainReactionRound,
  stepIdx: number,
): ChainSymbolSubstitution[] {
  return round.symbols.filter(
    (s) =>
      stepIdx >= s.introStep &&
      stepIdx < s.introStep + s.vanishAfterSteps,
  );
}

function pickOperationWithRhs(
  left: number,
  forcedRhs: number | null,
  allowedOps: readonly ChainOp[],
  maxOperand: number,
  rng: () => number,
): { op: ChainOp; rhs: number; result: number } {
  const ops = shuffleWithRng(allowedOps, rng);

  if (forcedRhs !== null) {
    for (const op of ops) {
      if (op === '/' && forcedRhs >= 2 && left % forcedRhs === 0) {
        return { op, rhs: forcedRhs, result: Math.trunc(left / forcedRhs) };
      }
      if (op === '-' && left - forcedRhs >= 1) {
        return { op, rhs: forcedRhs, result: left - forcedRhs };
      }
      if (op === '*' && forcedRhs >= 2 && left * forcedRhs <= 250 && left >= 2) {
        return { op, rhs: forcedRhs, result: left * forcedRhs };
      }
      if (op === '+' && left + forcedRhs <= 300) {
        return { op, rhs: forcedRhs, result: left + forcedRhs };
      }
    }
    if (left - forcedRhs >= 0 && ops.includes('-')) {
      return { op: '-', rhs: forcedRhs, result: left - forcedRhs };
    }
    return { op: '+', rhs: forcedRhs, result: left + forcedRhs };
  }

  // Numeric step
  for (const op of ops) {
    if (op === '/') {
      const divisors: number[] = [];
      for (let d = 2; d <= Math.min(12, Math.floor(left / 2)); d++) {
        if (left % d === 0) {
          divisors.push(d);
        }
      }
      if (divisors.length > 0) {
        const rhs = divisors[Math.floor(rng() * divisors.length)];
        return { op: '/', rhs, result: Math.trunc(left / rhs) };
      }
    } else if (op === '*') {
      if (left >= 2 && left <= 25) {
        const cap = Math.min(9, Math.max(2, Math.floor(180 / left)));
        if (cap >= 2) {
          const rhs = 2 + Math.floor(rng() * (cap - 1));
          return { op: '*', rhs, result: left * rhs };
        }
      }
    } else if (op === '-') {
      if (left >= 3) {
        const maxSub = Math.min(maxOperand, left - 1);
        const rhs = 1 + Math.floor(rng() * Math.max(1, maxSub));
        return { op: '-', rhs, result: left - rhs };
      }
    } else if (op === '+') {
      const cap = Math.min(maxOperand, 250 - left);
      if (cap >= 2) {
        const rhs = 1 + Math.floor(rng() * cap);
        return { op: '+', rhs, result: left + rhs };
      }
    }
  }

  const rhs = 2 + Math.floor(rng() * Math.min(9, maxOperand));
  return { op: '+', rhs, result: left + rhs };
}

export function generateChainReactionRound(
  params: ChainReactionParams,
  rng: () => number,
): ChainReactionRound {
  const chainLength = Math.max(3, Math.min(8, Math.floor(params.chainLength)));
  const maxOperand = Math.max(6, Math.floor(params.maxOperand));
  const numChoices = Math.max(3, Math.min(4, Math.floor(params.numChoices)));
  const vanishAfterSteps = Math.max(1, Math.floor(params.vanishAfterSteps));

  const symbolCount = Math.max(
    0,
    Math.min(
      CHAIN_SYMBOLS.length,
      Math.floor(params.numSymbolSubstitutions),
      Math.max(0, chainLength - vanishAfterSteps),
    ),
  );

  // Build symbols introduced sequentially starting at step 0
  // Each symbol s[i] is visible on step i (for vanishAfterSteps=1) and vanishes before step i+1,
  // where it is immediately referenced bare on step i+1!
  const symbols: ChainSymbolSubstitution[] = [];
  const usedValues = new Set<number>();
  for (let i = 0; i < symbolCount; i++) {
    let val = 2 + Math.floor(rng() * Math.min(12, Math.max(4, Math.floor(maxOperand / 2))));
    let guard = 0;
    while (usedValues.has(val) && guard < 30) {
      guard += 1;
      val = 2 + Math.floor(rng() * 14);
    }
    usedValues.add(val);
    symbols.push({
      id: i,
      glyph: CHAIN_SYMBOLS[i],
      value: val,
      introStep: i,
      vanishAfterSteps,
    });
  }

  const startValue = 4 + Math.floor(rng() * Math.min(24, maxOperand));
  const steps: ChainReactionStep[] = [];
  let running = startValue;

  for (let k = 0; k < chainLength; k++) {
    // Test symbol j bare on step j + vanishAfterSteps (guarantees every introduced symbol is tested after vanishing)
    let rhsSymbol: ChainSymbolSubstitution | null = null;
    const dueSymbol = symbols.find(
      (s) => s.introStep + s.vanishAfterSteps === k,
    );
    if (dueSymbol) {
      rhsSymbol = dueSymbol;
    } else if (k > 0 && symbols.length > 0 && k >= vanishAfterSteps) {
      const vanishedPool = symbols.filter(
        (s) => k >= s.introStep + s.vanishAfterSteps,
      );
      if (vanishedPool.length > 0 && rng() < 0.65) {
        rhsSymbol =
          vanishedPool[Math.floor(rng() * vanishedPool.length)];
      }
    }

    const { op, rhs, result } = pickOperationWithRhs(
      running,
      rhsSymbol ? rhsSymbol.value : null,
      params.operations,
      maxOperand,
      rng,
    );

    const { choices, correctChoiceIdx } = buildStepChoices(
      result,
      maxOperand,
      numChoices,
      rng,
    );

    steps.push({
      stepIndex: k,
      leftValue: running,
      op,
      rhsValue: rhs,
      rhsSymbolId: rhsSymbol ? rhsSymbol.id : null,
      rhsDisplay: rhsSymbol ? rhsSymbol.glyph : String(rhs),
      result,
      choices,
      correctChoiceIdx,
    });

    running = result;
  }

  return {
    startValue,
    steps,
    symbols,
  };
}

export function computeChainReactionLayout(
  width: number,
  height: number,
  numChoices: number,
): ChainReactionLayout {
  const w = Math.max(240, width);
  const h = Math.max(320, height);
  const padX = 16;

  const cueRect: Rect = {
    x: padX,
    y: 12,
    width: w - padX * 2,
    height: 36,
  };

  const legendRect: Rect = {
    x: padX,
    y: cueRect.y + cueRect.height + 12,
    width: w - padX * 2,
    height: 44,
  };

  const equationRect: Rect = {
    x: padX,
    y: legendRect.y + legendRect.height + 16,
    width: w - padX * 2,
    height: 92,
  };

  const count = Math.max(3, Math.min(4, Math.floor(numChoices)));
  const cols = 2;
  const rows = Math.ceil(count / cols);
  const gap = 12;
  const gridTop = equationRect.y + equationRect.height + 24;
  const gridBottom = h - 22;

  const btnW = Math.floor((w - padX * 2 - gap) / cols);
  const btnH = Math.min(
    74,
    Math.max(48, Math.floor((gridBottom - gridTop - gap * (rows - 1)) / rows)),
  );
  const totalH = rows * btnH + (rows - 1) * gap;
  const startY = gridTop + Math.max(0, (gridBottom - gridTop - totalH) / 2);

  const choiceRects: Rect[] = [];
  for (let i = 0; i < count; i++) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    choiceRects.push({
      x: padX + c * (btnW + gap),
      y: startY + r * (btnH + gap),
      width: btnW,
      height: btnH,
    });
  }

  return {
    cueRect,
    legendRect,
    equationRect,
    choiceRects,
  };
}
