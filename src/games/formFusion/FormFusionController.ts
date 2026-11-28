import type { FormFusionParams } from '../../config/gameConfigs/formFusion.ts';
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
  computeFormFusionLayout,
  generateFormFusionRound,
  type FormFusionLayout,
  type FormFusionRound,
} from './FormFusionModel.ts';
import { renderFormFusion } from './FormFusionView.ts';

export interface FormFusionSnapshot {
  round: FormFusionRound;
  layout: FormFusionLayout;
  state: ExerciseStateId;
  chosenOptionIdx: number | null;
  lastOutcome: 'none' | 'correct' | 'wrong';
}

export class FormFusionController extends BaseExerciseController<FormFusionParams> {
  private readonly rng: () => number;
  private readonly phaseTimers: PhaseTimerGroup;

  private currentRound!: FormFusionRound;
  private layout!: FormFusionLayout;
  private chosenOptionIdx: number | null = null;
  private focusedOptionIdx: number | null = null;
  private lastOutcome: 'none' | 'correct' | 'wrong' = 'none';
  private localDisposed = false;

  constructor(
    baseConfig: ExerciseConfig<FormFusionParams>,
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

  public getRoundSnapshot(): FormFusionSnapshot {
    return {
      round: this.currentRound,
      layout: this.layout,
      state: this.stateMachine.current,
      chosenOptionIdx: this.chosenOptionIdx,
      lastOutcome: this.lastOutcome,
    };
  }

  private isRunActive(): boolean {
    return !this.localDisposed && this.timers.exerciseTimer.isActive();
  }

  protected override onInit(): void {
    this.layout = computeFormFusionLayout(
      this.canvasSize.width,
      this.canvasSize.height,
      this.currentLevelSpec.params.numOptions,
    );
    this.onComplete(() => {
      this.phaseTimers.resetAll();
    });
  }

  protected override onShowRound(
    level: ExerciseLevelSpec<FormFusionParams>,
  ): void {
    this.phaseTimers.resetAll();
    this.chosenOptionIdx = null;
    this.focusedOptionIdx = null;
    this.lastOutcome = 'none';

    this.currentRound = generateFormFusionRound(level.params, this.rng);
    this.layout = computeFormFusionLayout(
      this.canvasSize.width,
      this.canvasSize.height,
      this.currentRound.options.length,
    );

    this.transitionTo(ExerciseState.INPUT);
  }

  protected override onResize(size: CanvasSize): void {
    const count = this.currentRound
      ? this.currentRound.options.length
      : this.currentLevelSpec.params.numOptions;
    this.layout = computeFormFusionLayout(size.width, size.height, count);
  }

  protected override onRender(
    ctx: CanvasRenderingContext2D,
    size: CanvasSize,
  ): void {
    if (!ctx || size.width <= 0 || size.height <= 0 || !this.currentRound) {
      return;
    }
    renderFormFusion(
      ctx,
      size,
      {
        round: this.currentRound,
        layout: this.layout,
        chosenOptionIdx: this.chosenOptionIdx,
        focusedOptionIdx: this.focusedOptionIdx,
        lastOutcome: this.lastOutcome,
        silentFeedback: this.silentFeedback,
      },
      this.locale,
    );
  }

  protected override onInput(event: CanvasInputEvent): void {
    if (this.stateMachine.current !== ExerciseState.INPUT) {
      return;
    }

    if (event.type === 'pointerdown') {
      for (let i = 0; i < this.layout.optionRects.length; i++) {
        if (pointInRect(event.x, event.y, this.layout.optionRects[i])) {
          this.selectOption(i);
          return;
        }
      }
      return;
    }

    if (event.type === 'keydown' && !event.repeat) {
      const total = this.currentRound.options.length;
      if (event.key >= '1' && event.key <= '4') {
        const idx = Number(event.key) - 1;
        if (idx < total) {
          this.selectOption(idx);
        }
        return;
      }
      const cur = this.focusedOptionIdx ?? 0;
      if (event.key === 'ArrowRight') {
        this.focusedOptionIdx = (cur + 1) % total;
      } else if (event.key === 'ArrowLeft') {
        this.focusedOptionIdx = (cur - 1 + total) % total;
      } else if (event.key === 'ArrowDown') {
        this.focusedOptionIdx = (cur + 2) % total;
      } else if (event.key === 'ArrowUp') {
        this.focusedOptionIdx = (cur - 2 + total) % total;
      } else if (
        (event.key === 'Enter' || event.key === ' ') &&
        this.focusedOptionIdx !== null
      ) {
        this.selectOption(this.focusedOptionIdx);
      }
    }
  }

  private selectOption(optionIdx: number): void {
    if (this.stateMachine.current !== ExerciseState.INPUT) {
      return;
    }
    if (optionIdx < 0 || optionIdx >= this.currentRound.options.length) {
      return;
    }

    const correct = optionIdx === this.currentRound.correctIndex;
    this.chosenOptionIdx = optionIdx;
    this.lastOutcome = correct ? 'correct' : 'wrong';
    this.submitRoundOutcome(correct);
    this.scheduleNextRound();
  }

  private scheduleNextRound(): void {
    if (!this.isRunActive()) {
      return;
    }
    const delayMs = this.silentFeedback ? 150 : 350;
    this.phaseTimers.scheduleOnce(delayMs, () => {
      if (!this.isRunActive() || this.getSnapshot().paused) {
        return;
      }
      this.transitionTo(ExerciseState.SHOW_ROUND);
    });
  }

  protected override onTimeout(state: ExerciseStateId): void {
    if (state === ExerciseState.INPUT) {
      this.chosenOptionIdx = null;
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
