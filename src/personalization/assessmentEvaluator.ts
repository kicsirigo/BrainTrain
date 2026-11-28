import { CFQ_ITEMS } from '../config/cfqItems.ts';
import { configProvider, type ConfigProvider } from '../config/configProvider.ts';
import { TRAINING_CONFIG } from '../config/trainingConfig.ts';
import type {
  AgeGroup,
  CfqItem,
  CfqSubscaleId,
  DomainId,
  ExerciseMeta,
  Tier,
} from '../config/types.ts';
import type { WorkoutResult } from '../persistence/types.ts';
import {
  CFQ_SUBSCALE_IDS,
  DOMAIN_IDS,
  type DelayedRecallValidity,
  type DomainComputationResult,
} from './models.ts';

export function scoreCfq(
  answers: Record<number, number>,
  items: readonly CfqItem[] = CFQ_ITEMS,
): Record<CfqSubscaleId, number> {
  const sums: Record<CfqSubscaleId, number> = { 101: 0, 102: 0, 103: 0 };
  const counts: Record<CfqSubscaleId, number> = { 101: 0, 102: 0, 103: 0 };

  for (const item of items) {
    const raw = answers[item.id];
    if (typeof raw !== 'number' || !Number.isFinite(raw)) {
      continue;
    }
    const clamped = Math.max(0, Math.min(4, Math.round(raw)));
    sums[item.subscaleId] += clamped;
    counts[item.subscaleId] += 1;
  }

  const result: Record<CfqSubscaleId, number> = { 101: 0, 102: 0, 103: 0 };
  for (const subscaleId of CFQ_SUBSCALE_IDS) {
    const count = counts[subscaleId];
    if (count === 0) {
      result[subscaleId] = 0;
    } else {
      const scaled = Math.round((10000 * sums[subscaleId]) / (4 * count));
      result[subscaleId] = Math.max(0, Math.min(10000, scaled));
    }
  }
  return result;
}

export function isCfqComplete(
  answers: Record<number, number>,
  items: readonly CfqItem[] = CFQ_ITEMS,
): boolean {
  if (items.length === 0) {
    return false;
  }
  for (const item of items) {
    const val = answers[item.id];
    if (
      typeof val !== 'number' ||
      !Number.isFinite(val) ||
      !Number.isInteger(val) ||
      val < 0 ||
      val > 4
    ) {
      return false;
    }
  }
  return true;
}

export function normalizeHistogram(
  rawScore: number,
  threshold: number,
  maxResult: number,
  maxCapped = true,
): number {
  if (!Number.isFinite(rawScore) || rawScore <= 0) {
    return 0;
  }

  const safeThreshold = Number.isFinite(threshold) ? Math.max(threshold, 1) : 1;
  const safeMaxDelta = Number.isFinite(maxResult)
    ? Math.max(maxResult - safeThreshold, 1)
    : 1;

  let p: number;
  if (rawScore <= safeThreshold) {
    p = (rawScore / safeThreshold) * 0.5;
  } else {
    p = ((rawScore - safeThreshold) / safeMaxDelta) * 0.5 + 0.5;
  }

  const upper = maxCapped ? 0.99 : 1.0;
  return Math.max(0, Math.min(upper, p));
}

export function toInternalPerfScore(
  rawScore: number,
  threshold: number,
  maxResult: number,
): number {
  const p = normalizeHistogram(rawScore, threshold, maxResult, false);
  return Math.max(0, Math.min(10000, Math.round(p * 10000)));
}

export function computeDomainComputation(
  perfsByGroup: Record<number, number>,
  metas: readonly ExerciseMeta[],
): DomainComputationResult {
  const scores: Record<DomainId, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };

  for (const d of DOMAIN_IDS) {
    let weightedSum = 0;
    let weightSum = 0;

    for (const meta of metas) {
      const perf = perfsByGroup[meta.groupId];
      if (typeof perf !== 'number' || !Number.isFinite(perf)) {
        continue;
      }
      const weight = meta.domainWeights[d] ?? 0;
      if (!Number.isFinite(weight) || weight <= 0) {
        continue;
      }
      const clampedPerf = Math.max(0, Math.min(10000, perf));
      weightedSum += clampedPerf * weight;
      weightSum += weight;
    }

    scores[d] = weightSum > 0 ? Math.round(weightedSum / weightSum) : 0;
  }

  let weakestDomain: DomainId = 1;
  let minScore = scores[1];
  for (const d of DOMAIN_IDS) {
    if (scores[d] < minScore) {
      minScore = scores[d];
      weakestDomain = d;
    }
  }

  const avgRelativePerf = Math.max(
    0,
    Math.min(1, (scores[1] + scores[2] + scores[3] + scores[4]) / 40000),
  );

  return {
    scores,
    weakestDomain,
    avgRelativePerf,
  };
}

export function computeDomainScores(
  perfsByGroup: Record<number, number>,
  metas: readonly ExerciseMeta[],
): { scores: Record<DomainId, number>; weakestDomain: DomainId } {
  const { scores, weakestDomain } = computeDomainComputation(perfsByGroup, metas);
  return { scores, weakestDomain };
}

export function computeComplementaryWeights(
  domainScores: Record<DomainId, number>,
  predefinedWeights: Record<DomainId, number> = TRAINING_CONFIG.predefinedDomainWeights,
  personalisationPct: number = TRAINING_CONFIG.PersonalisationPercentage,
  exponent: number = TRAINING_CONFIG.complementaryExponent,
): Record<DomainId, number> {
  const pct = Number.isFinite(personalisationPct)
    ? Math.max(0, Math.min(1, personalisationPct))
    : 0;
  const exp = Number.isFinite(exponent) && exponent > 0 ? exponent : 1;

  const comp: Record<DomainId, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
  const rawPre: Record<DomainId, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };

  let sumComp = 0;
  let sumPre = 0;

  for (const d of DOMAIN_IDS) {
    const rawScore = domainScores[d];
    const clampedScore = Number.isFinite(rawScore)
      ? Math.max(0, Math.min(10000, rawScore))
      : 0;
    const cVal = Math.pow((10000 - clampedScore) / 10000, exp);
    comp[d] = cVal;
    sumComp += cVal;

    const preVal = predefinedWeights[d];
    const safePre =
      typeof preVal === 'number' && Number.isFinite(preVal)
        ? Math.max(0, preVal)
        : 0;
    rawPre[d] = safePre;
    sumPre += safePre;
  }

  const result: Record<DomainId, number> = { 1: 0.25, 2: 0.25, 3: 0.25, 4: 0.25 };
  for (const d of DOMAIN_IDS) {
    const normComp = sumComp > 0 ? comp[d] / sumComp : 0.25;
    const normPre = sumPre > 0 ? rawPre[d] / sumPre : 0.25;
    result[d] = pct * normComp + (1 - pct) * normPre;
  }

  return result;
}

export function selectInitialTier(
  avgPerf: number,
  thresholds: readonly [number, number] = TRAINING_CONFIG.dynamic_balancing_initial_thresholds,
): Tier {
  if (!Number.isFinite(avgPerf)) {
    return 'medium';
  }
  const t0 = Math.min(thresholds[0], thresholds[1]);
  const t1 = Math.max(thresholds[0], thresholds[1]);

  if (avgPerf < t0) {
    return 'easy';
  }
  if (avgPerf <= t1) {
    return 'medium';
  }
  return 'hard';
}

export function checkDelayedRecallValidity(
  immediateFinishedAt: number | null,
  now: number = Date.now(),
  expirySeconds: number = 10800,
): DelayedRecallValidity {
  if (
    immediateFinishedAt === null ||
    !Number.isFinite(immediateFinishedAt) ||
    !Number.isFinite(now)
  ) {
    return {
      valid: false,
      shouldSkip: true,
      elapsedSeconds: Number.POSITIVE_INFINITY,
      expirySeconds,
    };
  }

  const elapsedSeconds = (now - immediateFinishedAt) / 1000;
  const valid = elapsedSeconds >= 0 && elapsedSeconds <= expirySeconds;
  return {
    valid,
    shouldSkip: !valid,
    elapsedSeconds,
    expirySeconds,
  };
}

export function aggregateAssessmentPerfsByGroup(
  results: readonly WorkoutResult[],
  ageGroup: AgeGroup,
  provider: ConfigProvider = configProvider,
): Record<number, number> {
  const grouped = new Map<number, number[]>();

  for (const res of results) {
    let internalPerf: number;
    try {
      const hist = provider.getHistogram(res.workoutId, ageGroup);
      internalPerf = toInternalPerfScore(
        res.score,
        hist.thresholdResult,
        hist.maxResult,
      );
    } catch {
      const hist = provider.getHistogram(res.groupId, ageGroup);
      internalPerf = toInternalPerfScore(
        res.score,
        hist.thresholdResult,
        hist.maxResult,
      );
    }

    const bucket = grouped.get(res.groupId);
    if (bucket) {
      bucket.push(internalPerf);
    } else {
      grouped.set(res.groupId, [internalPerf]);
    }
  }

  const perfsByGroup: Record<number, number> = {};
  for (const [groupId, scores] of grouped.entries()) {
    const sum = scores.reduce((acc, s) => acc + s, 0);
    perfsByGroup[groupId] = Math.round(sum / scores.length);
  }
  return perfsByGroup;
}
