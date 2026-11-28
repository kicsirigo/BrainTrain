import type { RotatorParams } from '../../config/gameConfigs/rotator.ts';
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
import { pointInCircle, pointInRotatedRect, type Point } from '../shared/geometry.ts';
import { PhaseTimerGroup } from '../shared/phaseTimer.ts';
import {
  computeRotatorLayout,
  generateRotatorRound,
  getCandidateCenter,
  type RotatorLayout,
  type RotatorRound,
  type RotatorSwapAnimation,
} from './RotatorModel.ts';
import { renderRotator } from './RotatorView.ts';

export interface RotatorSnapshot {
  round: RotatorRound;
  layout: RotatorLayout;
  state: ExerciseStateId;
  orbitPhase: number;
  activeSwap: RotatorSwapAnimation | null;
  completedSwaps: number;
  candidateCenters: Point[];
  chosenCandidateId: number | null;
  lastOutcome: 'none' | 'correct' | 'wrong';
}

export class RotatorController extends BaseExerciseController<RotatorParams> {
  private readonly rng: () => number;
  private readonly phaseTimers: PhaseTimerGroup;

  private currentRound!: RotatorRound;
  private layout!: RotatorLayout;
  private orbitPhase = 0;
  private roundElapsedMs = 0;
  private nextSwapIdx = 0;
  private completedSwaps = 0;
  private activeSwap: RotatorSwapAnimation | null = null;
  private chosenCandidateId: number | null = null;
  private focusedCandidateIdx: number | null = null;
  private lastOutcome: 'none' | 'correct' | 'wrong' = 'none';
  private localDisposed = false;

  constructor(
    baseConfig: ExerciseConfig<RotatorParams>,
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

  public getRoundSnapshot(): RotatorSnapshot {
    const candidateCenters = this.currentRound
      ? this.currentRound.candidates.map((_, idx) =>
          getCandidateCenter(
            idx,
            this.currentRound,
            this.orbitPhase,
            this.activeSwap,
            this.layout,
          ),
        )
      : [];
    return {
      round: this.currentRound,
      layout: this.layout,
      state: this.stateMachine.current,
      orbitPhase: this.orbitPhase,
      activeSwap: this.activeSwap ? { ...this.activeSwap } : null,
      completedSwaps: this.completedSwaps,
      candidateCenters,
      chosenCandidateId: this.chosenCandidateId,
      lastOutcome: this.lastOutcome,
    };
  }

  private isRunActive(): boolean {
    return !this.localDisposed && this.timers.exerciseTimer.isActive();
  }

  protected override onInit(): void {
    this.layout = computeRotatorLayout(
      this.canvasSize.width,
      this.canvasSize.height,
      this.currentLevelSpec.params.numCandidates,
    );
    this.onComplete(() => {
      this.phaseTimers.resetAll();
    });
  }

  protected override onShowRound(level: ExerciseLevelSpec<RotatorParams>): void {
    this.phaseTimers.resetAll();
    this.orbitPhase = 0;
    this.roundElapsedMs = 0;
    this.nextSwapIdx = 0;
    this.completedSwaps = 0;
    this.activeSwap = null;
    this.chosenCandidateId = null;
    this.focusedCandidateIdx = null;
    this.lastOutcome = 'none';

    this.currentRound = generateRotatorRound(level.params, this.rng);
    this.layout = computeRotatorLayout(
      this.canvasSize.width,
      this.canvasSize.height,
      this.currentRound.candidates.length,
    );

    this.transitionTo(ExerciseState.INPUT);
  }

  protected override onResize(size: CanvasSize): void {
    if (this.currentRound) {
      this.layout = computeRotatorLayout(
        size.width,
        size.height,
        this.currentRound.candidates.length,
      );
    }
  }

  protected override onUpdate(dtMs: number): void {
    if (!this.currentRound || this.stateMachine.current !== ExerciseState.INPUT) {
      return;
    }

    const dtSec = Math.max(0, dtMs) / 1000;
    const speedFactor = this.config.animationSpeedFactor;

    if (this.currentRound.orbitType !== 'none') {
      this.orbitPhase += this.currentRound.orbitSpeed * speedFactor * 1.05 * dtSec;
    }

    if (this.currentRound.selfRotate) {
      const spinSpeed =
        (0.75 + this.currentRound.orbitSpeed * 0.55) * speedFactor;
      for (const c of this.currentRound.candidates) {
        c.selfAngle += c.selfSpinDir * spinSpeed * dtSec;
      }
    }

    this.roundElapsedMs += Math.max(0, dtMs);

    if (this.activeSwap) {
      this.activeSwap.progress = Math.min(
        1,
        this.activeSwap.progress + dtMs / 450,
      );
      if (this.activeSwap.progress >= 1) {
        const cardA = this.currentRound.candidates[this.activeSwap.cardAIndex];
        const cardB = this.currentRound.candidates[this.activeSwap.cardBIndex];
        cardA.slotIndex = this.activeSwap.fromSlotB;
        cardB.slotIndex = this.activeSwap.fromSlotA;
        this.activeSwap = null;
        this.completedSwaps += 1;
      }
    } else if (
      this.nextSwapIdx < this.currentRound.swapTriggerTimesMs.length &&
      this.roundElapsedMs >= this.currentRound.swapTriggerTimesMs[this.nextSwapIdx]
    ) {
      this.nextSwapIdx += 1;
      const n = this.currentRound.candidates.length;
      if (n >= 2) {
        const idxA = Math.floor(this.rng() * n);
        let idxB = Math.floor(this.rng() * (n - 1));
        if (idxB >= idxA) {
          idxB += 1;
        }
        this.activeSwap = {
          cardAIndex: idxA,
          cardBIndex: idxB,
          fromSlotA: this.currentRound.candidates[idxA].slotIndex,
          fromSlotB: this.currentRound.candidates[idxB].slotIndex,
          progress: 0,
        };
      }
    }
  }

  protected override onRender(
    ctx: CanvasRenderingContext2D,
    size: CanvasSize,
  ): void {
    if (!ctx || size.width <= 0 || size.height <= 0 || !this.currentRound) {
      return;
    }
    renderRotator(
      ctx,
      size,
      {
        round: this.currentRound,
        layout: this.layout,
        orbitPhase: this.orbitPhase,
        activeSwap: this.activeSwap,
        chosenCandidateId: this.chosenCandidateId,
        focusedCandidateIdx: this.focusedCandidateIdx,
        lastOutcome: this.lastOutcome,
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

    if (event.type === 'pointerdown') {
      let bestCandidateIdx: number | null = null;
      let bestDistSq = Number.POSITIVE_INFINITY;
      const hitSize = this.layout.cardSize + 10;
      const hitRadius = this.layout.cardSize * 0.65;

      for (let i = 0; i < this.currentRound.candidates.length; i++) {
        const candidate = this.currentRound.candidates[i];
        const center = getCandidateCenter(
          i,
          this.currentRound,
          this.orbitPhase,
          this.activeSwap,
          this.layout,
        );
        const inside =
          pointInRotatedRect(
            event.x,
            event.y,
            center.x,
            center.y,
            hitSize,
            hitSize,
            candidate.selfAngle,
          ) || pointInCircle(event.x, event.y, center.x, center.y, hitRadius);

        if (inside) {
          const dx = event.x - center.x;
          const dy = event.y - center.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < bestDistSq) {
            bestDistSq = distSq;
            bestCandidateIdx = i;
          }
        }
      }

      if (bestCandidateIdx !== null) {
        this.selectCandidate(bestCandidateIdx);
      }
      return;
    }

    if (event.type === 'keydown' && !event.repeat) {
      const total = this.currentRound.candidates.length;
      if (event.key >= '1' && event.key <= '6') {
        const idx = Number(event.key) - 1;
        if (idx < total) {
          this.selectCandidate(idx);
        }
        return;
      }
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        this.focusedCandidateIdx =
          this.focusedCandidateIdx === null
            ? 0
            : (this.focusedCandidateIdx + 1) % total;
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        this.focusedCandidateIdx =
          this.focusedCandidateIdx === null
            ? total - 1
            : (this.focusedCandidateIdx - 1 + total) % total;
      } else if (
        (event.key === 'Enter' || event.key === ' ') &&
        this.focusedCandidateIdx !== null
      ) {
        this.selectCandidate(this.focusedCandidateIdx);
      }
    }
  }

  private selectCandidate(candidateIndex: number): void {
    if (this.stateMachine.current !== ExerciseState.INPUT) {
      return;
    }
    const candidate = this.currentRound.candidates[candidateIndex];
    if (!candidate) {
      return;
    }

    const correct = candidate.isCorrect;
    this.chosenCandidateId = candidate.id;
    this.lastOutcome = correct ? 'correct' : 'wrong';
    this.submitRoundOutcome(correct);
    this.scheduleNextRound();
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
      this.chosenCandidateId = null;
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
