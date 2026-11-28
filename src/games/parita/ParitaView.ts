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
  drawPolygon,
  drawRoundedRect,
  drawStar,
} from '../shared/canvasDraw.ts';
import { GAME_COLORS, GAME_FONT_FAMILY } from '../shared/designSystem.ts';
import {
  formatTemplate,
  getGameLocale,
  getHudLocale,
} from '../shared/localeHelpers.ts';
import type {
  ParitaBeat,
  ParitaLayout,
  ParitaVisualSymbol,
} from './ParitaModel.ts';

export interface ParitaRenderState {
  beat: ParitaBeat;
  layout: ParitaLayout;
  state: ExerciseStateId;
  stimulusVisible: boolean;
  pressedVisual: boolean;
  pressedAudio: boolean;
  focusedButton: 'visual' | 'audio' | null;
  lastOutcome: 'none' | 'correct' | 'wrong';
  primingStep: number;
  primingTotal: number;
  streamIndex: number;
}

export function drawParitaSymbol(
  ctx: CanvasRenderingContext2D,
  symbol: ParitaVisualSymbol,
  cx: number,
  cy: number,
  size: number,
  fill: string,
): void {
  if (!ctx || size <= 0) {
    return;
  }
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
      drawPolygon(ctx, cx, cy + 3, r * 1.08, 3, -Math.PI / 2, { fill });
      break;
    case 'square':
      drawPolygon(ctx, cx, cy, r * 1.05, 4, -Math.PI / 4, { fill });
      break;
    case 'diamond':
      drawPolygon(ctx, cx, cy, r * 1.1, 4, 0, { fill });
      break;
    case 'star':
      drawStar(ctx, cx, cy, r * 1.12, r * 0.48, 5, -Math.PI / 2, { fill });
      break;
    case 'hexagon':
      drawPolygon(ctx, cx, cy, r * 1.05, 6, 0, { fill });
      break;
    case 'cross': {
      const arm = r * 0.36;
      const len = r * 0.96;
      ctx.fillStyle = fill;
      ctx.fillRect(cx - arm, cy - len, arm * 2, len * 2);
      ctx.fillRect(cx - len, cy - arm, len * 2, arm * 2);
      break;
    }
    case 'pentagon':
      drawPolygon(ctx, cx, cy + 2, r * 1.06, 5, -Math.PI / 2, { fill });
      break;
    case 'ring':
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.9, 0, Math.PI * 2);
      ctx.strokeStyle = fill;
      ctx.lineWidth = Math.max(6, size * 0.14);
      ctx.stroke();
      break;
  }
  ctx.restore();
}

export function renderParita(
  ctx: CanvasRenderingContext2D,
  size: CanvasSize,
  renderState: ParitaRenderState,
  locale: Locale,
): void {
  if (!ctx || size.width <= 0 || size.height <= 0) {
    return;
  }

  const msgs = getGameLocale(locale, 'Parita');
  const hudMsgs = getHudLocale(locale);
  const { beat, layout } = renderState;

  ctx.save();
  ctx.fillStyle = GAME_COLORS.surfaceLight;
  ctx.fillRect(0, 0, size.width, size.height);
  ctx.restore();

  const nBackLabel = formatTemplate(msgs.cues.nBackLabel, { n: beat.nBack });
  const cueText = beat.isPriming
    ? `${nBackLabel} — ${hudMsgs.watchAndMemorize}`
    : nBackLabel;

  drawCueBanner(
    ctx,
    size.width,
    cueText,
    beat.isPriming ? GAME_COLORS.memory : GAME_COLORS.attention,
    layout.cueRect.y,
    layout.cueRect.height,
  );

  // Beat counter
  ctx.save();
  ctx.fillStyle = GAME_COLORS.textSecondary;
  ctx.font = `600 12px ${GAME_FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const counterLabel = beat.isPriming
    ? `${renderState.primingStep} / ${renderState.primingTotal}`
    : `#${renderState.streamIndex}`;
  ctx.fillText(counterLabel, size.width / 2, layout.stimulusRect.y - 10);
  ctx.restore();

  // Visual stimulus card
  drawCardFrame(ctx, layout.stimulusRect, {
    fill: renderState.stimulusVisible
      ? GAME_COLORS.cardBg
      : GAME_COLORS.mutedCell,
    border: beat.isPriming ? GAME_COLORS.memory : GAME_COLORS.accent,
    borderWidth: 2,
    feedback:
      renderState.state === ExerciseState.CORRECT_ANSWER
        ? 'correct'
        : renderState.state === ExerciseState.WRONG_ANSWER
          ? 'wrong'
          : 'none',
    radius: 18,
  });

  if (renderState.stimulusVisible) {
    const cx = layout.stimulusRect.x + layout.stimulusRect.width / 2;
    const cy = layout.stimulusRect.y + layout.stimulusRect.height / 2;
    const symSize =
      Math.min(layout.stimulusRect.width, layout.stimulusRect.height) * 0.66;
    drawParitaSymbol(
      ctx,
      beat.visualSymbol,
      cx,
      cy,
      symSize,
      beat.visualColor,
    );

    // Localized visual fallback audio subtitle badge (cleared during ISI)
    const spokenWord =
      msgs.cues.spokenDigits[
        String(beat.audioDigit) as keyof typeof msgs.cues.spokenDigits
      ];
    const audioText = `${formatTemplate(msgs.cues.audioFallbackBadge, {
      digit: beat.audioDigit,
    })} (${spokenWord})`;

    drawRoundedRect(
      ctx,
      layout.audioBadgeRect.x,
      layout.audioBadgeRect.y,
      layout.audioBadgeRect.width,
      layout.audioBadgeRect.height,
      10,
      {
        fill: GAME_COLORS.attentionBg,
        stroke: GAME_COLORS.attention,
        lineWidth: 1.5,
      },
    );

    ctx.save();
    ctx.fillStyle = GAME_COLORS.textPrimary;
    ctx.font = `700 13px ${GAME_FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      audioText,
      layout.audioBadgeRect.x + layout.audioBadgeRect.width / 2,
      layout.audioBadgeRect.y + layout.audioBadgeRect.height / 2 + 0.5,
      layout.audioBadgeRect.width - 16,
    );
    ctx.restore();
  } else {
    ctx.save();
    ctx.fillStyle = GAME_COLORS.textMuted;
    ctx.font = `700 26px ${GAME_FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      '• • •',
      layout.stimulusRect.x + layout.stimulusRect.width / 2,
      layout.stimulusRect.y + layout.stimulusRect.height / 2,
    );
    ctx.restore();
  }

  // Dual buttons: Visual Match & Audio Match
  const disabled = beat.isPriming;
  drawCardFrame(ctx, layout.visualMatchRect, {
    selected: renderState.pressedVisual || renderState.focusedButton === 'visual',
    fill: disabled
      ? GAME_COLORS.mutedCell
      : renderState.pressedVisual
        ? GAME_COLORS.cardHover
        : GAME_COLORS.cardBg,
    border: disabled ? GAME_COLORS.cardBorder : GAME_COLORS.accent,
    borderWidth: 2,
    feedback:
      renderState.pressedVisual && renderState.lastOutcome !== 'none'
        ? renderState.lastOutcome
        : 'none',
    radius: 12,
  });

  drawCardFrame(ctx, layout.audioMatchRect, {
    selected: renderState.pressedAudio || renderState.focusedButton === 'audio',
    fill: disabled
      ? GAME_COLORS.mutedCell
      : renderState.pressedAudio
        ? GAME_COLORS.cardHover
        : GAME_COLORS.cardBg,
    border: disabled ? GAME_COLORS.cardBorder : GAME_COLORS.attention,
    borderWidth: 2,
    feedback:
      renderState.pressedAudio && renderState.lastOutcome !== 'none'
        ? renderState.lastOutcome
        : 'none',
    radius: 12,
  });

  ctx.save();
  ctx.font = `700 13px ${GAME_FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = disabled ? GAME_COLORS.textMuted : GAME_COLORS.textPrimary;

  ctx.fillText(
    msgs.cues.visualMatch,
    layout.visualMatchRect.x + layout.visualMatchRect.width / 2 + 6,
    layout.visualMatchRect.y + layout.visualMatchRect.height / 2,
    layout.visualMatchRect.width - 28,
  );
  ctx.fillText(
    msgs.cues.audioMatch,
    layout.audioMatchRect.x + layout.audioMatchRect.width / 2 + 6,
    layout.audioMatchRect.y + layout.audioMatchRect.height / 2,
    layout.audioMatchRect.width - 28,
  );
  ctx.restore();

  if (!disabled) {
    drawBadge(
      ctx,
      layout.visualMatchRect.x + 13,
      layout.visualMatchRect.y + 13,
      'V',
      GAME_COLORS.accent,
      '#FFFFFF',
      8,
    );
    drawBadge(
      ctx,
      layout.audioMatchRect.x + 13,
      layout.audioMatchRect.y + 13,
      'H',
      GAME_COLORS.attention,
      '#FFFFFF',
      8,
    );
  }
}
