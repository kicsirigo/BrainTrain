import { configProvider, type ConfigProvider } from '../config/configProvider.ts';
import { TRAINING_CONFIG } from '../config/trainingConfig.ts';
import type { Tier } from '../config/types.ts';
import type { StorageService } from '../persistence/exportService.ts';
import type {
  CfqResult,
  DailyActivityRecord,
  ExerciseStatistics,
  PendingTierFollowup,
  WorkoutResult,
} from '../persistence/types.ts';
import type {
  PostWorkoutAdaptationSummary,
  ReminderAdaptationResult,
  TierEvaluationResult,
} from './models.ts';

const MS_PER_DAY = 86_400_000;
const MIN_REMINDER_MINUTES = TRAINING_CONFIG.reminder.minHour * 60; // 360
const MAX_REMINDER_MINUTES = TRAINING_CONFIG.reminder.maxHour * 60; // 1440

export function computeStartDifficulty(
  lastDiff: number,
  reachedDiff: number,
  daysSincePlay: number,
): number {
  const safeReached = Number.isFinite(reachedDiff)
    ? Math.max(0, Math.floor(reachedDiff))
    : 0;
  const safeLast = Number.isFinite(lastDiff)
    ? Math.max(0, Math.floor(lastDiff))
    : 0;
  const safeDays = Number.isFinite(daysSincePlay)
    ? Math.max(0, daysSincePlay)
    : 0;

  let factor = 0;
  for (const step of TRAINING_CONFIG.difficultyDecaySteps) {
    if (safeDays >= step.minDays) {
      factor = step.factor;
      break;
    }
  }

  const decay = Math.ceil(factor * safeReached);
  return Math.min(Math.max(safeLast - decay, 0), safeReached);
}

export function computeGoal(
  recentScores: readonly number[],
  thresholdResult: number,
): number {
  const validScores = recentScores.filter(
    (s) => typeof s === 'number' && Number.isFinite(s) && s >= 0,
  );
  const safeThreshold = Number.isFinite(thresholdResult)
    ? Math.max(0, thresholdResult)
    : 0;

  if (validScores.length === 0) {
    return Math.max(0, Math.round(0.1 * safeThreshold));
  }

  const last4 = validScores.slice(-4);
  const n = last4.length;
  let predicted: number;

  if (n === 1) {
    predicted = last4[0];
  } else {
    const meanX = (n - 1) / 2;
    const meanY = last4.reduce((acc, v) => acc + v, 0) / n;
    let denom = 0;
    let numer = 0;
    for (let i = 0; i < n; i++) {
      const dx = i - meanX;
      denom += dx * dx;
      numer += dx * (last4[i] - meanY);
    }
    if (denom <= 0) {
      predicted = meanY;
    } else {
      const slope = numer / denom;
      const intercept = meanY - slope * meanX;
      predicted = Math.max(0, intercept + slope * n);
    }
  }

  const last25 = validScores.slice(-25);
  const sortedDesc = [...last25].sort((a, b) => b - a);
  const fifthBest =
    sortedDesc.length >= 5 ? sortedDesc[4] : sortedDesc[sortedDesc.length - 1];

  return Math.max(0, Math.round(Math.max(predicted, fifthBest)));
}

export function evaluatePostWorkoutTier(
  accuracy: number,
  currentTier: Tier,
  thresholds: readonly [number, number] = TRAINING_CONFIG.defaultAccuracyThresholds,
): Tier {
  if (!Number.isFinite(accuracy)) {
    return currentTier;
  }
  const acc = Math.max(0, Math.min(1, accuracy));
  const low = Math.min(thresholds[0], thresholds[1]);
  const high = Math.max(thresholds[0], thresholds[1]);

  if (acc <= low) {
    if (currentTier === 'hard') return 'medium';
    if (currentTier === 'medium') return 'easy';
    return 'easy';
  }
  if (acc >= high) {
    if (currentTier === 'easy') return 'medium';
    if (currentTier === 'medium') return 'hard';
    return 'hard';
  }
  return currentTier;
}

export function computeBrainLevel(completedCycles: number): number {
  if (!Number.isFinite(completedCycles) || completedCycles < 1) {
    return 0;
  }
  const c = Math.floor(completedCycles);
  if (c <= 9) return c;
  if (c <= 17) return 10 + Math.floor((c - 10) / 2);
  if (c <= 29) return 14 + Math.floor((c - 18) / 3);
  if (c <= 49) return 18 + Math.floor((c - 30) / 10);
  return 20;
}

export function isWeekendDate(dateOrTimestamp: Date | number): boolean {
  const d =
    dateOrTimestamp instanceof Date
      ? dateOrTimestamp
      : new Date(dateOrTimestamp);
  const day = d.getDay();
  return day === 0 || day === 6;
}

export function clampReminderMinutes(minutes: number): number {
  if (!Number.isFinite(minutes)) {
    return MIN_REMINDER_MINUTES;
  }
  return Math.max(
    MIN_REMINDER_MINUTES,
    Math.min(MAX_REMINDER_MINUTES, Math.round(minutes)),
  );
}

export function getLocalDateKey(ts: number): string {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getMinuteOfDay(ts: number): number {
  const d = new Date(ts);
  return clampReminderMinutes(d.getHours() * 60 + d.getMinutes());
}

export function adaptReminderSchedule(
  activities: readonly DailyActivityRecord[],
  currentWeekdayMin: number,
  currentWeekendMin: number,
  thresholdMinutes: number = TRAINING_CONFIG.reminder.habitShiftThresholdMinutes,
): ReminderAdaptationResult {
  const safeWeekdayCurrent = clampReminderMinutes(currentWeekdayMin);
  const safeWeekendCurrent = clampReminderMinutes(currentWeekendMin);
  const safeThreshold = Number.isFinite(thresholdMinutes)
    ? Math.max(0, thresholdMinutes)
    : 10;

  const sorted = [...activities].sort((a, b) =>
    b.dateKey.localeCompare(a.dateKey),
  );

  const weekdaySamples: number[] = [];
  const weekendSamples: number[] = [];
  let weekdayDays = 0;
  let weekendDays = 0;

  for (const act of sorted) {
    if (act.playMinutesOfDay.length === 0) {
      continue;
    }
    if (act.isWeekend) {
      if (weekendDays < 14) {
        weekendSamples.push(...act.playMinutesOfDay);
        weekendDays++;
      }
    } else {
      if (weekdayDays < 14) {
        weekdaySamples.push(...act.playMinutesOfDay);
        weekdayDays++;
      }
    }
  }

  const weekdayHabitMin =
    weekdaySamples.length > 0
      ? clampReminderMinutes(
          weekdaySamples.reduce((a, b) => a + b, 0) / weekdaySamples.length,
        )
      : null;

  const weekendHabitMin =
    weekendSamples.length > 0
      ? clampReminderMinutes(
          weekendSamples.reduce((a, b) => a + b, 0) / weekendSamples.length,
        )
      : null;

  const weekdayShifted =
    weekdayHabitMin !== null &&
    Math.abs(weekdayHabitMin - safeWeekdayCurrent) > safeThreshold;
  const weekendShifted =
    weekendHabitMin !== null &&
    Math.abs(weekendHabitMin - safeWeekendCurrent) > safeThreshold;

  return {
    weekdayMin: weekdayShifted && weekdayHabitMin !== null
      ? weekdayHabitMin
      : safeWeekdayCurrent,
    weekendMin: weekendShifted && weekendHabitMin !== null
      ? weekendHabitMin
      : safeWeekendCurrent,
    weekdayShifted,
    weekendShifted,
    weekdayHabitMin,
    weekendHabitMin,
  };
}

export function shouldDeliverDailyReminder(
  nowTs: number,
  scheduledMin: number,
  todayActivity: DailyActivityRecord | null,
): boolean {
  if (!Number.isFinite(nowTs)) {
    return false;
  }
  if (
    todayActivity !== null &&
    todayActivity.dateKey === getLocalDateKey(nowTs) &&
    (todayActivity.sessionsCompleted > 0 || todayActivity.workoutsCompleted > 0)
  ) {
    return false;
  }
  const d = new Date(nowTs);
  const nowMinutes = d.getHours() * 60 + d.getMinutes();
  return nowMinutes >= clampReminderMinutes(scheduledMin);
}

export class AdaptiveTrainingReminderManager {
  private readonly thresholdMinutes: number;

  constructor(
    thresholdMinutes: number = TRAINING_CONFIG.reminder.habitShiftThresholdMinutes,
  ) {
    this.thresholdMinutes = thresholdMinutes;
  }

  adapt(
    activities: readonly DailyActivityRecord[],
    currentWeekdayMin: number,
    currentWeekendMin: number,
  ): ReminderAdaptationResult {
    return adaptReminderSchedule(
      activities,
      currentWeekdayMin,
      currentWeekendMin,
      this.thresholdMinutes,
    );
  }

  shouldDeliverToday(
    nowTs: number,
    scheduledMin: number,
    todayActivity: DailyActivityRecord | null,
  ): boolean {
    return shouldDeliverDailyReminder(nowTs, scheduledMin, todayActivity);
  }
}

export function shouldOfferReOnboarding(
  lastActiveAt: number,
  now: number = Date.now(),
  thresholdDays: number = TRAINING_CONFIG.reOnboardingInactivityDays,
): boolean {
  if (!Number.isFinite(lastActiveAt) || !Number.isFinite(now)) {
    return false;
  }
  const elapsedDays = (now - lastActiveAt) / MS_PER_DAY;
  return elapsedDays >= thresholdDays;
}

export function shouldTriggerCfq(
  cycleId: number,
  latestCfq: CfqResult | null,
  now: number = Date.now(),
  repeatDays: number = TRAINING_CONFIG.cfq.repeat_days,
): boolean {
  if (cycleId < TRAINING_CONFIG.cfq.startFromCycle) {
    return false;
  }
  if (latestCfq === null) {
    return true;
  }
  if (!Number.isFinite(now) || !Number.isFinite(latestCfq.completedAt)) {
    return false;
  }
  const elapsedDays = (now - latestCfq.completedAt) / MS_PER_DAY;
  return elapsedDays >= repeatDays;
}

function tierRank(tier: Tier): number {
  switch (tier) {
    case 'easy':
      return 0;
    case 'medium':
      return 1;
    case 'hard':
      return 2;
  }
}

export class AdaptationService {
  private readonly storage: StorageService;
  private readonly config: ConfigProvider;
  private readonly reminderManager = new AdaptiveTrainingReminderManager();

  constructor(storage: StorageService, config: ConfigProvider = configProvider) {
    this.storage = storage;
    this.config = config;
  }

  async recordCompletedWorkout(
    result: WorkoutResult,
    options: { sessionCompleted?: boolean; now?: number } = {},
  ): Promise<PostWorkoutAdaptationSummary> {
    await this.storage.saveWorkoutResult(result);

    if (result.workoutId === 1134) {
      await this.storage.setAssessment1134Timestamp(result.completedAt);
    }

    // Critical mode guard: NEVER pollute training statistics with practice or assessment runs
    if (result.mode !== 'normal' && result.mode !== 'survivor') {
      return {
        workoutResult: result,
        updatedStats: null,
        tierEvaluation: null,
        pendingFollowup: null,
        reminderUpdate: null,
      };
    }

    const [profile, existingStats] = await Promise.all([
      this.storage.getProfile(),
      this.storage.getExerciseStatistics(result.groupId),
    ]);

    const currentTier: Tier =
      existingStats?.currentTier ??
      (result.tier === 'assessment' ? 'medium' : result.tier);
    const meta = this.config.getExerciseMeta(result.groupId);
    const nextTier = evaluatePostWorkoutTier(
      result.accuracy,
      currentTier,
      meta.accuracyThresholds,
    );

    const rawDelta = tierRank(nextTier) - tierRank(currentTier);
    const delta: -1 | 0 | 1 = rawDelta > 0 ? 1 : rawDelta < 0 ? -1 : 0;
    const requiresConfirmation = delta !== 0 && profile.autonomy === 'ask';

    const tierEvaluation: TierEvaluationResult = {
      previousTier: currentTier,
      nextTier,
      delta,
      requiresConfirmation,
    };

    const now = options.now ?? result.completedAt;
    let appliedTier: Tier = currentTier;
    let pendingFollowup: PendingTierFollowup | null = null;

    if (delta !== 0) {
      if (profile.autonomy === 'auto') {
        appliedTier = nextTier;
        pendingFollowup = null;
      } else {
        appliedTier = currentTier;
        pendingFollowup = {
          fromTier: currentTier,
          toTier: nextTier,
          proposedAt: now,
          accepted: false,
        };
      }
    } else {
      appliedTier = currentTier;
      pendingFollowup = null;
    }

    const updatedStats = await this.storage.recordWorkoutIntoStatistics(
      result,
      appliedTier,
      pendingFollowup,
    );

    const dateKey = getLocalDateKey(now);
    const playMinute = getMinuteOfDay(now);
    const isWeekend = isWeekendDate(now);
    await this.storage.recordDailyActivity(
      dateKey,
      result.durationMs,
      playMinute,
      isWeekend,
      options.sessionCompleted ?? false,
    );

    const activities = await this.storage.getDailyActivity();
    const reminderUpdate = this.reminderManager.adapt(
      activities,
      profile.reminderWeekdayMin,
      profile.reminderWeekendMin,
    );

    if (reminderUpdate.weekdayShifted || reminderUpdate.weekendShifted) {
      await this.storage.updateProfile({
        reminderWeekdayMin: reminderUpdate.weekdayMin,
        reminderWeekendMin: reminderUpdate.weekendMin,
        lastActiveAt: now,
      });
    } else {
      await this.storage.touchLastActive(now);
    }

    return {
      workoutResult: result,
      updatedStats,
      tierEvaluation,
      pendingFollowup,
      reminderUpdate,
    };
  }

  async applyTierFollowupDecision(
    groupId: number,
    accept: boolean,
  ): Promise<ExerciseStatistics | null> {
    const existing = await this.storage.getExerciseStatistics(groupId);
    if (!existing || !existing.pendingFollowup) {
      return existing;
    }

    const updated: ExerciseStatistics = accept
      ? {
          ...existing,
          currentTier: existing.pendingFollowup.toTier,
          pendingFollowup: {
            ...existing.pendingFollowup,
            accepted: true,
          },
          updatedAt: Date.now(),
        }
      : {
          ...existing,
          pendingFollowup: null,
          updatedAt: Date.now(),
        };

    return this.storage.upsertExerciseStatistics(updated);
  }

  async undoTierChange(groupId: number): Promise<ExerciseStatistics | null> {
    const existing = await this.storage.getExerciseStatistics(groupId);
    if (!existing || !existing.pendingFollowup) {
      return existing;
    }

    const reverted: ExerciseStatistics = {
      ...existing,
      currentTier: existing.pendingFollowup.fromTier,
      pendingFollowup: null,
      updatedAt: Date.now(),
    };

    return this.storage.upsertExerciseStatistics(reverted);
  }
}
