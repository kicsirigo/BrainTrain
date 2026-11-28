import type { ColorCrazeParams } from '../../config/gameConfigs/colorCraze.ts';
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
  computeColorCrazeLayout,
  generateColorCrazeRound,
  type ColorCrazeLayout,
  type ColorCrazeRound,
} from './ColorCrazeModel.ts';
import { renderColorCraze } from './ColorCrazeView.ts';

export interface ColorCrazeSnapshot {
  round: ColorCrazeRound;
  layout: ColorCrazeLayout;
  state: ExerciseStateId;
  chosenCardIdx: number | null;
  lastOutcome: 'none' | 'correct' | 'wrong';
}

export class ColorCrazeController extends BaseExerciseController<ColorCrazeParams> {
  private readonly rng: () => number;
  private readonly phaseTimers: PhaseTimerGroup;

  private currentRound!: ColorCrazeRound;
  private layout!: ColorCrazeLayout;
  private chosenCardIdx: number | null = null;
  private focusedCardIdx: number | null = null;
  private lastOutcome: 'none' | 'correct' | 'wrong' = 'none';
  private localDisposed = false;

  constructor(
    baseConfig: ExerciseConfig<ColorCrazeParams>,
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

  public getRoundSnapshot(): ColorCrazeSnapshot {
    return {
      round: {
        ...this.currentRound,
        reference: { ...this.currentRound.reference },
        cards: this.currentRound.cards.map((c) => ({ ...c })),
      },
      layout: this.layout,
      state: this.stateMachine.current,
      chosenCardIdx: this.chosenCardIdx,
      lastOutcome: this.lastOutcome,
    };
  }

  private isRunActive(): boolean {
    return !this.localDisposed && this.timers.exerciseTimer.isActive();
  }

  protected override onInit(): void {
    this.layout = computeColorCrazeLayout(
      this.canvasSize.width,
      this.canvasSize.height,
      this.currentLevelSpec.params.numCards,
    );
    this.onComplete(() => {
      this.phaseTimers.resetAll();
    });
  }

  protected override onShowRound(
    level: ExerciseLevelSpec<ColorCrazeParams>,
  ): void {
    this.phaseTimers.resetAll();
    this.chosenCardIdx = null;
    this.focusedCardIdx = null;
    this.lastOutcome = 'none';

    this.currentRound = generateColorCrazeRound(level.params, this.rng);
    this.layout = computeColorCrazeLayout(
      this.canvasSize.width,
      this.canvasSize.height,
      this.currentRound.cards.length,
    );

    this.transitionTo(ExerciseState.INPUT);
  }

  protected override onResize(size: CanvasSize): void {
    const count = this.currentRound
      ? this.currentRound.cards.length
      : this.currentLevelSpec.params.numCards;
    this.layout = computeColorCrazeLayout(size.width, size.height, count);
  }

  protected override onRender(
    ctx: CanvasRenderingContext2D,
    size: CanvasSize,
  ): void {
    if (!ctx || size.width <= 0 || size.height <= 0 || !this.currentRound) {
      return;
    }
    renderColorCraze(
      ctx,
      size,
      {
        round: this.currentRound,
        layout: this.layout,
        chosenCardIdx: this.chosenCardIdx,
        focusedCardIdx: this.focusedCardIdx,
        lastOutcome: this.lastOutcome,
        colorblind: this.options.colorblind ?? false,
      },
      this.locale,
    );
  }

  protected override onInput(event: CanvasInputEvent): void {
    if (this.stateMachine.current !== ExerciseState.INPUT) {
      return;
    }

    if (event.type === 'pointerdown') {
      for (let i = 0; i < this.layout.cardRects.length; i++) {
        if (pointInRect(event.x, event.y, this.layout.cardRects[i])) {
          this.selectCard(i);
          return;
        }
      }
      return;
    }

    if (event.type === 'keydown' && !event.repeat) {
      const total = this.currentRound.cards.length;
      let directIdx: number | null = null;
      if (event.key >= '1' && event.key <= '9') {
        directIdx = Number(event.key) - 1;
      } else if (event.key === '0') {
        directIdx = 9;
      } else if (event.key.toLowerCase() === 'a') {
        directIdx = 10;
      } else if (event.key.toLowerCase() === 'b') {
        directIdx = 11;
      }

      if (directIdx !== null && directIdx < total) {
        this.selectCard(directIdx);
        return;
      }

      const cur = this.focusedCardIdx ?? 0;
      const cols = this.layout.cols;
      if (event.key === 'ArrowRight') {
        this.focusedCardIdx = (cur + 1) % total;
      } else if (event.key === 'ArrowLeft') {
        this.focusedCardIdx = (cur - 1 + total) % total;
      } else if (event.key === 'ArrowDown') {
        this.focusedCardIdx = (cur + cols) % total;
      } else if (event.key === 'ArrowUp') {
        this.focusedCardIdx = (cur - cols + total) % total;
      } else if (
        (event.key === 'Enter' || event.key === ' ') &&
        this.focusedCardIdx !== null
      ) {
        this.selectCard(this.focusedCardIdx);
      }
    }
  }

  private selectCard(idx: number): void {
    if (
      this.stateMachine.current !== ExerciseState.INPUT ||
      idx < 0 ||
      idx >= this.currentRound.cards.length
    ) {
      return;
    }
    const correct = idx === this.currentRound.correctIndex;
    this.chosenCardIdx = idx;
    this.lastOutcome = correct ? 'correct' : 'wrong';
    this.submitRoundOutcome(correct);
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
      this.chosenCardIdx = null;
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
