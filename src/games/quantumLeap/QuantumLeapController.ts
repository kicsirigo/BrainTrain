import type { QuantumLeapParams } from '../../config/gameConfigs/quantumLeap.ts';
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
  ALL_JUMP_DIRECTIONS,
  computeQuantumLeapLayout,
  directionToDeltaCol,
  generateQuantumLeapRound,
  type JumpDirection,
  type QuantumLeapLayout,
  type QuantumLeapRound,
  type QuantumLeapRow,
} from './QuantumLeapModel.ts';
import { renderQuantumLeap } from './QuantumLeapView.ts';

export interface QuantumLeapSnapshot {
  playerCol: number;
  round: QuantumLeapRound;
  layout: QuantumLeapLayout;
  state: ExerciseStateId;
  chosenDirection: JumpDirection | null;
  lastOutcome: 'none' | 'correct' | 'wrong';
}

export class QuantumLeapController extends BaseExerciseController<QuantumLeapParams> {
  private readonly rng: () => number;
  private readonly phaseTimers: PhaseTimerGroup;

  private playerCol = 2;
  private nextRowId = 1;
  private rows: QuantumLeapRow[] = [];
  private currentRound!: QuantumLeapRound;
  private layout!: QuantumLeapLayout;
  private scrollProgress = 0;
  private lastOutcome: 'none' | 'correct' | 'wrong' = 'none';
  private chosenDirection: JumpDirection | null = null;
  private pointerStart: { x: number; y: number; pointerId: number } | null =
    null;
  private localDisposed = false;

  constructor(
    baseConfig: ExerciseConfig<QuantumLeapParams>,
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

  public getRoundSnapshot(): QuantumLeapSnapshot {
    return {
      playerCol: this.playerCol,
      round: this.currentRound,
      layout: this.layout,
      state: this.stateMachine.current,
      chosenDirection: this.chosenDirection,
      lastOutcome: this.lastOutcome,
    };
  }

  private isRunActive(): boolean {
    return !this.localDisposed && this.timers.exerciseTimer.isActive();
  }

  private makeSafeRow(cols: number): QuantumLeapRow {
    return {
      id: this.nextRowId++,
      traps: Array.from({ length: cols }, () => false),
    };
  }

  private rebuildLayout(): void {
    const spec = this.currentLevelSpec;
    this.layout = computeQuantumLeapLayout(
      this.canvasSize.width,
      this.canvasSize.height,
      spec.params.gridCols,
      spec.params.visibleRows,
      this.playerCol,
    );
  }

  protected override onInit(): void {
    const spec = this.currentLevelSpec;
    this.playerCol = Math.floor(spec.params.gridCols / 2);
    this.rows = Array.from({ length: spec.params.visibleRows + 1 }, () =>
      this.makeSafeRow(spec.params.gridCols),
    );
    this.rebuildLayout();
    this.onComplete(() => {
      this.phaseTimers.resetAll();
    });
  }

  protected override onShowRound(
    level: ExerciseLevelSpec<QuantumLeapParams>,
  ): void {
    this.phaseTimers.resetAll();
    this.lastOutcome = 'none';
    this.chosenDirection = null;
    this.pointerStart = null;
    this.scrollProgress = 0;

    this.currentRound = generateQuantumLeapRound(
      this.playerCol,
      level.params,
      this.rng,
    );

    const nextRowIndex = Math.max(0, level.params.visibleRows - 2);
    if (this.rows[nextRowIndex]) {
      this.rows[nextRowIndex] = {
        id: this.rows[nextRowIndex].id,
        traps: [...this.currentRound.nextRowTraps],
      };
    }

    this.rebuildLayout();
    this.transitionTo(ExerciseState.INPUT);
  }

  protected override onResize(_size: CanvasSize): void {
    if (this.currentRound) {
      this.rebuildLayout();
    }
  }

  protected override onUpdate(dtMs: number): void {
    if (this.scrollProgress > 0) {
      const speed =
        (this.currentLevelSpec.params.scrollSpeed *
          this.config.animationSpeedFactor) /
        220;
      this.scrollProgress = Math.max(0, this.scrollProgress - dtMs * speed);
    }
  }

  protected override onRender(
    ctx: CanvasRenderingContext2D,
    size: CanvasSize,
  ): void {
    if (!ctx || size.width <= 0 || size.height <= 0 || !this.currentRound) {
      return;
    }
    const spec = this.currentLevelSpec;
    renderQuantumLeap(
      ctx,
      size,
      {
        gridCols: spec.params.gridCols,
        visibleRows: spec.params.visibleRows,
        playerCol: this.playerCol,
        rows: this.rows,
        round: this.currentRound,
        layout: this.layout,
        scrollProgress: this.scrollProgress,
        lastOutcome: this.lastOutcome,
        chosenDirection: this.chosenDirection,
        silentFeedback: this.silentFeedback,
        colorblind: Boolean(this.options.colorblind),
      },
      this.locale,
    );
  }

  protected override onInput(event: CanvasInputEvent): void {
    if (this.stateMachine.current !== ExerciseState.INPUT) {
      return;
    }

    if (event.type === 'keydown') {
      if (event.repeat) {
        return;
      }
      const dir = this.mapKeyToDirection(event.key);
      if (dir) {
        this.submitDirection(dir);
      }
      return;
    }

    if (event.type === 'pointerdown') {
      this.pointerStart = {
        x: event.x,
        y: event.y,
        pointerId: event.pointerId,
      };
      for (const dir of ALL_JUMP_DIRECTIONS) {
        if (pointInRect(event.x, event.y, this.layout.buttonRects[dir])) {
          this.pointerStart = null;
          this.submitDirection(dir);
          return;
        }
        const tileRect = this.layout.landingTileRects[dir];
        if (tileRect && pointInRect(event.x, event.y, tileRect)) {
          this.pointerStart = null;
          this.submitDirection(dir);
          return;
        }
      }
      return;
    }

    if (event.type === 'pointerup' && this.pointerStart) {
      if (event.pointerId === this.pointerStart.pointerId) {
        const dx = event.x - this.pointerStart.x;
        const dy = event.y - this.pointerStart.y;
        this.pointerStart = null;
        if (dy < -24) {
          if (dx < -20) {
            this.submitDirection('up-left');
          } else if (dx > 20) {
            this.submitDirection('up-right');
          } else {
            this.submitDirection('up');
          }
        }
      }
      return;
    }

    if (event.type === 'pointercancel') {
      this.pointerStart = null;
    }
  }

  private mapKeyToDirection(key: string): JumpDirection | null {
    switch (key) {
      case 'ArrowLeft':
      case 'a':
      case 'A':
      case 'q':
      case 'Q':
      case '1':
        return 'up-left';
      case 'ArrowUp':
      case 'w':
      case 'W':
      case '2':
      case ' ':
        return 'up';
      case 'ArrowRight':
      case 'd':
      case 'D':
      case 'e':
      case 'E':
      case '3':
        return 'up-right';
      default:
        return null;
    }
  }

  private submitDirection(chosen: JumpDirection): void {
    if (this.stateMachine.current !== ExerciseState.INPUT) {
      return;
    }
    const spec = this.currentLevelSpec;
    const nextCol = this.playerCol + directionToDeltaCol(chosen);
    const inBounds = nextCol >= 0 && nextCol < spec.params.gridCols;
    const isTrap = inBounds && this.currentRound.nextRowTraps[nextCol] === true;
    const correct =
      inBounds &&
      !isTrap &&
      chosen === this.currentRound.targetDirection;

    this.chosenDirection = chosen;
    this.lastOutcome = correct ? 'correct' : 'wrong';

    if (correct) {
      this.playerCol = nextCol;
      this.rows.pop();
      this.rows.unshift(this.makeSafeRow(spec.params.gridCols));
      this.scrollProgress = 1;
      this.rebuildLayout();
    }

    this.submitRoundOutcome(correct);
    this.scheduleNextRound();
  }

  private scheduleNextRound(): void {
    if (!this.isRunActive()) {
      return;
    }
    const delayMs = this.silentFeedback ? 150 : 300;
    this.phaseTimers.scheduleOnce(delayMs, () => {
      if (!this.isRunActive() || this.getSnapshot().paused) {
        return;
      }
      this.transitionTo(ExerciseState.SHOW_ROUND);
    });
  }

  protected override onTimeout(state: ExerciseStateId): void {
    if (state === ExerciseState.INPUT) {
      this.chosenDirection = null;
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
