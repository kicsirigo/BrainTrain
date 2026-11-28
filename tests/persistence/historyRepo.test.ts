import { describe, it, expect } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import {
  BrainTrainDatabase,
  WorkoutHistoryRepository,
  type WorkoutResult,
} from '../../src/persistence/index.ts';

function makeWorkoutResult(
  overrides: Partial<WorkoutResult> & { id: string },
): WorkoutResult {
  return {
    groupId: 21,
    workoutId: 121,
    exerciseId: 'PathFinder',
    tier: 'medium',
    mode: 'normal',
    score: 2100,
    normalizedPerf: 0.55,
    internalScore: 5500,
    accuracy: 0.85,
    avgReactionMs: 920,
    startDifficulty: 3,
    reachedDifficulty: 5,
    goodRuns: 9,
    badRuns: 2,
    totalRounds: 11,
    correctRounds: 9,
    durationMs: 90_000,
    cycleId: 1,
    sessionIndex: 1,
    completedAt: 1_000_000,
    ...overrides,
  };
}

describe('WorkoutHistoryRepository', () => {
  it('T10: saveWorkoutResult and getWorkoutResults filter accurately', async () => {
    const db = new BrainTrainDatabase({
      dbName: 'bt_hist_t10',
      idbFactory: new IDBFactory(),
    });
    const repo = new WorkoutHistoryRepository(db);

    await repo.saveWorkoutResult(
      makeWorkoutResult({
        id: 'r1',
        groupId: 21,
        mode: 'normal',
        tier: 'medium',
        cycleId: 1,
        completedAt: 100,
      }),
    );
    await repo.saveWorkoutResult(
      makeWorkoutResult({
        id: 'r2',
        groupId: 21,
        mode: 'practice',
        tier: 'easy',
        cycleId: 1,
        completedAt: 200,
      }),
    );
    await repo.saveWorkoutResult(
      makeWorkoutResult({
        id: 'r3',
        groupId: 25,
        workoutId: 125,
        exerciseId: 'QuantumLeap',
        mode: 'normal',
        tier: 'hard',
        cycleId: 2,
        completedAt: 300,
      }),
    );

    const byGroup = await repo.getWorkoutResults({ groupId: 21 });
    expect(byGroup.map((r) => r.id)).toEqual(['r2', 'r1']);

    const byModeAndRange = await repo.getWorkoutResults({
      mode: 'normal',
      fromTs: 150,
      toTs: 350,
      sortOrder: 'asc',
      limit: 1,
    });
    expect(byModeAndRange.map((r) => r.id)).toEqual(['r3']);
    db.close();
  });

  it('T11: saveDomainScores & getLatestDomainScores returns latest snapshot or null', async () => {
    const db = new BrainTrainDatabase({
      dbName: 'bt_hist_t11',
      idbFactory: new IDBFactory(),
    });
    const repo = new WorkoutHistoryRepository(db);

    expect(await repo.getLatestDomainScores()).toBeNull();

    await repo.saveDomainScores({
      id: 'ds1',
      cycleId: 1,
      scores: { 1: 5000, 2: 4500, 3: 4800, 4: 5200 },
      weakestDomain: 2,
      avgRelativePerf: 0.49,
      source: 'assessment_c1',
      recordedAt: 1000,
    });
    await repo.saveDomainScores({
      id: 'ds2',
      cycleId: 2,
      scores: { 1: 6000, 2: 5500, 3: 5800, 4: 6200 },
      weakestDomain: 2,
      avgRelativePerf: 0.59,
      source: 'assessment_c2',
      recordedAt: 2000,
    });

    const latest = await repo.getLatestDomainScores();
    expect(latest?.id).toBe('ds2');
    db.close();
  });

  it('T12: recordWorkoutIntoStatistics tracks bests, monotonic reachedDifficulty, and caps recentScores at 25', async () => {
    const db = new BrainTrainDatabase({
      dbName: 'bt_hist_t12',
      idbFactory: new IDBFactory(),
    });
    const repo = new WorkoutHistoryRepository(db);

    for (let i = 1; i <= 30; i++) {
      await repo.recordWorkoutIntoStatistics(
        makeWorkoutResult({
          id: `w${i}`,
          score: i * 100,
          accuracy: i === 15 ? 0.98 : 0.8,
          avgReactionMs: i === 20 ? 650 : 900,
          reachedDifficulty: i === 10 ? 12 : 6,
          completedAt: i * 1000,
        }),
      );
    }

    const stats = await repo.getExerciseStatistics(21);
    expect(stats).not.toBeNull();
    expect(stats?.playCount).toBe(30);
    expect(stats?.bestScore).toBe(3000);
    expect(stats?.bestAccuracy).toBe(0.98);
    expect(stats?.bestReactionMs).toBe(650);
    expect(stats?.reachedDifficulty).toBe(12);
    expect(stats?.lastCurrentDifficulty).toBe(6);
    expect(stats?.recentScores).toHaveLength(25);
    expect(stats?.recentScores[0]).toBe(600);
    expect(stats?.recentScores[24]).toBe(3000);
    db.close();
  });

  it('T13: recordDailyActivity aggregates counts and getDailyActivity returns ordered date buckets', async () => {
    const db = new BrainTrainDatabase({
      dbName: 'bt_hist_t13',
      idbFactory: new IDBFactory(),
    });
    const repo = new WorkoutHistoryRepository(db);

    await repo.recordDailyActivity('2026-11-26', 90_000, 540, false, false);
    await repo.recordDailyActivity('2026-11-26', 60_000, 555, false, true);
    await repo.recordDailyActivity('2026-11-25', 90_000, 600, false, false);

    const ordered = await repo.getDailyActivity('2026-11-25', '2026-11-26');
    expect(ordered.map((d) => d.dateKey)).toEqual(['2026-11-25', '2026-11-26']);
    expect(ordered[1].workoutsCompleted).toBe(2);
    expect(ordered[1].sessionsCompleted).toBe(1);
    expect(ordered[1].totalDurationMs).toBe(150_000);
    expect(ordered[1].playMinutesOfDay).toEqual([540, 555]);
    db.close();
  });

  it('T14: saveCycle/getActiveCycle & saveSession/getSessionsByCycle work properly', async () => {
    const db = new BrainTrainDatabase({
      dbName: 'bt_hist_t14',
      idbFactory: new IDBFactory(),
    });
    const repo = new WorkoutHistoryRepository(db);

    await repo.saveCycle({
      cycleId: 1,
      intensity: 'normal',
      status: 'completed',
      totalSessions: 4,
      exercisesPerSession: 5,
      completedSessions: 4,
      brainLevelAfter: 1,
      domainWeights: { 1: 0.25, 2: 0.25, 3: 0.25, 4: 0.25 },
      startedAt: 1000,
      completedAt: 2000,
    });
    await repo.saveCycle({
      cycleId: 2,
      intensity: 'normal',
      status: 'active',
      totalSessions: 22,
      exercisesPerSession: 5,
      completedSessions: 0,
      brainLevelAfter: 1,
      domainWeights: { 1: 0.2, 2: 0.3, 3: 0.25, 4: 0.25 },
      startedAt: 3000,
      completedAt: null,
    });

    const active = await repo.getActiveCycle();
    expect(active?.cycleId).toBe(2);

    await repo.saveSession({
      id: '2:1',
      cycleId: 2,
      sessionIndex: 1,
      plannedExercises: [
        { slotIndex: 0, groupId: 21, workoutId: 121, tier: 'medium', completed: true, workoutResultId: 'w1' },
      ],
      completedCount: 1,
      startedAt: 3100,
      completedAt: null,
    });
    const sessions = await repo.getSessionsByCycle(2);
    expect(sessions).toHaveLength(1);
    expect(sessions[0].plannedExercises[0].completed).toBe(true);

    await repo.deleteSession(2, 1);
    expect(await repo.getSession(2, 1)).toBeNull();
    expect(await repo.getSessionsByCycle(2)).toHaveLength(0);
    db.close();
  });

  it('T15: saveCfqResult & getLatestCfqResult store and retrieve 101..103 subscales', async () => {
    const db = new BrainTrainDatabase({
      dbName: 'bt_hist_t15',
      idbFactory: new IDBFactory(),
    });
    const repo = new WorkoutHistoryRepository(db);

    await repo.saveCfqResult({
      id: 'cfq_1',
      cycleId: 2,
      answers: { 10001: 2, 10002: 1 },
      subscales: { 101: 4200, 102: 5100, 103: 3800 },
      completedAt: 5000,
    });
    const latest = await repo.getLatestCfqResult();
    expect(latest?.subscales).toEqual({ 101: 4200, 102: 5100, 103: 3800 });
    db.close();
  });

  it('T16: unlockAchievement is idempotent and preserves original unlockedAt', async () => {
    const db = new BrainTrainDatabase({
      dbName: 'bt_hist_t16',
      idbFactory: new IDBFactory(),
    });
    const repo = new WorkoutHistoryRepository(db);

    const first = await repo.unlockAchievement('first_workout', {
      unlockedAt: 12345,
    });
    const second = await repo.unlockAchievement('first_workout', {
      unlockedAt: 99999,
    });
    expect(first.unlockedAt).toBe(12345);
    expect(second.unlockedAt).toBe(12345);
    expect(await repo.getAchievements()).toHaveLength(1);
    db.close();
  });

  it('T17: stores and clears 1134 timestamp for 3-hour 1234 delayed recall check', async () => {
    const db = new BrainTrainDatabase({
      dbName: 'bt_hist_t17',
      idbFactory: new IDBFactory(),
    });
    const repo = new WorkoutHistoryRepository(db);

    expect(await repo.getAssessment1134Timestamp()).toBeNull();
    await repo.setAssessment1134Timestamp(1_700_000_000_000);
    expect(await repo.getAssessment1134Timestamp()).toBe(1_700_000_000_000);
    await repo.setAssessment1134Timestamp(null);
    expect(await repo.getAssessment1134Timestamp()).toBeNull();
    db.close();
  });

  it('T17b: serializes concurrent unlockAchievement calls for the same id without overwriting unlockedAt', async () => {
    const db = new BrainTrainDatabase({
      dbName: 'bt_hist_t17b',
      idbFactory: new IDBFactory(),
    });
    const repo = new WorkoutHistoryRepository(db);

    const [first, second, third] = await Promise.all([
      repo.unlockAchievement('concurrent_ach', { unlockedAt: 1111 }),
      repo.unlockAchievement('concurrent_ach', { unlockedAt: 2222 }),
      repo.unlockAchievement('concurrent_ach', { unlockedAt: 3333 }),
    ]);

    expect(first.unlockedAt).toBe(1111);
    expect(second.unlockedAt).toBe(1111);
    expect(third.unlockedAt).toBe(1111);

    const all = await repo.getAchievements();
    expect(all).toHaveLength(1);
    expect(all[0].unlockedAt).toBe(1111);
    db.close();
  });
});
