import type { VerbalVoyagerParams } from '../../config/gameConfigs/verbalVoyager.ts';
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
  computeVerbalVoyagerLayout,
  directionsForCount,
  generateVerbalVoyagerRound,
  type CardinalDirection,
  type VerbalVoyagerLayout,
  type VerbalVoyagerRound,
} from './VerbalVoyagerModel.ts';
import { renderVerbalVoyager } from './VerbalVoyagerView.ts';

export interface VerbalVoyagerSnapshot {
  round: VerbalVoyagerRound;
  layout: VerbalVoyagerLayout;
  state: ExerciseStateId;
  chosenOptionIdx: number | null;
  chosenNone: boolean;
  lastOutcome: 'none' | 'correct' | 'wrong';
}

export class VerbalVoyagerController extends BaseExerciseController<VerbalVoyagerParams> {
  private readonly rng: () => number;
  private readonly phaseTimers: PhaseTimerGroup;

  private currentRound!: VerbalVoyagerRound;
  private layout!: VerbalVoyagerLayout;
  private chosenOptionIdx: number | null = null;
  private chosenNone = false;
  private focusedIdx: number | null = null;
  private lastOutcome: 'none' | 'correct' | 'wrong' = 'none';
  private localDisposed = false;

  constructor(
    baseConfig: ExerciseConfig<VerbalVoyagerParams>,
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

  public getRoundSnapshot(): VerbalVoyagerSnapshot {
    return {
      round: {
        ...this.currentRound,
        pool: [...this.currentRound.pool],
        options: this.currentRound.options.map((o) => ({ ...o })),
      },
      layout: this.layout,
      state: this.stateMachine.current,
      chosenOptionIdx: this.chosenOptionIdx,
      chosenNone: this.chosenNone,
      lastOutcome: this.lastOutcome,
    };
  }

  private isRunActive(): boolean {
    return !this.localDisposed && this.timers.exerciseTimer.isActive();
  }

  protected override onInit(): void {
    const p = this.currentLevelSpec.params;
    this.layout = computeVerbalVoyagerLayout(
      this.canvasSize.width,
      this.canvasSize.height,
      directionsForCount(p.numDirections),
      p.modes.includes('NoGo'),
    );
    this.onComplete(() => {
      this.phaseTimers.resetAll();
    });
  }

  protected override onShowRound(
    level: ExerciseLevelSpec<VerbalVoyagerParams>,
  ): void {
    this.phaseTimers.resetAll();
    this.chosenOptionIdx = null;
    this.chosenNone = false;
    this.focusedIdx = null;
    this.lastOutcome = 'none';

    this.currentRound = generateVerbalVoyagerRound(
      level.params,
      this.locale,
      this.rng,
    );
    this.layout = computeVerbalVoyagerLayout(
      this.canvasSize.width,
      this.canvasSize.height,
      this.currentRound.options.map((o) => o.direction),
      this.currentRound.showNoneButton,
    );

    this.transitionTo(ExerciseState.INPUT);
  }

  protected override onResize(size: CanvasSize): void {
    const dirs = this.currentRound
      ? this.currentRound.options.map((o) => o.direction)
      : directionsForCount(this.currentLevelSpec.params.numDirections);
    const showNone = this.currentRound
      ? this.currentRound.showNoneButton
      : this.currentLevelSpec.params.modes.includes('NoGo');
    this.layout = computeVerbalVoyagerLayout(
      size.width,
      size.height,
      dirs,
      showNone,
    );
  }

  protected override onRender(
    ctx: CanvasRenderingContext2D,
    size: CanvasSize,
  ): void {
    if (!ctx || size.width <= 0 || size.height <= 0 || !this.currentRound) {
      return;
    }
    renderVerbalVoyager(
      ctx,
      size,
      {
        round: this.currentRound,
        layout: this.layout,
        chosenOptionIdx: this.chosenOptionIdx,
        chosenNone: this.chosenNone,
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
      for (let i = 0; i < this.layout.optionRects.length; i++) {
        if (pointInRect(event.x, event.y, this.layout.optionRects[i])) {
          this.selectOption(i);
          return;
        }
      }
      if (
        this.currentRound.showNoneButton &&
        this.layout.noneRect &&
        pointInRect(event.x, event.y, this.layout.noneRect)
      ) {
        this.selectNone();
      }
      return;
    }

    if (event.type === 'keydown' && !event.repeat) {
      const count = this.currentRound.options.length;
      if (event.key >= '1' && event.key <= '4') {
        const idx = Number(event.key) - 1;
        if (idx < count) {
          this.selectOption(idx);
        }
        return;
      }

      if (
        this.currentRound.showNoneButton &&
        (event.key === '0' ||
          event.key.toLowerCase() === 'n' ||
          event.key === 'Backspace')
      ) {
        this.selectNone();
        return;
      }

      const dirMap: Partial<Record<string, CardinalDirection>> = {
        ArrowUp: 'N',
        ArrowRight: 'E',
        ArrowDown: 'S',
        ArrowLeft: 'W',
      };
      const targetDir = dirMap[event.key];
      if (targetDir) {
        const idx = this.currentRound.options.findIndex(
          (o) => o.direction === targetDir,
        );
        if (idx >= 0) {
          this.selectOption(idx);
          return;
        }
      }

      if (event.key === 'Tab') {
        const total = count + (this.currentRound.showNoneButton ? 1 : 0);
        const cur = this.focusedIdx ?? -1;
        this.focusedIdx = (cur + 1) % total;
        return;
      }

      if (
        (event.key === 'Enter' || event.key === ' ') &&
        this.focusedIdx !== null
      ) {
        if (this.focusedIdx < count) {
          this.selectOption(this.focusedIdx);
        } else if (this.currentRound.showNoneButton) {
          this.selectNone();
        }
      } else if (event.key === ' ' && this.currentRound.showNoneButton) {
        this.selectNone();
      }
    }
  }

  private selectOption(idx: number): void {
    if (
      this.stateMachine.current !== ExerciseState.INPUT ||
      idx < 0 ||
      idx >= this.currentRound.options.length
    ) {
      return;
    }
    const correct =
      !this.currentRound.correctIsNone &&
      idx === this.currentRound.correctOptionIdx;
    this.chosenOptionIdx = idx;
    this.chosenNone = false;
    this.lastOutcome = correct ? 'correct' : 'wrong';
    this.submitRoundOutcome(correct);
    this.scheduleNextRound();
  }

  private selectNone(): void {
    if (
      this.stateMachine.current !== ExerciseState.INPUT ||
      !this.currentRound.showNoneButton
    ) {
      return;
    }
    const correct = this.currentRound.correctIsNone;
    this.chosenOptionIdx = null;
    this.chosenNone = true;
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
      this.chosenOptionIdx = null;
      this.chosenNone = false;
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
