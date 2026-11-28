import type { Locale } from '../../config/types.ts';
import type { CanvasSize } from '../../engine/types.ts';
import {
  drawBadge,
  drawCueBanner,
  drawPolygon,
  drawRoundedRect,
} from '../shared/canvasDraw.ts';
import { GAME_COLORS, GAME_FONT_FAMILY } from '../shared/designSystem.ts';
import { getGameLocale } from '../shared/localeHelpers.ts';
import {
  getCandidateCenter,
  type RotatorLayout,
  type RotatorRound,
  type RotatorSwapAnimation,
} from './RotatorModel.ts';

export interface RotatorRenderState {
  round: RotatorRound;
  layout: RotatorLayout;
  orbitPhase: number;
  activeSwap: RotatorSwapAnimation | null;
  chosenCandidateId: number | null;
  focusedCandidateIdx: number | null;
  lastOutcome: 'none' | 'correct' | 'wrong';
  silentFeedback: boolean;
  colorblind: boolean;
}

const MATRIX_CELL_COLORS = [
  GAME_COLORS.mutedCell,
  GAME_COLORS.palette[0], // Cyan
  GAME_COLORS.palette[1], // Amber
  GAME_COLORS.palette[2], // Emerald
  GAME_COLORS.palette[3], // Rose
];

function drawColorblindCellGlyph(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  val: number,
): void {
  const r = size * 0.28;
  switch (val) {
    case 1:
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      break;
    case 2:
      drawPolygon(ctx, cx, cy, r + 1, 3, -Math.PI / 2, { fill: '#FFFFFF' });
      break;
    case 3:
      drawPolygon(ctx, cx, cy, r + 1, 4, Math.PI / 4, { fill: '#FFFFFF' });
      break;
    case 4:
      drawPolygon(ctx, cx, cy, r + 1, 4, 0, { fill: '#FFFFFF' });
      break;
  }
}

function drawMatrixCard(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  cardSize: number,
  angleRad: number,
  grid: readonly number[],
  gridSize: number,
  options: {
    borderColor: string;
    borderWidth: number;
    fillColor: string;
    colorblind: boolean;
    label?: string;
  },
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angleRad);

  const half = cardSize / 2;
  drawRoundedRect(ctx, -half, -half, cardSize, cardSize, 10, {
    fill: options.fillColor,
    stroke: options.borderColor,
    lineWidth: options.borderWidth,
  });

  const pad = Math.max(6, Math.round(cardSize * 0.12));
  const gap = 3;
  const innerSize = cardSize - pad * 2;
  const cellSize = (innerSize - gap * (gridSize - 1)) / gridSize;
  const start = -innerSize / 2;

  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      const val = grid[r * gridSize + c];
      const cellX = start + c * (cellSize + gap);
      const cellY = start + r * (cellSize + gap);
      drawRoundedRect(ctx, cellX, cellY, cellSize, cellSize, 3, {
        fill: MATRIX_CELL_COLORS[val] ?? GAME_COLORS.mutedCell,
      });
      if (options.colorblind && val > 0) {
        drawColorblindCellGlyph(
          ctx,
          cellX + cellSize / 2,
          cellY + cellSize / 2,
          cellSize,
          val,
        );
      }
    }
  }

  ctx.restore();

  if (options.label) {
    drawBadge(
      ctx,
      cx - cardSize / 2 + 4,
      cy - cardSize / 2 + 4,
      options.label,
      GAME_COLORS.textPrimary,
      '#FFFFFF',
      9,
    );
  }
}

export function renderRotator(
  ctx: CanvasRenderingContext2D,
  size: CanvasSize,
  state: RotatorRenderState,
  locale: Locale,
): void {
  if (!ctx || size.width <= 0 || size.height <= 0) {
    return;
  }

  const msgs = getGameLocale(locale, 'Rotator');
  const { round, layout } = state;

  ctx.save();
  ctx.fillStyle = GAME_COLORS.surfaceLight;
  ctx.fillRect(0, 0, size.width, size.height);
  ctx.restore();

  drawCueBanner(
    ctx,
    size.width,
    msgs.cues.findMatchingMatrix,
    GAME_COLORS.reasoning,
    layout.cueRect.y,
    layout.cueRect.height,
  );

  // Reference Matrix Card
  drawMatrixCard(
    ctx,
    layout.referenceCenter.x,
    layout.referenceCenter.y,
    layout.referenceCardSize,
    0,
    round.referenceGrid,
    round.gridSize,
    {
      borderColor: GAME_COLORS.reasoning,
      borderWidth: 2.5,
      fillColor: GAME_COLORS.cardBg,
      colorblind: state.colorblind,
    },
  );

  // Candidate Arena Background
  drawRoundedRect(
    ctx,
    layout.arenaRect.x,
    layout.arenaRect.y,
    layout.arenaRect.width,
    layout.arenaRect.height,
    14,
    {
      fill: '#EDF3F8',
      stroke: GAME_COLORS.cardBorder,
      lineWidth: 1.5,
    },
  );

  // Orbit guide track (subtle)
  if (round.orbitType === 'circle') {
    const rx = Math.max(
      36,
      layout.arenaRect.width / 2 - layout.cardSize * 0.72,
    );
    const ry = Math.max(
      36,
      layout.arenaRect.height / 2 - layout.cardSize * 0.72,
    );
    ctx.save();
    ctx.strokeStyle = 'rgba(83, 117, 151, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.ellipse(
      layout.arenaRect.x + layout.arenaRect.width / 2,
      layout.arenaRect.y + layout.arenaRect.height / 2,
      rx,
      ry,
      0,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
    ctx.restore();
  }

  // Render Candidates
  for (let i = 0; i < round.candidates.length; i++) {
    const candidate = round.candidates[i];
    const center = getCandidateCenter(
      i,
      round,
      state.orbitPhase,
      state.activeSwap,
      layout,
    );

    const isChosen = state.chosenCandidateId === candidate.id;
    const isFocused = state.focusedCandidateIdx === i;

    let borderColor: string = GAME_COLORS.cardBorder;
    let borderWidth = 1.8;
    let fillColor: string = GAME_COLORS.cardBg;

    if (isFocused) {
      borderColor = GAME_COLORS.accent;
      borderWidth = 2.5;
    }

    if (isChosen) {
      if (state.silentFeedback) {
        borderColor = GAME_COLORS.accent;
        borderWidth = 3;
      } else if (state.lastOutcome === 'correct') {
        borderColor = GAME_COLORS.correct;
        fillColor = GAME_COLORS.correctBg;
        borderWidth = 3;
      } else if (state.lastOutcome === 'wrong') {
        borderColor = GAME_COLORS.error;
        fillColor = GAME_COLORS.errorBg;
        borderWidth = 3;
      }
    }

    drawMatrixCard(
      ctx,
      center.x,
      center.y,
      layout.cardSize,
      candidate.selfAngle,
      candidate.grid,
      round.gridSize,
      {
        borderColor,
        borderWidth,
        fillColor,
        colorblind: state.colorblind,
        label: String(candidate.id + 1),
      },
    );
  }

  ctx.save();
  ctx.font = `500 10px ${GAME_FONT_FAMILY}`;
  ctx.fillStyle = GAME_COLORS.textMuted;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText(
    `1–${round.candidates.length}`,
    layout.arenaRect.x + layout.arenaRect.width - 10,
    layout.arenaRect.y + layout.arenaRect.height - 6,
  );
  ctx.restore();
}
