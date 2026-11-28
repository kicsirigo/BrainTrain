import { describe, it, expect } from 'vitest';
import { configProvider } from '../src/config/configProvider.ts';
import { CFQ_SUBSCALES, CFQ_LIKERT_OPTIONS } from '../src/config/cfqItems.ts';
import type { AgeGroup, DomainId } from '../src/config/types.ts';

const CORRUPT_HU_REGEX = /[õûÕÛ]/;

const EXPECTED_M3_IDS = [
  'QuantumLeap',
  'PathFinder',
  'PathFinderReverse',
  'Rotator',
  'FormFusion',
  'MissingLink',
  'QuickSwitch',
  'Symbolism',
  'Memobox',
  'Shuffler',
];
const EXPECTED_M4_IDS = [
  'WordSymbolMemory',
  'AlphabetSoup',
  'Wordsmith',
  'VerbalVoyager',
  'WordMemoBox',
  'ColorCraze',
  'Memoflow',
  'MathBlitz',
  'Formula',
  'ChainReaction',
  'Parita',
];
const EXPECTED_ALL_21_IDS = [...EXPECTED_M3_IDS, ...EXPECTED_M4_IDS];

describe('TrainingConfig invariants', () => {
  it('matches Blueprint Cycle 1 and Normal Cycle intensities', () => {
    const cfg = configProvider.getTrainingConfig();
    expect(cfg.cycle1).toEqual({
      sessionsCount: 4,
      exercisesPerSession: 5,
      cycleDays: 4,
    });
    expect(cfg.normalCycles.easy).toEqual({
      sessionsCount: 18,
      exercisesPerSession: 5,
      cycleDays: 7,
    });
    expect(cfg.normalCycles.normal).toEqual({
      sessionsCount: 22,
      exercisesPerSession: 5,
      cycleDays: 7,
    });
    expect(cfg.normalCycles.intense).toEqual({
      sessionsCount: 21,
      exercisesPerSession: 6,
      cycleDays: 7,
    });
    expect(cfg.normalCycles.max).toEqual({
      sessionsCount: 18,
      exercisesPerSession: 8,
      cycleDays: 7,
    });
    expect(cfg.workout_repeat_factor).toBe(2);
    expect(cfg.cfq.repeat_days).toBe(28);
    expect(cfg.PersonalisationPercentage).toBeGreaterThan(0);
    expect(cfg.PersonalisationPercentage).toBeLessThanOrEqual(1);
    expect(cfg.dynamic_balancing_initial_thresholds).toHaveLength(2);
    expect(cfg.dynamic_balancing_initial_thresholds[0]).toBeLessThanOrEqual(
      cfg.dynamic_balancing_initial_thresholds[1],
    );
  });

  it('contains exact Cycle 1 (4x60s) and Cycle 2+ (5-step, 10800s delayed expiry) assessments', () => {
    const cfg = configProvider.getTrainingConfig();
    expect(cfg.cycle1Assessments.map((a) => a.workoutId)).toEqual([
      1025, 1021, 1005, 1013,
    ]);
    cfg.cycle1Assessments.forEach((a) => expect(a.durationSec).toBe(60));

    expect(cfg.cycle2PlusAssessments.map((a) => a.workoutId)).toEqual([
      1134, 1133, 1111, 1132, 1234,
    ]);
    const delayed = cfg.cycle2PlusAssessments.find((a) => a.workoutId === 1234)!;
    expect(delayed.expirySeconds).toBe(10800);
    expect(delayed.skipMemorizePhase).toBe(true);
    expect(delayed.dependsOnWorkoutId).toBe(1134);
  });

  it('unlocks all 19 active training games in popularity list with zero paywall', () => {
    const cfg = configProvider.getTrainingConfig();
    const activeMetas = configProvider.getActiveTrainingMetas();
    expect(activeMetas).toHaveLength(19);
    expect(cfg.workout_group_ids_by_popularity).toHaveLength(19);
    expect(new Set(cfg.workout_group_ids_by_popularity).size).toBe(19);

    const activeGroupIds = new Set(activeMetas.map((m) => m.groupId));
    for (const gid of cfg.workout_group_ids_by_popularity) {
      expect(activeGroupIds.has(gid)).toBe(true);
    }
    activeMetas.forEach((m) => expect(m.unlocked).toBe(true));
  });

  it('includes 12 bilingual onboarding motivation survey questions & non-empty achievements', () => {
    const cfg = configProvider.getTrainingConfig();
    expect(cfg.onboardingSurveyQuestions).toHaveLength(12);
    cfg.onboardingSurveyQuestions.forEach((q) => {
      expect(q.analyticsOnly).toBe(true);
      expect(q.question.hu.trim().length).toBeGreaterThan(5);
      expect(q.question.en.trim().length).toBeGreaterThan(5);
      expect(CORRUPT_HU_REGEX.test(q.question.hu)).toBe(false);
      expect(q.options.length).toBeGreaterThanOrEqual(3);
      q.options.forEach((o) => {
        expect(o.label.hu.trim().length).toBeGreaterThan(0);
        expect(o.label.en.trim().length).toBeGreaterThan(0);
        expect(CORRUPT_HU_REGEX.test(o.label.hu)).toBe(false);
      });
    });

    expect(cfg.achievements.length).toBeGreaterThanOrEqual(12);
    cfg.achievements.forEach((a) => {
      expect(a.title.hu.trim().length).toBeGreaterThan(0);
      expect(a.title.en.trim().length).toBeGreaterThan(0);
      expect(CORRUPT_HU_REGEX.test(a.title.hu + a.description.hu)).toBe(false);
    });
  });
});

describe('GameConfigs validation (all 21 Blueprint games)', () => {
  it('contains all 21 planned games with unique IDs and groupIds', () => {
    const allMetas = configProvider.getAllExerciseMetas();
    expect(allMetas).toHaveLength(21);
    expect(new Set(allMetas.map((m) => m.groupId)).size).toBe(21);
    expect(new Set(allMetas.map((m) => m.id)).size).toBe(21);

    const ids = new Set(allMetas.map((m) => m.id));
    EXPECTED_ALL_21_IDS.forEach((expectedId) =>
      expect(ids.has(expectedId)).toBe(true),
    );
  });

  it('enforces domain weights summing to exactly 100% across domains 1..4', () => {
    for (const meta of configProvider.getAllExerciseMetas()) {
      const entries = Object.entries(meta.domainWeights);
      expect(entries.length).toBeGreaterThanOrEqual(1);
      const sum = entries.reduce((acc, [d, w]) => {
        expect([1, 2, 3, 4]).toContain(Number(d) as DomainId);
        expect(w).toBeGreaterThan(0);
        expect(w).toBeLessThanOrEqual(100);
        return acc + (w ?? 0);
      }, 0);
      expect(sum).toBe(100);
    }
  });

  it('enforces accuracy thresholds, including Memobox [0.60, 0.90]', () => {
    const memobox = configProvider.getExerciseMetaById('Memobox');
    expect(memobox.accuracyThresholds).toEqual([0.6, 0.9]);

    for (const meta of configProvider.getAllExerciseMetas()) {
      const [low, high] = meta.accuracyThresholds;
      expect(low).toBeGreaterThan(0);
      expect(low).toBeLessThan(high);
      expect(high).toBeLessThanOrEqual(1);
    }
  });

  it('validates Easy (2xx), Medium (1xx), Hard (3xx) and Assessment configs + monotonic levels', () => {
    for (const meta of configProvider.getAllExerciseMetas()) {
      if (!meta.assessmentOnly) {
        for (const tier of ['easy', 'medium', 'hard'] as const) {
          const cfg = configProvider.getExerciseConfig(meta.groupId, tier);
          expect(cfg.durationSec).toBe(90);
          expect(cfg.terminatorClassNames).toContain('TimeBasedTerminator');
          expect(cfg.levels).toHaveLength(meta.totalLevels);
          expect(cfg.minD).toBeGreaterThanOrEqual(0);
          expect(cfg.maxD).toBeLessThan(cfg.levels.length);
          expect(cfg.minD).toBeLessThanOrEqual(cfg.defaultStartD);
          expect(cfg.defaultStartD).toBeLessThanOrEqual(cfg.maxD);
          expect(cfg.multiplierSteps.length).toBe(3);

          for (let i = 1; i < cfg.levels.length; i++) {
            expect(cfg.levels[i].score).toBeGreaterThanOrEqual(
              cfg.levels[i - 1].score,
            );
          }
        }
        expect(
          configProvider.getExerciseConfigByWorkoutId(200 + meta.groupId)
            .tierOrMode,
        ).toBe('easy');
        expect(
          configProvider.getExerciseConfigByWorkoutId(100 + meta.groupId)
            .tierOrMode,
        ).toBe('medium');
        expect(
          configProvider.getExerciseConfigByWorkoutId(300 + meta.groupId)
            .tierOrMode,
        ).toBe('hard');
      }

      if (meta.workoutIds.assessment?.length) {
        for (const assessId of meta.workoutIds.assessment) {
          const cfg = configProvider.getExerciseConfigByWorkoutId(assessId);
          expect(cfg.mode).toBe('Assessment');
          if (assessId === 1234) expect(cfg.skipMemorizePhase).toBe(true);
        }
      }
    }
  });
});

describe('Histograms validation (21 games + 9 assessments × 8 age groups)', () => {
  const ageGroups: AgeGroup[] = [1, 2, 3, 4, 5, 6, 7, 8];
  const assessmentIds = [
    1005, 1013, 1021, 1025, 1111, 1132, 1133, 1134, 1234,
  ];

  it('has valid 0 < thresholdResult < maxResult for all 21 games across age groups 1..8', () => {
    for (const meta of configProvider.getAllExerciseMetas()) {
      for (const age of ageGroups) {
        const entry = configProvider.getHistogram(meta.groupId, age);
        expect(entry.ageGroup).toBe(age);
        expect(entry.thresholdResult).toBeGreaterThan(0);
        expect(entry.maxResult).toBeGreaterThan(entry.thresholdResult);
      }
    }
  });

  it('has valid entries for all 9 assessment IDs across age groups 1..8', () => {
    for (const assessId of assessmentIds) {
      for (const age of ageGroups) {
        const entry = configProvider.getHistogram(assessId, age);
        expect(entry.thresholdResult).toBeGreaterThan(0);
        expect(entry.maxResult).toBeGreaterThan(entry.thresholdResult);
      }
    }
  });
});

describe('CFQ 25-item validation', () => {
  it('contains all 25 items (10001..10025) mapped to subscales 101, 102, 103 in hu & en', () => {
    const items = configProvider.getCfqItems();
    expect(items).toHaveLength(25);
    expect(items.map((i) => i.id)).toEqual(
      Array.from({ length: 25 }, (_, idx) => 10001 + idx),
    );
    expect(CFQ_SUBSCALES.map((s) => s.id)).toEqual([101, 102, 103]);
    expect(CFQ_LIKERT_OPTIONS.map((o) => o.value)).toEqual([0, 1, 2, 3, 4]);

    const counts: Record<number, number> = { 101: 0, 102: 0, 103: 0 };
    for (const item of items) {
      expect([101, 102, 103]).toContain(item.subscaleId);
      counts[item.subscaleId]++;
      expect(item.text.hu.trim().length).toBeGreaterThan(10);
      expect(item.text.en.trim().length).toBeGreaterThan(10);
      expect(CORRUPT_HU_REGEX.test(item.text.hu)).toBe(false);
    }
    expect(counts[101]).toBeGreaterThan(0);
    expect(counts[102]).toBeGreaterThan(0);
    expect(counts[103]).toBeGreaterThan(0);
  });
});

describe('Extras Catalog validation (10 categories + quizzes)', () => {
  it('contains 10 unlocked categories with bilingual lessons and valid mini-quizzes', () => {
    const extras = configProvider.getExtrasCatalog();
    expect(extras).toHaveLength(10);
    expect(new Set(extras.map((c) => c.id)).size).toBe(10);

    for (const cat of extras) {
      expect(cat.unlocked).toBe(true);
      expect(cat.title.hu.trim().length).toBeGreaterThan(0);
      expect(cat.title.en.trim().length).toBeGreaterThan(0);
      expect(CORRUPT_HU_REGEX.test(cat.title.hu + cat.description.hu)).toBe(
        false,
      );
      expect(cat.lessons.length).toBeGreaterThanOrEqual(2);
      expect(cat.quiz.length).toBeGreaterThanOrEqual(2);

      for (const lesson of cat.lessons) {
        expect(lesson.steps.length).toBeGreaterThanOrEqual(2);
        expect(lesson.actionableBooster.hu.trim().length).toBeGreaterThan(5);
        expect(lesson.actionableBooster.en.trim().length).toBeGreaterThan(5);
        expect(CORRUPT_HU_REGEX.test(lesson.title.hu + lesson.summary.hu)).toBe(
          false,
        );
      }

      for (const q of cat.quiz) {
        expect(q.options.length).toBeGreaterThanOrEqual(3);
        expect(q.correctIndex).toBeGreaterThanOrEqual(0);
        expect(q.correctIndex).toBeLessThan(q.options.length);
        expect(q.question.hu.trim().length).toBeGreaterThan(5);
        expect(q.question.en.trim().length).toBeGreaterThan(5);
        expect(CORRUPT_HU_REGEX.test(q.question.hu)).toBe(false);
      }
    }
  });
});

describe('Story Chapters validation (34 bilingual chapters)', () => {
  it('contains 34 chapters (1..34) with monotonic unlocks and clean hu/en copy', () => {
    const chapters = configProvider.getStoryChapters();
    expect(chapters).toHaveLength(34);
    expect(chapters.map((c) => c.chapter)).toEqual(
      Array.from({ length: 34 }, (_, i) => i + 1),
    );

    for (let i = 0; i < chapters.length; i++) {
      const ch = chapters[i];
      expect(ch.title.hu.trim().length).toBeGreaterThan(0);
      expect(ch.title.en.trim().length).toBeGreaterThan(0);
      expect(ch.caption.hu.trim().length).toBeGreaterThan(0);
      expect(ch.caption.en.trim().length).toBeGreaterThan(0);
      expect(
        CORRUPT_HU_REGEX.test(ch.title.hu + ch.caption.hu + ch.narrative.hu),
      ).toBe(false);
      if (i > 0) {
        expect(ch.unlockBrainLevel).toBeGreaterThanOrEqual(
          chapters[i - 1].unlockBrainLevel,
        );
        expect(ch.unlockCycle).toBeGreaterThanOrEqual(
          chapters[i - 1].unlockCycle,
        );
      }
    }
  });
});

describe('ConfigProvider error guards', () => {
  it('throws on unknown groupId, workoutId, invalid ageGroup, or invalid tierOrMode', () => {
    expect(() => configProvider.getExerciseMeta(999)).toThrow();
    expect(() => configProvider.getExerciseConfigByWorkoutId(9999)).toThrow();
    expect(() => configProvider.getHistogram(21, 9 as AgeGroup)).toThrow();
    expect(() =>
      configProvider.getExerciseConfig(1, 'invalid_tier' as never),
    ).toThrow(/Invalid tierOrMode/i);
  });

  it('configures Symbolism 1111 with 8 pairs + TimeBasedTerminator and WordSymbolMemory 1134 with 75 items', () => {
    const sym1111 = configProvider.getExerciseConfigByWorkoutId(1111);
    expect(sym1111.minD).toBe(8);
    expect(sym1111.maxD).toBe(8);
    expect(sym1111.defaultStartD).toBe(8);
    expect(sym1111.durationSec).toBe(120);
    expect(sym1111.terminatorClassNames).toContain('TimeBasedTerminator');
    expect(sym1111.terminatorClassNames).toContain('AssessmentTerminator');
    expect(
      (sym1111.levels[sym1111.defaultStartD].params as { numPairs: number })
        .numPairs,
    ).toBe(8);

    const wsm1134 = configProvider.getExerciseConfigByWorkoutId(1134);
    expect(wsm1134.minD).toBe(1);
    expect(wsm1134.maxD).toBe(1);
    expect(wsm1134.defaultStartD).toBe(1);
    expect(
      (
        wsm1134.levels[wsm1134.defaultStartD].params as {
          totalTestItems: number;
          numWords: number;
          numSymbols: number;
          lureCount: number;
        }
      ),
    ).toMatchObject({
      numWords: 20,
      numSymbols: 15,
      lureCount: 40,
      totalTestItems: 75,
    });
  });

  it('makes all 34 StoryChapters reachable along the Blueprint BrainLevel(cycleId) curve', () => {
    const brainLevelForCycle = (cycleId: number): number => {
      if (cycleId < 1) return 0;
      if (cycleId <= 9) return cycleId;
      if (cycleId <= 17) return 10 + Math.floor((cycleId - 10) / 2);
      if (cycleId <= 29) return 14 + Math.floor((cycleId - 18) / 3);
      if (cycleId <= 49) return 18 + Math.floor((cycleId - 30) / 10);
      return 20;
    };

    const reached = new Set<number>();
    for (let cycle = 0; cycle <= 60; cycle++) {
      const bl = brainLevelForCycle(cycle);
      const ch = configProvider.getStoryChapterForBrainLevel(bl, cycle);
      reached.add(ch.chapter);
    }

    expect(reached.size).toBe(34);
    for (let chapterNum = 1; chapterNum <= 34; chapterNum++) {
      expect(reached.has(chapterNum)).toBe(true);
    }
    expect(configProvider.getStoryChapterForBrainLevel(19, 49).chapter).toBe(33);
    expect(configProvider.getStoryChapterForBrainLevel(20, 50).chapter).toBe(34);
  });
});
