import type { AlphabetSoupParams } from '../../config/gameConfigs/alphabetSoup.ts';
import type { Locale } from '../../config/types.ts';
import {
  dictionaryService,
  normalizeDictionaryWord,
} from '../../i18n/dictionaryService.ts';
import type { Rect } from '../shared/geometry.ts';

export interface AlphabetSoupTile {
  id: string;
  text: string;
  row: number;
  col: number;
}

export interface AlphabetSoupRound {
  tiles: AlphabetSoupTile[];
  gridRows: number;
  gridCols: number;
  seededTargetWords: string[];
  minWordLen: number;
  maxWordLen: number;
  itemSize: 1 | 2 | 3;
  itemMovement: boolean;
  itemSwitching: boolean;
  moveIntervalMs: number;
}

export interface AlphabetSoupLayout {
  cueRect: Rect;
  wordBarRect: Rect;
  cellRects: Rect[];
  clearRect: Rect;
  submitRect: Rect;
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

export function generateAlphabetSoupRound(
  params: AlphabetSoupParams,
  locale: Locale,
  rng: () => number,
): AlphabetSoupRound {
  const totalCells = params.gridRows * params.gridCols;
  const rawEligible = dictionaryService
    .getTaskWords(locale, params.minWordLen, params.maxWordLen, 500)
    .sort();
  const candidates = shuffleWithRng(rawEligible, rng);

  const chosenWords: string[] = [];
  const tileTexts: string[] = [];

  for (const word of candidates) {
    const tokens = dictionaryService.tokenizeIntoTiles(
      locale,
      word,
      params.itemSize,
    );
    if (tokens.length > 0 && tileTexts.length + tokens.length <= totalCells) {
      chosenWords.push(word);
      tileTexts.push(...tokens);
      if (chosenWords.length >= 2 || tileTexts.length >= Math.floor(totalCells * 0.7)) {
        break;
      }
    }
  }

  // Fallback if no candidate fit (should not happen given 3x3=9 >= maxWordLen 5)
  if (chosenWords.length === 0 && candidates.length > 0) {
    const fallbackWord = candidates[0];
    const tokens = dictionaryService
      .tokenizeIntoTiles(locale, fallbackWord, params.itemSize)
      .slice(0, totalCells);
    chosenWords.push(fallbackWord);
    tileTexts.push(...tokens);
  }

  const singleLetters = dictionaryService.getSingleLetters(locale);
  const multiTiles =
    params.itemSize > 1
      ? dictionaryService.getAlphabetTiles(locale, params.itemSize)
      : singleLetters;

  while (tileTexts.length < totalCells) {
    const useMulti = params.itemSize > 1 && multiTiles.length > 0 && rng() < 0.45;
    const pool = useMulti ? multiTiles : singleLetters;
    const pick = pool[Math.floor(rng() * pool.length)] ?? 'A';
    tileTexts.push(pick);
  }

  const shuffledTexts = shuffleWithRng(tileTexts, rng);
  const tiles: AlphabetSoupTile[] = shuffledTexts.map((text, idx) => ({
    id: `tile-${idx}`,
    text,
    row: Math.floor(idx / params.gridCols),
    col: idx % params.gridCols,
  }));

  return {
    tiles,
    gridRows: params.gridRows,
    gridCols: params.gridCols,
    seededTargetWords: chosenWords,
    minWordLen: params.minWordLen,
    maxWordLen: params.maxWordLen,
    itemSize: params.itemSize,
    itemMovement: params.itemMovement,
    itemSwitching: params.itemSwitching,
    moveIntervalMs: params.moveIntervalMs,
  };
}

export function applyAlphabetSoupMotion(
  tiles: AlphabetSoupTile[],
  gridRows: number,
  gridCols: number,
  params: Pick<AlphabetSoupParams, 'itemMovement' | 'itemSwitching'>,
  rng: () => number,
): boolean {
  let moved = false;

  if (params.itemMovement && gridRows > 0 && gridCols > 1) {
    const shiftRow = rng() < 0.5 || gridRows <= 1;
    if (shiftRow) {
      const r = Math.floor(rng() * gridRows);
      for (const t of tiles) {
        if (t.row === r) {
          t.col = (t.col + 1) % gridCols;
        }
      }
      moved = true;
    } else {
      const c = Math.floor(rng() * gridCols);
      for (const t of tiles) {
        if (t.col === c) {
          t.row = (t.row + 1) % gridRows;
        }
      }
      moved = true;
    }
  }

  if (params.itemSwitching && tiles.length >= 2) {
    const idxA = Math.floor(rng() * tiles.length);
    let idxB = Math.floor(rng() * tiles.length);
    if (idxB === idxA) {
      idxB = (idxA + 1) % tiles.length;
    }
    const a = tiles[idxA];
    const b = tiles[idxB];
    const tmpRow = a.row;
    const tmpCol = a.col;
    a.row = b.row;
    a.col = b.col;
    b.row = tmpRow;
    b.col = tmpCol;
    moved = true;
  }

  return moved;
}

export function getFormedWord(
  tiles: readonly AlphabetSoupTile[],
  selectedTileIds: readonly string[],
): string {
  const byId = new Map<string, AlphabetSoupTile>(
    tiles.map((t) => [t.id, t]),
  );
  return selectedTileIds.map((id) => byId.get(id)?.text ?? '').join('');
}

export function validateAlphabetSoupSubmission(
  formedRaw: string,
  minWordLen: number,
  locale: Locale,
  foundWords: ReadonlySet<string>,
): 'valid' | 'tooShort' | 'alreadyFound' | 'invalidWord' {
  const normalized = normalizeDictionaryWord(locale, formedRaw);
  const charCount = [...normalized].length;
  if (charCount < minWordLen) {
    return 'tooShort';
  }
  if (!dictionaryService.isValidWord(locale, normalized)) {
    return 'invalidWord';
  }
  if (foundWords.has(normalized)) {
    return 'alreadyFound';
  }
  return 'valid';
}

export function computeAlphabetSoupLayout(
  width: number,
  height: number,
  gridRows: number,
  gridCols: number,
): AlphabetSoupLayout {
  const safeW = Math.max(240, width);
  const safeH = Math.max(320, height);
  const marginX = 14;

  const cueRect: Rect = {
    x: marginX,
    y: 10,
    width: safeW - marginX * 2,
    height: 40,
  };

  const wordBarRect: Rect = {
    x: marginX,
    y: cueRect.y + cueRect.height + 8,
    width: safeW - marginX * 2,
    height: 44,
  };

  const btnHeight = 46;
  const btnY = safeH - btnHeight - 14;
  const btnGap = 12;
  const btnW = (safeW - marginX * 2 - btnGap) / 2;
  const clearRect: Rect = {
    x: marginX,
    y: btnY,
    width: btnW,
    height: btnHeight,
  };
  const submitRect: Rect = {
    x: marginX + btnW + btnGap,
    y: btnY,
    width: btnW,
    height: btnHeight,
  };

  const gridTop = wordBarRect.y + wordBarRect.height + 12;
  const gridBottom = btnY - 12;
  const availW = safeW - marginX * 2;
  const availH = Math.max(120, gridBottom - gridTop);
  const gap = 7;

  const cellW = Math.floor((availW - gap * (gridCols - 1)) / gridCols);
  const cellH = Math.floor((availH - gap * (gridRows - 1)) / gridRows);
  const cellSize = Math.max(30, Math.min(cellW, cellH, 74));
  const totalGridW = cellSize * gridCols + gap * (gridCols - 1);
  const totalGridH = cellSize * gridRows + gap * (gridRows - 1);
  const startX = Math.round((safeW - totalGridW) / 2);
  const startY = Math.round(gridTop + (availH - totalGridH) / 2);

  const cellRects: Rect[] = [];
  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < gridCols; c++) {
      cellRects.push({
        x: startX + c * (cellSize + gap),
        y: startY + r * (cellSize + gap),
        width: cellSize,
        height: cellSize,
      });
    }
  }

  return {
    cueRect,
    wordBarRect,
    cellRects,
    clearRect,
    submitRect,
  };
}
