import type { Locale } from '../../config/types.ts';
import type { CanvasSize } from '../../engine/types.ts';
import {
  drawCardFrame,
  drawCueBanner,
  drawPolygon,
  drawRoundedRect,
  drawStar,
} from '../shared/canvasDraw.ts';
import { GAME_COLORS, GAME_FONT_FAMILY } from '../shared/designSystem.ts';
import { getGameLocale } from '../shared/localeHelpers.ts';
import type { SymbolismDeck, SymbolismLayout } from './SymbolismModel.ts';

export interface SymbolismRenderState {
  deck: SymbolismDeck;
  layout: SymbolismLayout;
  targetPairIdx: number;
  chosenButtonSlot: number | null;
  focusedButtonSlot: number | null;
  lastOutcome: 'none' | 'correct' | 'wrong';
  silentFeedback: boolean;
  showShuffledNotice: boolean;
}

export function drawSymbolGlyph(
  ctx: CanvasRenderingContext2D,
  symbolId: number,
  cx: number,
  cy: number,
  size: number,
  color: string = GAME_COLORS.textPrimary,
): void {
  const r = size * 0.4;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.8, size * 0.08);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (symbolId % 12) {
    case 0: // 5-point Star
      drawStar(ctx, cx, cy, r, r * 0.45, 5, -Math.PI / 2, {
        fill: color,
      });
      break;
    case 1: // Triangle
      drawPolygon(ctx, cx, cy, r, 3, -Math.PI / 2, {
        stroke: color,
        lineWidth: ctx.lineWidth,
      });
      break;
    case 2: // Concentric Circle
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.35, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 3: // Square with inner dot
      ctx.strokeRect(cx - r * 0.78, cy - r * 0.78, r * 1.56, r * 1.56);
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.25, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 4: // Diamond
      drawPolygon(ctx, cx, cy, r, 4, 0, {
        fill: color,
      });
      break;
    case 5: // Plus / Cross
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.85, cy);
      ctx.lineTo(cx + r * 0.85, cy);
      ctx.moveTo(cx, cy - r * 0.85);
      ctx.lineTo(cx, cy + r * 0.85);
      ctx.stroke();
      break;
    case 6: // Pentagon
      drawPolygon(ctx, cx, cy, r * 0.95, 5, -Math.PI / 2, {
        stroke: color,
        lineWidth: ctx.lineWidth,
      });
      break;
    case 7: // Crescent / Half-moon arc
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.85, -Math.PI * 0.65, Math.PI * 0.65);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + r * 0.2, cy, r * 0.6, -Math.PI * 0.55, Math.PI * 0.55);
      ctx.stroke();
      break;
    case 8: // Sunburst (circle + 4 rays)
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r * 0.95, cy + Math.sin(a) * r * 0.95);
        ctx.lineTo(cx - Math.cos(a) * r * 0.95, cy - Math.sin(a) * r * 0.95);
        ctx.stroke();
      }
      break;
    case 9: // Hourglass
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.75, cy - r * 0.8);
      ctx.lineTo(cx + r * 0.75, cy - r * 0.8);
      ctx.lineTo(cx - r * 0.75, cy + r * 0.8);
      ctx.lineTo(cx + r * 0.75, cy + r * 0.8);
      ctx.closePath();
      ctx.stroke();
      break;
    case 10: // Bowtie
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.8, cy - r * 0.7);
      ctx.lineTo(cx - r * 0.8, cy + r * 0.7);
      ctx.lineTo(cx + r * 0.8, cy - r * 0.7);
      ctx.lineTo(cx + r * 0.8, cy + r * 0.7);
      ctx.closePath();
      ctx.fill();
      break;
    default: // 4-point Spark
      drawStar(ctx, cx, cy, r, r * 0.3, 4, -Math.PI / 2, {
        fill: color,
      });
      break;
  }
  ctx.restore();
}

export function renderSymbolism(
  ctx: CanvasRenderingContext2D,
  size: CanvasSize,
  state: SymbolismRenderState,
  locale: Locale,
): void {
  if (!ctx || size.width <= 0 || size.height <= 0) {
    return;
  }

  const msgs = getGameLocale(locale, 'Symbolism');
  const { deck, layout, targetPairIdx } = state;
  const activePair = deck.pairs[targetPairIdx];
  const activeFlipped = deck.pairFlipped[targetPairIdx] ?? false;

  ctx.save();
  ctx.fillStyle = GAME_COLORS.surfaceLight;
  ctx.fillRect(0, 0, size.width, size.height);
  ctx.restore();

  const cueText = state.showShuffledNotice
    ? msgs.cues.shuffledNotice
    : activeFlipped
      ? `${msgs.cues.matchSymbol} • ${msgs.cues.memorizedHint}`
      : msgs.cues.matchSymbol;

  drawCueBanner(
    ctx,
    size.width,
    cueText,
    state.showShuffledNotice ? GAME_COLORS.warning : GAME_COLORS.speed,
    layout.cueRect.y,
    layout.cueRect.height,
  );

  // Reference Key Strip
  for (let i = 0; i < deck.pairs.length; i++) {
    const rect = layout.keyStripRects[i];
    if (!rect) continue;
    const pair = deck.pairs[i];
    const isFlipped = deck.pairFlipped[i];

    drawRoundedRect(ctx, rect.x, rect.y, rect.width, rect.height, 8, {
      fill: isFlipped ? GAME_COLORS.surfaceDark : GAME_COLORS.cardBg,
      stroke: isFlipped ? GAME_COLORS.accent : GAME_COLORS.cardBorder,
      lineWidth: 1.2,
    });

    const glyphSize = Math.min(rect.width * 0.65, rect.height * 0.42);
    drawSymbolGlyph(
      ctx,
      pair.symbolId,
      rect.x + rect.width / 2,
      rect.y + rect.height * 0.34,
      glyphSize,
      isFlipped ? '#FFFFFF' : GAME_COLORS.textPrimary,
    );

    ctx.save();
    ctx.fillStyle = isFlipped ? GAME_COLORS.primary : GAME_COLORS.accent;
    ctx.font = `700 ${Math.max(11, Math.round(rect.height * 0.28))}px ${GAME_FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      isFlipped ? '?' : pair.code,
      rect.x + rect.width / 2,
      rect.y + rect.height * 0.76,
    );
    ctx.restore();
  }

  // Center Prompt Card
  drawRoundedRect(
    ctx,
    layout.promptRect.x,
    layout.promptRect.y,
    layout.promptRect.width,
    layout.promptRect.height,
    14,
    {
      fill: GAME_COLORS.cardBg,
      stroke: GAME_COLORS.accent,
      lineWidth: 2,
    },
  );
  if (activePair) {
    drawSymbolGlyph(
      ctx,
      activePair.symbolId,
      layout.promptRect.x + layout.promptRect.width / 2,
      layout.promptRect.y + layout.promptRect.height / 2,
      Math.min(layout.promptRect.width, layout.promptRect.height) * 0.68,
      GAME_COLORS.textPrimary,
    );
  }

  // Bottom Answer Buttons
  for (let slot = 0; slot < deck.buttonOrder.length; slot++) {
    const rect = layout.buttonRects[slot];
    if (!rect) continue;
    const pairIdx = deck.buttonOrder[slot];
    const pair = deck.pairs[pairIdx];
    const isChosen = state.chosenButtonSlot === slot;
    const isFocused = state.focusedButtonSlot === slot;

    drawCardFrame(ctx, rect, {
      selected: isFocused,
      feedback: isChosen ? state.lastOutcome : 'none',
      silentFeedback: state.silentFeedback,
      radius: 10,
    });

    ctx.save();
    ctx.fillStyle = GAME_COLORS.textPrimary;
    ctx.font = `700 ${Math.max(16, Math.round(rect.height * 0.44))}px ${GAME_FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      pair.code,
      rect.x + rect.width / 2,
      rect.y + rect.height / 2 + 1,
    );
    ctx.restore();
  }
}
