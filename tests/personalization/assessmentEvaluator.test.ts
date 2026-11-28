import { describe, expect, it } from 'vitest';
import { CFQ_ITEMS } from '../../src/config/cfqItems.ts';
import { configProvider } from '../../src/config/configProvider.ts';
import type { AgeGroup, ExerciseMeta } from '../../src/config/types.ts';
import type { WorkoutResult } from '../../src/persistence/types.ts';
import {
  aggregateAssessmentPerfsByGroup,
  checkDelayedRecallValidity,
  computeComplementaryWeights,
  computeDomainComputation,
  computeDomainScores,
  isCfqComplete,
  normalizeHistogram,
  scoreCfq,
  selectInitialTier,
  toInternalPerfScore,
} from '../../src/personalization/index.ts';

function makeMeta(
  groupId: number,
  domainWeights: Partial<Record<1 | 2 | 3 | 4, number>>,
): ExerciseMeta {
  return {
    groupId,
    id: `Game${groupId}`,
    milestone: 'M3',
    title: { hu: `Játék ${groupId}`, en: `Game ${groupId}` },
    shortDescription: { hu: 'leírás', en: 'desc' },
    fullDescription: { hu: 'részletes', en: 'full' },
    instructions: { hu: 'utasítás', en: 'instr' },
    domainWeights,
    accessibility: {
      UsesColors: false,
      UsesArithmetic: false,
      UsesDictionary: false,
      UsesComprehensionFeature: false,
    },
    accuracyThresholds: [0.3, 0.9],
    assessmentOnly: false,
    workoutIds: { easy: 200 + groupId, medium: 100 + groupId, hard: 300 + groupId },
    totalLevels: 10,
    minD: 0,
    maxD: 9,
    multiplierSteps: [5, 5, 5],
    warmUpRounds: 1,
    unlocked: true,
  };
}

describe('assessmentEvaluator', () => {
  describe('scoreCfq & isCfqComplete', () => {
    it('partitions CFQ_ITEMS as 8 / 9 / 8 across subscales 101 / 102 / 103', () => {
      const counts = { 101: 0, 102: 0, 103: 0 };
      for (const item of CFQ_ITEMS) {
        counts[item.subscaleId] += 1;
      }
      expect(counts).toEqual({ 101: 8, 102: 9, 103: 8 });
    });

    it('returns 0 for all 0s and 10000 for all 4s', () => {
      const zeros: Record<number, number> = {};
      const fours: Record<number, number> = {};
      for (const item of CFQ_ITEMS) {
        zeros[item.id] = 0;
        fours[item.id] = 4;
      }
      expect(scoreCfq(zeros)).toEqual({ 101: 0, 102: 0, 103: 0 });
      expect(scoreCfq(fours)).toEqual({ 101: 10000, 102: 10000, 103: 10000 });
      expect(isCfqComplete(zeros)).toBe(true);
      expect(isCfqComplete(fours)).toBe(true);
    });

    it('computes exact mixed subscale scores and clamps out-of-range / NaN inputs', () => {
      const answers: Record<number, number> = {};
      for (const item of CFQ_ITEMS) {
        if (item.subscaleId === 101) answers[item.id] = 2; // 10000 * 16 / 32 = 5000
        if (item.subscaleId === 102) answers[item.id] = 1; // 10000 * 9 / 36 = 2500
        if (item.subscaleId === 103) answers[item.id] = 3; // 10000 * 24 / 32 = 7500
      }
      expect(scoreCfq(answers)).toEqual({ 101: 5000, 102: 2500, 103: 7500 });

      // Clamping test using actual subscale 101 items
      const s101Items = CFQ_ITEMS.filter((i) => i.subscaleId === 101);
      const outOfRange: Record<number, number> = {
        [s101Items[0].id]: -5, // clamps to 0
        [s101Items[1].id]: 99, // clamps to 4
        [s101Items[2].id]: Number.NaN, // skipped
      };
      // Only 2 valid items for 101 (values 0 and 4): Round(10000 * 4 / 8) = 5000
      expect(scoreCfq(outOfRange)).toEqual({ 101: 5000, 102: 0, 103: 0 });
      expect(isCfqComplete(outOfRange)).toBe(false);
    });

    it('guards against zero items without NaN', () => {
      expect(scoreCfq({}, [])).toEqual({ 101: 0, 102: 0, 103: 0 });
      expect(isCfqComplete({}, [])).toBe(false);
    });
  });

  describe('normalizeHistogram & toInternalPerfScore', () => {
    it('applies piecewise-linear normalization around thresholdResult and maxResult', () => {
      expect(normalizeHistogram(0, 1000, 2000)).toBe(0);
      expect(normalizeHistogram(-50, 1000, 2000)).toBe(0);
      expect(normalizeHistogram(Number.NaN, 1000, 2000)).toBe(0);

      expect(normalizeHistogram(500, 1000, 2000)).toBeCloseTo(0.25, 6);
      expect(normalizeHistogram(1000, 1000, 2000)).toBeCloseTo(0.5, 6);
      expect(normalizeHistogram(1500, 1000, 2000)).toBeCloseTo(0.75, 6);
    });

    it('caps UI display at 0.99 when maxCapped=true and allows 1.0 (10000) when maxCapped=false', () => {
      expect(normalizeHistogram(2000, 1000, 2000, true)).toBe(0.99);
      expect(normalizeHistogram(5000, 1000, 2000, true)).toBe(0.99);

      expect(normalizeHistogram(2000, 1000, 2000, false)).toBe(1.0);
      expect(normalizeHistogram(5000, 1000, 2000, false)).toBe(1.0);
      expect(toInternalPerfScore(2000, 1000, 2000)).toBe(10000);
      expect(toInternalPerfScore(1000, 1000, 2000)).toBe(5000);
    });

    it('guards degenerate threshold <= 0 or maxResult <= threshold', () => {
      expect(normalizeHistogram(1, 0, 0, false)).toBe(0.5);
      expect(normalizeHistogram(2, 0, 0, false)).toBe(1.0);
      expect(normalizeHistogram(100, 100, 100, false)).toBe(0.5);
      expect(normalizeHistogram(101, 100, 100, false)).toBe(1.0);
    });

    it('normalizes monotonically across ageGroups 1..8 from configProvider', () => {
      const ageGroups: AgeGroup[] = [1, 2, 3, 4, 5, 6, 7, 8];
      for (const age of ageGroups) {
        const hist = configProvider.getHistogram(21, age);
        expect(normalizeHistogram(hist.thresholdResult, hist.thresholdResult, hist.maxResult)).toBeCloseTo(0.5, 5);
        expect(normalizeHistogram(hist.maxResult, hist.thresholdResult, hist.maxResult, true)).toBe(0.99);
        expect(toInternalPerfScore(hist.maxResult, hist.thresholdResult, hist.maxResult)).toBe(10000);
      }
    });
  });

  describe('computeDomainScores & computeComplementaryWeights', () => {
    it('computes weighted domain means, ignores unplayed games, and breaks weakestDomain ties by lowest DomainId', () => {
      const metas = [
        makeMeta(1, { 1: 70, 2: 30 }),
        makeMeta(2, { 1: 30, 3: 70 }),
        makeMeta(3, { 4: 100 }),
      ];

      // Only group 1 played -> domains 3 & 4 have 0 played weight => score 0, weakestDomain = 3 (lowest ID)
      const partial = computeDomainScores({ 1: 8000 }, metas);
      expect(partial.scores).toEqual({ 1: 8000, 2: 8000, 3: 0, 4: 0 });
      expect(partial.weakestDomain).toBe(3);

      // Weighted mean in Domain 1: (8000*70 + 4000*30) / (70+30) = 6800
      const full = computeDomainComputation({ 1: 8000, 2: 4000, 3: 5000 }, metas);
      expect(full.scores).toEqual({ 1: 6800, 2: 8000, 3: 4000, 4: 5000 });
      expect(full.weakestDomain).toBe(3);
      expect(full.avgRelativePerf).toBeCloseTo((6800 + 8000 + 4000 + 5000) / 40000, 6);
    });

    it('computes complementary priority weights summing to 1.0 with fallback when all domains are 10000', () => {
      const scores = { 1: 2000, 2: 6000, 3: 8000, 4: 4000 };
      const weights = computeComplementaryWeights(scores);
      // comp = [0.8, 0.4, 0.2, 0.6], sum = 2.0 -> normComp = [0.4, 0.2, 0.1, 0.3]
      // blend with 0.75 * normComp + 0.25 * 0.25
      expect(weights[1]).toBeCloseTo(0.75 * 0.4 + 0.0625, 6);
      expect(weights[2]).toBeCloseTo(0.75 * 0.2 + 0.0625, 6);
      expect(weights[3]).toBeCloseTo(0.75 * 0.1 + 0.0625, 6);
      expect(weights[4]).toBeCloseTo(0.75 * 0.3 + 0.0625, 6);
      expect(weights[1] + weights[2] + weights[3] + weights[4]).toBeCloseTo(1, 6);

      // All 10000 guard -> uniform 0.25 without NaN
      const maxed = computeComplementaryWeights({ 1: 10000, 2: 10000, 3: 10000, 4: 10000 });
      expect(maxed).toEqual({ 1: 0.25, 2: 0.25, 3: 0.25, 4: 0.25 });

      // p=0 equals predefined, p=1 equals normComp
      const p0 = computeComplementaryWeights(scores, { 1: 0.4, 2: 0.3, 3: 0.2, 4: 0.1 }, 0);
      expect(p0[1]).toBeCloseTo(0.4, 6);
      expect(p0[4]).toBeCloseTo(0.1, 6);
    });
  });

  describe('selectInitialTier, checkDelayedRecallValidity & aggregateAssessmentPerfsByGroup', () => {
    it('selects initial tier across default [0, 1] and custom [0.35, 0.75] thresholds', () => {
      expect(selectInitialTier(0)).toBe('medium');
      expect(selectInitialTier(0.5)).toBe('medium');
      expect(selectInitialTier(1)).toBe('medium');
      expect(selectInitialTier(Number.NaN)).toBe('medium');

      expect(selectInitialTier(0.34, [0.35, 0.75])).toBe('easy');
      expect(selectInitialTier(0.35, [0.35, 0.75])).toBe('medium');
      expect(selectInitialTier(0.75, [0.35, 0.75])).toBe('medium');
      expect(selectInitialTier(0.76, [0.35, 0.75])).toBe('hard');
    });

    it('enforces exact 10800s (3h) delayed recall validity window for 1234', () => {
      const t0 = 1_700_000_000_000;
      expect(checkDelayedRecallValidity(null, t0)).toMatchObject({
        valid: false,
        shouldSkip: true,
      });
      expect(checkDelayedRecallValidity(t0, t0 + 10_800_000)).toMatchObject({
        valid: true,
        shouldSkip: false,
        elapsedSeconds: 10800,
      });
      expect(checkDelayedRecallValidity(t0, t0 + 10_800_001)).toMatchObject({
        valid: false,
        shouldSkip: true,
      });
      expect(checkDelayedRecallValidity(t0, t0 - 1000)).toMatchObject({
        valid: false,
        shouldSkip: true,
      });
    });

    it('aggregates 1134 & 1234 under groupId 34 cleanly', () => {
      const h1134 = configProvider.getHistogram(1134, 3);
      const h1234 = configProvider.getHistogram(1234, 3);
      const baseResult: Omit<WorkoutResult, 'id' | 'workoutId' | 'score'> = {
        groupId: 34,
        exerciseId: 'WordSymbolMemory',
        tier: 'assessment',
        mode: 'assessment',
        normalizedPerf: 0,
        internalScore: 0,
        accuracy: 0.8,
        avgReactionMs: 900,
        startDifficulty: 1,
        reachedDifficulty: 1,
        goodRuns: 10,
        badRuns: 2,
        totalRounds: 12,
        correctRounds: 10,
        durationMs: 60000,
        completedAt: 1000,
      };
      const aggregated = aggregateAssessmentPerfsByGroup(
        [
          { ...baseResult, id: 'r1', workoutId: 1134, score: h1134.thresholdResult }, // 5000
          { ...baseResult, id: 'r2', workoutId: 1234, score: h1234.maxResult }, // 10000
        ],
        3,
      );
      expect(aggregated[34]).toBe(7500);
    });
  });
});
