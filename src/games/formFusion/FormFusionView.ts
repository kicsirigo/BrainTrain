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
  isCellActive,
  type FormFusionLayout,
  type FormFusionRound,
} from './FormFusionModel.ts';

export interface FormFusionRenderState {
  round: FormFusionRound;
  layout: FormFusionLayout;
  chosenOptionIdx: number | null;
  focusedOptionIdx: number | null;
  lastOutcome: 'none' | 'correct' | 'wrong';
  silentFeedback: boolean;
}

function drawPatternGrid(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  sizePx: number,
  mask: number,
  gridSize: number,
  activeColor: string = GAME_COLORS.accent,
): void {
  const gap = gridSize >= 4 ? 2.5 : 3.5;
  const cellSize = (sizePx - gap * (gridSize - 1)) / gridSize;
  const startX = cx - sizePx / 2;
  const startY = cy - sizePx / 2;

  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      const active = isCellActive(mask, r, c, gridSize);
      drawRoundedRect(
        ctx,
        startX + c * (cellSize + gap),
        startY + r * (cellSize + gap),
        cellSize,
        cellSize,
        gridSize >= 4 ? 2.5 : 4,
        {
          fill: active ? activeColor : GAME_COLORS.mutedCell,
          stroke: active ? activeColor : '#CBD5E1',
          lineWidth: 1,
        },
      );
    }
  }
}

export function renderFormFusion(
  ctx: CanvasRenderingContext2D,
  size: CanvasSize,
  state: FormFusionRenderState,
  locale: Locale,
): void {
  if (!ctx || size.width <= 0 || size.height <= 0) {
    return;
  }

  const msgs = getGameLocale(locale, 'FormFusion');
  const { round, layout } = state;

  ctx.save();
  ctx.fillStyle = GAME_COLORS.surfaceLight;
  ctx.fillRect(0, 0, size.width, size.height);
  ctx.restore();

  // Top Cue Banner
  let cueText = msgs.cues.selectResult;
  if (round.operations.every((op) => op === '+')) {
    cueText = `${msgs.cues.selectResult} • ${msgs.cues.unionCue}`;
  } else if (round.operations.every((op) => op === '-')) {
    cueText = `${msgs.cues.selectResult} • ${msgs.cues.differenceCue}`;
  }
  drawCueBanner(
    ctx,
    size.width,
    cueText,
    GAME_COLORS.reasoning,
    layout.cueRect.y,
    layout.cueRect.height,
  );

  // Equation Row Card
  drawRoundedRect(
    ctx,
    layout.equationRect.x,
    layout.equationRect.y,
    layout.equationRect.width,
    layout.equationRect.height,
    14,
    {
      fill: GAME_COLORS.cardBg,
      stroke: GAME_COLORS.cardBorder,
      lineWidth: 1.5,
    },
  );

  const numTerms = round.operands.length;
  const eqInnerW = layout.equationRect.width - 20;
  const opCount = round.operations.length;
  const eqSignW = 18;
  const opBadgeW = numTerms === 3 ? 22 : 26;
  const totalSymbolsW = opCount * opBadgeW + eqSignW;
  const slotCount = numTerms + 1; // operands + '?' box
  const gap = numTerms === 3 ? 4 : 8;
  const maxGridBox = Math.min(
    layout.equationRect.height - 24,
    (eqInnerW - totalSymbolsW - gap * (slotCount + opCount)) / slotCount,
  );
  const gridBox = Math.max(32, maxGridBox);
  const totalRowW =
    slotCount * gridBox +
    totalSymbolsW +
    gap * (slotCount + opCount);
  let cursorX = layout.equationRect.x + (layout.equationRect.width - totalRowW) / 2;
  const rowCy = layout.equationRect.y + layout.equationRect.height / 2;

  for (let i = 0; i < numTerms; i++) {
    drawRoundedRect(
      ctx,
      cursorX - 4,
      rowCy - gridBox / 2 - 4,
      gridBox + 8,
      gridBox + 8,
      8,
      {
        fill: '#F8FAFC',
        stroke: GAME_COLORS.cardBorder,
        lineWidth: 1,
      },
    );
    drawPatternGrid(
      ctx,
      cursorX + gridBox / 2,
      rowCy,
      gridBox,
      round.operands[i],
      round.gridSize,
      GAME_COLORS.accent,
    );
    cursorX += gridBox + gap;

    if (i < round.operations.length) {
      const op = round.operations[i];
      const opCx = cursorX + opBadgeW / 2;
      drawBadge(
        ctx,
        opCx,
        rowCy,
        op === '-' ? '−' : '+',
        op === '+' ? GAME_COLORS.reasoningBg : GAME_COLORS.warningBg,
        GAME_COLORS.textPrimary,
        opBadgeW * 0.48,
      );
      cursorX += opBadgeW + gap;
    }
  }

  // '=' sign
  ctx.save();
  ctx.fillStyle = GAME_COLORS.textPrimary;
  ctx.font = `700 18px ${GAME_FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('=', cursorX + eqSignW / 2, rowCy);
  ctx.restore();
  cursorX += eqSignW + gap;

  // '?' Target Box
  drawRoundedRect(
    ctx,
    cursorX,
    rowCy - gridBox / 2,
    gridBox,
    gridBox,
    8,
    {
      fill: GAME_COLORS.reasoningBg,
      stroke: GAME_COLORS.accent,
      lineWidth: 2,
    },
  );
  ctx.save();
  ctx.fillStyle = GAME_COLORS.accent;
  ctx.font = `700 ${Math.round(gridBox * 0.45)}px ${GAME_FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', cursorX + gridBox / 2, rowCy + 1);
  ctx.restore();

  // 2x2 Option Cards
  for (let i = 0; i < round.options.length; i++) {
    const rect = layout.optionRects[i];
    if (!rect) {
      continue;
    }
    const isChosen = state.chosenOptionIdx === i;
    const isFocused = state.focusedOptionIdx === i;

    drawCardFrame(ctx, rect, {
      selected: isFocused,
      feedback: isChosen ? state.lastOutcome : 'none',
      silentFeedback: state.silentFeedback,
      radius: 14,
    });

    const optGridSize = Math.max(
      36,
      Math.min(rect.width - 28, rect.height - 24),
    );
    drawPatternGrid(
      ctx,
      rect.x + rect.width / 2,
      rect.y + rect.height / 2 + 2,
      optGridSize,
      round.options[i],
      round.gridSize,
      GAME_COLORS.accent,
    );

    drawBadge(
      ctx,
      rect.x + 16,
      rect.y + 16,
      String(i + 1),
      GAME_COLORS.textPrimary,
      '#FFFFFF',
      10,
    );
  }
}
