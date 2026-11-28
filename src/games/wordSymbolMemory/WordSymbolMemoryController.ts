import type { WordSymbolMemoryParams } from '../../config/gameConfigs/wordSymbolMemory.ts';
import type {
  ExerciseConfig,
  ExerciseLevelSpec,
  Locale,
} from '../../config/types.ts';
import { BaseExerciseController } from '../../engine/baseController.ts';
import type { TimerScheduler } from '../../engine/timers.ts';
import {
  ExerciseState,
  type AssessmentPhase,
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
  computeWordSymbolMemoryLayout,
  generateWordSymbolMemorySession,
  saveWordSymbolMemoryStudySet,
  type WordSymbolMemoryLayout,
  type WordSymbolMemorySession,
} from './WordSymbolMemoryModel.ts';
import { renderWordSymbolMemory } from './WordSymbolMemoryView.ts';

export interface WordSymbolMemorySnapshot {
  session: WordSymbolMemorySession;
  layout: WordSymbolMemoryLayout;
  state: ExerciseStateId;
  assessmentPhase: AssessmentPhase;
  studyIdx: number;
  probeIdx: number;
  chosenAnswer: boolean | null;
  lastOutcome: 'none' | 'correct' | 'wrong';
}

export class WordSymbolMemoryController extends BaseExerciseController<WordSymbolMemoryParams> {
  private readonly rng: () => number;
  private readonly phaseTimers: PhaseTimerGroup;

  private activeSession!: WordSymbolMemorySession;
  private layout!: WordSymbolMemoryLayout;
  private phase: AssessmentPhase = 'test';
  private studyIdx = 0;
  private studyElapsedMs = 0;
  private effectivePerItemMs = 2000;
  private memorizedDone = false;
  private probeIdx = 0;
  private chosenAnswer: boolean | null = null;
  private focusedButton: 'yes' | 'no' | null = null;
  private lastOutcome: 'none' | 'correct' | 'wrong' = 'none';
  private localDisposed = false;

  constructor(
    baseConfig: ExerciseConfig<WordSymbolMemoryParams>,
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

  public override getSnapshot(): HudSnapshot {
    const snap = super.getSnapshot();
    if (this.config.mode === 'assessment') {
      return {
        ...snap,
        score: this.scoring.correctRounds,
      };
    }
    return snap;
  }

  public getRoundSnapshot(): WordSymbolMemorySnapshot {
    return {
      session: {
        ...this.activeSession,
        studyItems: [...this.activeSession.studyItems],
        probes: [...this.activeSession.probes],
        targetWords: [...this.activeSession.targetWords],
        targetSymbolIds: [...this.activeSession.targetSymbolIds],
        wordLuresUsed: [...this.activeSession.wordLuresUsed],
        symbolLuresUsed: [...this.activeSession.symbolLuresUsed],
      },
      layout: this.layout,
      state: this.stateMachine.current,
      assessmentPhase: this.phase,
      studyIdx: this.studyIdx,
      probeIdx: this.probeIdx,
      chosenAnswer: this.chosenAnswer,
      lastOutcome: this.lastOutcome,
    };
  }

  private isRunActive(): boolean {
    return !this.localDisposed && this.timers.exerciseTimer.isActive();
  }

  private initSessionForLevel(
    params: WordSymbolMemoryParams,
    persistStudySet: boolean,
  ): void {
    this.activeSession = generateWordSymbolMemorySession(
      params,
      this.locale,
      this.rng,
      { useStoredStudySet: params.skipMemorizePhase },
    );
    this.studyIdx = 0;
    this.studyElapsedMs = 0;
    this.probeIdx = 0;
    this.chosenAnswer = null;
    this.focusedButton = null;
    this.lastOutcome = 'none';
    this.memorizedDone = params.skipMemorizePhase || this.activeSession.studyItems.length === 0;
    this.effectivePerItemMs =
      params.memorizePerItemMs > 0
        ? Math.max(
            200,
            Math.round(
              params.memorizePerItemMs / Math.max(0.5, this.config.animationSpeedFactor),
            ),
          )
        : 0;

    if (persistStudySet && !params.skipMemorizePhase) {
      saveWordSymbolMemoryStudySet({
        locale: this.locale,
        targetWords: this.activeSession.targetWords,
        targetSymbolIds: this.activeSession.targetSymbolIds,
        wordLuresUsed: this.activeSession.wordLuresUsed,
        symbolLuresUsed: this.activeSession.symbolLuresUsed,
        savedAt: Date.now(),
      });
    }
  }

  protected override onInit(): void {
    this.layout = computeWordSymbolMemoryLayout(
      this.canvasSize.width,
      this.canvasSize.height,
    );

    const levelParams = this.currentLevelSpec.params;
    if (this.config.mode === 'assessment') {
      if (levelParams.skipMemorizePhase) {
        // Delayed Recall (1234): skip practice & memorize, go straight to 75 silent test probes
        this.phase = 'test';
        this.setAssessmentPhase('test', levelParams.totalTestItems);
        this.setStatusBannerKey('onboarding.assessment.silentTestNotice');
        this.initSessionForLevel(levelParams, false);
      } else {
        // Immediate Recall (1134): run Level 0 practice first, then Level 1 test
        this.phase = 'practice';
        const practiceSpec = this.config.levels[0]?.params ?? levelParams;
        this.setAssessmentPhase('practice', practiceSpec.totalTestItems);
        this.timers.levelTimeoutTimer.reset();
        this.setStatusBannerKey('onboarding.assessment.practiceBadge');
        this.initSessionForLevel(practiceSpec, false);
      }
    } else {
      this.phase = 'practice';
      this.initSessionForLevel(levelParams, false);
    }

    this.onComplete(() => {
      this.phaseTimers.resetAll();
    });
  }

  protected override onShowRound(
    _level: ExerciseLevelSpec<WordSymbolMemoryParams>,
  ): void {
    this.phaseTimers.resetAll();
    if (this.config.mode === 'assessment' && this.phase === 'practice') {
      this.timers.levelTimeoutTimer.reset();
    }
    this.chosenAnswer = null;
    this.focusedButton = null;
    this.lastOutcome = 'none';

    if (!this.memorizedDone && this.activeSession.studyItems.length > 0) {
      if (this.transitionTo(ExerciseState.MEMORIZE_STEP)) {
        // BaseExerciseController starts a single memorizeTimeoutMs timer; we drive multi-item study via PhaseTimerGroup + onUpdate
        this.timers.timeoutTimer.reset();
        this.scheduleStudyAdvance(this.studyIdx);
      }
      return;
    }

    this.transitionTo(ExerciseState.INPUT);
  }

  private scheduleStudyAdvance(expectedIdx: number): void {
    this.phaseTimers.scheduleOnce(this.effectivePerItemMs, () => {
      this.advanceStudyItem(expectedIdx);
    });
  }

  private advanceStudyItem(expectedIdx: number, resetElapsed = true): void {
    if (
      !this.isRunActive() ||
      this.getSnapshot().paused ||
      this.stateMachine.current !== ExerciseState.MEMORIZE_STEP ||
      expectedIdx !== this.studyIdx
    ) {
      return;
    }

    if (!this.silentFeedback) {
      this.sound.playTone('stimulus');
    }

    this.studyIdx += 1;
    if (resetElapsed) {
      this.studyElapsedMs = 0;
    }

    if (this.studyIdx >= this.activeSession.studyItems.length) {
      this.phaseTimers.resetAll();
      this.memorizedDone = true;
      this.studyElapsedMs = 0;
      this.transitionTo(ExerciseState.INPUT);
    } else {
      this.scheduleStudyAdvance(this.studyIdx);
    }
  }

  protected override onUpdate(dtMs: number): void {
    if (
      dtMs <= 0 ||
      this.getSnapshot().paused ||
      this.stateMachine.current !== ExerciseState.MEMORIZE_STEP ||
      this.memorizedDone
    ) {
      return;
    }

    this.studyElapsedMs += dtMs;
    while (
      this.stateMachine.current === ExerciseState.MEMORIZE_STEP &&
      !this.memorizedDone &&
      this.studyElapsedMs >= this.effectivePerItemMs &&
      this.studyIdx < this.activeSession.studyItems.length
    ) {
      this.studyElapsedMs -= this.effectivePerItemMs;
      this.phaseTimers.resetAll();
      this.advanceStudyItem(this.studyIdx, false);
    }
  }

  protected override onResize(size: CanvasSize): void {
    this.layout = computeWordSymbolMemoryLayout(size.width, size.height);
  }

  protected override onRender(
    ctx: CanvasRenderingContext2D,
    size: CanvasSize,
  ): void {
    if (!ctx || size.width <= 0 || size.height <= 0 || !this.activeSession) {
      return;
    }
    renderWordSymbolMemory(
      ctx,
      size,
      {
        session: this.activeSession,
        layout: this.layout,
        state: this.stateMachine.current,
        assessmentPhase: this.phase,
        studyIdx: this.studyIdx,
        probeIdx: this.probeIdx,
        chosenAnswer: this.chosenAnswer,
        focusedButton: this.focusedButton,
        lastOutcome: this.lastOutcome,
        silentFeedback: this.silentFeedback,
      },
      this.locale,
    );
  }

  protected override onInput(event: CanvasInputEvent): void {
    if (this.stateMachine.current !== ExerciseState.INPUT) {
      return;
    }

    if (event.type === 'pointerdown') {
      if (pointInRect(event.x, event.y, this.layout.yesRect)) {
        this.submitRecognitionChoice(true);
        return;
      }
      if (pointInRect(event.x, event.y, this.layout.noRect)) {
        this.submitRecognitionChoice(false);
        return;
      }
      return;
    }

    if (event.type === 'keydown' && !event.repeat) {
      const lower = event.key.toLowerCase();
      if (
        lower === 'y' ||
        lower === 'i' ||
        event.key === '1' ||
        event.key === 'ArrowLeft'
      ) {
        this.submitRecognitionChoice(true);
        return;
      }
      if (
        lower === 'n' ||
        event.key === '2' ||
        event.key === 'ArrowRight'
      ) {
        this.submitRecognitionChoice(false);
        return;
      }
      if (event.key === 'Tab') {
        this.focusedButton = this.focusedButton === 'yes' ? 'no' : 'yes';
        return;
      }
      if (
        (event.key === 'Enter' || event.key === ' ') &&
        this.focusedButton !== null
      ) {
        this.submitRecognitionChoice(this.focusedButton === 'yes');
      }
    }
  }

  private submitRecognitionChoice(answerYes: boolean): void {
    if (this.stateMachine.current !== ExerciseState.INPUT) {
      return;
    }
    const probe = this.activeSession.probes[this.probeIdx];
    if (!probe) {
      return;
    }

    const correct = answerYes === probe.isTarget;
    this.chosenAnswer = answerYes;
    this.lastOutcome = correct ? 'correct' : 'wrong';

    // Assessment Practice phase MUST NOT call submitRoundOutcome (warmUpRounds === 0)
    if (this.config.mode === 'assessment' && this.phase === 'practice') {
      this.sound.playTone(correct ? 'correct' : 'wrong');
      this.transitionTo(
        correct ? ExerciseState.CORRECT_STEP : ExerciseState.WRONG_STEP,
      );

      const hasMorePracticeProbes =
        this.probeIdx + 1 < this.activeSession.probes.length;

      this.phaseTimers.scheduleOnce(250, () => {
        if (!this.isRunActive() || this.getSnapshot().paused) {
          return;
        }
        if (hasMorePracticeProbes) {
          this.probeIdx += 1;
          this.chosenAnswer = null;
          this.focusedButton = null;
          this.lastOutcome = 'none';
          this.transitionTo(ExerciseState.INPUT);
        } else {
          // CORRECT_STEP / WRONG_STEP -> CUSTOM_12 -> LEVEL_FINISHED -> NEW_LEVEL -> SHOW_ROUND
          this.transitionTo(ExerciseState.CUSTOM_12);
          this.transitionTo(ExerciseState.LEVEL_FINISHED);
          this.transitionTo(ExerciseState.NEW_LEVEL);

          this.phase = 'test';
          this.scoring.currentDifficulty = this.config.startDifficulty;
          const testParams = this.currentLevelSpec.params;
          this.setAssessmentPhase('test', testParams.totalTestItems);
          this.setStatusBannerKey('onboarding.assessment.silentTestNotice');
          this.initSessionForLevel(testParams, true);
          this.transitionTo(ExerciseState.SHOW_ROUND);
        }
      });
      return;
    }

    this.submitRoundOutcome(correct);
    if (!this.isRunActive()) {
      return;
    }

    if (this.probeIdx + 1 < this.activeSession.probes.length) {
      this.probeIdx += 1;
    } else if (this.config.mode === 'practice') {
      // Practice override loops cleanly on fresh study+probe cycle
      this.initSessionForLevel(this.currentLevelSpec.params, false);
    }

    this.scheduleNextRound();
  }

  private scheduleNextRound(): void {
    if (!this.isRunActive()) {
      return;
    }
    const delayMs = this.silentFeedback ? 80 : 250;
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
    if (this.config.mode === 'assessment') {
      const correct = this.scoring.correctRounds;
      const total = this.scoring.totalRounds;
      this.scoring.score = correct;
      this.setCustomMetric('wsmCorrect', correct);
      this.setCustomMetric('wsmTotal', total);
      this.setCustomMetric(
        'wsmHitRate',
        total > 0 ? Number((correct / total).toFixed(4)) : 0,
      );
    }
    super.finishExercise(reason, abortedFlag);
  }

  protected override onTimeout(state: ExerciseStateId): void {
    if (state === ExerciseState.MEMORIZE_STEP) {
      return;
    }
    if (state === ExerciseState.INPUT) {
      this.chosenAnswer = null;
      this.lastOutcome = 'wrong';
      super.onTimeout(state);
      if (this.isRunActive()) {
        if (this.probeIdx + 1 < this.activeSession.probes.length) {
          this.probeIdx += 1;
        }
        this.scheduleNextRound();
      }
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
