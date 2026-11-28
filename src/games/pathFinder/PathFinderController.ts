import type { PathFinderParams } from '../../config/gameConfigs/pathFinder.ts';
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
import { PhaseTimerGroup } from '../shared/phaseTimer.ts';
import {
  advanceMovingDots,
  computePathFinderLayout,
  generatePathFinderRound,
  getScreenDotPositions,
  type PathFinderLayout,
  type PathFinderRound,
  type ScreenDotPosition,
} from './PathFinderModel.ts';
import { renderPathFinder } from './PathFinderView.ts';

export interface PathFinderSnapshot {
  round: PathFinderRound;
  layout: PathFinderLayout;
  state: ExerciseStateId;
  revealedStep: number;
  inputCursor: number;
  userPath: readonly number[];
  screenDots: ScreenDotPosition[];
  wrongDotIdx: number | null;
  lastOutcome: 'none' | 'correct' | 'wrong';
}

export class PathFinderController extends BaseExerciseController<PathFinderParams> {
  private readonly rng: () => number;
  private readonly phaseTimers: PhaseTimerGroup;

  private currentRound!: PathFinderRound;
  private layout!: PathFinderLayout;
  private revealedStep = 0;
  private inputCursor = 0;
  private userPath: number[] = [];
  private wrongDotIdx: number | null = null;
  private focusedDotIdx: number | null = null;
  private lastOutcome: 'none' | 'correct' | 'wrong' = 'none';
  private localDisposed = false;

  constructor(
    baseConfig: ExerciseConfig<PathFinderParams>,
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

  public getRoundSnapshot(): PathFinderSnapshot {
    return {
      round: this.currentRound,
      layout: this.layout,
      state: this.stateMachine.current,
      revealedStep: this.revealedStep,
      inputCursor: this.inputCursor,
      userPath: [...this.userPath],
      screenDots: this.currentRound
        ? getScreenDotPositions(this.currentRound.dots, this.layout)
        : [],
      wrongDotIdx: this.wrongDotIdx,
      lastOutcome: this.lastOutcome,
    };
  }

  private isRunActive(): boolean {
    return !this.localDisposed && this.timers.exerciseTimer.isActive();
  }

  protected override onInit(): void {
    this.layout = computePathFinderLayout(
      this.canvasSize.width,
      this.canvasSize.height,
    );
    this.onComplete(() => {
      this.phaseTimers.resetAll();
    });
  }

  protected override onShowRound(
    level: ExerciseLevelSpec<PathFinderParams>,
  ): void {
    this.phaseTimers.resetAll();
    this.revealedStep = 0;
    this.inputCursor = 0;
    this.userPath = [];
    this.wrongDotIdx = null;
    this.focusedDotIdx = null;
    this.lastOutcome = 'none';

    this.currentRound = generatePathFinderRound(
      level.params,
      this.config.animationSpeedFactor,
      this.rng,
    );
    this.layout = computePathFinderLayout(
      this.canvasSize.width,
      this.canvasSize.height,
    );

    if (this.transitionTo(ExerciseState.MEMORIZE_STEP)) {
      this.scheduleMemorizeAdvance();
    }
  }

  private scheduleMemorizeAdvance(): void {
    const stepMs = Math.max(
      150,
      Math.round(
        this.currentRound.stepShowMs / this.config.animationSpeedFactor,
      ),
    );
    this.phaseTimers.scheduleOnce(stepMs, () => {
      if (
        !this.isRunActive() ||
        this.getSnapshot().paused ||
        this.stateMachine.current !== ExerciseState.MEMORIZE_STEP
      ) {
        return;
      }
      if (this.revealedStep + 1 < this.currentRound.presentedPath.length) {
        this.revealedStep += 1;
        this.scheduleMemorizeAdvance();
      } else {
        this.transitionTo(ExerciseState.INPUT);
      }
    });
  }

  protected override onResize(size: CanvasSize): void {
    this.layout = computePathFinderLayout(size.width, size.height);
  }

  protected override onUpdate(dtMs: number): void {
    if (!this.currentRound) {
      return;
    }
    const state = this.stateMachine.current;
    if (
      state === ExerciseState.MEMORIZE_STEP ||
      state === ExerciseState.INPUT ||
      state === ExerciseState.CORRECT_STEP
    ) {
      advanceMovingDots(this.currentRound.dots, dtMs);
    }
  }

  protected override onRender(
    ctx: CanvasRenderingContext2D,
    size: CanvasSize,
  ): void {
    if (!ctx || size.width <= 0 || size.height <= 0 || !this.currentRound) {
      return;
    }
    renderPathFinder(
      ctx,
      size,
      {
        round: this.currentRound,
        layout: this.layout,
        state: this.stateMachine.current,
        revealedStep: this.revealedStep,
        inputCursor: this.inputCursor,
        userPath: this.userPath,
        wrongDotIdx: this.wrongDotIdx,
        focusedDotIdx: this.focusedDotIdx,
        lastOutcome: this.lastOutcome,
        silentFeedback: this.silentFeedback,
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
      const positions = getScreenDotPositions(
        this.currentRound.dots,
        this.layout,
      );
      let closestIdx: number | null = null;
      let bestDistSq = this.layout.hitRadius * this.layout.hitRadius;

      for (const pos of positions) {
        const dx = event.x - pos.cx;
        const dy = event.y - pos.cy;
        const distSq = dx * dx + dy * dy;
        if (distSq <= bestDistSq) {
          bestDistSq = distSq;
          closestIdx = pos.index;
        }
      }

      if (closestIdx !== null) {
        this.handleDotSelection(closestIdx);
      }
      return;
    }

    if (event.type === 'keydown' && !event.repeat) {
      const total = this.currentRound.dots.length;
      const directIdx = this.mapKeyToDotIndex(event.key);
      if (directIdx !== null && directIdx < total) {
        this.handleDotSelection(directIdx);
        return;
      }

      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        this.focusedDotIdx =
          this.focusedDotIdx === null ? 0 : (this.focusedDotIdx + 1) % total;
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        this.focusedDotIdx =
          this.focusedDotIdx === null
            ? total - 1
            : (this.focusedDotIdx - 1 + total) % total;
      } else if (
        (event.key === 'Enter' || event.key === ' ') &&
        this.focusedDotIdx !== null
      ) {
        this.handleDotSelection(this.focusedDotIdx);
      }
    }
  }

  private mapKeyToDotIndex(key: string): number | null {
    if (key >= '1' && key <= '9') {
      return Number(key) - 1;
    }
    if (key === '0') {
      return 9;
    }
    if (key === '-') {
      return 10;
    }
    if (key === '=') {
      return 11;
    }
    return null;
  }

  private handleDotSelection(dotIdx: number): void {
    const state = this.stateMachine.current;
    if (state !== ExerciseState.INPUT && state !== ExerciseState.CORRECT_STEP) {
      return;
    }

    const expectedDot = this.currentRound.expectedSequence[this.inputCursor];
    if (dotIdx === expectedDot) {
      this.userPath.push(dotIdx);
      this.inputCursor += 1;

      if (this.inputCursor >= this.currentRound.expectedSequence.length) {
        this.lastOutcome = 'correct';
        this.submitRoundOutcome(true);
        this.scheduleNextRound();
      } else {
        if (!this.silentFeedback) {
          this.sound.playTone('stimulus');
        }
        this.transitionTo(ExerciseState.CORRECT_STEP);
      }
    } else {
      this.wrongDotIdx = dotIdx;
      this.lastOutcome = 'wrong';
      this.submitRoundOutcome(false);
      this.scheduleNextRound();
    }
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
      this.wrongDotIdx = null;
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
