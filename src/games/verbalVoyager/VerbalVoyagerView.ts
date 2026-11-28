import type { Locale } from '../../config/types.ts';
import type { CanvasSize } from '../../engine/types.ts';
import {
  drawBadge,
  drawCardFrame,
  drawCueBanner,
  drawRoundedRect,
} from '../shared/canvasDraw.ts';
import { GAME_COLORS, GAME_FONT_FAMILY } from '../shared/designSystem.ts';
import { getGameLocale } from '../shared/localeHelpers.ts';
import type {
  VerbalVoyagerLayout,
  VerbalVoyagerRound,
} from './VerbalVoyagerModel.ts';

export interface VerbalVoyagerRenderState {
  round: VerbalVoyagerRound;
  layout: VerbalVoyagerLayout;
  chosenOptionIdx: number | null;
  chosenNone: boolean;
  focusedIdx: number | null;
  lastOutcome: 'none' | 'correct' | 'wrong';
}

export function renderVerbalVoyager(
  ctx: CanvasRenderingContext2D,
  size: CanvasSize,
  state: VerbalVoyagerRenderState,
  locale: Locale,
): void {
  if (!ctx || size.width <= 0 || size.height <= 0) {
    return;
  }

  const msgs = getGameLocale(locale, 'VerbalVoyager');
  const { round, layout } = state;

  ctx.save();
  ctx.fillStyle = GAME_COLORS.surfaceLight;
  ctx.fillRect(0, 0, size.width, size.height);
  ctx.restore();

  const cueText =
    round.mode === 'Inverse' ? msgs.cues.inversePrompt : msgs.cues.goPrompt;
  const accentColor =
    round.mode === 'Inverse' ? GAME_COLORS.error : GAME_COLORS.speed;

  drawCueBanner(
    ctx,
    size.width,
    cueText,
    accentColor,
    layout.cueRect.y,
    layout.cueRect.height,
  );

  // Center Letter Pool
  drawRoundedRect(
    ctx,
    layout.poolRect.x,
    layout.poolRect.y,
    layout.poolRect.width,
    layout.poolRect.height,
    14,
    {
      fill: GAME_COLORS.surfaceDark,
      stroke: GAME_COLORS.primary,
      lineWidth: 2,
    },
  );

  const cols = Math.min(5, Math.max(3, Math.ceil(round.pool.length / 2)));
  const rows = Math.ceil(round.pool.length / cols);
  const tileGap = 5;
  const tileSize = Math.min(
    28,
    Math.floor((layout.poolRect.width - 20 - tileGap * (cols - 1)) / cols),
    Math.floor((layout.poolRect.height - 16 - tileGap * (rows - 1)) / rows),
  );
  const gridH = rows * tileSize + (rows - 1) * tileGap;
  const startY = layout.poolRect.y + (layout.poolRect.height - gridH) / 2;

  for (let i = 0; i < round.pool.length; i++) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const rowItems = Math.min(cols, round.pool.length - r * cols);
    const rowW = rowItems * tileSize + (rowItems - 1) * tileGap;
    const rowStartX = layout.poolRect.x + (layout.poolRect.width - rowW) / 2;
    const tx = rowStartX + c * (tileSize + tileGap);
    const ty = startY + r * (tileSize + tileGap);

    drawRoundedRect(ctx, tx, ty, tileSize, tileSize, 6, {
      fill: '#FFFFFF',
      stroke: GAME_COLORS.primary,
      lineWidth: 1,
    });
    ctx.save();
    ctx.fillStyle = GAME_COLORS.textPrimary;
    ctx.font = `700 ${Math.max(12, Math.round(tileSize * 0.56))}px ${GAME_FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(round.pool[i], tx + tileSize / 2, ty + tileSize / 2 + 1);
    ctx.restore();
  }

  // Cardinal Option Cards
  for (let i = 0; i < round.options.length; i++) {
    const opt = round.options[i];
    const rect = layout.optionRects[i];
    if (!rect) continue;

    const isChosen = state.chosenOptionIdx === i;
    const isFocused = state.focusedIdx === i;

    drawCardFrame(ctx, rect, {
      selected: isFocused,
      feedback: isChosen ? state.lastOutcome : 'none',
      radius: 10,
    });

    ctx.save();
    ctx.fillStyle = GAME_COLORS.textPrimary;
    ctx.font = `700 ${rect.width < 95 ? 14 : 16}px ${GAME_FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      opt.word,
      rect.x + rect.width / 2,
      rect.y + rect.height / 2 + 1,
      rect.width - 18,
    );
    ctx.restore();

    drawBadge(
      ctx,
      rect.x + 11,
      rect.y + 11,
      String(i + 1),
      GAME_COLORS.textPrimary,
      '#FFFFFF',
      8,
    );
  }

  // NONE / EGYIK SEM button
  if (round.showNoneButton && layout.noneRect) {
    const noneFocused = state.focusedIdx === round.options.length;
    drawCardFrame(ctx, layout.noneRect, {
      selected: noneFocused,
      feedback: state.chosenNone ? state.lastOutcome : 'none',
      fill: GAME_COLORS.warningBg,
      border: GAME_COLORS.warning,
      radius: 12,
    });

    ctx.save();
    ctx.fillStyle = GAME_COLORS.textPrimary;
    ctx.font = `700 15px ${GAME_FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      msgs.cues.noneButton,
      layout.noneRect.x + layout.noneRect.width / 2,
      layout.noneRect.y + layout.noneRect.height / 2 + 1,
      layout.noneRect.width - 16,
    );
    ctx.restore();
  }
}
