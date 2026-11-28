import type { MissingLinkParams } from '../../config/gameConfigs/missingLink.ts';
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
  computeMissingLinkLayout,
  generateMissingLinkRound,
  type MissingLinkLayout,
  type MissingLinkRound,
} from './MissingLinkModel.ts';
import { renderMissingLink } from './MissingLinkView.ts';

export interface MissingLinkSnapshot {
  round: MissingLinkRound;
  layout: MissingLinkLayout;
  state: ExerciseStateId;
  assessmentPhase: 'practice' | 'test';
  practiceRemaining: number;
  chosenOptionIdx: number | null;
  lastOutcome: 'none' | 'correct' | 'wrong';
}

const PRACTICE_ROUND_COUNT = 2;
const TEST_ROUND_COUNT = 10;
const TEST_LEVEL_TIMEOUT_MS = 300_000;

export class MissingLinkController extends BaseExerciseController<MissingLinkParams> {
  private readonly rng: () => number;
  private readonly phaseTimers: PhaseTimerGroup;

  private currentRound!: MissingLinkRound;
  private layout!: MissingLinkLayout;
  private phase: 'practice' | 'test' = 'test';
  private practiceRemaining = 0;
  private chosenOptionIdx: number | null = null;
  private focusedOptionIdx: number | null = null;
  private lastOutcome: 'none' | 'correct' | 'wrong' = 'none';
  private localDisposed = false;

  constructor(
    baseConfig: ExerciseConfig<MissingLinkParams>,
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

  public getRoundSnapshot(): MissingLinkSnapshot {
    return {
      round: this.currentRound,
      layout: this.layout,
      state: this.stateMachine.current,
      assessmentPhase: this.phase,
      practiceRemaining: this.practiceRemaining,
      chosenOptionIdx: this.chosenOptionIdx,
      lastOutcome: this.lastOutcome,
    };
  }

  private isRunActive(): boolean {
    return !this.localDisposed && this.timers.exerciseTimer.isActive();
  }

  protected override onInit(): void {
    this.layout = computeMissingLinkLayout(
      this.canvasSize.width,
      this.canvasSize.height,
      this.currentLevelSpec.params.numOptions,
    );

    if (this.config.mode === 'assessment') {
      this.phase = 'practice';
      this.practiceRemaining = PRACTICE_ROUND_COUNT;
      this.setAssessmentPhase('practice', PRACTICE_ROUND_COUNT);
      this.timers.levelTimeoutTimer.reset();
      this.setStatusBannerKey('onboarding.assessment.practiceBadge');
    } else {
      this.phase = 'practice';
      this.practiceRemaining = 0;
    }

    this.onComplete(() => {
      this.phaseTimers.resetAll();
    });
  }

  protected override onShowRound(
    level: ExerciseLevelSpec<MissingLinkParams>,
  ): void {
    this.phaseTimers.resetAll();
    if (this.config.mode === 'assessment' && this.phase === 'practice') {
      this.timers.levelTimeoutTimer.reset();
    }
    this.chosenOptionIdx = null;
    this.focusedOptionIdx = null;
    this.lastOutcome = 'none';

    const effectiveParams: MissingLinkParams =
      this.config.mode === 'assessment' && this.phase === 'practice'
        ? this.config.levels[0].params
        : level.params;

    this.currentRound = generateMissingLinkRound(effectiveParams, this.rng);
    this.layout = computeMissingLinkLayout(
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
    this.layout = computeMissingLinkLayout(size.width, size.height, count);
  }

  protected override onRender(
    ctx: CanvasRenderingContext2D,
    size: CanvasSize,
  ): void {
    if (!ctx || size.width <= 0 || size.height <= 0 || !this.currentRound) {
      return;
    }
    renderMissingLink(
      ctx,
      size,
      {
        round: this.currentRound,
        layout: this.layout,
        chosenOptionIdx: this.chosenOptionIdx,
        focusedOptionIdx: this.focusedOptionIdx,
        lastOutcome: this.lastOutcome,
        silentFeedback: this.silentFeedback,
        assessmentPhase: this.phase,
        practiceRemaining: this.practiceRemaining,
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
      if (event.key >= '1' && event.key <= '8') {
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
        this.focusedOptionIdx = (cur + 4) % total;
      } else if (event.key === 'ArrowUp') {
        this.focusedOptionIdx = (cur - 4 + total) % total;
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

    // Assessment Practice phase MUST NOT call submitRoundOutcome (warmUpRounds === 0)
    if (this.config.mode === 'assessment' && this.phase === 'practice') {
      this.sound.playTone(correct ? 'correct' : 'wrong');
      this.transitionTo(
        correct ? ExerciseState.CORRECT_STEP : ExerciseState.WRONG_STEP,
      );
      this.practiceRemaining = Math.max(0, this.practiceRemaining - 1);

      this.phaseTimers.scheduleOnce(450, () => {
        if (!this.isRunActive() || this.getSnapshot().paused) {
          return;
        }
        if (this.practiceRemaining > 0) {
          // CORRECT_STEP / WRONG_STEP -> CUSTOM_12 -> SHOW_ROUND (legal in ExerciseStateMachine)
          this.transitionTo(ExerciseState.CUSTOM_12);
          this.transitionTo(ExerciseState.SHOW_ROUND);
        } else {
          // CORRECT_STEP / WRONG_STEP -> CUSTOM_12 -> LEVEL_FINISHED -> NEW_LEVEL -> SHOW_ROUND
          this.transitionTo(ExerciseState.CUSTOM_12);
          this.transitionTo(ExerciseState.LEVEL_FINISHED);
          this.transitionTo(ExerciseState.NEW_LEVEL);
          this.phase = 'test';
          this.scoring.currentDifficulty = this.config.startDifficulty;
          const levelTimeoutMs =
            (this.currentLevelSpec.params.levelTimeoutSec || 300) * 1000 ||
            TEST_LEVEL_TIMEOUT_MS;
          this.setAssessmentPhase('test', TEST_ROUND_COUNT, levelTimeoutMs);
          this.setStatusBannerKey('onboarding.assessment.silentTestNotice');
          this.transitionTo(ExerciseState.SHOW_ROUND);
        }
      });
      return;
    }

    this.submitRoundOutcome(correct);
    this.scheduleNextRound();
  }

  private scheduleNextRound(): void {
    if (!this.isRunActive()) {
      return;
    }
    const delayMs = this.silentFeedback ? 120 : 350;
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
