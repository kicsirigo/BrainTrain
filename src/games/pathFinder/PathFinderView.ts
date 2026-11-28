import type { Locale } from '../../config/types.ts';
import { ExerciseState, type CanvasSize, type ExerciseStateId } from '../../engine/types.ts';
import {
  drawBadge,
  drawCueBanner,
  drawRoundedRect,
} from '../shared/canvasDraw.ts';
import { GAME_COLORS, GAME_FONT_FAMILY } from '../shared/designSystem.ts';
import { getGameLocale } from '../shared/localeHelpers.ts';
import {
  getDotShortcutLabel,
  getScreenDotPositions,
  type PathFinderLayout,
  type PathFinderRound,
} from './PathFinderModel.ts';

export interface PathFinderRenderState {
  round: PathFinderRound;
  layout: PathFinderLayout;
  state: ExerciseStateId;
  revealedStep: number;
  inputCursor: number;
  userPath: readonly number[];
  wrongDotIdx: number | null;
  focusedDotIdx: number | null;
  lastOutcome: 'none' | 'correct' | 'wrong';
  silentFeedback: boolean;
}

function drawDirectedSegment(
  ctx: CanvasRenderingContext2D,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  color: string,
  dotRadius: number,
): void {
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy);
  if (len < 4) {
    return;
  }
  const ux = dx / len;
  const uy = dy / len;
  const startX = ax + ux * (dotRadius * 0.75);
  const startY = ay + uy * (dotRadius * 0.75);
  const endX = bx - ux * (dotRadius * 0.85);
  const endY = by - uy * (dotRadius * 0.85);

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(endX, endY);
  ctx.stroke();

  const angle = Math.atan2(dy, dx);
  const head = 10;
  ctx.beginPath();
  ctx.moveTo(endX, endY);
  ctx.lineTo(
    endX - head * Math.cos(angle - Math.PI / 6),
    endY - head * Math.sin(angle - Math.PI / 6),
  );
  ctx.lineTo(
    endX - head * Math.cos(angle + Math.PI / 6),
    endY - head * Math.sin(angle + Math.PI / 6),
  );
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function renderPathFinder(
  ctx: CanvasRenderingContext2D,
  size: CanvasSize,
  renderState: PathFinderRenderState,
  locale: Locale,
): void {
  if (!ctx || size.width <= 0 || size.height <= 0) {
    return;
  }

  const { round, layout, state } = renderState;
  const gameId = round.reverseOrder ? 'PathFinderReverse' : 'PathFinder';
  const msgs = getGameLocale(locale, gameId);

  ctx.save();
  ctx.fillStyle = GAME_COLORS.surfaceLight;
  ctx.fillRect(0, 0, size.width, size.height);
  ctx.restore();

  const isMemorize = state === ExerciseState.MEMORIZE_STEP;
  let cueText = msgs.cues.watchPath;
  if (!isMemorize) {
    const recallText = round.reverseOrder
      ? getGameLocale(locale, 'PathFinderReverse').cues.tapReverseOrder
      : getGameLocale(locale, 'PathFinder').cues.tapSameOrder;
    cueText = `${recallText} (${renderState.inputCursor}/${round.expectedSequence.length})`;
  }

  drawCueBanner(
    ctx,
    size.width,
    cueText,
    GAME_COLORS.memory,
    layout.cueRect.y,
    layout.cueRect.height,
  );

  // Playfield Card
  drawRoundedRect(
    ctx,
    layout.playfieldRect.x,
    layout.playfieldRect.y,
    layout.playfieldRect.width,
    layout.playfieldRect.height,
    16,
    {
      fill: GAME_COLORS.cardBg,
      stroke: GAME_COLORS.cardBorder,
      lineWidth: 1.5,
    },
  );

  const positions = getScreenDotPositions(round.dots, layout);

  // Draw edges
  if (isMemorize) {
    const maxEdgeIdx = Math.min(
      renderState.revealedStep,
      round.presentedPath.length - 1,
    );
    for (let i = 0; i < maxEdgeIdx; i++) {
      const a = positions[round.presentedPath[i]];
      const b = positions[round.presentedPath[i + 1]];
      if (a && b) {
        drawDirectedSegment(
          ctx,
          a.cx,
          a.cy,
          b.cx,
          b.cy,
          GAME_COLORS.memory,
          layout.dotRadius,
        );
      }
    }
  } else {
    const edgeColor = renderState.silentFeedback
      ? GAME_COLORS.accent
      : GAME_COLORS.correct;
    for (let i = 0; i < renderState.userPath.length - 1; i++) {
      const a = positions[renderState.userPath[i]];
      const b = positions[renderState.userPath[i + 1]];
      if (a && b) {
        drawDirectedSegment(
          ctx,
          a.cx,
          a.cy,
          b.cx,
          b.cy,
          edgeColor,
          layout.dotRadius,
        );
      }
    }
  }

  // Determine active/highlighted dot during MEMORIZE_STEP
  const activeMemorizeDot =
    isMemorize && renderState.revealedStep < round.presentedPath.length
      ? round.presentedPath[renderState.revealedStep]
      : -1;

  // Draw dots
  for (const pos of positions) {
    const isMemorizeActive = pos.index === activeMemorizeDot;
    const isUserSelected = renderState.userPath.includes(pos.index);
    const isWrong =
      renderState.wrongDotIdx === pos.index && !renderState.silentFeedback;
    const isFocused = renderState.focusedDotIdx === pos.index;

    let fill: string = '#EAF3F8';
    let stroke: string = GAME_COLORS.accent;
    let lineWidth = 2;
    let textColor: string = GAME_COLORS.textPrimary;

    if (isMemorizeActive) {
      fill = GAME_COLORS.memory;
      stroke = GAME_COLORS.accent;
      lineWidth = 3;
      textColor = '#FFFFFF';
    } else if (isWrong) {
      fill = GAME_COLORS.errorBg;
      stroke = GAME_COLORS.error;
      lineWidth = 3;
      textColor = GAME_COLORS.error;
    } else if (!isMemorize && isUserSelected) {
      fill = renderState.silentFeedback
        ? GAME_COLORS.primary
        : GAME_COLORS.correctBg;
      stroke = renderState.silentFeedback
        ? GAME_COLORS.accent
        : GAME_COLORS.correct;
      lineWidth = 2.5;
    }

    ctx.save();
    if (isMemorizeActive) {
      ctx.beginPath();
      ctx.arc(pos.cx, pos.cy, layout.dotRadius + 6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(102, 187, 216, 0.25)';
      ctx.fill();
    } else if (isFocused) {
      ctx.beginPath();
      ctx.arc(pos.cx, pos.cy, layout.dotRadius + 5, 0, Math.PI * 2);
      ctx.strokeStyle = GAME_COLORS.accent;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(pos.cx, pos.cy, layout.dotRadius, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.font = `700 13px ${GAME_FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(getDotShortcutLabel(pos.index), pos.cx, pos.cy + 0.5);
    ctx.restore();

    if (isMemorize && isMemorizeActive) {
      drawBadge(
        ctx,
        pos.cx + layout.dotRadius * 0.72,
        pos.cy - layout.dotRadius * 0.72,
        String(renderState.revealedStep + 1),
        GAME_COLORS.accent,
        '#FFFFFF',
        10,
      );
    }
  }
}
