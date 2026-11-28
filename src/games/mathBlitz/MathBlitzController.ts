import type { MathBlitzParams } from '../../config/gameConfigs/mathBlitz.ts';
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
  computeMathBlitzLayout,
  generateMathBlitzRound,
  type MathBlitzLayout,
  type MathBlitzRound,
  type MathOp,
} from './MathBlitzModel.ts';
import { renderMathBlitz } from './MathBlitzView.ts';

export interface MathBlitzSnapshot {
  round: MathBlitzRound;
  layout: MathBlitzLayout;
  state: ExerciseStateId;
  conveyorOffset: number;
  chosenIdx: number | null;
  lastOutcome: 'none' | 'correct' | 'wrong';
}

export class MathBlitzController extends BaseExerciseController<MathBlitzParams> {
  private readonly rng: () => number;
  private readonly phaseTimers: PhaseTimerGroup;

  private currentRound!: MathBlitzRound;
  private layout!: MathBlitzLayout;
  private conveyorElapsedMs = 0;
  private conveyorDurationMs = 7000;
  private chosenIdx: number | null = null;
  private focusedIdx: number | null = null;
  private lastOutcome: 'none' | 'correct' | 'wrong' = 'none';
  private pendingNextRound = false;
  private feedbackElapsedMs = 0;
  private localDisposed = false;

  constructor(
    baseConfig: ExerciseConfig<MathBlitzParams>,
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

  public getRoundSnapshot(): MathBlitzSnapshot {
    return {
      round: this.currentRound,
      layout: this.layout,
      state: this.stateMachine.current,
      conveyorOffset: Math.min(
        1,
        this.conveyorElapsedMs / Math.max(1, this.conveyorDurationMs),
      ),
      chosenIdx: this.chosenIdx,
      lastOutcome: this.lastOutcome,
    };
  }

  private isRunActive(): boolean {
    return !this.localDisposed && this.timers.exerciseTimer.isActive();
  }

  protected override onInit(): void {
    const p = this.currentLevelSpec.params;
    this.layout = computeMathBlitzLayout(
      this.canvasSize.width,
      this.canvasSize.height,
      p.numChoices,
    );
    this.onComplete(() => {
      this.phaseTimers.resetAll();
    });
  }

  protected override onShowRound(
    level: ExerciseLevelSpec<MathBlitzParams>,
  ): void {
    this.phaseTimers.resetAll();
    this.chosenIdx = null;
    this.focusedIdx = null;
    this.lastOutcome = 'none';
    this.pendingNextRound = false;
    this.feedbackElapsedMs = 0;
    this.conveyorElapsedMs = 0;
    this.conveyorDurationMs = Math.max(
      1000,
      Math.round(level.timeoutMs / Math.max(0.5, this.config.animationSpeedFactor)),
    );

    this.currentRound = generateMathBlitzRound(level.params, this.rng);
    this.layout = computeMathBlitzLayout(
      this.canvasSize.width,
      this.canvasSize.height,
      this.currentRound.choices.length,
    );

    this.transitionTo(ExerciseState.INPUT);
  }

  protected override onUpdate(dtMs: number): void {
    if (dtMs <= 0 || this.getSnapshot().paused || !this.currentRound) {
      return;
    }
    const state = this.stateMachine.current;
    if (state === ExerciseState.INPUT) {
      this.conveyorElapsedMs += dtMs;
      if (this.conveyorElapsedMs > this.conveyorDurationMs) {
        this.conveyorElapsedMs = this.conveyorElapsedMs % this.conveyorDurationMs;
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
    const count = this.currentRound
      ? this.currentRound.choices.length
      : this.currentLevelSpec.params.numChoices;
    this.layout = computeMathBlitzLayout(size.width, size.height, count);
  }

  protected override onRender(
    ctx: CanvasRenderingContext2D,
    size: CanvasSize,
  ): void {
    if (!ctx || size.width <= 0 || size.height <= 0 || !this.currentRound) {
      return;
    }
    renderMathBlitz(
      ctx,
      size,
      {
        round: this.currentRound,
        layout: this.layout,
        conveyorOffset: Math.min(
          1,
          this.conveyorElapsedMs / Math.max(1, this.conveyorDurationMs),
        ),
        chosenIdx: this.chosenIdx,
        focusedIdx: this.focusedIdx,
        lastOutcome: this.lastOutcome,
      },
      this.locale,
    );
  }

  protected override onInput(event: CanvasInputEvent): void {
    if (this.stateMachine.current !== ExerciseState.INPUT) {
      return;
    }

    if (event.type === 'pointerdown') {
      for (let i = 0; i < this.layout.choiceRects.length; i++) {
        if (pointInRect(event.x, event.y, this.layout.choiceRects[i])) {
          this.submitChoice(i);
          return;
        }
      }
      return;
    }

    if (event.type === 'keydown' && !event.repeat) {
      if (event.key >= '1' && event.key <= '4') {
        const idx = Number(event.key) - 1;
        if (idx < this.currentRound.choices.length) {
          this.submitChoice(idx);
          return;
        }
      }

      if (
        this.currentRound.targetType === 'OPERATION' &&
        (event.key === '+' ||
          event.key === '-' ||
          event.key === '*' ||
          event.key === '/')
      ) {
        const opKey = event.key as MathOp;
        const idx = this.currentRound.choices.findIndex(
          (c) => c.opValue === opKey,
        );
        if (idx >= 0) {
          this.submitChoice(idx);
          return;
        }
      }

      const count = this.currentRound.choices.length;
      const cur = this.focusedIdx ?? 0;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        this.focusedIdx = (cur + 1) % count;
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        this.focusedIdx = (cur - 1 + count) % count;
      } else if (
        (event.key === 'Enter' || event.key === ' ') &&
        this.focusedIdx !== null
      ) {
        this.submitChoice(this.focusedIdx);
      }
    }
  }

  private submitChoice(idx: number): void {
    if (
      this.stateMachine.current !== ExerciseState.INPUT ||
      idx < 0 ||
      idx >= this.currentRound.choices.length
    ) {
      return;
    }

    this.chosenIdx = idx;
    const correct = idx === this.currentRound.correctChoiceIdx;
    this.lastOutcome = correct ? 'correct' : 'wrong';
    this.submitRoundOutcome(correct);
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
      this.chosenIdx = null;
      this.lastOutcome = 'wrong';
      super.onTimeout(state);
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
