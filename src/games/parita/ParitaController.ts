import type { ParitaParams } from '../../config/gameConfigs/parita.ts';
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
  computeParitaLayout,
  generateParitaBeat,
  type ParitaBeat,
  type ParitaHistoryEntry,
  type ParitaLayout,
} from './ParitaModel.ts';
import { renderParita } from './ParitaView.ts';

export interface ParitaSnapshot {
  beat: ParitaBeat;
  layout: ParitaLayout;
  state: ExerciseStateId;
  stimulusVisible: boolean;
  pressedVisual: boolean;
  pressedAudio: boolean;
  lastOutcome: 'none' | 'correct' | 'wrong';
  historyLength: number;
  activeNBack: number;
  visualHits: number;
  visualMisses: number;
  visualFalseAlarms: number;
  visualCorrectRejections: number;
  audioHits: number;
  audioMisses: number;
  audioFalseAlarms: number;
  audioCorrectRejections: number;
}

export class ParitaController extends BaseExerciseController<ParitaParams> {
  private readonly rng: () => number;
  private readonly phaseTimers: PhaseTimerGroup;

  private layout!: ParitaLayout;
  private currentBeat!: ParitaBeat;
  private history: ParitaHistoryEntry[] = [];
  private activeNBack = 0;

  private stimulusVisible = true;
  private effectiveStimulusMs = 1800;
  private effectiveIsiMs = 800;
  private effectiveBeatMs = 2600;
  private phaseElapsedMs = 0;

  private primingTotal = 0;
  private primingStep = 0;
  private streamIndex = 0;

  private pressedVisual = false;
  private pressedAudio = false;
  private focusedButton: 'visual' | 'audio' | null = null;
  private beatEvaluated = false;
  private lastOutcome: 'none' | 'correct' | 'wrong' = 'none';
  private pendingNextRound = false;
  private feedbackElapsedMs = 0;
  private localDisposed = false;

  private visualHits = 0;
  private visualMisses = 0;
  private visualFalseAlarms = 0;
  private visualCorrectRejections = 0;
  private audioHits = 0;
  private audioMisses = 0;
  private audioFalseAlarms = 0;
  private audioCorrectRejections = 0;

  constructor(
    baseConfig: ExerciseConfig<ParitaParams>,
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

  public getRoundSnapshot(): ParitaSnapshot {
    return {
      beat: this.currentBeat,
      layout: this.layout,
      state: this.stateMachine.current,
      stimulusVisible: this.stimulusVisible,
      pressedVisual: this.pressedVisual,
      pressedAudio: this.pressedAudio,
      lastOutcome: this.lastOutcome,
      historyLength: this.history.length,
      activeNBack: this.activeNBack,
      visualHits: this.visualHits,
      visualMisses: this.visualMisses,
      visualFalseAlarms: this.visualFalseAlarms,
      visualCorrectRejections: this.visualCorrectRejections,
      audioHits: this.audioHits,
      audioMisses: this.audioMisses,
      audioFalseAlarms: this.audioFalseAlarms,
      audioCorrectRejections: this.audioCorrectRejections,
    };
  }

  private isRunActive(): boolean {
    return !this.localDisposed && this.timers.exerciseTimer.isActive();
  }

  protected override onInit(): void {
    this.layout = computeParitaLayout(
      this.canvasSize.width,
      this.canvasSize.height,
    );
    this.history = [];
    this.activeNBack = 0;
    this.streamIndex = 0;
    this.visualHits = 0;
    this.visualMisses = 0;
    this.visualFalseAlarms = 0;
    this.visualCorrectRejections = 0;
    this.audioHits = 0;
    this.audioMisses = 0;
    this.audioFalseAlarms = 0;
    this.audioCorrectRejections = 0;
    this.onComplete(() => {
      this.phaseTimers.resetAll();
    });
  }

  protected override onShowRound(
    level: ExerciseLevelSpec<ParitaParams>,
  ): void {
    this.phaseTimers.resetAll();
    this.pressedVisual = false;
    this.pressedAudio = false;
    this.focusedButton = null;
    this.beatEvaluated = false;
    this.lastOutcome = 'none';
    this.pendingNextRound = false;
    this.feedbackElapsedMs = 0;
    this.phaseElapsedMs = 0;
    this.stimulusVisible = true;

    const params = level.params;
    const speedFactor = Math.max(0.25, this.config.animationSpeedFactor);
    this.effectiveStimulusMs = Math.max(
      250,
      Math.round(params.stimulusDurationMs / speedFactor),
    );
    this.effectiveIsiMs = Math.max(
      150,
      Math.round(params.isiMs / speedFactor),
    );
    this.effectiveBeatMs = this.effectiveStimulusMs + this.effectiveIsiMs;

    if (params.nBack !== this.activeNBack) {
      this.history = [];
      this.activeNBack = params.nBack;
      this.primingTotal = params.nBack;
      this.primingStep = 0;
    }

    this.currentBeat = generateParitaBeat(params, this.history, this.rng);
    this.history.push({
      visualSymbolIdx: this.currentBeat.visualSymbolIdx,
      audioDigit: this.currentBeat.audioDigit,
    });
    const maxHist = Math.max(16, params.nBack + 4);
    if (this.history.length > maxHist) {
      this.history.shift();
    }
    this.streamIndex += 1;

    // Speak digit via SoundService (emits AudioCueEvent + invokes Web Speech TTS if available)
    this.sound.speakDigit(this.currentBeat.audioDigit, this.locale);

    if (this.currentBeat.isPriming) {
      this.primingStep += 1;
      if (this.transitionTo(ExerciseState.MEMORIZE_STEP)) {
        this.scheduleStimulusHide();
        this.phaseTimers.scheduleOnce(this.effectiveBeatMs, () => {
          this.advancePrimingBeat();
        });
      }
    } else {
      if (this.transitionTo(ExerciseState.INPUT)) {
        this.scheduleStimulusHide();
        // Drive beat completion via PhaseTimerGroup as well so Easy, Practice, and Mercy beats complete
        this.phaseTimers.scheduleOnce(this.effectiveBeatMs, () => {
          this.evaluateBeatOutcome();
        });
      }
    }
  }

  private scheduleStimulusHide(): void {
    this.phaseTimers.scheduleOnce(this.effectiveStimulusMs, () => {
      if (
        !this.isRunActive() ||
        this.getSnapshot().paused ||
        (this.stateMachine.current !== ExerciseState.MEMORIZE_STEP &&
          this.stateMachine.current !== ExerciseState.INPUT)
      ) {
        return;
      }
      this.stimulusVisible = false;
    });
  }

  private advancePrimingBeat(): void {
    if (
      !this.isRunActive() ||
      this.getSnapshot().paused ||
      this.stateMachine.current !== ExerciseState.MEMORIZE_STEP
    ) {
      return;
    }
    this.phaseTimers.resetAll();
    this.transitionTo(ExerciseState.SHOW_ROUND);
  }

  protected override onUpdate(dtMs: number): void {
    if (dtMs <= 0 || this.getSnapshot().paused || !this.currentBeat) {
      return;
    }

    const state = this.stateMachine.current;
    if (state === ExerciseState.MEMORIZE_STEP) {
      this.phaseElapsedMs += dtMs;
      if (
        this.stimulusVisible &&
        this.phaseElapsedMs >= this.effectiveStimulusMs
      ) {
        this.stimulusVisible = false;
      }
      if (this.phaseElapsedMs >= this.effectiveBeatMs) {
        this.advancePrimingBeat();
      }
      return;
    }

    if (state === ExerciseState.INPUT) {
      this.phaseElapsedMs += dtMs;
      if (
        this.stimulusVisible &&
        this.phaseElapsedMs >= this.effectiveStimulusMs
      ) {
        this.stimulusVisible = false;
      }
      if (!this.beatEvaluated && this.phaseElapsedMs >= this.effectiveBeatMs) {
        this.evaluateBeatOutcome();
      }
      return;
    }

    if (
      this.pendingNextRound &&
      (state === ExerciseState.CORRECT_ANSWER ||
        state === ExerciseState.WRONG_ANSWER)
    ) {
      this.feedbackElapsedMs += dtMs;
      if (this.feedbackElapsedMs >= 280) {
        this.pendingNextRound = false;
        this.phaseTimers.resetAll();
        this.transitionTo(ExerciseState.SHOW_ROUND);
      }
    }
  }

  protected override onResize(size: CanvasSize): void {
    this.layout = computeParitaLayout(size.width, size.height);
  }

  protected override onRender(
    ctx: CanvasRenderingContext2D,
    size: CanvasSize,
  ): void {
    if (!ctx || size.width <= 0 || size.height <= 0 || !this.currentBeat) {
      return;
    }
    renderParita(
      ctx,
      size,
      {
        beat: this.currentBeat,
        layout: this.layout,
        state: this.stateMachine.current,
        stimulusVisible: this.stimulusVisible,
        pressedVisual: this.pressedVisual,
        pressedAudio: this.pressedAudio,
        focusedButton: this.focusedButton,
        lastOutcome: this.lastOutcome,
        primingStep: this.primingStep,
        primingTotal: this.primingTotal,
        streamIndex: this.streamIndex,
      },
      this.locale,
    );
  }

  protected override onInput(event: CanvasInputEvent): void {
    if (
      this.stateMachine.current !== ExerciseState.INPUT ||
      this.currentBeat.isPriming ||
      this.beatEvaluated
    ) {
      return;
    }

    if (event.type === 'pointerdown') {
      if (pointInRect(event.x, event.y, this.layout.visualMatchRect)) {
        this.markVisualMatch();
        return;
      }
      if (pointInRect(event.x, event.y, this.layout.audioMatchRect)) {
        this.markAudioMatch();
        return;
      }
      return;
    }

    if (event.type === 'keydown' && !event.repeat) {
      const k = event.key.toLowerCase();
      if (k === 'v' || k === '1' || event.key === 'ArrowLeft') {
        this.focusedButton = 'visual';
        this.markVisualMatch();
        return;
      }
      if (k === 'h' || k === 'l' || k === '2' || event.key === 'ArrowRight') {
        this.focusedButton = 'audio';
        this.markAudioMatch();
        return;
      }
      if (event.key === 'Tab' || event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        this.focusedButton =
          this.focusedButton === 'visual' ? 'audio' : 'visual';
        return;
      }
      if (
        (event.key === 'Enter' || event.key === ' ') &&
        this.focusedButton !== null
      ) {
        if (this.focusedButton === 'visual') {
          this.markVisualMatch();
        } else {
          this.markAudioMatch();
        }
      }
    }
  }

  private markVisualMatch(): void {
    if (!this.pressedVisual) {
      this.pressedVisual = true;
      if (!this.silentFeedback) {
        this.sound.playTone('tick');
      }
    }
  }

  private markAudioMatch(): void {
    if (!this.pressedAudio) {
      this.pressedAudio = true;
      if (!this.silentFeedback) {
        this.sound.playTone('tick');
      }
    }
  }

  private buildMetrics(): Record<string, number> {
    return {
      visualHits: this.visualHits,
      visualMisses: this.visualMisses,
      visualFalseAlarms: this.visualFalseAlarms,
      visualCorrectRejections: this.visualCorrectRejections,
      audioHits: this.audioHits,
      audioMisses: this.audioMisses,
      audioFalseAlarms: this.audioFalseAlarms,
      audioCorrectRejections: this.audioCorrectRejections,
      nBack: this.activeNBack,
    };
  }

  private evaluateBeatOutcome(): void {
    if (
      this.beatEvaluated ||
      this.stateMachine.current !== ExerciseState.INPUT ||
      this.currentBeat.isPriming ||
      !this.isRunActive() ||
      this.getSnapshot().paused
    ) {
      return;
    }

    this.beatEvaluated = true;
    this.phaseTimers.resetAll();

    const { isVisualMatch, isAudioMatch } = this.currentBeat;

    if (isVisualMatch && this.pressedVisual) {
      this.visualHits += 1;
    } else if (isVisualMatch && !this.pressedVisual) {
      this.visualMisses += 1;
    } else if (!isVisualMatch && this.pressedVisual) {
      this.visualFalseAlarms += 1;
    } else {
      this.visualCorrectRejections += 1;
    }

    if (isAudioMatch && this.pressedAudio) {
      this.audioHits += 1;
    } else if (isAudioMatch && !this.pressedAudio) {
      this.audioMisses += 1;
    } else if (!isAudioMatch && this.pressedAudio) {
      this.audioFalseAlarms += 1;
    } else {
      this.audioCorrectRejections += 1;
    }

    const bothCorrect =
      this.pressedVisual === isVisualMatch &&
      this.pressedAudio === isAudioMatch;
    this.lastOutcome = bothCorrect ? 'correct' : 'wrong';

    this.submitRoundOutcome(bothCorrect, {
      customMetrics: this.buildMetrics(),
    });
    this.scheduleNextRound();
  }

  private scheduleNextRound(): void {
    if (!this.isRunActive()) {
      return;
    }
    this.pendingNextRound = true;
    this.feedbackElapsedMs = 0;
    this.phaseTimers.scheduleOnce(280, () => {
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

  /**
   * CRITICAL: In Dual N-Back, letting a beat expire with 0 presses is CORRECT
   * whenever neither channel matches (!isVisualMatch && !isAudioMatch).
   * Never delegate INPUT timeout to BaseExerciseController.onTimeout (which blindly fails).
   */
  protected override onTimeout(state: ExerciseStateId): void {
    if (state === ExerciseState.INPUT) {
      this.evaluateBeatOutcome();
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
