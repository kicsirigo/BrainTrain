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
  drawRoundedRect,
} from '../shared/canvasDraw.ts';
import { GAME_COLORS, GAME_FONT_FAMILY } from '../shared/designSystem.ts';
import { lerp } from '../shared/geometry.ts';
import { formatTemplate, getGameLocale } from '../shared/localeHelpers.ts';
import type {
  WordMemoBoxCycle,
  WordMemoBoxLayout,
} from './WordMemoBoxModel.ts';

export interface WordMemoBoxRenderState {
  cycle: WordMemoBoxCycle;
  layout: WordMemoBoxLayout;
  state: ExerciseStateId;
  wordIdx: number;
  stepProgress: number; // 0..1
  probeIdx: number;
  chosenAnswer: boolean | null;
  focusedButton: 'yes' | 'no' | null;
  lastOutcome: 'none' | 'correct' | 'wrong';
}

export function renderWordMemoBox(
  ctx: CanvasRenderingContext2D,
  size: CanvasSize,
  state: WordMemoBoxRenderState,
  locale: Locale,
): void {
  if (!ctx || size.width <= 0 || size.height <= 0) {
    return;
  }

  const msgs = getGameLocale(locale, 'WordMemoBox');
  const { cycle, layout } = state;
  const isMemorize = state.state === ExerciseState.MEMORIZE_STEP;

  ctx.save();
  ctx.fillStyle = GAME_COLORS.surfaceLight;
  ctx.fillRect(0, 0, size.width, size.height);
  ctx.restore();

  const activeProbe = cycle.probes[state.probeIdx];
  const cueText = isMemorize
    ? `${msgs.cues.watchWords} (${Math.min(state.wordIdx + 1, cycle.enteringWords.length)}/${cycle.enteringWords.length})`
    : activeProbe
      ? formatTemplate(msgs.cues.probeQuestion, { word: activeProbe.word })
      : msgs.cues.watchWords;

  drawCueBanner(
    ctx,
    size.width,
    cueText,
    GAME_COLORS.memory,
    layout.cueRect.y,
    layout.cueRect.height,
  );

  // Stage container
  drawRoundedRect(
    ctx,
    layout.stageRect.x,
    layout.stageRect.y,
    layout.stageRect.width,
    layout.stageRect.height,
    14,
    {
      fill: GAME_COLORS.cardBg,
      stroke: GAME_COLORS.cardBorder,
      lineWidth: 1.5,
    },
  );

  // Closed Memory Box
  drawRoundedRect(
    ctx,
    layout.boxRect.x,
    layout.boxRect.y,
    layout.boxRect.width,
    layout.boxRect.height,
    12,
    {
      fill: GAME_COLORS.surfaceDark,
      stroke: GAME_COLORS.memory,
      lineWidth: 2,
    },
  );
  drawRoundedRect(
    ctx,
    layout.boxRect.x - 4,
    layout.boxRect.y - 4,
    layout.boxRect.width + 8,
    16,
    6,
    {
      fill: GAME_COLORS.memory,
      stroke: GAME_COLORS.accent,
      lineWidth: 1.2,
    },
  );

  if (isMemorize) {
    const word = cycle.enteringWords[state.wordIdx];
    if (word) {
      const t = Math.max(0, Math.min(1, state.stepProgress));
      const slideT = Math.min(1, t / 0.65);
      const pillW = Math.min(layout.stageRect.width - 40, 200);
      const pillH = 44;
      const startY = layout.stageRect.y + 22;
      const endY = layout.boxRect.y - pillH * 0.35;
      const curY = lerp(startY, endY, slideT);
      const pillX = layout.stageRect.x + (layout.stageRect.width - pillW) / 2;

      drawRoundedRect(ctx, pillX, curY, pillW, pillH, 10, {
        fill: GAME_COLORS.memoryBg,
        stroke: GAME_COLORS.accent,
        lineWidth: 2,
      });
      ctx.save();
      ctx.fillStyle = GAME_COLORS.textPrimary;
      ctx.font = `700 20px ${GAME_FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(word, pillX + pillW / 2, curY + pillH / 2 + 1, pillW - 16);
      ctx.restore();
    }
  } else if (activeProbe) {
    // Show queried word cleanly above the box
    const pillW = Math.min(layout.stageRect.width - 36, 220);
    const pillH = 50;
    const pillX = layout.stageRect.x + (layout.stageRect.width - pillW) / 2;
    const pillY = layout.stageRect.y + 26;

    drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 12, {
      fill: GAME_COLORS.memoryBg,
      stroke: GAME_COLORS.memory,
      lineWidth: 2,
    });
    ctx.save();
    ctx.fillStyle = GAME_COLORS.textPrimary;
    ctx.font = `700 22px ${GAME_FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      activeProbe.word,
      pillX + pillW / 2,
      pillY + pillH / 2 + 1,
      pillW - 18,
    );
    ctx.restore();

    if (cycle.probes.length > 1) {
      drawBadge(
        ctx,
        layout.stageRect.x + layout.stageRect.width - 24,
        layout.stageRect.y + 20,
        `${state.probeIdx + 1}/${cycle.probes.length}`,
        GAME_COLORS.memory,
        '#FFFFFF',
        14,
      );
    }

    // Yes / No buttons
    drawCardFrame(ctx, layout.yesRect, {
      selected: state.focusedButton === 'yes',
      feedback: state.chosenAnswer === true ? state.lastOutcome : 'none',
      radius: 12,
    });
    drawCardFrame(ctx, layout.noRect, {
      selected: state.focusedButton === 'no',
      feedback: state.chosenAnswer === false ? state.lastOutcome : 'none',
      radius: 12,
    });

    ctx.save();
    ctx.fillStyle = GAME_COLORS.textPrimary;
    ctx.font = `700 17px ${GAME_FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      msgs.cues.yesButton,
      layout.yesRect.x + layout.yesRect.width / 2,
      layout.yesRect.y + layout.yesRect.height / 2 + 1,
    );
    ctx.fillText(
      msgs.cues.noButton,
      layout.noRect.x + layout.noRect.width / 2,
      layout.noRect.y + layout.noRect.height / 2 + 1,
    );
    ctx.restore();
  }
}
