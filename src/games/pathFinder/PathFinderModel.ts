import type { PathFinderParams } from '../../config/gameConfigs/pathFinder.ts';
import { clamp, type Rect, segmentsIntersect } from '../shared/geometry.ts';

export interface PathFinderDot {
  index: number;
  nx: number; // normalized [0..1] within playfield
  ny: number; // normalized [0..1] within playfield
  vx: number; // normalized units per second
  vy: number; // normalized units per second
}

export interface PathFinderRound {
  dots: PathFinderDot[];
  presentedPath: number[];
  expectedSequence: number[];
  reverseOrder: boolean;
  stepShowMs: number;
  crossingCount: number;
}

export interface PathFinderLayout {
  cueRect: Rect;
  playfieldRect: Rect;
  dotRadius: number;
  hitRadius: number;
}

export interface ScreenDotPosition {
  index: number;
  cx: number;
  cy: number;
}

export function computePathFinderLayout(
  width: number,
  height: number,
): PathFinderLayout {
  const safeW = Math.max(200, width);
  const safeH = Math.max(240, height);
  const cueRect: Rect = { x: 14, y: 10, width: safeW - 28, height: 32 };
  const playfieldRect: Rect = {
    x: 16,
    y: 52,
    width: safeW - 32,
    height: Math.max(140, safeH - 68),
  };
  const minDim = Math.min(playfieldRect.width, playfieldRect.height);
  const dotRadius = Math.max(17, Math.min(26, Math.round(minDim * 0.068)));
  const hitRadius = dotRadius * 1.45;
  return {
    cueRect,
    playfieldRect,
    dotRadius,
    hitRadius,
  };
}

export function getScreenDotPositions(
  dots: readonly PathFinderDot[],
  layout: PathFinderLayout,
): ScreenDotPosition[] {
  const { playfieldRect, dotRadius } = layout;
  const pad = dotRadius + 6;
  const usableW = Math.max(20, playfieldRect.width - pad * 2);
  const usableH = Math.max(20, playfieldRect.height - pad * 2);
  return dots.map((d) => ({
    index: d.index,
    cx: playfieldRect.x + pad + d.nx * usableW,
    cy: playfieldRect.y + pad + d.ny * usableH,
  }));
}

export function generateDots(
  numDots: number,
  dotMoveConfig: { enabled: boolean; speed: number },
  animationSpeedFactor: number,
  rng: () => number = Math.random,
): PathFinderDot[] {
  const count = Math.max(2, numDots);
  const coords: Array<{ nx: number; ny: number }> = [];
  const minSep = count <= 6 ? 0.22 : count <= 9 ? 0.18 : 0.15;

  for (let i = 0; i < count; i++) {
    let placed = false;
    for (let attempt = 0; attempt < 80; attempt++) {
      const nx = 0.06 + rng() * 0.88;
      const ny = 0.06 + rng() * 0.88;
      const ok = coords.every((p) => {
        const dx = p.nx - nx;
        const dy = p.ny - ny;
        return Math.hypot(dx, dy) >= minSep;
      });
      if (ok) {
        coords.push({ nx, ny });
        placed = true;
        break;
      }
    }
    if (!placed) {
      // Deterministic grid fallback
      const cols = Math.ceil(Math.sqrt(count));
      const rows = Math.ceil(count / cols);
      const r = Math.floor(i / cols);
      const c = i % cols;
      const nx = clamp((c + 0.5) / cols + (rng() - 0.5) * 0.04, 0.08, 0.92);
      const ny = clamp((r + 0.5) / rows + (rng() - 0.5) * 0.04, 0.08, 0.92);
      coords.push({ nx, ny });
    }
  }

  return coords.map((pos, index) => {
    let vx = 0;
    let vy = 0;
    if (dotMoveConfig.enabled && dotMoveConfig.speed > 0) {
      const angle = rng() * Math.PI * 2;
      const normSpeed = dotMoveConfig.speed * 0.14 * animationSpeedFactor;
      vx = Math.cos(angle) * normSpeed;
      vy = Math.sin(angle) * normSpeed;
    }
    return {
      index,
      nx: pos.nx,
      ny: pos.ny,
      vx,
      vy,
    };
  });
}

export function countPathCrossings(
  dots: readonly PathFinderDot[],
  path: readonly number[],
): number {
  if (path.length < 4) {
    return 0;
  }
  let crossings = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const a = dots[path[i]];
    const b = dots[path[i + 1]];
    for (let j = i + 2; j < path.length - 1; j++) {
      const c = dots[path[j]];
      const d = dots[path[j + 1]];
      if (segmentsIntersect(a.nx, a.ny, b.nx, b.ny, c.nx, c.ny, d.nx, d.ny)) {
        crossings += 1;
      }
    }
  }
  return crossings;
}

function buildRandomValidPath(
  numDots: number,
  pathLength: number,
  maxVisitsPerDot: number,
  rng: () => number,
): number[] | null {
  const visits = new Array<number>(numDots).fill(0);
  const path: number[] = [];

  for (let step = 0; step < pathLength; step++) {
    const prev = step > 0 ? path[step - 1] : -1;
    const candidates: number[] = [];
    for (let d = 0; d < numDots; d++) {
      if (d !== prev && visits[d] < maxVisitsPerDot) {
        candidates.push(d);
      }
    }
    if (candidates.length === 0) {
      return null;
    }
    const chosen =
      candidates[Math.floor(rng() * candidates.length) % candidates.length];
    path.push(chosen);
    visits[chosen] += 1;
  }

  return path;
}

export function generatePathFinderRound(
  params: PathFinderParams,
  animationSpeedFactor: number,
  rng: () => number = Math.random,
): PathFinderRound {
  const numDots = Math.max(2, params.numDots);
  const maxVisits = params.allowMultiVisit
    ? Math.max(1, params.maxVisitsPerDot)
    : 1;
  const maxPossibleLen = numDots * maxVisits;
  const pathLength = Math.max(1, Math.min(params.pathLength, maxPossibleLen));

  const dots = generateDots(
    numDots,
    params.dotMoveConfig,
    animationSpeedFactor,
    rng,
  );

  let bestPath: number[] | null = null;
  let bestCrossings = -1;
  const attempts = params.numCrossings > 0 ? 45 : 8;

  for (let i = 0; i < attempts; i++) {
    const candidate = buildRandomValidPath(numDots, pathLength, maxVisits, rng);
    if (!candidate) {
      continue;
    }
    const crossings = countPathCrossings(dots, candidate);
    if (crossings > bestCrossings) {
      bestCrossings = crossings;
      bestPath = candidate;
    }
    if (crossings >= params.numCrossings) {
      break;
    }
  }

  if (!bestPath) {
    // Deterministic fallback path respecting maxVisits and no consecutive repeat
    const visits = new Array<number>(numDots).fill(0);
    bestPath = [];
    let cursor = 0;
    for (let step = 0; step < pathLength; step++) {
      let picked = -1;
      for (let offset = 0; offset < numDots; offset++) {
        const idx = (cursor + offset) % numDots;
        const prev = step > 0 ? bestPath[step - 1] : -1;
        if (idx !== prev && visits[idx] < maxVisits) {
          picked = idx;
          break;
        }
      }
      if (picked === -1) {
        picked = (step % numDots);
      }
      bestPath.push(picked);
      visits[picked] += 1;
      cursor = (picked + 1) % numDots;
    }
    bestCrossings = countPathCrossings(dots, bestPath);
  }

  const expectedSequence = params.reverseOrder
    ? [...bestPath].reverse()
    : [...bestPath];

  return {
    dots,
    presentedPath: bestPath,
    expectedSequence,
    reverseOrder: params.reverseOrder,
    stepShowMs: params.stepShowMs,
    crossingCount: Math.max(0, bestCrossings),
  };
}

export function advanceMovingDots(
  dots: PathFinderDot[],
  dtMs: number,
): void {
  const dtSec = Math.max(0, dtMs) / 1000;
  if (dtSec <= 0) {
    return;
  }
  const minBound = 0.05;
  const maxBound = 0.95;

  for (const dot of dots) {
    if (dot.vx === 0 && dot.vy === 0) {
      continue;
    }
    let nextX = dot.nx + dot.vx * dtSec;
    let nextY = dot.ny + dot.vy * dtSec;

    if (nextX < minBound) {
      nextX = minBound + (minBound - nextX);
      dot.vx = Math.abs(dot.vx);
    } else if (nextX > maxBound) {
      nextX = maxBound - (nextX - maxBound);
      dot.vx = -Math.abs(dot.vx);
    }

    if (nextY < minBound) {
      nextY = minBound + (minBound - nextY);
      dot.vy = Math.abs(dot.vy);
    } else if (nextY > maxBound) {
      nextY = maxBound - (nextY - maxBound);
      dot.vy = -Math.abs(dot.vy);
    }

    dot.nx = clamp(nextX, minBound, maxBound);
    dot.ny = clamp(nextY, minBound, maxBound);
  }
}

export function getDotShortcutLabel(dotIndex: number): string {
  if (dotIndex < 9) {
    return String(dotIndex + 1);
  }
  if (dotIndex === 9) {
    return '0';
  }
  if (dotIndex === 10) {
    return '-';
  }
  return '=';
}
