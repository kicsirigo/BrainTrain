import type { WordsmithParams } from '../../config/gameConfigs/wordsmith.ts';
import type { Locale } from '../../config/types.ts';
import { dictionaryService } from '../../i18n/dictionaryService.ts';
import type { Rect } from '../shared/geometry.ts';

export interface WordsmithSlot {
  slotIdx: number;
  wordIdx: number;
  charIdx: number;
  targetChar: string;
  distractorChar: string;
  targetOnTop: boolean;
  topChar: string;
  bottomChar: string;
  isSymbolMasked: boolean;
  chosenSide: 'top' | 'bottom' | null;
}

export interface WordsmithRound {
  words: string[];
  slots: WordsmithSlot[];
  vanishAfterMs: number;
  symbolMaskRatio: number;
}

export interface WordsmithSlotLayout {
  topRect: Rect;
  answerRect: Rect;
  bottomRect: Rect;
}

export interface WordsmithLayout {
  cueRect: Rect;
  slotLayouts: WordsmithSlotLayout[];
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

function replaceCharAt(chars: readonly string[], idx: number, ch: string): string {
  const copy = [...chars];
  copy[idx] = ch;
  return copy.join('');
}

function pickSafeDistractor(
  chars: readonly string[],
  charIdx: number,
  locale: Locale,
  rng: () => number,
): string {
  const targetChar = chars[charIdx];

  for (let attempt = 0; attempt < 6; attempt++) {
    const candidate = dictionaryService.getLetterDistractor(locale, targetChar);
    if (candidate !== targetChar) {
      const altWord = replaceCharAt(chars, charIdx, candidate);
      if (!dictionaryService.isValidWord(locale, altWord)) {
        return candidate;
      }
    }
  }

  const singleLetters = shuffleWithRng(
    dictionaryService.getSingleLetters(locale).filter((l) => l !== targetChar),
    rng,
  );
  for (const candidate of singleLetters) {
    const altWord = replaceCharAt(chars, charIdx, candidate);
    if (!dictionaryService.isValidWord(locale, altWord)) {
      return candidate;
    }
  }

  const fallback = dictionaryService.getLetterDistractor(locale, targetChar);
  return fallback !== targetChar ? fallback : (singleLetters[0] ?? 'X');
}

export function generateWordsmithRound(
  params: WordsmithParams,
  locale: Locale,
  rng: () => number,
): WordsmithRound {
  const eligible = dictionaryService
    .getTaskWords(locale, params.wordLength, params.wordLength, 500)
    .sort();
  const shuffled = shuffleWithRng(eligible, rng);
  const words = shuffled.slice(0, params.numWords);

  // Pad if ever fewer than numWords at exact length
  while (words.length < params.numWords) {
    const fallbackPool = dictionaryService
      .getTaskWords(locale, Math.max(3, params.wordLength - 1), params.wordLength, 50)
      .sort();
    const pick = fallbackPool[Math.floor(rng() * Math.max(1, fallbackPool.length))];
    if (pick) {
      words.push(pick);
    } else {
      break;
    }
  }

  const slots: WordsmithSlot[] = [];
  let slotIdx = 0;
  for (let wordIdx = 0; wordIdx < words.length; wordIdx++) {
    const chars = [...words[wordIdx]];
    for (let charIdx = 0; charIdx < chars.length; charIdx++) {
      const targetChar = chars[charIdx];
      const distractorChar = pickSafeDistractor(chars, charIdx, locale, rng);
      const targetOnTop = rng() < 0.5;
      slots.push({
        slotIdx,
        wordIdx,
        charIdx,
        targetChar,
        distractorChar,
        targetOnTop,
        topChar: targetOnTop ? targetChar : distractorChar,
        bottomChar: targetOnTop ? distractorChar : targetChar,
        isSymbolMasked: false,
        chosenSide: null,
      });
      slotIdx += 1;
    }
  }

  if (params.symbolMaskRatio > 0 && slots.length > 0) {
    const maskCount = Math.min(
      slots.length,
      Math.max(1, Math.round(slots.length * params.symbolMaskRatio)),
    );
    const indices = shuffleWithRng(
      slots.map((_, idx) => idx),
      rng,
    ).slice(0, maskCount);
    for (const idx of indices) {
      slots[idx].isSymbolMasked = true;
    }
  }

  return {
    words,
    slots,
    vanishAfterMs: params.vanishAfterMs,
    symbolMaskRatio: params.symbolMaskRatio,
  };
}

export function computeWordsmithLayout(
  width: number,
  height: number,
  words: readonly string[],
): WordsmithLayout {
  const safeW = Math.max(240, width);
  const safeH = Math.max(320, height);
  const marginX = 12;

  const cueRect: Rect = {
    x: marginX,
    y: 10,
    width: safeW - marginX * 2,
    height: 44,
  };

  const numRows = Math.max(1, words.length);
  const availTop = cueRect.y + cueRect.height + 16;
  const availH = safeH - availTop - 16;
  const rowGap = 16;
  const rowHeight = Math.max(
    110,
    Math.floor((availH - rowGap * (numRows - 1)) / numRows),
  );

  const slotLayouts: WordsmithSlotLayout[] = [];
  for (let wIdx = 0; wIdx < words.length; wIdx++) {
    const len = Math.max(1, [...words[wIdx]].length);
    const rowY = availTop + wIdx * (rowHeight + rowGap);
    const colGap = len >= 6 ? 5 : 8;
    const availW = safeW - marginX * 2;
    const cardW = Math.min(54, Math.floor((availW - colGap * (len - 1)) / len));
    const totalW = cardW * len + colGap * (len - 1);
    const startX = Math.round((safeW - totalW) / 2);

    const answerH = Math.min(34, Math.max(24, Math.round(rowHeight * 0.22)));
    const cardH = Math.min(
      58,
      Math.max(36, Math.floor((rowHeight - answerH - 16) / 2)),
    );
    const topY = rowY;
    const ansY = topY + cardH + 6;
    const botY = ansY + answerH + 6;

    for (let c = 0; c < len; c++) {
      const x = startX + c * (cardW + colGap);
      slotLayouts.push({
        topRect: { x, y: topY, width: cardW, height: cardH },
        answerRect: { x, y: ansY, width: cardW, height: answerH },
        bottomRect: { x, y: botY, width: cardW, height: cardH },
      });
    }
  }

  return {
    cueRect,
    slotLayouts,
  };
}
