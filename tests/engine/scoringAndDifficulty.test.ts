import { describe, expect, it } from 'vitest';
import { configProvider } from '../../src/config/configProvider.ts';
import {
  DynamicMultiplier,
  ScoringEngine,
  getScoreForStartingDifficulty,
  isRoundTimeoutActive,
  resolveRuntimeConfig,
} from '../../src/engine/index.ts';

describe('scoring & adaptive difficulty', () => {
  it('advances DynamicMultiplier 1x..4x per multiplierSteps and resets to 1x on wrong', () => {
    const mult = new DynamicMultiplier([3, 4, 5]);
    expect(mult.value).toBe(1);
    expect(mult.getProgress()).toBe(0);

    mult.onCorrect();
    mult.onCorrect();
    expect(mult.value).toBe(1);
    expect(mult.getProgress()).toBeCloseTo(2 / 3, 6);

    mult.onCorrect(); // 3rd -> 2x
    expect(mult.value).toBe(2);
    expect(mult.getProgress()).toBe(0);

    for (let i = 0; i < 4; i++) mult.onCorrect(); // -> 3x
    expect(mult.value).toBe(3);

    for (let i = 0; i < 5; i++) mult.onCorrect(); // -> 4x
    expect(mult.value).toBe(4);
    expect(mult.getProgress()).toBe(1);
    expect(mult.maxReached).toBe(4);

    mult.onWrong();
    expect(mult.value).toBe(1);
    expect(mult.getProgress()).toBe(0);
  });

  it('computes GetScoreForStartingDifficulty matching exact 0..startDifficulty-1 simulation', () => {
    const baseConfig = configProvider.getExerciseConfig(21, 'medium');
    const resolved0 = resolveRuntimeConfig(baseConfig, { startDifficulty: 0 });
    expect(getScoreForStartingDifficulty(resolved0, 0)).toBe(0);

    const resolved3 = resolveRuntimeConfig(baseConfig, { startDifficulty: 3 });
    // Hand-compute levels 0, 1, 2
    const mult = new DynamicMultiplier(resolved3.multiplierSteps);
    let expected = 0;
    for (let lvl = 0; lvl < 3; lvl++) {
      const spec = resolved3.levels[lvl];
      for (let r = 0; r < spec.goodRuns; r++) {
        expected += Math.round(spec.score * mult.value);
        mult.onCorrect();
      }
    }
    expect(expected).toBeGreaterThan(0);
    expect(getScoreForStartingDifficulty(resolved3, 3)).toBe(expected);

    // Practice mode always starts at 0
    const practice = resolveRuntimeConfig(baseConfig, {
      modeOverride: 'practice',
      startDifficulty: 5,
    });
    expect(getScoreForStartingDifficulty(practice, 5)).toBe(0);
  });

  it('respects warm-up rounds (0 pts, no multiplier or level change) and activates scoring afterward', () => {
    const baseConfig = configProvider.getExerciseConfig(21, 'medium');
    const resolved = resolveRuntimeConfig(
      { ...baseConfig, warmUpRounds: 2 },
      { startDifficulty: 0 },
    );
    const scoring = new ScoringEngine(resolved);

    expect(scoring.warmUpState).toBe('Enabled');
    const w1 = scoring.recordRoundResult(true);
    expect(w1.wasWarmUp).toBe(true);
    expect(w1.scoreDelta).toBe(0);
    expect(scoring.score).toBe(0);
    expect(scoring.totalRounds).toBe(0);

    const w2 = scoring.recordRoundResult(false);
    expect(w2.wasWarmUp).toBe(true);
    expect(scoring.warmUpState).toBe('Finished');
    expect(scoring.totalBadRuns).toBe(0);

    const live1 = scoring.recordRoundResult(true);
    expect(live1.wasWarmUp).toBe(false);
    expect(live1.scoreDelta).toBe(resolved.levels[0].score);
    expect(scoring.score).toBe(resolved.levels[0].score);
    expect(scoring.totalRounds).toBe(1);
    expect(scoring.getAccuracy()).toBe(1);
  });

  it('transitions difficulty UP/DOWN clamped to [minD, maxD] and applies Mercy Rule timeouts', () => {
    const baseConfig = configProvider.getExerciseConfig(25, 'hard');
    const resolved = resolveRuntimeConfig(
      { ...baseConfig, warmUpRounds: 0, minD: 1, maxD: 3, enforceTimeout: true },
      { startDifficulty: 1 },
    );
    const scoring = new ScoringEngine(resolved);

    // Initial state is NEW -> Mercy Rule suppresses timeout
    expect(scoring.levelState).toBe('NEW');
    expect(isRoundTimeoutActive(resolved, scoring.levelState, scoring.currentDifficulty)).toBe(false);

    // Wrong answer below minD stays at minD (1), levelState becomes SAME, timeout becomes active
    scoring.recordRoundResult(false);
    expect(scoring.currentDifficulty).toBe(1);
    expect(scoring.levelState).toBe('SAME');
    expect(isRoundTimeoutActive(resolved, scoring.levelState, scoring.currentDifficulty)).toBe(true);

    // Reach goodRuns -> UP to 2
    const neededUp = resolved.levels[1].goodRuns;
    for (let i = 0; i < neededUp; i++) {
      scoring.recordRoundResult(true);
    }
    expect(scoring.currentDifficulty).toBe(2);
    expect(scoring.reachedDifficulty).toBe(2);
    expect(scoring.levelState).toBe('UP');

    // Trigger badRuns -> DOWN back to 1, Mercy Rule suppresses timeout on DOWN
    const neededDown = resolved.levels[2].badRuns;
    for (let i = 0; i < neededDown; i++) {
      scoring.recordRoundResult(false);
    }
    expect(scoring.currentDifficulty).toBe(1);
    expect(scoring.reachedDifficulty).toBe(2);
    expect(scoring.levelState).toBe('DOWN');
    expect(isRoundTimeoutActive(resolved, scoring.levelState, scoring.currentDifficulty)).toBe(false);

    // Practice & enforceTimeout: false suppress timeout
    const practice = resolveRuntimeConfig(resolved, { modeOverride: 'practice' });
    expect(isRoundTimeoutActive(practice, 'SAME', 1)).toBe(false);
    expect(
      isRoundTimeoutActive({ ...resolved, enforceTimeout: false }, 'SAME', 1),
    ).toBe(false);
  });

  it('starts fixed-level Cycle 2+ assessments (1111, 1234) with score === 0 in getScoreForStartingDifficulty and ScoringEngine', () => {
    const config1111 = resolveRuntimeConfig(
      configProvider.getExerciseConfigByWorkoutId(1111),
    );
    expect(config1111.mode).toBe('assessment');
    expect(config1111.startDifficulty).toBe(8);
    expect(getScoreForStartingDifficulty(config1111, 8)).toBe(0);

    const scoring1111 = new ScoringEngine(config1111);
    expect(scoring1111.currentDifficulty).toBe(8);
    expect(scoring1111.score).toBe(0);

    const config1234 = resolveRuntimeConfig(
      configProvider.getExerciseConfigByWorkoutId(1234),
    );
    expect(config1234.mode).toBe('assessment');
    expect(config1234.startDifficulty).toBe(2);
    expect(getScoreForStartingDifficulty(config1234, 2)).toBe(0);

    const scoring1234 = new ScoringEngine(config1234);
    expect(scoring1234.currentDifficulty).toBe(2);
    expect(scoring1234.score).toBe(0);

    // Points still accumulate normally once an assessment answer is recorded
    scoring1234.recordRoundResult(true);
    expect(scoring1234.score).toBe(config1234.levels[2].score);
  });
});
