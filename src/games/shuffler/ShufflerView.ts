import type { Locale } from '../../config/types.ts';
import {
  ExerciseState,
  type CanvasSize,
  type ExerciseStateId,
} from '../../engine/types.ts';
import {
  drawBadge,
  drawCardFrame,
  drawCueBanner,
  drawRoundedRect,
  drawStar,
} from '../shared/canvasDraw.ts';
import { GAME_COLORS, GAME_FONT_FAMILY } from '../shared/designSystem.ts';
import { lerp, type Rect } from '../shared/geometry.ts';
import { getGameLocale } from '../shared/localeHelpers.ts';
import { drawSymbolGlyph } from '../symbolism/SymbolismView.ts';
import type { ShufflerLayout, ShufflerRound } from './ShufflerModel.ts';

export interface ShufflerRenderState {
  round: ShufflerRound;
  layout: ShufflerLayout;
  state: ExerciseStateId;
  liveSlots: readonly number[];
  shuffleSubPhase: 'flip' | 'swap';
  flipProgress: number; // 0..1
  swapIdx: number;
  swapProgress: number; // 0..1
  chosenSlot: number | null;
  focusedSlot: number | null;
  lastOutcome: 'none' | 'correct' | 'wrong';
}

function keyLabelForSlot(slot: number): string {
  if (slot < 9) return String(slot + 1);
  if (slot === 9) return '0';
  return '-';
}

function drawCardAtRect(
  ctx: CanvasRenderingContext2D,
  rect: Rect,
  slotIdx: number,
  faceUp: boolean,
  symbolId: number,
  isTargetHighlight: boolean,
  scaleX: number,
  feedback: 'none' | 'correct' | 'wrong',
  selected: boolean,
): void {
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  const clampedScale = Math.max(0.06, Math.abs(scaleX));

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(clampedScale, 1);
  ctx.translate(-cx, -cy);

  if (faceUp) {
    drawCardFrame(ctx, rect, {
      fill: isTargetHighlight ? GAME_COLORS.warningBg : GAME_COLORS.cardBg,
      border: isTargetHighlight ? GAME_COLORS.warning : GAME_COLORS.cardBorder,
      borderWidth: isTargetHighlight ? 3 : 1.5,
      selected,
      feedback,
      radius: 10,
    });

    drawSymbolGlyph(
      ctx,
      symbolId,
      cx,
      cy + 2,
      Math.min(rect.width, rect.height) * 0.56,
      isTargetHighlight ? GAME_COLORS.accent : GAME_COLORS.textPrimary,
    );

    if (isTargetHighlight) {
      drawStar(
        ctx,
        rect.x + rect.width - 13,
        rect.y + 13,
        8,
        3.8,
        5,
        -Math.PI / 2,
        { fill: GAME_COLORS.warning, stroke: '#FFFFFF', lineWidth: 1 },
      );
    }
  } else {
    drawCardFrame(ctx, rect, {
      fill: GAME_COLORS.surfaceDark,
      border: selected ? GAME_COLORS.accent : GAME_COLORS.primary,
      borderWidth: selected ? 3 : 1.6,
      selected,
      feedback,
      radius: 10,
    });

    // Subtle geometric card-back motif
    drawRoundedRect(
      ctx,
      rect.x + 7,
      rect.y + 7,
      rect.width - 14,
      rect.height - 14,
      6,
      {
        stroke: '#1B5E7A',
        lineWidth: 1.2,
      },
    );
  }

  ctx.restore();

  // Slot number badge
  drawBadge(
    ctx,
    rect.x + 12,
    rect.y + 12,
    keyLabelForSlot(slotIdx),
    GAME_COLORS.textPrimary,
    '#FFFFFF',
    8.5,
  );
}

export function renderShuffler(
  ctx: CanvasRenderingContext2D,
  size: CanvasSize,
  state: ShufflerRenderState,
  locale: Locale,
): void {
  if (!ctx || size.width <= 0 || size.height <= 0) {
    return;
  }

  const msgs = getGameLocale(locale, 'Shuffler');
  const { round, layout } = state;
  const isMemorize = state.state === ExerciseState.MEMORIZE_STEP;
  const isShuffling = state.state === ExerciseState.CUSTOM_11;
  const isDone =
    state.state === ExerciseState.CORRECT_ANSWER ||
    state.state === ExerciseState.WRONG_ANSWER;

  let cueText = msgs.cues.tapTarget;
  let accent: string = GAME_COLORS.memory;
  if (isMemorize) {
    cueText = msgs.cues.memorizeTarget;
    accent = GAME_COLORS.warning;
  } else if (isShuffling) {
    cueText = msgs.cues.watchShuffles;
    accent = GAME_COLORS.accent;
  }

  ctx.save();
  ctx.fillStyle = GAME_COLORS.surfaceLight;
  ctx.fillRect(0, 0, size.width, size.height);
  ctx.restore();

  drawCueBanner(
    ctx,
    size.width,
    cueText,
    accent,
    layout.cueRect.y,
    layout.cueRect.height,
  );

  const activeSwap =
    isShuffling && state.shuffleSubPhase === 'swap'
      ? round.swaps[state.swapIdx]
      : undefined;
  const t = Math.max(0, Math.min(1, state.swapProgress));
  const smoothT = t * t * (3 - 2 * t);

  // Render stationary cards first, then active swapping cards on top
  const renderOrder = Array.from({ length: state.liveSlots.length }, (_, i) => i);
  if (activeSwap) {
    renderOrder.sort((a, b) => {
      const aSwapping = a === activeSwap.slotA || a === activeSwap.slotB ? 1 : 0;
      const bSwapping = b === activeSwap.slotA || b === activeSwap.slotB ? 1 : 0;
      return aSwapping - bSwapping;
    });
  }

  for (const slot of renderOrder) {
    let rect = layout.cardRects[slot];
    if (!rect) continue;

    if (activeSwap && (slot === activeSwap.slotA || slot === activeSwap.slotB)) {
      const otherSlot =
        slot === activeSwap.slotA ? activeSwap.slotB : activeSwap.slotA;
      const otherRect = layout.cardRects[otherSlot];
      const arcDir = slot === activeSwap.slotA ? -1 : 1;
      const arcAmp = Math.min(34, rect.height * 0.42);
      rect = {
        ...rect,
        x: lerp(rect.x, otherRect.x, smoothT),
        y: lerp(rect.y, otherRect.y, smoothT) + arcDir * arcAmp * Math.sin(Math.PI * t),
      };
    }

    const cardId = state.liveSlots[slot];
    const card = round.cards[cardId];
    if (!card) continue;

    let faceUp = false;
    let scaleX = 1;
    let isTargetHighlight = false;

    if (isMemorize) {
      faceUp = card.initiallyRevealed;
      isTargetHighlight = cardId === round.targetCardId;
    } else if (isShuffling && state.shuffleSubPhase === 'flip') {
      const flipT = Math.max(0, Math.min(1, state.flipProgress));
      scaleX = Math.cos(Math.PI * flipT);
      faceUp = card.initiallyRevealed && flipT < 0.5;
      isTargetHighlight = faceUp && cardId === round.targetCardId;
    } else if (isDone) {
      faceUp =
        slot === state.chosenSlot || cardId === round.targetCardId;
      isTargetHighlight = cardId === round.targetCardId;
    }

    let feedback: 'none' | 'correct' | 'wrong' = 'none';
    if (isDone) {
      if (slot === state.chosenSlot) {
        feedback = state.lastOutcome;
      } else if (cardId === round.targetCardId && state.lastOutcome === 'wrong') {
        feedback = 'correct';
      }
    }

    drawCardAtRect(
      ctx,
      rect,
      slot,
      faceUp,
      card.symbolId,
      isTargetHighlight,
      scaleX,
      feedback,
      state.focusedSlot === slot,
    );
  }

  // Subtle status footer when swapping
  if (isShuffling && state.shuffleSubPhase === 'swap') {
    ctx.save();
    ctx.fillStyle = GAME_COLORS.textSecondary;
    ctx.font = `600 12px ${GAME_FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(
      `${Math.min(state.swapIdx + 1, round.swaps.length)} / ${round.swaps.length}`,
      size.width / 2,
      size.height - 8,
    );
    ctx.restore();
  }
}
