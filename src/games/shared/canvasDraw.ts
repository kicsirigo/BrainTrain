import { GAME_COLORS, GAME_FONT_FAMILY } from './designSystem.ts';
import type { Rect } from './geometry.ts';

export interface DrawShapeOptions {
  fill?: string | CanvasGradient;
  stroke?: string;
  lineWidth?: number;
}

export function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  options: DrawShapeOptions = {},
): void {
  if (!ctx || width <= 0 || height <= 0) {
    return;
  }
  ctx.save();
  traceRoundedRect(ctx, x, y, width, height, radius);
  if (options.fill) {
    ctx.fillStyle = options.fill;
    ctx.fill();
  }
  if (options.stroke) {
    ctx.strokeStyle = options.stroke;
    ctx.lineWidth = options.lineWidth ?? 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawCardFrame(
  ctx: CanvasRenderingContext2D,
  rect: Rect,
  options: {
    fill?: string;
    border?: string;
    borderWidth?: number;
    radius?: number;
    selected?: boolean;
    feedback?: 'none' | 'correct' | 'wrong';
    silentFeedback?: boolean;
  } = {},
): void {
  if (!ctx) {
    return;
  }
  let fill = options.fill ?? GAME_COLORS.cardBg;
  let border = options.border ?? GAME_COLORS.cardBorder;
  let borderWidth = options.borderWidth ?? 1.5;

  if (options.selected) {
    border = GAME_COLORS.accent;
    borderWidth = Math.max(borderWidth, 2.5);
  }
  if (!options.silentFeedback) {
    if (options.feedback === 'correct') {
      fill = GAME_COLORS.correctBg;
      border = GAME_COLORS.correct;
      borderWidth = 3;
    } else if (options.feedback === 'wrong') {
      fill = GAME_COLORS.errorBg;
      border = GAME_COLORS.error;
      borderWidth = 3;
    }
  } else if (options.feedback && options.feedback !== 'none') {
    border = GAME_COLORS.accent;
    borderWidth = 2.5;
  }

  drawRoundedRect(
    ctx,
    rect.x,
    rect.y,
    rect.width,
    rect.height,
    options.radius ?? 12,
    {
      fill,
      stroke: border,
      lineWidth: borderWidth,
    },
  );
}

/**
 * Draws a crisp directional arrow centered at (cx, cy), rotated by angleRad
 * where angleRad = 0 points right (+x) and -PI/2 points straight up (-y).
 */
export function drawArrow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  angleRad: number,
  color: string,
  lineWidth = 3.2,
): void {
  if (!ctx || size <= 0) {
    return;
  }
  const half = size * 0.45;
  const headLen = size * 0.34;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angleRad);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Shaft
  ctx.beginPath();
  ctx.moveTo(-half, 0);
  ctx.lineTo(half * 0.72, 0);
  ctx.stroke();

  // Arrowhead
  ctx.beginPath();
  ctx.moveTo(half, 0);
  ctx.lineTo(half - headLen, -headLen * 0.65);
  ctx.lineTo(half - headLen * 0.72, 0);
  ctx.lineTo(half - headLen, headLen * 0.65);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

export function drawPolygon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  sides: number,
  rotationRad = -Math.PI / 2,
  options: DrawShapeOptions = {},
): void {
  if (!ctx || sides < 3 || radius <= 0) {
    return;
  }
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = rotationRad + (2 * Math.PI * i) / sides;
    const px = cx + radius * Math.cos(a);
    const py = cy + radius * Math.sin(a);
    if (i === 0) {
      ctx.moveTo(px, py);
    } else {
      ctx.lineTo(px, py);
    }
  }
  ctx.closePath();
  if (options.fill) {
    ctx.fillStyle = options.fill;
    ctx.fill();
  }
  if (options.stroke) {
    ctx.strokeStyle = options.stroke;
    ctx.lineWidth = options.lineWidth ?? 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerRadius: number,
  innerRadius: number,
  points = 5,
  rotationRad = -Math.PI / 2,
  options: DrawShapeOptions = {},
): void {
  if (!ctx || points < 3 || outerRadius <= 0) {
    return;
  }
  ctx.save();
  ctx.beginPath();
  const total = points * 2;
  for (let i = 0; i < total; i++) {
    const r = i % 2 === 0 ? outerRadius : innerRadius;
    const a = rotationRad + (Math.PI * i) / points;
    const px = cx + r * Math.cos(a);
    const py = cy + r * Math.sin(a);
    if (i === 0) {
      ctx.moveTo(px, py);
    } else {
      ctx.lineTo(px, py);
    }
  }
  ctx.closePath();
  if (options.fill) {
    ctx.fillStyle = options.fill;
    ctx.fill();
  }
  if (options.stroke) {
    ctx.strokeStyle = options.stroke;
    ctx.lineWidth = options.lineWidth ?? 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawBadge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  text: string,
  bgColor: string,
  textColor: string,
  radius = 12,
): void {
  if (!ctx) {
    return;
  }
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = bgColor;
  ctx.fill();

  ctx.fillStyle = textColor;
  ctx.font = `700 ${Math.max(10, Math.round(radius * 0.95))}px ${GAME_FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, cy + 0.5);
  ctx.restore();
}

export function drawCueBanner(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  text: string,
  accentColor: string = GAME_COLORS.accent,
  y = 10,
  height = 30,
): void {
  if (!ctx || canvasWidth <= 0) {
    return;
  }
  const marginX = 14;
  const width = Math.max(40, canvasWidth - marginX * 2);
  drawRoundedRect(ctx, marginX, y, width, height, 10, {
    fill: GAME_COLORS.cardBg,
    stroke: accentColor,
    lineWidth: 1.5,
  });

  ctx.save();
  ctx.fillStyle = GAME_COLORS.textPrimary;
  ctx.font = `600 ${width < 280 ? 12 : 13}px ${GAME_FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvasWidth / 2, y + height / 2 + 0.5, width - 16);
  ctx.restore();
}

export function drawHazardIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string = GAME_COLORS.error,
): void {
  if (!ctx || size <= 0) {
    return;
  }
  drawPolygon(ctx, cx, cy + 1, size * 0.55, 3, -Math.PI / 2, {
    fill: GAME_COLORS.errorBg,
    stroke: color,
    lineWidth: 2,
  });
  ctx.save();
  ctx.fillStyle = color;
  ctx.font = `700 ${Math.max(10, Math.round(size * 0.52))}px ${GAME_FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('!', cx, cy + 2);
  ctx.restore();
}
