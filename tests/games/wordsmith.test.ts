import { describe, expect, it } from 'vitest';
import {
  wordsmithGameDef,
  type WordsmithParams,
} from '../../src/config/gameConfigs/wordsmith.ts';
import {
  ExerciseState,
  SoundService,
  createManualClock,
} from '../../src/engine/index.ts';
import {
  WordsmithController,
  generateWordsmithRound,
} from '../../src/games/wordsmith/index.ts';
import { dictionaryService } from '../../src/i18n/dictionaryService.ts';
import {
  createMockCanvas2dContext,
  createSeededRng,
  getTypedExerciseConfig,
} from './testHelpers.ts';

describe('Wordsmith (groupId 27 / 227, 127, 327)', () => {
  it('generates 1..2 word rounds across all 26 levels with valid distractors', () => {
    expect(wordsmithGameDef.levels).toHaveLength(26);
    const rng = createSeededRng(2701);

    for (const locale of ['hu', 'en'] as const) {
      for (let d = 0; d < wordsmithGameDef.levels.length; d++) {
        const p = wordsmithGameDef.levels[d].params;
        const round = generateWordsmithRound(p, locale, rng);

        expect(round.words).toHaveLength(p.numWords);
        expect(round.slots).toHaveLength(p.numWords * p.wordLength);

        for (const w of round.words) {
          expect([...w]).toHaveLength(p.wordLength);
          expect(dictionaryService.isValidWord(locale, w)).toBe(true);
        }

        for (const slot of round.slots) {
          expect(slot.topChar).not.toBe(slot.bottomChar);
          expect(
            slot.targetOnTop ? slot.topChar : slot.bottomChar,
          ).toBe(slot.targetChar);
        }

        if (p.symbolMaskRatio > 0) {
          expect(round.slots.some((s) => s.isSymbolMasked)).toBe(true);
        }
      }
    }
  });

  it('triggers symbol mask and vanish timers in d>=12 and supports pointer + keyboard slot selection', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<WordsmithParams>(27, 'hard');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const ctrl = new WordsmithController(
      { ...config, warmUpRounds: 0 },
      'hu',
      sound,
      { startDifficulty: 16 }, // numWords=2, wordLength=5, vanishAfterMs>0, symbolMaskRatio>0
      clock,
      createSeededRng(2702),
    );

    ctrl.start();
    const snap0 = ctrl.getRoundSnapshot();
    expect(snap0.round.words).toHaveLength(2);
    expect(snap0.round.slots).toHaveLength(10);
    expect(snap0.maskedActive).toBe(false);
    expect(snap0.vanishedActive).toBe(false);

    // Advance past mask + vanish timers
    clock.advanceBy(4000);
    expect(ctrl.getRoundSnapshot().maskedActive).toBe(true);
    expect(ctrl.getRoundSnapshot().vanishedActive).toBe(true);

    const { ctx, drawnTexts } = createMockCanvas2dContext();
    ctrl.render(ctx, { width: 360, height: 480, dpr: 1 });
    expect(
      drawnTexts.some((t) => t.includes('Emlékezetből pótold')),
    ).toBe(true);

    // Complete all 10 slots accurately (mix pointer & keyboard)
    for (let i = 0; i < 10; i++) {
      const snap = ctrl.getRoundSnapshot();
      const slot = snap.round.slots[snap.activeSlotIdx];
      if (i % 2 === 0) {
        const sLayout = snap.layout.slotLayouts[snap.activeSlotIdx];
        const targetRect = slot.targetOnTop
          ? sLayout.topRect
          : sLayout.bottomRect;
        ctrl.handleInput({
          type: 'pointerdown',
          x: targetRect.x + targetRect.width / 2,
          y: targetRect.y + targetRect.height / 2,
          pointerId: 1,
          button: 0,
          timestampMs: clock.now(),
        });
      } else {
        ctrl.handleInput({
          type: 'keydown',
          key: slot.targetOnTop ? 'ArrowUp' : 'ArrowDown',
          code: slot.targetOnTop ? 'ArrowUp' : 'ArrowDown',
          repeat: false,
          timestampMs: clock.now(),
        });
      }
      if (i < 9) {
        expect(ctrl.getSnapshot().state).toBe(ExerciseState.CORRECT_STEP);
      }
    }

    expect(ctrl.getSnapshot().state).toBe(ExerciseState.CORRECT_ANSWER);
    expect(ctrl.getSnapshot().correctRounds).toBe(1);

    ctrl.dispose();
    expect(clock.pendingCount()).toBe(0);
  });

  it('ends round on wrong letter choice, advances vanish in Practice update(dtMs), and guards null ctx', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<WordsmithParams>(27, 'medium');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const ctrl = new WordsmithController(
      { ...config, warmUpRounds: 0 },
      'en',
      sound,
      { modeOverride: 'practice', startDifficulty: 12 },
      clock,
      createSeededRng(2703),
    );
    ctrl.start();

    expect(() =>
      ctrl.render(
        null as unknown as CanvasRenderingContext2D,
        { width: 360, height: 480, dpr: 1 },
      ),
    ).not.toThrow();

    ctrl.update(5000);
    expect(ctrl.getRoundSnapshot().maskedActive).toBe(true);
    expect(ctrl.getRoundSnapshot().vanishedActive).toBe(true);

    const slot = ctrl.getRoundSnapshot().round.slots[0];
    ctrl.handleInput({
      type: 'keydown',
      key: slot.targetOnTop ? '2' : '1',
      code: 'Digit1',
      repeat: false,
      timestampMs: clock.now(),
    });
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.WRONG_ANSWER);

    ctrl.dispose();
    expect(clock.pendingCount()).toBe(0);
  });

  it('keeps roundTimeoutMs > 0 during CORRECT_STEP while timeoutTimer is active on Round 1+', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<WordsmithParams>(27, 'hard');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const ctrl = new WordsmithController(
      { ...config, warmUpRounds: 0 },
      'en',
      sound,
      { startDifficulty: 25 }, // timeoutMs=(12000-25*200)*0.8=5600
      clock,
      createSeededRng(2704),
    );

    ctrl.start();
    expect(ctrl.getSnapshot().levelState).toBe('NEW');
    // Finish Round 0 so Round 1 has levelState === 'SAME'
    const r0Slots = ctrl.getRoundSnapshot().round.slots.length;
    for (let i = 0; i < r0Slots; i++) {
      const snap = ctrl.getRoundSnapshot();
      const slot = snap.round.slots[snap.activeSlotIdx];
      ctrl.handleInput({
        type: 'keydown',
        key: slot.targetOnTop ? 'ArrowUp' : 'ArrowDown',
        code: slot.targetOnTop ? 'ArrowUp' : 'ArrowDown',
        repeat: false,
        timestampMs: clock.now(),
      });
    }
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.CORRECT_ANSWER);
    expect(ctrl.getSnapshot().levelState).toBe('SAME');

    clock.advanceBy(350);
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.INPUT);
    expect(ctrl.getSnapshot().roundTimeoutMs).toBe(5600);
    expect(ctrl.getSnapshot().roundTimeLeftMs).toBe(5600);

    clock.advanceBy(1000);
    expect(ctrl.getSnapshot().roundTimeLeftMs).toBe(4600);

    // Answer slot 0 -> transitions to CORRECT_STEP while timeoutTimer remains active
    const slot0 = ctrl.getRoundSnapshot().round.slots[0];
    ctrl.handleInput({
      type: 'keydown',
      key: slot0.targetOnTop ? 'ArrowUp' : 'ArrowDown',
      code: slot0.targetOnTop ? 'ArrowUp' : 'ArrowDown',
      repeat: false,
      timestampMs: clock.now(),
    });
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.CORRECT_STEP);
    expect(ctrl.getSnapshot().roundTimeoutMs).toBe(5600);
    expect(ctrl.getSnapshot().roundTimeLeftMs).toBe(4600);

    // Remaining timeout expires cleanly into WRONG_ANSWER
    clock.advanceBy(4600);
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.WRONG_ANSWER);
    expect(ctrl.getSnapshot().totalBadRuns).toBe(1);
    expect(ctrl.getSnapshot().roundTimeoutMs).toBe(0);
    expect(ctrl.getSnapshot().roundTimeLeftMs).toBe(0);

    ctrl.dispose();
    expect(clock.pendingCount()).toBe(0);
  });
});
