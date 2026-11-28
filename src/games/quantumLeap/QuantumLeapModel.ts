import type { QuantumLeapParams } from '../../config/gameConfigs/quantumLeap.ts';
import { GAME_COLORS } from '../shared/designSystem.ts';
import type { Rect } from '../shared/geometry.ts';

export type JumpDirection = 'up-left' | 'up' | 'up-right';

export const ALL_JUMP_DIRECTIONS: readonly JumpDirection[] = [
  'up-left',
  'up',
  'up-right',
];

export const FLANKER_COLOR_PALETTE: readonly string[] = [
  GAME_COLORS.palette[0], // Cyan #0EA5E9
  GAME_COLORS.palette[1], // Amber #F59E0B
  GAME_COLORS.palette[2], // Emerald #10B981
  GAME_COLORS.palette[3], // Rose #F43F5E
];

export interface QuantumLeapArrow {
  direction: JumpDirection;
  color: string;
  colorIndex: number;
  isTarget: boolean;
}

export interface QuantumLeapRow {
  id: number;
  traps: boolean[];
}

export interface QuantumLeapRound {
  targetDirection: JumpDirection;
  targetCol: number;
  targetArrowIndex: number;
  playerColor: string;
  playerColorIndex: number;
  colorFilterMode: boolean;
  arrows: QuantumLeapArrow[];
  nextRowTraps: boolean[];
}

export interface QuantumLeapLayout {
  cueRect: Rect;
  stimulusRect: Rect;
  gridRect: Rect;
  cellWidth: number;
  cellHeight: number;
  buttonRects: Record<JumpDirection, Rect>;
  landingTileRects: Partial<Record<JumpDirection, Rect>>;
}

export function directionToDeltaCol(dir: JumpDirection): -1 | 0 | 1 {
  switch (dir) {
    case 'up-left':
      return -1;
    case 'up':
      return 0;
    case 'up-right':
      return 1;
  }
}

export function directionToAngleRad(dir: JumpDirection): number {
  switch (dir) {
    case 'up-left':
      return (-3 * Math.PI) / 4;
    case 'up':
      return -Math.PI / 2;
    case 'up-right':
      return -Math.PI / 4;
  }
}

export function getValidDirectionsForCol(
  col: number,
  gridCols: number,
): JumpDirection[] {
  const valid: JumpDirection[] = [];
  if (col - 1 >= 0) {
    valid.push('up-left');
  }
  if (col >= 0 && col < gridCols) {
    valid.push('up');
  }
  if (col + 1 < gridCols) {
    valid.push('up-right');
  }
  return valid;
}

export function generateQuantumLeapRound(
  playerCol: number,
  params: QuantumLeapParams,
  rng: () => number = Math.random,
): QuantumLeapRound {
  const cols = Math.max(3, params.gridCols);
  const clampedCol = Math.max(0, Math.min(cols - 1, playerCol));
  const validDirs = getValidDirectionsForCol(clampedCol, cols);
  const targetDirection =
    validDirs[Math.floor(rng() * validDirs.length) % validDirs.length];
  const targetCol = clampedCol + directionToDeltaCol(targetDirection);

  const otherDirs = ALL_JUMP_DIRECTIONS.filter((d) => d !== targetDirection);
  const numArrows = Math.max(1, params.numArrows);

  let playerColorIndex = 0;
  let playerColor: string = GAME_COLORS.accent;
  let targetArrowIndex = Math.floor(numArrows / 2);

  if (params.colorFilterMode) {
    playerColorIndex = Math.floor(rng() * FLANKER_COLOR_PALETTE.length);
    playerColor = FLANKER_COLOR_PALETTE[playerColorIndex];
    targetArrowIndex = Math.floor(rng() * numArrows);
  }

  const distractorColorIndices = FLANKER_COLOR_PALETTE.map(
    (_, idx) => idx,
  ).filter((idx) => idx !== playerColorIndex);

  const arrows: QuantumLeapArrow[] = [];
  for (let i = 0; i < numArrows; i++) {
    if (i === targetArrowIndex) {
      arrows.push({
        direction: targetDirection,
        color: playerColor,
        colorIndex: playerColorIndex,
        isTarget: true,
      });
    } else {
      const isIncongruent = rng() < params.incongruentChance;
      const dir = isIncongruent
        ? otherDirs[Math.floor(rng() * otherDirs.length) % otherDirs.length]
        : targetDirection;
      if (params.colorFilterMode) {
        const ci =
          distractorColorIndices[
            Math.floor(rng() * distractorColorIndices.length) %
              distractorColorIndices.length
          ];
        arrows.push({
          direction: dir,
          color: FLANKER_COLOR_PALETTE[ci],
          colorIndex: ci,
          isTarget: false,
        });
      } else {
        arrows.push({
          direction: dir,
          color: GAME_COLORS.accent,
          colorIndex: 0,
          isTarget: false,
        });
      }
    }
  }

  const nextRowTraps: boolean[] = Array.from({ length: cols }, (_, c) => {
    if (c === targetCol) {
      return false; // Target landing lane is NEVER a trap
    }
    return rng() < params.trapProbability;
  });

  return {
    targetDirection,
    targetCol,
    targetArrowIndex,
    playerColor,
    playerColorIndex,
    colorFilterMode: params.colorFilterMode,
    arrows,
    nextRowTraps,
  };
}

export function computeQuantumLeapLayout(
  width: number,
  height: number,
  gridCols: number,
  visibleRows: number,
  playerCol: number,
): QuantumLeapLayout {
  const safeW = Math.max(200, width);
  const safeH = Math.max(260, height);
  const padX = 14;
  const cueRect: Rect = { x: padX, y: 10, width: safeW - padX * 2, height: 30 };
  const stimulusRect: Rect = {
    x: padX,
    y: 48,
    width: safeW - padX * 2,
    height: 60,
  };

  const buttonH = Math.max(46, Math.min(64, Math.round(safeH * 0.13)));
  const buttonY = safeH - buttonH - 12;
  const gridTop = 118;
  const gridHeight = Math.max(100, buttonY - gridTop - 10);
  const gridRect: Rect = {
    x: padX + 2,
    y: gridTop,
    width: safeW - (padX + 2) * 2,
    height: gridHeight,
  };

  const cellWidth = gridRect.width / gridCols;
  const cellHeight = gridRect.height / visibleRows;

  const gap = 8;
  const btnW = (safeW - padX * 2 - gap * 2) / 3;
  const buttonRects: Record<JumpDirection, Rect> = {
    'up-left': { x: padX, y: buttonY, width: btnW, height: buttonH },
    up: { x: padX + btnW + gap, y: buttonY, width: btnW, height: buttonH },
    'up-right': {
      x: padX + (btnW + gap) * 2,
      y: buttonY,
      width: btnW,
      height: buttonH,
    },
  };

  const targetRowIndex = Math.max(0, visibleRows - 3); // row above player (playerRow = visibleRows - 2)
  const landingTileRects: Partial<Record<JumpDirection, Rect>> = {};
  for (const dir of getValidDirectionsForCol(playerCol, gridCols)) {
    const c = playerCol + directionToDeltaCol(dir);
    landingTileRects[dir] = {
      x: gridRect.x + c * cellWidth + 2,
      y: gridRect.y + targetRowIndex * cellHeight + 2,
      width: cellWidth - 4,
      height: cellHeight - 4,
    };
  }

  return {
    cueRect,
    stimulusRect,
    gridRect,
    cellWidth,
    cellHeight,
    buttonRects,
    landingTileRects,
  };
}
