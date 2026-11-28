import type { SymbolismParams } from '../../config/gameConfigs/symbolism.ts';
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
  type HudSnapshot,
  type ISoundService,
} from '../../engine/types.ts';
import { pointInRect } from '../shared/geometry.ts';
import { PhaseTimerGroup } from '../shared/phaseTimer.ts';
import {
  computeDsstScore,
  computeSymbolismLayout,
  createSymbolismDeck,
  pickNextTargetPair,
  shuffleDifferentOrder,
  type SymbolismDeck,
  type SymbolismLayout,
} from './SymbolismModel.ts';
import { renderSymbolism } from './SymbolismView.ts';

export interface SymbolismSnapshot {
  deck: SymbolismDeck;
  layout: SymbolismLayout;
  state: ExerciseStateId;
  targetPairIdx: number;
  chosenButtonSlot: number | null;
  lastOutcome: 'none' | 'correct' | 'wrong';
  showShuffledNotice: boolean;
}

const DSST_WORKOUT_ID = 1111;

export class SymbolismController extends BaseExerciseController<SymbolismParams> {
  private readonly rng: () => number;
  private readonly phaseTimers: PhaseTimerGroup;
  private readonly noticeTimers: PhaseTimerGroup;

  private deck!: SymbolismDeck;
  private layout!: SymbolismLayout;
  private activeDifficulty = -1;
  private targetPairIdx = 0;
  private previousTargetIdx: number | null = null;
  private chosenButtonSlot: number | null = null;
  private focusedButtonSlot: number | null = null;
  private lastOutcome: 'none' | 'correct' | 'wrong' = 'none';
  private showShuffledNotice = false;
  private localDisposed = false;

  constructor(
    baseConfig: ExerciseConfig<SymbolismParams>,
    locale: Locale,
    sound: ISoundService,
    options: ExerciseLaunchOptions = {},
    scheduler?: TimerScheduler,
    rng: () => number = Math.random,
  ) {
    super(baseConfig, locale, sound, options, scheduler);
    this.rng = rng;
    this.phaseTimers = new PhaseTimerGroup(this.timers.scheduler);
    this.noticeTimers = new PhaseTimerGroup(this.timers.scheduler);
  }

  private get isDsstAssessment(): boolean {
    return (
      this.config.mode === 'assessment' &&
      this.config.workoutId === DSST_WORKOUT_ID
    );
  }

  public override getSnapshot(): HudSnapshot {
    const snapshot = super.getSnapshot();
    if (this.isDsstAssessment) {
      return {
        ...snapshot,
        score: computeDsstScore(
          this.scoring.correctRounds,
          this.scoring.totalRounds,
        ),
      };
    }
    return snapshot;
  }

  public getRoundSnapshot(): SymbolismSnapshot {
    return {
      deck: {
        ...this.deck,
        pairs: [...this.deck.pairs],
        buttonOrder: [...this.deck.buttonOrder],
        pairCorrectCounts: [...this.deck.pairCorrectCounts],
        pairFlipped: [...this.deck.pairFlipped],
      },
      layout: this.layout,
      state: this.stateMachine.current,
      targetPairIdx: this.targetPairIdx,
      chosenButtonSlot: this.chosenButtonSlot,
      lastOutcome: this.lastOutcome,
      showShuffledNotice: this.showShuffledNotice,
    };
  }

  private isRunActive(): boolean {
    return !this.localDisposed && this.timers.exerciseTimer.isActive();
  }

  protected override onInit(): void {
    const level = this.currentLevelSpec;
    this.activeDifficulty = level.level;
    this.deck = createSymbolismDeck(level.params.numPairs, this.rng);
    this.layout = computeSymbolismLayout(
      this.canvasSize.width,
      this.canvasSize.height,
      this.deck.pairs.length,
    );

    this.onComplete(() => {
      this.phaseTimers.resetAll();
      this.noticeTimers.resetAll();
    });
  }

  protected override onShowRound(
    level: ExerciseLevelSpec<SymbolismParams>,
  ): void {
    this.phaseTimers.resetAll();
    this.chosenButtonSlot = null;
    this.focusedButtonSlot = null;
    this.lastOutcome = 'none';

    if (
      level.level !== this.activeDifficulty ||
      this.deck.pairs.length !== level.params.numPairs
    ) {
      this.activeDifficulty = level.level;
      this.deck = createSymbolismDeck(level.params.numPairs, this.rng);
      this.previousTargetIdx = null;
    }

    this.targetPairIdx = pickNextTargetPair(
      this.deck.pairs.length,
      this.previousTargetIdx,
      this.rng,
    );
    this.previousTargetIdx = this.targetPairIdx;

    this.layout = computeSymbolismLayout(
      this.canvasSize.width,
      this.canvasSize.height,
      this.deck.pairs.length,
    );

    this.transitionTo(ExerciseState.INPUT);
  }

  protected override onResize(size: CanvasSize): void {
    const count = this.deck
      ? this.deck.pairs.length
      : this.currentLevelSpec.params.numPairs;
    this.layout = computeSymbolismLayout(size.width, size.height, count);
  }

  protected override onRender(
    ctx: CanvasRenderingContext2D,
    size: CanvasSize,
  ): void {
    if (!ctx || size.width <= 0 || size.height <= 0 || !this.deck) {
      return;
    }
    renderSymbolism(
      ctx,
      size,
      {
        deck: this.deck,
        layout: this.layout,
        targetPairIdx: this.targetPairIdx,
        chosenButtonSlot: this.chosenButtonSlot,
        focusedButtonSlot: this.focusedButtonSlot,
        lastOutcome: this.lastOutcome,
        silentFeedback: this.silentFeedback,
        showShuffledNotice: this.showShuffledNotice,
      },
      this.locale,
    );
  }

  protected override onInput(event: CanvasInputEvent): void {
    if (this.stateMachine.current !== ExerciseState.INPUT) {
      return;
    }

    if (event.type === 'pointerdown') {
      for (let slot = 0; slot < this.layout.buttonRects.length; slot++) {
        if (pointInRect(event.x, event.y, this.layout.buttonRects[slot])) {
          this.selectButtonSlot(slot);
          return;
        }
      }
      return;
    }

    if (event.type === 'keydown' && !event.repeat) {
      const upper = event.key.toUpperCase();
      const matchedSlot = this.deck.buttonOrder.findIndex(
        (pairIdx) => this.deck.pairs[pairIdx]?.code === upper,
      );
      if (matchedSlot >= 0) {
        this.selectButtonSlot(matchedSlot);
        return;
      }

      const total = this.deck.buttonOrder.length;
      const cur = this.focusedButtonSlot ?? 0;
      const cols = total <= 3 ? total : 4;
      if (event.key === 'ArrowRight') {
        this.focusedButtonSlot = (cur + 1) % total;
      } else if (event.key === 'ArrowLeft') {
        this.focusedButtonSlot = (cur - 1 + total) % total;
      } else if (event.key === 'ArrowDown') {
        this.focusedButtonSlot = (cur + cols) % total;
      } else if (event.key === 'ArrowUp') {
        this.focusedButtonSlot = (cur - cols + total) % total;
      } else if (
        (event.key === 'Enter' || event.key === ' ') &&
        this.focusedButtonSlot !== null
      ) {
        this.selectButtonSlot(this.focusedButtonSlot);
      }
    }
  }

  private applyPostRoundDeckMechanics(correct: boolean): void {
    const params = this.currentLevelSpec.params;
    const isWarmUp = this.scoring.warmUpState === 'Enabled';

    if (correct) {
      this.deck.pairCorrectCounts[this.targetPairIdx] += 1;
      if (
        !isWarmUp &&
        params.flipAfterCorrectCount > 0 &&
        this.deck.pairCorrectCounts[this.targetPairIdx] >=
          params.flipAfterCorrectCount
      ) {
        this.deck.pairFlipped[this.targetPairIdx] = true;
      }
    } else {
      // Unflip on mistake so player can re-learn and never deadlock
      this.deck.pairCorrectCounts[this.targetPairIdx] = 0;
      this.deck.pairFlipped[this.targetPairIdx] = false;
    }

    if (!isWarmUp && params.shuffleButtonsEvery > 0) {
      this.deck.answersSinceShuffle += 1;
      if (this.deck.answersSinceShuffle >= params.shuffleButtonsEvery) {
        this.deck.answersSinceShuffle = 0;
        this.deck.buttonOrder = shuffleDifferentOrder(
          this.deck.buttonOrder,
          this.rng,
        );
        this.showShuffledNotice = true;
        this.noticeTimers.resetAll();
        this.noticeTimers.scheduleOnce(1000, () => {
          this.showShuffledNotice = false;
        });
      }
    }
  }

  private selectButtonSlot(slot: number): void {
    if (this.stateMachine.current !== ExerciseState.INPUT) {
      return;
    }
    if (slot < 0 || slot >= this.deck.buttonOrder.length) {
      return;
    }

    const chosenPairIdx = this.deck.buttonOrder[slot];
    const correct = chosenPairIdx === this.targetPairIdx;
    this.chosenButtonSlot = slot;
    this.lastOutcome = correct ? 'correct' : 'wrong';

    this.applyPostRoundDeckMechanics(correct);
    this.submitRoundOutcome(correct);

    if (this.isDsstAssessment && this.isRunActive()) {
      this.scoring.score = computeDsstScore(
        this.scoring.correctRounds,
        this.scoring.totalRounds,
      );
    }

    this.scheduleNextRound();
  }

  private scheduleNextRound(): void {
    if (!this.isRunActive()) {
      return;
    }
    const delayMs = this.silentFeedback ? 100 : 140;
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
    if (this.isDsstAssessment) {
      const correct = this.scoring.correctRounds;
      const total = this.scoring.totalRounds;
      const acc = total > 0 ? correct / total : 0;
      this.scoring.score = computeDsstScore(correct, total);
      this.setCustomMetric('dsstCorrect', correct);
      this.setCustomMetric('dsstAccuracy', Number(acc.toFixed(4)));
    }
    super.finishExercise(reason, abortedFlag);
  }

  protected override onTimeout(state: ExerciseStateId): void {
    if (state === ExerciseState.INPUT) {
      this.chosenButtonSlot = null;
      this.lastOutcome = 'wrong';
      this.applyPostRoundDeckMechanics(false);
    }
    super.onTimeout(state);
    if (state === ExerciseState.INPUT) {
      if (this.isDsstAssessment && this.isRunActive()) {
        this.scoring.score = computeDsstScore(
          this.scoring.correctRounds,
          this.scoring.totalRounds,
        );
      }
      this.scheduleNextRound();
    }
  }

  protected override onPause(): void {
    this.phaseTimers.pauseAll();
    this.noticeTimers.pauseAll();
  }

  protected override onResume(): void {
    this.phaseTimers.resumeAll();
    this.noticeTimers.resumeAll();
  }

  protected override onDispose(): void {
    this.localDisposed = true;
    this.phaseTimers.resetAll();
    this.noticeTimers.resetAll();
  }
}
