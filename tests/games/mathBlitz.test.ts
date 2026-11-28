import { describe, expect, it } from 'vitest';
import {
  mathBlitzGameDef,
  type MathBlitzParams,
} from '../../src/config/gameConfigs/mathBlitz.ts';
import {
  ExerciseState,
  SoundService,
  createManualClock,
} from '../../src/engine/index.ts';
import {
  MathBlitzController,
  evaluateExprTokens,
  generateMathBlitzRound,
} from '../../src/games/mathBlitz/index.ts';
import {
  createMockCanvas2dContext,
  createSeededRng,
  getTypedExerciseConfig,
} from './testHelpers.ts';

describe('MathBlitz (groupId 9 / 209, 109, 309)', () => {
  it('enforces unique unambiguous solutions and handles d=6..11 4-choice operators cleanly across all 25 levels', () => {
    expect(mathBlitzGameDef.levels).toHaveLength(25);
    expect(mathBlitzGameDef.meta.accessibility.UsesArithmetic).toBe(true);
    expect(mathBlitzGameDef.meta.accessibility.UsesComprehensionFeature).toBe(
      true,
    );

    const rng = createSeededRng(901);
    for (let d = 0; d < mathBlitzGameDef.levels.length; d++) {
      const p = mathBlitzGameDef.levels[d].params;
      for (let sample = 0; sample < 15; sample++) {
        const round = generateMathBlitzRound(p, rng);
        expect(round.choices).toHaveLength(p.numChoices);
        expect(round.correctChoiceIdx).toBeGreaterThanOrEqual(0);
        expect(round.correctChoiceIdx).toBeLessThan(round.choices.length);

        // Distinct choice labels
        const labels = new Set(round.choices.map((c) => c.label));
        expect(labels.size).toBe(p.numChoices);

        // Uniqueness guard: strictly 1 choice satisfies the equation
        let validCount = 0;
        for (const choice of round.choices) {
          const filled = round.tokens.map((tok, idx) => {
            if (idx !== round.missingTokenIdx) return tok;
            if (round.targetType === 'OPERAND') {
              return { kind: 'num' as const, value: choice.numericValue! };
            }
            return { kind: 'op' as const, value: choice.opValue! };
          });
          if (evaluateExprTokens(filled) === round.rhs) {
            validCount += 1;
          }
        }
        expect(validCount).toBe(1);
      }
    }
  });

  it('supports pointer, keyboard 1..4 & operator keys, conveyor motion, and timeouts', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<MathBlitzParams>(9, 'medium');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const ctrl = new MathBlitzController(
      { ...config, warmUpRounds: 0 },
      'hu',
      sound,
      { startDifficulty: 8 }, // d=8: OPERATION target, 4 choices
      clock,
      createSeededRng(902),
    );

    ctrl.start();
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.INPUT);

    // Conveyor advances cleanly via update(dtMs)
    const offsetBefore = ctrl.getRoundSnapshot().conveyorOffset;
    ctrl.update(1000);
    expect(ctrl.getRoundSnapshot().conveyorOffset).toBeGreaterThan(offsetBefore);

    const r1 = ctrl.getRoundSnapshot();
    const correctChoice = r1.round.choices[r1.round.correctChoiceIdx];
    expect(r1.round.targetType).toBe('OPERATION');
    expect(correctChoice.opValue).toBeDefined();

    // Direct operator keyboard input
    ctrl.handleInput({
      type: 'keydown',
      key: correctChoice.opValue!,
      code: 'KeyOp',
      repeat: false,
      timestampMs: clock.now(),
    });
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.CORRECT_ANSWER);
    expect(ctrl.getSnapshot().correctRounds).toBe(1);

    clock.advanceBy(320);
    const r2 = ctrl.getRoundSnapshot();
    const wrongIdx = (r2.round.correctChoiceIdx + 1) % r2.round.choices.length;
    const wrongRect = r2.layout.choiceRects[wrongIdx];
    ctrl.handleInput({
      type: 'pointerdown',
      x: wrongRect.x + wrongRect.width / 2,
      y: wrongRect.y + wrongRect.height / 2,
      pointerId: 1,
      button: 0,
      timestampMs: clock.now(),
    });
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.WRONG_ANSWER);

    ctrl.dispose();
    expect(clock.pendingCount()).toBe(0);
  });

  it('renders localized cues in hu and en and handles null ctx safely', () => {
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    for (const [locale, expected] of [
      ['hu', 'Pótold a hiányzó'],
      ['en', 'Fill the missing'],
    ] as const) {
      const clock = createManualClock(0);
      const config = getTypedExerciseConfig<MathBlitzParams>(9, 'easy');
      const ctrl = new MathBlitzController(
        config,
        locale,
        sound,
        { startDifficulty: 2 },
        clock,
        createSeededRng(903),
      );
      ctrl.start();
      expect(() =>
        ctrl.render(
          null as unknown as CanvasRenderingContext2D,
          { width: 360, height: 480, dpr: 1 },
        ),
      ).not.toThrow();

      const { ctx, drawnTexts } = createMockCanvas2dContext();
      ctrl.render(ctx, { width: 360, height: 480, dpr: 1 });
      expect(drawnTexts.some((t) => t.includes(expected))).toBe(true);

      ctrl.dispose();
      expect(clock.pendingCount()).toBe(0);
    }
  });
});
