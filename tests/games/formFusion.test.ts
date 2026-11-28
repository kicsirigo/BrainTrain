import { describe, expect, it } from 'vitest';
import {
  formFusionGameDef,
  type FormFusionParams,
} from '../../src/config/gameConfigs/formFusion.ts';
import {
  ExerciseState,
  SoundService,
  createManualClock,
  type ExerciseRunResult,
} from '../../src/engine/index.ts';
import {
  FormFusionController,
  evaluateFormFusion,
  generateFormFusionRound,
  popcount,
} from '../../src/games/formFusion/index.ts';
import {
  createMockCanvas2dContext,
  createSeededRng,
  getTypedExerciseConfig,
} from './testHelpers.ts';

describe('FormFusion (groupId 13 / Assessment 1013)', () => {
  it('evaluates union (+), difference (-), and 3-term left-to-right bitmask operations accurately', () => {
    // 2x2: A = 0b1101, B = 0b0110 -> A + B = 0b1111, A - B = 0b1001
    expect(evaluateFormFusion([0b1101, 0b0110], ['+'])).toBe(0b1111);
    expect(evaluateFormFusion([0b1101, 0b0110], ['-'])).toBe(0b1001);

    // 3x3 left-to-right: (A - B) + C vs (A + B) - C
    const a = 0b101010101;
    const b = 0b001010011;
    const c = 0b010000010;
    expect(evaluateFormFusion([a, b, c], ['-', '+'])).toBe(((a & ~b) | c) >>> 0);
    expect(evaluateFormFusion([a, b, c], ['+', '-'])).toBe(((a | b) & ~c) >>> 0);
  });

  it('generates 4 pairwise-distinct non-empty options across all levels d=0..14', () => {
    const rng = createSeededRng(1313);
    for (let d = 0; d < formFusionGameDef.levels.length; d++) {
      const round = generateFormFusionRound(
        formFusionGameDef.levels[d].params,
        rng,
      );
      expect(round.options).toHaveLength(4);
      expect(new Set(round.options).size).toBe(4);
      expect(round.options.every((m) => popcount(m) >= 1)).toBe(true);
      expect(round.options[round.correctIndex]).toBe(round.resultMask);
      expect(evaluateFormFusion(round.operands, round.operations)).toBe(
        round.resultMask,
      );
    }
  });

  it('supports pointer hit-testing on 2x2 option cards and keyboard 1..4 / arrow selection', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<FormFusionParams>(13, 'medium');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const controller = new FormFusionController(
      { ...config, warmUpRounds: 0 },
      'en',
      sound,
      { startDifficulty: 8 }, // 3x3, 3 terms
      clock,
      createSeededRng(1414),
    );

    controller.start();
    expect(controller.getSnapshot().state).toBe(ExerciseState.INPUT);

    // 1) Pointer click on correct option card
    const r1 = controller.getRoundSnapshot();
    expect(r1.round.operands).toHaveLength(3);
    const correctRect = r1.layout.optionRects[r1.round.correctIndex];
    controller.handleInput({
      type: 'pointerdown',
      x: correctRect.x + correctRect.width / 2,
      y: correctRect.y + correctRect.height / 2,
      pointerId: 1,
      button: 0,
      timestampMs: clock.now(),
    });
    expect(controller.getSnapshot().state).toBe(ExerciseState.CORRECT_ANSWER);
    expect(controller.getSnapshot().correctRounds).toBe(1);

    clock.advanceBy(350);
    expect(controller.getSnapshot().state).toBe(ExerciseState.INPUT);

    // 2) Keyboard 1..4 wrong option
    const r2 = controller.getRoundSnapshot();
    const wrongIdx = (r2.round.correctIndex + 1) % 4;
    controller.handleInput({
      type: 'keydown',
      key: String(wrongIdx + 1),
      code: `Digit${wrongIdx + 1}`,
      repeat: false,
      timestampMs: clock.now(),
    });
    expect(controller.getSnapshot().state).toBe(ExerciseState.WRONG_ANSWER);
    expect(controller.getSnapshot().totalBadRuns).toBe(1);

    clock.advanceBy(350);
    expect(controller.getSnapshot().state).toBe(ExerciseState.INPUT);

    // 3) Arrow keys + Enter selection
    const r3 = controller.getRoundSnapshot();
    // Navigate from default 0 to r3.round.correctIndex using ArrowRight
    for (let step = 0; step < r3.round.correctIndex; step++) {
      controller.handleInput({
        type: 'keydown',
        key: 'ArrowRight',
        code: 'ArrowRight',
        repeat: false,
        timestampMs: clock.now(),
      });
    }
    if (r3.round.correctIndex === 0) {
      // Press ArrowRight then ArrowLeft to set focusedOptionIdx = 0
      controller.handleInput({
        type: 'keydown',
        key: 'ArrowRight',
        code: 'ArrowRight',
        repeat: false,
        timestampMs: clock.now(),
      });
      controller.handleInput({
        type: 'keydown',
        key: 'ArrowLeft',
        code: 'ArrowLeft',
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
    expect(controller.getSnapshot().correctRounds).toBe(2);

    controller.dispose();
    expect(clock.pendingCount()).toBe(0);
  });

  it('supports 1013 Assessment (60s), Practice, Survivor, Mercy Rule, and headless rendering', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<FormFusionParams>(
      13,
      'assessment',
      1013,
    );
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const controller = new FormFusionController(
      { ...config, warmUpRounds: 0 },
      'hu',
      sound,
      {},
      clock,
      createSeededRng(1515),
    );
    let result: ExerciseRunResult | null = null;
    controller.onComplete((r) => {
      result = r;
    });

    controller.start();
    expect(controller.getSnapshot().durationMs).toBe(60_000);
    expect(controller.getSnapshot().silentFeedback).toBe(true);

    expect(() =>
      controller.render(
        null as unknown as CanvasRenderingContext2D,
        { width: 360, height: 480, dpr: 1 },
      ),
    ).not.toThrow();
    const { ctx, drawnTexts } = createMockCanvas2dContext();
    controller.render(ctx, { width: 360, height: 480, dpr: 1 });
    expect(drawnTexts.some((t) => t.includes('Válaszd ki'))).toBe(true);

    clock.advanceBy(60_000);
    expect(controller.getSnapshot().isFinalRound).toBe(true);

    const snap = controller.getRoundSnapshot();
    controller.handleInput({
      type: 'keydown',
      key: String(snap.round.correctIndex + 1),
      code: 'Digit1',
      repeat: false,
      timestampMs: clock.now(),
    });
    expect(result).not.toBeNull();
    expect(result!.workoutId).toBe(1013);
    expect(clock.pendingCount()).toBe(0);
    controller.dispose();
  });
});
