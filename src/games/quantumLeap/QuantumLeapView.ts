import type { Locale } from '../../config/types.ts';
import type { CanvasSize } from '../../engine/types.ts';
import {
  drawArrow,
  drawCueBanner,
  drawHazardIcon,
  drawPolygon,
  drawRoundedRect,
} from '../shared/canvasDraw.ts';
import { GAME_COLORS, GAME_FONT_FAMILY } from '../shared/designSystem.ts';
import { getGameLocale } from '../shared/localeHelpers.ts';
import {
  ALL_JUMP_DIRECTIONS,
  directionToAngleRad,
  directionToDeltaCol,
  type JumpDirection,
  type QuantumLeapLayout,
  type QuantumLeapRound,
  type QuantumLeapRow,
} from './QuantumLeapModel.ts';

export interface QuantumLeapRenderState {
  gridCols: number;
  visibleRows: number;
  playerCol: number;
  rows: readonly QuantumLeapRow[];
  round: QuantumLeapRound;
  layout: QuantumLeapLayout;
  scrollProgress: number; // 0 = resting, 1..0 = scrolling down after jump
  lastOutcome: 'none' | 'correct' | 'wrong';
  chosenDirection: JumpDirection | null;
  silentFeedback: boolean;
  colorblind: boolean;
}

function drawColorblindShapeMarker(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  colorIndex: number,
  color: string,
): void {
  const r = 4;
  switch (colorIndex % 4) {
    case 0:
      ctx.save();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    case 1:
      drawPolygon(ctx, cx, cy, r + 0.5, 3, -Math.PI / 2, { fill: color });
      break;
    case 2:
      drawPolygon(ctx, cx, cy, r + 0.5, 4, Math.PI / 4, { fill: color });
      break;
    default:
      drawPolygon(ctx, cx, cy, r + 0.5, 4, 0, { fill: color });
      break;
  }
}

export function renderQuantumLeap(
  ctx: CanvasRenderingContext2D,
  size: CanvasSize,
  state: QuantumLeapRenderState,
  locale: Locale,
): void {
  if (!ctx || size.width <= 0 || size.height <= 0) {
    return;
  }

  const msgs = getGameLocale(locale, 'QuantumLeap');
  const { layout, round, gridCols, visibleRows, playerCol } = state;

  // Background
  ctx.save();
  ctx.fillStyle = GAME_COLORS.surfaceLight;
  ctx.fillRect(0, 0, size.width, size.height);
  ctx.restore();

  // Top Cue Banner
  const cueText = round.colorFilterMode
    ? msgs.cues.matchColorCue
    : msgs.cues.matchCenterCue;
  drawCueBanner(
    ctx,
    size.width,
    cueText,
    round.colorFilterMode ? round.playerColor : GAME_COLORS.attention,
    layout.cueRect.y,
    layout.cueRect.height,
  );

  // Flanker Stimulus Card
  drawRoundedRect(
    ctx,
    layout.stimulusRect.x,
    layout.stimulusRect.y,
    layout.stimulusRect.width,
    layout.stimulusRect.height,
    12,
    {
      fill: GAME_COLORS.cardBg,
      stroke: GAME_COLORS.cardBorder,
      lineWidth: 1.5,
    },
  );

  const arrowCount = round.arrows.length;
  const maxSpan = layout.stimulusRect.width - 28;
  const arrowSpacing = Math.min(44, maxSpan / Math.max(1, arrowCount));
  const startX =
    layout.stimulusRect.x +
    layout.stimulusRect.width / 2 -
    ((arrowCount - 1) * arrowSpacing) / 2;
  const arrowCy = layout.stimulusRect.y + layout.stimulusRect.height / 2;

  for (let i = 0; i < arrowCount; i++) {
    const arrow = round.arrows[i];
    const ax = startX + i * arrowSpacing;
    const isCenter = !round.colorFilterMode && i === round.targetArrowIndex;

    if (isCenter && arrowCount > 1) {
      drawRoundedRect(ctx, ax - 17, arrowCy - 19, 34, 38, 8, {
        fill: GAME_COLORS.attentionBg,
        stroke: GAME_COLORS.attention,
        lineWidth: 1.5,
      });
    }

    drawArrow(
      ctx,
      ax,
      arrowCy,
      Math.min(28, arrowSpacing * 0.72),
      directionToAngleRad(arrow.direction),
      arrow.color,
      3.4,
    );

    if (round.colorFilterMode && state.colorblind) {
      drawColorblindShapeMarker(
        ctx,
        ax,
        arrowCy + 19,
        arrow.colorIndex,
        arrow.color,
      );
    }
  }

  // 5x6 Platformer Grid
  drawRoundedRect(
    ctx,
    layout.gridRect.x,
    layout.gridRect.y,
    layout.gridRect.width,
    layout.gridRect.height,
    14,
    {
      fill: '#EBF2F7',
      stroke: GAME_COLORS.cardBorder,
      lineWidth: 1.5,
    },
  );

  ctx.save();
  ctx.beginPath();
  ctx.rect(
    layout.gridRect.x + 2,
    layout.gridRect.y + 2,
    layout.gridRect.width - 4,
    layout.gridRect.height - 4,
  );
  ctx.clip();

  const playerRow = visibleRows - 2;
  const nextRow = playerRow - 1;
  const scrollOffsetPx = state.scrollProgress * layout.cellHeight;

  for (let r = 0; r < state.rows.length; r++) {
    const rowData = state.rows[r];
    const visualRow = r - 1; // rows[0] is buffer row above visible top
    const cellTop =
      layout.gridRect.y + visualRow * layout.cellHeight + scrollOffsetPx;
    if (
      cellTop + layout.cellHeight < layout.gridRect.y ||
      cellTop > layout.gridRect.y + layout.gridRect.height
    ) {
      continue;
    }

    const isCandidateRow = visualRow === nextRow && state.scrollProgress === 0;

    for (let c = 0; c < gridCols; c++) {
      const cellX = layout.gridRect.x + c * layout.cellWidth + 4;
      const cellY = cellTop + 4;
      const cellW = layout.cellWidth - 8;
      const cellH = layout.cellHeight - 8;
      const isTrap = rowData.traps[c] === true;
      const isValidCandidate =
        isCandidateRow && Math.abs(c - playerCol) <= 1;

      let fill: string = GAME_COLORS.cardBg;
      let stroke: string = GAME_COLORS.cardBorder;
      let lineWidth = 1;

      if (isTrap) {
        fill = GAME_COLORS.errorBg;
        stroke = GAME_COLORS.error;
        lineWidth = 1.5;
      } else if (isValidCandidate) {
        fill = '#F0FAFD';
        stroke = GAME_COLORS.primary;
        lineWidth = 2;
      }

      drawRoundedRect(ctx, cellX, cellY, cellW, cellH, 8, {
        fill,
        stroke,
        lineWidth,
      });

      if (isTrap) {
        drawHazardIcon(
          ctx,
          cellX + cellW / 2,
          cellY + cellH / 2,
          Math.min(cellW, cellH) * 0.56,
        );
      }
    }
  }

  // Player Avatar
  const playerCx =
    layout.gridRect.x + playerCol * layout.cellWidth + layout.cellWidth / 2;
  const playerCy =
    layout.gridRect.y + playerRow * layout.cellHeight + layout.cellHeight / 2;
  const avatarR = Math.min(layout.cellWidth, layout.cellHeight) * 0.34;

  let ringColor: string = round.playerColor;
  if (!state.silentFeedback) {
    if (state.lastOutcome === 'correct') {
      ringColor = GAME_COLORS.correct;
    } else if (state.lastOutcome === 'wrong') {
      ringColor = GAME_COLORS.error;
    }
  }

  ctx.beginPath();
  ctx.arc(playerCx, playerCy, avatarR + 3, 0, Math.PI * 2);
  ctx.fillStyle = ringColor;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(playerCx, playerCy, avatarR, 0, Math.PI * 2);
  ctx.fillStyle = round.playerColor;
  ctx.fill();

  drawArrow(
    ctx,
    playerCx,
    playerCy,
    avatarR * 1.15,
    -Math.PI / 2,
    '#FFFFFF',
    2.6,
  );

  if (round.colorFilterMode && state.colorblind) {
    drawColorblindShapeMarker(
      ctx,
      playerCx,
      playerCy + avatarR + 6,
      round.playerColorIndex,
      round.playerColor,
    );
  }

  ctx.restore();

  // Bottom 3 Directional Buttons
  const labels: Record<JumpDirection, string> = {
    'up-left': msgs.cues.jumpLeft,
    up: msgs.cues.jumpUp,
    'up-right': msgs.cues.jumpRight,
  };

  for (const dir of ALL_JUMP_DIRECTIONS) {
    const rect = layout.buttonRects[dir];
    const targetCol = playerCol + directionToDeltaCol(dir);
    const inBounds = targetCol >= 0 && targetCol < gridCols;
    const isChosen = state.chosenDirection === dir;

    let fill: string = inBounds ? GAME_COLORS.cardBg : '#EDF2F7';
    let stroke: string = inBounds ? GAME_COLORS.accent : GAME_COLORS.cardBorder;
    let lineWidth = inBounds ? 2 : 1;

    if (isChosen && !state.silentFeedback) {
      if (state.lastOutcome === 'correct') {
        fill = GAME_COLORS.correctBg;
        stroke = GAME_COLORS.correct;
        lineWidth = 3;
      } else if (state.lastOutcome === 'wrong') {
        fill = GAME_COLORS.errorBg;
        stroke = GAME_COLORS.error;
        lineWidth = 3;
      }
    }

    drawRoundedRect(ctx, rect.x, rect.y, rect.width, rect.height, 12, {
      fill,
      stroke,
      lineWidth,
    });

    drawArrow(
      ctx,
      rect.x + rect.width / 2,
      rect.y + rect.height * 0.36,
      Math.min(20, rect.height * 0.36),
      directionToAngleRad(dir),
      inBounds ? GAME_COLORS.accent : GAME_COLORS.textMuted,
      2.6,
    );

    ctx.save();
    ctx.fillStyle = inBounds ? GAME_COLORS.textPrimary : GAME_COLORS.textMuted;
    ctx.font = `600 11px ${GAME_FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      labels[dir],
      rect.x + rect.width / 2,
      rect.y + rect.height * 0.76,
      rect.width - 8,
    );
    ctx.restore();
  }
}
