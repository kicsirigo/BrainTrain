import type { Locale } from '../../config/types.ts';
import { ExerciseState, type CanvasSize, type ExerciseStateId } from '../../engine/types.ts';
import {
  drawBadge,
  drawCardFrame,
  drawCueBanner,
  drawPolygon,
  drawStar,
} from '../shared/canvasDraw.ts';
import { GAME_COLORS, GAME_FONT_FAMILY } from '../shared/designSystem.ts';
import {
  formatTemplate,
  getGameLocale,
  getHudLocale,
} from '../shared/localeHelpers.ts';
import type {
  MemoflowCard,
  MemoflowLayout,
  MemoflowSymbol,
  MemoflowTrial,
} from './MemoflowModel.ts';

export interface MemoflowRenderState {
  trial: MemoflowTrial;
  layout: MemoflowLayout;
  state: ExerciseStateId;
  stimulusVisible: boolean;
  chosenMatch: boolean | null;
  lastOutcome: 'none' | 'correct' | 'wrong';
  primingStep: number;
  primingTotal: number;
  streamIndex: number;
}

export function drawMemoflowSymbol(
  ctx: CanvasRenderingContext2D,
  symbol: MemoflowSymbol,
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
    case 'crescent': {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + r * 0.42, cy - r * 0.16, r * 0.78, 0, Math.PI * 2);
      ctx.fillStyle = GAME_COLORS.cardBg;
      ctx.fill();
      break;
    }
  }
  ctx.restore();
}

function drawCardContent(
  ctx: CanvasRenderingContext2D,
  card: MemoflowCard,
  layout: MemoflowLayout,
): void {
  const { cardRect } = layout;
  const cx = cardRect.x + cardRect.width / 2;
  const cy = cardRect.y + cardRect.height / 2;
  const symSize = Math.min(cardRect.width, cardRect.height) * 0.68;
  drawMemoflowSymbol(ctx, card.symbol, cx, cy, symSize, card.color);
}

export function renderMemoflow(
  ctx: CanvasRenderingContext2D,
  size: CanvasSize,
  renderState: MemoflowRenderState,
  locale: Locale,
): void {
  if (!ctx || size.width <= 0 || size.height <= 0) {
    return;
  }

  const msgs = getGameLocale(locale, 'Memoflow');
  const hudMsgs = getHudLocale(locale);
  const { trial, layout } = renderState;

  ctx.save();
  ctx.fillStyle = GAME_COLORS.surfaceLight;
  ctx.fillRect(0, 0, size.width, size.height);
  ctx.restore();

  const nBackLabel = formatTemplate(msgs.cues.nBackLabel, { n: trial.nBack });
  const cueText = trial.isPriming
    ? `${nBackLabel} — ${hudMsgs.watchAndMemorize}`
    : nBackLabel;

  drawCueBanner(
    ctx,
    size.width,
    cueText,
    trial.isPriming ? GAME_COLORS.memory : GAME_COLORS.attention,
    layout.cueRect.y,
    layout.cueRect.height,
  );

  // Stream / Priming counter above card
  ctx.save();
  ctx.fillStyle = GAME_COLORS.textSecondary;
  ctx.font = `600 12px ${GAME_FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const counterLabel = trial.isPriming
    ? `${renderState.primingStep} / ${renderState.primingTotal}`
    : `#${renderState.streamIndex}`;
  ctx.fillText(counterLabel, size.width / 2, layout.cardRect.y - 12);
  ctx.restore();

  // Stimulus card frame
  drawCardFrame(ctx, layout.cardRect, {
    fill: renderState.stimulusVisible
      ? GAME_COLORS.cardBg
      : GAME_COLORS.mutedCell,
    border: trial.isPriming ? GAME_COLORS.memory : GAME_COLORS.accent,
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
    drawCardContent(ctx, trial.card, layout);
  } else {
    ctx.save();
    ctx.fillStyle = GAME_COLORS.textMuted;
    ctx.font = `700 28px ${GAME_FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      '• • •',
      layout.cardRect.x + layout.cardRect.width / 2,
      layout.cardRect.y + layout.cardRect.height / 2,
    );
    ctx.restore();
  }

  // Match / No Match buttons
  const buttonsDisabled = trial.isPriming;
  const matchFeedback =
    renderState.chosenMatch === true ? renderState.lastOutcome : 'none';
  const noMatchFeedback =
    renderState.chosenMatch === false ? renderState.lastOutcome : 'none';

  drawCardFrame(ctx, layout.matchRect, {
    fill: buttonsDisabled ? GAME_COLORS.mutedCell : GAME_COLORS.cardBg,
    border: buttonsDisabled ? GAME_COLORS.cardBorder : GAME_COLORS.accent,
    borderWidth: 2,
    feedback: matchFeedback,
    radius: 12,
  });

  drawCardFrame(ctx, layout.noMatchRect, {
    fill: buttonsDisabled ? GAME_COLORS.mutedCell : GAME_COLORS.cardBg,
    border: buttonsDisabled ? GAME_COLORS.cardBorder : GAME_COLORS.textSecondary,
    borderWidth: 2,
    feedback: noMatchFeedback,
    radius: 12,
  });

  ctx.save();
  ctx.font = `700 14px ${GAME_FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = buttonsDisabled
    ? GAME_COLORS.textMuted
    : GAME_COLORS.textPrimary;
  ctx.fillText(
    msgs.cues.matchButton,
    layout.matchRect.x + layout.matchRect.width / 2,
    layout.matchRect.y + layout.matchRect.height / 2,
    layout.matchRect.width - 26,
  );
  ctx.fillText(
    msgs.cues.noMatchButton,
    layout.noMatchRect.x + layout.noMatchRect.width / 2,
    layout.noMatchRect.y + layout.noMatchRect.height / 2,
    layout.noMatchRect.width - 26,
  );
  ctx.restore();

  if (!buttonsDisabled) {
    drawBadge(
      ctx,
      layout.matchRect.x + 14,
      layout.matchRect.y + 14,
      'M',
      GAME_COLORS.accent,
      '#FFFFFF',
      8,
    );
    drawBadge(
      ctx,
      layout.noMatchRect.x + 14,
      layout.noMatchRect.y + 14,
      'N',
      GAME_COLORS.textSecondary,
      '#FFFFFF',
      8,
    );
  }
}
