import type { MemoboxParams } from '../../config/gameConfigs/memobox.ts';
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
  applyMemoboxStep,
  computeMemoboxLayout,
  generateMemoboxRound,
  type MemoboxBoxState,
  type MemoboxLayout,
  type MemoboxRound,
} from './MemoboxModel.ts';
import { renderMemobox } from './MemoboxView.ts';

export interface MemoboxSnapshot {
  round: MemoboxRound;
  layout: MemoboxLayout;
  state: ExerciseStateId;
  stepIdx: number;
  stepProgress: number;
  questionIdx: number;
  liveSlots: MemoboxBoxState[];
  chosenButtonIdx: number | null;
  lastOutcome: 'none' | 'correct' | 'wrong';
}

export class MemoboxController extends BaseExerciseController<MemoboxParams> {
  private readonly rng: () => number;
  private readonly phaseTimers: PhaseTimerGroup;

  private currentRound!: MemoboxRound;
  private layout!: MemoboxLayout;
  private liveSlots: MemoboxBoxState[] = [];
  private stepIdx = 0;
  private stepElapsedMs = 0;
  private effectiveStepMs = 700;
  private questionIdx = 0;
  private chosenButtonIdx: number | null = null;
  private focusedButtonIdx: number | null = null;
  private lastOutcome: 'none' | 'correct' | 'wrong' = 'none';
  private localDisposed = false;

  constructor(
    baseConfig: ExerciseConfig<MemoboxParams>,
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

  public getRoundSnapshot(): MemoboxSnapshot {
    return {
      round: this.currentRound,
      layout: this.layout,
      state: this.stateMachine.current,
      stepIdx: this.stepIdx,
      stepProgress: Math.min(1, this.stepElapsedMs / Math.max(1, this.effectiveStepMs)),
      questionIdx: this.questionIdx,
      liveSlots: this.liveSlots.map((b) => ({
        boxId: b.boxId,
        items: b.items.map((it) => ({ ...it })),
      })),
      chosenButtonIdx: this.chosenButtonIdx,
      lastOutcome: this.lastOutcome,
    };
  }

  private isRunActive(): boolean {
    return !this.localDisposed && this.timers.exerciseTimer.isActive();
  }

  protected override onInit(): void {
    const p = this.currentLevelSpec.params;
    this.layout = computeMemoboxLayout(
      this.canvasSize.width,
      this.canvasSize.height,
      p.numBoxes,
      5,
    );
    this.onComplete(() => {
      this.phaseTimers.resetAll();
    });
  }

  protected override onShowRound(
    level: ExerciseLevelSpec<MemoboxParams>,
  ): void {
    this.phaseTimers.resetAll();
    this.stepIdx = 0;
    this.stepElapsedMs = 0;
    this.questionIdx = 0;
    this.chosenButtonIdx = null;
    this.focusedButtonIdx = null;
    this.lastOutcome = 'none';

    this.currentRound = generateMemoboxRound(level.params, this.rng);
    this.liveSlots = Array.from(
      { length: this.currentRound.numBoxes },
      (_, id) => ({ boxId: id, items: [] }),
    );
    this.effectiveStepMs = Math.max(
      180,
      Math.round(
        this.currentRound.stepDurationMs / this.config.animationSpeedFactor,
      ),
    );
    this.layout = computeMemoboxLayout(
      this.canvasSize.width,
      this.canvasSize.height,
      this.currentRound.numBoxes,
      this.currentRound.maxButtonValue,
    );

    if (this.transitionTo(ExerciseState.MEMORIZE_STEP)) {
      if (this.currentRound.steps.length === 0) {
        this.transitionTo(ExerciseState.INPUT);
      } else {
        this.scheduleStepAdvance(0);
      }
    }
  }

  private scheduleStepAdvance(expectedStepIdx: number): void {
    this.phaseTimers.scheduleOnce(this.effectiveStepMs, () => {
      this.advanceMemorizeStep(expectedStepIdx);
    });
  }

  private advanceMemorizeStep(expectedStepIdx: number): void {
    if (
      !this.isRunActive() ||
      this.getSnapshot().paused ||
      this.stateMachine.current !== ExerciseState.MEMORIZE_STEP ||
      expectedStepIdx !== this.stepIdx
    ) {
      return;
    }

    const step = this.currentRound.steps[this.stepIdx];
    if (step) {
      applyMemoboxStep(this.liveSlots, step);
      if (!this.silentFeedback) {
        this.sound.playTone('stimulus');
      }
    }
    this.stepIdx += 1;
    this.stepElapsedMs = 0;

    if (this.stepIdx >= this.currentRound.steps.length) {
      this.phaseTimers.resetAll();
      this.transitionTo(ExerciseState.INPUT);
    } else {
      this.scheduleStepAdvance(this.stepIdx);
    }
  }

  protected override onUpdate(dtMs: number): void {
    if (
      dtMs <= 0 ||
      this.getSnapshot().paused ||
      this.stateMachine.current !== ExerciseState.MEMORIZE_STEP ||
      !this.currentRound
    ) {
      return;
    }

    this.stepElapsedMs += dtMs;
    while (
      this.stateMachine.current === ExerciseState.MEMORIZE_STEP &&
      this.stepElapsedMs >= this.effectiveStepMs &&
      this.stepIdx < this.currentRound.steps.length
    ) {
      this.stepElapsedMs -= this.effectiveStepMs;
      this.phaseTimers.resetAll();
      this.advanceMemorizeStep(this.stepIdx);
    }
  }

  protected override onResize(size: CanvasSize): void {
    const boxes = this.currentRound
      ? this.currentRound.numBoxes
      : this.currentLevelSpec.params.numBoxes;
    const maxBtn = this.currentRound ? this.currentRound.maxButtonValue : 5;
    this.layout = computeMemoboxLayout(size.width, size.height, boxes, maxBtn);
  }

  protected override onRender(
    ctx: CanvasRenderingContext2D,
    size: CanvasSize,
  ): void {
    if (!ctx || size.width <= 0 || size.height <= 0 || !this.currentRound) {
      return;
    }
    renderMemobox(
      ctx,
      size,
      {
        round: this.currentRound,
        layout: this.layout,
        state: this.stateMachine.current,
        liveSlots: this.liveSlots,
        stepIdx: this.stepIdx,
        stepProgress: Math.min(
          1,
          this.stepElapsedMs / Math.max(1, this.effectiveStepMs),
        ),
        questionIdx: this.questionIdx,
        chosenButtonIdx: this.chosenButtonIdx,
        focusedButtonIdx: this.focusedButtonIdx,
        lastOutcome: this.lastOutcome,
        colorblind: this.options.colorblind ?? false,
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
      for (let val = 0; val < this.layout.buttonRects.length; val++) {
        if (pointInRect(event.x, event.y, this.layout.buttonRects[val])) {
          this.submitCountAnswer(val);
          return;
        }
      }
      return;
    }

    if (event.type === 'keydown' && !event.repeat) {
      const maxVal = this.currentRound.maxButtonValue;
      let directVal: number | null = null;
      if (event.key >= '0' && event.key <= '9') {
        directVal = Number(event.key);
      } else if (event.key.toLowerCase() === 'a') {
        directVal = 10;
      } else if (event.key.toLowerCase() === 'b') {
        directVal = 11;
      } else if (event.key.toLowerCase() === 'c') {
        directVal = 12;
      }
      if (directVal !== null && directVal <= maxVal) {
        this.submitCountAnswer(directVal);
        return;
      }

      const total = maxVal + 1;
      const cur = this.focusedButtonIdx ?? 0;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        this.focusedButtonIdx = (cur + 1) % total;
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        this.focusedButtonIdx = (cur - 1 + total) % total;
      } else if (
        (event.key === 'Enter' || event.key === ' ') &&
        this.focusedButtonIdx !== null
      ) {
        this.submitCountAnswer(this.focusedButtonIdx);
      }
    }
  }

  private submitCountAnswer(val: number): void {
    const state = this.stateMachine.current;
    if (state !== ExerciseState.INPUT && state !== ExerciseState.CORRECT_STEP) {
      return;
    }
    const q = this.currentRound.questions[this.questionIdx];
    if (!q) return;

    this.chosenButtonIdx = val;
    const correct = val === q.expectedCount;

    if (!correct) {
      this.lastOutcome = 'wrong';
      this.submitRoundOutcome(false);
      this.scheduleNextRound();
      return;
    }

    if (this.questionIdx + 1 < this.currentRound.questions.length) {
      this.questionIdx += 1;
      this.chosenButtonIdx = null;
      this.focusedButtonIdx = null;
      if (!this.silentFeedback) {
        this.sound.playTone('correct');
      }
      this.transitionTo(ExerciseState.CORRECT_STEP);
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
      this.chosenButtonIdx = null;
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
