import type { Locale } from '../../config/types.ts';
import {
  ExerciseState,
  type AssessmentPhase,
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
import { getGameLocale } from '../shared/localeHelpers.ts';
import {
  getWordSymbolDef,
  type WordSymbolId,
  type WordSymbolItem,
  type WordSymbolMemoryLayout,
  type WordSymbolMemorySession,
} from './WordSymbolMemoryModel.ts';

export interface WordSymbolMemoryRenderState {
  session: WordSymbolMemorySession;
  layout: WordSymbolMemoryLayout;
  state: ExerciseStateId;
  assessmentPhase: AssessmentPhase;
  studyIdx: number;
  probeIdx: number;
  chosenAnswer: boolean | null;
  focusedButton: 'yes' | 'no' | null;
  lastOutcome: 'none' | 'correct' | 'wrong';
  silentFeedback: boolean;
}

const PHASE_BADGE_LABELS: Record<Locale, { practice: string; test: string }> = {
  hu: { practice: 'Gyakorlás', test: 'Teszt' },
  en: { practice: 'Practice', test: 'Test' },
};

export function drawWordSymbolGlyph(
  ctx: CanvasRenderingContext2D,
  symbolId: WordSymbolId,
  cx: number,
  cy: number,
  size: number,
  overrideColor?: string,
): void {
  if (!ctx || size <= 0) {
    return;
  }
  const def = getWordSymbolDef(symbolId);
  const color = overrideColor ?? def.color;
  const r = size * 0.38;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(2.2, size * 0.055);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (symbolId) {
    case 'circle-ring': {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'triangle-up':
      drawPolygon(ctx, cx, cy + r * 0.1, r, 3, -Math.PI / 2, {
        fill: color,
      });
      break;
    case 'triangle-down':
      drawPolygon(ctx, cx, cy - r * 0.1, r, 3, Math.PI / 2, {
        stroke: color,
        lineWidth: ctx.lineWidth,
      });
      break;
    case 'square-frame':
      drawRoundedRect(ctx, cx - r, cy - r, r * 2, r * 2, 6, {
        stroke: color,
        lineWidth: ctx.lineWidth,
      });
      drawRoundedRect(
        ctx,
        cx - r * 0.45,
        cy - r * 0.45,
        r * 0.9,
        r * 0.9,
        3,
        { fill: color },
      );
      break;
    case 'diamond':
      drawPolygon(ctx, cx, cy, r * 1.05, 4, 0, { fill: color });
      break;
    case 'pentagon':
      drawPolygon(ctx, cx, cy, r, 5, -Math.PI / 2, {
        stroke: color,
        lineWidth: ctx.lineWidth,
      });
      break;
    case 'hexagon':
      drawPolygon(ctx, cx, cy, r, 6, 0, { fill: color });
      break;
    case 'star-5':
      drawStar(ctx, cx, cy, r * 1.05, r * 0.45, 5, -Math.PI / 2, {
        fill: color,
      });
      break;
    case 'star-6':
      drawStar(ctx, cx, cy, r * 1.05, r * 0.55, 6, -Math.PI / 2, {
        stroke: color,
        lineWidth: ctx.lineWidth,
      });
      break;
    case 'plus-cross': {
      ctx.beginPath();
      ctx.moveTo(cx - r, cy);
      ctx.lineTo(cx + r, cy);
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx, cy + r);
      ctx.stroke();
      break;
    }
    case 'x-cross': {
      const d = r * 0.78;
      ctx.beginPath();
      ctx.moveTo(cx - d, cy - d);
      ctx.lineTo(cx + d, cy + d);
      ctx.moveTo(cx + d, cy - d);
      ctx.lineTo(cx - d, cy + d);
      ctx.stroke();
      break;
    }
    case 'crescent': {
      ctx.beginPath();
      ctx.arc(cx, cy, r, -Math.PI * 0.75, Math.PI * 0.75, false);
      ctx.arc(
        cx + r * 0.35,
        cy,
        r * 0.78,
        Math.PI * 0.65,
        -Math.PI * 0.65,
        true,
      );
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'sunburst': {
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r * 0.65, cy + Math.sin(a) * r * 0.65);
        ctx.lineTo(cx + Math.cos(a) * r * 1.05, cy + Math.sin(a) * r * 1.05);
        ctx.stroke();
      }
      break;
    }
    case 'hourglass': {
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.75, cy - r);
      ctx.lineTo(cx + r * 0.75, cy - r);
      ctx.lineTo(cx - r * 0.75, cy + r);
      ctx.lineTo(cx + r * 0.75, cy + r);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case 'lightning': {
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.15, cy - r);
      ctx.lineTo(cx - r * 0.45, cy + r * 0.05);
      ctx.lineTo(cx + r * 0.05, cy + r * 0.05);
      ctx.lineTo(cx - r * 0.2, cy + r);
      ctx.lineTo(cx + r * 0.5, cy - r * 0.1);
      ctx.lineTo(cx - r * 0.02, cy - r * 0.1);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'heart': {
      ctx.beginPath();
      ctx.moveTo(cx, cy + r * 0.85);
      ctx.quadraticCurveTo(cx - r * 1.15, cy + r * 0.05, cx - r * 0.5, cy - r * 0.65);
      ctx.quadraticCurveTo(cx, cy - r * 0.9, cx, cy - r * 0.25);
      ctx.quadraticCurveTo(cx, cy - r * 0.9, cx + r * 0.5, cy - r * 0.65);
      ctx.quadraticCurveTo(cx + r * 1.15, cy + r * 0.05, cx, cy + r * 0.85);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'arrow-up': {
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx - r * 0.7, cy - r * 0.15);
      ctx.lineTo(cx - r * 0.25, cy - r * 0.15);
      ctx.lineTo(cx - r * 0.25, cy + r);
      ctx.lineTo(cx + r * 0.25, cy + r);
      ctx.lineTo(cx + r * 0.25, cy - r * 0.15);
      ctx.lineTo(cx + r * 0.7, cy - r * 0.15);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'arrow-right': {
      ctx.beginPath();
      ctx.moveTo(cx + r, cy);
      ctx.lineTo(cx + r * 0.15, cy - r * 0.7);
      ctx.lineTo(cx + r * 0.15, cy - r * 0.25);
      ctx.lineTo(cx - r, cy - r * 0.25);
      ctx.lineTo(cx - r, cy + r * 0.25);
      ctx.lineTo(cx + r * 0.15, cy + r * 0.25);
      ctx.lineTo(cx + r * 0.15, cy + r * 0.7);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'spiral': {
      ctx.beginPath();
      for (let t = 0; t <= Math.PI * 4.5; t += 0.25) {
        const rad = (t / (Math.PI * 4.5)) * r;
        const px = cx + Math.cos(t) * rad;
        const py = cy + Math.sin(t) * rad;
        if (t === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      break;
    }
    case 'waves': {
      for (let row = -1; row <= 1; row++) {
        const yy = cy + row * r * 0.45;
        ctx.beginPath();
        ctx.moveTo(cx - r, yy);
        ctx.quadraticCurveTo(cx - r * 0.5, yy - r * 0.28, cx, yy);
        ctx.quadraticCurveTo(cx + r * 0.5, yy + r * 0.28, cx + r, yy);
        ctx.stroke();
      }
      break;
    }
    case 'house': {
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r, cy - r * 0.1);
      ctx.lineTo(cx + r * 0.7, cy - r * 0.1);
      ctx.lineTo(cx + r * 0.7, cy + r * 0.85);
      ctx.lineTo(cx - r * 0.7, cy + r * 0.85);
      ctx.lineTo(cx - r * 0.7, cy - r * 0.1);
      ctx.lineTo(cx - r, cy - r * 0.1);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case 'pine-tree': {
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r * 0.7, cy + r * 0.05);
      ctx.lineTo(cx + r * 0.35, cy + r * 0.05);
      ctx.lineTo(cx + r * 0.85, cy + r * 0.6);
      ctx.lineTo(cx - r * 0.85, cy + r * 0.6);
      ctx.lineTo(cx - r * 0.35, cy + r * 0.05);
      ctx.lineTo(cx - r * 0.7, cy + r * 0.05);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(cx - r * 0.15, cy + r * 0.6, r * 0.3, r * 0.35);
      break;
    }
    case 'sailboat': {
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r * 0.65, cy + r * 0.35);
      ctx.lineTo(cx, cy + r * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.9, cy + r * 0.5);
      ctx.lineTo(cx + r * 0.9, cy + r * 0.5);
      ctx.lineTo(cx + r * 0.55, cy + r * 0.95);
      ctx.lineTo(cx - r * 0.55, cy + r * 0.95);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'crown': {
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.9, cy + r * 0.6);
      ctx.lineTo(cx - r * 0.9, cy - r * 0.4);
      ctx.lineTo(cx - r * 0.35, cy + r * 0.1);
      ctx.lineTo(cx, cy - r * 0.7);
      ctx.lineTo(cx + r * 0.35, cy + r * 0.1);
      ctx.lineTo(cx + r * 0.9, cy - r * 0.4);
      ctx.lineTo(cx + r * 0.9, cy + r * 0.6);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'key-icon': {
      ctx.beginPath();
      ctx.arc(cx - r * 0.45, cy, r * 0.38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.07, cy);
      ctx.lineTo(cx + r * 0.9, cy);
      ctx.lineTo(cx + r * 0.9, cy + r * 0.38);
      ctx.moveTo(cx + r * 0.5, cy);
      ctx.lineTo(cx + r * 0.5, cy + r * 0.3);
      ctx.stroke();
      break;
    }
    case 'anchor': {
      ctx.beginPath();
      ctx.arc(cx, cy - r * 0.65, r * 0.22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.43);
      ctx.lineTo(cx, cy + r * 0.85);
      ctx.moveTo(cx - r * 0.5, cy - r * 0.15);
      ctx.lineTo(cx + r * 0.5, cy - r * 0.15);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.25, r * 0.65, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      break;
    }
    case 'music-note': {
      ctx.beginPath();
      ctx.arc(cx - r * 0.35, cy + r * 0.55, r * 0.28, 0, Math.PI * 2);
      ctx.arc(cx + r * 0.45, cy + r * 0.4, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.1, cy + r * 0.55);
      ctx.lineTo(cx - r * 0.1, cy - r * 0.7);
      ctx.lineTo(cx + r * 0.7, cy - r * 0.85);
      ctx.lineTo(cx + r * 0.7, cy + r * 0.4);
      ctx.stroke();
      break;
    }
    case 'bell': {
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.75, cy + r * 0.5);
      ctx.quadraticCurveTo(cx - r * 0.55, cy - r * 0.8, cx, cy - r * 0.8);
      ctx.quadraticCurveTo(cx + r * 0.55, cy - r * 0.8, cx + r * 0.75, cy + r * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.72, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'leaf': {
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.75, cy + r * 0.75);
      ctx.quadraticCurveTo(cx - r * 0.85, cy - r * 0.65, cx + r * 0.75, cy - r * 0.75);
      ctx.quadraticCurveTo(cx + r * 0.65, cy + r * 0.85, cx - r * 0.75, cy + r * 0.75);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.75, cy + r * 0.75);
      ctx.lineTo(cx + r * 0.45, cy - r * 0.45);
      ctx.stroke();
      break;
    }
    case 'cloud': {
      ctx.beginPath();
      ctx.arc(cx - r * 0.45, cy + r * 0.15, r * 0.38, 0, Math.PI * 2);
      ctx.arc(cx, cy - r * 0.15, r * 0.48, 0, Math.PI * 2);
      ctx.arc(cx + r * 0.48, cy + r * 0.15, r * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(cx - r * 0.45, cy + r * 0.1, r * 0.93, r * 0.43);
      break;
    }
    case 'mountain': {
      ctx.beginPath();
      ctx.moveTo(cx - r, cy + r * 0.75);
      ctx.lineTo(cx - r * 0.25, cy - r * 0.75);
      ctx.lineTo(cx + r * 0.15, cy + r * 0.05);
      ctx.lineTo(cx + r * 0.5, cy - r * 0.4);
      ctx.lineTo(cx + r, cy + r * 0.75);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'clover-4': {
      const d = r * 0.42;
      const lr = r * 0.36;
      for (const [ox, oy] of [
        [0, -d],
        [d, 0],
        [0, d],
        [-d, 0],
      ]) {
        ctx.beginPath();
        ctx.arc(cx + ox, cy + oy, lr, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'eye': {
      ctx.beginPath();
      ctx.moveTo(cx - r, cy);
      ctx.quadraticCurveTo(cx, cy - r * 0.8, cx + r, cy);
      ctx.quadraticCurveTo(cx, cy + r * 0.8, cx - r, cy);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'shield': {
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.75, cy - r * 0.75);
      ctx.lineTo(cx + r * 0.75, cy - r * 0.75);
      ctx.lineTo(cx + r * 0.75, cy + r * 0.05);
      ctx.quadraticCurveTo(cx, cy + r * 0.95, cx, cy + r * 0.95);
      ctx.quadraticCurveTo(cx, cy + r * 0.95, cx - r * 0.75, cy + r * 0.05);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case 'gear': {
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.55, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r * 0.55, cy + Math.sin(a) * r * 0.55);
        ctx.lineTo(cx + Math.cos(a) * r * 0.95, cy + Math.sin(a) * r * 0.95);
        ctx.stroke();
      }
      break;
    }
    case 'ladder': {
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.45, cy - r);
      ctx.lineTo(cx - r * 0.45, cy + r);
      ctx.moveTo(cx + r * 0.45, cy - r);
      ctx.lineTo(cx + r * 0.45, cy + r);
      for (let k = -0.55; k <= 0.55; k += 0.55) {
        ctx.moveTo(cx - r * 0.45, cy + r * k);
        ctx.lineTo(cx + r * 0.45, cy + r * k);
      }
      ctx.stroke();
      break;
    }
    case 'prism': {
      drawPolygon(ctx, cx, cy, r, 3, -Math.PI / 2, {
        stroke: color,
        lineWidth: ctx.lineWidth,
      });
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx, cy + r * 0.5);
      ctx.stroke();
      break;
    }
    case 'grid-2x2': {
      const box = r * 0.72;
      const gap = r * 0.16;
      drawRoundedRect(ctx, cx - box - gap / 2, cy - box - gap / 2, box, box, 3, {
        fill: color,
      });
      drawRoundedRect(ctx, cx + gap / 2, cy - box - gap / 2, box, box, 3, {
        fill: color,
      });
      drawRoundedRect(ctx, cx - box - gap / 2, cy + gap / 2, box, box, 3, {
        fill: color,
      });
      drawRoundedRect(ctx, cx + gap / 2, cy + gap / 2, box, box, 3, {
        fill: color,
      });
      break;
    }
    case 'bullseye': {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.58, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.25, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'flag': {
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.55, cy - r * 0.9);
      ctx.lineTo(cx - r * 0.55, cy + r * 0.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.55, cy - r * 0.85);
      ctx.lineTo(cx + r * 0.8, cy - r * 0.45);
      ctx.lineTo(cx - r * 0.55, cy - r * 0.05);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

function drawItemContent(
  ctx: CanvasRenderingContext2D,
  item: WordSymbolItem,
  cx: number,
  cy: number,
  maxWidth: number,
  symbolSize: number,
): void {
  if (item.kind === 'symbol') {
    drawWordSymbolGlyph(ctx, item.value, cx, cy, symbolSize);
    return;
  }
  ctx.save();
  ctx.fillStyle = GAME_COLORS.textPrimary;
  ctx.font = `700 ${maxWidth < 260 ? 24 : 28}px ${GAME_FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(item.value, cx, cy + 1, maxWidth - 32);
  ctx.restore();
}

export function renderWordSymbolMemory(
  ctx: CanvasRenderingContext2D,
  size: CanvasSize,
  state: WordSymbolMemoryRenderState,
  locale: Locale,
): void {
  if (!ctx || size.width <= 0 || size.height <= 0) {
    return;
  }

  const msgs = getGameLocale(locale, 'WordSymbolMemory');
  const phaseLabel =
    state.assessmentPhase === 'practice'
      ? PHASE_BADGE_LABELS[locale].practice
      : PHASE_BADGE_LABELS[locale].test;
  const isMemorize = state.state === ExerciseState.MEMORIZE_STEP;

  ctx.save();
  ctx.fillStyle = GAME_COLORS.surfaceLight;
  ctx.fillRect(0, 0, size.width, size.height);
  ctx.restore();

  let activeItem: WordSymbolItem | undefined;
  let cueText: string;
  let progressText: string;

  if (isMemorize) {
    activeItem = state.session.studyItems[state.studyIdx];
    const subCue =
      activeItem?.kind === 'symbol'
        ? msgs.cues.memorizeSymbols
        : msgs.cues.memorizeWords;
    cueText = `${phaseLabel}: ${subCue}`;
    progressText = `${Math.min(state.studyIdx + 1, state.session.studyItems.length)}/${state.session.studyItems.length}`;
  } else {
    const probe = state.session.probes[state.probeIdx];
    activeItem = probe?.item;
    cueText = state.session.skipMemorizePhase
      ? `${phaseLabel}: ${msgs.cues.recognitionPrompt}`
      : `${phaseLabel}: ${msgs.cues.recognitionPrompt}`;
    progressText = `${Math.min(state.probeIdx + 1, state.session.probes.length)}/${state.session.probes.length}`;
  }

  drawCueBanner(
    ctx,
    size.width,
    cueText,
    GAME_COLORS.memory,
    state.layout.cueRect.y,
    state.layout.cueRect.height,
  );

  // Stage Card
  drawRoundedRect(
    ctx,
    state.layout.stageRect.x,
    state.layout.stageRect.y,
    state.layout.stageRect.width,
    state.layout.stageRect.height,
    16,
    {
      fill: GAME_COLORS.cardBg,
      stroke: GAME_COLORS.cardBorder,
      lineWidth: 2,
    },
  );

  drawBadge(
    ctx,
    state.layout.stageRect.x + state.layout.stageRect.width - 30,
    state.layout.stageRect.y + 22,
    progressText,
    GAME_COLORS.memory,
    '#FFFFFF',
    16,
  );

  if (!isMemorize && state.session.skipMemorizePhase) {
    ctx.save();
    ctx.fillStyle = GAME_COLORS.textSecondary;
    ctx.font = `600 12px ${GAME_FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      msgs.cues.delayedIntro,
      state.layout.stageRect.x + state.layout.stageRect.width / 2,
      state.layout.stageRect.y + 24,
      state.layout.stageRect.width - 80,
    );
    ctx.restore();
  }

  if (activeItem) {
    drawItemContent(
      ctx,
      activeItem,
      state.layout.stageRect.x + state.layout.stageRect.width / 2,
      state.layout.stageRect.y + state.layout.stageRect.height / 2 + 4,
      state.layout.stageRect.width,
      Math.min(state.layout.stageRect.width, state.layout.stageRect.height) *
        0.55,
    );
  }

  // Yes / No buttons during recognition phase
  if (!isMemorize) {
    const yesFeedback =
      state.chosenAnswer === true ? state.lastOutcome : 'none';
    const noFeedback =
      state.chosenAnswer === false ? state.lastOutcome : 'none';

    drawCardFrame(ctx, state.layout.yesRect, {
      selected: state.focusedButton === 'yes',
      feedback: yesFeedback,
      silentFeedback: state.silentFeedback,
      radius: 12,
    });
    drawCardFrame(ctx, state.layout.noRect, {
      selected: state.focusedButton === 'no',
      feedback: noFeedback,
      silentFeedback: state.silentFeedback,
      radius: 12,
    });

    ctx.save();
    ctx.fillStyle = GAME_COLORS.textPrimary;
    ctx.font = `700 17px ${GAME_FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      msgs.cues.yesButton,
      state.layout.yesRect.x + state.layout.yesRect.width / 2,
      state.layout.yesRect.y + state.layout.yesRect.height / 2 + 1,
    );
    ctx.fillText(
      msgs.cues.noButton,
      state.layout.noRect.x + state.layout.noRect.width / 2,
      state.layout.noRect.y + state.layout.noRect.height / 2 + 1,
    );
    ctx.restore();
  }
}
