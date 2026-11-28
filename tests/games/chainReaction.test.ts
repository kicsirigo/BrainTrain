import { describe, expect, it } from 'vitest';
import {
  chainReactionGameDef,
  type ChainReactionParams,
} from '../../src/config/gameConfigs/chainReaction.ts';
import {
  ExerciseState,
  SoundService,
  createManualClock,
} from '../../src/engine/index.ts';
import {
  ChainReactionController,
  generateChainReactionRound,
  getVisibleChainSymbols,
} from '../../src/games/chainReaction/index.ts';
import {
  createMockCanvas2dContext,
  createSeededRng,
  getTypedExerciseConfig,
} from './testHelpers.ts';

describe('ChainReaction (groupId 7 / 207, 107, 307)', () => {
  it('generates continuous exact-integer chains and tests every vanished symbol bare across all 15 levels', () => {
    expect(chainReactionGameDef.levels).toHaveLength(15);
    expect(chainReactionGameDef.meta.accessibility.UsesArithmetic).toBe(true);

    const rng = createSeededRng(701);
    for (let d = 0; d < chainReactionGameDef.levels.length; d++) {
      const p = chainReactionGameDef.levels[d].params;
      const round = generateChainReactionRound(p, rng);

      expect(round.steps).toHaveLength(p.chainLength);
      expect(round.steps[0].leftValue).toBe(round.startValue);

      for (let k = 0; k < round.steps.length; k++) {
        const step = round.steps[k];
        if (k > 0) {
          expect(step.leftValue).toBe(round.steps[k - 1].result);
        }
        if (step.op === '/') {
          expect(step.rhsValue).toBeGreaterThanOrEqual(2);
          expect(step.leftValue % step.rhsValue).toBe(0);
          expect(step.result).toBe(step.leftValue / step.rhsValue);
        }
        expect(step.choices).toHaveLength(p.numChoices);
        expect(new Set(step.choices).size).toBe(p.numChoices);
        expect(step.choices[step.correctChoiceIdx]).toBe(step.result);
      }

      // Every introduced symbol must be visible on its introStep, vanish after vanishAfterSteps,
      // and be referenced bare in a later step after vanishing!
      for (const sym of round.symbols) {
        const visibleAtIntro = getVisibleChainSymbols(round, sym.introStep);
        expect(visibleAtIntro.some((s) => s.id === sym.id)).toBe(true);

        const afterVanish = getVisibleChainSymbols(
          round,
          sym.introStep + sym.vanishAfterSteps,
        );
        expect(afterVanish.some((s) => s.id === sym.id)).toBe(false);

        const testedBareAfterVanish = round.steps.some(
          (st) =>
            st.stepIndex >= sym.introStep + sym.vanishAfterSteps &&
            st.rhsSymbolId === sym.id &&
            st.rhsDisplay === sym.glyph,
        );
        expect(testedBareAfterVanish).toBe(true);
      }
    }
  });

  it('transitions INPUT -> CORRECT_STEP -> INPUT resetting step timer, vanishes symbol legends after 1 step, and hides left operand for k>=1', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<ChainReactionParams>(7, 'hard');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const ctrl = new ChainReactionController(
      { ...config, warmUpRounds: 0 },
      'hu',
      sound,
      { startDifficulty: 12 }, // chainLength=7, numSymbolSubstitutions=5
      clock,
      createSeededRng(702),
    );

    ctrl.start();
    // Play round 0 (NEW mercy) or jump to round 1 so _timeoutTimer is active (or complete round 0)
    const r0 = ctrl.getRoundSnapshot();
    expect(r0.round.symbols).toHaveLength(5);

    // Step 0 shows startValue and ★ = <num> legend
    const c0 = createMockCanvas2dContext();
    ctrl.render(c0.ctx, { width: 360, height: 480, dpr: 1 });
    expect(c0.drawnTexts.some((t) => /★ = \d+/.test(t))).toBe(true);
    expect(
      c0.drawnTexts.some((t) => t.startsWith(`${r0.round.startValue} `)),
    ).toBe(true);

    // Complete step 0 -> transitions CORRECT_STEP -> INPUT; ★ legend vanishes and step 1 hides left as '?'
    ctrl.handleInput({
      type: 'keydown',
      key: String(r0.round.steps[0].correctChoiceIdx + 1),
      code: 'Digit1',
      repeat: false,
      timestampMs: clock.now(),
    });
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.INPUT);
    expect(ctrl.getRoundSnapshot().stepIdx).toBe(1);

    const c1 = createMockCanvas2dContext();
    ctrl.render(c1.ctx, { width: 360, height: 480, dpr: 1 });
    expect(c1.drawnTexts.some((t) => /★ = \d+/.test(t))).toBe(false);
    expect(c1.drawnTexts.some((t) => t.startsWith('? '))).toBe(true);

    // Complete remaining steps via pointer & keyboard
    for (let k = 1; k < r0.round.steps.length; k++) {
      const snap = ctrl.getRoundSnapshot();
      const step = snap.round.steps[k];
      const rect = snap.layout.choiceRects[step.correctChoiceIdx];
      ctrl.handleInput({
        type: 'pointerdown',
        x: rect.x + rect.width / 2,
        y: rect.y + rect.height / 2,
        pointerId: 1,
        button: 0,
        timestampMs: clock.now(),
      });
    }
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.CORRECT_ANSWER);
    expect(ctrl.getSnapshot().correctRounds).toBe(1);

    // Advance to round 1 (SAME -> active step timeout timer)
    clock.advanceBy(340);
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.INPUT);
    const fullTimeout = ctrl.getSnapshot().roundTimeLeftMs;
    expect(fullTimeout).toBeGreaterThan(0);

    // Let half the step timeout elapse, then solve step 0 -> step timer resets!
    clock.advanceBy(Math.floor(fullTimeout / 2));
    expect(ctrl.getSnapshot().roundTimeLeftMs).toBeLessThan(fullTimeout);

    const r1 = ctrl.getRoundSnapshot();
    ctrl.handleInput({
      type: 'keydown',
      key: String(r1.round.steps[0].correctChoiceIdx + 1),
      code: 'Digit1',
      repeat: false,
      timestampMs: clock.now(),
    });
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.INPUT);
    expect(ctrl.getSnapshot().roundTimeLeftMs).toBeGreaterThan(
      Math.floor(fullTimeout * 0.8),
    );

    ctrl.dispose();
    expect(clock.pendingCount()).toBe(0);
  });

  it('handles wrong step failure and null ctx safely', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<ChainReactionParams>(7, 'easy');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const ctrl = new ChainReactionController(
      { ...config, warmUpRounds: 0 },
      'en',
      sound,
      { startDifficulty: 0 },
      clock,
      createSeededRng(703),
    );
    ctrl.start();

    expect(() =>
      ctrl.render(
        null as unknown as CanvasRenderingContext2D,
        { width: 360, height: 480, dpr: 1 },
      ),
    ).not.toThrow();

    const snap = ctrl.getRoundSnapshot();
    const wrongIdx = (snap.round.steps[0].correctChoiceIdx + 1) % 4;
    ctrl.handleInput({
      type: 'keydown',
      key: String(wrongIdx + 1),
      code: 'Digit1',
      repeat: false,
      timestampMs: clock.now(),
    });
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.WRONG_ANSWER);

    ctrl.dispose();
    expect(clock.pendingCount()).toBe(0);
  });
});
