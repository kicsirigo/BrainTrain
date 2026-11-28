import type { MemoflowParams } from '../../config/gameConfigs/memoflow.ts';
import type {
  ExerciseConfig,
  ExerciseLevelSpec,
  Locale,
} from '../../config/types.ts';
import { BaseExerciseController } from '../../engine/baseController.ts';
import type { TimerScheduler } from '../../engine/timers.ts';
import {
  ExerciseState,
  type CanvasInputEvent,
  type CanvasSize,
  type ExerciseLaunchOptions,
  type ExerciseStateId,
  type ISoundService,
} from '../../engine/types.ts';
import { pointInRect } from '../shared/geometry.ts';
import { PhaseTimerGroup } from '../shared/phaseTimer.ts';
import {
  computeMemoflowLayout,
  generateMemoflowTrial,
  type MemoflowLayout,
  type MemoflowTrial,
} from './MemoflowModel.ts';
import { renderMemoflow } from './MemoflowView.ts';

export interface MemoflowSnapshot {
  trial: MemoflowTrial;
  layout: MemoflowLayout;
  state: ExerciseStateId;
  stimulusVisible: boolean;
  chosenMatch: boolean | null;
  lastOutcome: 'none' | 'correct' | 'wrong';
  historyLength: number;
  activeNBack: number;
  hits: number;
  misses: number;
  falseAlarms: number;
  correctRejections: number;
}

export class MemoflowController extends BaseExerciseController<MemoflowParams> {
  private readonly rng: () => number;
  private readonly phaseTimers: PhaseTimerGroup;

  private layout!: MemoflowLayout;
  private currentTrial!: MemoflowTrial;
  private history: number[] = [];
  private activeNBack = 0;
  private stimulusVisible = true;
  private effectiveStimulusMs = 1000;
  private effectiveIsiMs = 500;
  private phaseElapsedMs = 0;
  private primingTotal = 0;
  private primingStep = 0;
  private streamIndex = 0;

  private chosenMatch: boolean | null = null;
  private lastOutcome: 'none' | 'correct' | 'wrong' = 'none';
  private pendingNextRound = false;
  private feedbackElapsedMs = 0;
  private localDisposed = false;

  private hits = 0;
  private misses = 0;
  private falseAlarms = 0;
  private correctRejections = 0;

  constructor(
    baseConfig: ExerciseConfig<MemoflowParams>,
    locale: Locale,
    sound: ISoundService,
    options: ExerciseLaunchOptions = {},
    scheduler?: TimerScheduler,
    rng: () => number = Math.random,
  ) {
    super(baseConfig, locale, sound, options, scheduler);
    this.rng = rng;
    this.phaseTimers = new PhaseTimerGroup(this.timers.scheduler);
  }

  public getRoundSnapshot(): MemoflowSnapshot {
    return {
      trial: this.currentTrial,
      layout: this.layout,
      state: this.stateMachine.current,
      stimulusVisible: this.stimulusVisible,
      chosenMatch: this.chosenMatch,
      lastOutcome: this.lastOutcome,
      historyLength: this.history.length,
      activeNBack: this.activeNBack,
      hits: this.hits,
      misses: this.misses,
      falseAlarms: this.falseAlarms,
      correctRejections: this.correctRejections,
    };
  }

  private isRunActive(): boolean {
    return !this.localDisposed && this.timers.exerciseTimer.isActive();
  }

  protected override onInit(): void {
    this.layout = computeMemoflowLayout(
      this.canvasSize.width,
      this.canvasSize.height,
    );
    this.history = [];
    this.activeNBack = 0;
    this.streamIndex = 0;
    this.hits = 0;
    this.misses = 0;
    this.falseAlarms = 0;
    this.correctRejections = 0;
    this.onComplete(() => {
      this.phaseTimers.resetAll();
    });
  }

  protected override onShowRound(
    level: ExerciseLevelSpec<MemoflowParams>,
  ): void {
    this.phaseTimers.resetAll();
    this.chosenMatch = null;
    this.lastOutcome = 'none';
    this.pendingNextRound = false;
    this.feedbackElapsedMs = 0;
    this.phaseElapsedMs = 0;
    this.stimulusVisible = true;

    const params = level.params;
    const speedFactor = Math.max(0.25, this.config.animationSpeedFactor);
    this.effectiveStimulusMs = Math.max(
      180,
      Math.round(params.stimulusDurationMs / speedFactor),
    );
    this.effectiveIsiMs = Math.max(
      100,
      Math.round(params.isiMs / speedFactor),
    );

    if (params.nBack !== this.activeNBack) {
      this.history = [];
      this.activeNBack = params.nBack;
      this.primingTotal = params.nBack;
      this.primingStep = 0;
    }

    this.currentTrial = generateMemoflowTrial(params, this.history, this.rng);
    this.history.push(this.currentTrial.card.id);
    const maxHist = Math.max(16, params.nBack + 4);
    if (this.history.length > maxHist) {
      this.history.shift();
    }
    this.streamIndex += 1;

    if (!this.silentFeedback) {
      this.sound.playTone('stimulus');
    }

    if (this.currentTrial.isPriming) {
      this.primingStep += 1;
      if (this.transitionTo(ExerciseState.MEMORIZE_STEP)) {
        this.scheduleStimulusHide();
        const totalPrimingStepMs =
          this.effectiveStimulusMs + this.effectiveIsiMs;
        this.phaseTimers.scheduleOnce(totalPrimingStepMs, () => {
          this.advancePrimingStep();
        });
      }
    } else {
      if (this.transitionTo(ExerciseState.INPUT)) {
        this.scheduleStimulusHide();
      }
    }
  }

  private scheduleStimulusHide(): void {
    this.phaseTimers.scheduleOnce(this.effectiveStimulusMs, () => {
      if (
        !this.isRunActive() ||
        this.getSnapshot().paused ||
        (this.stateMachine.current !== ExerciseState.MEMORIZE_STEP &&
          this.stateMachine.current !== ExerciseState.INPUT)
      ) {
        return;
      }
      this.stimulusVisible = false;
    });
  }

  private advancePrimingStep(): void {
    if (
      !this.isRunActive() ||
      this.getSnapshot().paused ||
      this.stateMachine.current !== ExerciseState.MEMORIZE_STEP
    ) {
      return;
    }
    this.phaseTimers.resetAll();
    this.transitionTo(ExerciseState.SHOW_ROUND);
  }

  protected override onUpdate(dtMs: number): void {
    if (dtMs <= 0 || this.getSnapshot().paused || !this.currentTrial) {
      return;
    }

    const state = this.stateMachine.current;
    if (state === ExerciseState.MEMORIZE_STEP) {
      this.phaseElapsedMs += dtMs;
      if (this.stimulusVisible && this.phaseElapsedMs >= this.effectiveStimulusMs) {
        this.stimulusVisible = false;
      }
      const totalPrimingStepMs =
        this.effectiveStimulusMs + this.effectiveIsiMs;
      if (this.phaseElapsedMs >= totalPrimingStepMs) {
        this.advancePrimingStep();
      }
      return;
    }

    if (state === ExerciseState.INPUT) {
      this.phaseElapsedMs += dtMs;
      if (this.stimulusVisible && this.phaseElapsedMs >= this.effectiveStimulusMs) {
        this.stimulusVisible = false;
      }
      return;
    }

    if (
      this.pendingNextRound &&
      (state === ExerciseState.CORRECT_ANSWER ||
        state === ExerciseState.WRONG_ANSWER)
    ) {
      this.feedbackElapsedMs += dtMs;
      if (this.feedbackElapsedMs >= 320) {
        this.pendingNextRound = false;
        this.phaseTimers.resetAll();
        this.transitionTo(ExerciseState.SHOW_ROUND);
      }
    }
  }

  protected override onResize(size: CanvasSize): void {
    this.layout = computeMemoflowLayout(size.width, size.height);
  }

  protected override onRender(
    ctx: CanvasRenderingContext2D,
    size: CanvasSize,
  ): void {
    if (!ctx || size.width <= 0 || size.height <= 0 || !this.currentTrial) {
      return;
    }
    renderMemoflow(
      ctx,
      size,
      {
        trial: this.currentTrial,
        layout: this.layout,
        state: this.stateMachine.current,
        stimulusVisible: this.stimulusVisible,
        chosenMatch: this.chosenMatch,
        lastOutcome: this.lastOutcome,
        primingStep: this.primingStep,
        primingTotal: this.primingTotal,
        streamIndex: this.streamIndex,
      },
      this.locale,
    );
  }

  protected override onInput(event: CanvasInputEvent): void {
    if (
      this.stateMachine.current !== ExerciseState.INPUT ||
      this.currentTrial.isPriming
    ) {
      return;
    }

    if (event.type === 'pointerdown') {
      if (pointInRect(event.x, event.y, this.layout.matchRect)) {
        this.submitMatchChoice(true);
        return;
      }
      if (pointInRect(event.x, event.y, this.layout.noMatchRect)) {
        this.submitMatchChoice(false);
        return;
      }
      return;
    }

    if (event.type === 'keydown' && !event.repeat) {
      const k = event.key.toLowerCase();
      if (k === 'm' || k === '1' || event.key === 'ArrowLeft') {
        this.submitMatchChoice(true);
        return;
      }
      if (k === 'n' || k === '2' || event.key === 'ArrowRight') {
        this.submitMatchChoice(false);
      }
    }
  }

  private buildMetrics(): Record<string, number> {
    return {
      hits: this.hits,
      misses: this.misses,
      falseAlarms: this.falseAlarms,
      correctRejections: this.correctRejections,
      nBack: this.activeNBack,
    };
  }

  private submitMatchChoice(pressedMatch: boolean): void {
    if (
      this.stateMachine.current !== ExerciseState.INPUT ||
      this.currentTrial.isPriming
    ) {
      return;
    }

    this.phaseTimers.resetAll();
    this.chosenMatch = pressedMatch;

    const isMatch = this.currentTrial.isMatch;
    if (isMatch && pressedMatch) {
      this.hits += 1;
    } else if (isMatch && !pressedMatch) {
      this.misses += 1;
    } else if (!isMatch && pressedMatch) {
      this.falseAlarms += 1;
    } else {
      this.correctRejections += 1;
    }

    const correct = pressedMatch === isMatch;
    this.lastOutcome = correct ? 'correct' : 'wrong';

    this.submitRoundOutcome(correct, {
      customMetrics: this.buildMetrics(),
    });
    this.scheduleNextRound();
  }

  private scheduleNextRound(): void {
    if (!this.isRunActive()) {
      return;
    }
    this.pendingNextRound = true;
    this.feedbackElapsedMs = 0;
    this.phaseTimers.scheduleOnce(320, () => {
      if (
        !this.isRunActive() ||
        this.getSnapshot().paused ||
        !this.pendingNextRound
      ) {
        return;
      }
      this.pendingNextRound = false;
      this.transitionTo(ExerciseState.SHOW_ROUND);
    });
  }

  protected override onTimeout(state: ExerciseStateId): void {
    if (state === ExerciseState.INPUT) {
      this.phaseTimers.resetAll();
      this.chosenMatch = null;
      this.lastOutcome = 'wrong';
      if (this.currentTrial?.isMatch) {
        this.misses += 1;
      }
      this.submitRoundOutcome(false, {
        customMetrics: this.buildMetrics(),
      });
      this.scheduleNextRound();
      return;
    }
    super.onTimeout(state);
  }

  protected override onPause(): void {
    this.phaseTimers.pauseAll();
  }

  protected override onResume(): void {
    this.phaseTimers.resumeAll();
  }

  protected override onDispose(): void {
    this.localDisposed = true;
    this.pendingNextRound = false;
    this.phaseTimers.resetAll();
  }
}
