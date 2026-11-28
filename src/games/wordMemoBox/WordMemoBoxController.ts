import type { WordMemoBoxParams } from '../../config/gameConfigs/wordMemoBox.ts';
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
  computeWordMemoBoxLayout,
  generateWordMemoBoxCycle,
  type WordMemoBoxCycle,
  type WordMemoBoxLayout,
} from './WordMemoBoxModel.ts';
import { renderWordMemoBox } from './WordMemoBoxView.ts';

export interface WordMemoBoxSnapshot {
  cycle: WordMemoBoxCycle;
  layout: WordMemoBoxLayout;
  state: ExerciseStateId;
  wordIdx: number;
  stepProgress: number;
  probeIdx: number;
  chosenAnswer: boolean | null;
  lastOutcome: 'none' | 'correct' | 'wrong';
}

export class WordMemoBoxController extends BaseExerciseController<WordMemoBoxParams> {
  private readonly rng: () => number;
  private readonly phaseTimers: PhaseTimerGroup;

  private currentCycle!: WordMemoBoxCycle;
  private layout!: WordMemoBoxLayout;
  private priorCycleWords: string[] = [];
  private wordIdx = 0;
  private stepElapsedMs = 0;
  private effectiveStepMs = 1000;
  private probeIdx = 0;
  private chosenAnswer: boolean | null = null;
  private focusedButton: 'yes' | 'no' | null = null;
  private lastOutcome: 'none' | 'correct' | 'wrong' = 'none';
  private localDisposed = false;

  constructor(
    baseConfig: ExerciseConfig<WordMemoBoxParams>,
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

  public getRoundSnapshot(): WordMemoBoxSnapshot {
    return {
      cycle: {
        ...this.currentCycle,
        enteringWords: [...this.currentCycle.enteringWords],
        activeBoxWords: [...this.currentCycle.activeBoxWords],
        priorCycleWords: [...this.currentCycle.priorCycleWords],
        probes: this.currentCycle.probes.map((p) => ({ ...p })),
      },
      layout: this.layout,
      state: this.stateMachine.current,
      wordIdx: this.wordIdx,
      stepProgress: Math.min(
        1,
        this.stepElapsedMs / Math.max(1, this.effectiveStepMs),
      ),
      probeIdx: this.probeIdx,
      chosenAnswer: this.chosenAnswer,
      lastOutcome: this.lastOutcome,
    };
  }

  private isRunActive(): boolean {
    return !this.localDisposed && this.timers.exerciseTimer.isActive();
  }

  protected override onInit(): void {
    this.priorCycleWords = [];
    this.layout = computeWordMemoBoxLayout(
      this.canvasSize.width,
      this.canvasSize.height,
    );
    this.onComplete(() => {
      this.phaseTimers.resetAll();
    });
  }

  protected override onShowRound(
    level: ExerciseLevelSpec<WordMemoBoxParams>,
  ): void {
    this.phaseTimers.resetAll();
    if (this.currentCycle) {
      const merged = [
        ...this.currentCycle.activeBoxWords,
        ...this.priorCycleWords,
      ];
      this.priorCycleWords = Array.from(new Set(merged)).slice(0, 24);
    }

    this.wordIdx = 0;
    this.stepElapsedMs = 0;
    this.probeIdx = 0;
    this.chosenAnswer = null;
    this.focusedButton = null;
    this.lastOutcome = 'none';

    this.currentCycle = generateWordMemoBoxCycle(
      level.params,
      this.locale,
      this.priorCycleWords,
      this.rng,
    );
    const speed = Math.max(0.5, this.config.animationSpeedFactor);
    this.effectiveStepMs = Math.max(
      450,
      Math.round((level.params.enterDurationMs + 500) / speed),
    );
    this.layout = computeWordMemoBoxLayout(
      this.canvasSize.width,
      this.canvasSize.height,
    );

    if (this.transitionTo(ExerciseState.MEMORIZE_STEP)) {
      if (this.currentCycle.enteringWords.length === 0) {
        this.transitionTo(ExerciseState.INPUT);
      } else {
        this.scheduleWordStepAdvance(0);
      }
    }
  }

  private scheduleWordStepAdvance(expectedWordIdx: number): void {
    this.phaseTimers.scheduleOnce(this.effectiveStepMs, () => {
      this.advanceWordStep(expectedWordIdx);
    });
  }

  private advanceWordStep(expectedWordIdx: number, resetElapsed = true): void {
    if (
      !this.isRunActive() ||
      this.getSnapshot().paused ||
      this.stateMachine.current !== ExerciseState.MEMORIZE_STEP ||
      expectedWordIdx !== this.wordIdx
    ) {
      return;
    }

    if (!this.silentFeedback) {
      this.sound.playTone('stimulus');
    }

    this.wordIdx += 1;
    if (resetElapsed) {
      this.stepElapsedMs = 0;
    }

    if (this.wordIdx >= this.currentCycle.enteringWords.length) {
      this.phaseTimers.resetAll();
      this.stepElapsedMs = 0;
      this.transitionTo(ExerciseState.INPUT);
    } else {
      this.scheduleWordStepAdvance(this.wordIdx);
    }
  }

  protected override onUpdate(dtMs: number): void {
    if (
      dtMs <= 0 ||
      this.getSnapshot().paused ||
      this.stateMachine.current !== ExerciseState.MEMORIZE_STEP ||
      !this.currentCycle
    ) {
      return;
    }

    this.stepElapsedMs += dtMs;
    while (
      this.stateMachine.current === ExerciseState.MEMORIZE_STEP &&
      this.stepElapsedMs >= this.effectiveStepMs &&
      this.wordIdx < this.currentCycle.enteringWords.length
    ) {
      this.stepElapsedMs -= this.effectiveStepMs;
      this.phaseTimers.resetAll();
      this.advanceWordStep(this.wordIdx, false);
    }
  }

  protected override onResize(size: CanvasSize): void {
    this.layout = computeWordMemoBoxLayout(size.width, size.height);
  }

  protected override onRender(
    ctx: CanvasRenderingContext2D,
    size: CanvasSize,
  ): void {
    if (!ctx || size.width <= 0 || size.height <= 0 || !this.currentCycle) {
      return;
    }
    renderWordMemoBox(
      ctx,
      size,
      {
        cycle: this.currentCycle,
        layout: this.layout,
        state: this.stateMachine.current,
        wordIdx: this.wordIdx,
        stepProgress: Math.min(
          1,
          this.stepElapsedMs / Math.max(1, this.effectiveStepMs),
        ),
        probeIdx: this.probeIdx,
        chosenAnswer: this.chosenAnswer,
        focusedButton: this.focusedButton,
        lastOutcome: this.lastOutcome,
      },
      this.locale,
    );
  }

  protected override onInput(event: CanvasInputEvent): void {
    const state = this.stateMachine.current;
    if (state !== ExerciseState.INPUT && state !== ExerciseState.CORRECT_STEP) {
      return;
    }

    if (event.type === 'pointerdown') {
      if (pointInRect(event.x, event.y, this.layout.yesRect)) {
        this.submitProbeAnswer(true);
        return;
      }
      if (pointInRect(event.x, event.y, this.layout.noRect)) {
        this.submitProbeAnswer(false);
      }
      return;
    }

    if (event.type === 'keydown' && !event.repeat) {
      const lower = event.key.toLowerCase();
      if (
        lower === 'y' ||
        lower === 'i' ||
        event.key === '1' ||
        event.key === 'ArrowLeft'
      ) {
        this.submitProbeAnswer(true);
        return;
      }
      if (
        lower === 'n' ||
        event.key === '2' ||
        event.key === 'ArrowRight'
      ) {
        this.submitProbeAnswer(false);
        return;
      }
      if (event.key === 'Tab') {
        this.focusedButton = this.focusedButton === 'yes' ? 'no' : 'yes';
        return;
      }
      if (
        (event.key === 'Enter' || event.key === ' ') &&
        this.focusedButton !== null
      ) {
        this.submitProbeAnswer(this.focusedButton === 'yes');
      }
    }
  }

  private submitProbeAnswer(answerYes: boolean): void {
    const state = this.stateMachine.current;
    if (state !== ExerciseState.INPUT && state !== ExerciseState.CORRECT_STEP) {
      return;
    }
    const probe = this.currentCycle.probes[this.probeIdx];
    if (!probe) {
      return;
    }

    this.chosenAnswer = answerYes;
    const correct = answerYes === probe.expectedInBox;

    if (!correct) {
      this.lastOutcome = 'wrong';
      this.submitRoundOutcome(false);
      this.scheduleNextRound();
      return;
    }

    if (this.probeIdx + 1 < this.currentCycle.probes.length) {
      this.probeIdx += 1;
      this.chosenAnswer = null;
      this.focusedButton = null;
      if (!this.silentFeedback) {
        this.sound.playTone('correct');
      }
      // Transition INPUT -> CORRECT_STEP -> INPUT so per-probe timeout & RT reset cleanly
      this.transitionTo(ExerciseState.CORRECT_STEP);
      this.transitionTo(ExerciseState.INPUT);
      return;
    }

    this.lastOutcome = 'correct';
    this.submitRoundOutcome(true);
    this.scheduleNextRound();
  }

  private scheduleNextRound(): void {
    if (!this.isRunActive()) {
      return;
    }
    this.phaseTimers.scheduleOnce(350, () => {
      if (!this.isRunActive() || this.getSnapshot().paused) {
        return;
      }
      this.transitionTo(ExerciseState.SHOW_ROUND);
    });
  }

  protected override onTimeout(state: ExerciseStateId): void {
    if (state === ExerciseState.INPUT) {
      this.chosenAnswer = null;
      this.lastOutcome = 'wrong';
    }
    super.onTimeout(state);
    if (state === ExerciseState.INPUT) {
      this.scheduleNextRound();
    }
  }

  protected override onPause(): void {
    this.phaseTimers.pauseAll();
  }

  protected override onResume(): void {
    this.phaseTimers.resumeAll();
  }

  protected override onDispose(): void {
    this.localDisposed = true;
    this.phaseTimers.resetAll();
  }
}
