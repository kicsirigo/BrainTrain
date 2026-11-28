import type { WordMemoBoxParams } from '../../config/gameConfigs/wordMemoBox.ts';
import type { Locale } from '../../config/types.ts';
import { dictionaryService } from '../../i18n/dictionaryService.ts';
import type { Rect } from '../shared/geometry.ts';

export type WordMemoBoxProbeKind = 'target' | 'freshLure' | 'recycledLure';

export interface WordMemoBoxProbe {
  word: string;
  expectedInBox: boolean;
  kind: WordMemoBoxProbeKind;
}

export interface WordMemoBoxCycle {
  enteringWords: string[];
  activeBoxWords: string[];
  priorCycleWords: string[];
  probes: WordMemoBoxProbe[];
  enterDurationMs: number;
}

export interface WordMemoBoxLayout {
  cueRect: Rect;
  stageRect: Rect;
  boxRect: Rect;
  yesRect: Rect;
  noRect: Rect;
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

export function generateWordMemoBoxCycle(
  params: WordMemoBoxParams,
  locale: Locale,
  priorCycleWords: readonly string[],
  rng: () => number,
): WordMemoBoxCycle {
  const allEligible = dictionaryService
    .getTaskWords(locale, params.minWordLen, params.maxWordLen, 500)
    .sort();
  const priorSet = new Set(priorCycleWords);

  const nonPriorPool = shuffleWithRng(
    allEligible.filter((w) => !priorSet.has(w)),
    rng,
  );
  const fullShuffled = shuffleWithRng(allEligible, rng);

  const enteringWords: string[] = [];
  const seenEntering = new Set<string>();
  for (const w of [...nonPriorPool, ...fullShuffled]) {
    if (enteringWords.length >= params.wordsBetweenProbes) {
      break;
    }
    if (!seenEntering.has(w)) {
      seenEntering.add(w);
      enteringWords.push(w);
    }
  }

  const activeSet = new Set(enteringWords);
  const recycledPool = shuffleWithRng(
    priorCycleWords.filter((w) => !activeSet.has(w)),
    rng,
  );

  // Rank fresh lures by mild character overlap so lures are plausible without being in activeSet or priorSet
  const activeChars = new Set(enteringWords.flatMap((w) => [...w]));
  const freshPoolRaw = allEligible
    .filter((w) => !activeSet.has(w) && !priorSet.has(w))
    .map((w) => {
      const chars = [...w];
      const overlap = chars.filter((c) => activeChars.has(c)).length;
      return { w, score: chars.length > 0 ? overlap / chars.length : 0 };
    })
    .sort((a, b) => b.score - a.score)
    .map((x) => x.w);

  const freshPool =
    freshPoolRaw.length > 0
      ? shuffleWithRng(freshPoolRaw.slice(0, Math.max(12, params.probesPerCycle * 3)), rng)
      : shuffleWithRng(
          dictionaryService
            .getTaskWords(locale, 3, 8, 100)
            .filter((w) => !activeSet.has(w)),
          rng,
        );

  const targetPool = shuffleWithRng(enteringWords, rng);
  const usedProbeWords = new Set<string>();
  const probes: WordMemoBoxProbe[] = [];

  const pickUnused = (pool: readonly string[]): string | undefined => {
    const unused = pool.find((w) => !usedProbeWords.has(w));
    return unused ?? pool[0];
  };

  for (let i = 0; i < params.probesPerCycle; i++) {
    const roll = rng();
    if (roll < params.lureProbability && freshPool.length > 0) {
      const word = pickUnused(freshPool) ?? freshPool[0];
      usedProbeWords.add(word);
      probes.push({ word, expectedInBox: false, kind: 'freshLure' });
    } else if (
      roll < params.lureProbability + params.recycledLureProbability &&
      recycledPool.length > 0
    ) {
      const word = pickUnused(recycledPool) ?? recycledPool[0];
      usedProbeWords.add(word);
      probes.push({ word, expectedInBox: false, kind: 'recycledLure' });
    } else if (roll < params.lureProbability + params.recycledLureProbability && freshPool.length > 0) {
      // Cycle 1 fallback when priorCycleWords is empty
      const word = pickUnused(freshPool) ?? freshPool[0];
      usedProbeWords.add(word);
      probes.push({ word, expectedInBox: false, kind: 'freshLure' });
    } else if (targetPool.length > 0) {
      const word = pickUnused(targetPool) ?? targetPool[0];
      usedProbeWords.add(word);
      probes.push({ word, expectedInBox: true, kind: 'target' });
    }
  }

  return {
    enteringWords,
    activeBoxWords: [...enteringWords],
    priorCycleWords: [...priorCycleWords],
    probes,
    enterDurationMs: params.enterDurationMs,
  };
}

export function computeWordMemoBoxLayout(
  width: number,
  height: number,
): WordMemoBoxLayout {
  const safeW = Math.max(240, width);
  const safeH = Math.max(320, height);
  const marginX = 16;

  const cueRect: Rect = {
    x: marginX,
    y: 10,
    width: safeW - marginX * 2,
    height: 46,
  };

  const btnH = Math.min(60, Math.max(46, Math.round(safeH * 0.12)));
  const btnY = safeH - btnH - 18;
  const gap = 14;
  const btnW = (safeW - marginX * 2 - gap) / 2;

  const yesRect: Rect = {
    x: marginX,
    y: btnY,
    width: btnW,
    height: btnH,
  };
  const noRect: Rect = {
    x: marginX + btnW + gap,
    y: btnY,
    width: btnW,
    height: btnH,
  };

  const stageTop = cueRect.y + cueRect.height + 14;
  const stageBottom = btnY - 16;
  const stageRect: Rect = {
    x: marginX,
    y: stageTop,
    width: safeW - marginX * 2,
    height: Math.max(150, stageBottom - stageTop),
  };

  const boxW = Math.min(200, Math.round(stageRect.width * 0.62));
  const boxH = Math.min(110, Math.round(stageRect.height * 0.44));
  const boxRect: Rect = {
    x: Math.round(stageRect.x + (stageRect.width - boxW) / 2),
    y: Math.round(stageRect.y + stageRect.height - boxH - 18),
    width: boxW,
    height: boxH,
  };

  return {
    cueRect,
    stageRect,
    boxRect,
    yesRect,
    noRect,
  };
}
