import type { QuickSwitchParams } from '../../config/gameConfigs/quickSwitch.ts';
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
  computeQuickSwitchLayout,
  generateQuickSwitchRound,
  type QuickSwitchLayout,
  type QuickSwitchRound,
} from './QuickSwitchModel.ts';
import { renderQuickSwitch } from './QuickSwitchView.ts';

export interface QuickSwitchSnapshot {
  round: QuickSwitchRound;
  layout: QuickSwitchLayout;
  state: ExerciseStateId;
  nextStep: number;
  wrongCellKey: number | null;
  roundMistakes: number;
  assessmentStage: number; // 0=Practice_A, 1=Test_1, 2=Practice_B, 3=Test_3
  tmtAMs: number;
  tmtBMs: number;
  wrong1: number;
  wrong3: number;
}

const TMT_WORKOUT_ID = 1132;
const TMT_LEVEL_TIMEOUT_MS = 120_000;

const STAGE_BADGES: Record<Locale, readonly string[]> = {
  hu: ['Gyakorlás A', 'Teszt A', 'Gyakorlás B', 'Teszt B'],
  en: ['Practice A', 'Test A', 'Practice B', 'Test B'],
};

export function computeQuickSwitchAssessmentScore(
  tmtAMs: number,
  tmtBMs: number,
  wrong1: number,
  wrong3: number,
  completed: boolean,
): number {
  if (!completed) {
    return 0;
  }
  const tmtASec = tmtAMs / 1000;
  const tmtBSec = tmtBMs / 1000;
  const raw = Math.trunc(260 - (tmtBSec - tmtASec) - (wrong1 + wrong3));
  return Math.max(0, Math.min(260, raw));
}

export class QuickSwitchController extends BaseExerciseController<QuickSwitchParams> {
  private readonly rng: () => number;
  private readonly phaseTimers: PhaseTimerGroup;

  private currentRound!: QuickSwitchRound;
  private layout!: QuickSwitchLayout;
  private nextStep = 0;
  private wrongCellKey: number | null = null;
  private focusedCell: { row: number; col: number } | null = null;
  private roundMistakes = 0;

  // Assessment 1132 TMT 4-stage tracking
  private assessmentStage = 0; // 0: Practice_A, 1: Test_1, 2: Practice_B, 3: Test_3
  private stage1Done = false;
  private stage3Done = false;
  private tmtAMs = 0;
  private tmtBMs = 0;
  private wrong1 = 0;
  private wrong3 = 0;
  private stageInputStartMs: number | null = null;
  private stagePauseStartedAtMs: number | null = null;
  private stagePausedAccumMs = 0;

  private localDisposed = false;

  constructor(
    baseConfig: ExerciseConfig<QuickSwitchParams>,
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

  private get isTmtAssessment(): boolean {
    return (
      this.config.mode === 'assessment' &&
      this.config.workoutId === TMT_WORKOUT_ID
    );
  }

  public getRoundSnapshot(): QuickSwitchSnapshot {
    return {
      round: this.currentRound,
      layout: this.layout,
      state: this.stateMachine.current,
      nextStep: this.nextStep,
      wrongCellKey: this.wrongCellKey,
      roundMistakes: this.roundMistakes,
      assessmentStage: this.assessmentStage,
      tmtAMs: this.tmtAMs,
      tmtBMs: this.tmtBMs,
      wrong1: this.wrong1,
      wrong3: this.wrong3,
    };
  }

  private isRunActive(): boolean {
    return !this.localDisposed && this.timers.exerciseTimer.isActive();
  }

  protected override onInit(): void {
    const p = this.currentLevelSpec.params;
    this.layout = computeQuickSwitchLayout(
      this.canvasSize.width,
      this.canvasSize.height,
      p.gridRows,
      p.gridCols,
    );

    if (this.isTmtAssessment) {
      this.assessmentStage = 0;
      this.stage1Done = false;
      this.stage3Done = false;
      this.tmtAMs = 0;
      this.tmtBMs = 0;
      this.wrong1 = 0;
      this.wrong3 = 0;
      this.setAssessmentPhase('practice', undefined, 0);
      this.setStatusBannerKey('onboarding.assessment.practiceBadge');
    }

    this.onComplete(() => {
      this.phaseTimers.resetAll();
    });
  }

  private getStageParams(level: ExerciseLevelSpec<QuickSwitchParams>): QuickSwitchParams {
    if (!this.isTmtAssessment) {
      return level.params;
    }
    if (this.assessmentStage === 0) {
      return {
        gridRows: 5,
        gridCols: 6,
        numTargets: 6,
        ruleCycle: ['Number'],
        numberStep: 1,
      };
    }
    if (this.assessmentStage === 1) {
      return {
        gridRows: 5,
        gridCols: 6,
        numTargets: 12,
        ruleCycle: ['Number'],
        numberStep: 1,
      };
    }
    if (this.assessmentStage === 2) {
      return {
        gridRows: 5,
        gridCols: 6,
        numTargets: 6,
        ruleCycle: ['Number', 'Letter'],
        numberStep: 1,
      };
    }
    return {
      gridRows: 5,
      gridCols: 6,
      numTargets: 12,
      ruleCycle: ['Number', 'Letter'],
      numberStep: 1,
    };
  }

  protected override onShowRound(
    level: ExerciseLevelSpec<QuickSwitchParams>,
  ): void {
    this.phaseTimers.resetAll();
    this.nextStep = 0;
    this.wrongCellKey = null;
    this.focusedCell = null;
    this.roundMistakes = 0;
    this.stageInputStartMs = null;
    this.stagePauseStartedAtMs = null;
    this.stagePausedAccumMs = 0;

    const params = this.getStageParams(level);
    this.currentRound = generateQuickSwitchRound(params, this.rng);
    this.layout = computeQuickSwitchLayout(
      this.canvasSize.width,
      this.canvasSize.height,
      this.currentRound.gridRows,
      this.currentRound.gridCols,
    );

    if (this.transitionTo(ExerciseState.INPUT)) {
      if (
        this.isTmtAssessment &&
        (this.assessmentStage === 1 || this.assessmentStage === 3)
      ) {
        this.stageInputStartMs = this.timers.scheduler.now();
      }
    }
  }

  protected override onResize(size: CanvasSize): void {
    const rows = this.currentRound
      ? this.currentRound.gridRows
      : this.currentLevelSpec.params.gridRows;
    const cols = this.currentRound
      ? this.currentRound.gridCols
      : this.currentLevelSpec.params.gridCols;
    this.layout = computeQuickSwitchLayout(size.width, size.height, rows, cols);
  }

  protected override onRender(
    ctx: CanvasRenderingContext2D,
    size: CanvasSize,
  ): void {
    if (!ctx || size.width <= 0 || size.height <= 0 || !this.currentRound) {
      return;
    }
    renderQuickSwitch(
      ctx,
      size,
      {
        round: this.currentRound,
        layout: this.layout,
        nextStep: this.nextStep,
        wrongCellKey: this.wrongCellKey,
        focusedCell: this.focusedCell,
        colorblind: this.options.colorblind ?? false,
        stageBadge: this.isTmtAssessment
          ? STAGE_BADGES[this.locale][this.assessmentStage]
          : undefined,
      },
      this.locale,
    );
  }

  protected override onInput(event: CanvasInputEvent): void {
    const state = this.stateMachine.current;
    if (
      state !== ExerciseState.INPUT &&
      state !== ExerciseState.CORRECT_STEP &&
      state !== ExerciseState.WRONG_STEP
    ) {
      return;
    }

    if (event.type === 'pointerdown') {
      const col = Math.floor(
        (event.x - this.layout.gridX) / this.layout.cellSize,
      );
      const row = Math.floor(
        (event.y - this.layout.gridY) / this.layout.cellSize,
      );
      if (
        row >= 0 &&
        row < this.currentRound.gridRows &&
        col >= 0 &&
        col < this.currentRound.gridCols
      ) {
        this.handleCellTap(row, col);
      }
      return;
    }

    if (event.type === 'keydown' && !event.repeat) {
      const rows = this.currentRound.gridRows;
      const cols = this.currentRound.gridCols;
      const cur = this.focusedCell ?? { row: 0, col: 0 };

      if (event.key === 'ArrowRight') {
        this.focusedCell = { row: cur.row, col: (cur.col + 1) % cols };
      } else if (event.key === 'ArrowLeft') {
        this.focusedCell = { row: cur.row, col: (cur.col - 1 + cols) % cols };
      } else if (event.key === 'ArrowDown') {
        this.focusedCell = { row: (cur.row + 1) % rows, col: cur.col };
      } else if (event.key === 'ArrowUp') {
        this.focusedCell = { row: (cur.row - 1 + rows) % rows, col: cur.col };
      } else if (
        (event.key === 'Enter' || event.key === ' ') &&
        this.focusedCell !== null
      ) {
        this.handleCellTap(this.focusedCell.row, this.focusedCell.col);
      }
    }
  }

  private handleCellTap(row: number, col: number): void {
    const cellKey = row * this.currentRound.gridCols + col;
    const expectedTarget = this.currentRound.targets[this.nextStep];
    if (!expectedTarget) {
      return;
    }

    const expectedKey =
      expectedTarget.row * this.currentRound.gridCols + expectedTarget.col;

    if (cellKey === expectedKey) {
      this.wrongCellKey = null;
      this.nextStep += 1;

      if (this.nextStep >= this.currentRound.targets.length) {
        this.handleTrailComplete();
      } else {
        if (!this.silentFeedback) {
          this.sound.playTone('stimulus');
        }
        this.transitionTo(ExerciseState.CORRECT_STEP);
      }
      return;
    }

    // Wrong cell tapped (ignore tapping an already-completed cell quietly? No, treat non-target or wrong target as mistake)
    const tappedIdx = this.currentRound.cellToTargetIndex.get(cellKey);
    if (tappedIdx !== undefined && tappedIdx < this.nextStep) {
      return; // already completed cell
    }

    this.wrongCellKey = cellKey;
    this.roundMistakes += 1;

    if (this.isTmtAssessment) {
      if (this.assessmentStage === 1) {
        this.wrong1 += 1;
      } else if (this.assessmentStage === 3) {
        this.wrong3 += 1;
      }
      if (!this.silentFeedback) {
        this.sound.playTone('wrong');
      }
      this.transitionTo(ExerciseState.WRONG_STEP);
      this.scheduleClearWrongFlash();
      return;
    }

    if (this.config.mode === 'practice') {
      this.sound.playTone('wrong');
      this.transitionTo(ExerciseState.WRONG_STEP);
      this.scheduleClearWrongFlash();
      return;
    }

    if (
      this.config.mode === 'survivor' ||
      this.roundMistakes > this.config.numberOfCorrections
    ) {
      this.submitRoundOutcome(false);
      this.scheduleNextRound();
    } else {
      this.sound.playTone('wrong');
      this.transitionTo(ExerciseState.WRONG_STEP);
      this.scheduleClearWrongFlash();
    }
  }

  private scheduleClearWrongFlash(): void {
    this.phaseTimers.scheduleOnce(240, () => {
      this.wrongCellKey = null;
    });
  }

  private handleTrailComplete(): void {
    if (this.isTmtAssessment) {
      const now = this.timers.scheduler.now();
      const stageElapsed =
        this.stageInputStartMs !== null
          ? Math.max(0, now - this.stageInputStartMs - this.stagePausedAccumMs)
          : 0;

      if (this.assessmentStage === 0) {
        // Practice_A completed: do NOT call submitRoundOutcome
        this.sound.playTone('correct');
        this.transitionTo(ExerciseState.CORRECT_STEP);
        this.phaseTimers.scheduleOnce(250, () => {
          if (!this.isRunActive() || this.getSnapshot().paused) return;
          this.transitionTo(ExerciseState.CUSTOM_12);
          this.transitionTo(ExerciseState.LEVEL_FINISHED);
          this.transitionTo(ExerciseState.NEW_LEVEL);
          this.assessmentStage = 1;
          this.setAssessmentPhase('test', 2, TMT_LEVEL_TIMEOUT_MS);
          this.setStatusBannerKey('onboarding.assessment.silentTestNotice');
          this.transitionTo(ExerciseState.SHOW_ROUND);
        });
        return;
      }

      if (this.assessmentStage === 1) {
        this.tmtAMs = stageElapsed;
        this.stage1Done = true;
        this.submitRoundOutcome(true);
        this.phaseTimers.scheduleOnce(200, () => {
          if (!this.isRunActive() || this.getSnapshot().paused) return;
          this.transitionTo(ExerciseState.NEW_LEVEL);
          this.assessmentStage = 2;
          this.setAssessmentPhase('practice', undefined, 0);
          this.setStatusBannerKey('onboarding.assessment.practiceBadge');
          this.transitionTo(ExerciseState.SHOW_ROUND);
        });
        return;
      }

      if (this.assessmentStage === 2) {
        // Practice_B completed: do NOT call submitRoundOutcome
        this.sound.playTone('correct');
        this.transitionTo(ExerciseState.CORRECT_STEP);
        this.phaseTimers.scheduleOnce(250, () => {
          if (!this.isRunActive() || this.getSnapshot().paused) return;
          this.transitionTo(ExerciseState.CUSTOM_12);
          this.transitionTo(ExerciseState.LEVEL_FINISHED);
          this.transitionTo(ExerciseState.NEW_LEVEL);
          this.assessmentStage = 3;
          this.setAssessmentPhase('test', 1, TMT_LEVEL_TIMEOUT_MS);
          this.setStatusBannerKey('onboarding.assessment.silentTestNotice');
          this.transitionTo(ExerciseState.SHOW_ROUND);
        });
        return;
      }

      // Stage 3 (Test_3) completed -> AssessmentTerminator finishes exercise
      this.tmtBMs = stageElapsed;
      this.stage3Done = true;
      this.submitRoundOutcome(true);
      return;
    }

    this.submitRoundOutcome(true);
    this.scheduleNextRound();
  }

  private scheduleNextRound(): void {
    if (!this.isRunActive()) {
      return;
    }
    const delayMs = this.silentFeedback ? 150 : 320;
    this.phaseTimers.scheduleOnce(delayMs, () => {
      if (!this.isRunActive() || this.getSnapshot().paused) {
        return;
      }
      this.transitionTo(ExerciseState.SHOW_ROUND);
    });
  }

  protected override finishExercise(
    reason: string,
    abortedFlag: boolean,
  ): void {
    if (this.isTmtAssessment) {
      const completed =
        this.stage1Done && this.stage3Done && !abortedFlag;
      this.scoring.score = computeQuickSwitchAssessmentScore(
        this.tmtAMs,
        this.tmtBMs,
        this.wrong1,
        this.wrong3,
        completed,
      );
      this.setCustomMetric(
        'tmtASec',
        Number((this.tmtAMs / 1000).toFixed(3)),
      );
      this.setCustomMetric(
        'tmtBSec',
        Number((this.tmtBMs / 1000).toFixed(3)),
      );
      this.setCustomMetric('wrong1', this.wrong1);
      this.setCustomMetric('wrong3', this.wrong3);
    }
    super.finishExercise(reason, abortedFlag);
  }

  protected override onTimeout(state: ExerciseStateId): void {
    if (this.isTmtAssessment && state === ExerciseState.INPUT) {
      // TMT 1132 is bounded by the 120s levelTimeoutTimer per Test stage, not 22s per round
      return;
    }
    super.onTimeout(state);
    if (state === ExerciseState.INPUT) {
      this.scheduleNextRound();
    }
  }

  protected override onPause(): void {
    this.phaseTimers.pauseAll();
    if (this.stageInputStartMs !== null) {
      this.stagePauseStartedAtMs = this.timers.scheduler.now();
    }
  }

  protected override onResume(): void {
    if (this.stagePauseStartedAtMs !== null) {
      this.stagePausedAccumMs += Math.max(
        0,
        this.timers.scheduler.now() - this.stagePauseStartedAtMs,
      );
      this.stagePauseStartedAtMs = null;
    }
    this.phaseTimers.resumeAll();
  }

  protected override onDispose(): void {
    this.localDisposed = true;
    this.phaseTimers.resetAll();
  }
}
