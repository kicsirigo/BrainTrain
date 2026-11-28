import type { MemoboxParams } from '../../config/gameConfigs/memobox.ts';
import type { Locale } from '../../config/types.ts';
import { GAME_COLORS } from '../shared/designSystem.ts';
import type { Rect } from '../shared/geometry.ts';
import { formatTemplate, getGameLocale } from '../shared/localeHelpers.ts';

export type MemoboxColor =
  | 'red'
  | 'blue'
  | 'green'
  | 'yellow'
  | 'purple'
  | 'orange';

export type MemoboxShape =
  | 'circle'
  | 'triangle'
  | 'square'
  | 'star'
  | 'diamond';

export interface MemoboxItem {
  color: MemoboxColor;
  shape: MemoboxShape;
}

export type MemoboxStep =
  | { type: 'in'; boxId: number; item: MemoboxItem }
  | { type: 'out'; boxId: number; item: MemoboxItem }
  | { type: 'swapItem'; fromBoxId: number; toBoxId: number; item: MemoboxItem }
  | { type: 'boxSwap'; slotA: number; slotB: number };

export interface MemoboxQuestion {
  boxSlot: number; // 1..numBoxes
  color: MemoboxColor;
  shape: MemoboxShape;
  expectedCount: number;
}

export interface MemoboxBoxState {
  boxId: number;
  items: MemoboxItem[];
}

export interface MemoboxRound {
  numBoxes: number;
  activeColors: MemoboxColor[];
  activeShapes: MemoboxShape[];
  steps: MemoboxStep[];
  finalSlots: MemoboxBoxState[]; // length numBoxes
  questions: MemoboxQuestion[];
  maxButtonValue: number;
  stepDurationMs: number;
}

export interface MemoboxLayout {
  cueRect: Rect;
  stageRect: Rect;
  boxRects: Rect[];
  buttonRects: Rect[];
}

export const MEMOBOX_COLORS: readonly MemoboxColor[] = [
  'red',
  'blue',
  'green',
  'yellow',
  'purple',
  'orange',
];

export const MEMOBOX_SHAPES: readonly MemoboxShape[] = [
  'circle',
  'triangle',
  'square',
  'star',
  'diamond',
];

export const MEMOBOX_COLOR_HEX: Record<MemoboxColor, string> = {
  red: '#E53935',
  blue: '#1E88E5',
  green: '#43A047',
  yellow: '#EAB308',
  purple: '#8E24AA',
  orange: '#FB8C00',
};

export const MEMOBOX_COLOR_FALLBACK: Record<MemoboxColor, string> = {
  red: GAME_COLORS.error,
  blue: GAME_COLORS.accent,
  green: GAME_COLORS.correct,
  yellow: GAME_COLORS.speed,
  purple: GAME_COLORS.attention,
  orange: GAME_COLORS.warning,
};

function shuffleArray<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function formatMemoboxQuestion(
  locale: Locale,
  color: MemoboxColor,
  shape: MemoboxShape,
  boxSlot: number,
): string {
  const cues = getGameLocale(locale, 'Memobox').cues;
  const localizedColor = cues.colors[color];
  const localizedShape =
    locale === 'hu' ? cues.shapesSingular[shape] : cues.shapesPlural[shape];
  return formatTemplate(cues.questionTemplate, {
    color: localizedColor,
    shape: localizedShape,
    box: boxSlot,
  });
}

export function formatMemoboxCountLabel(
  locale: Locale,
  count: number,
  color: MemoboxColor,
  shape: MemoboxShape,
): string {
  const cues = getGameLocale(locale, 'Memobox').cues;
  const localizedColor = cues.colors[color];
  const localizedShape =
    locale === 'hu'
      ? cues.shapesSingular[shape]
      : count === 1
        ? cues.shapesSingular[shape]
        : cues.shapesPlural[shape];
  return `${count} ${localizedColor} ${localizedShape}`;
}

export function applyMemoboxStep(
  slots: MemoboxBoxState[],
  step: MemoboxStep,
): void {
  if (step.type === 'in') {
    const box = slots.find((b) => b.boxId === step.boxId);
    if (box) {
      box.items.push({ ...step.item });
    }
    return;
  }

  if (step.type === 'out') {
    const box = slots.find((b) => b.boxId === step.boxId);
    if (box) {
      const idx = box.items.findIndex(
        (it) => it.color === step.item.color && it.shape === step.item.shape,
      );
      if (idx >= 0) {
        box.items.splice(idx, 1);
      }
    }
    return;
  }

  if (step.type === 'swapItem') {
    const fromBox = slots.find((b) => b.boxId === step.fromBoxId);
    const toBox = slots.find((b) => b.boxId === step.toBoxId);
    if (fromBox && toBox) {
      const idx = fromBox.items.findIndex(
        (it) => it.color === step.item.color && it.shape === step.item.shape,
      );
      if (idx >= 0) {
        const [moved] = fromBox.items.splice(idx, 1);
        toBox.items.push(moved);
      }
    }
    return;
  }

  if (step.type === 'boxSwap') {
    if (
      step.slotA >= 0 &&
      step.slotA < slots.length &&
      step.slotB >= 0 &&
      step.slotB < slots.length &&
      step.slotA !== step.slotB
    ) {
      [slots[step.slotA], slots[step.slotB]] = [
        slots[step.slotB],
        slots[step.slotA],
      ];
    }
  }
}

export function countItemInBox(
  box: MemoboxBoxState,
  color: MemoboxColor,
  shape: MemoboxShape,
): number {
  let count = 0;
  for (const it of box.items) {
    if (it.color === color && it.shape === shape) {
      count += 1;
    }
  }
  return count;
}

export function generateMemoboxRound(
  params: MemoboxParams,
  rng: () => number = Math.random,
): MemoboxRound {
  const numBoxes = Math.max(2, Math.min(4, params.numBoxes));
  const activeColors = shuffleArray(MEMOBOX_COLORS, rng).slice(
    0,
    Math.max(1, Math.min(MEMOBOX_COLORS.length, params.numColors)),
  );
  const activeShapes = shuffleArray(MEMOBOX_SHAPES, rng).slice(
    0,
    Math.max(1, Math.min(MEMOBOX_SHAPES.length, params.numShapes)),
  );

  const simSlots: MemoboxBoxState[] = Array.from(
    { length: numBoxes },
    (_, id) => ({ boxId: id, items: [] }),
  );

  let inRem = Math.max(1, params.inSteps);
  let outRem = Math.max(0, Math.min(inRem - 1, params.outSteps));
  let swapRem = Math.max(0, params.swapSteps);
  let boxSwapRem = Math.max(0, params.boxSwap);

  const steps: MemoboxStep[] = [];

  while (inRem + outRem + swapRem + boxSwapRem > 0) {
    const nonEmptyBoxes = simSlots.filter((b) => b.items.length > 0);
    const totalItems = nonEmptyBoxes.reduce((acc, b) => acc + b.items.length, 0);

    const actions: Array<MemoboxStep['type']> = [];
    if (inRem > 0) {
      actions.push('in');
      if (totalItems === 0 || inRem > outRem) {
        actions.push('in');
      }
    }
    if (outRem > 0 && totalItems > 0 && (inRem > 0 || swapRem === 0 || totalItems >= 2)) {
      actions.push('out');
    }
    if (swapRem > 0 && totalItems > 0) {
      actions.push('swapItem');
    }
    if (boxSwapRem > 0 && (totalItems > 0 || inRem === 0)) {
      actions.push('boxSwap');
    }

    const chosenType =
      actions[Math.floor(rng() * actions.length) % actions.length] ?? 'in';

    if (chosenType === 'in') {
      const box = simSlots[Math.floor(rng() * numBoxes) % numBoxes];
      const item: MemoboxItem = {
        color:
          activeColors[Math.floor(rng() * activeColors.length) % activeColors.length],
        shape:
          activeShapes[Math.floor(rng() * activeShapes.length) % activeShapes.length],
      };
      const step: MemoboxStep = { type: 'in', boxId: box.boxId, item };
      applyMemoboxStep(simSlots, step);
      steps.push(step);
      inRem -= 1;
    } else if (chosenType === 'out') {
      const box =
        nonEmptyBoxes[Math.floor(rng() * nonEmptyBoxes.length) % nonEmptyBoxes.length];
      const item =
        box.items[Math.floor(rng() * box.items.length) % box.items.length];
      const step: MemoboxStep = {
        type: 'out',
        boxId: box.boxId,
        item: { ...item },
      };
      applyMemoboxStep(simSlots, step);
      steps.push(step);
      outRem -= 1;
    } else if (chosenType === 'swapItem') {
      const fromBox =
        nonEmptyBoxes[Math.floor(rng() * nonEmptyBoxes.length) % nonEmptyBoxes.length];
      const otherBoxes = simSlots.filter((b) => b.boxId !== fromBox.boxId);
      const toBox =
        otherBoxes[Math.floor(rng() * otherBoxes.length) % otherBoxes.length];
      const item =
        fromBox.items[Math.floor(rng() * fromBox.items.length) % fromBox.items.length];
      const step: MemoboxStep = {
        type: 'swapItem',
        fromBoxId: fromBox.boxId,
        toBoxId: toBox.boxId,
        item: { ...item },
      };
      applyMemoboxStep(simSlots, step);
      steps.push(step);
      swapRem -= 1;
    } else {
      const slotA = Math.floor(rng() * numBoxes) % numBoxes;
      const slotB =
        (slotA + 1 + Math.floor(rng() * (numBoxes - 1))) % numBoxes;
      const step: MemoboxStep = { type: 'boxSwap', slotA, slotB };
      applyMemoboxStep(simSlots, step);
      steps.push(step);
      boxSwapRem -= 1;
    }
  }

  // Generate numQuestions distinct queries from final slot inventories
  const allTuples: MemoboxQuestion[] = [];
  for (let slot = 0; slot < numBoxes; slot++) {
    for (const color of activeColors) {
      for (const shape of activeShapes) {
        allTuples.push({
          boxSlot: slot + 1,
          color,
          shape,
          expectedCount: countItemInBox(simSlots[slot], color, shape),
        });
      }
    }
  }

  const positiveTuples = shuffleArray(
    allTuples.filter((q) => q.expectedCount > 0),
    rng,
  );
  const zeroTuples = shuffleArray(
    allTuples.filter((q) => q.expectedCount === 0),
    rng,
  );

  const numQuestions = Math.max(1, Math.min(2, params.numQuestions));
  const questions: MemoboxQuestion[] = [];
  const usedKeys = new Set<string>();

  for (let q = 0; q < numQuestions; q++) {
    const preferZero = rng() < 0.28;
    const primary = preferZero ? zeroTuples : positiveTuples;
    const secondary = preferZero ? positiveTuples : zeroTuples;

    const candidate =
      primary.find(
        (t) => !usedKeys.has(`${t.boxSlot}|${t.color}|${t.shape}`),
      ) ??
      secondary.find(
        (t) => !usedKeys.has(`${t.boxSlot}|${t.color}|${t.shape}`),
      );
    if (candidate) {
      usedKeys.add(`${candidate.boxSlot}|${candidate.color}|${candidate.shape}`);
      questions.push(candidate);
    }
  }

  const maxExpected = questions.reduce(
    (mx, q) => Math.max(mx, q.expectedCount),
    0,
  );
  const maxBoxTotal = simSlots.reduce(
    (mx, b) => Math.max(mx, b.items.length),
    0,
  );
  const maxButtonValue = Math.min(12, Math.max(5, maxExpected + 1, maxBoxTotal));

  return {
    numBoxes,
    activeColors,
    activeShapes,
    steps,
    finalSlots: simSlots.map((b) => ({
      boxId: b.boxId,
      items: b.items.map((it) => ({ ...it })),
    })),
    questions,
    maxButtonValue,
    stepDurationMs: params.stepDurationMs,
  };
}

export function computeMemoboxLayout(
  width: number,
  height: number,
  numBoxes: number,
  maxButtonValue: number,
): MemoboxLayout {
  const safeW = Math.max(240, width);
  const safeH = Math.max(340, height);
  const padX = 12;

  const cueRect: Rect = { x: padX, y: 8, width: safeW - padX * 2, height: 48 };
  const stageRect: Rect = {
    x: padX,
    y: 64,
    width: safeW - padX * 2,
    height: Math.max(150, Math.round(safeH * 0.42)),
  };

  const boxGap = 10;
  const boxW = Math.min(
    84,
    (stageRect.width - boxGap * (numBoxes - 1)) / numBoxes,
  );
  const boxH = Math.min(82, boxW * 0.98);
  const totalBoxesW = boxW * numBoxes + boxGap * (numBoxes - 1);
  const boxStartX = stageRect.x + (stageRect.width - totalBoxesW) / 2;
  const boxY = stageRect.y + stageRect.height - boxH - 12;

  const boxRects: Rect[] = [];
  for (let i = 0; i < numBoxes; i++) {
    boxRects.push({
      x: boxStartX + i * (boxW + boxGap),
      y: boxY,
      width: boxW,
      height: boxH,
    });
  }

  const btnCount = maxButtonValue + 1; // 0..maxButtonValue
  const btnTop = stageRect.y + stageRect.height + 16;
  const btnAvailH = Math.max(96, safeH - btnTop - 12);
  const cols = Math.min(5, btnCount);
  const rows = Math.max(1, Math.ceil(btnCount / cols));
  const gap = 8;
  const btnW = (safeW - padX * 2 - gap * (cols - 1)) / cols;
  const btnH = Math.max(46, Math.min(64, (btnAvailH - gap * (rows - 1)) / rows));

  const buttonRects: Rect[] = [];
  for (let i = 0; i < btnCount; i++) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    buttonRects.push({
      x: padX + c * (btnW + gap),
      y: btnTop + r * (btnH + gap),
      width: btnW,
      height: btnH,
    });
  }

  return {
    cueRect,
    stageRect,
    boxRects,
    buttonRects,
  };
}
