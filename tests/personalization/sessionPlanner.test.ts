import { describe, expect, it } from 'vitest';
import { configProvider } from '../../src/config/configProvider.ts';
import { TRAINING_CONFIG } from '../../src/config/trainingConfig.ts';
import {
  WorkoutPopularityManager,
  computeExerciseTargetWeights,
  distributeWorkouts,
  filterEligibleExercises,
  generateCyclePlan,
  getAssessmentSequence,
  normalizeDomainWeights,
  orderWorkoutsInSession,
  resolveWorkoutId,
  selectPopularityPool,
  toCycleRecord,
  toSessionRecord,
} from '../../src/personalization/index.ts';

function createSeededRng(seed = 42): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

describe('sessionPlanner', () => {
  const allMetas = configProvider.getAllExerciseMetas();
  const activeMetas = configProvider.getActiveTrainingMetas();

  it('produces exact cycle dimensions for Cycle 1 and all Normal cycle intensities', () => {
    const weights = { 1: 0.25, 2: 0.25, 3: 0.25, 4: 0.25 };
    const profile = { colorblind: false, dyscalculia: false };

    const c1 = generateCyclePlan(
      1,
      'normal',
      weights,
      profile,
      TRAINING_CONFIG.workout_group_ids_by_popularity,
      {},
      allMetas,
      { rng: createSeededRng(1) },
    );
    expect(c1.totalSessions).toBe(4);
    expect(c1.exercisesPerSession).toBe(5);
    expect(c1.cycleDays).toBe(4);
    expect(c1.sessions).toHaveLength(4);
    expect(c1.sessions[0].exercises).toHaveLength(5);

    const expected: Array<{ intensity: 'easy' | 'normal' | 'intense' | 'max'; sessions: number; perSession: number }> = [
      { intensity: 'easy', sessions: 18, perSession: 5 },
      { intensity: 'normal', sessions: 22, perSession: 5 },
      { intensity: 'intense', sessions: 21, perSession: 6 },
      { intensity: 'max', sessions: 18, perSession: 8 },
    ];

    for (const item of expected) {
      const plan = generateCyclePlan(
        2,
        item.intensity,
        weights,
        profile,
        TRAINING_CONFIG.workout_group_ids_by_popularity,
        {},
        allMetas,
        { rng: createSeededRng(7) },
      );
      expect(plan.totalSessions).toBe(item.sessions);
      expect(plan.exercisesPerSession).toBe(item.perSession);
      expect(plan.cycleDays).toBe(7);
      for (const session of plan.sessions) {
        expect(session.exercises).toHaveLength(item.perSession);
        // Never includes assessmentOnly games (33, 34)
        for (const slot of session.exercises) {
          expect(slot.groupId).not.toBe(33);
          expect(slot.groupId).not.toBe(34);
        }
        // Enforces workout_repeat_factor <= 2
        const counts = new Map<number, number>();
        for (const slot of session.exercises) {
          counts.set(slot.groupId, (counts.get(slot.groupId) ?? 0) + 1);
        }
        for (const count of counts.values()) {
          expect(count).toBeLessThanOrEqual(2);
        }
      }
    }
  });

  it('implements popularity funnel (1..3 full, 4..10 top 30% min 3, 11+ full) with ZERO paywall cap', () => {
    const manager = new WorkoutPopularityManager();
    const eligible = filterEligibleExercises(allMetas, {
      colorblind: false,
      dyscalculia: false,
    });
    expect(eligible).toHaveLength(19);

    for (const s of [1, 2, 3, 11, 15]) {
      expect(manager.getEligiblePool(eligible, s)).toHaveLength(19);
    }

    const expectedTopCount = Math.ceil(19 * 0.3); // 6
    for (const s of [4, 7, 10]) {
      const pool = selectPopularityPool(eligible, s);
      expect(pool).toHaveLength(expectedTopCount);
      expect(pool.map((m) => m.groupId)).toEqual(
        TRAINING_CONFIG.workout_group_ids_by_popularity.slice(0, expectedTopCount),
      );
    }

    // Small pool min 3 enforcement
    const small = eligible.slice(0, 4);
    expect(selectPopularityPool(small, 5)).toHaveLength(3);
  });

  it('excludes UsesColors and UsesArithmetic exercises according to accessibility profile', () => {
    const cbOnly = filterEligibleExercises(allMetas, {
      colorblind: true,
      dyscalculia: false,
    });
    const cbIds = new Set(cbOnly.map((m) => m.groupId));
    expect(cbIds.has(23)).toBe(false); // ColorCraze
    expect(cbIds.has(25)).toBe(false); // QuantumLeap
    expect(cbIds.has(5)).toBe(false); // Rotator
    expect(cbOnly).toHaveLength(16);

    const dyscOnly = filterEligibleExercises(allMetas, {
      colorblind: false,
      dyscalculia: true,
    });
    const dyscIds = new Set(dyscOnly.map((m) => m.groupId));
    expect(dyscIds.has(7)).toBe(false); // ChainReaction
    expect(dyscIds.has(12)).toBe(false); // Formula
    expect(dyscIds.has(9)).toBe(false); // MathBlitz
    expect(dyscOnly).toHaveLength(16);

    const both = filterEligibleExercises(allMetas, {
      colorblind: true,
      dyscalculia: true,
    });
    expect(both).toHaveLength(13);
  });

  it('gracefully handles small pools in distributeWorkouts without looping or short-filling', () => {
    const twoGames = activeMetas.slice(0, 2);
    const drawn5 = distributeWorkouts(
      twoGames,
      5,
      { 1: 0.25, 2: 0.25, 3: 0.25, 4: 0.25 },
      2,
      createSeededRng(10),
    );
    expect(drawn5).toHaveLength(5);

    const threeGames = activeMetas.slice(0, 3);
    const drawn8 = distributeWorkouts(
      threeGames,
      8,
      { 1: 0.25, 2: 0.25, 3: 0.25, 4: 0.25 },
      2,
      createSeededRng(11),
    );
    expect(drawn8).toHaveLength(8);

    expect(
      distributeWorkouts([], 5, { 1: 0.25, 2: 0.25, 3: 0.25, 4: 0.25 }),
    ).toEqual([]);

    const weights = computeExerciseTargetWeights(twoGames, {
      1: 1,
      2: 0,
      3: 0,
      4: 0,
    });
    expect(weights.size).toBe(2);
  });

  it('orders workouts in a sandwich pattern (strongest outside, weakest in center)', () => {
    const picked = activeMetas.slice(0, 5);
    const perfs: Record<number, number> = {
      [picked[0].groupId]: 0.3,
      [picked[1].groupId]: 0.9,
      [picked[2].groupId]: 0.1,
      [picked[3].groupId]: 0.75,
      [picked[4].groupId]: 0.5,
    };

    const ordered5 = orderWorkoutsInSession(picked, perfs);
    // Sorted desc: [p1(0.9), p3(0.75), p4(0.5), p0(0.3), p2(0.1)]
    // Sandwich: [p1, p4, p2, p0, p3]
    expect(ordered5.map((m) => m.groupId)).toEqual([
      picked[1].groupId,
      picked[4].groupId,
      picked[2].groupId,
      picked[0].groupId,
      picked[3].groupId,
    ]);

    // Even count (6)
    const picked6 = activeMetas.slice(0, 6);
    const perfs6: Record<number, number> = {
      [picked6[0].groupId]: 0.1,
      [picked6[1].groupId]: 0.2,
      [picked6[2].groupId]: 0.4,
      [picked6[3].groupId]: 0.6,
      [picked6[4].groupId]: 0.8,
      [picked6[5].groupId]: 0.95,
    };
    const ordered6 = orderWorkoutsInSession(picked6, perfs6);
    expect(ordered6[0].groupId).toBe(picked6[5].groupId); // strongest at start
    expect(ordered6[5].groupId).toBe(picked6[4].groupId); // 2nd strongest at end
    expect(ordered6[3].groupId).toBe(picked6[0].groupId); // weakest in center
  });

  it('builds Cycle 1 and Cycle 2+ assessment sequences and omits 1234 after 10800s', () => {
    const c1 = getAssessmentSequence(1, null);
    expect(c1.map((s) => s.workoutId)).toEqual([1025, 1021, 1005, 1013]);

    const t0 = 1_700_000_000_000;
    const c2Valid = getAssessmentSequence(2, t0, t0 + 10_800_000);
    expect(c2Valid.map((s) => s.workoutId)).toEqual([1134, 1133, 1111, 1132, 1234]);

    const c2Expired = getAssessmentSequence(2, t0, t0 + 10_800_001);
    expect(c2Expired.map((s) => s.workoutId)).toEqual([1134, 1133, 1111, 1132]);

    const c2Missing = getAssessmentSequence(2, null, t0);
    expect(c2Missing.map((s) => s.workoutId)).toEqual([1134, 1133, 1111, 1132]);
  });

  it('resolves workoutIds and converts CyclePlan/PlannedSession to persistence records', () => {
    expect(resolveWorkoutId(21, 'easy')).toBe(221);
    expect(resolveWorkoutId(21, 'medium')).toBe(121);
    expect(resolveWorkoutId(21, 'hard')).toBe(321);

    const plan = generateCyclePlan(
      2,
      'normal',
      { 1: 0.25, 2: 0.25, 3: 0.25, 4: 0.25 },
      { colorblind: false, dyscalculia: false },
      TRAINING_CONFIG.workout_group_ids_by_popularity,
      {},
      allMetas,
      { initialTier: 'hard', rng: createSeededRng(3) },
    );

    const cycleRec = toCycleRecord(plan, 2, 1000);
    expect(cycleRec.cycleId).toBe(2);
    expect(cycleRec.brainLevelAfter).toBe(2);
    expect(cycleRec.status).toBe('active');

    const sessionRec = toSessionRecord(2, plan.sessions[0], 1000);
    expect(sessionRec.id).toBe('2:1');
    expect(sessionRec.plannedExercises[0].tier).toBe('hard');
    expect(sessionRec.plannedExercises[0].workoutId).toBe(
      300 + sessionRec.plannedExercises[0].groupId,
    );
  });

  it('sanitizes mixed finite and NaN/Infinity domainWeights in normalizeDomainWeights and generateCyclePlan', () => {
    const normalized = normalizeDomainWeights({
      1: 10,
      2: Number.NaN,
      3: 10,
      4: Number.POSITIVE_INFINITY,
    });
    expect(normalized).toEqual({ 1: 0.5, 2: 0, 3: 0.5, 4: 0 });
    expect(
      normalized[1] + normalized[2] + normalized[3] + normalized[4],
    ).toBeCloseTo(1, 12);

    const plan = generateCyclePlan(
      2,
      'normal',
      {
        1: 10,
        2: Number.NaN,
        3: 10,
        4: Number.POSITIVE_INFINITY,
      },
      { colorblind: false, dyscalculia: false },
      TRAINING_CONFIG.workout_group_ids_by_popularity,
      {},
      allMetas,
      { rng: createSeededRng(17) },
    );

    expect(plan.domainWeights).toEqual({ 1: 0.5, 2: 0, 3: 0.5, 4: 0 });
    const uniqueGroups = new Set(
      plan.sessions.flatMap((s) => s.exercises.map((e) => e.groupId)),
    );
    expect(uniqueGroups.size).toBeGreaterThan(1);
  });
});
