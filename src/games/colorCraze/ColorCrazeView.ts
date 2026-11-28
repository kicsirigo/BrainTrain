import type { Locale } from '../../config/types.ts';
import type { CanvasSize } from '../../engine/types.ts';
import {
  drawBadge,
  drawCardFrame,
  drawCueBanner,
  drawPolygon,
  drawRoundedRect,
  drawStar,
} from '../shared/canvasDraw.ts';
import { GAME_COLORS, GAME_FONT_FAMILY } from '../shared/designSystem.ts';
import type { Rect } from '../shared/geometry.ts';
import { formatTemplate, getGameLocale } from '../shared/localeHelpers.ts';
import {
  COLOR_CRAZE_HEX,
  type ColorCrazeCard,
  type ColorCrazeLayout,
  type ColorCrazeRound,
  type ColorCrazeSymbol,
} from './ColorCrazeModel.ts';

export interface ColorCrazeRenderState {
  round: ColorCrazeRound;
  layout: ColorCrazeLayout;
  chosenCardIdx: number | null;
  focusedCardIdx: number | null;
  lastOutcome: 'none' | 'correct' | 'wrong';
  colorblind: boolean;
}

function drawCrazeSymbol(
  ctx: CanvasRenderingContext2D,
  symbol: ColorCrazeSymbol,
  cx: number,
  cy: number,
  size: number,
  fill: string,
): void {
  const r = size * 0.42;
  ctx.save();
  switch (symbol) {
    case 'circle':
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      break;
    case 'triangle':
      drawPolygon(ctx, cx, cy + 2, r * 1.05, 3, -Math.PI / 2, { fill });
      break;
    case 'square':
      drawPolygon(ctx, cx, cy, r * 1.05, 4, -Math.PI / 4, { fill });
      break;
    case 'diamond':
      drawPolygon(ctx, cx, cy, r * 1.08, 4, 0, { fill });
      break;
    case 'star':
      drawStar(ctx, cx, cy, r * 1.1, r * 0.48, 5, -Math.PI / 2, { fill });
      break;
    case 'hexagon':
      drawPolygon(ctx, cx, cy, r * 1.04, 6, 0, { fill });
      break;
  }
  ctx.restore();
}

function drawStroopCardContent(
  ctx: CanvasRenderingContext2D,
  rect: Rect,
  card: ColorCrazeCard,
  colorLabels: Record<
    'red' | 'blue' | 'green' | 'yellow' | 'purple' | 'orange',
    string
  >,
  colorblind: boolean,
): void {
  const inkHex = COLOR_CRAZE_HEX[card.inkColor];
  const symSize = Math.min(rect.width * 0.4, rect.height * 0.42, 34);
  const cx = rect.x + rect.width / 2;
  const symCy = rect.y + rect.height * 0.36;

  drawCrazeSymbol(ctx, card.symbol, cx, symCy, symSize, inkHex);

  const stroopWord = colorLabels[card.textColorKey].toUpperCase();
  ctx.save();
  ctx.fillStyle = inkHex;
  ctx.font = `700 ${rect.width < 85 ? 11 : 13}px ${GAME_FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    stroopWord,
    cx,
    rect.y + rect.height * (colorblind ? 0.68 : 0.76),
    rect.width - 12,
  );

  if (colorblind) {
    ctx.fillStyle = GAME_COLORS.textSecondary;
    ctx.font = `600 10px ${GAME_FONT_FAMILY}`;
    ctx.fillText(
      `[${colorLabels[card.inkColor]}]`,
      cx,
      rect.y + rect.height * 0.88,
      rect.width - 10,
    );
  }
  ctx.restore();
}

export function renderColorCraze(
  ctx: CanvasRenderingContext2D,
  size: CanvasSize,
  state: ColorCrazeRenderState,
  locale: Locale,
): void {
  if (!ctx || size.width <= 0 || size.height <= 0) {
    return;
  }

  const msgs = getGameLocale(locale, 'ColorCraze');
  const { round, layout } = state;

  ctx.save();
  ctx.fillStyle = GAME_COLORS.surfaceLight;
  ctx.fillRect(0, 0, size.width, size.height);
  ctx.restore();

  const ruleText =
    round.activeRule === 'COLOR' ? msgs.cues.ruleColor : msgs.cues.ruleSymbol;
  const instructionText = round.isNegated
    ? formatTemplate(msgs.cues.negatedInstruction, {
        neg: msgs.cues.negationCue,
        rule: ruleText,
      })
    : formatTemplate(msgs.cues.matchInstruction, { rule: ruleText });

  drawCueBanner(
    ctx,
    size.width,
    instructionText,
    round.isNegated ? GAME_COLORS.error : GAME_COLORS.attention,
    layout.cueRect.y,
    layout.cueRect.height,
  );

  if (round.isNegated) {
    const pillW = 54;
    const pillH = 24;
    const pillX = layout.cueRect.x + 8;
    const pillY = layout.cueRect.y + (layout.cueRect.height - pillH) / 2;
    drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 6, {
      fill: GAME_COLORS.error,
    });
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 12px ${GAME_FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(msgs.cues.negationCue, pillX + pillW / 2, pillY + pillH / 2 + 0.5);
    ctx.restore();
  }

  // Reference Stimulus Card
  drawRoundedRect(
    ctx,
    layout.referenceRect.x,
    layout.referenceRect.y,
    layout.referenceRect.width,
    layout.referenceRect.height,
    12,
    {
      fill: GAME_COLORS.cardBg,
      stroke: GAME_COLORS.accent,
      lineWidth: 2,
    },
  );
  drawStroopCardContent(
    ctx,
    layout.referenceRect,
    round.reference,
    msgs.cues.colors,
    state.colorblind,
  );

  // Candidate Cards Grid
  for (let i = 0; i < round.cards.length; i++) {
    const card = round.cards[i];
    const rect = layout.cardRects[i];
    if (!rect) continue;

    const isChosen = state.chosenCardIdx === i;
    const isFocused = state.focusedCardIdx === i;

    drawCardFrame(ctx, rect, {
      selected: isFocused,
      feedback: isChosen ? state.lastOutcome : 'none',
      radius: 10,
    });

    drawStroopCardContent(
      ctx,
      rect,
      card,
      msgs.cues.colors,
      state.colorblind,
    );

    const keyLabel =
      i < 9 ? String(i + 1) : i === 9 ? '0' : i === 10 ? 'A' : 'B';
    drawBadge(
      ctx,
      rect.x + 10,
      rect.y + 10,
      keyLabel,
      GAME_COLORS.textPrimary,
      '#FFFFFF',
      7.5,
    );
  }
}
