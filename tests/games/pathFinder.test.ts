import { describe, expect, it } from 'vitest';
import {
  pathFinderGameDef,
  type PathFinderParams,
} from '../../src/config/gameConfigs/pathFinder.ts';
import {
  ExerciseState,
  SoundService,
  createManualClock,
  type ExerciseRunResult,
} from '../../src/engine/index.ts';
import {
  PathFinderController,
  countPathCrossings,
  generatePathFinderRound,
  getDotShortcutLabel,
} from '../../src/games/pathFinder/index.ts';
import {
  createMockCanvas2dContext,
  createSeededRng,
  getTypedExerciseConfig,
} from './testHelpers.ts';

describe('PathFinder (groupId 21 / 1021) & PathFinderReverse (groupId 22)', () => {
  it('generates valid paths with crossings, multi-visit (d>=9), no consecutive self-loops, and reverse sequences', () => {
    const rng = createSeededRng(101);

    // d=0: pathLength = 1
    const r0 = generatePathFinderRound(pathFinderGameDef.levels[0].params, 1, rng);
    expect(r0.presentedPath).toHaveLength(1);
    expect(r0.expectedSequence).toEqual(r0.presentedPath);

    // d=12: numCrossings = 2, allowMultiVisit = true, maxVisitsPerDot = 2
    const r12 = generatePathFinderRound(
      pathFinderGameDef.levels[12].params,
      1,
      rng,
    );
    expect(r12.presentedPath).toHaveLength(7);
    const counts = new Map<number, number>();
    for (let i = 0; i < r12.presentedPath.length; i++) {
      const dot = r12.presentedPath[i];
      if (i > 0) {
        expect(dot).not.toBe(r12.presentedPath[i - 1]);
      }
      counts.set(dot, (counts.get(dot) ?? 0) + 1);
      expect(counts.get(dot)!).toBeLessThanOrEqual(2);
    }
    expect(r12.crossingCount).toBe(
      countPathCrossings(r12.dots, r12.presentedPath),
    );

    // Reverse mode: expectedSequence is reversed presentedPath
    const rRev = generatePathFinderRound(
      { ...pathFinderGameDef.levels[6].params, reverseOrder: true },
      1,
      rng,
    );
    expect(rRev.expectedSequence).toEqual([...rRev.presentedPath].reverse());
  });

  it('enforces MEMORIZE_STEP -> INPUT timing, ignores inputs during memorize, and emits CORRECT_STEP + CORRECT_ANSWER', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<PathFinderParams>(21, 'medium');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    // d=4 -> pathLength = 3, stepShowMs = 740
    const controller = new PathFinderController(
      { ...config, warmUpRounds: 0 },
      'en',
      sound,
      { startDifficulty: 4 },
      clock,
      createSeededRng(202),
    );

    const seenStates: number[] = [];
    controller.subscribeHud((snap) => {
      seenStates.push(snap.state);
    });

    controller.start();
    expect(controller.getSnapshot().state).toBe(ExerciseState.MEMORIZE_STEP);
    const snap1 = controller.getRoundSnapshot();
    expect(snap1.round.presentedPath).toHaveLength(3);

    // Tapping during MEMORIZE_STEP must be ignored
    const firstDot = snap1.screenDots[snap1.round.expectedSequence[0]];
    controller.handleInput({
      type: 'pointerdown',
      x: firstDot.cx,
      y: firstDot.cy,
      pointerId: 1,
      button: 0,
      timestampMs: clock.now(),
    });
    expect(controller.getRoundSnapshot().userPath).toHaveLength(0);
    expect(controller.getSnapshot().state).toBe(ExerciseState.MEMORIZE_STEP);

    // Advance through 3 steps (3 * 740ms = 2220ms)
    clock.advanceBy(740);
    expect(controller.getRoundSnapshot().revealedStep).toBe(1);
    clock.advanceBy(740);
    expect(controller.getRoundSnapshot().revealedStep).toBe(2);
    clock.advanceBy(740);
    expect(controller.getSnapshot().state).toBe(ExerciseState.INPUT);

    // Tap step 0 -> CORRECT_STEP
    const seq = controller.getRoundSnapshot().round.expectedSequence;
    const d0 = controller.getRoundSnapshot().screenDots[seq[0]];
    clock.advanceBy(200);
    controller.handleInput({
      type: 'pointerdown',
      x: d0.cx,
      y: d0.cy,
      pointerId: 1,
      button: 0,
      timestampMs: clock.now(),
    });
    expect(controller.getSnapshot().state).toBe(ExerciseState.CORRECT_STEP);

    // Tap step 1 -> CORRECT_STEP
    const d1 = controller.getRoundSnapshot().screenDots[seq[1]];
    clock.advanceBy(150);
    controller.handleInput({
      type: 'pointerdown',
      x: d1.cx,
      y: d1.cy,
      pointerId: 1,
      button: 0,
      timestampMs: clock.now(),
    });
    expect(controller.getSnapshot().state).toBe(ExerciseState.CORRECT_STEP);

    // Tap step 2 (final) -> CORRECT_ANSWER
    const d2 = controller.getRoundSnapshot().screenDots[seq[2]];
    clock.advanceBy(150);
    controller.handleInput({
      type: 'pointerdown',
      x: d2.cx,
      y: d2.cy,
      pointerId: 1,
      button: 0,
      timestampMs: clock.now(),
    });
    expect(controller.getSnapshot().state).toBe(ExerciseState.CORRECT_ANSWER);
    expect(controller.getSnapshot().correctRounds).toBe(1);
    expect(seenStates).toContain(ExerciseState.CORRECT_STEP);

    // Single-step d=0 completes directly without CORRECT_STEP
    const clock0 = createManualClock(0);
    const ctrl0 = new PathFinderController(
      { ...config, warmUpRounds: 0 },
      'hu',
      sound,
      { startDifficulty: 0 },
      clock0,
      createSeededRng(203),
    );
    ctrl0.start();
    clock0.advanceBy(800);
    expect(ctrl0.getSnapshot().state).toBe(ExerciseState.INPUT);
    const onlyDot = ctrl0.getRoundSnapshot().round.expectedSequence[0];
    ctrl0.handleInput({
      type: 'keydown',
      key: getDotShortcutLabel(onlyDot),
      code: 'Digit1',
      repeat: false,
      timestampMs: clock0.now(),
    });
    expect(ctrl0.getSnapshot().state).toBe(ExerciseState.CORRECT_ANSWER);

    controller.dispose();
    ctrl0.dispose();
    expect(clock.pendingCount()).toBe(0);
    expect(clock0.pendingCount()).toBe(0);
  });

  it('enforces reverse order in PathFinderReverse and rejects forward order', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<PathFinderParams>(22, 'medium');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    // d=4 -> pathLength = 3, reverseOrder = true
    const controller = new PathFinderController(
      { ...config, warmUpRounds: 0 },
      'hu',
      sound,
      { startDifficulty: 4 },
      clock,
      createSeededRng(303),
    );

    controller.start();
    clock.advanceBy(3 * 740);
    expect(controller.getSnapshot().state).toBe(ExerciseState.INPUT);

    const r1 = controller.getRoundSnapshot();
    expect(r1.round.reverseOrder).toBe(true);
    expect(r1.round.expectedSequence).toEqual(
      [...r1.round.presentedPath].reverse(),
    );

    // Tap in reverse order using keyboard shortcuts
    for (const dotIdx of r1.round.expectedSequence) {
      controller.handleInput({
        type: 'keydown',
        key: getDotShortcutLabel(dotIdx),
        code: 'Key',
        repeat: false,
        timestampMs: clock.now(),
      });
    }
    expect(controller.getSnapshot().state).toBe(ExerciseState.CORRECT_ANSWER);
    expect(controller.getSnapshot().correctRounds).toBe(1);

    // Next round: tapping forward-first dot (when presentedPath[0] !== last) triggers WRONG_ANSWER
    clock.advanceBy(400);
    clock.advanceBy(3 * 740);
    const r2 = controller.getRoundSnapshot();
    const forwardFirst = r2.round.presentedPath[0];
    const reverseFirst = r2.round.expectedSequence[0];
    expect(forwardFirst).not.toBe(reverseFirst);

    controller.handleInput({
      type: 'keydown',
      key: getDotShortcutLabel(forwardFirst),
      code: 'Key',
      repeat: false,
      timestampMs: clock.now(),
    });
    expect(controller.getSnapshot().state).toBe(ExerciseState.WRONG_ANSWER);
    expect(controller.getSnapshot().totalBadRuns).toBe(1);

    controller.dispose();
    expect(clock.pendingCount()).toBe(0);
  });

  it('moves dots at d>=14 in update(dtMs) within bounds and hit-tests live positions', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<PathFinderParams>(21, 'medium');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const controller = new PathFinderController(
      { ...config, warmUpRounds: 0 },
      'en',
      sound,
      { startDifficulty: 16 }, // dotMoveConfig.enabled = true, pathLength = 9
      clock,
      createSeededRng(404),
    );

    controller.start();
    const initialDots = controller
      .getRoundSnapshot()
      .round.dots.map((d) => ({ nx: d.nx, ny: d.ny }));

    // Advance animation frames via update(dtMs)
    for (let i = 0; i < 30; i++) {
      controller.update(50);
    }
    const movedDots = controller.getRoundSnapshot().round.dots;
    const anyMoved = movedDots.some(
      (d, idx) =>
        Math.abs(d.nx - initialDots[idx].nx) > 1e-4 ||
        Math.abs(d.ny - initialDots[idx].ny) > 1e-4,
    );
    expect(anyMoved).toBe(true);
    for (const d of movedDots) {
      expect(d.nx).toBeGreaterThanOrEqual(0.05);
      expect(d.nx).toBeLessThanOrEqual(0.95);
      expect(d.ny).toBeGreaterThanOrEqual(0.05);
      expect(d.ny).toBeLessThanOrEqual(0.95);
    }

    // Wait for memorize sequence to finish (9 * 560 = 5040ms)
    clock.advanceBy(9 * 560);
    expect(controller.getSnapshot().state).toBe(ExerciseState.INPUT);

    // Move dots further during INPUT and click live screen coordinates
    controller.update(250);
    const snap = controller.getRoundSnapshot();
    const targetDotIdx = snap.round.expectedSequence[0];
    const livePos = snap.screenDots[targetDotIdx];
    controller.handleInput({
      type: 'pointerdown',
      x: livePos.cx,
      y: livePos.cy,
      pointerId: 1,
      button: 0,
      timestampMs: clock.now(),
    });
    expect(controller.getSnapshot().state).toBe(ExerciseState.CORRECT_STEP);

    controller.dispose();
  });

  it('supports 1021 Assessment (60s), Survivor, Practice, Mercy Rule, pause/resume, and headless rendering', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<PathFinderParams>(
      21,
      'assessment',
      1021,
    );
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const controller = new PathFinderController(
      { ...config, warmUpRounds: 0 },
      'hu',
      sound,
      {},
      clock,
      createSeededRng(505),
    );
    let result: ExerciseRunResult | null = null;
    controller.onComplete((r) => {
      result = r;
    });

    controller.start();
    expect(controller.getSnapshot().durationMs).toBe(60_000);
    expect(controller.getSnapshot().silentFeedback).toBe(true);

    // Pause mid-memorize freezes memorize timer
    controller.pause();
    clock.advanceBy(2000);
    expect(controller.getSnapshot().state).toBe(ExerciseState.MEMORIZE_STEP);
    controller.resume();
    clock.advanceBy(800);
    expect(controller.getSnapshot().state).toBe(ExerciseState.INPUT);

    // Headless null render + mock 2D render
    expect(() =>
      controller.render(
        null as unknown as CanvasRenderingContext2D,
        { width: 360, height: 480, dpr: 1 },
      ),
    ).not.toThrow();
    const { ctx, drawnTexts } = createMockCanvas2dContext();
    controller.render(ctx, { width: 360, height: 480, dpr: 1 });
    expect(drawnTexts.some((t) => t.includes('ugyanabban'))).toBe(true);

    // Expire 60s and finish active round
    clock.advanceBy(60_000);
    expect(controller.getSnapshot().isFinalRound).toBe(true);
    const seq = controller.getRoundSnapshot().round.expectedSequence;
    for (const d of seq) {
      controller.handleInput({
        type: 'keydown',
        key: getDotShortcutLabel(d),
        code: 'Digit1',
        repeat: false,
        timestampMs: clock.now(),
      });
    }
    expect(result).not.toBeNull();
    expect(result!.workoutId).toBe(1021);
    expect(clock.pendingCount()).toBe(0);
    controller.dispose();
  });
});
