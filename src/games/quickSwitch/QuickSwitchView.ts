import type { QuickSwitchRule } from '../../config/gameConfigs/quickSwitch.ts';
import type { Locale } from '../../config/types.ts';
import type { CanvasSize } from '../../engine/types.ts';
import {
  drawArrow,
  drawCueBanner,
  drawPolygon,
  drawRoundedRect,
  drawStar,
} from '../shared/canvasDraw.ts';
import { GAME_COLORS, GAME_FONT_FAMILY } from '../shared/designSystem.ts';
import { formatTemplate, getGameLocale } from '../shared/localeHelpers.ts';
import {
  QUICK_SWITCH_COLORS,
  QUICK_SWITCH_SHAPE_SIDES,
  QUICK_SWITCH_SIZES,
  QUICK_SWITCH_SYMBOLS,
  getQuickSwitchCellRect,
  type QuickSwitchLayout,
  type QuickSwitchRound,
  type QuickSwitchTarget,
} from './QuickSwitchModel.ts';

export interface QuickSwitchRenderState {
  round: QuickSwitchRound;
  layout: QuickSwitchLayout;
  nextStep: number;
  wrongCellKey: number | null;
  focusedCell: { row: number; col: number } | null;
  colorblind: boolean;
  stageBadge?: string;
}

export function getQuickSwitchRuleLabel(
  locale: Locale,
  rule: QuickSwitchRule,
): string {
  const cues = getGameLocale(locale, 'QuickSwitch').cues;
  switch (rule) {
    case 'Number':
      return cues.ruleNumbers;
    case 'Letter':
      return cues.ruleLetters;
    case 'Color':
      return cues.ruleColors;
    case 'Symbol':
      return cues.ruleSymbols;
    case 'Shape':
      return cues.ruleShapes;
    case 'Rotation':
      return cues.ruleRotation;
    case 'Size':
      return cues.ruleSize;
  }
}

function drawTargetToken(
  ctx: CanvasRenderingContext2D,
  target: QuickSwitchTarget,
  cx: number,
  cy: number,
  cellSize: number,
  completed: boolean,
  colorblind: boolean,
): void {
  const radius = cellSize * 0.36;
  ctx.save();
  if (completed) {
    ctx.globalAlpha = 0.45;
  }

  switch (target.rule) {
    case 'Number':
    case 'Letter': {
      ctx.fillStyle = completed ? GAME_COLORS.correct : GAME_COLORS.textPrimary;
      ctx.font = `700 ${Math.max(12, Math.round(cellSize * 0.44))}px ${GAME_FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(target.displayLabel, cx, cy + 1);
      break;
    }
    case 'Color': {
      const idx = target.valueIndex % QUICK_SWITCH_COLORS.length;
      const color = QUICK_SWITCH_COLORS[idx];
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.85, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = GAME_COLORS.textPrimary;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      if (colorblind) {
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `700 ${Math.max(9, Math.round(cellSize * 0.28))}px ${GAME_FONT_FAMILY}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(idx + 1), cx, cy + 0.5);
      }
      break;
    }
    case 'Symbol': {
      const idx = target.valueIndex % QUICK_SWITCH_SYMBOLS.length;
      if (idx === 0) {
        drawStar(ctx, cx, cy, radius * 0.9, radius * 0.42, 5, -Math.PI / 2, {
          fill: GAME_COLORS.attention,
          stroke: GAME_COLORS.textPrimary,
          lineWidth: 1.2,
        });
      } else {
        ctx.fillStyle = GAME_COLORS.attention;
        ctx.font = `700 ${Math.max(13, Math.round(cellSize * 0.48))}px ${GAME_FONT_FAMILY}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(QUICK_SWITCH_SYMBOLS[idx], cx, cy + 1);
      }
      break;
    }
    case 'Shape': {
      const sides =
        QUICK_SWITCH_SHAPE_SIDES[
          target.valueIndex % QUICK_SWITCH_SHAPE_SIDES.length
        ];
      drawPolygon(ctx, cx, cy, radius * 0.88, sides, -Math.PI / 2, {
        fill: GAME_COLORS.memoryBg,
        stroke: GAME_COLORS.accent,
        lineWidth: 2,
      });
      break;
    }
    case 'Rotation': {
      const angle = -Math.PI / 2 + (target.valueIndex * Math.PI) / 4;
      drawArrow(ctx, cx, cy, cellSize * 0.66, angle, GAME_COLORS.accent, 2.8);
      break;
    }
    case 'Size': {
      const scale =
        QUICK_SWITCH_SIZES[target.valueIndex % QUICK_SWITCH_SIZES.length];
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(4, radius * scale), 0, Math.PI * 2);
      ctx.fillStyle = GAME_COLORS.speed;
      ctx.fill();
      ctx.strokeStyle = GAME_COLORS.textPrimary;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}

export function renderQuickSwitch(
  ctx: CanvasRenderingContext2D,
  size: CanvasSize,
  state: QuickSwitchRenderState,
  locale: Locale,
): void {
  if (!ctx || size.width <= 0 || size.height <= 0) {
    return;
  }

  const cues = getGameLocale(locale, 'QuickSwitch').cues;
  const activeRule =
    state.round.targets[state.nextStep]?.rule ?? state.round.ruleCycle[0];
  const activeRuleLabel = getQuickSwitchRuleLabel(locale, activeRule);
  const baseCue = formatTemplate(cues.nextTargetCue, { rule: activeRuleLabel });
  const cueText = state.stageBadge
    ? `${state.stageBadge} • ${baseCue}`
    : baseCue;

  ctx.save();
  ctx.fillStyle = GAME_COLORS.surfaceLight;
  ctx.fillRect(0, 0, size.width, size.height);
  ctx.restore();

  drawCueBanner(
    ctx,
    size.width,
    cueText,
    GAME_COLORS.attention,
    state.layout.cueRect.y,
    state.layout.cueRect.height,
  );

  // Rule cycle chips strip
  const strip = state.layout.cycleStripRect;
  drawRoundedRect(ctx, strip.x, strip.y, strip.width, strip.height, 8, {
    fill: GAME_COLORS.cardBg,
    stroke: GAME_COLORS.cardBorder,
    lineWidth: 1,
  });
  const cycleText = state.round.ruleCycle
    .map((r) => getQuickSwitchRuleLabel(locale, r))
    .join(' → ');
  ctx.save();
  ctx.fillStyle = GAME_COLORS.textSecondary;
  ctx.font = `600 11px ${GAME_FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    cycleText,
    strip.x + strip.width / 2,
    strip.y + strip.height / 2 + 0.5,
    strip.width - 12,
  );
  ctx.restore();

  // Grid cells
  const { gridRows, gridCols } = state.round;
  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < gridCols; c++) {
      const rect = getQuickSwitchCellRect(state.layout, r, c);
      const cellKey = r * gridCols + c;
      const targetIdx = state.round.cellToTargetIndex.get(cellKey);
      const isCompleted = targetIdx !== undefined && targetIdx < state.nextStep;
      const isWrong = state.wrongCellKey === cellKey;
      const isFocused =
        state.focusedCell !== null &&
        state.focusedCell.row === r &&
        state.focusedCell.col === c;

      let fill: string = GAME_COLORS.cardBg;
      let stroke: string = GAME_COLORS.cardBorder;
      let lineWidth = 1;

      if (isCompleted) {
        fill = GAME_COLORS.correctBg;
        stroke = GAME_COLORS.correct;
        lineWidth = 2;
      } else if (isWrong) {
        fill = GAME_COLORS.errorBg;
        stroke = GAME_COLORS.error;
        lineWidth = 2.5;
      } else if (isFocused) {
        stroke = GAME_COLORS.accent;
        lineWidth = 2.2;
      }

      drawRoundedRect(
        ctx,
        rect.x + 2,
        rect.y + 2,
        rect.width - 4,
        rect.height - 4,
        8,
        { fill, stroke, lineWidth },
      );

      if (targetIdx !== undefined) {
        drawTargetToken(
          ctx,
          state.round.targets[targetIdx],
          rect.x + rect.width / 2,
          rect.y + rect.height / 2,
          state.layout.cellSize,
          isCompleted,
          state.colorblind,
        );
      }
    }
  }

  // Trail lines connecting completed targets
  if (state.nextStep >= 2) {
    ctx.save();
    ctx.strokeStyle = GAME_COLORS.accent;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    for (let i = 0; i < state.nextStep; i++) {
      const t = state.round.targets[i];
      const rect = getQuickSwitchCellRect(state.layout, t.row, t.col);
      const cx = rect.x + rect.width / 2;
      const cy = rect.y + rect.height / 2;
      if (i === 0) ctx.moveTo(cx, cy);
      else ctx.lineTo(cx, cy);
    }
    ctx.stroke();
    ctx.restore();
  }
}
