import { describe, expect, it } from 'vitest';
import {
  memoflowGameDef,
  type MemoflowParams,
} from '../../src/config/gameConfigs/memoflow.ts';
import {
  ExerciseState,
  SoundService,
  createManualClock,
  type ExerciseRunResult,
} from '../../src/engine/index.ts';
import {
  MemoflowController,
  generateMemoflowTrial,
} from '../../src/games/memoflow/index.ts';
import {
  createMockCanvas2dContext,
  createSeededRng,
  getTypedExerciseConfig,
} from './testHelpers.ts';

describe('Memoflow (groupId 17 / 217, 117, 317)', () => {
  it('supports all 10 levels (1-back..7-back) with colorblind-safe distinct symbols', () => {
    expect(memoflowGameDef.levels).toHaveLength(10);
    expect(memoflowGameDef.meta.accessibility.UsesColors).toBe(false);

    const rng = createSeededRng(1701);
    for (let d = 0; d < memoflowGameDef.levels.length; d++) {
      const p = memoflowGameDef.levels[d].params;
      const history: number[] = [];
      for (let i = 0; i < p.nBack; i++) {
        const priming = generateMemoflowTrial(p, history, rng);
        expect(priming.isPriming).toBe(true);
        history.push(priming.card.id);
      }
      const trial = generateMemoflowTrial(p, history, rng);
      expect(trial.isPriming).toBe(false);
      expect(trial.nBack).toBe(p.nBack);
      expect(trial.targetCardId).toBe(history[history.length - p.nBack]);
      expect(trial.isMatch).toBe(trial.card.id === trial.targetCardId);
    }
  });

  it('runs nBack priming steps on start and resets buffer on nBack level transitions', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<MemoflowParams>(17, 'medium');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const ctrl = new MemoflowController(
      { ...config, warmUpRounds: 0 },
      'hu',
      sound,
      { startDifficulty: 1 }, // d=1: nBack=1, goodRuns=4 -> d=2 has nBack=2
      clock,
      createSeededRng(1702),
    );

    ctrl.start();
    // d=1 -> nBack=1 priming step
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.MEMORIZE_STEP);
    expect(ctrl.getRoundSnapshot().trial.isPriming).toBe(true);
    expect(ctrl.getRoundSnapshot().activeNBack).toBe(1);

    // Advance past priming step
    const spec1 = config.levels[1];
    clock.advanceBy(spec1.params.stimulusDurationMs + spec1.params.isiMs);
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.INPUT);
    expect(ctrl.getRoundSnapshot().trial.isPriming).toBe(false);

    // Answer 4 consecutive rounds correctly to level up from d=1 (nBack=1) -> d=2 (nBack=2)
    for (let r = 0; r < 4; r++) {
      const snap = ctrl.getRoundSnapshot();
      ctrl.handleInput({
        type: 'keydown',
        key: snap.trial.isMatch ? 'm' : 'n',
        code: snap.trial.isMatch ? 'KeyM' : 'KeyN',
        repeat: false,
        timestampMs: clock.now(),
      });
      clock.advanceBy(320);
    }

    // Should now be at d=2 (nBack=2) and reset into 2 priming steps!
    expect(ctrl.getSnapshot().currentDifficulty).toBe(2);
    expect(ctrl.getRoundSnapshot().activeNBack).toBe(2);
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.MEMORIZE_STEP);
    expect(ctrl.getRoundSnapshot().historyLength).toBe(1);

    const spec2 = config.levels[2];
    clock.advanceBy(spec2.params.stimulusDurationMs + spec2.params.isiMs);
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.MEMORIZE_STEP);
    expect(ctrl.getRoundSnapshot().historyLength).toBe(2);

    clock.advanceBy(spec2.params.stimulusDurationMs + spec2.params.isiMs);
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.INPUT);
    expect(ctrl.getRoundSnapshot().trial.isPriming).toBe(false);

    ctrl.dispose();
    expect(clock.pendingCount()).toBe(0);
  });

  it('hides stimulus on time in Easy/Practice/mercy rounds without premature timeout failure', () => {
    const clock = createManualClock(0);
    const easyConfig = getTypedExerciseConfig<MemoflowParams>(17, 'easy');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const ctrl = new MemoflowController(
      { ...easyConfig, warmUpRounds: 0 },
      'en',
      sound,
      { startDifficulty: 0 },
      clock,
      createSeededRng(1703),
    );

    ctrl.start();
    const stimMs = Math.round(
      easyConfig.levels[0].params.stimulusDurationMs /
        easyConfig.animationSpeedFactor,
    );
    const isiMs = Math.round(
      easyConfig.levels[0].params.isiMs / easyConfig.animationSpeedFactor,
    );

    // Advance priming step
    clock.advanceBy(stimMs + isiMs);
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.INPUT);
    expect(ctrl.getRoundSnapshot().stimulusVisible).toBe(true);

    // Advance past stimulusDurationMs -> card hides, state stays INPUT (no premature timeout failure!)
    clock.advanceBy(stimMs + 50);
    expect(ctrl.getRoundSnapshot().stimulusVisible).toBe(false);
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.INPUT);

    // Even after a long delay in Easy mode, player can still submit
    clock.advanceBy(5000);
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.INPUT);

    const snap = ctrl.getRoundSnapshot();
    const btnRect = snap.trial.isMatch
      ? snap.layout.matchRect
      : snap.layout.noMatchRect;
    ctrl.handleInput({
      type: 'pointerdown',
      x: btnRect.x + btnRect.width / 2,
      y: btnRect.y + btnRect.height / 2,
      pointerId: 1,
      button: 0,
      timestampMs: clock.now(),
    });
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.CORRECT_ANSWER);

    ctrl.dispose();
    expect(clock.pendingCount()).toBe(0);
  });

  it('records signal-detection customMetrics, supports keyboard shortcuts, and handles null ctx', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<MemoflowParams>(17, 'medium');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const ctrl = new MemoflowController(
      { ...config, warmUpRounds: 0 },
      'hu',
      sound,
      { startDifficulty: 0 },
      clock,
      createSeededRng(1704),
    );

    const results: ExerciseRunResult[] = [];
    ctrl.onComplete((res) => results.push(res));

    ctrl.start();
    expect(() =>
      ctrl.render(
        null as unknown as CanvasRenderingContext2D,
        { width: 360, height: 480, dpr: 1 },
      ),
    ).not.toThrow();

    // Priming step
    clock.advanceBy(2000);
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.INPUT);

    const { ctx, drawnTexts } = createMockCanvas2dContext();
    ctrl.render(ctx, { width: 360, height: 480, dpr: 1 });
    expect(drawnTexts).toContain('Egyezik');
    expect(drawnTexts).toContain('Nem egyezik');

    // Correct response via ArrowLeft/ArrowRight
    const t1 = ctrl.getRoundSnapshot().trial;
    ctrl.handleInput({
      type: 'keydown',
      key: t1.isMatch ? 'ArrowLeft' : 'ArrowRight',
      code: t1.isMatch ? 'ArrowLeft' : 'ArrowRight',
      repeat: false,
      timestampMs: clock.now(),
    });
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.CORRECT_ANSWER);

    clock.advanceBy(320);
    // Timed non-mercy round (levelState is SAME after 1st round? Wait: NEW stays NEW until level changes, so advance until SAME or test abort metrics)
    ctrl.abort();
    expect(results).toHaveLength(1);
    expect(results[0].customMetrics).toBeDefined();
    expect(
      (results[0].customMetrics?.hits ?? 0) +
        (results[0].customMetrics?.correctRejections ?? 0),
    ).toBe(1);
    expect(results[0].customMetrics?.nBack).toBe(1);

    ctrl.dispose();
    expect(clock.pendingCount()).toBe(0);
  });
});
