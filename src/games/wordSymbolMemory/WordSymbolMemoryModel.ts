import type { WordSymbolMemoryParams } from '../../config/gameConfigs/wordSymbolMemory.ts';
import type { Locale } from '../../config/types.ts';
import { dictionaryService } from '../../i18n/dictionaryService.ts';
import { GAME_COLORS } from '../shared/designSystem.ts';
import type { Rect } from '../shared/geometry.ts';

export type WordSymbolId =
  | 'circle-ring'
  | 'triangle-up'
  | 'triangle-down'
  | 'square-frame'
  | 'diamond'
  | 'pentagon'
  | 'hexagon'
  | 'star-5'
  | 'star-6'
  | 'plus-cross'
  | 'x-cross'
  | 'crescent'
  | 'sunburst'
  | 'hourglass'
  | 'lightning'
  | 'heart'
  | 'arrow-up'
  | 'arrow-right'
  | 'spiral'
  | 'waves'
  | 'house'
  | 'pine-tree'
  | 'sailboat'
  | 'crown'
  | 'key-icon'
  | 'anchor'
  | 'music-note'
  | 'bell'
  | 'leaf'
  | 'cloud'
  | 'mountain'
  | 'clover-4'
  | 'eye'
  | 'shield'
  | 'gear'
  | 'ladder'
  | 'prism'
  | 'grid-2x2'
  | 'bullseye'
  | 'flag';

export interface WordSymbolDef {
  id: WordSymbolId;
  color: string;
}

const PALETTE = [
  GAME_COLORS.accent,
  '#0EA5E9',
  '#8B5CF6',
  '#10B981',
  '#F59E0B',
  '#EC4899',
  '#EF4444',
  '#14B8A6',
] as const;

const SYMBOL_IDS: readonly WordSymbolId[] = [
  'circle-ring',
  'triangle-up',
  'triangle-down',
  'square-frame',
  'diamond',
  'pentagon',
  'hexagon',
  'star-5',
  'star-6',
  'plus-cross',
  'x-cross',
  'crescent',
  'sunburst',
  'hourglass',
  'lightning',
  'heart',
  'arrow-up',
  'arrow-right',
  'spiral',
  'waves',
  'house',
  'pine-tree',
  'sailboat',
  'crown',
  'key-icon',
  'anchor',
  'music-note',
  'bell',
  'leaf',
  'cloud',
  'mountain',
  'clover-4',
  'eye',
  'shield',
  'gear',
  'ladder',
  'prism',
  'grid-2x2',
  'bullseye',
  'flag',
];

export const WORD_SYMBOL_CATALOG: readonly WordSymbolDef[] = SYMBOL_IDS.map(
  (id, idx) => ({
    id,
    color: PALETTE[idx % PALETTE.length],
  }),
);

const SYMBOL_MAP = new Map<WordSymbolId, WordSymbolDef>(
  WORD_SYMBOL_CATALOG.map((s) => [s.id, s]),
);

export function getWordSymbolDef(id: WordSymbolId): WordSymbolDef {
  return SYMBOL_MAP.get(id) ?? WORD_SYMBOL_CATALOG[0];
}

export type WordSymbolItem =
  | { kind: 'word'; value: string }
  | { kind: 'symbol'; value: WordSymbolId };

export interface WordSymbolProbe {
  item: WordSymbolItem;
  isTarget: boolean;
}

export interface WordSymbolMemorySession {
  studyItems: WordSymbolItem[];
  probes: WordSymbolProbe[];
  targetWords: string[];
  targetSymbolIds: WordSymbolId[];
  wordLuresUsed: string[];
  symbolLuresUsed: WordSymbolId[];
  memorizePerItemMs: number;
  skipMemorizePhase: boolean;
}

export interface WordSymbolMemoryLayout {
  cueRect: Rect;
  stageRect: Rect;
  yesRect: Rect;
  noRect: Rect;
}

export interface StoredWordSymbolStudySet {
  locale: Locale;
  targetWords: string[];
  targetSymbolIds: WordSymbolId[];
  wordLuresUsed: string[];
  symbolLuresUsed: WordSymbolId[];
  savedAt: number;
}

const STORAGE_KEY_PREFIX = 'braintrain_wsm_study_v1_';
const memoryStudyStore = new Map<Locale, StoredWordSymbolStudySet>();

function getSafeLocalStorage(): Storage | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function saveWordSymbolMemoryStudySet(
  studySet: StoredWordSymbolStudySet,
): void {
  const clone: StoredWordSymbolStudySet = {
    locale: studySet.locale,
    targetWords: [...studySet.targetWords],
    targetSymbolIds: [...studySet.targetSymbolIds],
    wordLuresUsed: [...studySet.wordLuresUsed],
    symbolLuresUsed: [...studySet.symbolLuresUsed],
    savedAt: studySet.savedAt,
  };
  memoryStudyStore.set(studySet.locale, clone);
  const storage = getSafeLocalStorage();
  if (storage) {
    try {
      storage.setItem(
        `${STORAGE_KEY_PREFIX}${studySet.locale}`,
        JSON.stringify(clone),
      );
    } catch {
      // Ignore storage quota or serialization errors in headless environments
    }
  }
}

export function loadWordSymbolMemoryStudySet(
  locale: Locale,
): StoredWordSymbolStudySet | null {
  const inMemory = memoryStudyStore.get(locale);
  if (inMemory) {
    return {
      ...inMemory,
      targetWords: [...inMemory.targetWords],
      targetSymbolIds: [...inMemory.targetSymbolIds],
      wordLuresUsed: [...inMemory.wordLuresUsed],
      symbolLuresUsed: [...inMemory.symbolLuresUsed],
    };
  }
  const storage = getSafeLocalStorage();
  if (!storage) {
    return null;
  }
  try {
    const raw = storage.getItem(`${STORAGE_KEY_PREFIX}${locale}`);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<StoredWordSymbolStudySet>;
    if (
      parsed &&
      parsed.locale === locale &&
      Array.isArray(parsed.targetWords) &&
      Array.isArray(parsed.targetSymbolIds)
    ) {
      const validSymbols = parsed.targetSymbolIds.filter((id): id is WordSymbolId =>
        SYMBOL_MAP.has(id as WordSymbolId),
      );
      if (validSymbols.length === parsed.targetSymbolIds.length) {
        const normalized: StoredWordSymbolStudySet = {
          locale,
          targetWords: parsed.targetWords.map(String),
          targetSymbolIds: validSymbols,
          wordLuresUsed: Array.isArray(parsed.wordLuresUsed)
            ? parsed.wordLuresUsed.map(String)
            : [],
          symbolLuresUsed: Array.isArray(parsed.symbolLuresUsed)
            ? parsed.symbolLuresUsed.filter((id): id is WordSymbolId =>
                SYMBOL_MAP.has(id as WordSymbolId),
              )
            : [],
          savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now(),
        };
        memoryStudyStore.set(locale, normalized);
        return normalized;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function clearWordSymbolMemoryStudySet(locale?: Locale): void {
  if (locale) {
    memoryStudyStore.delete(locale);
    const storage = getSafeLocalStorage();
    try {
      storage?.removeItem(`${STORAGE_KEY_PREFIX}${locale}`);
    } catch {
      // ignore
    }
    return;
  }
  memoryStudyStore.clear();
  const storage = getSafeLocalStorage();
  if (storage) {
    for (const loc of ['hu', 'en'] as const) {
      try {
        storage.removeItem(`${STORAGE_KEY_PREFIX}${loc}`);
      } catch {
        // ignore
      }
    }
  }
}

export function shuffleWithRng<T>(
  items: readonly T[],
  rng: () => number,
): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function generateWordSymbolMemorySession(
  params: WordSymbolMemoryParams,
  locale: Locale,
  rng: () => number,
  options: { useStoredStudySet?: boolean } = {},
): WordSymbolMemorySession {
  const pool = dictionaryService.getWordSymbolMemoryPool(locale);
  const wordLureCount = Math.ceil(params.lureCount / 2);
  const symbolLureCount = Math.floor(params.lureCount / 2);

  let targetWords: string[];
  let targetSymbolIds: WordSymbolId[];
  let wordLuresUsed: string[];
  let symbolLuresUsed: WordSymbolId[];

  const stored =
    options.useStoredStudySet !== false && params.skipMemorizePhase
      ? loadWordSymbolMemoryStudySet(locale)
      : null;

  if (
    stored &&
    stored.targetWords.length === params.numWords &&
    stored.targetSymbolIds.length === params.numSymbols
  ) {
    targetWords = [...stored.targetWords];
    targetSymbolIds = [...stored.targetSymbolIds];

    const targetWordSet = new Set(targetWords);
    const used1134Words = new Set(stored.wordLuresUsed);
    const allWordLures = pool.lures.filter((w) => !targetWordSet.has(w));
    const freshWordLures = shuffleWithRng(
      allWordLures.filter((w) => !used1134Words.has(w)),
      rng,
    );
    const fallbackWordLures = shuffleWithRng(
      allWordLures.filter((w) => used1134Words.has(w)),
      rng,
    );
    wordLuresUsed = [...freshWordLures, ...fallbackWordLures].slice(
      0,
      wordLureCount,
    );

    const targetSymSet = new Set<WordSymbolId>(targetSymbolIds);
    const used1134Syms = new Set<WordSymbolId>(stored.symbolLuresUsed);
    const allSymLures = WORD_SYMBOL_CATALOG.map((s) => s.id).filter(
      (id) => !targetSymSet.has(id),
    );
    const freshSymLures = shuffleWithRng(
      allSymLures.filter((id) => !used1134Syms.has(id)),
      rng,
    );
    const fallbackSymLures = shuffleWithRng(
      allSymLures.filter((id) => used1134Syms.has(id)),
      rng,
    );
    symbolLuresUsed = [...freshSymLures, ...fallbackSymLures].slice(
      0,
      symbolLureCount,
    );
  } else {
    targetWords = shuffleWithRng(pool.targets, rng).slice(0, params.numWords);
    const targetWordSet = new Set(targetWords);
    wordLuresUsed = shuffleWithRng(
      pool.lures.filter((w) => !targetWordSet.has(w)),
      rng,
    ).slice(0, wordLureCount);

    const shuffledSymbols = shuffleWithRng(
      WORD_SYMBOL_CATALOG.map((s) => s.id),
      rng,
    );
    targetSymbolIds = shuffledSymbols.slice(0, params.numSymbols);
    symbolLuresUsed = shuffledSymbols.slice(
      params.numSymbols,
      params.numSymbols + symbolLureCount,
    );
  }

  const studyItems: WordSymbolItem[] = [
    ...targetWords.map((value): WordSymbolItem => ({ kind: 'word', value })),
    ...targetSymbolIds.map(
      (value): WordSymbolItem => ({ kind: 'symbol', value }),
    ),
  ];

  const probes: WordSymbolProbe[] = shuffleWithRng(
    [
      ...targetWords.map(
        (value): WordSymbolProbe => ({
          item: { kind: 'word', value },
          isTarget: true,
        }),
      ),
      ...targetSymbolIds.map(
        (value): WordSymbolProbe => ({
          item: { kind: 'symbol', value },
          isTarget: true,
        }),
      ),
      ...wordLuresUsed.map(
        (value): WordSymbolProbe => ({
          item: { kind: 'word', value },
          isTarget: false,
        }),
      ),
      ...symbolLuresUsed.map(
        (value): WordSymbolProbe => ({
          item: { kind: 'symbol', value },
          isTarget: false,
        }),
      ),
    ],
    rng,
  );

  return {
    studyItems,
    probes,
    targetWords,
    targetSymbolIds,
    wordLuresUsed,
    symbolLuresUsed,
    memorizePerItemMs: params.memorizePerItemMs,
    skipMemorizePhase: params.skipMemorizePhase,
  };
}

export function computeWordSymbolMemoryLayout(
  width: number,
  height: number,
): WordSymbolMemoryLayout {
  const safeW = Math.max(240, width);
  const safeH = Math.max(320, height);
  const marginX = 16;

  const cueRect: Rect = {
    x: marginX,
    y: 12,
    width: safeW - marginX * 2,
    height: 46,
  };

  const btnHeight = Math.min(64, Math.max(48, Math.round(safeH * 0.13)));
  const btnY = safeH - btnHeight - 20;
  const gap = 14;
  const btnWidth = (safeW - marginX * 2 - gap) / 2;

  const yesRect: Rect = {
    x: marginX,
    y: btnY,
    width: btnWidth,
    height: btnHeight,
  };
  const noRect: Rect = {
    x: marginX + btnWidth + gap,
    y: btnY,
    width: btnWidth,
    height: btnHeight,
  };

  const stageTop = cueRect.y + cueRect.height + 16;
  const stageBottom = btnY - 18;
  const stageRect: Rect = {
    x: marginX,
    y: stageTop,
    width: safeW - marginX * 2,
    height: Math.max(140, stageBottom - stageTop),
  };

  return {
    cueRect,
    stageRect,
    yesRect,
    noRect,
  };
}
