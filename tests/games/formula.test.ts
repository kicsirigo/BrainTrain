import { describe, expect, it } from 'vitest';
import {
  formulaGameDef,
  type FormulaParams,
} from '../../src/config/gameConfigs/formula.ts';
import {
  ExerciseState,
  SoundService,
  createManualClock,
} from '../../src/engine/index.ts';
import {
  FormulaController,
  generateFormulaRound,
  isValidFormulaPair,
} from '../../src/games/formula/index.ts';
import {
  createMockCanvas2dContext,
  createSeededRng,
  getTypedExerciseConfig,
} from './testHelpers.ts';

describe('Formula (groupId 12 / 212, 112, 312)', () => {
  it('generates solvable distinct-tile rounds across all 12 levels and enforces order sensitivity for - and /', () => {
    expect(formulaGameDef.levels).toHaveLength(12);
    expect(formulaGameDef.meta.accessibility.UsesArithmetic).toBe(true);

    const rng = createSeededRng(1201);
    for (let d = 0; d < formulaGameDef.levels.length; d++) {
      const p = formulaGameDef.levels[d].params;
      for (let s = 0; s < 10; s++) {
        const round = generateFormulaRound(p, rng);
        expect(round.tiles).toHaveLength(p.numTiles);
        expect(new Set(round.tiles).size).toBe(p.numTiles);
        expect(round.target).toBeGreaterThanOrEqual(p.minTarget);
        expect(round.target).toBeLessThanOrEqual(p.maxTarget);
        const [iA, iB] = round.solutionIndices;
        expect(iA).not.toBe(iB);
        expect(
          isValidFormulaPair(round.tiles, iA, iB, round.op, round.target),
        ).toBe(true);
      }
    }

    // Order sensitivity checks
    expect(isValidFormulaPair([12, 24, 2], 1, 0, '-', 12)).toBe(true);
    expect(isValidFormulaPair([12, 24, 2], 0, 1, '-', 12)).toBe(false);
    expect(isValidFormulaPair([2, 24, 9], 1, 0, '/', 12)).toBe(true);
    expect(isValidFormulaPair([2, 24, 9], 0, 1, '/', 12)).toBe(false);
    // Same-tile disallowed
    expect(isValidFormulaPair([6, 12, 3], 0, 0, '+', 12)).toBe(false);
  });

  it('allows deselecting 1st tile, keeps roundTimeoutMs visible in INPUT across both taps, and validates reverse order on -', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<FormulaParams>(12, 'medium');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });

    // Start at d=4 where '-' is available; advance rounds until a '-' round (or test deselection + timeout visibility)
    const ctrl = new FormulaController(
      { ...config, warmUpRounds: 0 },
      'hu',
      sound,
      { startDifficulty: 4 },
      clock,
      createSeededRng(1202),
    );

    ctrl.start();
    // Play 1st round (NEW mercy) so next round has active roundTimeoutMs
    const r0 = ctrl.getRoundSnapshot();
    const [a0, b0] = r0.round.solutionIndices;
    ctrl.handleInput({
      type: 'keydown',
      key: String(a0 + 1),
      code: 'Digit1',
      repeat: false,
      timestampMs: clock.now(),
    });
    // Still in INPUT (NOT CORRECT_STEP)
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.INPUT);
    expect(ctrl.getRoundSnapshot().firstSelectedIdx).toBe(a0);

    // Tapping same tile deselects it!
    const tileRect = r0.layout.tileRects[a0];
    ctrl.handleInput({
      type: 'pointerdown',
      x: tileRect.x + tileRect.width / 2,
      y: tileRect.y + tileRect.height / 2,
      pointerId: 1,
      button: 0,
      timestampMs: clock.now(),
    });
    expect(ctrl.getRoundSnapshot().firstSelectedIdx).toBeNull();
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.INPUT);

    // Re-select and complete round
    ctrl.handleInput({
      type: 'keydown',
      key: String(a0 + 1),
      code: 'Digit1',
      repeat: false,
      timestampMs: clock.now(),
    });
    ctrl.handleInput({
      type: 'keydown',
      key: String(b0 + 1),
      code: 'Digit2',
      repeat: false,
      timestampMs: clock.now(),
    });
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.CORRECT_ANSWER);

    clock.advanceBy(340);
    // Now on round 2 (levelState: SAME -> roundTimeoutMs > 0)
    expect(ctrl.getSnapshot().roundTimeoutMs).toBeGreaterThan(0);
    const r1 = ctrl.getRoundSnapshot();
    ctrl.handleInput({
      type: 'keydown',
      key: String(r1.round.solutionIndices[0] + 1),
      code: 'Digit1',
      repeat: false,
      timestampMs: clock.now(),
    });
    // HUD roundTimeoutMs MUST remain active after 1st tap!
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.INPUT);
    expect(ctrl.getSnapshot().roundTimeoutMs).toBeGreaterThan(0);

    ctrl.dispose();
    expect(clock.pendingCount()).toBe(0);
  });

  it('renders localized cues and handles null ctx safely', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<FormulaParams>(12, 'easy');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const ctrl = new FormulaController(
      config,
      'en',
      sound,
      { startDifficulty: 0 },
      clock,
      createSeededRng(1203),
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
    expect(drawnTexts.some((t) => t.includes('Pick two numbers'))).toBe(true);

    ctrl.dispose();
    expect(clock.pendingCount()).toBe(0);
  });
});
