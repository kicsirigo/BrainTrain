import type { Locale } from '../../config/types.ts';
import { ExerciseState, type CanvasSize, type ExerciseStateId } from '../../engine/types.ts';
import {
  drawBadge,
  drawCardFrame,
  drawPolygon,
  drawRoundedRect,
  drawStar,
} from '../shared/canvasDraw.ts';
import { GAME_COLORS, GAME_FONT_FAMILY } from '../shared/designSystem.ts';
import { lerp, type Rect } from '../shared/geometry.ts';
import { formatTemplate, getGameLocale, getHudLocale } from '../shared/localeHelpers.ts';
import {
  MEMOBOX_COLOR_HEX,
  formatMemoboxQuestion,
  type MemoboxBoxState,
  type MemoboxColor,
  type MemoboxItem,
  type MemoboxLayout,
  type MemoboxRound,
  type MemoboxShape,
  type MemoboxStep,
} from './MemoboxModel.ts';

export interface MemoboxRenderState {
  round: MemoboxRound;
  layout: MemoboxLayout;
  state: ExerciseStateId;
  liveSlots: readonly MemoboxBoxState[];
  stepIdx: number;
  stepProgress: number; // 0..1
  questionIdx: number;
  chosenButtonIdx: number | null;
  focusedButtonIdx: number | null;
  lastOutcome: 'none' | 'correct' | 'wrong';
  colorblind: boolean;
}

function drawMemoboxItem(
  ctx: CanvasRenderingContext2D,
  item: MemoboxItem,
  cx: number,
  cy: number,
  size: number,
  colorblind: boolean,
): void {
  const fill = MEMOBOX_COLOR_HEX[item.color];
  const r = size * 0.44;
  ctx.save();

  switch (item.shape) {
    case 'circle':
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      break;
    case 'triangle':
      drawPolygon(ctx, cx, cy + 2, r * 1.08, 3, -Math.PI / 2, {
        fill,
        stroke: '#FFFFFF',
        lineWidth: 1.5,
      });
      break;
    case 'square':
      drawPolygon(ctx, cx, cy, r * 1.05, 4, -Math.PI / 4, {
        fill,
        stroke: '#FFFFFF',
        lineWidth: 1.5,
      });
      break;
    case 'star':
      drawStar(ctx, cx, cy, r * 1.08, r * 0.48, 5, -Math.PI / 2, {
        fill,
        stroke: '#FFFFFF',
        lineWidth: 1.3,
      });
      break;
    case 'diamond':
      drawPolygon(ctx, cx, cy, r * 1.08, 4, 0, {
        fill,
        stroke: '#FFFFFF',
        lineWidth: 1.5,
      });
      break;
  }

  if (colorblind) {
    const tag = item.color.slice(0, 1).toUpperCase();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${Math.max(9, Math.round(size * 0.34))}px ${GAME_FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tag, cx, cy + 0.5);
  }
  ctx.restore();
}

function drawClosedBox(
  ctx: CanvasRenderingContext2D,
  rect: Rect,
  label: string,
  highlighted: boolean,
): void {
  drawRoundedRect(ctx, rect.x, rect.y, rect.width, rect.height, 10, {
    fill: highlighted ? GAME_COLORS.memoryBg : GAME_COLORS.surfaceDark,
    stroke: highlighted ? GAME_COLORS.accent : GAME_COLORS.primary,
    lineWidth: highlighted ? 3 : 2,
  });

  // Box lid band
  drawRoundedRect(
    ctx,
    rect.x - 3,
    rect.y - 2,
    rect.width + 6,
    14,
    5,
    {
      fill: highlighted ? GAME_COLORS.accent : '#0F4C64',
      stroke: GAME_COLORS.primary,
      lineWidth: 1.2,
    },
  );

  ctx.save();
  ctx.fillStyle = highlighted ? GAME_COLORS.textPrimary : '#FFFFFF';
  ctx.font = `700 13px ${GAME_FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    label,
    rect.x + rect.width / 2,
    rect.y + rect.height * 0.6,
  );
  ctx.restore();
}

function findSlotIndexByBoxId(
  slots: readonly MemoboxBoxState[],
  boxId: number,
): number {
  const idx = slots.findIndex((b) => b.boxId === boxId);
  return idx >= 0 ? idx : 0;
}

export function renderMemobox(
  ctx: CanvasRenderingContext2D,
  size: CanvasSize,
  state: MemoboxRenderState,
  locale: Locale,
): void {
  if (!ctx || size.width <= 0 || size.height <= 0) {
    return;
  }

  const msgs = getGameLocale(locale, 'Memobox');
  const hud = getHudLocale(locale);
  const { round, layout } = state;
  const activeQuestion = round.questions[state.questionIdx];
  const isMemorize = state.state === ExerciseState.MEMORIZE_STEP;

  ctx.save();
  ctx.fillStyle = GAME_COLORS.surfaceLight;
  ctx.fillRect(0, 0, size.width, size.height);
  ctx.restore();

  // Top Cue / Question Banner
  drawRoundedRect(
    ctx,
    layout.cueRect.x,
    layout.cueRect.y,
    layout.cueRect.width,
    layout.cueRect.height,
    10,
    {
      fill: GAME_COLORS.cardBg,
      stroke: GAME_COLORS.memory,
      lineWidth: 1.6,
    },
  );

  if (isMemorize) {
    const stepText = `${hud.watchAndMemorize} (${Math.min(state.stepIdx + 1, round.steps.length)}/${round.steps.length})`;
    ctx.save();
    ctx.fillStyle = GAME_COLORS.textPrimary;
    ctx.font = `600 13px ${GAME_FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      stepText,
      layout.cueRect.x + layout.cueRect.width / 2,
      layout.cueRect.y + layout.cueRect.height / 2,
      layout.cueRect.width - 16,
    );
    ctx.restore();
  } else if (activeQuestion) {
    const qText = formatMemoboxQuestion(
      locale,
      activeQuestion.color,
      activeQuestion.shape,
      activeQuestion.boxSlot,
    );
    drawMemoboxItem(
      ctx,
      { color: activeQuestion.color, shape: activeQuestion.shape },
      layout.cueRect.x + 22,
      layout.cueRect.y + layout.cueRect.height / 2,
      22,
      state.colorblind,
    );
    ctx.save();
    ctx.fillStyle = GAME_COLORS.textPrimary;
    ctx.font = `700 13px ${GAME_FONT_FAMILY}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      qText,
      layout.cueRect.x + 42,
      layout.cueRect.y + layout.cueRect.height / 2,
      layout.cueRect.width - 52,
    );
    ctx.restore();
  }

  // Stage Area
  drawRoundedRect(
    ctx,
    layout.stageRect.x,
    layout.stageRect.y,
    layout.stageRect.width,
    layout.stageRect.height,
    14,
    {
      fill: GAME_COLORS.cardBg,
      stroke: GAME_COLORS.cardBorder,
      lineWidth: 1.5,
    },
  );

  const currentStep: MemoboxStep | undefined = isMemorize
    ? round.steps[state.stepIdx]
    : undefined;
  const t = Math.max(0, Math.min(1, state.stepProgress));

  // Draw closed boxes (with horizontal arc swap if currentStep is boxSwap)
  for (let slot = 0; slot < layout.boxRects.length; slot++) {
    let rect = layout.boxRects[slot];
    if (currentStep && currentStep.type === 'boxSwap') {
      if (slot === currentStep.slotA || slot === currentStep.slotB) {
        const other =
          slot === currentStep.slotA ? currentStep.slotB : currentStep.slotA;
        const targetRect = layout.boxRects[other];
        const s = t * t * (3 - 2 * t);
        const arcDir = slot === currentStep.slotA ? -1 : 1;
        rect = {
          ...rect,
          x: lerp(rect.x, targetRect.x, s),
          y: rect.y + arcDir * 24 * Math.sin(Math.PI * t),
        };
      }
    }

    const isQueried =
      !isMemorize && activeQuestion && activeQuestion.boxSlot === slot + 1;
    const label = formatTemplate(msgs.cues.boxLabel, { box: slot + 1 });
    drawClosedBox(ctx, rect, label, Boolean(isQueried));
  }

  // Draw animated moving item during MEMORIZE_STEP
  if (isMemorize && currentStep && currentStep.type !== 'boxSwap') {
    const stageTopY = layout.stageRect.y + 34;
    if (currentStep.type === 'in') {
      const slot = findSlotIndexByBoxId(state.liveSlots, currentStep.boxId);
      const boxRect = layout.boxRects[slot];
      const cx = boxRect.x + boxRect.width / 2;
      const startY = stageTopY;
      const endY = boxRect.y + 4;
      const cy = lerp(startY, endY, t) - Math.sin(Math.PI * t) * 24;
      drawMemoboxItem(ctx, currentStep.item, cx, cy, 30, state.colorblind);
    } else if (currentStep.type === 'out') {
      const slot = findSlotIndexByBoxId(state.liveSlots, currentStep.boxId);
      const boxRect = layout.boxRects[slot];
      const cx = boxRect.x + boxRect.width / 2;
      const cy = lerp(boxRect.y + 4, stageTopY, t) - Math.sin(Math.PI * t) * 18;
      drawMemoboxItem(ctx, currentStep.item, cx, cy, 30, state.colorblind);
    } else if (currentStep.type === 'swapItem') {
      const fromSlot = findSlotIndexByBoxId(
        state.liveSlots,
        currentStep.fromBoxId,
      );
      const toSlot = findSlotIndexByBoxId(state.liveSlots, currentStep.toBoxId);
      const rA = layout.boxRects[fromSlot];
      const rB = layout.boxRects[toSlot];
      const cx = lerp(rA.x + rA.width / 2, rB.x + rB.width / 2, t);
      const cy = rA.y - 10 - Math.sin(Math.PI * t) * 48;
      drawMemoboxItem(ctx, currentStep.item, cx, cy, 30, state.colorblind);
    }
  }

  // Numeric Keypad (shown during INPUT)
  if (!isMemorize) {
    for (let val = 0; val < layout.buttonRects.length; val++) {
      const rect = layout.buttonRects[val];
      const isChosen = state.chosenButtonIdx === val;
      const isFocused = state.focusedButtonIdx === val;

      drawCardFrame(ctx, rect, {
        selected: isFocused,
        feedback: isChosen ? state.lastOutcome : 'none',
        radius: 10,
      });

      ctx.save();
      ctx.fillStyle = GAME_COLORS.textPrimary;
      ctx.font = `700 18px ${GAME_FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(val), rect.x + rect.width / 2, rect.y + rect.height / 2 + 1);
      ctx.restore();
    }

    if (round.questions.length > 1) {
      drawBadge(
        ctx,
        layout.stageRect.x + layout.stageRect.width - 28,
        layout.stageRect.y + 20,
        `${state.questionIdx + 1}/${round.questions.length}`,
        GAME_COLORS.memory,
        '#FFFFFF',
        14,
      );
    }
  }
}

export type { MemoboxColor, MemoboxShape };
