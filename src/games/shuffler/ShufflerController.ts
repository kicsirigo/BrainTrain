import type { ShufflerParams } from '../../config/gameConfigs/shuffler.ts';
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
  computeShufflerLayout,
  generateShufflerRound,
  type ShufflerLayout,
  type ShufflerRound,
} from './ShufflerModel.ts';
import { renderShuffler } from './ShufflerView.ts';

export interface ShufflerSnapshot {
  round: ShufflerRound;
  layout: ShufflerLayout;
  state: ExerciseStateId;
  liveSlots: number[];
  shuffleSubPhase: 'flip' | 'swap';
  swapIdx: number;
  chosenSlot: number | null;
  lastOutcome: 'none' | 'correct' | 'wrong';
}

export class ShufflerController extends BaseExerciseController<ShufflerParams> {
  private readonly rng: () => number;
  private readonly phaseTimers: PhaseTimerGroup;

  private currentRound!: ShufflerRound;
  private layout!: ShufflerLayout;
  private liveSlots: number[] = [];
  private memorizeElapsedMs = 0;
  private effectiveMemorizeMs = 2000;
  private shuffleSubPhase: 'flip' | 'swap' = 'flip';
  private phaseElapsedMs = 0;
  private effectiveFlipMs = 250;
  private effectiveSwapMs = 600;
  private swapIdx = 0;
  private chosenSlot: number | null = null;
  private focusedSlot: number | null = null;
  private lastOutcome: 'none' | 'correct' | 'wrong' = 'none';
  private localDisposed = false;

  constructor(
    baseConfig: ExerciseConfig<ShufflerParams>,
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

  public getRoundSnapshot(): ShufflerSnapshot {
    return {
      round: this.currentRound,
      layout: this.layout,
      state: this.stateMachine.current,
      liveSlots: [...this.liveSlots],
      shuffleSubPhase: this.shuffleSubPhase,
      swapIdx: this.swapIdx,
      chosenSlot: this.chosenSlot,
      lastOutcome: this.lastOutcome,
    };
  }

  private isRunActive(): boolean {
    return !this.localDisposed && this.timers.exerciseTimer.isActive();
  }

  protected override onInit(): void {
    this.layout = computeShufflerLayout(
      this.canvasSize.width,
      this.canvasSize.height,
      this.currentLevelSpec.params.totalCards,
    );
    this.onComplete(() => {
      this.phaseTimers.resetAll();
    });
  }

  protected override onShowRound(
    level: ExerciseLevelSpec<ShufflerParams>,
  ): void {
    this.phaseTimers.resetAll();
    this.memorizeElapsedMs = 0;
    this.shuffleSubPhase = 'flip';
    this.phaseElapsedMs = 0;
    this.swapIdx = 0;
    this.chosenSlot = null;
    this.focusedSlot = null;
    this.lastOutcome = 'none';

    this.currentRound = generateShufflerRound(level.params, this.rng);
    this.liveSlots = [...this.currentRound.initialSlots];

    const speed = Math.max(0.5, this.config.animationSpeedFactor);
    this.effectiveMemorizeMs = Math.max(
      400,
      level.memorizeTimeoutMs ?? this.currentRound.memorizeMs,
    );
    this.effectiveFlipMs = Math.max(120, Math.round(250 / speed));
    this.effectiveSwapMs = Math.max(
      160,
      Math.round(this.currentRound.shuffleSpeedMs / speed),
    );

    this.layout = computeShufflerLayout(
      this.canvasSize.width,
      this.canvasSize.height,
      this.currentRound.cards.length,
    );

    if (this.transitionTo(ExerciseState.MEMORIZE_STEP)) {
      // BaseExerciseController disables _timeoutTimer in Practice mode, so schedule via PhaseTimerGroup too
      if (this.config.mode === 'practice') {
        this.phaseTimers.scheduleOnce(this.effectiveMemorizeMs, () => {
          this.enterFlipPhase();
        });
      }
    }
  }

  private enterFlipPhase(): void {
    if (
      !this.isRunActive() ||
      this.getSnapshot().paused ||
      this.stateMachine.current !== ExerciseState.MEMORIZE_STEP
    ) {
      return;
    }
    this.timers.timeoutTimer.reset();
    this.phaseTimers.resetAll();
    this.shuffleSubPhase = 'flip';
    this.phaseElapsedMs = 0;
    this.swapIdx = 0;

    if (this.transitionTo(ExerciseState.CUSTOM_11)) {
      this.phaseTimers.scheduleOnce(this.effectiveFlipMs, () => {
        this.completeFlipPhase();
      });
    }
  }

  private completeFlipPhase(): void {
    if (
      !this.isRunActive() ||
      this.getSnapshot().paused ||
      this.stateMachine.current !== ExerciseState.CUSTOM_11 ||
      this.shuffleSubPhase !== 'flip'
    ) {
      return;
    }
    this.shuffleSubPhase = 'swap';
    this.phaseElapsedMs = 0;
    this.swapIdx = 0;

    if (this.currentRound.swaps.length === 0) {
      this.phaseTimers.resetAll();
      this.transitionTo(ExerciseState.INPUT);
      return;
    }

    this.phaseTimers.scheduleOnce(this.effectiveSwapMs, () => {
      this.completeSingleSwap(0);
    });
  }

  private completeSingleSwap(expectedSwapIdx: number): void {
    if (
      !this.isRunActive() ||
      this.getSnapshot().paused ||
      this.stateMachine.current !== ExerciseState.CUSTOM_11 ||
      this.shuffleSubPhase !== 'swap' ||
      expectedSwapIdx !== this.swapIdx
    ) {
      return;
    }

    const swap = this.currentRound.swaps[this.swapIdx];
    if (swap) {
      [this.liveSlots[swap.slotA], this.liveSlots[swap.slotB]] = [
        this.liveSlots[swap.slotB],
        this.liveSlots[swap.slotA],
      ];
      if (!this.silentFeedback) {
        this.sound.playTone('stimulus');
      }
    }

    this.swapIdx += 1;
    this.phaseElapsedMs = 0;

    if (this.swapIdx >= this.currentRound.swaps.length) {
      this.phaseTimers.resetAll();
      this.transitionTo(ExerciseState.INPUT);
    } else {
      const nextExpected = this.swapIdx;
      this.phaseTimers.scheduleOnce(this.effectiveSwapMs, () => {
        this.completeSingleSwap(nextExpected);
      });
    }
  }

  protected override onUpdate(dtMs: number): void {
    if (dtMs <= 0 || this.getSnapshot().paused || !this.currentRound) {
      return;
    }

    const state = this.stateMachine.current;
    if (state === ExerciseState.MEMORIZE_STEP) {
      this.memorizeElapsedMs += dtMs;
      if (this.memorizeElapsedMs >= this.effectiveMemorizeMs) {
        this.enterFlipPhase();
      }
      return;
    }

    if (state === ExerciseState.CUSTOM_11) {
      this.phaseElapsedMs += dtMs;
      while (
        this.stateMachine.current === ExerciseState.CUSTOM_11 &&
        ((this.shuffleSubPhase === 'flip' &&
          this.phaseElapsedMs >= this.effectiveFlipMs) ||
          (this.shuffleSubPhase === 'swap' &&
            this.phaseElapsedMs >= this.effectiveSwapMs))
      ) {
        if (this.shuffleSubPhase === 'flip') {
          this.phaseElapsedMs -= this.effectiveFlipMs;
          this.phaseTimers.resetAll();
          this.completeFlipPhase();
        } else {
          this.phaseElapsedMs -= this.effectiveSwapMs;
          this.phaseTimers.resetAll();
          this.completeSingleSwap(this.swapIdx);
        }
      }
    }
  }

  protected override onResize(size: CanvasSize): void {
    const count = this.currentRound
      ? this.currentRound.cards.length
      : this.currentLevelSpec.params.totalCards;
    this.layout = computeShufflerLayout(size.width, size.height, count);
  }

  protected override onRender(
    ctx: CanvasRenderingContext2D,
    size: CanvasSize,
  ): void {
    if (!ctx || size.width <= 0 || size.height <= 0 || !this.currentRound) {
      return;
    }
    renderShuffler(
      ctx,
      size,
      {
        round: this.currentRound,
        layout: this.layout,
        state: this.stateMachine.current,
        liveSlots: this.liveSlots,
        shuffleSubPhase: this.shuffleSubPhase,
        flipProgress: Math.min(
          1,
          this.phaseElapsedMs / Math.max(1, this.effectiveFlipMs),
        ),
        swapIdx: this.swapIdx,
        swapProgress: Math.min(
          1,
          this.phaseElapsedMs / Math.max(1, this.effectiveSwapMs),
        ),
        chosenSlot: this.chosenSlot,
        focusedSlot: this.focusedSlot,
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
      for (let slot = 0; slot < this.layout.cardRects.length; slot++) {
        if (pointInRect(event.x, event.y, this.layout.cardRects[slot])) {
          this.selectSlot(slot);
          return;
        }
      }
      return;
    }

    if (event.type === 'keydown' && !event.repeat) {
      const total = this.liveSlots.length;
      let directSlot: number | null = null;
      if (event.key >= '1' && event.key <= '9') {
        directSlot = Number(event.key) - 1;
      } else if (event.key === '0') {
        directSlot = 9;
      } else if (event.key === '-') {
        directSlot = 10;
      }
      if (directSlot !== null && directSlot < total) {
        this.selectSlot(directSlot);
        return;
      }

      const cur = this.focusedSlot ?? 0;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        this.focusedSlot = (cur + 1) % total;
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        this.focusedSlot = (cur - 1 + total) % total;
      } else if (
        (event.key === 'Enter' || event.key === ' ') &&
        this.focusedSlot !== null
      ) {
        this.selectSlot(this.focusedSlot);
      }
    }
  }

  private selectSlot(slot: number): void {
    if (this.stateMachine.current !== ExerciseState.INPUT) {
      return;
    }
    if (slot < 0 || slot >= this.liveSlots.length) {
      return;
    }

    const chosenCardId = this.liveSlots[slot];
    const correct = chosenCardId === this.currentRound.targetCardId;
    this.chosenSlot = slot;
    this.lastOutcome = correct ? 'correct' : 'wrong';
    this.submitRoundOutcome(correct);
    this.scheduleNextRound();
  }

  private scheduleNextRound(): void {
    if (!this.isRunActive()) {
      return;
    }
    this.phaseTimers.scheduleOnce(420, () => {
      if (!this.isRunActive() || this.getSnapshot().paused) {
        return;
      }
      this.transitionTo(ExerciseState.SHOW_ROUND);
    });
  }

  protected override onTimeout(state: ExerciseStateId): void {
    if (state === ExerciseState.MEMORIZE_STEP) {
      this.enterFlipPhase();
      return;
    }
    if (state === ExerciseState.INPUT) {
      this.chosenSlot = null;
      this.lastOutcome = 'wrong';
      super.onTimeout(state);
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
