import { describe, expect, it } from 'vitest';
import {
  quantumLeapGameDef,
  type QuantumLeapParams,
} from '../../src/config/gameConfigs/quantumLeap.ts';
import {
  ExerciseState,
  SoundService,
  createManualClock,
  type AudioCueEvent,
  type ExerciseRunResult,
} from '../../src/engine/index.ts';
import {
  QuantumLeapController,
  generateQuantumLeapRound,
  type JumpDirection,
} from '../../src/games/quantumLeap/index.ts';
import {
  createMockCanvas2dContext,
  createSeededRng,
  getTypedExerciseConfig,
} from './testHelpers.ts';

function directionKey(dir: JumpDirection): string {
  switch (dir) {
    case 'up-left':
      return 'ArrowLeft';
    case 'up':
      return 'ArrowUp';
    case 'up-right':
      return 'ArrowRight';
  }
}

describe('QuantumLeap (groupId 25 / Assessment 1025)', () => {
  it('enforces center-arrow mode (d<=7), colorFilterMode (d>=8), in-bounds lanes at col 0 & 4, and trap-free target lanes', () => {
    const rng = createSeededRng(42);
    const level2 = quantumLeapGameDef.levels[2].params; // numArrows=3, colorFilterMode=false
    const round2 = generateQuantumLeapRound(2, level2, rng);
    expect(round2.colorFilterMode).toBe(false);
    expect(round2.arrows).toHaveLength(3);
    expect(round2.targetArrowIndex).toBe(1);
    expect(round2.arrows[1].direction).toBe(round2.targetDirection);
    expect(round2.nextRowTraps[round2.targetCol]).toBe(false);

    // Edge columns 0 and 4 never force out-of-bounds jumps and target lane is never a trap
    const level16 = quantumLeapGameDef.levels[16].params; // colorFilterMode=true, trapProbability=0.33
    for (let i = 0; i < 60; i++) {
      const leftRound = generateQuantumLeapRound(0, level16, rng);
      expect(leftRound.targetDirection).not.toBe('up-left');
      expect(leftRound.targetCol).toBeGreaterThanOrEqual(0);
      expect(leftRound.nextRowTraps[leftRound.targetCol]).toBe(false);

      const rightRound = generateQuantumLeapRound(4, level16, rng);
      expect(rightRound.targetDirection).not.toBe('up-right');
      expect(rightRound.targetCol).toBeLessThanOrEqual(4);
      expect(rightRound.nextRowTraps[rightRound.targetCol]).toBe(false);

      const targetArrow = rightRound.arrows[rightRound.targetArrowIndex];
      expect(targetArrow.color).toBe(rightRound.playerColor);
      expect(targetArrow.direction).toBe(rightRound.targetDirection);
      rightRound.arrows.forEach((a, idx) => {
        if (idx !== rightRound.targetArrowIndex) {
          expect(a.color).not.toBe(rightRound.playerColor);
        }
      });
    }
  });

  it('handles pointer button clicks, landing tile taps, swipe up, and keyboard controls', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<QuantumLeapParams>(25, 'medium');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const controller = new QuantumLeapController(
      { ...config, warmUpRounds: 0 },
      'en',
      sound,
      { startDifficulty: 2 },
      clock,
      createSeededRng(7),
    );

    controller.start();
    expect(controller.getSnapshot().state).toBe(ExerciseState.INPUT);

    // 1) Pointer tap on target button
    const r1 = controller.getRoundSnapshot();
    const btn = r1.layout.buttonRects[r1.round.targetDirection];
    controller.handleInput({
      type: 'pointerdown',
      x: btn.x + btn.width / 2,
      y: btn.y + btn.height / 2,
      pointerId: 1,
      button: 0,
      timestampMs: clock.now(),
    });
    expect(controller.getSnapshot().state).toBe(ExerciseState.CORRECT_ANSWER);
    expect(controller.getSnapshot().correctRounds).toBe(1);
    expect(controller.getSnapshot().score).toBeGreaterThan(0);

    // Advance past 300ms feedback delay to next round
    clock.advanceBy(350);
    expect(controller.getSnapshot().state).toBe(ExerciseState.INPUT);

    // 2) Pointer tap directly on landing tile
    const r2 = controller.getRoundSnapshot();
    const tile = r2.layout.landingTileRects[r2.round.targetDirection]!;
    expect(tile).toBeDefined();
    controller.handleInput({
      type: 'pointerdown',
      x: tile.x + tile.width / 2,
      y: tile.y + tile.height / 2,
      pointerId: 1,
      button: 0,
      timestampMs: clock.now(),
    });
    expect(controller.getSnapshot().correctRounds).toBe(2);

    clock.advanceBy(350);
    expect(controller.getSnapshot().state).toBe(ExerciseState.INPUT);

    // 3) Keyboard input (wrong direction resets multiplier, increments badRuns)
    const r3 = controller.getRoundSnapshot();
    const wrongDir: JumpDirection =
      r3.round.targetDirection === 'up' ? 'up-left' : 'up';
    controller.handleInput({
      type: 'keydown',
      key: directionKey(wrongDir),
      code: directionKey(wrongDir),
      repeat: false,
      timestampMs: clock.now(),
    });
    expect(controller.getSnapshot().state).toBe(ExerciseState.WRONG_ANSWER);
    expect(controller.getSnapshot().totalBadRuns).toBe(1);

    clock.advanceBy(350);
    expect(controller.getSnapshot().state).toBe(ExerciseState.INPUT);

    // 4) Swipe gesture (pointerdown -> pointerup)
    const r4 = controller.getRoundSnapshot();
    const dx =
      r4.round.targetDirection === 'up-left'
        ? -40
        : r4.round.targetDirection === 'up-right'
          ? 40
          : 0;
    controller.handleInput({
      type: 'pointerdown',
      x: 180,
      y: 300,
      pointerId: 2,
      button: 0,
      timestampMs: clock.now(),
    });
    controller.handleInput({
      type: 'pointerup',
      x: 180 + dx,
      y: 250,
      pointerId: 2,
      button: 0,
      timestampMs: clock.now() + 50,
    });
    expect(controller.getSnapshot().correctRounds).toBe(3);

    controller.dispose();
    expect(clock.pendingCount()).toBe(0);
  });

  it('supports Normal (finishes active round on timeIsUp), Practice, Survivor, 1025 Assessment (60s silentFeedback), and Mercy Rule', () => {
    // Normal mode: timeIsUp waits for active round completion
    {
      const clock = createManualClock(0);
      const config = getTypedExerciseConfig<QuantumLeapParams>(25, 'medium');
      const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
      const controller = new QuantumLeapController(
        { ...config, warmUpRounds: 0 },
        'hu',
        sound,
        { startDifficulty: 0 },
        clock,
        createSeededRng(11),
      );
      let result: ExerciseRunResult | null = null;
      controller.onComplete((r) => {
        result = r;
      });

      controller.start();
      clock.advanceBy(90_000);
      expect(result).toBeNull();
      expect(controller.getSnapshot().timeIsUp).toBe(true);
      expect(controller.getSnapshot().isFinalRound).toBe(true);

      const dir = controller.getRoundSnapshot().round.targetDirection;
      controller.handleInput({
        type: 'keydown',
        key: directionKey(dir),
        code: directionKey(dir),
        repeat: false,
        timestampMs: clock.now(),
      });
      expect(result).not.toBeNull();
      expect(result!.durationMs).toBe(90_000);
      expect(clock.pendingCount()).toBe(0);
      controller.dispose();
    }

    // Practice mode: 0 score, hideClock=true, never times out
    {
      const clock = createManualClock(0);
      const config = getTypedExerciseConfig<QuantumLeapParams>(25, 'medium');
      const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
      const controller = new QuantumLeapController(
        config,
        'hu',
        sound,
        { modeOverride: 'practice', startDifficulty: 2 },
        clock,
        createSeededRng(12),
      );
      controller.start();
      const snap = controller.getSnapshot();
      expect(snap.hideClock).toBe(true);
      expect(snap.roundTimeoutMs).toBe(0);
      clock.advanceBy(200_000);
      expect(controller.getSnapshot().state).toBe(ExerciseState.INPUT);
      const dir = controller.getRoundSnapshot().round.targetDirection;
      controller.handleInput({
        type: 'keydown',
        key: directionKey(dir),
        code: directionKey(dir),
        repeat: false,
        timestampMs: clock.now(),
      });
      expect(controller.getSnapshot().score).toBe(0);
      controller.dispose();
      expect(clock.pendingCount()).toBe(0);
    }

    // Survivor mode: ends on first wrong answer
    {
      const clock = createManualClock(0);
      const config = getTypedExerciseConfig<QuantumLeapParams>(25, 'medium');
      const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
      const controller = new QuantumLeapController(
        { ...config, warmUpRounds: 0 },
        'en',
        sound,
        { modeOverride: 'survivor', startDifficulty: 0 },
        clock,
        createSeededRng(13),
      );
      let result: ExerciseRunResult | null = null;
      controller.onComplete((r) => {
        result = r;
      });
      controller.start();
      const wrongDir: JumpDirection =
        controller.getRoundSnapshot().round.targetDirection === 'up'
          ? 'up-left'
          : 'up';
      controller.handleInput({
        type: 'keydown',
        key: directionKey(wrongDir),
        code: directionKey(wrongDir),
        repeat: false,
        timestampMs: clock.now(),
      });
      expect(result).not.toBeNull();
      expect(result!.badRuns).toBe(1);
      expect(clock.pendingCount()).toBe(0);
      controller.dispose();
    }

    // Assessment 1025: 60s duration, silentFeedback=true, suppresses answer audio cues
    {
      const clock = createManualClock(0);
      const config = getTypedExerciseConfig<QuantumLeapParams>(
        25,
        'assessment',
        1025,
      );
      const sound = new SoundService({ soundEnabled: true, ttsEnabled: false });
      const cues: AudioCueEvent[] = [];
      sound.onAudioCue((c) => cues.push(c));

      const controller = new QuantumLeapController(
        { ...config, warmUpRounds: 0 },
        'hu',
        sound,
        {},
        clock,
        createSeededRng(14),
      );
      let result: ExerciseRunResult | null = null;
      controller.onComplete((r) => {
        result = r;
      });
      controller.start();
      expect(controller.getSnapshot().durationMs).toBe(60_000);
      expect(controller.getSnapshot().silentFeedback).toBe(true);

      const dir = controller.getRoundSnapshot().round.targetDirection;
      controller.handleInput({
        type: 'keydown',
        key: directionKey(dir),
        code: directionKey(dir),
        repeat: false,
        timestampMs: clock.now(),
      });
      expect(controller.getSnapshot().feedbackTone).toBe('none');
      expect(cues).toHaveLength(0);

      clock.advanceBy(60_000);
      expect(controller.getSnapshot().isFinalRound).toBe(true);
      const finalDir = controller.getRoundSnapshot().round.targetDirection;
      controller.handleInput({
        type: 'keydown',
        key: directionKey(finalDir),
        code: directionKey(finalDir),
        repeat: false,
        timestampMs: clock.now(),
      });
      expect(result).not.toBeNull();
      expect(result!.workoutId).toBe(1025);
      controller.dispose();
    }

    // Mercy Rule: NEW disables roundTimeoutMs, SAME activates it and times out on expiry
    {
      const clock = createManualClock(0);
      const config = getTypedExerciseConfig<QuantumLeapParams>(25, 'medium');
      const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
      const controller = new QuantumLeapController(
        { ...config, warmUpRounds: 0 },
        'en',
        sound,
        { startDifficulty: 0 },
        clock,
        createSeededRng(15),
      );
      controller.start();
      // Initial round is NEW -> roundTimeoutMs === 0
      expect(controller.getSnapshot().levelState).toBe('NEW');
      expect(controller.getSnapshot().roundTimeoutMs).toBe(0);

      const dir1 = controller.getRoundSnapshot().round.targetDirection;
      controller.handleInput({
        type: 'keydown',
        key: directionKey(dir1),
        code: directionKey(dir1),
        repeat: false,
        timestampMs: clock.now(),
      });
      clock.advanceBy(350);

      // Next round is SAME -> roundTimeoutMs > 0
      expect(controller.getSnapshot().levelState).toBe('SAME');
      const timeoutMs = controller.getSnapshot().roundTimeoutMs;
      expect(timeoutMs).toBeGreaterThan(0);

      clock.advanceBy(timeoutMs + 10);
      expect(controller.getSnapshot().state).toBe(ExerciseState.WRONG_ANSWER);
      expect(controller.getSnapshot().totalBadRuns).toBe(1);
      clock.advanceBy(350);
      expect(controller.getSnapshot().state).toBe(ExerciseState.INPUT);
      controller.dispose();
    }
  });

  it('renders safely with null context, 0x0 size, and mock 2D context in hu/en', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<QuantumLeapParams>(25, 'medium');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const controller = new QuantumLeapController(
      config,
      'hu',
      sound,
      { startDifficulty: 10, colorblind: true },
      clock,
      createSeededRng(21),
    );
    controller.start();
    expect(() =>
      controller.render(
        null as unknown as CanvasRenderingContext2D,
        { width: 360, height: 480, dpr: 1 },
      ),
    ).not.toThrow();

    const { ctx, drawnTexts } = createMockCanvas2dContext();
    expect(() =>
      controller.render(ctx, { width: 0, height: 0, dpr: 1 }),
    ).not.toThrow();
    expect(drawnTexts).toHaveLength(0);

    controller.render(ctx, { width: 360, height: 480, dpr: 1 });
    expect(drawnTexts.some((t) => t.includes('színeddel'))).toBe(true);
    controller.update(50);
    controller.pause();
    controller.resume();
    controller.dispose();
    expect(clock.pendingCount()).toBe(0);
  });
});
