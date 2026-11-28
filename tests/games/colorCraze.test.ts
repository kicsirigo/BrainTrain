import { describe, expect, it } from 'vitest';
import {
  colorCrazeGameDef,
  type ColorCrazeParams,
} from '../../src/config/gameConfigs/colorCraze.ts';
import {
  ExerciseState,
  SoundService,
  createManualClock,
} from '../../src/engine/index.ts';
import {
  ColorCrazeController,
  generateColorCrazeRound,
  isColorCrazeCardValid,
} from '../../src/games/colorCraze/index.ts';
import {
  createMockCanvas2dContext,
  createSeededRng,
  getTypedExerciseConfig,
} from './testHelpers.ts';

describe('ColorCraze (groupId 23 / 223, 123, 323)', () => {
  it('guarantees exactly 1 unique valid target card across all 12 levels including NOT rounds', () => {
    expect(colorCrazeGameDef.meta.accessibility.UsesColors).toBe(true);
    expect(colorCrazeGameDef.levels).toHaveLength(12);
    const rng = createSeededRng(2301);

    for (let d = 0; d < colorCrazeGameDef.levels.length; d++) {
      const p = colorCrazeGameDef.levels[d].params;
      for (const rule of ['COLOR', 'SYMBOL'] as const) {
        for (const isNegated of [false, true]) {
          const round = generateColorCrazeRound(p, rng, {
            activeRule: rule,
            isNegated,
          });
          expect(round.cards).toHaveLength(p.numCards);
          const validIndices = round.cards
            .map((card, idx) =>
              isColorCrazeCardValid(card, round.reference, rule, isNegated)
                ? idx
                : -1,
            )
            .filter((idx) => idx >= 0);

          expect(validIndices).toEqual([round.correctIndex]);
        }
      }
    }
  });

  it('renders NEM/NOT negation cue, localized Stroop words, and colorblind badges', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<ColorCrazeParams>(23, 'hard');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });

    const ctrlHu = new ColorCrazeController(
      { ...config, warmUpRounds: 0 },
      'hu',
      sound,
      { startDifficulty: 11, colorblind: true },
      clock,
      createSeededRng(2302),
    );
    ctrlHu.start();

    // Advance until we observe at least one negated round or check rendering directly
    let sawNegated = false;
    for (let r = 0; r < 12; r++) {
      const snap = ctrlHu.getRoundSnapshot();
      if (snap.round.isNegated) {
        sawNegated = true;
        const { ctx, drawnTexts } = createMockCanvas2dContext();
        ctrlHu.render(ctx, { width: 360, height: 480, dpr: 1 });
        expect(drawnTexts).toContain('NEM');
        expect(drawnTexts.some((t) => t.startsWith('['))).toBe(true);
        break;
      }
      const keyForIdx = (i: number) =>
        i < 9 ? String(i + 1) : i === 9 ? '0' : i === 10 ? 'a' : 'b';
      ctrlHu.handleInput({
        type: 'keydown',
        key: keyForIdx(snap.round.correctIndex),
        code: 'Digit1',
        repeat: false,
        timestampMs: clock.now(),
      });
      clock.advanceBy(350);
    }
    expect(sawNegated).toBe(true);

    ctrlHu.dispose();
    expect(clock.pendingCount()).toBe(0);
  });

  it('handles pointer & keyboard 1..9/0/a/b selection and null ctx safely', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<ColorCrazeParams>(23, 'hard');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const ctrl = new ColorCrazeController(
      { ...config, warmUpRounds: 0 },
      'en',
      sound,
      { startDifficulty: 11 }, // 12 cards
      clock,
      createSeededRng(2303),
    );
    ctrl.start();

    expect(() =>
      ctrl.render(
        null as unknown as CanvasRenderingContext2D,
        { width: 360, height: 480, dpr: 1 },
      ),
    ).not.toThrow();

    const r1 = ctrl.getRoundSnapshot();
    const targetRect = r1.layout.cardRects[r1.round.correctIndex];
    ctrl.handleInput({
      type: 'pointerdown',
      x: targetRect.x + targetRect.width / 2,
      y: targetRect.y + targetRect.height / 2,
      pointerId: 1,
      button: 0,
      timestampMs: clock.now(),
    });
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.CORRECT_ANSWER);
    expect(ctrl.getSnapshot().correctRounds).toBe(1);

    clock.advanceBy(350);
    const r2 = ctrl.getRoundSnapshot();
    const wrongIdx = (r2.round.correctIndex + 1) % r2.round.cards.length;
    const keyForIdx = (i: number) =>
      i < 9 ? String(i + 1) : i === 9 ? '0' : i === 10 ? 'a' : 'b';
    ctrl.handleInput({
      type: 'keydown',
      key: keyForIdx(wrongIdx),
      code: 'Digit1',
      repeat: false,
      timestampMs: clock.now(),
    });
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.WRONG_ANSWER);

    ctrl.dispose();
    expect(clock.pendingCount()).toBe(0);
  });
});
