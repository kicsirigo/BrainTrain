import type { WordsmithParams } from '../../config/gameConfigs/wordsmith.ts';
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
import { normalizeDictionaryWord } from '../../i18n/dictionaryService.ts';
import { pointInRect } from '../shared/geometry.ts';
import { PhaseTimerGroup } from '../shared/phaseTimer.ts';
import {
  computeWordsmithLayout,
  generateWordsmithRound,
  type WordsmithLayout,
  type WordsmithRound,
} from './WordsmithModel.ts';
import { renderWordsmith } from './WordsmithView.ts';

export interface WordsmithSnapshot {
  round: WordsmithRound;
  layout: WordsmithLayout;
  state: ExerciseStateId;
  activeSlotIdx: number;
  maskedActive: boolean;
  vanishedActive: boolean;
  lastOutcome: 'none' | 'correct' | 'wrong';
}

export class WordsmithController extends BaseExerciseController<WordsmithParams> {
  private readonly rng: () => number;
  private readonly phaseTimers: PhaseTimerGroup;
  private readonly vanishTimers: PhaseTimerGroup;

  private currentRound!: WordsmithRound;
  private layout!: WordsmithLayout;
  private activeSlotIdx = 0;
  private maskedActive = false;
  private vanishedActive = false;
  private effectiveMaskMs = 0;
  private effectiveVanishMs = 0;
  private roundElapsedMs = 0;
  private failedSlotIdx: number | null = null;
  private lastOutcome: 'none' | 'correct' | 'wrong' = 'none';
  private localDisposed = false;

  constructor(
    baseConfig: ExerciseConfig<WordsmithParams>,
    locale: Locale,
    sound: ISoundService,
    options: ExerciseLaunchOptions = {},
    scheduler?: TimerScheduler,
    rng: () => number = Math.random,
  ) {
    super(baseConfig, locale, sound, options, scheduler);
    this.rng = rng;
    this.phaseTimers = new PhaseTimerGroup(this.timers.scheduler);
    this.vanishTimers = new PhaseTimerGroup(this.timers.scheduler);
  }

  public getRoundSnapshot(): WordsmithSnapshot {
    return {
      round: {
        ...this.currentRound,
        words: [...this.currentRound.words],
        slots: this.currentRound.slots.map((s) => ({ ...s })),
      },
      layout: this.layout,
      state: this.stateMachine.current,
      activeSlotIdx: this.activeSlotIdx,
      maskedActive: this.maskedActive,
      vanishedActive: this.vanishedActive,
      lastOutcome: this.lastOutcome,
    };
  }

  private isRunActive(): boolean {
    return !this.localDisposed && this.timers.exerciseTimer.isActive();
  }

  protected override onInit(): void {
    const p = this.currentLevelSpec.params;
    const dummyWords = Array.from({ length: p.numWords }, () =>
      'A'.repeat(p.wordLength),
    );
    this.layout = computeWordsmithLayout(
      this.canvasSize.width,
      this.canvasSize.height,
      dummyWords,
    );
    this.onComplete(() => {
      this.phaseTimers.resetAll();
      this.vanishTimers.resetAll();
    });
  }

  protected override onShowRound(
    level: ExerciseLevelSpec<WordsmithParams>,
  ): void {
    this.phaseTimers.resetAll();
    this.vanishTimers.resetAll();

    this.activeSlotIdx = 0;
    this.maskedActive = false;
    this.vanishedActive = false;
    this.roundElapsedMs = 0;
    this.failedSlotIdx = null;
    this.lastOutcome = 'none';

    this.currentRound = generateWordsmithRound(
      level.params,
      this.locale,
      this.rng,
    );
    this.layout = computeWordsmithLayout(
      this.canvasSize.width,
      this.canvasSize.height,
      this.currentRound.words,
    );

    const speed = Math.max(0.5, this.config.animationSpeedFactor);
    this.effectiveVanishMs =
      level.params.vanishAfterMs > 0
        ? Math.max(400, Math.round(level.params.vanishAfterMs / speed))
        : 0;
    this.effectiveMaskMs =
      level.params.symbolMaskRatio > 0 && this.effectiveVanishMs > 0
        ? Math.round(this.effectiveVanishMs * 0.5)
        : 0;

    if (this.transitionTo(ExerciseState.INPUT)) {
      if (this.effectiveMaskMs > 0) {
        this.vanishTimers.scheduleOnce(this.effectiveMaskMs, () => {
          this.triggerMaskPhase();
        });
      }
      if (this.effectiveVanishMs > 0) {
        this.vanishTimers.scheduleOnce(this.effectiveVanishMs, () => {
          this.triggerVanishPhase();
        });
      }
    }
  }

  private triggerMaskPhase(): void {
    const s = this.stateMachine.current;
    if (
      !this.isRunActive() ||
      this.getSnapshot().paused ||
      (s !== ExerciseState.INPUT && s !== ExerciseState.CORRECT_STEP)
    ) {
      return;
    }
    this.maskedActive = true;
  }

  private triggerVanishPhase(): void {
    const s = this.stateMachine.current;
    if (
      !this.isRunActive() ||
      this.getSnapshot().paused ||
      (s !== ExerciseState.INPUT && s !== ExerciseState.CORRECT_STEP)
    ) {
      return;
    }
    this.vanishedActive = true;
  }

  protected override onUpdate(dtMs: number): void {
    const s = this.stateMachine.current;
    if (
      dtMs <= 0 ||
      this.getSnapshot().paused ||
      (s !== ExerciseState.INPUT && s !== ExerciseState.CORRECT_STEP)
    ) {
      return;
    }

    this.roundElapsedMs += dtMs;
    if (
      this.effectiveMaskMs > 0 &&
      !this.maskedActive &&
      this.roundElapsedMs >= this.effectiveMaskMs
    ) {
      this.triggerMaskPhase();
    }
    if (
      this.effectiveVanishMs > 0 &&
      !this.vanishedActive &&
      this.roundElapsedMs >= this.effectiveVanishMs
    ) {
      this.triggerVanishPhase();
    }
  }

  protected override onResize(size: CanvasSize): void {
    const words = this.currentRound
      ? this.currentRound.words
      : Array.from({ length: this.currentLevelSpec.params.numWords }, () =>
          'A'.repeat(this.currentLevelSpec.params.wordLength),
        );
    this.layout = computeWordsmithLayout(size.width, size.height, words);
  }

  protected override onRender(
    ctx: CanvasRenderingContext2D,
    size: CanvasSize,
  ): void {
    if (!ctx || size.width <= 0 || size.height <= 0 || !this.currentRound) {
      return;
    }
    renderWordsmith(
      ctx,
      size,
      {
        round: this.currentRound,
        layout: this.layout,
        activeSlotIdx: this.activeSlotIdx,
        maskedActive: this.maskedActive,
        vanishedActive: this.vanishedActive,
        lastOutcome: this.lastOutcome,
        failedSlotIdx: this.failedSlotIdx,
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
      for (let i = 0; i < this.layout.slotLayouts.length; i++) {
        const sLayout = this.layout.slotLayouts[i];
        const slot = this.currentRound.slots[i];
        if (!slot || slot.chosenSide !== null) {
          continue;
        }
        if (pointInRect(event.x, event.y, sLayout.topRect)) {
          this.chooseSlotSide(i, 'top');
          return;
        }
        if (pointInRect(event.x, event.y, sLayout.bottomRect)) {
          this.chooseSlotSide(i, 'bottom');
          return;
        }
      }
      return;
    }

    if (event.type === 'keydown' && !event.repeat) {
      const lower = event.key.toLowerCase();
      if (event.key === 'ArrowUp' || lower === 'w' || event.key === '1') {
        this.chooseSlotSide(this.activeSlotIdx, 'top');
        return;
      }
      if (event.key === 'ArrowDown' || lower === 's' || event.key === '2') {
        this.chooseSlotSide(this.activeSlotIdx, 'bottom');
        return;
      }
      if (event.key === 'ArrowRight') {
        this.moveActiveSlot(1);
        return;
      }
      if (event.key === 'ArrowLeft') {
        this.moveActiveSlot(-1);
        return;
      }

      if (event.key.length === 1 && /\p{L}/u.test(event.key)) {
        const slot = this.currentRound.slots[this.activeSlotIdx];
        if (slot && slot.chosenSide === null) {
          const ch = normalizeDictionaryWord(this.locale, event.key);
          if (ch === slot.topChar) {
            this.chooseSlotSide(this.activeSlotIdx, 'top');
          } else if (ch === slot.bottomChar) {
            this.chooseSlotSide(this.activeSlotIdx, 'bottom');
          }
        }
      }
    }
  }

  private moveActiveSlot(delta: number): void {
    const total = this.currentRound.slots.length;
    for (let step = 1; step <= total; step++) {
      const next = (this.activeSlotIdx + delta * step + total) % total;
      if (this.currentRound.slots[next]?.chosenSide === null) {
        this.activeSlotIdx = next;
        return;
      }
    }
  }

  private chooseSlotSide(slotIdx: number, side: 'top' | 'bottom'): void {
    const state = this.stateMachine.current;
    if (state !== ExerciseState.INPUT && state !== ExerciseState.CORRECT_STEP) {
      return;
    }
    const slot = this.currentRound.slots[slotIdx];
    if (!slot || slot.chosenSide !== null) {
      return;
    }

    const isCorrect =
      (side === 'top' && slot.targetOnTop) ||
      (side === 'bottom' && !slot.targetOnTop);

    if (!isCorrect) {
      this.failedSlotIdx = slotIdx;
      this.lastOutcome = 'wrong';
      this.vanishTimers.resetAll();
      this.submitRoundOutcome(false);
      this.scheduleNextRound();
      return;
    }

    slot.chosenSide = side;
    const nextUnfilled = this.currentRound.slots.findIndex(
      (s) => s.chosenSide === null,
    );

    if (nextUnfilled >= 0) {
      this.activeSlotIdx = nextUnfilled;
      if (!this.silentFeedback) {
        this.sound.playTone('correct');
      }
      this.transitionTo(ExerciseState.CORRECT_STEP);
      return;
    }

    this.lastOutcome = 'correct';
    this.vanishTimers.resetAll();
    this.submitRoundOutcome(true);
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
      this.vanishTimers.resetAll();
      this.lastOutcome = 'wrong';
    }
    super.onTimeout(state);
    if (state === ExerciseState.INPUT) {
      this.scheduleNextRound();
    }
  }

  protected override onPause(): void {
    this.phaseTimers.pauseAll();
    this.vanishTimers.pauseAll();
  }

  protected override onResume(): void {
    this.phaseTimers.resumeAll();
    this.vanishTimers.resumeAll();
  }

  protected override onDispose(): void {
    this.localDisposed = true;
    this.phaseTimers.resetAll();
    this.vanishTimers.resetAll();
  }
}
