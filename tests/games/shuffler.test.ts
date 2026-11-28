import { describe, expect, it } from 'vitest';
import {
  shufflerGameDef,
  type ShufflerParams,
} from '../../src/config/gameConfigs/shuffler.ts';
import {
  ExerciseState,
  SoundService,
  createManualClock,
  type ExerciseRunResult,
} from '../../src/engine/index.ts';
import {
  ShufflerController,
  generateShufflerRound,
} from '../../src/games/shuffler/index.ts';
import {
  createMockCanvas2dContext,
  createSeededRng,
  getTypedExerciseConfig,
} from './testHelpers.ts';

describe('Shuffler (groupId 19 / 219, 119, 319)', () => {
  it('validates 19 levels and accurate target tracking across pairwise swaps', () => {
    expect(shufflerGameDef.levels).toHaveLength(19);
    const rng = createSeededRng(1901);

    for (let d = 0; d < shufflerGameDef.levels.length; d++) {
      const p = shufflerGameDef.levels[d].params;
      const round = generateShufflerRound(p, rng);
      expect(round.cards).toHaveLength(p.totalCards);
      expect(
        round.cards.filter((c) => c.initiallyRevealed),
      ).toHaveLength(p.revealedCards);
      expect(round.cards[round.targetCardId].initiallyRevealed).toBe(true);
      expect(round.swaps).toHaveLength(p.numShuffles);
      expect(round.finalSlots[round.finalTargetSlot]).toBe(
        round.targetCardId,
      );
    }
  });

  it('tracks MEMORIZE_STEP -> CUSTOM_11 -> INPUT and excludes memorize/shuffle time from avgReactionMs', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<ShufflerParams>(19, 'medium');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const controller = new ShufflerController(
      { ...config, warmUpRounds: 0 },
      'en',
      sound,
      { startDifficulty: 6 }, // totalCards = 5, numShuffles = 3
      clock,
      createSeededRng(1902),
    );
    let result: ExerciseRunResult | null = null;
    controller.onComplete((r) => {
      result = r;
    });

    controller.start();
    expect(controller.getSnapshot().state).toBe(ExerciseState.MEMORIZE_STEP);

    // Advance past memorizeMs -> CUSTOM_11
    clock.advanceBy(2400);
    expect(controller.getSnapshot().state).toBe(ExerciseState.CUSTOM_11);

    // Advance past flip (250ms) + 3 swaps (3 * 670ms) -> INPUT cleanly in small steps
    for (let step = 0; step < 300; step++) {
      if (controller.getSnapshot().state === ExerciseState.INPUT) break;
      clock.advanceBy(10);
    }
    expect(controller.getSnapshot().state).toBe(ExerciseState.INPUT);

    // Verify Mercy Rule: round 1 has levelState='NEW', so timeout is disabled
    expect(controller.getSnapshot().roundTimeoutMs).toBe(0);

    // Wait 500ms in INPUT before tapping target card -> avgReactionMs excludes ~4300ms memorize+shuffle!
    clock.advanceBy(500);
    const snap = controller.getRoundSnapshot();
    const targetSlot = snap.round.finalTargetSlot;
    expect(snap.liveSlots[targetSlot]).toBe(snap.round.targetCardId);

    const rect = snap.layout.cardRects[targetSlot];
    controller.handleInput({
      type: 'pointerdown',
      x: rect.x + rect.width / 2,
      y: rect.y + rect.height / 2,
      pointerId: 1,
      button: 0,
      timestampMs: clock.now(),
    });
    expect(controller.getSnapshot().state).toBe(ExerciseState.CORRECT_ANSWER);
    expect(controller.getSnapshot().correctRounds).toBe(1);

    controller.abort();
    expect(result).not.toBeNull();
    expect(result!.avgReactionMs).toBeGreaterThanOrEqual(500);
    expect(result!.avgReactionMs).toBeLessThan(520);
    expect(clock.pendingCount()).toBe(0);
    controller.dispose();
  });

  it('advances Practice mode via update(dtMs), supports keys 1..9/0/-, and enforces Mercy Rule on SAME', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<ShufflerParams>(19, 'hard');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });

    // Practice mode via update(dtMs)
    const pCtrl = new ShufflerController(
      config,
      'hu',
      sound,
      { modeOverride: 'practice', startDifficulty: 18 }, // 11 cards
      clock,
      createSeededRng(1903),
    );
    pCtrl.start();
    expect(pCtrl.getSnapshot().state).toBe(ExerciseState.MEMORIZE_STEP);
    for (let i = 0; i < 40; i++) {
      if (pCtrl.getSnapshot().state === ExerciseState.INPUT) break;
      pCtrl.update(300);
    }
    expect(pCtrl.getSnapshot().state).toBe(ExerciseState.INPUT);

    // Select via keyboard ('0' = slot 9, '-' = slot 10, '1'..'9' = slot 0..8)
    const slot = pCtrl.getRoundSnapshot().round.finalTargetSlot;
    const key = slot < 9 ? String(slot + 1) : slot === 9 ? '0' : '-';
    pCtrl.handleInput({
      type: 'keydown',
      key,
      code: 'KeySelect',
      repeat: false,
      timestampMs: clock.now(),
    });
    expect(pCtrl.getSnapshot().state).toBe(ExerciseState.CORRECT_ANSWER);
    pCtrl.dispose();
    expect(clock.pendingCount()).toBe(0);

    // Normal mode Mercy Rule + headless rendering check
    const mClock = createManualClock(0);
    const medCfg = getTypedExerciseConfig<ShufflerParams>(19, 'medium');
    const mCtrl = new ShufflerController(
      { ...medCfg, warmUpRounds: 0 },
      'hu',
      sound,
      { startDifficulty: 0 },
      mClock,
      createSeededRng(1904),
    );
    mCtrl.start();
    expect(() =>
      mCtrl.render(
        null as unknown as CanvasRenderingContext2D,
        { width: 360, height: 480, dpr: 1 },
      ),
    ).not.toThrow();

    const { ctx, drawnTexts } = createMockCanvas2dContext();
    mCtrl.render(ctx, { width: 360, height: 480, dpr: 1 });
    expect(drawnTexts.some((t) => t.includes('Jegyezd meg'))).toBe(true);

    // Round 1 -> answer right (still levelState='NEW' -> goodRuns=1/3 -> wait: goodRuns=1 makes levelState='SAME')
    for (let i = 0; i < 15; i++) {
      if (mCtrl.getSnapshot().state === ExerciseState.INPUT) break;
      mClock.advanceBy(400);
    }
    const target0 = mCtrl.getRoundSnapshot().round.finalTargetSlot;
    mCtrl.handleInput({
      type: 'keydown',
      key: String(target0 + 1),
      code: 'Digit1',
      repeat: false,
      timestampMs: mClock.now(),
    });
    mClock.advanceBy(420);

    // Round 2 -> levelState === 'SAME' -> INPUT timeout active!
    for (let i = 0; i < 15; i++) {
      if (mCtrl.getSnapshot().state === ExerciseState.INPUT) break;
      mClock.advanceBy(400);
    }
    expect(mCtrl.getSnapshot().levelState).toBe('SAME');
    expect(mCtrl.getSnapshot().roundTimeoutMs).toBeGreaterThan(0);

    mClock.advanceBy(medCfg.levels[0].timeoutMs);
    expect(mCtrl.getSnapshot().totalBadRuns).toBe(1);
    mClock.advanceBy(420);
    expect(mCtrl.getSnapshot().state).toBe(ExerciseState.MEMORIZE_STEP);

    mCtrl.dispose();
    expect(mClock.pendingCount()).toBe(0);
  });
});
