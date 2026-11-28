import { describe, expect, it } from 'vitest';
import {
  quickSwitchGameDef,
  type QuickSwitchParams,
} from '../../src/config/gameConfigs/quickSwitch.ts';
import {
  ExerciseState,
  SoundService,
  createManualClock,
  type ExerciseRunResult,
} from '../../src/engine/index.ts';
import {
  QuickSwitchController,
  computeQuickSwitchAssessmentScore,
  generateQuickSwitchRound,
  getQuickSwitchCellRect,
} from '../../src/games/quickSwitch/index.ts';
import {
  createMockCanvas2dContext,
  createSeededRng,
  getTypedExerciseConfig,
} from './testHelpers.ts';

describe('QuickSwitch (groupId 32 / Assessment 1132)', () => {
  it('generates valid cyclic rules across all 20 levels (5x6 vs 5x9, 1..7 rules)', () => {
    const rng = createSeededRng(3201);
    for (let d = 0; d < quickSwitchGameDef.levels.length; d++) {
      const params = quickSwitchGameDef.levels[d].params;
      const round = generateQuickSwitchRound(params, rng);
      expect(round.gridRows).toBe(5);
      expect(round.gridCols).toBe(d < 10 ? 6 : 9);
      expect(round.targets).toHaveLength(params.numTargets);
      expect(round.cellToTargetIndex.size).toBe(params.numTargets);
      for (let i = 0; i < round.targets.length; i++) {
        expect(round.targets[i].rule).toBe(
          params.ruleCycle[i % params.ruleCycle.length],
        );
      }
    }
  });

  it('completes 7-rule trail via pointer taps and handles wrong taps per mode', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<QuickSwitchParams>(32, 'hard');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const controller = new QuickSwitchController(
      { ...config, warmUpRounds: 0 },
      'hu',
      sound,
      { startDifficulty: 19 }, // 7 rules, 5x9, 20 targets
      clock,
      createSeededRng(3202),
    );

    controller.start();
    const snap0 = controller.getRoundSnapshot();
    expect(snap0.round.ruleCycle).toHaveLength(7);
    expect(snap0.round.targets).toHaveLength(20);

    // Tap all 20 targets sequentially
    for (let i = 0; i < snap0.round.targets.length; i++) {
      const target = snap0.round.targets[i];
      const rect = getQuickSwitchCellRect(snap0.layout, target.row, target.col);
      controller.handleInput({
        type: 'pointerdown',
        x: rect.x + rect.width / 2,
        y: rect.y + rect.height / 2,
        pointerId: 1,
        button: 0,
        timestampMs: clock.now(),
      });
      if (i < snap0.round.targets.length - 1) {
        expect(controller.getSnapshot().state).toBe(ExerciseState.CORRECT_STEP);
      }
    }

    expect(controller.getSnapshot().state).toBe(ExerciseState.CORRECT_ANSWER);
    expect(controller.getSnapshot().correctRounds).toBe(1);

    clock.advanceBy(320);
    expect(controller.getSnapshot().state).toBe(ExerciseState.INPUT);

    // Wrong tap in Normal mode fails round
    const snap1 = controller.getRoundSnapshot();
    const wrongTarget = snap1.round.targets[3];
    const wrongRect = getQuickSwitchCellRect(
      snap1.layout,
      wrongTarget.row,
      wrongTarget.col,
    );
    controller.handleInput({
      type: 'pointerdown',
      x: wrongRect.x + wrongRect.width / 2,
      y: wrongRect.y + wrongRect.height / 2,
      pointerId: 1,
      button: 0,
      timestampMs: clock.now(),
    });
    expect(controller.getSnapshot().state).toBe(ExerciseState.WRONG_ANSWER);

    controller.dispose();
    expect(clock.pendingCount()).toBe(0);
  });

  it('executes 1132 4-stage TMT assessment with exact Blueprint formula and abort=0 guard', () => {
    expect(computeQuickSwitchAssessmentScore(12_000, 32_000, 1, 2, true)).toBe(
      237,
    );
    expect(computeQuickSwitchAssessmentScore(10_000, 20_000, 0, 0, false)).toBe(
      0,
    );
    expect(computeQuickSwitchAssessmentScore(0, 300_000, 5, 5, true)).toBe(0);

    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<QuickSwitchParams>(
      32,
      'assessment',
      1132,
    );
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const controller = new QuickSwitchController(
      config,
      'en',
      sound,
      {},
      clock,
      createSeededRng(3203),
    );
    let result: ExerciseRunResult | null = null;
    controller.onComplete((r) => {
      result = r;
    });

    controller.start();
    expect(controller.getRoundSnapshot().assessmentStage).toBe(0); // Practice_A
    expect(controller.getSnapshot().silentFeedback).toBe(false);

    // Stage 0: Practice_A (6 targets, unscored)
    const st0 = controller.getRoundSnapshot();
    expect(st0.round.targets).toHaveLength(6);
    for (const t of st0.round.targets) {
      const rect = getQuickSwitchCellRect(st0.layout, t.row, t.col);
      controller.handleInput({
        type: 'pointerdown',
        x: rect.x + rect.width / 2,
        y: rect.y + rect.height / 2,
        pointerId: 1,
        button: 0,
        timestampMs: clock.now(),
      });
    }
    expect(controller.getSnapshot().totalRounds).toBe(0);
    clock.advanceBy(250);

    // Stage 1: Test_1 TMT-A (12 targets, 15s active time, 1 wrong tap)
    expect(controller.getRoundSnapshot().assessmentStage).toBe(1);
    expect(controller.getSnapshot().silentFeedback).toBe(true);
    const st1 = controller.getRoundSnapshot();
    expect(st1.round.targets).toHaveLength(12);
    // 1 wrong tap
    const wrong1Rect = getQuickSwitchCellRect(
      st1.layout,
      st1.round.targets[5].row,
      st1.round.targets[5].col,
    );
    controller.handleInput({
      type: 'pointerdown',
      x: wrong1Rect.x + wrong1Rect.width / 2,
      y: wrong1Rect.y + wrong1Rect.height / 2,
      pointerId: 1,
      button: 0,
      timestampMs: clock.now(),
    });
    clock.advanceBy(15_000);
    for (const t of st1.round.targets) {
      const rect = getQuickSwitchCellRect(st1.layout, t.row, t.col);
      controller.handleInput({
        type: 'pointerdown',
        x: rect.x + rect.width / 2,
        y: rect.y + rect.height / 2,
        pointerId: 1,
        button: 0,
        timestampMs: clock.now(),
      });
    }
    clock.advanceBy(200);

    // Stage 2: Practice_B (6 alternating Number/Letter targets, unscored)
    expect(controller.getRoundSnapshot().assessmentStage).toBe(2);
    expect(controller.getSnapshot().silentFeedback).toBe(false);
    const st2 = controller.getRoundSnapshot();
    expect(st2.round.ruleCycle).toEqual(['Number', 'Letter']);
    for (const t of st2.round.targets) {
      const rect = getQuickSwitchCellRect(st2.layout, t.row, t.col);
      controller.handleInput({
        type: 'pointerdown',
        x: rect.x + rect.width / 2,
        y: rect.y + rect.height / 2,
        pointerId: 1,
        button: 0,
        timestampMs: clock.now(),
      });
    }
    clock.advanceBy(250);

    // Stage 3: Test_3 TMT-B (12 targets, 35s active time including past 22s, 2 wrong taps)
    expect(controller.getRoundSnapshot().assessmentStage).toBe(3);
    expect(controller.getSnapshot().silentFeedback).toBe(true);
    const st3 = controller.getRoundSnapshot();
    for (let w = 0; w < 2; w++) {
      const wrong3Rect = getQuickSwitchCellRect(
        st3.layout,
        st3.round.targets[4 + w].row,
        st3.round.targets[4 + w].col,
      );
      controller.handleInput({
        type: 'pointerdown',
        x: wrong3Rect.x + wrong3Rect.width / 2,
        y: wrong3Rect.y + wrong3Rect.height / 2,
        pointerId: 1,
        button: 0,
        timestampMs: clock.now(),
      });
    }
    clock.advanceBy(35_000);
    for (const t of st3.round.targets) {
      const rect = getQuickSwitchCellRect(st3.layout, t.row, t.col);
      controller.handleInput({
        type: 'pointerdown',
        x: rect.x + rect.width / 2,
        y: rect.y + rect.height / 2,
        pointerId: 1,
        button: 0,
        timestampMs: clock.now(),
      });
    }

    // Score = trunc(260 - (35 - 15) - (1 + 2)) = 237
    expect(result).not.toBeNull();
    expect(result!.workoutId).toBe(1132);
    expect(result!.score).toBe(237);
    expect(result!.customMetrics?.tmtASec).toBe(15);
    expect(result!.customMetrics?.tmtBSec).toBe(35);
    expect(result!.customMetrics?.wrong1).toBe(1);
    expect(result!.customMetrics?.wrong3).toBe(2);
    expect(clock.pendingCount()).toBe(0);
    controller.dispose();

    // Early abort sets score = 0
    const clock2 = createManualClock(0);
    const c2 = new QuickSwitchController(config, 'hu', sound, {}, clock2);
    let abortedResult: ExerciseRunResult | null = null;
    c2.onComplete((r) => {
      abortedResult = r;
    });
    c2.start();
    c2.abort();
    expect(abortedResult!.score).toBe(0);
    c2.dispose();
  });

  it('supports bilingual rendering, keyboard navigation, and headless null-ctx safety', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<QuickSwitchParams>(32, 'easy');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const controller = new QuickSwitchController(
      config,
      'hu',
      sound,
      {},
      clock,
      createSeededRng(3204),
    );
    controller.start();

    expect(() =>
      controller.render(
        null as unknown as CanvasRenderingContext2D,
        { width: 360, height: 480, dpr: 1 },
      ),
    ).not.toThrow();

    const { ctx, drawnTexts } = createMockCanvas2dContext();
    controller.render(ctx, { width: 360, height: 480, dpr: 1 });
    expect(drawnTexts.some((t) => t.includes('Következő szabály:'))).toBe(true);

    // Navigate via arrow keys to target 0
    const target0 = controller.getRoundSnapshot().round.targets[0];
    for (let r = 0; r < target0.row; r++) {
      controller.handleInput({
        type: 'keydown',
        key: 'ArrowDown',
        code: 'ArrowDown',
        repeat: false,
        timestampMs: clock.now(),
      });
    }
    for (let c = 0; c < target0.col; c++) {
      controller.handleInput({
        type: 'keydown',
        key: 'ArrowRight',
        code: 'ArrowRight',
        repeat: false,
        timestampMs: clock.now(),
      });
    }
    controller.handleInput({
      type: 'keydown',
      key: 'Enter',
      code: 'Enter',
      repeat: false,
      timestampMs: clock.now(),
    });
    expect(controller.getRoundSnapshot().nextStep).toBe(1);

    controller.dispose();
    expect(clock.pendingCount()).toBe(0);
  });
});
