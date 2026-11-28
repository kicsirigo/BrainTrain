import type { FormulaParams } from '../../config/gameConfigs/formula.ts';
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
  computeFormulaLayout,
  generateFormulaRound,
  isValidFormulaPair,
  type FormulaLayout,
  type FormulaRound,
} from './FormulaModel.ts';
import { renderFormula } from './FormulaView.ts';

export interface FormulaSnapshot {
  round: FormulaRound;
  layout: FormulaLayout;
  state: ExerciseStateId;
  firstSelectedIdx: number | null;
  secondSelectedIdx: number | null;
  lastOutcome: 'none' | 'correct' | 'wrong';
}

export class FormulaController extends BaseExerciseController<FormulaParams> {
  private readonly rng: () => number;
  private readonly phaseTimers: PhaseTimerGroup;

  private currentRound!: FormulaRound;
  private layout!: FormulaLayout;
  private firstSelectedIdx: number | null = null;
  private secondSelectedIdx: number | null = null;
  private focusedIdx: number | null = null;
  private lastOutcome: 'none' | 'correct' | 'wrong' = 'none';
  private pendingNextRound = false;
  private feedbackElapsedMs = 0;
  private localDisposed = false;

  constructor(
    baseConfig: ExerciseConfig<FormulaParams>,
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

  public getRoundSnapshot(): FormulaSnapshot {
    return {
      round: this.currentRound,
      layout: this.layout,
      state: this.stateMachine.current,
      firstSelectedIdx: this.firstSelectedIdx,
      secondSelectedIdx: this.secondSelectedIdx,
      lastOutcome: this.lastOutcome,
    };
  }

  private isRunActive(): boolean {
    return !this.localDisposed && this.timers.exerciseTimer.isActive();
  }

  protected override onInit(): void {
    const p = this.currentLevelSpec.params;
    this.layout = computeFormulaLayout(
      this.canvasSize.width,
      this.canvasSize.height,
      p.numTiles,
    );
    this.onComplete(() => {
      this.phaseTimers.resetAll();
    });
  }

  protected override onShowRound(
    level: ExerciseLevelSpec<FormulaParams>,
  ): void {
    this.phaseTimers.resetAll();
    this.firstSelectedIdx = null;
    this.secondSelectedIdx = null;
    this.focusedIdx = null;
    this.lastOutcome = 'none';
    this.pendingNextRound = false;
    this.feedbackElapsedMs = 0;

    this.currentRound = generateFormulaRound(level.params, this.rng);
    this.layout = computeFormulaLayout(
      this.canvasSize.width,
      this.canvasSize.height,
      this.currentRound.tiles.length,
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
    const count = this.currentRound
      ? this.currentRound.tiles.length
      : this.currentLevelSpec.params.numTiles;
    this.layout = computeFormulaLayout(size.width, size.height, count);
  }

  protected override onRender(
    ctx: CanvasRenderingContext2D,
    size: CanvasSize,
  ): void {
    if (!ctx || size.width <= 0 || size.height <= 0 || !this.currentRound) {
      return;
    }
    renderFormula(
      ctx,
      size,
      {
        round: this.currentRound,
        layout: this.layout,
        firstSelectedIdx: this.firstSelectedIdx,
        secondSelectedIdx: this.secondSelectedIdx,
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
      for (let i = 0; i < this.layout.tileRects.length; i++) {
        if (pointInRect(event.x, event.y, this.layout.tileRects[i])) {
          this.handleTileSelect(i);
          return;
        }
      }
      return;
    }

    if (event.type === 'keydown' && !event.repeat) {
      if (event.key >= '1' && event.key <= '6') {
        const idx = Number(event.key) - 1;
        if (idx < this.currentRound.tiles.length) {
          this.handleTileSelect(idx);
          return;
        }
      }

      if (event.key === 'Backspace' || event.key === 'Escape') {
        this.firstSelectedIdx = null;
        return;
      }

      const count = this.currentRound.tiles.length;
      const cur = this.focusedIdx ?? 0;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        this.focusedIdx = (cur + 1) % count;
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        this.focusedIdx = (cur - 1 + count) % count;
      } else if (
        (event.key === 'Enter' || event.key === ' ') &&
        this.focusedIdx !== null
      ) {
        this.handleTileSelect(this.focusedIdx);
      }
    }
  }

  private handleTileSelect(idx: number): void {
    if (
      this.stateMachine.current !== ExerciseState.INPUT ||
      idx < 0 ||
      idx >= this.currentRound.tiles.length
    ) {
      return;
    }

    // Keep firstSelectedIdx inside INPUT state so HUD roundTimeoutMs remains active across both taps
    if (this.firstSelectedIdx === null) {
      this.firstSelectedIdx = idx;
      if (!this.silentFeedback) {
        this.sound.playTone('tick');
      }
      return;
    }

    // Tapping the already-selected 1st tile deselects it (never A op A)
    if (this.firstSelectedIdx === idx) {
      this.firstSelectedIdx = null;
      return;
    }

    this.secondSelectedIdx = idx;
    const correct = isValidFormulaPair(
      this.currentRound.tiles,
      this.firstSelectedIdx,
      this.secondSelectedIdx,
      this.currentRound.op,
      this.currentRound.target,
    );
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
