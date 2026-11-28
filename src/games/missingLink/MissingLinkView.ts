import type { Locale } from '../../config/types.ts';
import type { CanvasSize } from '../../engine/types.ts';
import {
  drawBadge,
  drawCardFrame,
  drawCueBanner,
  drawPolygon,
  drawRoundedRect,
} from '../shared/canvasDraw.ts';
import { GAME_COLORS, GAME_FONT_FAMILY } from '../shared/designSystem.ts';
import { getGameLocale, getLocaleMessages } from '../shared/localeHelpers.ts';
import type {
  MatrixCell,
  MissingLinkLayout,
  MissingLinkRound,
} from './MissingLinkModel.ts';

export interface MissingLinkRenderState {
  round: MissingLinkRound;
  layout: MissingLinkLayout;
  chosenOptionIdx: number | null;
  focusedOptionIdx: number | null;
  lastOutcome: 'none' | 'correct' | 'wrong';
  silentFeedback: boolean;
  assessmentPhase: 'practice' | 'test';
  practiceRemaining: number;
}

const LOCAL_LABELS: Record<Locale, { practice: string; test: string }> = {
  hu: { practice: 'Gyakorlás', test: 'Teszt' },
  en: { practice: 'Practice', test: 'Test' },
};

function drawMatrixCellContent(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  boxSize: number,
  cell: MatrixCell,
): void {
  const radius = boxSize * 0.34;
  const fillColor =
    cell.fill === 'solid'
      ? GAME_COLORS.accent
      : cell.fill === 'striped'
        ? GAME_COLORS.primary
        : 'transparent';
  const strokeColor = GAME_COLORS.textPrimary;

  // 1. Outer shape
  ctx.save();
  if (cell.shape === 'circle') {
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    if (cell.fill !== 'outline') {
      ctx.fillStyle = fillColor;
      ctx.fill();
    }
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 2;
    ctx.stroke();
  } else {
    const sides =
      cell.shape === 'triangle'
        ? 3
        : cell.shape === 'square' || cell.shape === 'diamond'
          ? 4
          : cell.shape === 'pentagon'
            ? 5
            : 6;
    const baseRot =
      cell.shape === 'square'
        ? -Math.PI / 4
        : cell.shape === 'diamond'
          ? 0
          : -Math.PI / 2;
    drawPolygon(ctx, cx, cy, radius, sides, baseRot, {
      fill: cell.fill !== 'outline' ? fillColor : undefined,
      stroke: strokeColor,
      lineWidth: 2,
    });
  }

  // Hatch lines for striped fill
  if (cell.fill === 'striped') {
    ctx.strokeStyle = GAME_COLORS.accent;
    ctx.lineWidth = 1.4;
    for (let offset = -radius * 0.55; offset <= radius * 0.55; offset += radius * 0.45) {
      ctx.beginPath();
      ctx.moveTo(cx - radius * 0.55, cy + offset);
      ctx.lineTo(cx + radius * 0.55, cy + offset);
      ctx.stroke();
    }
  }

  // 2. 6-bit spokeMask overlay
  if (cell.spokeMask !== 0) {
    const spokeLen = boxSize * 0.42;
    ctx.strokeStyle = GAME_COLORS.attention;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    for (let bit = 0; bit < 6; bit++) {
      if (((cell.spokeMask >>> bit) & 1) === 1) {
        const angle = -Math.PI / 2 + (bit * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(angle) * spokeLen, cy + Math.sin(angle) * spokeLen);
        ctx.stroke();
      }
    }
    ctx.beginPath();
    ctx.arc(cx, cy, 3, 0, Math.PI * 2);
    ctx.fillStyle = GAME_COLORS.attention;
    ctx.fill();
  }

  // 3. Directional rotation tick when active
  if (cell.rotationActive) {
    const angle = -Math.PI / 2 + (cell.rotation * Math.PI) / 2;
    const r0 = radius * 0.65;
    const r1 = radius * 1.15;
    ctx.strokeStyle = GAME_COLORS.error;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * r0, cy + Math.sin(angle) * r0);
    ctx.lineTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
    ctx.stroke();
  }

  // 4. Inner dots (1..3)
  if (cell.dots > 0) {
    const dotR = Math.max(2.2, boxSize * 0.055);
    const spacing = dotR * 2.6;
    const startX = cx - ((cell.dots - 1) * spacing) / 2;
    ctx.fillStyle =
      cell.fill === 'solid' ? '#FFFFFF' : GAME_COLORS.textPrimary;
    for (let i = 0; i < cell.dots; i++) {
      ctx.beginPath();
      ctx.arc(startX + i * spacing, cy, dotR, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

export function renderMissingLink(
  ctx: CanvasRenderingContext2D,
  size: CanvasSize,
  state: MissingLinkRenderState,
  locale: Locale,
): void {
  if (!ctx || size.width <= 0 || size.height <= 0) {
    return;
  }

  const msgs = getGameLocale(locale, 'MissingLink');
  const allMsgs = getLocaleMessages(locale);
  const badgePrefix =
    state.assessmentPhase === 'practice'
      ? `${LOCAL_LABELS[locale].practice}`
      : `${LOCAL_LABELS[locale].test}`;
  const cueText =
    state.assessmentPhase === 'practice'
      ? `${badgePrefix}: ${msgs.cues.completeMatrix}`
      : `${badgePrefix}: ${allMsgs.games.MissingLink.cues.completeMatrix}`;

  ctx.save();
  ctx.fillStyle = GAME_COLORS.surfaceLight;
  ctx.fillRect(0, 0, size.width, size.height);
  ctx.restore();

  drawCueBanner(
    ctx,
    size.width,
    cueText,
    GAME_COLORS.reasoning,
    state.layout.cueRect.y,
    state.layout.cueRect.height,
  );

  // 3x3 Raven Matrix
  drawRoundedRect(
    ctx,
    state.layout.matrixRect.x - 4,
    state.layout.matrixRect.y - 4,
    state.layout.matrixRect.width + 8,
    state.layout.matrixRect.height + 8,
    12,
    {
      fill: GAME_COLORS.cardBg,
      stroke: GAME_COLORS.cardBorder,
      lineWidth: 1.5,
    },
  );

  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const rect = state.layout.cellRects[r][c];
      const isMissing = r === 2 && c === 2;
      if (isMissing) {
        ctx.save();
        ctx.setLineDash([5, 4]);
        drawRoundedRect(ctx, rect.x, rect.y, rect.width, rect.height, 8, {
          fill: GAME_COLORS.reasoningBg,
          stroke: GAME_COLORS.accent,
          lineWidth: 2,
        });
        ctx.restore();

        ctx.save();
        ctx.fillStyle = GAME_COLORS.accent;
        ctx.font = `700 ${Math.round(rect.width * 0.42)}px ${GAME_FONT_FAMILY}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', rect.x + rect.width / 2, rect.y + rect.height / 2 + 1);
        ctx.restore();
      } else {
        drawRoundedRect(ctx, rect.x, rect.y, rect.width, rect.height, 8, {
          fill: '#F8FAFC',
          stroke: GAME_COLORS.cardBorder,
          lineWidth: 1,
        });
        drawMatrixCellContent(
          ctx,
          rect.x + rect.width / 2,
          rect.y + rect.height / 2,
          Math.min(rect.width, rect.height),
          state.round.cells[r][c],
        );
      }
    }
  }

  // 2x4 Options Grid
  for (let i = 0; i < state.round.options.length; i++) {
    const rect = state.layout.optionRects[i];
    if (!rect) continue;
    const isChosen = state.chosenOptionIdx === i;
    const isFocused = state.focusedOptionIdx === i;

    drawCardFrame(ctx, rect, {
      selected: isFocused,
      feedback: isChosen ? state.lastOutcome : 'none',
      silentFeedback: state.silentFeedback,
      radius: 10,
    });

    drawMatrixCellContent(
      ctx,
      rect.x + rect.width / 2,
      rect.y + rect.height / 2 + 2,
      Math.min(rect.width - 12, rect.height - 12),
      state.round.options[i],
    );

    drawBadge(
      ctx,
      rect.x + 12,
      rect.y + 12,
      String(i + 1),
      GAME_COLORS.textPrimary,
      '#FFFFFF',
      8.5,
    );
  }
}
