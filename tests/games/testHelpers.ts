import { vi } from 'vitest';
import { configProvider } from '../../src/config/configProvider.ts';
import type { ExerciseConfig, Tier } from '../../src/config/types.ts';

export interface MockCanvasSpy {
  ctx: CanvasRenderingContext2D;
  drawnTexts: string[];
}

export function createMockCanvas2dContext(): MockCanvasSpy {
  const drawnTexts: string[] = [];
  const ctx = {
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    lineCap: 'butt' as CanvasLineCap,
    lineJoin: 'miter' as CanvasLineJoin,
    font: '12px sans-serif',
    textAlign: 'left' as CanvasTextAlign,
    textBaseline: 'alphabetic' as CanvasTextBaseline,
    save: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    arc: vi.fn(),
    ellipse: vi.fn(),
    rect: vi.fn(),
    clip: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    clearRect: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    scale: vi.fn(),
    setTransform: vi.fn(),
    setLineDash: vi.fn(),
    fillText: vi.fn((text: string) => {
      drawnTexts.push(text);
    }),
    measureText: vi.fn((text: string) => ({ width: text.length * 7 })),
  } as unknown as CanvasRenderingContext2D;

  return { ctx, drawnTexts };
}

export function createSeededRng(seed = 123456789): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

export function getTypedExerciseConfig<TParams>(
  groupId: number,
  tierOrMode: Tier | 'assessment',
  assessmentWorkoutId?: number,
): ExerciseConfig<TParams> {
  return configProvider.getExerciseConfig(
    groupId,
    tierOrMode,
    assessmentWorkoutId,
  ) as ExerciseConfig<TParams>;
}
