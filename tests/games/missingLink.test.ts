import { describe, expect, it } from 'vitest';
import {
  missingLinkGameDef,
  type MissingLinkParams,
} from '../../src/config/gameConfigs/missingLink.ts';
import { configProvider } from '../../src/config/configProvider.ts';
import {
  ExerciseState,
  SoundService,
  createManualClock,
  type AudioCueEvent,
  type ExerciseRunResult,
} from '../../src/engine/index.ts';
import {
  MissingLinkController,
  applyBitwiseRule,
  cellSignature,
  generateMissingLinkRound,
} from '../../src/games/missingLink/index.ts';
import {
  createMockCanvas2dContext,
  createSeededRng,
  getTypedExerciseConfig,
} from './testHelpers.ts';

describe('MissingLink (groupId 33 / Assessment 1133)', () => {
  it('enforces assessmentOnly config (1133) with 27 levels and throws on training tiers', () => {
    expect(missingLinkGameDef.meta.assessmentOnly).toBe(true);
    expect(missingLinkGameDef.levels).toHaveLength(27);
    expect(() => configProvider.getExerciseConfig(33, 'easy')).toThrow();
    expect(() => configProvider.getExerciseConfig(33, 'medium')).toThrow();
    expect(() => configProvider.getExerciseConfig(33, 'hard')).toThrow();

    const cfg = getTypedExerciseConfig<MissingLinkParams>(
      33,
      'assessment',
      1133,
    );
    expect(cfg.workoutId).toBe(1133);
    expect(cfg.durationSec).toBe(0);
    expect(cfg.warmUpRounds).toBe(0);
    expect(cfg.levels[0].params.levelTimeoutSec).toBe(300);
    expect(cfg.levels[26].params.numRules).toBe(3);
  });

  it('generates valid 3x3 matrices with 8 unique options for all 5 rules across d=0..26', () => {
    const rng = createSeededRng(3301);

    // Explicitly verify each of the 5 rules individually
    for (const rule of [
      'Progression',
      'ConsistentUnion',
      'Or',
      'Xor',
      'And',
    ] as const) {
      const round = generateMissingLinkRound(
        {
          matrixSize: 3,
          numOptions: 8,
          numRules: 1,
          rulePool: [rule],
          levelTimeoutSec: 300,
        },
        rng,
        [rule],
      );
      expect(round.options).toHaveLength(8);
      expect(new Set(round.options.map(cellSignature)).size).toBe(8);
      expect(cellSignature(round.options[round.correctIndex])).toBe(
        cellSignature(round.cells[2][2]),
      );

      if (rule === 'Or' || rule === 'Xor' || rule === 'And') {
        for (let r = 0; r < 3; r++) {
          expect(round.cells[r][2].spokeMask).toBe(
            applyBitwiseRule(
              rule,
              round.cells[r][0].spokeMask,
              round.cells[r][1].spokeMask,
            ),
          );
        }
      } else if (rule === 'ConsistentUnion') {
        for (let r = 0; r < 3; r++) {
          expect(new Set(round.cells[r].map((c) => c.shape)).size).toBe(3);
        }
        for (let c = 0; c < 3; c++) {
          expect(
            new Set([0, 1, 2].map((r) => round.cells[r][c].shape)).size,
          ).toBe(3);
        }
      } else if (rule === 'Progression') {
        for (let r = 0; r < 3; r++) {
          expect(new Set(round.cells[r].map((c) => c.dots)).size).toBe(3);
        }
      }
    }

    // Verify all 27 difficulty levels
    for (let d = 0; d < missingLinkGameDef.levels.length; d++) {
      const round = generateMissingLinkRound(
        missingLinkGameDef.levels[d].params,
        rng,
      );
      expect(round.options).toHaveLength(8);
      expect(new Set(round.options.map(cellSignature)).size).toBe(8);
      expect(cellSignature(round.options[round.correctIndex])).toBe(
        cellSignature(round.cells[2][2]),
      );
    }
  });

  it('runs 2 unscored Practice rounds then 10 silent Test rounds with 1-up/1-down staircase', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<MissingLinkParams>(
      33,
      'assessment',
      1133,
    );
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const cues: AudioCueEvent[] = [];
    sound.onAudioCue((ev) => cues.push(ev));

    const controller = new MissingLinkController(
      config,
      'hu',
      sound,
      {},
      clock,
      createSeededRng(3302),
    );
    let result: ExerciseRunResult | null = null;
    controller.onComplete((r) => {
      result = r;
    });

    controller.start();
    expect(controller.getRoundSnapshot().assessmentPhase).toBe('practice');
    expect(controller.getSnapshot().silentFeedback).toBe(false);
    expect(controller.getSnapshot().state).toBe(ExerciseState.INPUT);

    // 2 Practice rounds (must NOT increment totalRounds or score)
    for (let p = 0; p < 2; p++) {
      const snap = controller.getRoundSnapshot();
      controller.handleInput({
        type: 'keydown',
        key: String(snap.round.correctIndex + 1),
        code: `Digit${snap.round.correctIndex + 1}`,
        repeat: false,
        timestampMs: clock.now(),
      });
      expect(controller.getSnapshot().totalRounds).toBe(0);
      expect(controller.getSnapshot().score).toBe(0);
      clock.advanceBy(450);
    }

    // Now transitioned to silent Test phase (10 rounds)
    expect(controller.getRoundSnapshot().assessmentPhase).toBe('test');
    expect(controller.getSnapshot().silentFeedback).toBe(true);
    expect(controller.getSnapshot().state).toBe(ExerciseState.INPUT);

    cues.length = 0;

    // Answer 8 correct (staircase climbs) and 2 wrong (staircase drops)
    for (let t = 0; t < 10; t++) {
      const rSnap = controller.getRoundSnapshot();
      const chooseCorrect = t !== 3 && t !== 7;
      const optionIdx = chooseCorrect
        ? rSnap.round.correctIndex
        : (rSnap.round.correctIndex + 1) % 8;

      if (t % 2 === 0) {
        const rect = rSnap.layout.optionRects[optionIdx];
        controller.handleInput({
          type: 'pointerdown',
          x: rect.x + rect.width / 2,
          y: rect.y + rect.height / 2,
          pointerId: 1,
          button: 0,
          timestampMs: clock.now(),
        });
      } else {
        controller.handleInput({
          type: 'keydown',
          key: String(optionIdx + 1),
          code: `Digit${optionIdx + 1}`,
          repeat: false,
          timestampMs: clock.now(),
        });
      }

      if (t < 9) {
        clock.advanceBy(120);
      }
    }

    // Silent test must not play correctness audio cues
    expect(
      cues.some(
        (c) =>
          c.tone === 'correct' ||
          c.tone === 'wrong' ||
          c.tone === 'levelUp' ||
          c.tone === 'levelDown' ||
          c.tone === 'finish',
      ),
    ).toBe(false);

    expect(result).not.toBeNull();
    expect(result!.workoutId).toBe(1133);
    expect(result!.totalRounds).toBe(10);
    expect(result!.correctRounds).toBe(8);
    expect(result!.score).toBeGreaterThan(0);
    expect(clock.pendingCount()).toBe(0);
    controller.dispose();
  });

  it('handles 300s level timeout, round timeout, and headless rendering safely', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<MissingLinkParams>(
      33,
      'assessment',
      1133,
    );
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const controller = new MissingLinkController(
      config,
      'en',
      sound,
      {},
      clock,
      createSeededRng(3303),
    );
    let result: ExerciseRunResult | null = null;
    controller.onComplete((r) => {
      result = r;
    });

    controller.start();
    // Skip practice quickly
    for (let p = 0; p < 2; p++) {
      const idx = controller.getRoundSnapshot().round.correctIndex;
      controller.handleInput({
        type: 'keydown',
        key: String(idx + 1),
        code: 'Digit1',
        repeat: false,
        timestampMs: clock.now(),
      });
      clock.advanceBy(450);
    }

    expect(() =>
      controller.render(
        null as unknown as CanvasRenderingContext2D,
        { width: 360, height: 480, dpr: 1 },
      ),
    ).not.toThrow();

    const { ctx, drawnTexts } = createMockCanvas2dContext();
    controller.render(ctx, { width: 360, height: 480, dpr: 1 });
    expect(drawnTexts.some((t) => t.includes('Select the pattern'))).toBe(true);

    // Answer round 1 right -> level UP (d=1), then round 2 wrong via timeout? Note d=1 has levelState=UP so timeout active!
    const idx1 = controller.getRoundSnapshot().round.correctIndex;
    controller.handleInput({
      type: 'keydown',
      key: String(idx1 + 1),
      code: 'Digit1',
      repeat: false,
      timestampMs: clock.now(),
    });
    clock.advanceBy(120);
    expect(controller.getSnapshot().currentDifficulty).toBe(1);

    // Round 2 timeout (45s) advances cleanly to round 3 (never stalls!)
    clock.advanceBy(45_000);
    expect(controller.getSnapshot().totalBadRuns).toBe(1);
    clock.advanceBy(120);
    expect(controller.getSnapshot().state).toBe(ExerciseState.INPUT);

    // 300s level timeout terminates Assessment cleanly
    clock.advanceBy(300_000);
    expect(result).not.toBeNull();
    expect(clock.pendingCount()).toBe(0);
    controller.dispose();
  });

  it('keeps levelTimeoutTimer disabled during Practice phase and starts 300s timer on Test phase', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<MissingLinkParams>(
      33,
      'assessment',
      1133,
    );
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const controller = new MissingLinkController(
      config,
      'en',
      sound,
      {},
      clock,
      createSeededRng(3304),
    );
    let result: ExerciseRunResult | null = null;
    controller.onComplete((r) => {
      result = r;
    });

    controller.start();
    expect(controller.getRoundSnapshot().assessmentPhase).toBe('practice');
    expect(controller.getSnapshot().state).toBe(ExerciseState.INPUT);
    expect(controller.getSnapshot().levelTimeLeftMs).toBe(0);

    // Advancing 300,000ms during Practice round 1 must NOT terminate the assessment
    clock.advanceBy(300_000);
    expect(result).toBeNull();
    expect(controller.getRoundSnapshot().assessmentPhase).toBe('practice');
    expect(controller.getSnapshot().state).toBe(ExerciseState.INPUT);
    expect(controller.getSnapshot().levelTimeLeftMs).toBe(0);

    // Complete Practice round 1 -> Practice round 2 must still have levelTimeLeftMs === 0
    const p1Idx = controller.getRoundSnapshot().round.correctIndex;
    controller.handleInput({
      type: 'keydown',
      key: String(p1Idx + 1),
      code: `Digit${p1Idx + 1}`,
      repeat: false,
      timestampMs: clock.now(),
    });
    clock.advanceBy(450);
    expect(controller.getRoundSnapshot().assessmentPhase).toBe('practice');
    expect(controller.getSnapshot().levelTimeLeftMs).toBe(0);

    // Complete Practice round 2 -> Test phase starts with 300,000ms levelTimeoutTimer
    const p2Idx = controller.getRoundSnapshot().round.correctIndex;
    controller.handleInput({
      type: 'keydown',
      key: String(p2Idx + 1),
      code: `Digit${p2Idx + 1}`,
      repeat: false,
      timestampMs: clock.now(),
    });
    clock.advanceBy(450);

    expect(controller.getRoundSnapshot().assessmentPhase).toBe('test');
    expect(controller.getSnapshot().state).toBe(ExerciseState.INPUT);
    expect(controller.getSnapshot().levelTimeLeftMs).toBe(300_000);

    controller.dispose();
    expect(clock.pendingCount()).toBe(0);
  });
});
