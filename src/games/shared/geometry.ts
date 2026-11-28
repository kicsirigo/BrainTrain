export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Circle {
  cx: number;
  cy: number;
  radius: number;
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.max(min, Math.min(max, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function pointInRect(x: number, y: number, rect: Rect): boolean {
  return (
    x >= rect.x &&
    x <= rect.x + rect.width &&
    y >= rect.y &&
    y <= rect.y + rect.height
  );
}

export function pointInCircle(
  x: number,
  y: number,
  cx: number,
  cy: number,
  radius: number,
): boolean {
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= radius * radius;
}

export function pointInRotatedRect(
  x: number,
  y: number,
  cx: number,
  cy: number,
  width: number,
  height: number,
  angleRad: number,
): boolean {
  const dx = x - cx;
  const dy = y - cy;
  const cos = Math.cos(-angleRad);
  const sin = Math.sin(-angleRad);
  const localX = dx * cos - dy * sin;
  const localY = dx * sin + dy * cos;
  return (
    Math.abs(localX) <= width / 2 && Math.abs(localY) <= height / 2
  );
}

function orientation(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
): number {
  const val = (by - ay) * (cx - bx) - (bx - ax) * (cy - by);
  if (Math.abs(val) < 1e-9) {
    return 0;
  }
  return val > 0 ? 1 : 2;
}

/**
 * Returns true if open segment AB properly intersects open segment CD
 * (excluding shared endpoints).
 */
export function segmentsIntersect(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number,
): boolean {
  const eps = 1e-6;
  const samePoint = (x1: number, y1: number, x2: number, y2: number) =>
    Math.abs(x1 - x2) < eps && Math.abs(y1 - y2) < eps;

  if (
    samePoint(ax, ay, cx, cy) ||
    samePoint(ax, ay, dx, dy) ||
    samePoint(bx, by, cx, cy) ||
    samePoint(bx, by, dx, dy)
  ) {
    return false;
  }

  const o1 = orientation(ax, ay, bx, by, cx, cy);
  const o2 = orientation(ax, ay, bx, by, dx, dy);
  const o3 = orientation(cx, cy, dx, dy, ax, ay);
  const o4 = orientation(cx, cy, dx, dy, bx, by);

  return o1 !== 0 && o2 !== 0 && o3 !== 0 && o4 !== 0 && o1 !== o2 && o3 !== o4;
}
