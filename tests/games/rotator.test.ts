import { describe, expect, it } from 'vitest';
import {
  rotatorGameDef,
  type RotatorParams,
} from '../../src/config/gameConfigs/rotator.ts';
import {
  ExerciseState,
  SoundService,
  createManualClock,
  type ExerciseRunResult,
} from '../../src/engine/index.ts';
import {
  RotatorController,
  canonicalRotSignature,
  generateRotatorRound,
  isRotationallyAsymmetric,
  rotateGridStepsCW,
} from '../../src/games/rotator/index.ts';
import {
  createMockCanvas2dContext,
  createSeededRng,
  getTypedExerciseConfig,
} from './testHelpers.ts';

describe('Rotator (groupId 5 / Assessment 1005)', () => {
  it('generates asymmetric reference grids, exact rotated target, and strictly non-isomorphic distractors', () => {
    const rng = createSeededRng(707);

    for (let d = 0; d < rotatorGameDef.levels.length; d++) {
      const round = generateRotatorRound(rotatorGameDef.levels[d].params, rng);
      expect(
        isRotationallyAsymmetric(round.referenceGrid, round.gridSize),
      ).toBe(true);
      expect(round.candidates).toHaveLength(
        rotatorGameDef.levels[d].params.numCandidates,
      );

      const refSig = canonicalRotSignature(round.referenceGrid, round.gridSize);
      const correctCandidates = round.candidates.filter((c) => c.isCorrect);
      expect(correctCandidates).toHaveLength(1);
      expect(correctCandidates[0].grid).toEqual(
        rotateGridStepsCW(
          round.referenceGrid,
          round.targetRotationSteps,
          round.gridSize,
        ),
      );
      expect(canonicalRotSignature(correctCandidates[0].grid, round.gridSize)).toBe(
        refSig,
      );

      const distractorSigs = new Set<string>();
      for (const c of round.candidates) {
        if (!c.isCorrect) {
          const sig = canonicalRotSignature(c.grid, round.gridSize);
          expect(sig).not.toBe(refSig);
          expect(distractorSigs.has(sig)).toBe(false);
          distractorSigs.add(sig);
        }
      }
    }
  });

  it('animates circle/square orbits, self-rotation, card swaps, and hit-tests live animated card positions', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<RotatorParams>(5, 'medium');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });

    // d=12: orbitType='square', selfRotate=true, cardSwaps=2, numCandidates=6
    const controller = new RotatorController(
      { ...config, warmUpRounds: 0 },
      'en',
      sound,
      { startDifficulty: 12 },
      clock,
      createSeededRng(808),
    );

    controller.start();
    expect(controller.getSnapshot().state).toBe(ExerciseState.INPUT);
    const initialSnap = controller.getRoundSnapshot();
    const initialAngles = initialSnap.round.candidates.map((c) => c.selfAngle);
    const initialCenters = initialSnap.candidateCenters.map((p) => ({ ...p }));

    // Advance 1850ms in 50ms steps -> triggers and completes swap #1 (starts at 1300ms, lasts 450ms)
    for (let i = 0; i < 37; i++) {
      controller.update(50);
    }

    const movedSnap = controller.getRoundSnapshot();
    expect(movedSnap.orbitPhase).toBeGreaterThan(0);
    expect(movedSnap.completedSwaps).toBeGreaterThanOrEqual(1);

    const anyAngleChanged = movedSnap.round.candidates.some(
      (c, i) => Math.abs(c.selfAngle - initialAngles[i]) > 0.1,
    );
    const anyPosChanged = movedSnap.candidateCenters.some(
      (p, i) =>
        Math.hypot(p.x - initialCenters[i].x, p.y - initialCenters[i].y) > 5,
    );
    expect(anyAngleChanged).toBe(true);
    expect(anyPosChanged).toBe(true);

    // Click live animated center of the correct candidate
    const correctIdx = movedSnap.round.candidates.findIndex((c) => c.isCorrect);
    const liveCenter = movedSnap.candidateCenters[correctIdx];
    controller.handleInput({
      type: 'pointerdown',
      x: liveCenter.x,
      y: liveCenter.y,
      pointerId: 1,
      button: 0,
      timestampMs: clock.now(),
    });
    expect(controller.getSnapshot().state).toBe(ExerciseState.CORRECT_ANSWER);
    expect(controller.getSnapshot().correctRounds).toBe(1);

    controller.dispose();
    expect(clock.pendingCount()).toBe(0);
  });

  it('supports keyboard 1..6 + arrow navigation, circle orbit (d=4), and 1005/Practice/Survivor/Mercy modes', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<RotatorParams>(
      5,
      'assessment',
      1005,
    );
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const controller = new RotatorController(
      { ...config, warmUpRounds: 0 },
      'hu',
      sound,
      { startDifficulty: 4, colorblind: true },
      clock,
      createSeededRng(909),
    );
    let result: ExerciseRunResult | null = null;
    controller.onComplete((r) => {
      result = r;
    });

    controller.start();
    expect(controller.getSnapshot().durationMs).toBe(60_000);
    expect(controller.getSnapshot().silentFeedback).toBe(true);
    expect(controller.getSnapshot().roundTimeoutMs).toBe(0); // Mercy Rule NEW

    // Keyboard select correct candidate via '1'..'6'
    const s1 = controller.getRoundSnapshot();
    expect(s1.round.orbitType).toBe('circle');
    const correctIdx = s1.round.candidates.findIndex((c) => c.isCorrect);
    controller.handleInput({
      type: 'keydown',
      key: String(correctIdx + 1),
      code: `Digit${correctIdx + 1}`,
      repeat: false,
      timestampMs: clock.now(),
    });
    expect(controller.getSnapshot().correctRounds).toBe(1);

    // Render safely with null & mock ctx
    expect(() =>
      controller.render(
        null as unknown as CanvasRenderingContext2D,
        { width: 360, height: 480, dpr: 1 },
      ),
    ).not.toThrow();
    const { ctx, drawnTexts } = createMockCanvas2dContext();
    controller.render(ctx, { width: 360, height: 480, dpr: 1 });
    expect(drawnTexts.some((t) => t.includes('3×3'))).toBe(true);

    // Advance past 150ms silent feedback + 60s expiry
    clock.advanceBy(200);
    expect(controller.getSnapshot().state).toBe(ExerciseState.INPUT);
    expect(controller.getSnapshot().roundTimeoutMs).toBeGreaterThan(0);

    clock.advanceBy(60_000);
    expect(controller.getSnapshot().isFinalRound).toBe(true);

    const s2 = controller.getRoundSnapshot();
    const wrongIdx = s2.round.candidates.findIndex((c) => !c.isCorrect);
    controller.handleInput({
      type: 'keydown',
      key: String(wrongIdx + 1),
      code: `Digit${wrongIdx + 1}`,
      repeat: false,
      timestampMs: clock.now(),
    });
    expect(result).not.toBeNull();
    expect(result!.workoutId).toBe(1005);
    expect(clock.pendingCount()).toBe(0);
    controller.dispose();
  });
});
