import type { Locale } from '../../config/types.ts';
import type { CanvasSize } from '../../engine/types.ts';
import {
  drawCardFrame,
  drawCueBanner,
  drawPolygon,
  drawRoundedRect,
} from '../shared/canvasDraw.ts';
import { GAME_COLORS, GAME_FONT_FAMILY } from '../shared/designSystem.ts';
import { getGameLocale } from '../shared/localeHelpers.ts';
import type { WordsmithLayout, WordsmithRound } from './WordsmithModel.ts';

export interface WordsmithRenderState {
  round: WordsmithRound;
  layout: WordsmithLayout;
  activeSlotIdx: number;
  maskedActive: boolean;
  vanishedActive: boolean;
  lastOutcome: 'none' | 'correct' | 'wrong';
  failedSlotIdx: number | null;
}

export function renderWordsmith(
  ctx: CanvasRenderingContext2D,
  size: CanvasSize,
  state: WordsmithRenderState,
  locale: Locale,
): void {
  if (!ctx || size.width <= 0 || size.height <= 0) {
    return;
  }

  const msgs = getGameLocale(locale, 'Wordsmith');
  const { round, layout } = state;

  ctx.save();
  ctx.fillStyle = GAME_COLORS.surfaceLight;
  ctx.fillRect(0, 0, size.width, size.height);
  ctx.restore();

  const anyHidden = state.maskedActive || state.vanishedActive;
  const cueText = anyHidden
    ? msgs.cues.memoryHiddenCue
    : msgs.cues.buildWordPrompt;

  drawCueBanner(
    ctx,
    size.width,
    cueText,
    anyHidden ? GAME_COLORS.attention : GAME_COLORS.speed,
    layout.cueRect.y,
    layout.cueRect.height,
  );

  for (let i = 0; i < round.slots.length; i++) {
    const slot = round.slots[i];
    const sLayout = layout.slotLayouts[i];
    if (!sLayout) continue;

    const isCurrent = i === state.activeSlotIdx && slot.chosenSide === null;
    const isResolved = slot.chosenSide !== null;
    const hideChoices =
      !isResolved &&
      (state.vanishedActive || (state.maskedActive && slot.isSymbolMasked));

    // Top choice card
    const topFeedback =
      state.failedSlotIdx === i && state.lastOutcome === 'wrong'
        ? 'wrong'
        : slot.chosenSide === 'top'
          ? 'correct'
          : 'none';
    drawCardFrame(ctx, sLayout.topRect, {
      selected: isCurrent,
      feedback: topFeedback,
      fill: hideChoices ? GAME_COLORS.attentionBg : GAME_COLORS.cardBg,
      radius: 9,
    });

    // Bottom choice card
    const botFeedback =
      state.failedSlotIdx === i && state.lastOutcome === 'wrong'
        ? 'wrong'
        : slot.chosenSide === 'bottom'
          ? 'correct'
          : 'none';
    drawCardFrame(ctx, sLayout.bottomRect, {
      selected: isCurrent,
      feedback: botFeedback,
      fill: hideChoices ? GAME_COLORS.attentionBg : GAME_COLORS.cardBg,
      radius: 9,
    });

    // Answer slot indicator
    drawRoundedRect(
      ctx,
      sLayout.answerRect.x,
      sLayout.answerRect.y,
      sLayout.answerRect.width,
      sLayout.answerRect.height,
      6,
      {
        fill: isResolved
          ? GAME_COLORS.correctBg
          : isCurrent
            ? GAME_COLORS.speedBg
            : GAME_COLORS.cardBg,
        stroke: isCurrent ? GAME_COLORS.accent : GAME_COLORS.cardBorder,
        lineWidth: isCurrent ? 2 : 1.2,
      },
    );

    const fontSize = Math.max(
      14,
      Math.min(22, Math.round(sLayout.topRect.width * 0.44)),
    );

    // Draw top & bottom labels (or mask symbol if hidden)
    for (const [rect, char] of [
      [sLayout.topRect, slot.topChar],
      [sLayout.bottomRect, slot.bottomChar],
    ] as const) {
      const cx = rect.x + rect.width / 2;
      const cy = rect.y + rect.height / 2 + 1;
      if (hideChoices) {
        if (slot.isSymbolMasked) {
          drawPolygon(
            ctx,
            cx,
            cy,
            Math.min(rect.width, rect.height) * 0.25,
            4,
            0,
            { fill: GAME_COLORS.attention },
          );
        } else {
          ctx.save();
          ctx.fillStyle = GAME_COLORS.textMuted;
          ctx.font = `700 ${fontSize}px ${GAME_FONT_FAMILY}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('?', cx, cy);
          ctx.restore();
        }
      } else {
        ctx.save();
        ctx.fillStyle = GAME_COLORS.textPrimary;
        ctx.font = `700 ${fontSize}px ${GAME_FONT_FAMILY}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(char, cx, cy);
        ctx.restore();
      }
    }

    // Answer slot text
    ctx.save();
    ctx.fillStyle = isResolved
      ? GAME_COLORS.textPrimary
      : GAME_COLORS.textMuted;
    ctx.font = `700 ${Math.max(13, fontSize - 2)}px ${GAME_FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      isResolved ? slot.targetChar : '_',
      sLayout.answerRect.x + sLayout.answerRect.width / 2,
      sLayout.answerRect.y + sLayout.answerRect.height / 2 + 1,
    );
    ctx.restore();
  }
}
