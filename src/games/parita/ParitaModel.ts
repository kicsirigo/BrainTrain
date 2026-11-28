import type { ParitaParams } from '../../config/gameConfigs/parita.ts';
import type { Rect } from '../shared/geometry.ts';

export type ParitaVisualSymbol =
  | 'circle'
  | 'triangle'
  | 'square'
  | 'diamond'
  | 'star'
  | 'hexagon'
  | 'cross'
  | 'pentagon'
  | 'ring';

export const PARITA_VISUAL_SYMBOLS: readonly ParitaVisualSymbol[] = [
  'circle',
  'triangle',
  'square',
  'diamond',
  'star',
  'hexagon',
  'cross',
  'pentagon',
  'ring',
];

export const PARITA_PALETTE: readonly string[] = [
  '#0D77B5',
  '#10B981',
  '#F59E0B',
  '#8B5CF6',
  '#EF4444',
  '#06B6D4',
  '#EC4899',
  '#475569',
  '#6366F1',
];

export type SpokenDigit = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export interface ParitaHistoryEntry {
  visualSymbolIdx: number;
  audioDigit: SpokenDigit;
}

export interface ParitaBeat {
  visualSymbolIdx: number;
  visualSymbol: ParitaVisualSymbol;
  visualColor: string;
  audioDigit: SpokenDigit;
  isPriming: boolean;
  isVisualMatch: boolean;
  isAudioMatch: boolean;
  nBack: number;
}

export interface ParitaLayout {
  cueRect: Rect;
  stimulusRect: Rect;
  audioBadgeRect: Rect;
  visualMatchRect: Rect;
  audioMatchRect: Rect;
}

export function generateParitaBeat(
  params: ParitaParams,
  history: readonly ParitaHistoryEntry[],
  rng: () => number,
): ParitaBeat {
  const numSymbols = Math.max(
    6,
    Math.min(PARITA_VISUAL_SYMBOLS.length, Math.floor(params.numVisualSymbols)),
  );
  const numDigits = Math.max(2, Math.min(9, Math.floor(params.numAudioDigits)));
  const nBack = Math.max(1, Math.floor(params.nBack));

  if (history.length < nBack) {
    const visualSymbolIdx = Math.floor(rng() * numSymbols);
    const audioDigit = (1 + Math.floor(rng() * numDigits)) as SpokenDigit;
    return {
      visualSymbolIdx,
      visualSymbol: PARITA_VISUAL_SYMBOLS[visualSymbolIdx],
      visualColor: PARITA_PALETTE[visualSymbolIdx],
      audioDigit,
      isPriming: true,
      isVisualMatch: false,
      isAudioMatch: false,
      nBack,
    };
  }

  const target = history[history.length - nBack];
  const isVisualMatch = rng() < params.visualMatchChance;
  const isAudioMatch = rng() < params.audioMatchChance;

  let visualSymbolIdx: number;
  if (isVisualMatch) {
    visualSymbolIdx = target.visualSymbolIdx;
  } else {
    const candidates: number[] = [];
    for (let i = 0; i < numSymbols; i++) {
      if (i !== target.visualSymbolIdx) {
        candidates.push(i);
      }
    }
    visualSymbolIdx = candidates[Math.floor(rng() * candidates.length)] ?? 0;
  }

  let audioDigit: SpokenDigit;
  if (isAudioMatch) {
    audioDigit = target.audioDigit;
  } else {
    const digits: SpokenDigit[] = [];
    for (let d = 1; d <= numDigits; d++) {
      if (d !== target.audioDigit) {
        digits.push(d as SpokenDigit);
      }
    }
    audioDigit = digits[Math.floor(rng() * digits.length)] ?? 1;
  }

  return {
    visualSymbolIdx,
    visualSymbol: PARITA_VISUAL_SYMBOLS[visualSymbolIdx],
    visualColor: PARITA_PALETTE[visualSymbolIdx],
    audioDigit,
    isPriming: false,
    isVisualMatch,
    isAudioMatch,
    nBack,
  };
}

export function computeParitaLayout(
  width: number,
  height: number,
): ParitaLayout {
  const w = Math.max(240, width);
  const h = Math.max(320, height);
  const padX = 16;

  const cueRect: Rect = {
    x: padX,
    y: 12,
    width: w - padX * 2,
    height: 36,
  };

  const btnHeight = Math.min(62, Math.max(46, Math.floor(h * 0.13)));
  const btnY = h - btnHeight - 20;
  const gap = 12;
  const btnWidth = Math.floor((w - padX * 2 - gap) / 2);

  const visualMatchRect: Rect = {
    x: padX,
    y: btnY,
    width: btnWidth,
    height: btnHeight,
  };

  const audioMatchRect: Rect = {
    x: padX + btnWidth + gap,
    y: btnY,
    width: btnWidth,
    height: btnHeight,
  };

  const audioBadgeHeight = 36;
  const audioBadgeY = btnY - audioBadgeHeight - 16;
  const audioBadgeRect: Rect = {
    x: Math.max(padX, (w - 220) / 2),
    y: audioBadgeY,
    width: Math.min(220, w - padX * 2),
    height: audioBadgeHeight,
  };

  const stimTop = cueRect.y + cueRect.height + 22;
  const stimBottom = audioBadgeY - 14;
  const stimSize = Math.max(
    104,
    Math.min(184, w - padX * 4, stimBottom - stimTop),
  );

  const stimulusRect: Rect = {
    x: (w - stimSize) / 2,
    y: stimTop + Math.max(0, (stimBottom - stimTop - stimSize) / 2),
    width: stimSize,
    height: stimSize,
  };

  return {
    cueRect,
    stimulusRect,
    audioBadgeRect,
    visualMatchRect,
    audioMatchRect,
  };
}
