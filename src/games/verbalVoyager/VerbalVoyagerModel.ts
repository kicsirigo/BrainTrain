import type {
  VerbalVoyagerMode,
  VerbalVoyagerParams,
} from '../../config/gameConfigs/verbalVoyager.ts';
import type { Locale } from '../../config/types.ts';
import { dictionaryService } from '../../i18n/dictionaryService.ts';
import type { Rect } from '../shared/geometry.ts';

export type CardinalDirection = 'N' | 'E' | 'S' | 'W';

export interface VerbalVoyagerOption {
  direction: CardinalDirection;
  word: string;
  isFormable: boolean;
}

export interface VerbalVoyagerRound {
  mode: VerbalVoyagerMode;
  pool: string[];
  options: VerbalVoyagerOption[];
  correctOptionIdx: number | null;
  correctIsNone: boolean;
  showNoneButton: boolean;
}

export interface VerbalVoyagerLayout {
  cueRect: Rect;
  poolRect: Rect;
  optionRects: Rect[];
  noneRect: Rect | null;
}

function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function directionsForCount(numDirections: number): CardinalDirection[] {
  if (numDirections <= 2) {
    return ['W', 'E'];
  }
  if (numDirections === 3) {
    return ['N', 'W', 'E'];
  }
  return ['N', 'E', 'S', 'W'];
}

export function generateVerbalVoyagerRound(
  params: VerbalVoyagerParams,
  locale: Locale,
  rng: () => number,
  forcedMode?: VerbalVoyagerMode,
): VerbalVoyagerRound {
  let mode: VerbalVoyagerMode = forcedMode ?? 'Go';
  if (!forcedMode) {
    if (params.modes.includes('NoGo') && rng() < params.noGoChance) {
      mode = 'NoGo';
    } else if (
      params.modes.includes('Inverse') &&
      rng() < params.inverseChance
    ) {
      mode = 'Inverse';
    } else {
      mode = 'Go';
    }
  }

  const dirs = directionsForCount(params.numDirections);
  const count = dirs.length;
  const formableCount =
    mode === 'Go' ? 1 : mode === 'Inverse' ? count - 1 : 0;
  const lureCount = count - formableCount;

  let poolData = dictionaryService.getVerbalVoyagerPool(
    locale,
    formableCount,
    lureCount,
    params.wordLength,
    params.wordLength,
    params.poolSize,
  );

  if (
    poolData.formable.length < formableCount ||
    poolData.lures.length < lureCount
  ) {
    poolData = dictionaryService.getVerbalVoyagerPool(
      locale,
      formableCount,
      lureCount,
      Math.max(3, params.wordLength - 1),
      params.wordLength,
      params.poolSize,
    );
  }

  const pool = shuffleWithRng(poolData.pool, rng);
  const rawOptions = shuffleWithRng(
    [
      ...poolData.formable
        .slice(0, formableCount)
        .map((word) => ({ word, isFormable: true })),
      ...poolData.lures
        .slice(0, lureCount)
        .map((word) => ({ word, isFormable: false })),
    ],
    rng,
  );

  const options: VerbalVoyagerOption[] = rawOptions.map((item, idx) => ({
    direction: dirs[idx],
    word: item.word,
    isFormable: dictionaryService.canFormWord(locale, item.word, pool),
  }));

  let correctOptionIdx: number | null = null;
  let correctIsNone = false;
  if (mode === 'NoGo') {
    correctIsNone = true;
  } else if (mode === 'Inverse') {
    const idx = options.findIndex((o) => !o.isFormable);
    if (idx >= 0) {
      correctOptionIdx = idx;
    } else {
      correctIsNone = true;
    }
  } else {
    const idx = options.findIndex((o) => o.isFormable);
    if (idx >= 0) {
      correctOptionIdx = idx;
    } else {
      correctIsNone = true;
    }
  }

  return {
    mode,
    pool,
    options,
    correctOptionIdx,
    correctIsNone,
    showNoneButton: params.modes.includes('NoGo'),
  };
}

export function computeVerbalVoyagerLayout(
  width: number,
  height: number,
  directions: readonly CardinalDirection[],
  showNoneButton: boolean,
): VerbalVoyagerLayout {
  const safeW = Math.max(240, width);
  const safeH = Math.max(320, height);
  const isNarrow = safeW < 360;
  const marginX = isNarrow ? Math.max(8, Math.round(safeW * 0.035)) : 14;
  const sideGap = isNarrow ? 6 : 8;

  const cueRect: Rect = {
    x: marginX,
    y: 10,
    width: safeW - marginX * 2,
    height: 44,
  };

  const noneH = showNoneButton ? 46 : 0;
  const noneRect: Rect | null = showNoneButton
    ? {
        x: Math.round(safeW * 0.2),
        y: safeH - noneH - 14,
        width: Math.round(safeW * 0.6),
        height: noneH,
      }
    : null;

  const arenaTop = cueRect.y + cueRect.height + 12;
  const arenaBottom = noneRect ? noneRect.y - 12 : safeH - 14;
  const arenaH = Math.max(180, arenaBottom - arenaTop);
  const cx = safeW / 2;
  const cy = arenaTop + arenaH / 2;

  const poolW = Math.min(180, Math.round(safeW * (isNarrow ? 0.38 : 0.46)));
  const poolH = Math.min(92, Math.round(arenaH * 0.34));
  const poolRect: Rect = {
    x: Math.round(cx - poolW / 2),
    y: Math.round(cy - poolH / 2),
    width: poolW,
    height: poolH,
  };

  const cardW = Math.min(126, Math.max(72, Math.round(safeW * 0.32)));
  const cardH = Math.min(54, Math.max(40, Math.round(arenaH * 0.2)));
  const leftAvail = Math.max(40, poolRect.x - marginX - sideGap);
  const rightStart = poolRect.x + poolRect.width + sideGap;
  const rightAvail = Math.max(40, safeW - marginX - rightStart);
  const sideCardW = Math.min(cardW, leftAvail, rightAvail);

  const optionRects: Rect[] = directions.map((dir) => {
    switch (dir) {
      case 'N':
        return {
          x: Math.round(cx - cardW / 2),
          y: Math.max(arenaTop, Math.round(poolRect.y - cardH - 12)),
          width: cardW,
          height: cardH,
        };
      case 'S':
        return {
          x: Math.round(cx - cardW / 2),
          y: Math.min(arenaBottom - cardH, Math.round(poolRect.y + poolRect.height + 12)),
          width: cardW,
          height: cardH,
        };
      case 'W':
        return {
          x: marginX,
          y: Math.round(cy - cardH / 2),
          width: sideCardW,
          height: cardH,
        };
      case 'E':
        return {
          x: safeW - marginX - sideCardW,
          y: Math.round(cy - cardH / 2),
          width: sideCardW,
          height: cardH,
        };
    }
  });

  return {
    cueRect,
    poolRect,
    optionRects,
    noneRect,
  };
}
