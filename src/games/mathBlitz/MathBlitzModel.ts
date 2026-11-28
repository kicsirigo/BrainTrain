import type { MathBlitzParams } from '../../config/gameConfigs/mathBlitz.ts';
import type { Rect } from '../shared/geometry.ts';

export type MathOp = '+' | '-' | '*' | '/';

export const ALL_MATH_OPS: readonly MathOp[] = ['+', '-', '*', '/'];

export type ExprToken =
  | { kind: 'num'; value: number }
  | { kind: 'op'; value: MathOp }
  | { kind: 'paren'; value: '(' | ')' };

export interface MathBlitzChoice {
  label: string;
  numericValue?: number;
  opValue?: MathOp;
}

export interface MathBlitzRound {
  tokens: ExprToken[];
  missingTokenIdx: number;
  targetType: 'OPERAND' | 'OPERATION';
  rhs: number;
  choices: MathBlitzChoice[];
  correctChoiceIdx: number;
}

export interface MathBlitzLayout {
  cueRect: Rect;
  conveyorRect: Rect;
  equationRect: Rect;
  choiceRects: Rect[];
}

export function formatMathOp(op: MathOp): string {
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

function opPrecedence(op: MathOp): number {
  return op === '*' || op === '/' ? 2 : 1;
}

function applyExactIntOp(a: number, op: MathOp, b: number): number | null {
  switch (op) {
    case '+':
      return a + b;
    case '-':
      return a - b;
    case '*':
      return a * b;
    case '/':
      if (b === 0 || a % b !== 0) {
        return null;
      }
      return Math.trunc(a / b);
  }
}

/**
 * Evaluates a tokenized arithmetic expression using standard operator precedence
 * and explicit parentheses, enforcing exact integer division and finite integer results.
 */
export function evaluateExprTokens(tokens: readonly ExprToken[]): number | null {
  const values: number[] = [];
  const ops: Array<MathOp | '('> = [];

  const reduceTop = (): boolean => {
    const op = ops.pop();
    if (!op || op === '(') {
      return false;
    }
    const right = values.pop();
    const left = values.pop();
    if (left === undefined || right === undefined) {
      return false;
    }
    const res = applyExactIntOp(left, op, right);
    if (res === null || !Number.isFinite(res) || !Number.isInteger(res)) {
      return false;
    }
    values.push(res);
    return true;
  };

  for (const tok of tokens) {
    if (tok.kind === 'num') {
      values.push(tok.value);
    } else if (tok.kind === 'paren' && tok.value === '(') {
      ops.push('(');
    } else if (tok.kind === 'paren' && tok.value === ')') {
      while (ops.length > 0 && ops[ops.length - 1] !== '(') {
        if (!reduceTop()) {
          return null;
        }
      }
      if (ops.pop() !== '(') {
        return null;
      }
    } else if (tok.kind === 'op') {
      while (ops.length > 0) {
        const top = ops[ops.length - 1];
        if (top === '(') {
          break;
        }
        if (opPrecedence(top) >= opPrecedence(tok.value)) {
          if (!reduceTop()) {
            return null;
          }
        } else {
          break;
        }
      }
      ops.push(tok.value);
    }
  }

  while (ops.length > 0) {
    if (!reduceTop()) {
      return null;
    }
  }

  if (values.length !== 1) {
    return null;
  }
  return values[0];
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

function buildParenPattern(
  numTerms: number,
  useParentheses: boolean,
  rng: () => number,
): [number, number] | null {
  if (!useParentheses || numTerms < 3) {
    return null;
  }
  if (rng() < 0.3) {
    return null;
  }
  if (numTerms === 3) {
    return rng() < 0.5 ? [0, 1] : [1, 2];
  }
  const patterns: Array<[number, number]> = [
    [0, 1],
    [1, 2],
    [2, 3],
  ];
  return patterns[Math.floor(rng() * patterns.length)];
}

function buildTokens(
  operands: readonly number[],
  ops: readonly MathOp[],
  parenSpan: [number, number] | null,
): ExprToken[] {
  const tokens: ExprToken[] = [];
  for (let i = 0; i < operands.length; i++) {
    if (parenSpan && parenSpan[0] === i) {
      tokens.push({ kind: 'paren', value: '(' });
    }
    tokens.push({ kind: 'num', value: operands[i] });
    if (parenSpan && parenSpan[1] === i) {
      tokens.push({ kind: 'paren', value: ')' });
    }
    if (i < ops.length) {
      tokens.push({ kind: 'op', value: ops[i] });
    }
  }
  return tokens;
}

function generateRawExpression(
  params: MathBlitzParams,
  rng: () => number,
): { tokens: ExprToken[]; rhs: number } | null {
  const numTerms = Math.max(2, Math.min(4, Math.floor(params.numTerms)));
  const allowedOps = params.operations;
  const maxOp = Math.max(5, Math.floor(params.maxOperand));

  const ops: MathOp[] = [];
  for (let i = 0; i < numTerms - 1; i++) {
    ops.push(allowedOps[Math.floor(rng() * allowedOps.length)]);
  }

  const operands: number[] = [];
  for (let i = 0; i < numTerms; i++) {
    const prevOp = i > 0 ? ops[i - 1] : null;
    const nextOp = i < ops.length ? ops[i] : null;
    if (prevOp === '*' || nextOp === '*') {
      const cap = Math.min(maxOp, 15);
      operands.push(2 + Math.floor(rng() * Math.max(2, cap - 1)));
    } else if (prevOp === '/') {
      const divisor = 2 + Math.floor(rng() * Math.min(11, Math.max(2, maxOp - 1)));
      operands.push(divisor);
      // Adjust previous operand to be an exact multiple when unparenthesized/simple
      const prev = operands[i - 1];
      const mult = 1 + Math.floor(rng() * Math.min(12, Math.max(2, Math.floor(maxOp / divisor))));
      const product = divisor * mult;
      if (product <= maxOp * 2 && prev !== product) {
        operands[i - 1] = product;
      }
    } else {
      operands.push(1 + Math.floor(rng() * maxOp));
    }
  }

  // Ensure nice 2-term subtraction has non-negative result and avoids zero-multiply traps
  if (numTerms === 2 && ops[0] === '-' && operands[0] < operands[1]) {
    const tmp = operands[0];
    operands[0] = operands[1];
    operands[1] = tmp;
  }

  const parenSpan = buildParenPattern(numTerms, params.useParentheses, rng);
  const tokens = buildTokens(operands, ops, parenSpan);
  const rhs = evaluateExprTokens(tokens);
  if (rhs === null || rhs < 0 || rhs > 999) {
    return null;
  }
  return { tokens, rhs };
}

function buildNumericDistractors(
  correctVal: number,
  maxOperand: number,
  numChoices: number,
  rng: () => number,
): number[] {
  const set = new Set<number>([correctVal]);
  const offsets = [-10, -5, -3, -2, -1, 1, 2, 3, 5, 10];
  let guard = 0;
  while (set.size < numChoices && guard < 80) {
    guard += 1;
    let candidate: number;
    if (guard < 30) {
      const delta = offsets[Math.floor(rng() * offsets.length)];
      candidate = correctVal + delta;
    } else {
      candidate = 1 + Math.floor(rng() * Math.max(12, maxOperand));
    }
    if (candidate >= 0 && Number.isInteger(candidate) && !set.has(candidate)) {
      set.add(candidate);
    }
  }
  let fallback = 1;
  while (set.size < numChoices) {
    if (!set.has(fallback)) {
      set.add(fallback);
    }
    fallback += 1;
  }
  return Array.from(set);
}

export function formatMathBlitzEquation(
  round: Pick<MathBlitzRound, 'tokens' | 'missingTokenIdx' | 'rhs'>,
  revealAnswer?: string,
): string {
  const parts = round.tokens.map((tok, idx) => {
    if (idx === round.missingTokenIdx) {
      return revealAnswer ?? '?';
    }
    if (tok.kind === 'num') {
      return String(tok.value);
    }
    if (tok.kind === 'op') {
      return formatMathOp(tok.value);
    }
    return tok.value;
  });

  // Insert spacing around numbers/ops while keeping parens tight
  let expr = '';
  for (let i = 0; i < parts.length; i++) {
    const tok = round.tokens[i];
    const part = parts[i];
    if (i > 0) {
      const prevTok = round.tokens[i - 1];
      const noSpaceAfterOpen = prevTok.kind === 'paren' && prevTok.value === '(';
      const noSpaceBeforeClose = tok.kind === 'paren' && tok.value === ')';
      if (!noSpaceAfterOpen && !noSpaceBeforeClose) {
        expr += ' ';
      }
    }
    expr += part;
  }
  return `${expr} = ${round.rhs}`;
}

export function generateMathBlitzRound(
  params: MathBlitzParams,
  rng: () => number,
): MathBlitzRound {
  const numChoices = Math.max(3, Math.min(4, Math.floor(params.numChoices)));

  for (let attempt = 0; attempt < 220; attempt++) {
    const expr = generateRawExpression(params, rng);
    if (!expr) {
      continue;
    }

    const targetType: 'OPERAND' | 'OPERATION' =
      params.missingTarget === 'OPERAND'
        ? 'OPERAND'
        : params.missingTarget === 'OPERATION'
          ? 'OPERATION'
          : rng() < 0.5
            ? 'OPERAND'
            : 'OPERATION';

    const candidateIndices: number[] = [];
    for (let i = 0; i < expr.tokens.length; i++) {
      const t = expr.tokens[i];
      if (targetType === 'OPERAND' && t.kind === 'num') {
        candidateIndices.push(i);
      } else if (targetType === 'OPERATION' && t.kind === 'op') {
        candidateIndices.push(i);
      }
    }
    if (candidateIndices.length === 0) {
      continue;
    }

    const missingTokenIdx =
      candidateIndices[Math.floor(rng() * candidateIndices.length)];
    const missingTok = expr.tokens[missingTokenIdx];

    if (targetType === 'OPERAND' && missingTok.kind === 'num') {
      const values = buildNumericDistractors(
        missingTok.value,
        params.maxOperand,
        numChoices,
        rng,
      );
      const shuffled = shuffleWithRng(values, rng);

      // Uniqueness guard across all numChoices
      let validCount = 0;
      let correctChoiceIdx = -1;
      for (let c = 0; c < shuffled.length; c++) {
        const testTokens = expr.tokens.map((t, idx) =>
          idx === missingTokenIdx ? ({ kind: 'num', value: shuffled[c] } as const) : t,
        );
        if (evaluateExprTokens(testTokens) === expr.rhs) {
          validCount += 1;
          correctChoiceIdx = c;
        }
      }
      if (validCount !== 1 || correctChoiceIdx < 0) {
        continue;
      }

      return {
        tokens: expr.tokens,
        missingTokenIdx,
        targetType,
        rhs: expr.rhs,
        choices: shuffled.map((val) => ({
          label: String(val),
          numericValue: val,
        })),
        correctChoiceIdx,
      };
    }

    if (targetType === 'OPERATION' && missingTok.kind === 'op') {
      // At d=6..11 operations has 3 ops while numChoices===4: always draw distractors from ALL_MATH_OPS
      const otherOps = ALL_MATH_OPS.filter((op) => op !== missingTok.value);
      const pickedOthers = shuffleWithRng(otherOps, rng).slice(0, numChoices - 1);
      const opChoices = shuffleWithRng([missingTok.value, ...pickedOthers], rng);

      // Uniqueness guard across all numChoices (rejects e.g. 2?2=4, 6?1=6, etc.)
      let validCount = 0;
      let correctChoiceIdx = -1;
      for (let c = 0; c < opChoices.length; c++) {
        const testTokens = expr.tokens.map((t, idx) =>
          idx === missingTokenIdx ? ({ kind: 'op', value: opChoices[c] } as const) : t,
        );
        if (evaluateExprTokens(testTokens) === expr.rhs) {
          validCount += 1;
          correctChoiceIdx = c;
        }
      }
      if (validCount !== 1 || correctChoiceIdx < 0) {
        continue;
      }

      return {
        tokens: expr.tokens,
        missingTokenIdx,
        targetType,
        rhs: expr.rhs,
        choices: opChoices.map((op) => ({
          label: formatMathOp(op),
          opValue: op,
        })),
        correctChoiceIdx,
      };
    }
  }

  // Deterministic unambiguous fallback
  const fallbackTarget: 'OPERAND' | 'OPERATION' =
    params.missingTarget === 'OPERATION' ? 'OPERATION' : 'OPERAND';
  const fallbackTokens: ExprToken[] = [
    { kind: 'num', value: 7 },
    { kind: 'op', value: '+' },
    { kind: 'num', value: 4 },
  ];
  if (fallbackTarget === 'OPERATION') {
    const ops: MathOp[] =
      numChoices === 4 ? ['+', '-', '*', '/'] : ['+', '-', '*'];
    return {
      tokens: fallbackTokens,
      missingTokenIdx: 1,
      targetType: 'OPERATION',
      rhs: 11,
      choices: ops.map((op) => ({ label: formatMathOp(op), opValue: op })),
      correctChoiceIdx: 0,
    };
  }
  const nums = numChoices === 4 ? [4, 5, 6, 8] : [4, 5, 8];
  return {
    tokens: fallbackTokens,
    missingTokenIdx: 2,
    targetType: 'OPERAND',
    rhs: 11,
    choices: nums.map((n) => ({ label: String(n), numericValue: n })),
    correctChoiceIdx: 0,
  };
}

export function computeMathBlitzLayout(
  width: number,
  height: number,
  numChoices: number,
): MathBlitzLayout {
  const w = Math.max(240, width);
  const h = Math.max(320, height);
  const padX = 16;

  const cueRect: Rect = {
    x: padX,
    y: 12,
    width: w - padX * 2,
    height: 36,
  };

  const conveyorHeight = Math.min(148, Math.max(108, Math.floor(h * 0.3)));
  const conveyorRect: Rect = {
    x: padX,
    y: cueRect.y + cueRect.height + 24,
    width: w - padX * 2,
    height: conveyorHeight,
  };

  const eqWidth = Math.min(260, conveyorRect.width - 28);
  const eqHeight = Math.min(82, conveyorHeight - 36);
  const equationRect: Rect = {
    x: conveyorRect.x + (conveyorRect.width - eqWidth) / 2,
    y: conveyorRect.y + (conveyorHeight - eqHeight) / 2,
    width: eqWidth,
    height: eqHeight,
  };

  const count = Math.max(3, Math.min(4, Math.floor(numChoices)));
  const btnAreaTop = conveyorRect.y + conveyorRect.height + 28;
  const btnAreaBottom = h - 22;

  const choiceRects: Rect[] = [];
  if (count === 4) {
    const cols = 2;
    const rows = 2;
    const gap = 12;
    const btnW = Math.floor((w - padX * 2 - gap) / cols);
    const btnH = Math.min(72, Math.floor((btnAreaBottom - btnAreaTop - gap) / rows));
    const totalH = btnH * rows + gap;
    const startY = btnAreaTop + Math.max(0, (btnAreaBottom - btnAreaTop - totalH) / 2);
    for (let i = 0; i < 4; i++) {
      const r = Math.floor(i / cols);
      const c = i % cols;
      choiceRects.push({
        x: padX + c * (btnW + gap),
        y: startY + r * (btnH + gap),
        width: btnW,
        height: btnH,
      });
    }
  } else {
    const gap = 10;
    const btnW = Math.floor((w - padX * 2 - gap * (count - 1)) / count);
    const btnH = Math.min(76, Math.max(54, Math.floor((btnAreaBottom - btnAreaTop) * 0.48)));
    const startY = btnAreaTop + Math.max(0, (btnAreaBottom - btnAreaTop - btnH) / 2);
    for (let i = 0; i < count; i++) {
      choiceRects.push({
        x: padX + i * (btnW + gap),
        y: startY,
        width: btnW,
        height: btnH,
      });
    }
  }

  return {
    cueRect,
    conveyorRect,
    equationRect,
    choiceRects,
  };
}
