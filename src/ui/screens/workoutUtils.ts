import { configProvider, type ConfigProvider } from '../../config/configProvider.ts';
import type { AgeGroup, HistogramEntry } from '../../config/types.ts';
import type { ExerciseRunResult } from '../../engine/types.ts';
import type { WorkoutResult } from '../../persistence/types.ts';
import {
  normalizeHistogram,
  toInternalPerfScore,
} from '../../personalization/assessmentEvaluator.ts';

export interface RunResultContext {
  cycleId?: number;
  sessionIndex?: number;
  challengeFeedback?: 1 | 2 | 3 | 4;
}

function resolveHistogramEntry(
  workoutId: number,
  groupId: number,
  ageGroup: AgeGroup,
  provider: ConfigProvider,
): HistogramEntry {
  try {
    return provider.getHistogram(workoutId, ageGroup);
  } catch {
    return provider.getHistogram(groupId, ageGroup);
  }
}

export function runResultToWorkoutResult(
  runResult: ExerciseRunResult,
  ageGroup: AgeGroup,
  provider: ConfigProvider = configProvider,
  context?: RunResultContext,
): WorkoutResult {
  const safeScore = Number.isFinite(runResult.score) ? runResult.score : 0;
  const safeAccuracy = Number.isFinite(runResult.accuracy)
    ? Math.max(0, Math.min(1, runResult.accuracy))
    : 0;
  const safeReaction = Number.isFinite(runResult.avgReactionMs)
    ? Math.max(0, Math.round(runResult.avgReactionMs))
    : 0;

  const isPractice = runResult.mode === 'practice';
  let normalizedPerf = 0;
  let internalScore = 0;

  if (!isPractice) {
    const hist = resolveHistogramEntry(
      runResult.workoutId,
      runResult.groupId,
      ageGroup,
      provider,
    );
    normalizedPerf = normalizeHistogram(
      safeScore,
      hist.thresholdResult,
      hist.maxResult,
      true,
    );
    internalScore = toInternalPerfScore(
      safeScore,
      hist.thresholdResult,
      hist.maxResult,
    );
  }

  const randSuffix = Math.random().toString(36).slice(2, 7);

  return {
    id: `wr-${runResult.completedAt}-${runResult.workoutId}-${randSuffix}`,
    groupId: runResult.groupId,
    workoutId: runResult.workoutId,
    exerciseId: runResult.exerciseId,
    tier: runResult.tier,
    mode: runResult.mode,
    score: safeScore,
    normalizedPerf,
    internalScore,
    accuracy: safeAccuracy,
    avgReactionMs: safeReaction,
    startDifficulty: runResult.startDifficulty,
    reachedDifficulty: runResult.reachedDifficulty,
    goodRuns: runResult.goodRuns,
    badRuns: runResult.badRuns,
    totalRounds: runResult.totalRounds,
    correctRounds: runResult.correctRounds,
    durationMs: runResult.durationMs,
    ...(context?.cycleId !== undefined ? { cycleId: context.cycleId } : {}),
    ...(context?.sessionIndex !== undefined
      ? { sessionIndex: context.sessionIndex }
      : {}),
    ...(context?.challengeFeedback !== undefined
      ? { challengeFeedback: context.challengeFeedback }
      : {}),
    completedAt: runResult.completedAt,
  };
}

export function computeAgePercentile(
  rawScore: number,
  workoutId: number,
  groupId: number,
  ageGroup: AgeGroup,
  provider: ConfigProvider = configProvider,
): number {
  const safeScore = Number.isFinite(rawScore) ? rawScore : 0;
  const hist = resolveHistogramEntry(workoutId, groupId, ageGroup, provider);
  const ratio = normalizeHistogram(
    safeScore,
    hist.thresholdResult,
    hist.maxResult,
    true,
  );
  const pct = Math.round(ratio * 100);
  return Math.max(0, Math.min(99, Number.isFinite(pct) ? pct : 0));
}
