import type { ChainReactionParams } from '../../config/gameConfigs/chainReaction.ts';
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
  computeChainReactionLayout,
  generateChainReactionRound,
  type ChainReactionLayout,
  type ChainReactionRound,
} from './ChainReactionModel.ts';
import { renderChainReaction } from './ChainReactionView.ts';

export interface ChainReactionSnapshot {
  round: ChainReactionRound;
  layout: ChainReactionLayout;
  state: ExerciseStateId;
  stepIdx: number;
  chosenIdx: number | null;
  lastOutcome: 'none' | 'correct' | 'wrong';
}

export class ChainReactionController extends BaseExerciseController<ChainReactionParams> {
  private readonly rng: () => number;
  private readonly phaseTimers: PhaseTimerGroup;

  private currentRound!: ChainReactionRound;
  private layout!: ChainReactionLayout;
  private stepIdx = 0;
  private chosenIdx: number | null = null;
  private focusedIdx: number | null = null;
  private lastOutcome: 'none' | 'correct' | 'wrong' = 'none';
  private pendingNextRound = false;
  private feedbackElapsedMs = 0;
  private localDisposed = false;

  constructor(
    baseConfig: ExerciseConfig<ChainReactionParams>,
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

  public getRoundSnapshot(): ChainReactionSnapshot {
    return {
      round: this.currentRound,
      layout: this.layout,
      state: this.stateMachine.current,
      stepIdx: this.stepIdx,
      chosenIdx: this.chosenIdx,
      lastOutcome: this.lastOutcome,
    };
  }

  private isRunActive(): boolean {
    return !this.localDisposed && this.timers.exerciseTimer.isActive();
  }

  protected override onInit(): void {
    const p = this.currentLevelSpec.params;
    this.layout = computeChainReactionLayout(
      this.canvasSize.width,
      this.canvasSize.height,
      p.numChoices,
    );
    this.onComplete(() => {
      this.phaseTimers.resetAll();
    });
  }

  protected override onShowRound(
    level: ExerciseLevelSpec<ChainReactionParams>,
  ): void {
    this.phaseTimers.resetAll();
    this.stepIdx = 0;
    this.chosenIdx = null;
    this.focusedIdx = null;
    this.lastOutcome = 'none';
    this.pendingNextRound = false;
    this.feedbackElapsedMs = 0;

    this.currentRound = generateChainReactionRound(level.params, this.rng);
    const numChoices =
      this.currentRound.steps[0]?.choices.length ?? level.params.numChoices;
    this.layout = computeChainReactionLayout(
      this.canvasSize.width,
      this.canvasSize.height,
      numChoices,
    );

    this.transitionTo(ExerciseState.INPUT);
  }

  protected override onUpdate(dtMs: number): void {
    if (dtMs <= 0 || this.getSnapshot().paused || !this.currentRound) {
      return;
    }
    const state = this.stateMachine.current;
    if (
      this.pendingNextRound &&
      (state === ExerciseState.CORRECT_ANSWER ||
        state === ExerciseState.WRONG_ANSWER)
    ) {
      this.feedbackElapsedMs += dtMs;
      if (this.feedbackElapsedMs >= 340) {
        this.pendingNextRound = false;
        this.phaseTimers.resetAll();
        this.transitionTo(ExerciseState.SHOW_ROUND);
      }
    }
  }

  protected override onResize(size: CanvasSize): void {
    const count =
      this.currentRound?.steps[this.stepIdx]?.choices.length ??
      this.currentLevelSpec.params.numChoices;
    this.layout = computeChainReactionLayout(size.width, size.height, count);
  }

  protected override onRender(
    ctx: CanvasRenderingContext2D,
    size: CanvasSize,
  ): void {
    if (!ctx || size.width <= 0 || size.height <= 0 || !this.currentRound) {
      return;
    }
    renderChainReaction(
      ctx,
      size,
      {
        round: this.currentRound,
        layout: this.layout,
        stepIdx: this.stepIdx,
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

    const step = this.currentRound.steps[this.stepIdx];
    if (!step) {
      return;
    }

    if (event.type === 'pointerdown') {
      for (let i = 0; i < this.layout.choiceRects.length; i++) {
        if (pointInRect(event.x, event.y, this.layout.choiceRects[i])) {
          this.submitStepChoice(i);
          return;
        }
      }
      return;
    }

    if (event.type === 'keydown' && !event.repeat) {
      if (event.key >= '1' && event.key <= '4') {
        const idx = Number(event.key) - 1;
        if (idx < step.choices.length) {
          this.submitStepChoice(idx);
          return;
        }
      }

      const count = step.choices.length;
      const cur = this.focusedIdx ?? 0;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        this.focusedIdx = (cur + 1) % count;
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        this.focusedIdx = (cur - 1 + count) % count;
      } else if (
        (event.key === 'Enter' || event.key === ' ') &&
        this.focusedIdx !== null
      ) {
        this.submitStepChoice(this.focusedIdx);
      }
    }
  }

  private submitStepChoice(idx: number): void {
    if (this.stateMachine.current !== ExerciseState.INPUT) {
      return;
    }
    const step = this.currentRound.steps[this.stepIdx];
    if (!step || idx < 0 || idx >= step.choices.length) {
      return;
    }

    this.chosenIdx = idx;
    const correct = idx === step.correctChoiceIdx;

    if (!correct) {
      this.lastOutcome = 'wrong';
      this.submitRoundOutcome(false, {
        customMetrics: {
          chainLength: this.currentRound.steps.length,
          symbolSubstitutions: this.currentRound.symbols.length,
          completedSteps: this.stepIdx,
        },
      });
      this.scheduleNextRound();
      return;
    }

    if (this.stepIdx + 1 < this.currentRound.steps.length) {
      this.stepIdx += 1;
      this.chosenIdx = null;
      this.focusedIdx = null;
      this.lastOutcome = 'none';
      if (!this.silentFeedback) {
        this.sound.playTone('correct');
      }
      // Transition INPUT -> CORRECT_STEP -> INPUT so per-step timeout & RT reset cleanly
      this.transitionTo(ExerciseState.CORRECT_STEP);
      this.transitionTo(ExerciseState.INPUT);
      return;
    }

    this.lastOutcome = 'correct';
    this.submitRoundOutcome(true, {
      customMetrics: {
        chainLength: this.currentRound.steps.length,
        symbolSubstitutions: this.currentRound.symbols.length,
        completedSteps: this.currentRound.steps.length,
      },
    });
    this.scheduleNextRound();
  }

  private scheduleNextRound(): void {
    if (!this.isRunActive()) {
      return;
    }
    this.pendingNextRound = true;
    this.feedbackElapsedMs = 0;
    this.phaseTimers.scheduleOnce(340, () => {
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
