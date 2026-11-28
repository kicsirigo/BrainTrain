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
import { formatTemplate, getGameLocale } from '../shared/localeHelpers.ts';
import {
  formatChainOp,
  getVisibleChainSymbols,
  type ChainReactionLayout,
  type ChainReactionRound,
} from './ChainReactionModel.ts';

export interface ChainReactionRenderState {
  round: ChainReactionRound;
  layout: ChainReactionLayout;
  stepIdx: number;
  chosenIdx: number | null;
  focusedIdx: number | null;
  lastOutcome: 'none' | 'correct' | 'wrong';
}

export function renderChainReaction(
  ctx: CanvasRenderingContext2D,
  size: CanvasSize,
  state: ChainReactionRenderState,
  locale: Locale,
): void {
  if (!ctx || size.width <= 0 || size.height <= 0) {
    return;
  }

  const msgs = getGameLocale(locale, 'ChainReaction');
  const { round, layout, stepIdx } = state;
  const step = round.steps[stepIdx];
  if (!step) {
    return;
  }

  ctx.save();
  ctx.fillStyle = GAME_COLORS.surfaceLight;
  ctx.fillRect(0, 0, size.width, size.height);
  ctx.restore();

  const visibleSymbols = getVisibleChainSymbols(round, stepIdx);
  const cueText =
    visibleSymbols.length > 0
      ? msgs.cues.rememberSymbolHint
      : stepIdx === 0
        ? formatTemplate(msgs.cues.currentValue, { val: round.startValue })
        : `${stepIdx + 1} / ${round.steps.length}`;

  drawCueBanner(
    ctx,
    size.width,
    cueText,
    GAME_COLORS.memory,
    layout.cueRect.y,
    layout.cueRect.height,
  );

  // Symbol legend bar (only shown while symbol has stepsRemaining > 0)
  if (visibleSymbols.length > 0) {
    drawRoundedRect(
      ctx,
      layout.legendRect.x,
      layout.legendRect.y,
      layout.legendRect.width,
      layout.legendRect.height,
      10,
      {
        fill: GAME_COLORS.memoryBg,
        stroke: GAME_COLORS.memory,
        lineWidth: 1.5,
      },
    );
    const legendText = visibleSymbols
      .map((s) => `${s.glyph} = ${s.value}`)
      .join('   ');
    ctx.save();
    ctx.fillStyle = GAME_COLORS.textPrimary;
    ctx.font = `700 18px ${GAME_FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      legendText,
      layout.legendRect.x + layout.legendRect.width / 2,
      layout.legendRect.y + layout.legendRect.height / 2 + 1,
      layout.legendRect.width - 20,
    );
    ctx.restore();
  } else {
    // Chain link progress indicator dots
    const total = round.steps.length;
    const dotSpacing = Math.min(28, (layout.legendRect.width - 40) / Math.max(1, total));
    const startX =
      size.width / 2 - ((total - 1) * dotSpacing) / 2;
    const cy = layout.legendRect.y + layout.legendRect.height / 2;
    ctx.save();
    for (let i = 0; i < total; i++) {
      ctx.beginPath();
      ctx.arc(startX + i * dotSpacing, cy, i === stepIdx ? 7 : 5, 0, Math.PI * 2);
      ctx.fillStyle =
        i < stepIdx
          ? GAME_COLORS.correct
          : i === stepIdx
            ? GAME_COLORS.accent
            : GAME_COLORS.cardBorder;
      ctx.fill();
    }
    ctx.restore();
  }

  // Equation card: step 0 shows startValue, k>=1 hides previous result as '?'
  drawCardFrame(ctx, layout.equationRect, {
    fill: GAME_COLORS.cardBg,
    border: GAME_COLORS.accent,
    borderWidth: 2,
    feedback: state.lastOutcome,
    radius: 14,
  });

  const leftStr = stepIdx === 0 ? String(round.startValue) : '?';
  const eqText = `${leftStr} ${formatChainOp(step.op)} ${step.rhsDisplay} = ?`;

  ctx.save();
  ctx.fillStyle = GAME_COLORS.textPrimary;
  ctx.font = `700 28px ${GAME_MONO_FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    eqText,
    layout.equationRect.x + layout.equationRect.width / 2,
    layout.equationRect.y + layout.equationRect.height / 2 - 6,
    layout.equationRect.width - 24,
  );

  ctx.fillStyle = GAME_COLORS.textSecondary;
  ctx.font = `600 12px ${GAME_FONT_FAMILY}`;
  ctx.fillText(
    `${stepIdx + 1} / ${round.steps.length}`,
    layout.equationRect.x + layout.equationRect.width / 2,
    layout.equationRect.y + layout.equationRect.height - 14,
  );
  ctx.restore();

  // Choice buttons
  for (let i = 0; i < step.choices.length; i++) {
    const rect = layout.choiceRects[i];
    if (!rect) {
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
      String(step.choices[i]),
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
