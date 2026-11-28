import type {
  CfqSubscaleId,
  DomainId,
  HistogramEntry,
  Intensity,
  Tier,
} from '../config/types.ts';
import type {
  ExerciseStatistics,
  PendingTierFollowup,
  WorkoutResult,
} from '../persistence/types.ts';

export type WorkoutHistogramVO = HistogramEntry;

export const DOMAIN_IDS: readonly DomainId[] = [1, 2, 3, 4];
export const CFQ_SUBSCALE_IDS: readonly CfqSubscaleId[] = [101, 102, 103];

export interface DomainComputationResult {
  scores: Record<DomainId, number>; // 0..10000
  weakestDomain: DomainId;
  avgRelativePerf: number; // 0..1
}

export interface DelayedRecallValidity {
  valid: boolean;
  shouldSkip: boolean;
  elapsedSeconds: number;
  expirySeconds: number;
}

export interface PlannedExerciseSlot {
  slotIndex: number;
  groupId: number;
  workoutId: number;
  tier: Tier;
}

export interface PlannedSession {
  sessionIndex: number; // 1..totalSessions
  exercises: PlannedExerciseSlot[];
}

export interface CyclePlan {
  cycleId: number;
  intensity: Intensity;
  cycleDays: number;
  totalSessions: number;
  exercisesPerSession: number;
  domainWeights: Record<DomainId, number>; // normalized sum = 1
  sessions: PlannedSession[];
}

export interface TierEvaluationResult {
  previousTier: Tier;
  nextTier: Tier;
  delta: -1 | 0 | 1;
  requiresConfirmation: boolean; // true if delta !== 0 && autonomy === 'ask'
}

export interface ReminderAdaptationResult {
  weekdayMin: number; // 360..1440
  weekendMin: number; // 360..1440
  weekdayShifted: boolean;
  weekendShifted: boolean;
  weekdayHabitMin: number | null;
  weekendHabitMin: number | null;
}

export interface PostWorkoutAdaptationSummary {
  workoutResult: WorkoutResult;
  updatedStats: ExerciseStatistics | null; // null for practice/assessment
  tierEvaluation: TierEvaluationResult | null;
  pendingFollowup: PendingTierFollowup | null;
  reminderUpdate: ReminderAdaptationResult | null;
}
