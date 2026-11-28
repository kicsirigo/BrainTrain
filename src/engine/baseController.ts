import type {
  ExerciseConfig,
  ExerciseLevelSpec,
  Locale,
} from '../config/types.ts';
import {
  DynamicMultiplier,
  ScoringEngine,
  isRoundTimeoutActive,
} from './scoring.ts';
import { ExerciseStateMachine } from './stateMachine.ts';
import {
  createTerminator,
  type ITerminator,
  type TerminationContext,
} from './terminators.ts';
import {
  EngineTimerSuite,
  defaultTimerScheduler,
  type TimerScheduler,
} from './timers.ts';
import {
  ExerciseState,
  getLevelSpec,
  normalizeExerciseMode,
  resolveLevelTimeoutMs,
  toConfigExerciseMode,
  type AssessmentPhase,
  type CanvasInputEvent,
  type CanvasSize,
  type ExerciseLaunchOptions,
  type ExerciseMode,
  type ExerciseRunResult,
  type ExerciseStateId,
  type FeedbackTone,
  type HudSnapshot,
  type IExerciseInstance,
  type IExercisePlugin,
  type ISoundService,
  type ResolvedExerciseConfig,
} from './types.ts';

export function resolveRuntimeConfig<TParams = unknown>(
  baseConfig: ExerciseConfig<TParams> | ResolvedExerciseConfig<TParams>,
  options?: ExerciseLaunchOptions,
): ResolvedExerciseConfig<TParams> {
  const mode: ExerciseMode =
    options?.modeOverride ?? normalizeExerciseMode(baseConfig.mode);
  const configMode = toConfigExerciseMode(mode);

  let terminatorClassNames = [...baseConfig.terminatorClassNames];
  let durationSec = baseConfig.durationSec;
  let enforceTimeout = baseConfig.enforceTimeout;
  let warmUpRounds = baseConfig.warmUpRounds;

  if (mode === 'practice') {
    terminatorClassNames = ['PracticeTerminator'];
    durationSec = 0;
    enforceTimeout = false;
    warmUpRounds = 0;
  } else if (mode === 'survivor') {
    terminatorClassNames = ['SurvivorTerminator'];
  } else if (mode === 'assessment' && terminatorClassNames.length === 0) {
    terminatorClassNames = ['AssessmentTerminator'];
  }

  const rawStart = options?.startDifficulty;
  const fallbackStart = Number.isFinite(baseConfig.defaultStartD)
    ? Math.floor(baseConfig.defaultStartD)
    : baseConfig.minD;
  const effectiveStart =
    typeof rawStart === 'number' && Number.isFinite(rawStart)
      ? Math.floor(rawStart)
      : fallbackStart;
  const startDifficulty = Math.max(
    baseConfig.minD,
    Math.min(baseConfig.maxD, effectiveStart),
  );

  return {
    ...baseConfig,
    mode,
    configMode,
    terminatorClassNames,
    durationSec,
    enforceTimeout,
    warmUpRounds,
    startDifficulty,
  };
}

export class ExerciseInitializer {
  static createInstance<TParams = unknown>(
    plugin: IExercisePlugin<TParams>,
    config: ExerciseConfig<TParams>,
    locale: Locale,
    sound: ISoundService,
    options?: ExerciseLaunchOptions,
  ): IExerciseInstance {
    return plugin.createInstance(config, locale, sound, options);
  }
}

export abstract class BaseExerciseController<TParams = unknown>
  implements IExerciseInstance
{
  protected readonly config: ResolvedExerciseConfig<TParams>;
  protected readonly locale: Locale;
  protected readonly sound: ISoundService;
  protected readonly options: ExerciseLaunchOptions;
  protected readonly stateMachine: ExerciseStateMachine;
  protected readonly timers: EngineTimerSuite;
  protected readonly scoring: ScoringEngine<TParams>;
  protected readonly terminator: ITerminator;
  protected readonly goalScore: number;

  protected canvasSize: CanvasSize = { width: 360, height: 480, dpr: 1 };

  private readonly hudListeners = new Set<(snapshot: HudSnapshot) => void>();
  private readonly completeListeners = new Set<
    (result: ExerciseRunResult) => void
  >();

  private started = false;
  private paused = false;
  private finished = false;
  private disposed = false;
  private aborted = false;
  private manualExitRequested = false;

  private isRoundFinished = true;
  private allowContinueForLevelUp = false;
  private levelTimeoutExpired = false;
  private feedbackTone: FeedbackTone = 'none';
  private statusBannerKey?: string;

  private assessmentPhase: AssessmentPhase = 'test';
  private assessmentRoundsInPhase = 0;
  private assessmentMaxRoundsInPhase?: number;

  private roundInputStartMs: number | null = null;
  private pauseStartedAtMs: number | null = null;
  private reactionPausedAccumMs = 0;
  private readonly reactionSamplesMs: number[] = [];
  private readonly customMetrics: Record<string, number> = {};

  constructor(
    baseConfig: ExerciseConfig<TParams>,
    locale: Locale,
    sound: ISoundService,
    options: ExerciseLaunchOptions = {},
    scheduler: TimerScheduler = defaultTimerScheduler,
  ) {
    this.config = resolveRuntimeConfig(baseConfig, options);
    this.locale = locale;
    this.sound = sound;
    this.options = options;

    if (options.soundEnabled !== undefined) {
      this.sound.setSoundEnabled(options.soundEnabled);
    }
    if (options.ttsEnabled !== undefined) {
      this.sound.setTtsEnabled(options.ttsEnabled);
    }

    this.stateMachine = new ExerciseStateMachine();
    this.timers = new EngineTimerSuite(scheduler);
    this.scoring = new ScoringEngine(this.config);
    this.terminator = createTerminator(this.config);
    this.goalScore =
      options.goalScore !== undefined && Number.isFinite(options.goalScore)
        ? Math.max(0, Math.round(options.goalScore))
        : 0;
  }

  protected getInitialState(): ExerciseStateId {
    return ExerciseState.SHOW_ROUND;
  }

  protected get silentFeedback(): boolean {
    return this.config.mode === 'assessment' && this.assessmentPhase === 'test';
  }

  protected get currentLevelSpec(): ExerciseLevelSpec<TParams> {
    return getLevelSpec(this.config, this.scoring.currentDifficulty);
  }

  protected setStatusBannerKey(key?: string): void {
    this.statusBannerKey = key;
    this.emitHudSnapshot();
  }

  protected setAssessmentPhase(
    phase: AssessmentPhase,
    maxRoundsInPhase?: number,
    levelTimeoutMsOverride?: number,
  ): void {
    this.assessmentPhase = phase;
    this.assessmentRoundsInPhase = 0;
    this.assessmentMaxRoundsInPhase = maxRoundsInPhase;
    this.levelTimeoutExpired = false;

    const timeoutMs = resolveLevelTimeoutMs(
      this.currentLevelSpec,
      levelTimeoutMsOverride,
    );
    this.timers.levelTimeoutTimer.reset();
    if (timeoutMs > 0 && this.config.mode !== 'practice') {
      this.timers.levelTimeoutTimer.start(timeoutMs, () => {
        if (this.finished || this.disposed) {
          return;
        }
        this.levelTimeoutExpired = true;
        const decision = this.terminator.onLevelTimeout(
          this.buildTerminationContext(),
        );
        if (decision.shouldTerminate) {
          this.finishExercise(decision.reason ?? 'level_timeout', false);
        } else {
          this.emitHudSnapshot();
        }
      });
    }
    this.emitHudSnapshot();
  }

  start(): void {
    if (this.started || this.disposed || this.finished) {
      return;
    }
    this.started = true;
    this.onInit();

    this.timers.exerciseTimer.start(() => {
      if (this.finished || this.disposed || this.paused) {
        return;
      }
      const decision = this.terminator.onTick(this.buildTerminationContext());
      if (decision.shouldTerminate) {
        this.finishExercise(decision.reason ?? 'time_up', false);
      } else {
        this.emitHudSnapshot();
      }
    });

    const levelTimeoutMs = resolveLevelTimeoutMs(this.currentLevelSpec);
    if (
      this.config.mode === 'assessment' &&
      levelTimeoutMs > 0 &&
      !this.timers.levelTimeoutTimer.isActive()
    ) {
      this.setAssessmentPhase(
        this.assessmentPhase,
        this.assessmentMaxRoundsInPhase,
        levelTimeoutMs,
      );
    }

    if (!this.silentFeedback) {
      this.sound.playTone('start');
    }

    this.transitionTo(this.getInitialState());
  }

  pause(): void {
    if (!this.started || this.paused || this.finished || this.disposed) {
      return;
    }
    this.paused = true;
    if (this.roundInputStartMs !== null) {
      this.pauseStartedAtMs = this.timers.scheduler.now();
    }
    this.timers.pauseAll();
    this.onPause();
    this.emitHudSnapshot();
  }

  resume(): void {
    if (!this.started || !this.paused || this.finished || this.disposed) {
      return;
    }
    if (this.pauseStartedAtMs !== null) {
      this.reactionPausedAccumMs += Math.max(
        0,
        this.timers.scheduler.now() - this.pauseStartedAtMs,
      );
      this.pauseStartedAtMs = null;
    }
    this.paused = false;
    this.timers.resumeAll();
    this.onResume();
    this.emitHudSnapshot();
  }

  abort(): void {
    if (this.finished || this.disposed) {
      return;
    }
    this.manualExitRequested = true;
    this.aborted = true;
    this.finishExercise('manual_exit', true);
  }

  resize(size: CanvasSize): void {
    this.canvasSize = size;
    if (!this.disposed) {
      this.onResize(size);
    }
  }

  render(ctx: CanvasRenderingContext2D, size: CanvasSize): void {
    if (this.disposed) {
      return;
    }
    this.onRender(ctx, size);
  }

  update(dtMs: number): void {
    if (!this.started || this.paused || this.finished || this.disposed) {
      return;
    }
    this.onUpdate(dtMs);
  }

  handleInput(event: CanvasInputEvent): void {
    if (!this.started || this.paused || this.finished || this.disposed) {
      return;
    }
    this.onInput(event);
  }

  getSnapshot(): HudSnapshot {
    const spec = this.currentLevelSpec;
    const durationMs =
      this.config.durationSec > 0 ? this.config.durationSec * 1000 : 0;
    const elapsedMs = Math.round(this.timers.exerciseTimer.getElapsedMs());
    const timeLeftMs =
      durationMs > 0 ? Math.max(0, durationMs - elapsedMs) : 0;

    const isInputTimeoutState =
      this.stateMachine.current === ExerciseState.INPUT ||
      ((this.stateMachine.current === ExerciseState.CORRECT_STEP ||
        this.stateMachine.current === ExerciseState.WRONG_STEP) &&
        !this.isRoundFinished &&
        this.timers.timeoutTimer.isActive());

    const roundTimeoutMs =
      isInputTimeoutState &&
      isRoundTimeoutActive(
        this.config,
        this.scoring.levelState,
        this.scoring.currentDifficulty,
      )
        ? spec.timeoutMs
        : this.stateMachine.current === ExerciseState.MEMORIZE_STEP &&
            this.config.mode !== 'practice' &&
            (spec.memorizeTimeoutMs ?? 0) > 0
          ? (spec.memorizeTimeoutMs ?? 0)
          : 0;

    const snapshot: HudSnapshot = {
      workoutId: this.config.workoutId,
      groupId: this.config.groupId,
      exerciseId: this.config.id,
      tier: this.config.tierOrMode,
      mode: this.config.mode,
      state: this.stateMachine.current,
      paused: this.paused,

      score: this.scoring.score,
      goalScore: this.goalScore,
      currentDifficulty: this.scoring.currentDifficulty,
      minDifficulty: this.config.minD,
      maxDifficulty: this.config.maxD,
      levelState: this.scoring.levelState,

      multiplier: this.scoring.multiplier.value,
      multiplierProgress: this.scoring.multiplier.getProgress(),
      goodRuns: this.scoring.goodRuns,
      goodRunsTarget: spec.goodRuns,
      badRuns: this.scoring.badRuns,
      badRunsTarget: spec.badRuns,
      totalGoodRuns: this.scoring.totalGoodRuns,
      totalBadRuns: this.scoring.totalBadRuns,
      totalRounds: this.scoring.totalRounds,
      correctRounds: this.scoring.correctRounds,

      warmUpState: this.scoring.warmUpState,
      warmUpRemaining: this.scoring.warmUpRemaining,

      elapsedMs,
      durationMs,
      timeLeftMs,
      roundTimeoutMs,
      roundTimeLeftMs: Math.round(this.timers.timeoutTimer.getTimeLeftMs()),
      levelTimeLeftMs: Math.round(
        this.timers.levelTimeoutTimer.getTimeLeftMs(),
      ),

      timeIsUp: this.terminator.timeIsUp,
      isFinalRound: this.terminator.timeIsUp && !this.isRoundFinished,
      hideClock: this.terminator.hideClock,
      hideMotivationalText: this.terminator.hideMotivationalText,
      silentFeedback: this.silentFeedback,
      feedbackTone: this.feedbackTone,
      ...(this.config.mode === 'assessment'
        ? { assessmentPhase: this.assessmentPhase }
        : {}),
      ...(this.statusBannerKey !== undefined
        ? { statusBannerKey: this.statusBannerKey }
        : {}),
    };

    return snapshot;
  }

  subscribeHud(listener: (snapshot: HudSnapshot) => void): () => void {
    this.hudListeners.add(listener);
    return () => {
      this.hudListeners.delete(listener);
    };
  }

  onComplete(listener: (result: ExerciseRunResult) => void): () => void {
    this.completeListeners.add(listener);
    return () => {
      this.completeListeners.delete(listener);
    };
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.timers.disposeAll();
    this.stateMachine.dispose();
    this.hudListeners.clear();
    this.completeListeners.clear();
    this.onDispose();
  }

  protected transitionTo(nextState: ExerciseStateId): boolean {
    if (this.paused || this.finished || this.disposed) {
      return false;
    }
    const ok = this.stateMachine.transition(nextState);
    if (!ok) {
      return false;
    }

    this.isRoundFinished =
      nextState === ExerciseState.CORRECT_ANSWER ||
      nextState === ExerciseState.WRONG_ANSWER ||
      nextState === ExerciseState.INIT ||
      nextState === ExerciseState.LEVEL_FINISHED;

    const spec = this.currentLevelSpec;

    if (nextState === ExerciseState.SHOW_ROUND) {
      this.timers.timeoutTimer.reset();
      this.feedbackTone = 'none';
      this.roundInputStartMs = null;
      this.reactionPausedAccumMs = 0;
      this.onShowRound(spec);
    } else if (nextState === ExerciseState.MEMORIZE_STEP) {
      this.timers.timeoutTimer.reset();
      this.roundInputStartMs = null;
      this.reactionPausedAccumMs = 0;
      const memMs = spec.memorizeTimeoutMs ?? 0;
      if (memMs > 0 && this.config.mode !== 'practice') {
        this.timers.timeoutTimer.start(memMs, () => {
          if (!this.paused && !this.finished && !this.disposed) {
            this.onTimeout(ExerciseState.MEMORIZE_STEP);
          }
        });
      }
    } else if (nextState === ExerciseState.INPUT) {
      this.timers.timeoutTimer.reset();
      if (this.scoring.warmUpState !== 'Enabled') {
        this.roundInputStartMs = this.timers.scheduler.now();
        this.reactionPausedAccumMs = 0;
      } else {
        this.roundInputStartMs = null;
        this.reactionPausedAccumMs = 0;
      }

      if (
        isRoundTimeoutActive(
          this.config,
          this.scoring.levelState,
          this.scoring.currentDifficulty,
        )
      ) {
        this.timers.timeoutTimer.start(spec.timeoutMs, () => {
          if (!this.paused && !this.finished && !this.disposed) {
            this.onTimeout(ExerciseState.INPUT);
          }
        });
      }
    }

    if (this.finished || this.disposed) {
      return true;
    }

    const decision = this.terminator.onStateTransition(
      this.buildTerminationContext(),
    );
    if (decision.shouldTerminate) {
      this.finishExercise(decision.reason ?? 'time_up', false);
      return true;
    }

    if (this.finished || this.disposed) {
      return true;
    }

    this.emitHudSnapshot();
    return true;
  }

  protected submitRoundOutcome(
    correct: boolean,
    opts?: {
      customMetrics?: Record<string, number>;
      allowContinueForLevelUp?: boolean;
    },
  ): void {
    const answerState = correct
      ? ExerciseState.CORRECT_ANSWER
      : ExerciseState.WRONG_ANSWER;
    if (
      this.finished ||
      this.disposed ||
      this.paused ||
      this.isRoundFinished ||
      !this.stateMachine.canTransition(answerState)
    ) {
      return;
    }

    if (
      this.scoring.warmUpState !== 'Enabled' &&
      this.roundInputStartMs !== null
    ) {
      const elapsedRt =
        this.timers.scheduler.now() -
        this.roundInputStartMs -
        this.reactionPausedAccumMs;
      this.reactionSamplesMs.push(Math.max(0, Math.round(elapsedRt)));
    }
    this.roundInputStartMs = null;
    this.pauseStartedAtMs = null;
    this.reactionPausedAccumMs = 0;
    this.timers.timeoutTimer.reset();

    const wasWarmUp = this.scoring.warmUpState === 'Enabled';
    const outcome = this.scoring.recordRoundResult(correct);
    if (!wasWarmUp) {
      this.assessmentRoundsInPhase += 1;
    }

    if (opts?.customMetrics) {
      for (const [k, v] of Object.entries(opts.customMetrics)) {
        if (typeof v === 'number' && Number.isFinite(v)) {
          this.customMetrics[k] = v;
        }
      }
    }

    this.allowContinueForLevelUp = opts?.allowContinueForLevelUp ?? false;

    if (this.silentFeedback) {
      this.feedbackTone = 'none';
    } else if (!correct) {
      this.feedbackTone =
        outcome.levelState === 'DOWN' ? 'levelDown' : 'wrong';
    } else {
      this.feedbackTone =
        outcome.levelState === 'UP' ? 'levelUp' : 'correct';
    }

    if (!this.silentFeedback) {
      this.sound.playTone(correct ? 'correct' : 'wrong');
      if (outcome.levelState === 'UP') {
        this.sound.playTone('levelUp');
      } else if (outcome.levelState === 'DOWN') {
        this.sound.playTone('levelDown');
      }
    }

    this.isRoundFinished = true;
    this.stateMachine.transition(answerState);

    if (this.finished || this.disposed) {
      return;
    }

    const decision = this.terminator.onRoundComplete(
      this.buildTerminationContext(),
    );
    if (decision.shouldTerminate) {
      this.finishExercise(decision.reason ?? 'time_up', false);
      return;
    }

    this.emitHudSnapshot();
  }

  protected setCustomMetric(key: string, value: number): void {
    if (Number.isFinite(value)) {
      this.customMetrics[key] = value;
    }
  }

  protected finishExercise(
    _reason: string,
    abortedFlag: boolean,
  ): void {
    if (this.finished || this.disposed) {
      return;
    }
    this.finished = true;
    this.aborted = abortedFlag;
    this.paused = false;

    const activeDurationMs = Math.round(this.timers.exerciseTimer.getElapsedMs());
    this.timers.disposeAll();

    if (!abortedFlag && !this.silentFeedback) {
      this.sound.playTone('finish');
    }

    const avgReactionMs =
      this.reactionSamplesMs.length > 0
        ? Math.round(
            this.reactionSamplesMs.reduce((acc, v) => acc + v, 0) /
              this.reactionSamplesMs.length,
          )
        : 0;

    const result: ExerciseRunResult = {
      workoutId: this.config.workoutId,
      groupId: this.config.groupId,
      exerciseId: this.config.id,
      tier: this.config.tierOrMode,
      mode: this.config.mode,
      score: this.scoring.score,
      accuracy: this.scoring.getAccuracy(),
      avgReactionMs,
      startDifficulty: this.config.startDifficulty,
      reachedDifficulty: this.scoring.reachedDifficulty,
      finalDifficulty: this.scoring.currentDifficulty,
      goodRuns: this.scoring.totalGoodRuns,
      badRuns: this.scoring.totalBadRuns,
      totalRounds: this.scoring.totalRounds,
      correctRounds: this.scoring.correctRounds,
      durationMs: activeDurationMs,
      maxMultiplierReached: this.scoring.multiplier.maxReached,
      aborted: this.aborted,
      completedAt: Date.now(),
      ...(Object.keys(this.customMetrics).length > 0
        ? { customMetrics: { ...this.customMetrics } }
        : {}),
    };

    this.emitHudSnapshot();
    for (const listener of Array.from(this.completeListeners)) {
      if (this.disposed) {
        break;
      }
      listener(result);
    }
  }

  private buildTerminationContext(): TerminationContext {
    return {
      mode: this.config.mode,
      state: this.stateMachine.current,
      prevState: this.stateMachine.previous,
      elapsedMs: this.timers.exerciseTimer.getElapsedMs(),
      durationMs:
        this.config.durationSec > 0 ? this.config.durationSec * 1000 : 0,
      isRoundFinished: this.isRoundFinished,
      allowContinueForLevelUp: this.allowContinueForLevelUp,
      totalGoodRuns: this.scoring.totalGoodRuns,
      totalBadRuns: this.scoring.totalBadRuns,
      totalRounds: this.scoring.totalRounds,
      assessmentPhase: this.assessmentPhase,
      assessmentRoundsInPhase: this.assessmentRoundsInPhase,
      assessmentMaxRoundsInPhase: this.assessmentMaxRoundsInPhase,
      levelTimeoutExpired: this.levelTimeoutExpired,
      manualExitRequested: this.manualExitRequested,
    };
  }

  private emitHudSnapshot(): void {
    if (this.disposed) {
      return;
    }
    const snapshot = this.getSnapshot();
    for (const listener of Array.from(this.hudListeners)) {
      if (this.disposed) {
        break;
      }
      listener(snapshot);
    }
  }

  protected onTimeout(state: ExerciseStateId): void {
    if (state === ExerciseState.MEMORIZE_STEP) {
      this.transitionTo(ExerciseState.INPUT);
      return;
    }
    if (state === ExerciseState.INPUT) {
      this.submitRoundOutcome(false);
    }
  }

  protected abstract onInit(): void;
  protected abstract onShowRound(level: ExerciseLevelSpec<TParams>): void;
  protected abstract onRender(
    ctx: CanvasRenderingContext2D,
    size: CanvasSize,
  ): void;
  protected abstract onInput(event: CanvasInputEvent): void;

  protected onUpdate(_dtMs: number): void {}
  protected onResize(_size: CanvasSize): void {}
  protected onPause(): void {}
  protected onResume(): void {}
  protected onDispose(): void {}
}

export { DynamicMultiplier };
