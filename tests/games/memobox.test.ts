import { describe, expect, it } from 'vitest';
import {
  memoboxGameDef,
  type MemoboxParams,
} from '../../src/config/gameConfigs/memobox.ts';
import {
  ExerciseState,
  SoundService,
  createManualClock,
} from '../../src/engine/index.ts';
import {
  MemoboxController,
  applyMemoboxStep,
  formatMemoboxCountLabel,
  formatMemoboxQuestion,
  generateMemoboxRound,
  type MemoboxBoxState,
} from '../../src/games/memobox/index.ts';
import {
  createMockCanvas2dContext,
  createSeededRng,
  getTypedExerciseConfig,
} from './testHelpers.ts';

describe('Memobox (groupId 1 / 201, 101, 301)', () => {
  it('enforces [0.6, 0.9] thresholds and causal non-negative box inventories across all 21 levels', () => {
    expect(memoboxGameDef.meta.accuracyThresholds).toEqual([0.6, 0.9]);
    expect(memoboxGameDef.levels).toHaveLength(21);

    const rng = createSeededRng(101);
    for (let d = 0; d < memoboxGameDef.levels.length; d++) {
      const p = memoboxGameDef.levels[d].params;
      const round = generateMemoboxRound(p, rng);

      const inCount = round.steps.filter((s) => s.type === 'in').length;
      const outCount = round.steps.filter((s) => s.type === 'out').length;
      const swapItemCount = round.steps.filter(
        (s) => s.type === 'swapItem',
      ).length;
      const boxSwapCount = round.steps.filter(
        (s) => s.type === 'boxSwap',
      ).length;

      expect(inCount).toBe(p.inSteps);
      expect(outCount).toBe(p.outSteps);
      expect(swapItemCount).toBe(p.swapSteps);
      expect(boxSwapCount).toBe(p.boxSwap);
      expect(round.questions).toHaveLength(p.numQuestions);

      // Replay steps and verify conservation & non-negative counts
      const sim: MemoboxBoxState[] = Array.from(
        { length: round.numBoxes },
        (_, id) => ({ boxId: id, items: [] }),
      );
      let runningTotal = 0;
      for (const step of round.steps) {
        if (step.type === 'in') {
          runningTotal += 1;
        } else if (step.type === 'out') {
          const box = sim.find((b) => b.boxId === step.boxId)!;
          expect(box.items.length).toBeGreaterThanOrEqual(1);
          runningTotal -= 1;
        } else if (step.type === 'swapItem') {
          const from = sim.find((b) => b.boxId === step.fromBoxId)!;
          expect(from.items.length).toBeGreaterThanOrEqual(1);
        }
        applyMemoboxStep(sim, step);
        const sum = sim.reduce((acc, b) => acc + b.items.length, 0);
        expect(sum).toBe(runningTotal);
      }
      expect(runningTotal).toBe(p.inSteps - p.outSteps);
    }
  });

  it('formats Hungarian singular vs English plural grammar accurately', () => {
    expect(formatMemoboxQuestion('hu', 'red', 'circle', 2)).toBe(
      'Hány piros kör van a(z) 2. dobozban?',
    );
    expect(formatMemoboxQuestion('hu', 'blue', 'triangle', 2)).toBe(
      'Hány kék háromszög van a(z) 2. dobozban?',
    );
    expect(formatMemoboxCountLabel('hu', 0, 'red', 'circle')).toBe(
      '0 piros kör',
    );
    expect(formatMemoboxCountLabel('hu', 1, 'blue', 'triangle')).toBe(
      '1 kék háromszög',
    );
    expect(formatMemoboxCountLabel('hu', 3, 'blue', 'triangle')).toBe(
      '3 kék háromszög',
    );

    expect(formatMemoboxQuestion('en', 'blue', 'triangle', 2)).toBe(
      'How many blue triangles are in Box 2?',
    );
    expect(formatMemoboxCountLabel('en', 0, 'red', 'circle')).toBe(
      '0 red circles',
    );
    expect(formatMemoboxCountLabel('en', 1, 'blue', 'triangle')).toBe(
      '1 blue triangle',
    );
    expect(formatMemoboxCountLabel('en', 3, 'blue', 'triangle')).toBe(
      '3 blue triangles',
    );
  });

  it('requires both Q1 and Q2 correct at d>=12 and advances MEMORIZE_STEP in Practice via update(dtMs)', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<MemoboxParams>(1, 'hard');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const controller = new MemoboxController(
      { ...config, warmUpRounds: 0 },
      'hu',
      sound,
      { startDifficulty: 14 }, // numQuestions = 2
      clock,
      createSeededRng(102),
    );

    controller.start();
    expect(controller.getSnapshot().state).toBe(ExerciseState.MEMORIZE_STEP);

    // Advance memorize steps via clock
    const r1 = controller.getRoundSnapshot();
    const stepMs = Math.max(
      180,
      Math.round(r1.round.stepDurationMs / controller.getSnapshot().multiplier || r1.round.stepDurationMs),
    );
    for (let s = 0; s < r1.round.steps.length + 2; s++) {
      if (controller.getSnapshot().state === ExerciseState.INPUT) break;
      clock.advanceBy(stepMs);
    }
    expect(controller.getSnapshot().state).toBe(ExerciseState.INPUT);
    expect(controller.getRoundSnapshot().round.questions).toHaveLength(2);

    // Answer Q1 correctly -> CORRECT_STEP, Q2 -> CORRECT_ANSWER
    const q1 = controller.getRoundSnapshot().round.questions[0];
    controller.handleInput({
      type: 'keydown',
      key: String(q1.expectedCount),
      code: `Digit${q1.expectedCount}`,
      repeat: false,
      timestampMs: clock.now(),
    });
    expect(controller.getSnapshot().state).toBe(ExerciseState.CORRECT_STEP);
    expect(controller.getRoundSnapshot().questionIdx).toBe(1);

    const q2 = controller.getRoundSnapshot().round.questions[1];
    const btnRect = controller.getRoundSnapshot().layout.buttonRects[q2.expectedCount];
    controller.handleInput({
      type: 'pointerdown',
      x: btnRect.x + btnRect.width / 2,
      y: btnRect.y + btnRect.height / 2,
      pointerId: 1,
      button: 0,
      timestampMs: clock.now(),
    });
    expect(controller.getSnapshot().state).toBe(ExerciseState.CORRECT_ANSWER);
    expect(controller.getSnapshot().correctRounds).toBe(1);

    controller.dispose();
    expect(clock.pendingCount()).toBe(0);

    // Practice mode: MEMORIZE_STEP driven purely by update(dtMs) never hangs!
    const pClock = createManualClock(0);
    const pCtrl = new MemoboxController(
      config,
      'en',
      sound,
      { modeOverride: 'practice', startDifficulty: 2 },
      pClock,
      createSeededRng(103),
    );
    pCtrl.start();
    expect(pCtrl.getSnapshot().mode).toBe('practice');
    expect(pCtrl.getSnapshot().state).toBe(ExerciseState.MEMORIZE_STEP);
    for (let i = 0; i < 30; i++) {
      if (pCtrl.getSnapshot().state === ExerciseState.INPUT) break;
      pCtrl.update(500);
    }
    expect(pCtrl.getSnapshot().state).toBe(ExerciseState.INPUT);
    pCtrl.dispose();
    expect(pClock.pendingCount()).toBe(0);
  });

  it('renders localized question text and handles null ctx safely', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<MemoboxParams>(1, 'medium');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const controller = new MemoboxController(
      { ...config, warmUpRounds: 0 },
      'hu',
      sound,
      { startDifficulty: 2 },
      clock,
      createSeededRng(104),
    );
    controller.start();
    expect(() =>
      controller.render(
        null as unknown as CanvasRenderingContext2D,
        { width: 360, height: 480, dpr: 1 },
      ),
    ).not.toThrow();

    for (let i = 0; i < 20; i++) {
      if (controller.getSnapshot().state === ExerciseState.INPUT) break;
      controller.update(500);
    }
    const { ctx, drawnTexts } = createMockCanvas2dContext();
    controller.render(ctx, { width: 360, height: 480, dpr: 1 });
    expect(drawnTexts.some((t) => t.includes('dobozban?'))).toBe(true);

    controller.dispose();
    expect(clock.pendingCount()).toBe(0);
  });
});
