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
import {
  getFormedWord,
  type AlphabetSoupLayout,
  type AlphabetSoupRound,
} from './AlphabetSoupModel.ts';

export interface AlphabetSoupRenderState {
  round: AlphabetSoupRound;
  layout: AlphabetSoupLayout;
  selectedTileIds: readonly string[];
  focusedCell: { row: number; col: number } | null;
  noticeType: 'none' | 'invalidWord' | 'alreadyFound' | 'tilesShifted';
  lastOutcome: 'none' | 'correct' | 'wrong';
}

export function renderAlphabetSoup(
  ctx: CanvasRenderingContext2D,
  size: CanvasSize,
  state: AlphabetSoupRenderState,
  locale: Locale,
): void {
  if (!ctx || size.width <= 0 || size.height <= 0) {
    return;
  }

  const msgs = getGameLocale(locale, 'AlphabetSoup');
  const { round, layout } = state;

  ctx.save();
  ctx.fillStyle = GAME_COLORS.surfaceLight;
  ctx.fillRect(0, 0, size.width, size.height);
  ctx.restore();

  let bannerText = msgs.cues.formWordsPrompt;
  let bannerColor: string = GAME_COLORS.speed;
  if (state.noticeType === 'invalidWord') {
    bannerText = msgs.cues.invalidWord;
    bannerColor = GAME_COLORS.error;
  } else if (state.noticeType === 'alreadyFound') {
    bannerText = msgs.cues.alreadyFound;
    bannerColor = GAME_COLORS.warning;
  } else if (state.noticeType === 'tilesShifted') {
    bannerText = msgs.cues.tilesShifted;
    bannerColor = GAME_COLORS.accent;
  }

  drawCueBanner(
    ctx,
    size.width,
    bannerText,
    bannerColor,
    layout.cueRect.y,
    layout.cueRect.height,
  );

  // Word Assembly Bar
  const formed = getFormedWord(round.tiles, state.selectedTileIds);
  const wordBarFeedback =
    state.lastOutcome === 'correct'
      ? 'correct'
      : state.lastOutcome === 'wrong'
        ? 'wrong'
        : 'none';
  drawCardFrame(ctx, layout.wordBarRect, {
    feedback: wordBarFeedback,
    radius: 10,
  });

  ctx.save();
  ctx.fillStyle =
    formed.length > 0 ? GAME_COLORS.textPrimary : GAME_COLORS.textMuted;
  ctx.font = `700 20px ${GAME_FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    formed.length > 0 ? formed : `>= ${round.minWordLen}`,
    layout.wordBarRect.x + layout.wordBarRect.width / 2,
    layout.wordBarRect.y + layout.wordBarRect.height / 2 + 1,
    layout.wordBarRect.width - 24,
  );
  ctx.restore();

  // Tile Grid
  for (const tile of round.tiles) {
    const cellIdx = tile.row * round.gridCols + tile.col;
    const rect = layout.cellRects[cellIdx];
    if (!rect) continue;

    const selOrder = state.selectedTileIds.indexOf(tile.id);
    const isSelected = selOrder >= 0;
    const isFocused =
      state.focusedCell !== null &&
      state.focusedCell.row === tile.row &&
      state.focusedCell.col === tile.col;

    drawCardFrame(ctx, rect, {
      fill: isSelected ? GAME_COLORS.speedBg : GAME_COLORS.cardBg,
      selected: isSelected || isFocused,
      radius: 10,
    });

    const fontSize =
      tile.text.length >= 3
        ? Math.max(12, Math.round(rect.width * 0.28))
        : tile.text.length === 2
          ? Math.max(14, Math.round(rect.width * 0.34))
          : Math.max(16, Math.round(rect.width * 0.42));

    ctx.save();
    ctx.fillStyle = GAME_COLORS.textPrimary;
    ctx.font = `700 ${fontSize}px ${GAME_FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      tile.text,
      rect.x + rect.width / 2,
      rect.y + rect.height / 2 + 1,
      rect.width - 8,
    );
    ctx.restore();

    if (isSelected) {
      drawBadge(
        ctx,
        rect.x + rect.width - 10,
        rect.y + 10,
        String(selOrder + 1),
        GAME_COLORS.accent,
        '#FFFFFF',
        8.5,
      );
    }
  }

  // Clear & Submit Buttons
  drawRoundedRect(
    ctx,
    layout.clearRect.x,
    layout.clearRect.y,
    layout.clearRect.width,
    layout.clearRect.height,
    10,
    {
      fill: GAME_COLORS.cardBg,
      stroke: GAME_COLORS.cardBorder,
      lineWidth: 1.5,
    },
  );
  drawRoundedRect(
    ctx,
    layout.submitRect.x,
    layout.submitRect.y,
    layout.submitRect.width,
    layout.submitRect.height,
    10,
    {
      fill:
        state.selectedTileIds.length > 0
          ? GAME_COLORS.accent
          : GAME_COLORS.mutedCell,
      stroke: GAME_COLORS.accent,
      lineWidth: 1.5,
    },
  );

  ctx.save();
  ctx.font = `700 15px ${GAME_FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = GAME_COLORS.textPrimary;
  ctx.fillText(
    msgs.cues.clearSelection,
    layout.clearRect.x + layout.clearRect.width / 2,
    layout.clearRect.y + layout.clearRect.height / 2 + 1,
  );
  ctx.fillStyle =
    state.selectedTileIds.length > 0 ? '#FFFFFF' : GAME_COLORS.textSecondary;
  ctx.fillText(
    msgs.cues.submitWord,
    layout.submitRect.x + layout.submitRect.width / 2,
    layout.submitRect.y + layout.submitRect.height / 2 + 1,
  );
  ctx.restore();
}
