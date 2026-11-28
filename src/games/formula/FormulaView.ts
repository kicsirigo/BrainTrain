import type { Locale } from '../../config/types.ts';
import type { CanvasSize } from '../../engine/types.ts';
import {
  drawBadge,
  drawCardFrame,
  drawCueBanner,
} from '../shared/canvasDraw.ts';
import {
  GAME_COLORS,
  GAME_FONT_FAMILY,
  GAME_MONO_FONT_FAMILY,
} from '../shared/designSystem.ts';
import { getGameLocale } from '../shared/localeHelpers.ts';
import {
  formatFormulaOp,
  type FormulaLayout,
  type FormulaRound,
} from './FormulaModel.ts';

export interface FormulaRenderState {
  round: FormulaRound;
  layout: FormulaLayout;
  firstSelectedIdx: number | null;
  secondSelectedIdx: number | null;
  focusedIdx: number | null;
  lastOutcome: 'none' | 'correct' | 'wrong';
}

export function renderFormula(
  ctx: CanvasRenderingContext2D,
  size: CanvasSize,
  state: FormulaRenderState,
  locale: Locale,
): void {
  if (!ctx || size.width <= 0 || size.height <= 0) {
    return;
  }

  const msgs = getGameLocale(locale, 'Formula');
  const { round, layout } = state;

  ctx.save();
  ctx.fillStyle = GAME_COLORS.surfaceLight;
  ctx.fillRect(0, 0, size.width, size.height);
  ctx.restore();

  drawCueBanner(
    ctx,
    size.width,
    msgs.cues.pickTwoNumbers,
    GAME_COLORS.reasoning,
    layout.cueRect.y,
    layout.cueRect.height,
  );

  // Target equation card
  drawCardFrame(ctx, layout.equationRect, {
    fill: GAME_COLORS.cardBg,
    border: GAME_COLORS.accent,
    borderWidth: 2,
    feedback: state.lastOutcome,
    radius: 14,
  });

  const firstStr =
    state.firstSelectedIdx !== null
      ? String(round.tiles[state.firstSelectedIdx])
      : '?';
  const secondStr =
    state.secondSelectedIdx !== null
      ? String(round.tiles[state.secondSelectedIdx])
      : '?';
  const opStr = formatFormulaOp(round.op);
  const eqDisplay = `${firstStr} ${opStr} ${secondStr} = ${round.target}`;

  ctx.save();
  ctx.fillStyle = GAME_COLORS.textPrimary;
  ctx.font = `700 26px ${GAME_MONO_FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    eqDisplay,
    layout.equationRect.x + layout.equationRect.width / 2,
    layout.equationRect.y + layout.equationRect.height / 2 + 1,
    layout.equationRect.width - 24,
  );
  ctx.restore();

  // Number tiles
  for (let i = 0; i < round.tiles.length; i++) {
    const rect = layout.tileRects[i];
    if (!rect) {
      continue;
    }
    const isFirst = state.firstSelectedIdx === i;
    const isSecond = state.secondSelectedIdx === i;
    const isSelected = isFirst || isSecond;
    const isFocused = state.focusedIdx === i;

    const feedback =
      isSelected && state.lastOutcome !== 'none' ? state.lastOutcome : 'none';

    drawCardFrame(ctx, rect, {
      selected: isSelected || isFocused,
      fill: isSelected ? GAME_COLORS.cardHover : GAME_COLORS.cardBg,
      feedback,
      radius: 12,
    });

    ctx.save();
    ctx.fillStyle = GAME_COLORS.textPrimary;
    ctx.font = `700 24px ${GAME_FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      String(round.tiles[i]),
      rect.x + rect.width / 2,
      rect.y + rect.height / 2 + 1,
      rect.width - 20,
    );
    ctx.restore();

    drawBadge(
      ctx,
      rect.x + 12,
      rect.y + 12,
      String(i + 1),
      isFirst
        ? GAME_COLORS.accent
        : isSecond
          ? GAME_COLORS.buttonEnd
          : GAME_COLORS.textSecondary,
      '#FFFFFF',
      8,
    );
  }
}
