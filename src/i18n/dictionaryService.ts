import { enDictionary } from './dictionaries/en.ts';
import { huDictionary } from './dictionaries/hu.ts';
import type {
  DictionaryCorpus,
  DictionaryService,
  Locale,
  MemoryWordSet,
  VerbalVoyagerRoundData,
} from './types.ts';

const CORPORA: Record<Locale, DictionaryCorpus> = {
  hu: huDictionary,
  en: enDictionary,
};

function localeTagFor(lang: Locale): string {
  return lang === 'hu' ? 'hu-HU' : 'en-US';
}

export function normalizeDictionaryWord(lang: Locale, word: string): string {
  return word.trim().normalize('NFC').toLocaleUpperCase(localeTagFor(lang));
}

function shuffleArray<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export class DefaultDictionaryService implements DictionaryService {
  private readonly validWordSets: Record<Locale, Set<string>>;
  private readonly allCheckWords: Record<Locale, string[]>;

  constructor() {
    this.validWordSets = {
      hu: this.buildValidSet('hu'),
      en: this.buildValidSet('en'),
    };
    this.allCheckWords = {
      hu: Array.from(this.validWordSets.hu),
      en: Array.from(this.validWordSets.en),
    };
  }

  private buildValidSet(lang: Locale): Set<string> {
    const corpus = CORPORA[lang];
    const set = new Set<string>();
    const sources = [
      corpus.taskWords,
      corpus.extraCheckWords,
      corpus.wordSymbolMemory.targets,
      corpus.wordSymbolMemory.lures,
    ];
    for (const list of sources) {
      for (const word of list) {
        const norm = normalizeDictionaryWord(lang, word);
        if (norm.length > 0) {
          set.add(norm);
        }
      }
    }
    return set;
  }

  getTaskWords(
    lang: Locale,
    minLen: number,
    maxLen: number,
    count: number,
  ): string[] {
    if (count <= 0) {
      return [];
    }
    const corpus = CORPORA[lang];
    const seen = new Set<string>();
    const eligible: string[] = [];

    for (const raw of corpus.taskWords) {
      const norm = normalizeDictionaryWord(lang, raw);
      const len = [...norm].length;
      if (len >= minLen && len <= maxLen && !seen.has(norm)) {
        seen.add(norm);
        eligible.push(norm);
      }
    }

    return shuffleArray(eligible).slice(0, count);
  }

  isValidWord(lang: Locale, word: string): boolean {
    const norm = normalizeDictionaryWord(lang, word);
    if (norm.length === 0) {
      return false;
    }
    return this.validWordSets[lang].has(norm);
  }

  getAlphabet(lang: Locale): string[] {
    return [...CORPORA[lang].alphabet];
  }

  getSingleLetters(lang: Locale): string[] {
    return [...CORPORA[lang].singleLetters];
  }

  getDigraphs(lang: Locale): string[] {
    return [...CORPORA[lang].digraphs];
  }

  getAlphabetTiles(lang: Locale, itemSize: 1 | 2 | 3): string[] {
    const corpus = CORPORA[lang];
    if (itemSize === 1) {
      return [...corpus.singleLetters];
    }
    if (itemSize === 2) {
      const twoChar = [
        ...corpus.digraphs.filter((d) => [...d].length === 2),
        ...corpus.syllableTiles.filter((s) => [...s].length === 2),
      ];
      return Array.from(new Set(twoChar));
    }
    const multiChar = [
      ...corpus.digraphs,
      ...corpus.syllableTiles.filter((s) => {
        const l = [...s].length;
        return l >= 2 && l <= 3;
      }),
    ];
    return Array.from(new Set(multiChar));
  }

  tokenizeIntoTiles(
    lang: Locale,
    word: string,
    maxTileSize: 1 | 2 | 3 = 2,
  ): string[] {
    const norm = normalizeDictionaryWord(lang, word);
    const chars = [...norm];
    if (maxTileSize === 1) {
      return chars;
    }

    const corpus = CORPORA[lang];
    const digraphSet = new Set(corpus.digraphs);
    const syllableSet = new Set(corpus.syllableTiles);

    const tiles: string[] = [];
    let i = 0;

    while (i < chars.length) {
      let matched: string | null = null;

      if (maxTileSize >= 3 && i + 3 <= chars.length) {
        const tri = chars.slice(i, i + 3).join('');
        if (digraphSet.has(tri) || syllableSet.has(tri)) {
          matched = tri;
        }
      }

      if (!matched && maxTileSize >= 2 && i + 2 <= chars.length) {
        const di = chars.slice(i, i + 2).join('');
        if (digraphSet.has(di)) {
          matched = di;
        } else if (maxTileSize === 3 && syllableSet.has(di)) {
          matched = di;
        }
      }

      if (matched) {
        tiles.push(matched);
        i += [...matched].length;
      } else {
        tiles.push(chars[i]);
        i += 1;
      }
    }

    return tiles;
  }

  getWordSymbolMemoryPool(lang: Locale): {
    targets: readonly string[];
    lures: readonly string[];
  } {
    const pool = CORPORA[lang].wordSymbolMemory;
    return {
      targets: [...pool.targets],
      lures: [...pool.lures],
    };
  }

  getMemoryWordSet(
    lang: Locale,
    targetCount = 20,
    lureCount = 40,
  ): MemoryWordSet {
    const pool = CORPORA[lang].wordSymbolMemory;
    return {
      targets: shuffleArray(pool.targets).slice(0, targetCount),
      lures: shuffleArray(pool.lures).slice(0, lureCount),
    };
  }

  getLetterDistractor(lang: Locale, targetChar: string): string {
    const norm = normalizeDictionaryWord(lang, targetChar);
    const corpus = CORPORA[lang];
    const confusables = corpus.confusableLetters[norm];
    if (confusables && confusables.length > 0) {
      const idx = Math.floor(Math.random() * confusables.length);
      return confusables[idx];
    }
    const candidates = corpus.singleLetters.filter((l) => l !== norm);
    const idx = Math.floor(Math.random() * candidates.length);
    return candidates[idx] ?? 'A';
  }

  canFormWord(
    lang: Locale,
    word: string,
    letterPool: readonly string[],
  ): boolean {
    const normWord = normalizeDictionaryWord(lang, word);
    const wordChars = [...normWord];
    if (wordChars.length === 0) {
      return false;
    }

    const counts = new Map<string, number>();
    for (const rawTile of letterPool) {
      const normTile = normalizeDictionaryWord(lang, rawTile);
      for (const ch of [...normTile]) {
        counts.set(ch, (counts.get(ch) ?? 0) + 1);
      }
    }

    for (const ch of wordChars) {
      const avail = counts.get(ch) ?? 0;
      if (avail <= 0) {
        return false;
      }
      counts.set(ch, avail - 1);
    }

    return true;
  }

  private countLetters(word: string): Map<string, number> {
    const counts = new Map<string, number>();
    for (const ch of [...word]) {
      counts.set(ch, (counts.get(ch) ?? 0) + 1);
    }
    return counts;
  }

  private mergeLetterCounts(
    a: ReadonlyMap<string, number>,
    b: ReadonlyMap<string, number>,
  ): { merged: Map<string, number>; total: number; added: number } {
    const merged = new Map<string, number>(a);
    let baseTotal = 0;
    for (const count of a.values()) {
      baseTotal += count;
    }
    let total = baseTotal;
    for (const [ch, countB] of b.entries()) {
      const countA = merged.get(ch) ?? 0;
      if (countB > countA) {
        merged.set(ch, countB);
        total += countB - countA;
      }
    }
    return { merged, total, added: total - baseTotal };
  }

  private pickNearMissLures(
    lang: Locale,
    candidates: readonly string[],
    pool: readonly string[],
    lureCount: number,
  ): string[] {
    if (lureCount <= 0) {
      return [];
    }
    const poolSet = new Set(pool);
    const lureAll = candidates
      .filter((w) => !this.canFormWord(lang, w, pool))
      .map((w) => {
        const chars = [...w];
        const overlap = chars.filter((c) => poolSet.has(c)).length;
        return { word: w, score: chars.length > 0 ? overlap / chars.length : 0 };
      })
      .sort((a, b) => b.score - a.score)
      .map((item) => item.word);

    const nearMissPool = lureAll.slice(0, Math.max(lureCount * 4, 12));
    return shuffleArray(nearMissPool).slice(0, lureCount);
  }

  getVerbalVoyagerPool(
    lang: Locale,
    formableCount: number,
    lureCount: number,
    minLen = 3,
    maxLen = 7,
    poolSize?: number,
  ): VerbalVoyagerRoundData {
    const corpus = CORPORA[lang];
    const safeFormableCount = Number.isFinite(formableCount) ? formableCount : 0;
    const safeLureCount = Number.isFinite(lureCount) ? lureCount : 0;
    const targetFormableCount = Math.max(0, Math.floor(safeFormableCount));
    const targetLureCount = Math.max(0, Math.floor(safeLureCount));
    const requestedPoolSize =
      poolSize !== undefined && Number.isFinite(poolSize)
        ? Math.max(1, Math.floor(poolSize))
        : undefined;

    const fillerLetters = shuffleArray(corpus.singleLetters);
    const ensureNonEmptyPool = (rawPool: readonly string[]): string[] => {
      if (rawPool.length > 0) {
        return [...rawPool];
      }
      const fallbackCount = requestedPoolSize ?? 6;
      const picked = fillerLetters.slice(0, fallbackCount);
      return picked.length > 0 ? picked : ['A'];
    };

    if (minLen > maxLen) {
      return {
        pool: shuffleArray(ensureNonEmptyPool([])),
        formable: [],
        lures: [],
      };
    }

    const candidates = this.allCheckWords[lang].filter((w) => {
      const len = [...w].length;
      return len >= minLen && len <= maxLen;
    });

    if (candidates.length === 0) {
      return {
        pool: shuffleArray(ensureNonEmptyPool([])),
        formable: [],
        lures: [],
      };
    }

    const maxPoolLimit = requestedPoolSize ?? 9;

    if (targetFormableCount === 0) {
      const targetSize = requestedPoolSize ?? 7;
      for (const seed of shuffleArray(candidates).slice(0, 40)) {
        const baseLetters = [...seed];
        if (baseLetters.length > targetSize) {
          continue;
        }
        const pool = [...baseLetters];
        for (const extra of fillerLetters) {
          if (pool.length >= targetSize) {
            break;
          }
          pool.push(extra);
        }
        const lures = this.pickNearMissLures(lang, candidates, pool, targetLureCount);
        if (lures.length >= targetLureCount) {
          return {
            pool: shuffleArray(ensureNonEmptyPool(pool)),
            formable: [],
            lures,
          };
        }
      }
      const fallbackPool = ensureNonEmptyPool(fillerLetters.slice(0, targetSize));
      return {
        pool: shuffleArray(fallbackPool),
        formable: [],
        lures: this.pickNearMissLures(lang, candidates, fallbackPool, targetLureCount),
      };
    }

    const seedCandidates = Array.from(
      new Set([
        ...candidates,
        ...corpus.taskWords.map((w) => normalizeDictionaryWord(lang, w)),
      ]),
    ).filter((w) => {
      const len = [...w].length;
      return len >= Math.max(1, Math.min(minLen, 4)) && len <= maxPoolLimit;
    });

    const seeds = shuffleArray(seedCandidates).slice(0, 120);

    for (const seed of seeds) {
      const baseLetters = [...seed];
      const targetPoolSize =
        requestedPoolSize ?? Math.max(6, Math.min(9, baseLetters.length + 2));
      if (baseLetters.length > targetPoolSize) {
        continue;
      }

      const pool = [...baseLetters];
      for (const extra of fillerLetters) {
        if (pool.length >= targetPoolSize) {
          break;
        }
        pool.push(extra);
      }

      const formableAll = candidates.filter((w) =>
        this.canFormWord(lang, w, pool),
      );
      if (formableAll.length < targetFormableCount) {
        continue;
      }

      const pickedLures = this.pickNearMissLures(
        lang,
        candidates,
        pool,
        targetLureCount,
      );
      if (pickedLures.length < targetLureCount) {
        continue;
      }

      const pickedFormable = shuffleArray(formableAll)
        .slice(0, targetFormableCount)
        .filter((w) => this.canFormWord(lang, w, pool));

      if (pickedFormable.length === targetFormableCount) {
        return {
          pool: shuffleArray(ensureNonEmptyPool(pool)),
          formable: pickedFormable,
          lures: pickedLures.filter((w) => !this.canFormWord(lang, w, pool)),
        };
      }
    }

    // Best-fit multiset union packing fallback: guarantees every returned formable word
    // strictly satisfies canFormWord(lang, w, pool) === true and pool.length > 0.
    const candidateCounts = candidates.map((word) => ({
      word,
      len: [...word].length,
      counts: this.countLetters(word),
    }));
    const fittingStarts = shuffleArray(
      candidateCounts.filter((c) => c.len <= maxPoolLimit),
    ).slice(0, 30);

    let bestAttempt: {
      pool: string[];
      formable: string[];
      lures: string[];
    } | null = null;

    for (const start of fittingStarts) {
      let poolCounts = new Map(start.counts);
      const chosen = [start.word];
      const chosenSet = new Set(chosen);

      while (chosen.length < targetFormableCount) {
        let minAdded = Number.POSITIVE_INFINITY;
        const bestNext: Array<{ word: string; merged: Map<string, number> }> = [];

        for (const cand of candidateCounts) {
          if (chosenSet.has(cand.word)) {
            continue;
          }
          const { merged, total, added } = this.mergeLetterCounts(
            poolCounts,
            cand.counts,
          );
          if (total > maxPoolLimit) {
            continue;
          }
          if (added < minAdded) {
            minAdded = added;
            bestNext.length = 0;
            bestNext.push({ word: cand.word, merged });
          } else if (added === minAdded) {
            bestNext.push({ word: cand.word, merged });
          }
        }

        if (bestNext.length === 0) {
          break;
        }
        const pick = bestNext[Math.floor(Math.random() * bestNext.length)];
        poolCounts = pick.merged;
        chosen.push(pick.word);
        chosenSet.add(pick.word);
      }

      const pool: string[] = [];
      for (const [ch, count] of poolCounts.entries()) {
        for (let k = 0; k < count; k++) {
          pool.push(ch);
        }
      }

      const desiredMinPool = requestedPoolSize ?? Math.min(maxPoolLimit, 6);
      for (const extra of fillerLetters) {
        if (pool.length >= desiredMinPool) {
          break;
        }
        const nextPool = [...pool, extra];
        const remainingLures = candidates.filter(
          (w) => !this.canFormWord(lang, w, nextPool),
        ).length;
        if (remainingLures >= targetLureCount) {
          pool.push(extra);
        } else {
          break;
        }
      }

      const verifiedFormable = shuffleArray(
        candidates.filter((w) => this.canFormWord(lang, w, pool)),
      ).slice(0, targetFormableCount);
      const verifiedLures = this.pickNearMissLures(
        lang,
        candidates,
        pool,
        targetLureCount,
      ).filter((w) => !this.canFormWord(lang, w, pool));

      if (
        verifiedFormable.length >= targetFormableCount &&
        verifiedLures.length >= targetLureCount
      ) {
        return {
          pool: shuffleArray(ensureNonEmptyPool(pool)),
          formable: verifiedFormable,
          lures: verifiedLures,
        };
      }

      if (
        !bestAttempt ||
        verifiedFormable.length + verifiedLures.length >
          bestAttempt.formable.length + bestAttempt.lures.length
      ) {
        bestAttempt = {
          pool: ensureNonEmptyPool(pool),
          formable: verifiedFormable,
          lures: verifiedLures,
        };
      }
    }

    if (bestAttempt) {
      const chosenAttempt = bestAttempt;
      return {
        pool: shuffleArray(ensureNonEmptyPool(chosenAttempt.pool)),
        formable: chosenAttempt.formable.filter((w) =>
          this.canFormWord(lang, w, chosenAttempt.pool),
        ),
        lures: chosenAttempt.lures.filter(
          (w) => !this.canFormWord(lang, w, chosenAttempt.pool),
        ),
      };
    }

    const minimalPool = ensureNonEmptyPool([]);
    return {
      pool: shuffleArray(minimalPool),
      formable: shuffleArray(
        candidates.filter((w) => this.canFormWord(lang, w, minimalPool)),
      ).slice(0, targetFormableCount),
      lures: this.pickNearMissLures(lang, candidates, minimalPool, targetLureCount),
    };
  }
}

export const dictionaryService = new DefaultDictionaryService();
