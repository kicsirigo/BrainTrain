import type { Locale } from '../../config/types.ts';
import type { CanvasSize } from '../../engine/types.ts';
import {
  drawBadge,
  drawCardFrame,
  drawCueBanner,
  drawRoundedRect,
} from '../shared/canvasDraw.ts';
import {
  GAME_COLORS,
  GAME_FONT_FAMILY,
  GAME_MONO_FONT_FAMILY,
} from '../shared/designSystem.ts';
import { getGameLocale } from '../shared/localeHelpers.ts';
import {
  formatMathBlitzEquation,
  type MathBlitzLayout,
  type MathBlitzRound,
} from './MathBlitzModel.ts';

export interface MathBlitzRenderState {
  round: MathBlitzRound;
  layout: MathBlitzLayout;
  conveyorOffset: number;
  chosenIdx: number | null;
  focusedIdx: number | null;
  lastOutcome: 'none' | 'correct' | 'wrong';
}

export function renderMathBlitz(
  ctx: CanvasRenderingContext2D,
  size: CanvasSize,
  state: MathBlitzRenderState,
  locale: Locale,
): void {
  if (!ctx || size.width <= 0 || size.height <= 0) {
    return;
  }

  const msgs = getGameLocale(locale, 'MathBlitz');
  const { round, layout } = state;

  ctx.save();
  ctx.fillStyle = GAME_COLORS.surfaceLight;
  ctx.fillRect(0, 0, size.width, size.height);
  ctx.restore();

  const cueText =
    round.targetType === 'OPERAND'
      ? msgs.cues.missingOperandCue
      : msgs.cues.missingOperatorCue;

  drawCueBanner(
    ctx,
    size.width,
    cueText,
    GAME_COLORS.speed,
    layout.cueRect.y,
    layout.cueRect.height,
  );

  // Conveyor belt track
  drawRoundedRect(
    ctx,
    layout.conveyorRect.x,
    layout.conveyorRect.y,
    layout.conveyorRect.width,
    layout.conveyorRect.height,
    14,
    {
      fill: GAME_COLORS.mutedCell,
      stroke: GAME_COLORS.cardBorder,
      lineWidth: 2,
    },
  );

  // Animated conveyor belt chevron / roller stripes
  ctx.save();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 3;
  const stripeSpacing = 28;
  const shift = (state.conveyorOffset * 200) % stripeSpacing;
  const topY = layout.conveyorRect.y + 8;
  const botY = layout.conveyorRect.y + layout.conveyorRect.height - 8;
  for (
    let sx = layout.conveyorRect.x + 12 + shift;
    sx < layout.conveyorRect.x + layout.conveyorRect.width - 12;
    sx += stripeSpacing
  ) {
    ctx.beginPath();
    ctx.moveTo(sx, topY);
    ctx.lineTo(sx - 8, botY);
    ctx.stroke();
  }
  ctx.restore();

  // Equation card sliding gently on the conveyor
  const maxTravel = Math.max(
    0,
    layout.conveyorRect.width - layout.equationRect.width - 20,
  );
  const slideX =
    layout.conveyorRect.x + 10 + (0.5 + (state.conveyorOffset - 0.5) * 0.4) * maxTravel;
  const eqRect = {
    ...layout.equationRect,
    x: slideX,
  };

  drawCardFrame(ctx, eqRect, {
    fill: GAME_COLORS.cardBg,
    border: GAME_COLORS.accent,
    borderWidth: 2,
    feedback: state.lastOutcome,
    radius: 12,
  });

  const reveal =
    state.chosenIdx !== null ? round.choices[state.chosenIdx]?.label : undefined;
  const eqText = formatMathBlitzEquation(round, reveal);

  ctx.save();
  ctx.fillStyle = GAME_COLORS.textPrimary;
  ctx.font = `700 ${eqText.length > 14 ? 20 : 24}px ${GAME_MONO_FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    eqText,
    eqRect.x + eqRect.width / 2,
    eqRect.y + eqRect.height / 2 + 1,
    eqRect.width - 20,
  );
  ctx.restore();

  // Choice buttons
  for (let i = 0; i < round.choices.length; i++) {
    const rect = layout.choiceRects[i];
    const choice = round.choices[i];
    if (!rect || !choice) {
      continue;
    }

    const isChosen = state.chosenIdx === i;
    const isFocused = state.focusedIdx === i;

    drawCardFrame(ctx, rect, {
      selected: isFocused,
      feedback: isChosen ? state.lastOutcome : 'none',
      radius: 12,
    });

    ctx.save();
    ctx.fillStyle = GAME_COLORS.textPrimary;
    ctx.font = `700 22px ${GAME_FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      choice.label,
      rect.x + rect.width / 2,
      rect.y + rect.height / 2 + 1,
      rect.width - 18,
    );
    ctx.restore();

    drawBadge(
      ctx,
      rect.x + 12,
      rect.y + 12,
      String(i + 1),
      GAME_COLORS.textSecondary,
      '#FFFFFF',
      8,
    );
  }
}
