import { describe, expect, it } from 'vitest';
import { configProvider } from '../../src/config/configProvider.ts';
import type { ExerciseLevelSpec } from '../../src/config/types.ts';
import {
  BaseExerciseController,
  ExerciseInitializer,
  ExerciseState,
  SoundService,
  createManualClock,
  type AudioCueEvent,
  type CanvasInputEvent,
  type CanvasSize,
  type ExerciseRunResult,
  type IExercisePlugin,
  type TimerScheduler,
} from '../../src/engine/index.ts';

class MockExerciseController extends BaseExerciseController<unknown> {
  public showedRounds = 0;
  public lastInput: CanvasInputEvent | null = null;

  constructor(
    config: ReturnType<typeof configProvider.getExerciseConfig>,
    sound: SoundService,
    options: Parameters<IExercisePlugin['createInstance']>[3] = {},
    scheduler?: TimerScheduler,
  ) {
    super(config, 'hu', sound, options, scheduler);
  }

  public beginMemorize(): void {
    this.transitionTo(ExerciseState.MEMORIZE_STEP);
  }

  public beginInput(): void {
    this.transitionTo(ExerciseState.INPUT);
  }

  public answer(correct: boolean, customMetrics?: Record<string, number>): void {
    this.submitRoundOutcome(correct, { customMetrics });
  }

  public nextRound(): void {
    this.transitionTo(ExerciseState.SHOW_ROUND);
  }

  public enterAssessmentTest(maxRounds: number, levelTimeoutMs?: number): void {
    this.setAssessmentPhase('test', maxRounds, levelTimeoutMs);
  }

  protected override onInit(): void {}

  protected override onShowRound(_level: ExerciseLevelSpec<unknown>): void {
    this.showedRounds += 1;
  }

  protected override onRender(
    _ctx: CanvasRenderingContext2D,
    _size: CanvasSize,
  ): void {}

  protected override onInput(event: CanvasInputEvent): void {
    this.lastInput = event;
  }
}

describe('BaseExerciseController', () => {
  it('excludes pause and memorize durations from avgReactionMs and active durationMs', () => {
    const clock = createManualClock(10_000);
    const baseConfig = configProvider.getExerciseConfig(19, 'medium'); // Shuffler has memorizeTimeoutMs
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const controller = new MockExerciseController(
      { ...baseConfig, warmUpRounds: 0 },
      sound,
      { startDifficulty: 0, goalScore: 1500 },
      clock,
    );

    let finalResult: ExerciseRunResult | null = null;
    controller.onComplete((res) => {
      finalResult = res;
    });

    controller.start();
    expect(controller.getSnapshot().goalScore).toBe(1500);

    // 2000ms in SHOW_ROUND + MEMORIZE_STEP must not count toward RT
    clock.advanceBy(1000);
    controller.beginMemorize();
    clock.advanceBy(1000);
    controller.beginInput();

    // 400ms active input + 3000ms paused + 200ms active input -> RT = 600ms
    clock.advanceBy(400);
    controller.pause();
    expect(controller.getSnapshot().paused).toBe(true);
    clock.advanceBy(3000);
    controller.resume();
    expect(controller.getSnapshot().paused).toBe(false);
    clock.advanceBy(200);
    controller.answer(true);

    // Next round triggers TimeBasedTerminator at 90s -> active duration = 90s
    clock.advanceBy(87_400);
    expect(finalResult).not.toBeNull();
    expect(finalResult!.avgReactionMs).toBe(600);
    expect(finalResult!.durationMs).toBe(90_000);
    expect(finalResult!.aborted).toBe(false);
  });

  it('triggers WRONG_ANSWER via Mercy-Rule _timeoutTimer after initial NEW round', () => {
    const clock = createManualClock(0);
    const baseConfig = configProvider.getExerciseConfig(21, 'medium');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const controller = new MockExerciseController(
      { ...baseConfig, warmUpRounds: 0, enforceTimeout: true },
      sound,
      { startDifficulty: 0 },
      clock,
    );

    controller.start();
    // Round 1 (NEW): timeout suppressed by Mercy Rule
    controller.beginInput();
    expect(controller.getSnapshot().roundTimeoutMs).toBe(0);
    clock.advanceBy(20_000);
    expect(controller.getSnapshot().totalBadRuns).toBe(0);

    // Answer round 1 -> levelState becomes SAME
    controller.answer(true);
    controller.nextRound();
    controller.beginInput();
    const timeoutMs = controller.getSnapshot().roundTimeoutMs;
    expect(timeoutMs).toBeGreaterThan(0);

    // Expire round 2 timeout -> automatic WRONG_ANSWER
    clock.advanceBy(timeoutMs);
    expect(controller.getSnapshot().totalBadRuns).toBe(1);
    expect(controller.getSnapshot().state).toBe(ExerciseState.WRONG_ANSWER);

    controller.dispose();
    expect(clock.pendingCount()).toBe(0);
  });

  it('handles assessment silentFeedback in test phase, customMetrics, and abort()', () => {
    const clock = createManualClock(0);
    const assessConfig = configProvider.getExerciseConfig(33, 'assessment', 1133);
    const sound = new SoundService({ soundEnabled: true, ttsEnabled: false });
    const cues: AudioCueEvent[] = [];
    sound.onAudioCue((c) => cues.push(c));

    const controller = new MockExerciseController(assessConfig, sound, {}, clock);
    let result: ExerciseRunResult | null = null;
    controller.onComplete((r) => {
      result = r;
    });

    controller.start();
    const cuesAfterStart = cues.length;
    controller.enterAssessmentTest(2, 300_000);
    expect(controller.getSnapshot().silentFeedback).toBe(true);

    controller.beginInput();
    controller.answer(true, { itemsSolved: 1 });
    // No feedback tone emitted during test phase
    expect(cues.length).toBe(cuesAfterStart);

    controller.nextRound();
    controller.beginInput();
    controller.answer(true, { itemsSolved: 2 });
    expect(result).not.toBeNull();
    expect(result!.customMetrics).toEqual({ itemsSolved: 2 });
    expect(result!.aborted).toBe(false);

    // Test ExerciseInitializer + manual abort()
    const plugin: IExercisePlugin = {
      meta: configProvider.getExerciseMeta(21),
      createInstance: (cfg, _loc, snd, opts) =>
        new MockExerciseController(cfg, snd as SoundService, opts, clock),
    };
    const inst = ExerciseInitializer.createInstance(
      plugin,
      configProvider.getExerciseConfig(21, 'easy'),
      'en',
      sound,
    );
    const abortedResults: ExerciseRunResult[] = [];
    inst.onComplete((r) => {
      abortedResults.push(r);
    });
    inst.start();
    inst.abort();
    expect(abortedResults).toHaveLength(1);
    expect(abortedResults[0].aborted).toBe(true);
    inst.dispose();
  });

  it('guards double submitRoundOutcome, paused submitRoundOutcome, NaN startDifficulty, synchronous finish in onShowRound, and dispose() inside onComplete', () => {
    const clock = createManualClock(0);
    const baseConfig = configProvider.getExerciseConfig(21, 'medium');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });

    // 1. NaN startDifficulty falls back safely to baseConfig.defaultStartD
    const controller = new MockExerciseController(
      { ...baseConfig, warmUpRounds: 0 },
      sound,
      { startDifficulty: Number.NaN },
      clock,
    );
    expect(controller.getSnapshot().currentDifficulty).toBe(
      baseConfig.defaultStartD,
    );

    controller.start();
    controller.beginInput();

    // 2. submitRoundOutcome while paused is an atomic no-op
    const initialScore = controller.getSnapshot().score;
    controller.pause();
    controller.answer(true);
    expect(controller.getSnapshot().totalRounds).toBe(0);
    expect(controller.getSnapshot().score).toBe(initialScore);
    controller.resume();

    // 3. Double submitRoundOutcome in the same round is an atomic no-op
    controller.answer(true);
    const scoreAfterFirst = controller.getSnapshot().score;
    expect(controller.getSnapshot().totalRounds).toBe(1);
    expect(controller.getSnapshot().state).toBe(ExerciseState.CORRECT_ANSWER);
    controller.answer(true);
    expect(controller.getSnapshot().totalRounds).toBe(1);
    expect(controller.getSnapshot().score).toBe(scoreAfterFirst);

    // 4. dispose() inside first onComplete listener halts second listener
    let secondListenerCalled = false;
    controller.onComplete(() => {
      controller.dispose();
    });
    controller.onComplete(() => {
      secondListenerCalled = true;
    });
    controller.abort();
    expect(secondListenerCalled).toBe(false);

    // 5. Synchronous finish inside onShowRound must not emit a stale post-finish HUD snapshot
    class SyncFinishOnShowController extends BaseExerciseController<unknown> {
      protected override onInit(): void {}
      protected override onShowRound(_level: ExerciseLevelSpec<unknown>): void {
        this.finishExercise('sync_finish', false);
      }
      protected override onRender(
        _ctx: CanvasRenderingContext2D,
        _size: CanvasSize,
      ): void {}
      protected override onInput(_event: CanvasInputEvent): void {}
    }

    const syncCtrl = new SyncFinishOnShowController(
      baseConfig,
      'en',
      sound,
      {},
      clock,
    );
    const hudStatesAfterComplete: number[] = [];
    let completed = false;
    syncCtrl.subscribeHud((snap) => {
      if (completed) {
        hudStatesAfterComplete.push(snap.state);
      }
    });
    syncCtrl.onComplete(() => {
      completed = true;
    });
    syncCtrl.start();
    expect(completed).toBe(true);
    expect(hudStatesAfterComplete).toEqual([]);
    syncCtrl.dispose();
  });
});
