import {
  getLevelSpec,
  type LevelState,
  type ResolvedExerciseConfig,
  type WarmUpState,
} from './types.ts';

export class DynamicMultiplier {
  private readonly steps: readonly number[];
  private currentMultiplier = 1;
  private stepIndex = 0;
  private streakInStep = 0;
  private maxMultiplier = 1;

  constructor(multiplierSteps: readonly number[] = [5, 5, 5]) {
    this.steps = multiplierSteps.length > 0 ? [...multiplierSteps] : [5, 5, 5];
  }

  get value(): number {
    return this.currentMultiplier;
  }

  get maxReached(): number {
    return this.maxMultiplier;
  }

  get currentStreakInStep(): number {
    return this.streakInStep;
  }

  onCorrect(): number {
    if (this.currentMultiplier >= 4 || this.stepIndex >= this.steps.length) {
      return this.currentMultiplier;
    }
    this.streakInStep += 1;
    const needed = Math.max(1, Math.floor(this.steps[this.stepIndex]));
    if (this.streakInStep >= needed) {
      this.currentMultiplier = Math.min(4, this.currentMultiplier + 1);
      this.stepIndex += 1;
      this.streakInStep = 0;
      this.maxMultiplier = Math.max(this.maxMultiplier, this.currentMultiplier);
    }
    return this.currentMultiplier;
  }

  onWrong(): number {
    this.currentMultiplier = 1;
    this.stepIndex = 0;
    this.streakInStep = 0;
    return this.currentMultiplier;
  }

  getProgress(): number {
    if (this.currentMultiplier >= 4 || this.stepIndex >= this.steps.length) {
      return 1;
    }
    const needed = Math.max(1, Math.floor(this.steps[this.stepIndex]));
    return Math.max(0, Math.min(1, this.streakInStep / needed));
  }

  reset(): void {
    this.currentMultiplier = 1;
    this.stepIndex = 0;
    this.streakInStep = 0;
    this.maxMultiplier = 1;
  }
}

export function getScoreForStartingDifficulty<TParams>(
  config: Pick<
    ResolvedExerciseConfig<TParams>,
    'mode' | 'levels' | 'multiplierSteps'
  >,
  startDifficulty: number,
): number {
  if (
    config.mode === 'practice' ||
    config.mode === 'assessment' ||
    !Number.isFinite(startDifficulty) ||
    startDifficulty <= 0
  ) {
    return 0;
  }
  const targetStart = Math.min(
    Math.floor(startDifficulty),
    config.levels.length,
  );
  const simMult = new DynamicMultiplier(config.multiplierSteps);
  let total = 0;

  for (let lvl = 0; lvl < targetStart; lvl++) {
    const spec = getLevelSpec(config, lvl);
    const runs = Math.max(0, Math.floor(spec.goodRuns));
    for (let r = 0; r < runs; r++) {
      total += Math.round(spec.score * simMult.value);
      simMult.onCorrect();
    }
  }

  return total;
}

export function isRoundTimeoutActive<TParams>(
  config: Pick<
    ResolvedExerciseConfig<TParams>,
    'mode' | 'enforceTimeout' | 'levels'
  >,
  levelState: LevelState,
  currentDifficulty: number,
): boolean {
  if (config.mode === 'practice') {
    return false;
  }
  if (!config.enforceTimeout) {
    return false;
  }
  if (levelState === 'NEW' || levelState === 'DOWN') {
    return false;
  }
  const spec = getLevelSpec(config, currentDifficulty);
  return spec.timeoutMs > 0;
}

export interface RoundOutcome {
  wasWarmUp: boolean;
  scoreDelta: number;
  previousDifficulty: number;
  newDifficulty: number;
  levelState: LevelState;
  multiplier: number;
}

export class ScoringEngine<TParams = unknown> {
  private readonly config: ResolvedExerciseConfig<TParams>;
  readonly multiplier: DynamicMultiplier;

  score: number;
  currentDifficulty: number;
  reachedDifficulty: number;
  levelState: LevelState = 'NEW';
  warmUpRemaining: number;
  warmUpState: WarmUpState;

  goodRuns = 0;
  badRuns = 0;
  totalGoodRuns = 0;
  totalBadRuns = 0;
  totalRounds = 0;
  correctRounds = 0;

  constructor(config: ResolvedExerciseConfig<TParams>) {
    this.config = config;
    const safeStart = Number.isFinite(config.startDifficulty)
      ? Math.floor(config.startDifficulty)
      : config.minD;
    this.currentDifficulty = Math.max(
      config.minD,
      Math.min(config.maxD, safeStart),
    );
    this.reachedDifficulty = this.currentDifficulty;
    this.warmUpRemaining =
      config.mode === 'practice' ? 0 : Math.max(0, Math.floor(config.warmUpRounds));
    this.warmUpState = this.warmUpRemaining > 0 ? 'Enabled' : 'Disabled';
    this.multiplier = new DynamicMultiplier(config.multiplierSteps);
    this.score =
      config.mode === 'practice' || config.mode === 'assessment'
        ? 0
        : getScoreForStartingDifficulty(config, this.currentDifficulty);
  }

  recordRoundResult(correct: boolean): RoundOutcome {
    const previousDifficulty = this.currentDifficulty;

    if (this.warmUpState === 'Enabled') {
      this.warmUpRemaining = Math.max(0, this.warmUpRemaining - 1);
      if (this.warmUpRemaining === 0) {
        this.warmUpState = 'Finished';
      }
      return {
        wasWarmUp: true,
        scoreDelta: 0,
        previousDifficulty,
        newDifficulty: this.currentDifficulty,
        levelState: this.levelState,
        multiplier: this.multiplier.value,
      };
    }

    this.totalRounds += 1;
    const spec = getLevelSpec(this.config, this.currentDifficulty);
    let scoreDelta = 0;

    if (correct) {
      this.correctRounds += 1;
      this.totalGoodRuns += 1;
      this.badRuns = 0;
      this.goodRuns += 1;

      scoreDelta =
        this.config.mode === 'practice'
          ? 0
          : Math.round(spec.score * this.multiplier.value);
      this.score += scoreDelta;
      this.multiplier.onCorrect();

      const goodTarget = Math.max(1, Math.floor(spec.goodRuns));
      if (
        this.goodRuns >= goodTarget &&
        this.currentDifficulty < this.config.maxD
      ) {
        this.currentDifficulty += 1;
        this.reachedDifficulty = Math.max(
          this.reachedDifficulty,
          this.currentDifficulty,
        );
        this.goodRuns = 0;
        this.levelState = 'UP';
      } else {
        this.levelState = 'SAME';
      }
    } else {
      this.totalBadRuns += 1;
      this.goodRuns = 0;
      this.badRuns += 1;
      this.multiplier.onWrong();

      const badTarget = Math.max(1, Math.floor(spec.badRuns));
      if (
        this.badRuns >= badTarget &&
        this.currentDifficulty > this.config.minD
      ) {
        this.currentDifficulty -= 1;
        this.badRuns = 0;
        this.levelState = 'DOWN';
      } else {
        this.levelState = 'SAME';
      }
    }

    return {
      wasWarmUp: false,
      scoreDelta,
      previousDifficulty,
      newDifficulty: this.currentDifficulty,
      levelState: this.levelState,
      multiplier: this.multiplier.value,
    };
  }

  getAccuracy(): number {
    return this.totalRounds > 0 ? this.correctRounds / this.totalRounds : 0;
  }
}
