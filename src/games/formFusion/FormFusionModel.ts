import type { FormFusionParams } from '../../config/gameConfigs/formFusion.ts';
import type { Rect } from '../shared/geometry.ts';

export type FormFusionOp = '+' | '-';

export interface FormFusionRound {
  gridSize: number;
  operands: number[];
  operations: FormFusionOp[];
  resultMask: number;
  options: number[];
  correctIndex: number;
}

export interface FormFusionLayout {
  cueRect: Rect;
  equationRect: Rect;
  optionRects: Rect[];
}

export function popcount(mask: number): number {
  let m = mask >>> 0;
  let count = 0;
  while (m !== 0) {
    m &= m - 1;
    count += 1;
  }
  return count;
}

export function isCellActive(
  mask: number,
  row: number,
  col: number,
  gridSize: number,
): boolean {
  const bit = row * gridSize + col;
  return ((mask >>> bit) & 1) === 1;
}

export function evaluateFormFusion(
  operands: readonly number[],
  operations: readonly FormFusionOp[],
): number {
  if (operands.length === 0) {
    return 0;
  }
  let acc = operands[0] >>> 0;
  for (let i = 1; i < operands.length; i++) {
    const op = operations[i - 1] ?? '+';
    const rhs = operands[i] >>> 0;
    if (op === '+') {
      acc = (acc | rhs) >>> 0;
    } else {
      acc = (acc & ~rhs) >>> 0;
    }
  }
  return acc >>> 0;
}

function randomMask(
  totalCells: number,
  minActive: number,
  maxActive: number,
  rng: () => number,
): number {
  const safeMin = Math.max(1, Math.min(totalCells, minActive));
  const safeMax = Math.max(safeMin, Math.min(totalCells, maxActive));
  const targetBits =
    safeMin + Math.floor(rng() * (safeMax - safeMin + 1));
  const indices = Array.from({ length: totalCells }, (_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  let mask = 0;
  for (let k = 0; k < targetBits; k++) {
    mask |= 1 << indices[k];
  }
  return mask >>> 0;
}

function stepsAllEffective(
  operands: readonly number[],
  operations: readonly FormFusionOp[],
): boolean {
  let acc = operands[0] >>> 0;
  for (let i = 1; i < operands.length; i++) {
    const op = operations[i - 1];
    const rhs = operands[i] >>> 0;
    const next = op === '+' ? (acc | rhs) >>> 0 : (acc & ~rhs) >>> 0;
    if (next === acc) {
      return false;
    }
    acc = next;
  }
  return true;
}

export function generateFormFusionRound(
  params: FormFusionParams,
  rng: () => number = Math.random,
): FormFusionRound {
  const gridSize = Math.max(2, Math.min(4, params.gridSize));
  const totalCells = gridSize * gridSize;
  const fullMask = ((1 << totalCells) - 1) >>> 0;
  const numTerms = Math.max(2, Math.min(3, params.numTerms));
  const numOptions = Math.max(2, params.numOptions);
  const opsPool: FormFusionOp[] =
    params.operations.length > 0 ? params.operations : ['+'];

  let operands: number[] = [];
  let operations: FormFusionOp[] = [];
  let resultMask = 0;

  for (let attempt = 0; attempt < 80; attempt++) {
    operations = Array.from(
      { length: numTerms - 1 },
      () => opsPool[Math.floor(rng() * opsPool.length) % opsPool.length],
    );
    operands = Array.from({ length: numTerms }, () =>
      randomMask(
        totalCells,
        params.minActiveCells,
        params.maxActiveCells,
        rng,
      ),
    );
    const candidateResult = evaluateFormFusion(operands, operations);
    if (
      popcount(candidateResult) >= 1 &&
      candidateResult !== operands[0] &&
      stepsAllEffective(operands, operations)
    ) {
      resultMask = candidateResult;
      break;
    }
  }

  // Deterministic non-trivial fallback if random sampling missed
  if (popcount(resultMask) === 0 || resultMask === operands[0]) {
    operations = Array.from(
      { length: numTerms - 1 },
      (_, idx) => opsPool[idx % opsPool.length],
    );
    const baseA = 0b0011 & fullMask;
    const baseB = operations[0] === '+' ? (0b1100 & fullMask) : (0b0010 & fullMask);
    operands = [baseA === 0 ? 1 : baseA, baseB === 0 ? 2 : baseB];
    if (numTerms === 3) {
      operands.push(operations[1] === '+' ? (0b1000 & fullMask) || 4 : 0b0001);
    }
    resultMask = evaluateFormFusion(operands, operations);
    if (popcount(resultMask) === 0) {
      operations = Array.from({ length: numTerms - 1 }, () => '+');
      operands = Array.from({ length: numTerms }, (_, i) => (1 << (i % totalCells)) >>> 0);
      resultMask = evaluateFormFusion(operands, operations);
    }
  }

  // Build 4 pairwise-distinct non-empty option bitmasks
  const distractors = new Set<number>();
  const tryAddDistractor = (mask: number) => {
    const clean = (mask & fullMask) >>> 0;
    if (clean !== 0 && clean !== resultMask && distractors.size < numOptions - 1) {
      distractors.add(clean);
    }
  };

  // Plausible cognitive distractors first
  for (let i = 0; i < operations.length; i++) {
    const flippedOps = [...operations];
    flippedOps[i] = flippedOps[i] === '+' ? '-' : '+';
    tryAddDistractor(evaluateFormFusion(operands, flippedOps));
  }
  tryAddDistractor((operands[0] ^ operands[1]) >>> 0);
  if (operands.length >= 2) {
    tryAddDistractor((operands[1] & ~operands[0]) >>> 0);
  }

  // 1-bit flips of resultMask
  const bitOrder = Array.from({ length: totalCells }, (_, i) => i);
  for (let i = bitOrder.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [bitOrder[i], bitOrder[j]] = [bitOrder[j], bitOrder[i]];
  }
  for (const b of bitOrder) {
    tryAddDistractor(resultMask ^ (1 << b));
  }

  // 2-bit flips if still needed
  for (let i = 0; i < bitOrder.length && distractors.size < numOptions - 1; i++) {
    for (
      let j = i + 1;
      j < bitOrder.length && distractors.size < numOptions - 1;
      j++
    ) {
      tryAddDistractor(resultMask ^ (1 << bitOrder[i]) ^ (1 << bitOrder[j]));
    }
  }

  // Exhaustive scan fallback
  for (let m = 1; m <= fullMask && distractors.size < numOptions - 1; m++) {
    tryAddDistractor(m);
  }

  const options = [resultMask, ...Array.from(distractors)];
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  const correctIndex = options.indexOf(resultMask);

  return {
    gridSize,
    operands,
    operations,
    resultMask,
    options,
    correctIndex,
  };
}

export function computeFormFusionLayout(
  width: number,
  height: number,
  numOptions = 4,
): FormFusionLayout {
  const safeW = Math.max(220, width);
  const safeH = Math.max(280, height);
  const padX = 14;

  const cueRect: Rect = { x: padX, y: 10, width: safeW - padX * 2, height: 30 };
  const eqHeight = Math.max(92, Math.min(118, Math.round(safeH * 0.24)));
  const equationRect: Rect = {
    x: padX,
    y: 48,
    width: safeW - padX * 2,
    height: eqHeight,
  };

  const gridTop = equationRect.y + equationRect.height + 14;
  const gridHeight = Math.max(120, safeH - gridTop - 14);
  const gap = 12;
  const cols = 2;
  const rows = Math.max(1, Math.ceil(numOptions / cols));
  const cardW = (safeW - padX * 2 - gap * (cols - 1)) / cols;
  const cardH = (gridHeight - gap * (rows - 1)) / rows;

  const optionRects: Rect[] = [];
  for (let i = 0; i < numOptions; i++) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    optionRects.push({
      x: padX + c * (cardW + gap),
      y: gridTop + r * (cardH + gap),
      width: cardW,
      height: cardH,
    });
  }

  return {
    cueRect,
    equationRect,
    optionRects,
  };
}
