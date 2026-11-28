import { TRAINING_CONFIG } from '../config/trainingConfig.ts';
import type {
  DomainId,
  ExerciseMeta,
  Intensity,
  Tier,
} from '../config/types.ts';
import type {
  CycleRecord,
  LocalProfile,
  SessionRecord,
} from '../persistence/types.ts';
import { checkDelayedRecallValidity } from './assessmentEvaluator.ts';
import {
  DOMAIN_IDS,
  type CyclePlan,
  type PlannedExerciseSlot,
  type PlannedSession,
} from './models.ts';

export interface PopularityFunnelConfig {
  fullPoolUntilSession: number;
  topPercentUntilSession: number;
  topPercent: number;
  minPoolSize: number;
}

export interface CyclePlanOptions {
  initialTier?: Tier;
  tiersByGroup?: Record<number, Tier>;
  /**
   * Cumulative completed sessions across all prior cycles (important for Cycle 3+
   * so the 1..3 / 4..10 / 11+ popularity funnel does not reset; defaults to 0
   * in Cycle 1 and `TRAINING_CONFIG.cycle1.sessionsCount` in Cycle 2+).
   */
  priorCompletedSessions?: number;
  rng?: () => number;
}

export function resolveWorkoutId(groupId: number, tier: Tier): number {
  switch (tier) {
    case 'easy':
      return 200 + groupId;
    case 'medium':
      return 100 + groupId;
    case 'hard':
      return 300 + groupId;
  }
}

export function filterEligibleExercises(
  metas: readonly ExerciseMeta[],
  profile: Pick<LocalProfile, 'colorblind' | 'dyscalculia'>,
): ExerciseMeta[] {
  const nonAssessment = metas.filter((m) => !m.assessmentOnly);
  const filtered = nonAssessment.filter((m) => {
    if (profile.colorblind && m.accessibility.UsesColors) {
      return false;
    }
    if (profile.dyscalculia && m.accessibility.UsesArithmetic) {
      return false;
    }
    return true;
  });

  if (filtered.length === 0) {
    return nonAssessment;
  }
  return filtered;
}

export function selectPopularityPool(
  eligibleMetas: readonly ExerciseMeta[],
  globalSessionNumber: number,
  popularityList: readonly number[] = TRAINING_CONFIG.workout_group_ids_by_popularity,
  funnel: PopularityFunnelConfig = TRAINING_CONFIG.popularityFunnel,
): ExerciseMeta[] {
  if (eligibleMetas.length === 0) {
    return [];
  }

  if (
    globalSessionNumber <= funnel.fullPoolUntilSession ||
    globalSessionNumber > funnel.topPercentUntilSession
  ) {
    return [...eligibleMetas];
  }

  const rankIndex = new Map<number, number>();
  popularityList.forEach((groupId, idx) => {
    rankIndex.set(groupId, idx);
  });

  const ordered = [...eligibleMetas].sort((a, b) => {
    const rankA = rankIndex.get(a.groupId) ?? Number.MAX_SAFE_INTEGER;
    const rankB = rankIndex.get(b.groupId) ?? Number.MAX_SAFE_INTEGER;
    if (rankA !== rankB) {
      return rankA - rankB;
    }
    return a.groupId - b.groupId;
  });

  const targetCount = Math.min(
    ordered.length,
    Math.max(
      funnel.minPoolSize,
      Math.ceil(ordered.length * funnel.topPercent),
    ),
  );

  return ordered.slice(0, targetCount);
}

export class WorkoutPopularityManager {
  private readonly popularityList: readonly number[];
  private readonly funnel: PopularityFunnelConfig;

  constructor(
    popularityList: readonly number[] = TRAINING_CONFIG.workout_group_ids_by_popularity,
    funnel: PopularityFunnelConfig = TRAINING_CONFIG.popularityFunnel,
  ) {
    this.popularityList = popularityList;
    this.funnel = funnel;
  }

  getEligiblePool(
    eligibleMetas: readonly ExerciseMeta[],
    globalSessionNumber: number,
  ): ExerciseMeta[] {
    return selectPopularityPool(
      eligibleMetas,
      globalSessionNumber,
      this.popularityList,
      this.funnel,
    );
  }
}

export function normalizeDomainWeights(
  domainWeights: Record<DomainId, number>,
): Record<DomainId, number> {
  const safe: Record<DomainId, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
  let sum = 0;
  for (const d of DOMAIN_IDS) {
    const val = domainWeights[d];
    const clean =
      typeof val === 'number' && Number.isFinite(val) && val > 0 ? val : 0;
    safe[d] = clean;
    sum += clean;
  }
  if (sum <= 0) {
    return { 1: 0.25, 2: 0.25, 3: 0.25, 4: 0.25 };
  }
  return {
    1: safe[1] / sum,
    2: safe[2] / sum,
    3: safe[3] / sum,
    4: safe[4] / sum,
  };
}

export function computeExerciseTargetWeights(
  poolMetas: readonly ExerciseMeta[],
  domainWeights: Record<DomainId, number>,
): Map<number, number> {
  const normDomain = normalizeDomainWeights(domainWeights);
  const weights = new Map<number, number>();
  let positiveCount = 0;

  for (const meta of poolMetas) {
    let w = 0;
    for (const d of DOMAIN_IDS) {
      const dw = meta.domainWeights[d] ?? 0;
      if (Number.isFinite(dw) && dw > 0) {
        w += normDomain[d] * (dw / 100);
      }
    }
    if (w > 0) {
      positiveCount++;
    }
    weights.set(meta.groupId, w);
  }

  if (positiveCount === 0) {
    for (const meta of poolMetas) {
      weights.set(meta.groupId, 1);
    }
  }

  return weights;
}

export function distributeWorkouts(
  poolMetas: readonly ExerciseMeta[],
  exercisesPerSession: number,
  domainWeights: Record<DomainId, number>,
  repeatFactor: number = TRAINING_CONFIG.workout_repeat_factor,
  rng: () => number = Math.random,
): ExerciseMeta[] {
  const count = Math.max(0, Math.floor(exercisesPerSession));
  if (count === 0 || poolMetas.length === 0) {
    return [];
  }

  const safeRepeat = Math.max(1, Math.floor(repeatFactor));
  const targetWeights = computeExerciseTargetWeights(poolMetas, domainWeights);
  const counts = new Map<number, number>();
  for (const meta of poolMetas) {
    counts.set(meta.groupId, 0);
  }

  const selected: ExerciseMeta[] = [];

  for (let slot = 0; slot < count; slot++) {
    let candidates = poolMetas.filter(
      (m) => (counts.get(m.groupId) ?? 0) < safeRepeat,
    );

    if (candidates.length === 0) {
      // Small-pool fallback: relax cap to least-used games so session never under-fills
      let minUsed = Number.POSITIVE_INFINITY;
      for (const m of poolMetas) {
        const c = counts.get(m.groupId) ?? 0;
        if (c < minUsed) {
          minUsed = c;
        }
      }
      candidates = poolMetas.filter(
        (m) => (counts.get(m.groupId) ?? 0) === minUsed,
      );
    }

    let totalWeight = 0;
    for (const c of candidates) {
      totalWeight += Math.max(0, targetWeights.get(c.groupId) ?? 0);
    }

    let chosen: ExerciseMeta;
    const rawRand = rng();
    const u = Number.isFinite(rawRand)
      ? Math.max(0, Math.min(0.999999999999, rawRand))
      : 0;

    if (totalWeight <= 0) {
      const idx = Math.floor(u * candidates.length);
      chosen = candidates[idx];
    } else {
      let threshold = u * totalWeight;
      chosen = candidates[candidates.length - 1];
      for (const c of candidates) {
        const w = Math.max(0, targetWeights.get(c.groupId) ?? 0);
        if (threshold < w) {
          chosen = c;
          break;
        }
        threshold -= w;
      }
    }

    selected.push(chosen);
    counts.set(chosen.groupId, (counts.get(chosen.groupId) ?? 0) + 1);
  }

  return selected;
}

/**
 * Orders exercises in a sandwich pattern (strongest on the outside, weakest in
 * the center).
 *
 * @param exercises Exercises selected for the session.
 * @param latestPerfsByGroup Normalized `[0, 1]` performance scores keyed by
 *   `groupId` (`normalizedPerf`, not `0..10000` internal scores). Unplayed
 *   games default to `0.5`.
 */
export function orderWorkoutsInSession(
  exercises: readonly ExerciseMeta[],
  latestPerfsByGroup: Record<number, number>,
): ExerciseMeta[] {
  const n = exercises.length;
  if (n <= 1) {
    return [...exercises];
  }

  const sorted = [...exercises].sort((a, b) => {
    const perfA = latestPerfsByGroup[a.groupId];
    const perfB = latestPerfsByGroup[b.groupId];
    const valA =
      typeof perfA === 'number' && Number.isFinite(perfA) ? perfA : 0.5;
    const valB =
      typeof perfB === 'number' && Number.isFinite(perfB) ? perfB : 0.5;
    if (valB !== valA) {
      return valB - valA;
    }
    return a.groupId - b.groupId;
  });

  const result = new Array<ExerciseMeta>(n);
  let left = 0;
  let right = n - 1;
  for (let i = 0; i < n; i++) {
    if (i % 2 === 0) {
      result[left++] = sorted[i];
    } else {
      result[right--] = sorted[i];
    }
  }
  return result;
}

/**
 * Generates a full cycle plan.
 *
 * @param latestPerfs Normalized `[0, 1]` performance scores keyed by `groupId`
 *   (`normalizedPerf`, not `0..10000` internal scores). Unplayed games default
 *   to `0.5`.
 * @param options Cycle planning options; pass cumulative completed sessions via
 *   `options.priorCompletedSessions` across Cycle 2+.
 */
export function generateCyclePlan(
  cycleId: number,
  intensity: Intensity,
  domainWeights: Record<DomainId, number>,
  profile: Pick<LocalProfile, 'colorblind' | 'dyscalculia'>,
  popularityList: readonly number[],
  latestPerfs: Record<number, number>,
  metas: readonly ExerciseMeta[],
  options: CyclePlanOptions = {},
): CyclePlan {
  const isCycle1 = cycleId <= 1;
  const spec = isCycle1
    ? TRAINING_CONFIG.cycle1
    : TRAINING_CONFIG.normalCycles[intensity];
  const priorCompletedSessions =
    options.priorCompletedSessions ??
    (isCycle1 ? 0 : TRAINING_CONFIG.cycle1.sessionsCount);

  const normWeights = normalizeDomainWeights(domainWeights);
  const eligible = filterEligibleExercises(metas, profile);
  const initialTier: Tier = options.initialTier ?? 'medium';
  const tiersByGroup = options.tiersByGroup ?? {};

  const sessions: PlannedSession[] = [];
  for (let sessionIndex = 1; sessionIndex <= spec.sessionsCount; sessionIndex++) {
    const globalSession = priorCompletedSessions + sessionIndex;
    const pool = selectPopularityPool(eligible, globalSession, popularityList);
    const picked = distributeWorkouts(
      pool,
      spec.exercisesPerSession,
      normWeights,
      TRAINING_CONFIG.workout_repeat_factor,
      options.rng,
    );
    const ordered = orderWorkoutsInSession(picked, latestPerfs);

    const exercises: PlannedExerciseSlot[] = ordered.map((meta, slotIndex) => {
      const tier = tiersByGroup[meta.groupId] ?? initialTier;
      return {
        slotIndex,
        groupId: meta.groupId,
        workoutId: resolveWorkoutId(meta.groupId, tier),
        tier,
      };
    });

    sessions.push({
      sessionIndex,
      exercises,
    });
  }

  return {
    cycleId,
    intensity,
    cycleDays: spec.cycleDays,
    totalSessions: spec.sessionsCount,
    exercisesPerSession: spec.exercisesPerSession,
    domainWeights: normWeights,
    sessions,
  };
}

export function getAssessmentSequence(
  cycleId: number,
  immediate1134CompletedAt: number | null,
  now: number = Date.now(),
): ReadonlyArray<{
  workoutId: number;
  groupId: number;
  gameId: string;
  domainId: DomainId;
  durationSec: number;
  order: number;
}> {
  if (cycleId <= 1) {
    return [...TRAINING_CONFIG.cycle1Assessments];
  }

  const validity = checkDelayedRecallValidity(
    immediate1134CompletedAt,
    now,
    TRAINING_CONFIG.cycle2PlusAssessments[4].expirySeconds ?? 10800,
  );

  return TRAINING_CONFIG.cycle2PlusAssessments.filter((step) => {
    if (step.workoutId === 1234 && validity.shouldSkip) {
      return false;
    }
    return true;
  });
}

export function toSessionRecord(
  cycleId: number,
  planned: PlannedSession,
  startedAt: number = Date.now(),
): SessionRecord {
  return {
    id: `${cycleId}:${planned.sessionIndex}`,
    cycleId,
    sessionIndex: planned.sessionIndex,
    plannedExercises: planned.exercises.map((slot) => ({
      slotIndex: slot.slotIndex,
      groupId: slot.groupId,
      workoutId: slot.workoutId,
      tier: slot.tier,
      completed: false,
    })),
    completedCount: 0,
    startedAt,
    completedAt: null,
  };
}

export function toCycleRecord(
  plan: CyclePlan,
  brainLevelAfter: number,
  startedAt: number = Date.now(),
): CycleRecord {
  return {
    cycleId: plan.cycleId,
    intensity: plan.intensity,
    status: 'active',
    totalSessions: plan.totalSessions,
    exercisesPerSession: plan.exercisesPerSession,
    completedSessions: 0,
    brainLevelAfter,
    domainWeights: { ...plan.domainWeights },
    startedAt,
    completedAt: null,
  };
}
