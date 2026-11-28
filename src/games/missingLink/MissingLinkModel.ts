import type {
  MissingLinkParams,
  MissingLinkRule,
} from '../../config/gameConfigs/missingLink.ts';
import type { Rect } from '../shared/geometry.ts';

export type MatrixShape =
  | 'circle'
  | 'triangle'
  | 'square'
  | 'diamond'
  | 'pentagon'
  | 'hexagon';

export type MatrixFill = 'outline' | 'striped' | 'solid';

export interface MatrixCell {
  shape: MatrixShape;
  fill: MatrixFill;
  dots: number; // 0 when unused, 1..3 when Progression dots active
  rotation: number; // 0..3 (quarter turns), shown via directional tick when rotationActive
  rotationActive: boolean;
  spokeMask: number; // 6-bit mask (0..63), 0 when no bitwise rule active
}

export interface MissingLinkRound {
  matrixSize: 3;
  cells: MatrixCell[][]; // 3x3; cell [2][2] is the target solution
  activeRules: MissingLinkRule[];
  options: MatrixCell[]; // 8 unique choices
  correctIndex: number;
}

export interface MissingLinkLayout {
  cueRect: Rect;
  matrixRect: Rect;
  cellRects: Rect[][]; // 3x3
  optionRects: Rect[]; // 8 (2x4)
}

export const MATRIX_SHAPES: readonly MatrixShape[] = [
  'circle',
  'triangle',
  'square',
  'diamond',
  'pentagon',
  'hexagon',
];

export const MATRIX_FILLS: readonly MatrixFill[] = [
  'outline',
  'striped',
  'solid',
];

export function cellSignature(cell: MatrixCell): string {
  return `${cell.shape}|${cell.fill}|${cell.dots}|${cell.rotationActive ? cell.rotation : -1}|${cell.spokeMask}`;
}

function shuffleArray<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function applyBitwiseRule(
  rule: 'Or' | 'Xor' | 'And',
  a: number,
  b: number,
): number {
  if (rule === 'Or') return (a | b) & 0x3f;
  if (rule === 'Xor') return (a ^ b) & 0x3f;
  return a & b & 0x3f;
}

function sampleOverlappingMaskPair(rng: () => number): [number, number] {
  const candidates: Array<[number, number]> = [];
  for (let m0 = 1; m0 < 63; m0++) {
    for (let m1 = 1; m1 < 63; m1++) {
      if (
        (m0 & m1) !== 0 &&
        (m0 & ~m1) !== 0 &&
        (m1 & ~m0) !== 0
      ) {
        candidates.push([m0, m1]);
      }
    }
  }
  return candidates[Math.floor(rng() * candidates.length) % candidates.length];
}

function pickDistinctRules(
  pool: readonly MissingLinkRule[],
  count: number,
  rng: () => number,
): MissingLinkRule[] {
  const nonBitwise: MissingLinkRule[] = [];
  const bitwise: MissingLinkRule[] = [];
  for (const r of pool) {
    if (r === 'Or' || r === 'Xor' || r === 'And') {
      if (!bitwise.includes(r)) bitwise.push(r);
    } else if (!nonBitwise.includes(r)) {
      nonBitwise.push(r);
    }
  }

  const chosen: MissingLinkRule[] = [];
  const shuffledBitwise = shuffleArray(bitwise, rng);
  const shuffledNonBitwise = shuffleArray(nonBitwise, rng);

  // At most 1 bitwise spokeMask rule so visual channels remain orthogonal
  if (shuffledBitwise.length > 0 && (count >= 2 || rng() < 0.55 || shuffledNonBitwise.length === 0)) {
    chosen.push(shuffledBitwise[0]);
  }
  for (const r of shuffledNonBitwise) {
    if (chosen.length < count) {
      chosen.push(r);
    }
  }
  // If more rules requested (should not happen since nonBitwise has 2 + 1 bitwise = 3), fill safely
  for (const r of pool) {
    if (chosen.length < count && !chosen.includes(r)) {
      chosen.push(r);
    }
  }
  return chosen.slice(0, count);
}

export function generateMissingLinkRound(
  params: MissingLinkParams,
  rng: () => number = Math.random,
  forcedRules?: readonly MissingLinkRule[],
): MissingLinkRound {
  const numOptions = Math.max(4, params.numOptions);
  const numRules = Math.max(1, Math.min(3, params.numRules));
  const activeRules =
    forcedRules && forcedRules.length > 0
      ? [...forcedRules]
      : pickDistinctRules(params.rulePool, numRules, rng);

  const hasProgression = activeRules.includes('Progression');
  const hasUnion = activeRules.includes('ConsistentUnion');
  const bitwiseRule = activeRules.find(
    (r): r is 'Or' | 'Xor' | 'And' => r === 'Or' || r === 'Xor' || r === 'And',
  );

  // Shape & Fill setup
  const shapePool = shuffleArray(MATRIX_SHAPES, rng);
  const fillPool = shuffleArray(MATRIX_FILLS, rng);
  const baseShapeOffset = Math.floor(rng() * MATRIX_SHAPES.length);
  const shapeStepR = 1 + (Math.floor(rng() * 2) % 2);
  const shapeStepC = 1;
  const rotOffset = Math.floor(rng() * 4);
  const dotOffset = Math.floor(rng() * 3);

  // Spoke mask rows
  const maskRows: Array<[number, number, number]> = [];
  if (bitwiseRule) {
    for (let r = 0; r < 3; r++) {
      const [m0, m1] = sampleOverlappingMaskPair(rng);
      const m2 = applyBitwiseRule(bitwiseRule, m0, m1);
      maskRows.push([m0, m1, m2]);
    }
  }

  const cells: MatrixCell[][] = [];
  for (let r = 0; r < 3; r++) {
    const row: MatrixCell[] = [];
    for (let c = 0; c < 3; c++) {
      let shape: MatrixShape = shapePool[0];
      let fill: MatrixFill = 'outline';
      let dots = 0;
      let rotation = 0;
      let rotationActive = false;
      let spokeMask = 0;

      if (hasUnion && !hasProgression) {
        const idx = (r + c) % 3;
        shape = shapePool[idx];
        fill = fillPool[(r + 2 * c) % 3];
      } else if (hasProgression && !hasUnion) {
        shape = MATRIX_SHAPES[(baseShapeOffset + r * shapeStepR + c * shapeStepC) % MATRIX_SHAPES.length];
        dots = ((dotOffset + r + c) % 3) + 1;
        rotation = (rotOffset + r + c) % 4;
        rotationActive = true;
      } else if (hasUnion && hasProgression) {
        // Orthogonal channels: ConsistentUnion -> (shape, fill) Latin square; Progression -> dots & rotation
        const idx = (r + c) % 3;
        shape = shapePool[idx];
        fill = fillPool[(r + 2 * c) % 3];
        dots = ((dotOffset + r + c) % 3) + 1;
        rotation = (rotOffset + r + c) % 4;
        rotationActive = true;
      } else {
        // Pure bitwise rule: keep outer container uniform so spoke logic shines
        shape = 'circle';
        fill = 'outline';
      }

      if (bitwiseRule) {
        spokeMask = maskRows[r][c];
      }

      row.push({
        shape,
        fill,
        dots,
        rotation,
        rotationActive,
        spokeMask,
      });
    }
    cells.push(row);
  }

  const target = cells[2][2];
  const seen = new Set<string>([cellSignature(target)]);
  const distractors: MatrixCell[] = [];

  const tryAddDistractor = (cand: MatrixCell) => {
    const sig = cellSignature(cand);
    if (!seen.has(sig) && distractors.length < numOptions - 1) {
      seen.add(sig);
      distractors.push(cand);
    }
  };

  // 1. Plausible bitwise operator confusions first
  if (bitwiseRule) {
    const [m0, m1] = maskRows[2];
    const altOps: Array<'Or' | 'Xor' | 'And'> = ['Or', 'Xor', 'And'];
    for (const op of altOps) {
      if (op !== bitwiseRule) {
        tryAddDistractor({
          ...target,
          spokeMask: applyBitwiseRule(op, m0, m1),
        });
      }
    }
    // Single-bit mutations on spokeMask
    for (let b = 0; b < 6; b++) {
      const flipped = target.spokeMask ^ (1 << b);
      if (flipped !== 0) {
        tryAddDistractor({ ...target, spokeMask: flipped });
      }
    }
  }

  // 2. Plausible progression / union perturbations
  if (hasUnion) {
    for (const altShape of shapePool.slice(0, 3)) {
      for (const altFill of fillPool) {
        tryAddDistractor({ ...target, shape: altShape, fill: altFill });
      }
    }
  }
  if (hasProgression) {
    for (const altDots of [1, 2, 3]) {
      for (const altRot of [0, 1, 2, 3]) {
        tryAddDistractor({
          ...target,
          dots: altDots,
          rotation: altRot,
        });
      }
    }
    for (const altShape of MATRIX_SHAPES) {
      tryAddDistractor({ ...target, shape: altShape });
    }
  }

  // 3. Combined perturbations fallback to guarantee exact 8 unique options
  for (const altShape of MATRIX_SHAPES) {
    for (const altFill of MATRIX_FILLS) {
      for (const altRot of [0, 1, 2, 3]) {
        if (distractors.length >= numOptions - 1) break;
        tryAddDistractor({
          ...target,
          shape: altShape,
          fill: altFill,
          rotation: target.rotationActive ? altRot : target.rotation,
          spokeMask: bitwiseRule ? (target.spokeMask ^ 1) || 2 : target.spokeMask,
        });
      }
    }
  }

  const options = shuffleArray([target, ...distractors], rng);
  const targetSig = cellSignature(target);
  const correctIndex = options.findIndex((o) => cellSignature(o) === targetSig);

  return {
    matrixSize: 3,
    cells,
    activeRules,
    options,
    correctIndex,
  };
}

export function computeMissingLinkLayout(
  width: number,
  height: number,
  numOptions = 8,
): MissingLinkLayout {
  const safeW = Math.max(240, width);
  const safeH = Math.max(320, height);
  const padX = 14;

  const cueRect: Rect = { x: padX, y: 8, width: safeW - padX * 2, height: 28 };

  const availH = safeH - 44;
  const matSize = Math.min(safeW - 44, Math.floor(availH * 0.54));
  const matX = (safeW - matSize) / 2;
  const matY = 42;
  const matrixRect: Rect = { x: matX, y: matY, width: matSize, height: matSize };

  const matGap = 5;
  const cellSize = (matSize - matGap * 2) / 3;
  const cellRects: Rect[][] = [];
  for (let r = 0; r < 3; r++) {
    const row: Rect[] = [];
    for (let c = 0; c < 3; c++) {
      row.push({
        x: matX + c * (cellSize + matGap),
        y: matY + r * (cellSize + matGap),
        width: cellSize,
        height: cellSize,
      });
    }
    cellRects.push(row);
  }

  const optTop = matY + matSize + 14;
  const optAvailH = Math.max(100, safeH - optTop - 10);
  const cols = 4;
  const rows = Math.max(1, Math.ceil(numOptions / cols));
  const gap = 8;
  const cardW = (safeW - padX * 2 - gap * (cols - 1)) / cols;
  const cardH = Math.max(44, (optAvailH - gap * (rows - 1)) / rows);

  const optionRects: Rect[] = [];
  for (let i = 0; i < numOptions; i++) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    optionRects.push({
      x: padX + c * (cardW + gap),
      y: optTop + r * (cardH + gap),
      width: cardW,
      height: cardH,
    });
  }

  return {
    cueRect,
    matrixRect,
    cellRects,
    optionRects,
  };
}
