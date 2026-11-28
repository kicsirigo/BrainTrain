import type {
  QuickSwitchParams,
  QuickSwitchRule,
} from '../../config/gameConfigs/quickSwitch.ts';
import type { Rect } from '../shared/geometry.ts';

export interface QuickSwitchTarget {
  stepIndex: number;
  rule: QuickSwitchRule;
  valueIndex: number; // 0-based index within the rule's sequence
  displayLabel: string;
  row: number;
  col: number;
}

export interface QuickSwitchRound {
  gridRows: number;
  gridCols: number;
  ruleCycle: QuickSwitchRule[];
  numberStep: number;
  targets: QuickSwitchTarget[]; // ordered 0..numTargets-1
  cellToTargetIndex: Map<number, number>; // key = row * gridCols + col -> stepIndex
}

export interface QuickSwitchLayout {
  cueRect: Rect;
  cycleStripRect: Rect;
  gridX: number;
  gridY: number;
  cellSize: number;
  gridRows: number;
  gridCols: number;
}

export const QUICK_SWITCH_COLORS: readonly string[] = [
  '#E53935', // Red
  '#FB8C00', // Orange
  '#EAB308', // Yellow (high-contrast gold)
  '#43A047', // Green
  '#1E88E5', // Blue
  '#8E24AA', // Purple
];

export const QUICK_SWITCH_SYMBOLS: readonly string[] = [
  '★',
  '▲',
  '●',
  '■',
  '◆',
  '✚',
];

export const QUICK_SWITCH_SHAPE_SIDES: readonly number[] = [3, 4, 5, 6, 8];
export const QUICK_SWITCH_SIZES: readonly number[] = [0.3, 0.5, 0.72, 0.94];
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export function formatRuleTokenLabel(
  rule: QuickSwitchRule,
  cursor: number,
  numberStep: number,
): string {
  switch (rule) {
    case 'Number':
      return String(1 + cursor * numberStep);
    case 'Letter':
      return LETTERS[cursor % LETTERS.length];
    case 'Color':
      return `C${(cursor % QUICK_SWITCH_COLORS.length) + 1}`;
    case 'Symbol':
      return QUICK_SWITCH_SYMBOLS[cursor % QUICK_SWITCH_SYMBOLS.length];
    case 'Shape':
      return `P${QUICK_SWITCH_SHAPE_SIDES[cursor % QUICK_SWITCH_SHAPE_SIDES.length]}`;
    case 'Rotation':
      return `${(cursor * 45) % 360}°`;
    case 'Size':
      return ['S', 'M', 'L', 'XL'][cursor % QUICK_SWITCH_SIZES.length];
  }
}

export function generateQuickSwitchRound(
  params: QuickSwitchParams,
  rng: () => number = Math.random,
): QuickSwitchRound {
  const gridRows = Math.max(3, params.gridRows);
  const gridCols = Math.max(4, params.gridCols);
  const totalCells = gridRows * gridCols;
  const numTargets = Math.max(2, Math.min(totalCells, params.numTargets));
  const ruleCycle: QuickSwitchRule[] =
    params.ruleCycle.length > 0 ? [...params.ruleCycle] : ['Number'];
  const numberStep = Math.max(1, params.numberStep);

  // Pick numTargets distinct cells
  const cellIndices = Array.from({ length: totalCells }, (_, i) => i);
  for (let i = cellIndices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [cellIndices[i], cellIndices[j]] = [cellIndices[j], cellIndices[i]];
  }

  const ruleCursors: Record<QuickSwitchRule, number> = {
    Number: 0,
    Letter: 0,
    Color: 0,
    Symbol: 0,
    Shape: 0,
    Rotation: 0,
    Size: 0,
  };

  const targets: QuickSwitchTarget[] = [];
  const cellToTargetIndex = new Map<number, number>();

  for (let step = 0; step < numTargets; step++) {
    const rule = ruleCycle[step % ruleCycle.length];
    const cursor = ruleCursors[rule];
    ruleCursors[rule] = cursor + 1;

    const cellIdx = cellIndices[step];
    const row = Math.floor(cellIdx / gridCols);
    const col = cellIdx % gridCols;

    targets.push({
      stepIndex: step,
      rule,
      valueIndex: cursor,
      displayLabel: formatRuleTokenLabel(rule, cursor, numberStep),
      row,
      col,
    });
    cellToTargetIndex.set(cellIdx, step);
  }

  return {
    gridRows,
    gridCols,
    ruleCycle,
    numberStep,
    targets,
    cellToTargetIndex,
  };
}

export function computeQuickSwitchLayout(
  width: number,
  height: number,
  gridRows: number,
  gridCols: number,
): QuickSwitchLayout {
  const safeW = Math.max(240, width);
  const safeH = Math.max(320, height);
  const padX = 12;

  const cueRect: Rect = { x: padX, y: 8, width: safeW - padX * 2, height: 28 };
  const cycleStripRect: Rect = {
    x: padX,
    y: 40,
    width: safeW - padX * 2,
    height: 24,
  };

  const gridTop = 70;
  const availW = safeW - padX * 2;
  const availH = safeH - gridTop - 12;
  const cellSize = Math.max(
    24,
    Math.floor(Math.min(availW / gridCols, availH / gridRows)),
  );
  const totalGridW = cellSize * gridCols;
  const totalGridH = cellSize * gridRows;
  const gridX = (safeW - totalGridW) / 2;
  const gridY = gridTop + Math.max(0, (availH - totalGridH) / 2);

  return {
    cueRect,
    cycleStripRect,
    gridX,
    gridY,
    cellSize,
    gridRows,
    gridCols,
  };
}

export function getQuickSwitchCellRect(
  layout: QuickSwitchLayout,
  row: number,
  col: number,
): Rect {
  return {
    x: layout.gridX + col * layout.cellSize,
    y: layout.gridY + row * layout.cellSize,
    width: layout.cellSize,
    height: layout.cellSize,
  };
}
