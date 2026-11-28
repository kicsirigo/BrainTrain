import { describe, expect, it } from 'vitest';
import {
  symbolismGameDef,
  type SymbolismParams,
} from '../../src/config/gameConfigs/symbolism.ts';
import {
  ExerciseState,
  SoundService,
  createManualClock,
  type ExerciseRunResult,
  type HudSnapshot,
} from '../../src/engine/index.ts';
import {
  SymbolismController,
  computeDsstScore,
} from '../../src/games/symbolism/index.ts';
import {
  createMockCanvas2dContext,
  createSeededRng,
  getTypedExerciseConfig,
} from './testHelpers.ts';

describe('Symbolism (groupId 11 / Assessment 1111 DSST)', () => {
  it('validates 13 levels and locked 1111 DSST assessment config (d=8, 120s, 8 pairs)', () => {
    expect(symbolismGameDef.levels).toHaveLength(13);
    const cfg1111 = getTypedExerciseConfig<SymbolismParams>(
      11,
      'assessment',
      1111,
    );
    expect(cfg1111.workoutId).toBe(1111);
    expect(cfg1111.durationSec).toBe(120);
    expect(cfg1111.minD).toBe(8);
    expect(cfg1111.maxD).toBe(8);
    expect(cfg1111.defaultStartD).toBe(8);
    expect(cfg1111.warmUpRounds).toBe(0);
    expect(cfg1111.levels[8].params.numPairs).toBe(8);
  });

  it('flips reference pairs after flipAfterCorrectCount, unflips on mistake, and shuffles buttons', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<SymbolismParams>(11, 'hard');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const controller = new SymbolismController(
      { ...config, warmUpRounds: 0 },
      'en',
      sound,
      { startDifficulty: 12 }, // flipAfterCorrectCount = 2, shuffleButtonsEvery = 5
      clock,
      createSeededRng(1101),
    );

    controller.start();
    const initialOrder = [...controller.getRoundSnapshot().deck.buttonOrder];
    const hitCounts = new Map<number, number>();
    let sawFlipped = false;
    let sawUnflippedOnWrong = false;
    let sawShuffledNotice = false;

    for (let i = 0; i < 45; i++) {
      const snap = controller.getRoundSnapshot();
      const targetIdx = snap.targetPairIdx;

      if (snap.showShuffledNotice) {
        sawShuffledNotice = true;
      }

      if (snap.deck.pairFlipped[targetIdx] && !sawUnflippedOnWrong) {
        // Trigger deliberate wrong answer on a flipped pair -> must unflip!
        sawFlipped = true;
        const wrongSlot = snap.deck.buttonOrder.findIndex(
          (p) => p !== targetIdx,
        );
        const rect = snap.layout.buttonRects[wrongSlot];
        controller.handleInput({
          type: 'pointerdown',
          x: rect.x + rect.width / 2,
          y: rect.y + rect.height / 2,
          pointerId: 1,
          button: 0,
          timestampMs: clock.now(),
        });
        expect(controller.getRoundSnapshot().deck.pairFlipped[targetIdx]).toBe(
          false,
        );
        sawUnflippedOnWrong = true;
      } else {
        const code = snap.deck.pairs[targetIdx].code;
        controller.handleInput({
          type: 'keydown',
          key: code,
          code: `Key${code}`,
          repeat: false,
          timestampMs: clock.now(),
        });
        hitCounts.set(targetIdx, (hitCounts.get(targetIdx) ?? 0) + 1);
        if (controller.getRoundSnapshot().deck.pairFlipped[targetIdx]) {
          sawFlipped = true;
        }
      }

      clock.advanceBy(140);
    }

    expect(sawFlipped).toBe(true);
    expect(sawUnflippedOnWrong).toBe(true);
    expect(sawShuffledNotice).toBe(true);
    const finalOrder = controller.getRoundSnapshot().deck.buttonOrder;
    expect(finalOrder).not.toEqual(initialOrder);

    controller.dispose();
    expect(clock.pendingCount()).toBe(0);
  });

  it('computes exact 1111 DSST score Round(Correct * Accuracy^2), handles 0 rounds, and finishes active round at 120s', () => {
    expect(computeDsstScore(0, 0)).toBe(0);
    expect(computeDsstScore(60, 65)).toBe(51);

    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<SymbolismParams>(
      11,
      'assessment',
      1111,
    );
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const controller = new SymbolismController(
      config,
      'hu',
      sound,
      {},
      clock,
      createSeededRng(1102),
    );
    let result: ExerciseRunResult | null = null;
    controller.onComplete((r) => {
      result = r;
    });

    controller.start();

    // 60 correct + 5 wrong = 65 total over 120s (realistic ~1.8s per item)
    for (let i = 0; i < 64; i++) {
      clock.advanceBy(1700);
      const snap = controller.getRoundSnapshot();
      const targetIdx = snap.targetPairIdx;
      const answerIdx = i < 5 ? (targetIdx + 1) % 8 : targetIdx;
      const code = snap.deck.pairs[answerIdx].code;
      controller.handleInput({
        type: 'keydown',
        key: code,
        code: `Digit${code}`,
        repeat: false,
        timestampMs: clock.now(),
      });
      clock.advanceBy(150);
    }

    // 64 * 1850ms = 118,400ms elapsed; advance remaining 2,000ms -> 120,400ms (inside active round 65)
    clock.advanceBy(2000);
    expect(controller.getSnapshot().isFinalRound).toBe(true);
    expect(result).toBeNull();

    // Complete final round (60th correct) -> finishes immediately with 51
    const lastSnap = controller.getRoundSnapshot();
    const lastCode = lastSnap.deck.pairs[lastSnap.targetPairIdx].code;
    controller.handleInput({
      type: 'keydown',
      key: lastCode,
      code: `Digit${lastCode}`,
      repeat: false,
      timestampMs: clock.now(),
    });

    expect(result).not.toBeNull();
    expect(result!.workoutId).toBe(1111);
    expect(result!.correctRounds).toBe(60);
    expect(result!.totalRounds).toBe(65);
    expect(result!.score).toBe(51);
    expect(result!.customMetrics?.dsstCorrect).toBe(60);
    expect(clock.pendingCount()).toBe(0);
    controller.dispose();

    // Zero rounds aborted -> score 0 (no NaN)
    const clock0 = createManualClock(0);
    const c0 = new SymbolismController(config, 'en', sound, {}, clock0);
    let res0: ExerciseRunResult | null = null;
    c0.onComplete((r) => {
      res0 = r;
    });
    c0.start();
    c0.abort();
    expect(res0!.score).toBe(0);
    c0.dispose();
  });

  it('handles round timeout and headless rendering safely', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<SymbolismParams>(11, 'medium');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const controller = new SymbolismController(
      { ...config, warmUpRounds: 0 },
      'hu',
      sound,
      { startDifficulty: 2 },
      clock,
      createSeededRng(1103),
    );
    controller.start();

    expect(() =>
      controller.render(
        null as unknown as CanvasRenderingContext2D,
        { width: 360, height: 480, dpr: 1 },
      ),
    ).not.toThrow();

    const { ctx, drawnTexts } = createMockCanvas2dContext();
    controller.render(ctx, { width: 360, height: 480, dpr: 1 });
    expect(drawnTexts.some((t) => t.includes('Párosítsd'))).toBe(true);

    // Complete 1 round to exit 'NEW' mercy rule, then verify timeout transitions cleanly
    const s1 = controller.getRoundSnapshot();
    controller.handleInput({
      type: 'keydown',
      key: s1.deck.pairs[s1.targetPairIdx].code,
      code: 'Digit1',
      repeat: false,
      timestampMs: clock.now(),
    });
    clock.advanceBy(140);

    clock.advanceBy(6000);
    expect(controller.getSnapshot().totalBadRuns).toBe(1);
    clock.advanceBy(140);
    expect(controller.getSnapshot().state).toBe(ExerciseState.INPUT);

    controller.dispose();
    expect(clock.pendingCount()).toBe(0);
  });

  it('emits live DSST scores (not raw 280*mult points) to subscribeHud on answers and timeouts in 1111', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<SymbolismParams>(
      11,
      'assessment',
      1111,
    );
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const controller = new SymbolismController(
      config,
      'en',
      sound,
      {},
      clock,
      createSeededRng(1104),
    );

    const emitted: HudSnapshot[] = [];
    controller.subscribeHud((snap) => {
      emitted.push(snap);
    });

    controller.start();
    emitted.length = 0;

    // Round 1: correct -> DSST score = Math.round(1 * 1^2) = 1 (never raw 280)
    const r1 = controller.getRoundSnapshot();
    controller.handleInput({
      type: 'keydown',
      key: r1.deck.pairs[r1.targetPairIdx].code,
      code: 'Digit1',
      repeat: false,
      timestampMs: clock.now(),
    });
    const round1Scores = emitted.map((s) => s.score);
    expect(round1Scores.length).toBeGreaterThan(0);
    expect(round1Scores).not.toContain(280);
    expect(round1Scores[round1Scores.length - 1]).toBe(computeDsstScore(1, 1));
    expect(controller.getSnapshot().score).toBe(1);
    clock.advanceBy(100);

    // Round 2: wrong -> DSST score = computeDsstScore(1, 2) = 0
    emitted.length = 0;
    const r2 = controller.getRoundSnapshot();
    const wrongIdx2 = (r2.targetPairIdx + 1) % r2.deck.pairs.length;
    controller.handleInput({
      type: 'keydown',
      key: r2.deck.pairs[wrongIdx2].code,
      code: 'Digit2',
      repeat: false,
      timestampMs: clock.now(),
    });
    expect(emitted[emitted.length - 1].score).toBe(computeDsstScore(1, 2));
    expect(controller.getSnapshot().score).toBe(0);
    clock.advanceBy(100);

    // Round 3 & 4: correct -> DSST score climbs to 1 then 2
    for (const [expCorrect, expTotal] of [
      [2, 3],
      [3, 4],
    ] as const) {
      emitted.length = 0;
      const r = controller.getRoundSnapshot();
      controller.handleInput({
        type: 'keydown',
        key: r.deck.pairs[r.targetPairIdx].code,
        code: 'Digit1',
        repeat: false,
        timestampMs: clock.now(),
      });
      const latest = emitted[emitted.length - 1];
      expect(latest.score).toBe(computeDsstScore(expCorrect, expTotal));
      expect(latest.score).toBeLessThan(10);
      clock.advanceBy(100);
    }
    expect(controller.getSnapshot().score).toBe(2);

    // Round 5: per-round timeout (4400ms) -> emitted score updates immediately from 2 to 1
    emitted.length = 0;
    clock.advanceBy(4400);
    const timeoutSnaps = emitted.filter(
      (s) => s.totalRounds === 5 && s.state === ExerciseState.WRONG_ANSWER,
    );
    expect(timeoutSnaps.length).toBeGreaterThan(0);
    expect(timeoutSnaps[timeoutSnaps.length - 1].score).toBe(
      computeDsstScore(3, 5),
    );
    expect(controller.getSnapshot().score).toBe(1);

    controller.dispose();
    expect(clock.pendingCount()).toBe(0);
  });
});
