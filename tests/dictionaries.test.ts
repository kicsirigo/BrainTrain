import { describe, it, expect } from 'vitest';
import {
  dictionaryService,
  enDictionary,
} from '../src/i18n/index.ts';

describe('DictionaryService bilingual corpora', () => {
  it('provides >=25 targets and >=45 disjoint valid lures for WordSymbolMemory in hu & en', () => {
    for (const lang of ['hu', 'en'] as const) {
      const pool = dictionaryService.getWordSymbolMemoryPool(lang);
      expect(pool.targets.length).toBeGreaterThanOrEqual(25);
      expect(pool.lures.length).toBeGreaterThanOrEqual(45);

      const targetSet = new Set(pool.targets);
      const lureSet = new Set(pool.lures);
      expect(targetSet.size).toBe(pool.targets.length);
      expect(lureSet.size).toBe(pool.lures.length);

      const overlap = pool.targets.filter((w) => lureSet.has(w));
      expect(overlap).toHaveLength(0);

      for (const word of [...pool.targets, ...pool.lures]) {
        expect(dictionaryService.isValidWord(lang, word)).toBe(true);
      }

      const memSet = dictionaryService.getMemoryWordSet(lang, 20, 40);
      expect(memSet.targets).toHaveLength(20);
      expect(memSet.lures).toHaveLength(40);
      const sampledLureSet = new Set(memSet.lures);
      expect(
        memSet.targets.filter((w) => sampledLureSet.has(w)),
      ).toHaveLength(0);
    }
  });

  it('covers length buckets 3..8+ with >=10 words per bucket for WordMemoBox', () => {
    const buckets: Array<[number, number]> = [
      [3, 3],
      [4, 4],
      [5, 5],
      [6, 6],
      [7, 7],
      [8, 14],
    ];

    for (const lang of ['hu', 'en'] as const) {
      for (const [minLen, maxLen] of buckets) {
        const words = dictionaryService.getTaskWords(lang, minLen, maxLen, 10);
        expect(words).toHaveLength(10);
        for (const w of words) {
          const len = [...w].length;
          expect(len).toBeGreaterThanOrEqual(minLen);
          expect(len).toBeLessThanOrEqual(maxLen);
          expect(dictionaryService.isValidWord(lang, w)).toBe(true);
        }
      }
      expect(dictionaryService.getTaskWords(lang, 3, 5, 0)).toHaveLength(0);
    }
  });

  it('validates words with NFC normalization and strict diacritic sensitivity', () => {
    expect(dictionaryService.isValidWord('hu', 'erdő')).toBe(true);
    expect(dictionaryService.isValidWord('hu', 'ERDŐ')).toBe(true);
    expect(dictionaryService.isValidWord('hu', '  erdo\u030B  ')).toBe(true);
    expect(dictionaryService.isValidWord('hu', 'erdõ')).toBe(false);
    expect(dictionaryService.isValidWord('hu', 'urhajo')).toBe(false);
    expect(dictionaryService.isValidWord('hu', 'xyzabc')).toBe(false);

    expect(dictionaryService.isValidWord('en', 'apple')).toBe(true);
    expect(dictionaryService.isValidWord('en', 'APPLE')).toBe(true);
    expect(dictionaryService.isValidWord('en', 'qzxx')).toBe(false);
  });

  it('supports Hungarian digraphs and digraph-aware tile tokenization for AlphabetSoup', () => {
    const huAlphabet = dictionaryService.getAlphabet('hu');
    for (const digraph of ['CS', 'DZ', 'DZS', 'GY', 'LY', 'NY', 'SZ', 'TY', 'ZS']) {
      expect(huAlphabet).toContain(digraph);
    }
    for (const vowel of ['Á', 'É', 'Í', 'Ó', 'Ö', 'Ő', 'Ú', 'Ü', 'Ű']) {
      expect(huAlphabet).toContain(vowel);
    }

    const enAlphabet = dictionaryService.getAlphabet('en');
    expect(enAlphabet).toHaveLength(26);

    const huSingles = dictionaryService.getSingleLetters('hu');
    expect(huSingles.every((l) => [...l].length === 1)).toBe(true);
    for (const foreign of ['Q', 'W', 'X', 'Y']) {
      expect(huSingles).not.toContain(foreign);
    }

    const tiles1 = dictionaryService.tokenizeIntoTiles('hu', 'CSILLAG', 2);
    expect(tiles1).toContain('CS');
    expect(tiles1.join('')).toBe('CSILLAG');

    const tiles2 = dictionaryService.tokenizeIntoTiles('hu', 'SZIVÁRVÁNY', 2);
    expect(tiles2).toContain('SZ');
    expect(tiles2).toContain('NY');
    expect(tiles2.join('')).toBe('SZIVÁRVÁNY');
  });

  it('returns distinct single-character distractors for Wordsmith', () => {
    for (const lang of ['hu', 'en'] as const) {
      const words = dictionaryService.getTaskWords(lang, 4, 6, 5);
      for (const word of words) {
        for (const ch of [...word]) {
          const distractor = dictionaryService.getLetterDistractor(lang, ch);
          expect([...distractor]).toHaveLength(1);
          expect(distractor).not.toBe(ch);
        }
      }
    }
  });

  it('enforces exact accent & multiplicity rules in VerbalVoyager pools', () => {
    expect(dictionaryService.canFormWord('hu', 'ÁG', ['A', 'G'])).toBe(false);
    expect(dictionaryService.canFormWord('hu', 'ÁG', ['Á', 'G'])).toBe(true);

    expect(dictionaryService.canFormWord('en', 'TREE', ['T', 'R', 'E'])).toBe(false);
    expect(dictionaryService.canFormWord('en', 'TREE', ['T', 'R', 'E', 'E'])).toBe(true);

    for (const lang of ['hu', 'en'] as const) {
      const round = dictionaryService.getVerbalVoyagerPool(lang, 2, 2, 3, 7);
      expect(round.formable).toHaveLength(2);
      expect(round.lures).toHaveLength(2);
      expect(round.pool.length).toBeGreaterThanOrEqual(6);

      for (const w of round.formable) {
        expect(dictionaryService.isValidWord(lang, w)).toBe(true);
        expect(dictionaryService.canFormWord(lang, w, round.pool)).toBe(true);
      }
      for (const w of round.lures) {
        expect(dictionaryService.isValidWord(lang, w)).toBe(true);
        expect(dictionaryService.canFormWord(lang, w, round.pool)).toBe(false);
      }
    }
  });

  it('maintains VerbalVoyager pool and formability invariants across 5-6 and 6-7 letter rounds and edge cases', () => {
    const combos: Array<[number, number, number, number]> = [
      [3, 1, 5, 5],
      [3, 1, 5, 6],
      [3, 1, 6, 6],
      [3, 1, 6, 7],
    ];

    for (const lang of ['hu', 'en'] as const) {
      for (const [fc, lc, minL, maxL] of combos) {
        for (let trial = 0; trial < 30; trial++) {
          const round = dictionaryService.getVerbalVoyagerPool(
            lang,
            fc,
            lc,
            minL,
            maxL,
          );
          expect(round.pool.length).toBeGreaterThan(0);
          expect(round.formable).toHaveLength(fc);
          expect(round.lures).toHaveLength(lc);
          for (const w of round.formable) {
            expect(dictionaryService.isValidWord(lang, w)).toBe(true);
            expect(dictionaryService.canFormWord(lang, w, round.pool)).toBe(
              true,
            );
          }
          for (const w of round.lures) {
            expect(dictionaryService.isValidWord(lang, w)).toBe(true);
            expect(dictionaryService.canFormWord(lang, w, round.pool)).toBe(
              false,
            );
          }
        }
      }

      // Edge case: minLen > maxLen still returns non-empty pool
      const inverted = dictionaryService.getVerbalVoyagerPool(lang, 2, 2, 6, 4);
      expect(inverted.pool.length).toBeGreaterThan(0);
      expect(inverted.formable).toHaveLength(0);
      expect(inverted.lures).toHaveLength(0);

      // Edge case: NoGo mode (formableCount === 0)
      const nogo = dictionaryService.getVerbalVoyagerPool(lang, 0, 4, 3, 6);
      expect(nogo.pool.length).toBeGreaterThan(0);
      expect(nogo.formable).toHaveLength(0);
      expect(nogo.lures).toHaveLength(4);
      for (const w of nogo.lures) {
        expect(dictionaryService.canFormWord(lang, w, nogo.pool)).toBe(false);
      }

      // Explicit poolSize parameter
      const sized = dictionaryService.getVerbalVoyagerPool(
        lang,
        2,
        2,
        3,
        6,
        7,
      );
      expect(sized.pool).toHaveLength(7);
      for (const w of sized.formable) {
        expect(dictionaryService.canFormWord(lang, w, sized.pool)).toBe(true);
      }
      for (const w of sized.lures) {
        expect(dictionaryService.canFormWord(lang, w, sized.pool)).toBe(false);
      }
    }

    // No duplicate syllable tiles in enDictionary
    expect(new Set(enDictionary.syllableTiles).size).toBe(
      enDictionary.syllableTiles.length,
    );
  });

  it('rejects ungrammatical/invalid Hungarian forms and passes 100-trial VerbalVoyager stress for 5-7 letter rounds', () => {
    const invalidHungarianForms = ['TERMES', 'TÉREM', 'TÁRSOK', 'MÁSLAT', 'ÁLMAT'];
    for (const w of invalidHungarianForms) {
      expect(dictionaryService.isValidWord('hu', w)).toBe(false);
    }

    const validReplacements = [
      'TERMESZ',
      'TERMÉS',
      'MÉRET',
      'TÁRSAK',
      'ROSTÁK',
      'MÁSOLAT',
      'ÁLMOT',
    ];
    for (const w of validReplacements) {
      expect(dictionaryService.isValidWord('hu', w)).toBe(true);
    }

    const combos: Array<[number, number]> = [
      [5, 5],
      [5, 6],
      [6, 6],
      [6, 7],
    ];
    for (const [minL, maxL] of combos) {
      for (let trial = 0; trial < 100; trial++) {
        const round = dictionaryService.getVerbalVoyagerPool('hu', 3, 1, minL, maxL);
        expect(round.pool.length).toBeGreaterThan(0);
        expect(round.formable).toHaveLength(3);
        expect(round.lures).toHaveLength(1);
        for (const w of round.formable) {
          expect(dictionaryService.isValidWord('hu', w)).toBe(true);
          expect(dictionaryService.canFormWord('hu', w, round.pool)).toBe(true);
        }
        for (const w of round.lures) {
          expect(dictionaryService.isValidWord('hu', w)).toBe(true);
          expect(dictionaryService.canFormWord('hu', w, round.pool)).toBe(false);
        }
      }
    }

    // Defensive guard for non-finite counts
    const nonFiniteRound = dictionaryService.getVerbalVoyagerPool(
      'hu',
      Number.NaN,
      Number.POSITIVE_INFINITY,
      3,
      6,
    );
    expect(nonFiniteRound.pool.length).toBeGreaterThan(0);
    expect(nonFiniteRound.formable).toHaveLength(0);
    expect(nonFiniteRound.lures).toHaveLength(0);
  });
});
