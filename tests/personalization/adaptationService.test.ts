import { describe, expect, it } from 'vitest';
import { createStorageService } from '../../src/persistence/exportService.ts';
import type { DailyActivityRecord, WorkoutResult } from '../../src/persistence/types.ts';
import {
  AdaptationService,
  AdaptiveTrainingReminderManager,
  adaptReminderSchedule,
  computeBrainLevel,
  computeGoal,
  computeStartDifficulty,
  evaluatePostWorkoutTier,
  shouldDeliverDailyReminder,
  shouldOfferReOnboarding,
  shouldTriggerCfq,
} from '../../src/personalization/index.ts';

function makeWorkoutResult(
  overrides: Partial<WorkoutResult> = {},
): WorkoutResult {
  return {
    id: `w-${Math.random().toString(36).slice(2)}`,
    groupId: 21,
    workoutId: 121,
    exerciseId: 'PathFinder',
    tier: 'medium',
    mode: 'normal',
    score: 1200,
    normalizedPerf: 0.65,
    internalScore: 6500,
    accuracy: 0.85,
    avgReactionMs: 750,
    startDifficulty: 3,
    reachedDifficulty: 6,
    goodRuns: 8,
    badRuns: 1,
    totalRounds: 9,
    correctRounds: 8,
    durationMs: 90000,
    completedAt: new Date(2026, 4, 15, 18, 30, 0).getTime(), // Friday 18:30
    ...overrides,
  };
}

describe('adaptationService', () => {
  describe('computeStartDifficulty (inactivity decay)', () => {
    it('applies 0%, 5%, 10%, 20% decay steps with ceil and [0, reached] clamping', () => {
      expect(computeStartDifficulty(10, 20, 0)).toBe(10);
      expect(computeStartDifficulty(10, 20, 0.5)).toBe(10);
      expect(computeStartDifficulty(10, 20, 1)).toBe(9); // ceil(0.05 * 20) = 1
      expect(computeStartDifficulty(10, 20, 6)).toBe(9);
      expect(computeStartDifficulty(10, 20, 7)).toBe(8); // ceil(0.10 * 20) = 2
      expect(computeStartDifficulty(10, 20, 29)).toBe(8);
      expect(computeStartDifficulty(10, 20, 30)).toBe(6); // ceil(0.20 * 20) = 4
      expect(computeStartDifficulty(10, 20, 60)).toBe(6);

      // Clamping edges
      expect(computeStartDifficulty(2, 20, 30)).toBe(0);
      expect(computeStartDifficulty(25, 20, 0)).toBe(20);
      expect(computeStartDifficulty(5, 0, 30)).toBe(0);
      expect(computeStartDifficulty(5, 10, -5)).toBe(5);
    });
  });

  describe('computeGoal (linear regression + 5th best of last 25)', () => {
    it('returns 10% of threshold when recentScores is empty', () => {
      expect(computeGoal([], 2000)).toBe(200);
      expect(computeGoal([], 0)).toBe(0);
    });

    it('handles < 4 and < 5 score lengths without NaN or division by zero', () => {
      expect(computeGoal([500], 2000)).toBe(500);
      expect(computeGoal([500, 700], 2000)).toBe(900); // slope 200 -> 500 + 2*200 = 900
      expect(computeGoal([400, 600, 800], 2000)).toBe(1000);
    });

    it('uses OLS over last 4 vs 5th-best of last 25 across rising, dipping, flat, and negative trends', () => {
      // Rising trend: 1000, 1200, 1400, 1600 -> next = 1800
      expect(computeGoal([1000, 1200, 1400, 1600], 2000)).toBe(1800);

      // Dip after highscores: 5th best in last 25 is 2000, regression predicts ~500
      const history = [2500, 2400, 2300, 2200, 2000, 800, 700, 600, 500];
      expect(computeGoal(history, 1000)).toBe(2000);

      // Flat scores: slope 0 -> 1200
      expect(computeGoal([1200, 1200, 1200, 1200], 2000)).toBe(1200);

      // Steep negative slope clamped >= 0
      expect(computeGoal([900, 600, 300, 0], 2000)).toBe(0);

      // > 25 items: old 9999 outliers beyond last 25 are ignored
      const thirty = [9999, 9999, 9999, 9999, 9999, ...Array(25).fill(500)];
      expect(computeGoal(thirty, 1000)).toBe(500);
    });
  });

  describe('evaluatePostWorkoutTier & computeBrainLevel', () => {
    it('applies [low, high] thresholds for default [0.3, 0.9] and Memobox [0.6, 0.9]', () => {
      expect(evaluatePostWorkoutTier(0.3, 'hard')).toBe('medium');
      expect(evaluatePostWorkoutTier(0.3, 'medium')).toBe('easy');
      expect(evaluatePostWorkoutTier(0.1, 'easy')).toBe('easy');

      expect(evaluatePostWorkoutTier(0.5, 'medium')).toBe('medium');
      expect(evaluatePostWorkoutTier(0.9, 'easy')).toBe('medium');
      expect(evaluatePostWorkoutTier(0.9, 'medium')).toBe('hard');
      expect(evaluatePostWorkoutTier(0.95, 'hard')).toBe('hard');

      // Memobox [0.6, 0.9]
      expect(evaluatePostWorkoutTier(0.6, 'medium', [0.6, 0.9])).toBe('easy');
      expect(evaluatePostWorkoutTier(0.61, 'medium', [0.6, 0.9])).toBe('medium');
    });

    it('maps completed cycles to BrainLevel 0..20 piecewise', () => {
      const cases: Array<[number, number]> = [
        [-1, 0],
        [0, 0],
        [1, 1],
        [9, 9],
        [10, 10],
        [11, 10],
        [17, 13],
        [18, 14],
        [20, 14],
        [29, 17],
        [30, 18],
        [39, 18],
        [40, 19],
        [49, 19],
        [50, 20],
        [100, 20],
      ];
      for (const [cycles, expected] of cases) {
        expect(computeBrainLevel(cycles)).toBe(expected);
      }
    });
  });

  describe('AdaptiveTrainingReminderManager, 90d re-onboarding & CFQ trigger', () => {
    it('separates weekday/weekend habits, respects >10 min shift threshold, clamps [360, 1440], and cancels after activity', () => {
      const mgr = new AdaptiveTrainingReminderManager(10);
      const activities: DailyActivityRecord[] = [
        {
          key: 'activity:2026-05-15',
          kind: 'activity',
          dateKey: '2026-05-15',
          workoutsCompleted: 2,
          sessionsCompleted: 0,
          totalDurationMs: 180000,
          playMinutesOfDay: [1200, 1200], // 20:00 weekday
          isWeekend: false,
          updatedAt: 1,
        },
        {
          key: 'activity:2026-05-16',
          kind: 'activity',
          dateKey: '2026-05-16',
          workoutsCompleted: 1,
          sessionsCompleted: 1,
          totalDurationMs: 90000,
          playMinutesOfDay: [610], // 10:10 weekend (diff = 10 -> NOT > 10)
          isWeekend: true,
          updatedAt: 2,
        },
      ];

      const res = mgr.adapt(activities, 1140, 600);
      expect(res.weekdayShifted).toBe(true);
      expect(res.weekdayMin).toBe(1200);
      expect(res.weekendShifted).toBe(false);
      expect(res.weekendMin).toBe(600);

      // Empty preserves
      expect(adaptReminderSchedule([], 540, 600)).toMatchObject({
        weekdayMin: 540,
        weekendMin: 600,
        weekdayShifted: false,
        weekendShifted: false,
      });

      // Suppress reminder if workout/session completed today
      const ts1930 = new Date(2026, 4, 15, 19, 30, 0).getTime();
      expect(shouldDeliverDailyReminder(ts1930, 1140, null)).toBe(true);
      expect(shouldDeliverDailyReminder(ts1930, 1140, activities[0])).toBe(false);

      // Do not fire 06:00 (360) reminder prematurely at 00:30 or 05:59
      const ts0030 = new Date(2026, 4, 15, 0, 30, 0).getTime();
      const ts0559 = new Date(2026, 4, 15, 5, 59, 0).getTime();
      const ts0600 = new Date(2026, 4, 15, 6, 0, 0).getTime();
      expect(shouldDeliverDailyReminder(ts0030, 360, null)).toBe(false);
      expect(shouldDeliverDailyReminder(ts0559, 360, null)).toBe(false);
      expect(shouldDeliverDailyReminder(ts0600, 360, null)).toBe(true);

      // Stale activity from another day must not suppress today's reminder
      expect(shouldDeliverDailyReminder(ts1930, 1140, activities[1])).toBe(true);
    });

    it('checks 90-day inactivity re-onboarding and 28-day CFQ cycle trigger', () => {
      const now = 1_700_000_000_000;
      const ms90d = 90 * 86_400_000;
      expect(shouldOfferReOnboarding(now - ms90d + 1000, now)).toBe(false);
      expect(shouldOfferReOnboarding(now - ms90d, now)).toBe(true);
      expect(shouldOfferReOnboarding(now + 10_000, now)).toBe(false);

      expect(shouldTriggerCfq(1, null, now)).toBe(false);
      expect(shouldTriggerCfq(2, null, now)).toBe(true);
      expect(
        shouldTriggerCfq(
          2,
          {
            id: 'cfq-1',
            cycleId: 2,
            answers: {},
            subscales: { 101: 0, 102: 0, 103: 0 },
            completedAt: now - 27 * 86_400_000,
          },
          now,
        ),
      ).toBe(false);
      expect(
        shouldTriggerCfq(
          3,
          {
            id: 'cfq-1',
            cycleId: 2,
            answers: {},
            subscales: { 101: 0, 102: 0, 103: 0 },
            completedAt: now - 28 * 86_400_000,
          },
          now,
        ),
      ).toBe(true);
    });
  });

  describe('AdaptationService storage orchestration & mode guards', () => {
    it('prevents practice & assessment modes from polluting ExerciseStatistics', async () => {
      const storage = createStorageService({ idbFactory: null, storage: null });
      const service = new AdaptationService(storage);

      const practiceSummary = await service.recordCompletedWorkout(
        makeWorkoutResult({ id: 'p1', mode: 'practice', score: 0, accuracy: 0 }),
      );
      expect(practiceSummary.updatedStats).toBeNull();
      expect(await storage.getExerciseStatistics(21)).toBeNull();

      const assessSummary = await service.recordCompletedWorkout(
        makeWorkoutResult({
          id: 'a1',
          groupId: 34,
          workoutId: 1134,
          exerciseId: 'WordSymbolMemory',
          tier: 'assessment',
          mode: 'assessment',
          score: 52,
        }),
      );
      expect(assessSummary.updatedStats).toBeNull();
      expect(await storage.getExerciseStatistics(34)).toBeNull();
      expect(await storage.getAssessment1134Timestamp()).toBe(assessSummary.workoutResult.completedAt);
    });

    it('handles auto vs ask autonomy tier transitions, followup acceptance, and undo', async () => {
      const storage = createStorageService({ idbFactory: null, storage: null });
      const service = new AdaptationService(storage);

      // Auto mode: upgrades medium -> hard immediately on 0.95 accuracy
      await storage.updateProfile({ autonomy: 'auto' });
      const autoSummary = await service.recordCompletedWorkout(
        makeWorkoutResult({ id: 'n1', accuracy: 0.95, tier: 'medium' }),
      );
      expect(autoSummary.tierEvaluation).toMatchObject({
        previousTier: 'medium',
        nextTier: 'hard',
        delta: 1,
        requiresConfirmation: false,
      });
      expect(autoSummary.updatedStats?.currentTier).toBe('hard');

      // Ask mode: downgrades hard -> medium as pendingFollowup without immediate switch
      await storage.updateProfile({ autonomy: 'ask' });
      const askSummary = await service.recordCompletedWorkout(
        makeWorkoutResult({ id: 'n2', accuracy: 0.2, tier: 'hard' }),
      );
      expect(askSummary.tierEvaluation).toMatchObject({
        previousTier: 'hard',
        nextTier: 'medium',
        delta: -1,
        requiresConfirmation: true,
      });
      expect(askSummary.updatedStats?.currentTier).toBe('hard');
      expect(askSummary.pendingFollowup?.toTier).toBe('medium');

      const accepted = await service.applyTierFollowupDecision(21, true);
      expect(accepted?.currentTier).toBe('medium');
      expect(accepted?.pendingFollowup?.accepted).toBe(true);

      const undone = await service.undoTierChange(21);
      expect(undone?.currentTier).toBe('hard');
      expect(undone?.pendingFollowup).toBeNull();

      // Verify extended StorageService bridge methods
      expect(await storage.getAllExerciseStatistics()).toHaveLength(1);
      expect(await storage.getAllCycles()).toEqual([]);
      expect(await storage.getCycleById(1)).toBeNull();
      expect(await storage.getSession(1, 1)).toBeNull();
      expect(await storage.getDomainScoreHistory()).toEqual([]);
      expect(await storage.getCfqHistory()).toEqual([]);
      const freshProfile = await storage.resetProfile();
      expect(freshProfile.id).toBe('local');

      // Verify profileRepo Array.isArray guards on domainFocus & onboardingSurveyAnswers
      const guardedProfile = await storage.updateProfile({
        domainFocus: [99, 88, 77, 66] as unknown as Record<1 | 2 | 3 | 4, number>,
        onboardingSurveyAnswers: [1, 2, 3] as unknown as Record<number, number>,
      });
      expect(guardedProfile.domainFocus).toEqual({ 1: 25, 2: 25, 3: 25, 4: 25 });
      expect(guardedProfile.onboardingSurveyAnswers).toEqual({});
    });
  });
});
