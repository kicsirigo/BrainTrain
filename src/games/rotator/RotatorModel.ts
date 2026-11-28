import type { RotatorParams } from '../../config/gameConfigs/rotator.ts';
import { lerp, type Point, type Rect } from '../shared/geometry.ts';

export type RotatorOrbitType = 'none' | 'circle' | 'square';

export interface RotatorCandidate {
  id: number;
  grid: number[];
  isCorrect: boolean;
  slotIndex: number;
  selfAngle: number;
  selfSpinDir: 1 | -1;
}

export interface RotatorSwapAnimation {
  cardAIndex: number;
  cardBIndex: number;
  fromSlotA: number;
  fromSlotB: number;
  progress: number; // 0..1
}

export interface RotatorRound {
  gridSize: number;
  colorCount: number;
  referenceGrid: number[];
  targetRotationSteps: 1 | 2 | 3; // 90, 180, 270 deg CW
  candidates: RotatorCandidate[];
  correctCandidateId: number;
  orbitType: RotatorOrbitType;
  orbitSpeed: number;
  selfRotate: boolean;
  cardSwaps: number;
  swapTriggerTimesMs: number[];
}

export interface RotatorLayout {
  cueRect: Rect;
  referenceCenter: Point;
  referenceCardSize: number;
  arenaRect: Rect;
  cardSize: number;
}

export function rotateGrid90CW(
  grid: readonly number[],
  size = 3,
): number[] {
  const out = new Array<number>(size * size).fill(0);
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      out[c * size + (size - 1 - r)] = grid[r * size + c];
    }
  }
  return out;
}

export function rotateGridStepsCW(
  grid: readonly number[],
  steps: number,
  size = 3,
): number[] {
  const norm = ((steps % 4) + 4) % 4;
  let current = [...grid];
  for (let i = 0; i < norm; i++) {
    current = rotateGrid90CW(current, size);
  }
  return current;
}

export function mirrorGridHorizontal(
  grid: readonly number[],
  size = 3,
): number[] {
  const out = new Array<number>(size * size).fill(0);
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      out[r * size + (size - 1 - c)] = grid[r * size + c];
    }
  }
  return out;
}

export function getAllRotationStrings(
  grid: readonly number[],
  size = 3,
): [string, string, string, string] {
  const r0 = grid;
  const r90 = rotateGrid90CW(r0, size);
  const r180 = rotateGrid90CW(r90, size);
  const r270 = rotateGrid90CW(r180, size);
  return [r0.join(','), r90.join(','), r180.join(','), r270.join(',')];
}

export function canonicalRotSignature(
  grid: readonly number[],
  size = 3,
): string {
  const rots = getAllRotationStrings(grid, size);
  rots.sort();
  return rots[0];
}

export function isRotationallyAsymmetric(
  grid: readonly number[],
  size = 3,
): boolean {
  const rots = getAllRotationStrings(grid, size);
  return new Set(rots).size === 4;
}

function generateAsymmetricGrid(
  colorCount: number,
  gridSize: number,
  rng: () => number,
): number[] {
  const total = gridSize * gridSize;
  const safeColors = Math.max(2, Math.min(4, colorCount));

  for (let attempt = 0; attempt < 80; attempt++) {
    const filledCount = Math.max(safeColors + 1, Math.min(total - 2, 5 + Math.floor(rng() * 2)));
    const indices = Array.from({ length: total }, (_, i) => i);
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    const grid = new Array<number>(total).fill(0);
    for (let k = 0; k < filledCount; k++) {
      const color = k < safeColors ? k + 1 : 1 + Math.floor(rng() * safeColors);
      grid[indices[k]] = color;
    }
    if (isRotationallyAsymmetric(grid, gridSize)) {
      return grid;
    }
  }

  // Deterministic asymmetric L-hook fallback (guaranteed 4 distinct rotations)
  const fallback = [1, 2, 0, 1, 0, 0, 0, safeColors >= 3 ? 3 : 2, safeColors >= 4 ? 4 : 1];
  return fallback;
}

function mutateGrid(
  base: readonly number[],
  colorCount: number,
  rng: () => number,
): number[] {
  const copy = [...base];
  const flips = 1 + Math.floor(rng() * 2);
  for (let f = 0; f < flips; f++) {
    const idx = Math.floor(rng() * copy.length);
    const oldVal = copy[idx];
    const nextVal = (oldVal + 1 + Math.floor(rng() * colorCount)) % (colorCount + 1);
    copy[idx] = nextVal;
  }
  return copy;
}

export function generateRotatorRound(
  params: RotatorParams,
  rng: () => number = Math.random,
): RotatorRound {
  const gridSize = Math.max(3, params.gridSize);
  const colorCount = Math.max(2, Math.min(4, params.colorCount));
  const numCandidates = Math.max(2, Math.min(6, params.numCandidates));

  const referenceGrid = generateAsymmetricGrid(colorCount, gridSize, rng);
  const targetRotationSteps = (1 + Math.floor(rng() * 3)) as 1 | 2 | 3;
  const correctGrid = rotateGridStepsCW(
    referenceGrid,
    targetRotationSteps,
    gridSize,
  );

  const usedSigs = new Set<string>([
    canonicalRotSignature(referenceGrid, gridSize),
  ]);
  const distractorGrids: number[][] = [];

  // 1) Try horizontal mirror first for high-value perceptual distraction
  const mirrored = mirrorGridHorizontal(referenceGrid, gridSize);
  const mirrorSig = canonicalRotSignature(mirrored, gridSize);
  if (!usedSigs.has(mirrorSig)) {
    usedSigs.add(mirrorSig);
    distractorGrids.push(rotateGridStepsCW(mirrored, Math.floor(rng() * 4), gridSize));
  }

  // 2) Mutate or regenerate until numCandidates - 1 unique distractors
  let safety = 0;
  while (distractorGrids.length < numCandidates - 1 && safety < 250) {
    safety += 1;
    const candidate =
      safety < 120
        ? mutateGrid(referenceGrid, colorCount, rng)
        : generateAsymmetricGrid(colorCount, gridSize, rng);
    const nonEmptyCount = candidate.filter((v) => v > 0).length;
    if (nonEmptyCount < 2) {
      continue;
    }
    const sig = canonicalRotSignature(candidate, gridSize);
    if (!usedSigs.has(sig)) {
      usedSigs.add(sig);
      distractorGrids.push(candidate);
    }
  }

  // Deterministic fallback if needed
  let idxFill = 0;
  while (distractorGrids.length < numCandidates - 1) {
    const candidate = [...referenceGrid];
    candidate[idxFill % candidate.length] =
      ((candidate[idxFill % candidate.length] + 1) % colorCount) + 1;
    candidate[(idxFill + 4) % candidate.length] = 0;
    idxFill += 1;
    const sig = canonicalRotSignature(candidate, gridSize);
    if (!usedSigs.has(sig)) {
      usedSigs.add(sig);
      distractorGrids.push(candidate);
    }
  }

  const rawItems: Array<{ grid: number[]; isCorrect: boolean }> = [
    { grid: correctGrid, isCorrect: true },
    ...distractorGrids.map((grid) => ({ grid, isCorrect: false })),
  ];

  // Shuffle candidates
  for (let i = rawItems.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [rawItems[i], rawItems[j]] = [rawItems[j], rawItems[i]];
  }

  const candidates: RotatorCandidate[] = rawItems.map((item, idx) => ({
    id: idx,
    grid: item.grid,
    isCorrect: item.isCorrect,
    slotIndex: idx,
    selfAngle: params.selfRotate ? (rng() - 0.5) * 0.6 : 0,
    selfSpinDir: idx % 2 === 0 ? 1 : -1,
  }));

  const correctCandidateId = candidates.find((c) => c.isCorrect)?.id ?? 0;
  const swapTriggerTimesMs: number[] = [];
  if (params.cardSwaps >= 1 && numCandidates >= 2) {
    swapTriggerTimesMs.push(1300);
  }
  if (params.cardSwaps >= 2 && numCandidates >= 2) {
    swapTriggerTimesMs.push(3100);
  }

  return {
    gridSize,
    colorCount,
    referenceGrid,
    targetRotationSteps,
    candidates,
    correctCandidateId,
    orbitType: params.orbitType,
    orbitSpeed: params.orbitSpeed,
    selfRotate: params.selfRotate,
    cardSwaps: params.cardSwaps,
    swapTriggerTimesMs,
  };
}

export function computeRotatorLayout(
  width: number,
  height: number,
  numCandidates: number,
): RotatorLayout {
  const safeW = Math.max(220, width);
  const safeH = Math.max(280, height);
  const cueRect: Rect = { x: 14, y: 10, width: safeW - 28, height: 30 };

  const referenceCardSize = Math.max(66, Math.min(84, Math.round(safeH * 0.175)));
  const referenceCenter: Point = {
    x: safeW / 2,
    y: 48 + referenceCardSize / 2 + 6,
  };

  const arenaTop = referenceCenter.y + referenceCardSize / 2 + 16;
  const arenaRect: Rect = {
    x: 16,
    y: arenaTop,
    width: safeW - 32,
    height: Math.max(120, safeH - arenaTop - 16),
  };

  const cardSize =
    numCandidates <= 2
      ? Math.min(76, Math.round(Math.min(arenaRect.width * 0.28, arenaRect.height * 0.45)))
      : numCandidates <= 4
        ? Math.min(64, Math.round(Math.min(arenaRect.width * 0.24, arenaRect.height * 0.36)))
        : Math.min(56, Math.round(Math.min(arenaRect.width * 0.2, arenaRect.height * 0.28)));

  return {
    cueRect,
    referenceCenter,
    referenceCardSize: referenceCardSize,
    arenaRect,
    cardSize: Math.max(44, cardSize),
  };
}

export function getSlotPosition(
  slotIndex: number,
  numCandidates: number,
  orbitType: RotatorOrbitType,
  orbitPhase: number,
  layout: RotatorLayout,
): Point {
  const { arenaRect, cardSize } = layout;
  const cx = arenaRect.x + arenaRect.width / 2;
  const cy = arenaRect.y + arenaRect.height / 2;

  if (orbitType === 'none') {
    if (numCandidates <= 3) {
      const gap = Math.min(26, (arenaRect.width - numCandidates * cardSize) / Math.max(1, numCandidates + 1));
      const totalW = numCandidates * cardSize + (numCandidates - 1) * gap;
      const startX = cx - totalW / 2 + cardSize / 2;
      return {
        x: startX + slotIndex * (cardSize + gap),
        y: cy,
      };
    }
    const cols = Math.ceil(numCandidates / 2);
    const row = Math.floor(slotIndex / cols);
    const col = slotIndex % cols;
    const rowItems = row === 0 ? cols : numCandidates - cols;
    const gapX = 18;
    const gapY = 20;
    const rowW = rowItems * cardSize + (rowItems - 1) * gapX;
    const startX = cx - rowW / 2 + cardSize / 2;
    const totalH = 2 * cardSize + gapY;
    const startY = cy - totalH / 2 + cardSize / 2;
    return {
      x: startX + col * (cardSize + gapX),
      y: startY + row * (cardSize + gapY),
    };
  }

  const rx = Math.max(36, arenaRect.width / 2 - cardSize * 0.72);
  const ry = Math.max(36, arenaRect.height / 2 - cardSize * 0.72);

  if (orbitType === 'circle') {
    const angle =
      orbitPhase + (2 * Math.PI * slotIndex) / numCandidates - Math.PI / 2;
    return {
      x: cx + rx * Math.cos(angle),
      y: cy + ry * Math.sin(angle),
    };
  }

  // 'square' perimeter walk
  const rawU = (slotIndex / numCandidates + orbitPhase / (2 * Math.PI)) % 1;
  const u = rawU < 0 ? rawU + 1 : rawU;
  const side = Math.floor(u * 4);
  const localT = (u * 4) - side;
  switch (side) {
    case 0:
      return { x: lerp(cx - rx, cx + rx, localT), y: cy - ry };
    case 1:
      return { x: cx + rx, y: lerp(cy - ry, cy + ry, localT) };
    case 2:
      return { x: lerp(cx + rx, cx - rx, localT), y: cy + ry };
    default:
      return { x: cx - rx, y: lerp(cy + ry, cy - ry, localT) };
  }
}

export function getCandidateCenter(
  candidateIndex: number,
  round: RotatorRound,
  orbitPhase: number,
  activeSwap: RotatorSwapAnimation | null,
  layout: RotatorLayout,
): Point {
  const candidate = round.candidates[candidateIndex];
  const basePos = getSlotPosition(
    candidate.slotIndex,
    round.candidates.length,
    round.orbitType,
    orbitPhase,
    layout,
  );

  if (!activeSwap) {
    return basePos;
  }

  const smooth = activeSwap.progress * activeSwap.progress * (3 - 2 * activeSwap.progress);

  if (candidateIndex === activeSwap.cardAIndex) {
    const from = getSlotPosition(
      activeSwap.fromSlotA,
      round.candidates.length,
      round.orbitType,
      orbitPhase,
      layout,
    );
    const to = getSlotPosition(
      activeSwap.fromSlotB,
      round.candidates.length,
      round.orbitType,
      orbitPhase,
      layout,
    );
    return { x: lerp(from.x, to.x, smooth), y: lerp(from.y, to.y, smooth) };
  }

  if (candidateIndex === activeSwap.cardBIndex) {
    const from = getSlotPosition(
      activeSwap.fromSlotB,
      round.candidates.length,
      round.orbitType,
      orbitPhase,
      layout,
    );
    const to = getSlotPosition(
      activeSwap.fromSlotA,
      round.candidates.length,
      round.orbitType,
      orbitPhase,
      layout,
    );
    return { x: lerp(from.x, to.x, smooth), y: lerp(from.y, to.y, smooth) };
  }

  return basePos;
}
