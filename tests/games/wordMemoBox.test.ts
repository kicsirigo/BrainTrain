import { describe, expect, it } from 'vitest';
import {
  wordMemoBoxGameDef,
  type WordMemoBoxParams,
} from '../../src/config/gameConfigs/wordMemoBox.ts';
import {
  ExerciseState,
  SoundService,
  createManualClock,
} from '../../src/engine/index.ts';
import {
  WordMemoBoxController,
  generateWordMemoBoxCycle,
} from '../../src/games/wordMemoBox/index.ts';
import {
  createMockCanvas2dContext,
  createSeededRng,
  getTypedExerciseConfig,
} from './testHelpers.ts';

describe('WordMemoBox (groupId 38 / 238, 138, 338)', () => {
  it('handles Cycle 1 empty prior pool fallback and Cycle 2+ recycled lures disjoint from activeBoxWords', () => {
    expect(wordMemoBoxGameDef.levels).toHaveLength(25);
    const rng = createSeededRng(3801);
    const p = wordMemoBoxGameDef.levels[15].params; // wordsBetweenProbes=5, probesPerCycle=4

    for (const locale of ['hu', 'en'] as const) {
      const cycle1 = generateWordMemoBoxCycle(p, locale, [], rng);
      expect(cycle1.enteringWords).toHaveLength(p.wordsBetweenProbes);
      expect(cycle1.probes).toHaveLength(p.probesPerCycle);
      expect(
        cycle1.probes.some((pr) => pr.kind === 'recycledLure'),
      ).toBe(false);

      const activeSet1 = new Set(cycle1.activeBoxWords);
      for (const probe of cycle1.probes) {
        expect(probe.expectedInBox).toBe(activeSet1.has(probe.word));
      }

      // Cycle 2 with priorCycleWords = cycle1.activeBoxWords
      const cycle2 = generateWordMemoBoxCycle(
        p,
        locale,
        cycle1.activeBoxWords,
        rng,
      );
      const activeSet2 = new Set(cycle2.activeBoxWords);
      for (const probe of cycle2.probes) {
        expect(probe.expectedInBox).toBe(activeSet2.has(probe.word));
        if (probe.kind === 'recycledLure') {
          expect(activeSet1.has(probe.word)).toBe(true);
          expect(activeSet2.has(probe.word)).toBe(false);
        }
      }
    }
  });

  it('animates MEMORIZE_STEP, supports multi-probe cycles, and advances Practice via update(dtMs)', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<WordMemoBoxParams>(38, 'hard');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const ctrl = new WordMemoBoxController(
      { ...config, warmUpRounds: 0 },
      'hu',
      sound,
      { startDifficulty: 10 }, // wordsBetweenProbes=4, probesPerCycle=3
      clock,
      createSeededRng(3802),
    );

    ctrl.start();
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.MEMORIZE_STEP);
    const r1 = ctrl.getRoundSnapshot();
    expect(r1.cycle.enteringWords).toHaveLength(4);
    expect(r1.cycle.probes).toHaveLength(3);

    const stepMs = Math.max(
      450,
      Math.round((r1.cycle.enterDurationMs + 500) / 1.25),
    );
    for (let i = 0; i < 4; i++) {
      clock.advanceBy(stepMs);
    }
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.INPUT);

    const { ctx, drawnTexts } = createMockCanvas2dContext();
    ctrl.render(ctx, { width: 360, height: 480, dpr: 1 });
    expect(
      drawnTexts.some((t) => t.includes('Benne van a dobozban: „')),
    ).toBe(true);

    // Answer all 3 probes correctly
    const hudStates: number[] = [];
    const unsubHud = ctrl.subscribeHud((s) => hudStates.push(s.state));
    for (let p = 0; p < 3; p++) {
      const snap = ctrl.getRoundSnapshot();
      const probe = snap.cycle.probes[snap.probeIdx];
      if (p % 2 === 0) {
        const rect = probe.expectedInBox
          ? snap.layout.yesRect
          : snap.layout.noRect;
        ctrl.handleInput({
          type: 'pointerdown',
          x: rect.x + rect.width / 2,
          y: rect.y + rect.height / 2,
          pointerId: 1,
          button: 0,
          timestampMs: clock.now(),
        });
      } else {
        ctrl.handleInput({
          type: 'keydown',
          key: probe.expectedInBox ? 'i' : 'n',
          code: 'KeyI',
          repeat: false,
          timestampMs: clock.now(),
        });
      }
      if (p < 2) {
        expect(ctrl.getSnapshot().state).toBe(ExerciseState.INPUT);
      }
    }
    unsubHud();
    expect(hudStates).toContain(ExerciseState.CORRECT_STEP);
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.CORRECT_ANSWER);
    expect(ctrl.getSnapshot().correctRounds).toBe(1);

    ctrl.dispose();
    expect(clock.pendingCount()).toBe(0);

    // Practice mode driven via single large update(dtMs) call advances all study steps cleanly
    const pClock = createManualClock(0);
    const pCtrl = new WordMemoBoxController(
      config,
      'en',
      sound,
      { modeOverride: 'practice', startDifficulty: 10 }, // 4 entering words
      pClock,
      createSeededRng(3803),
    );
    pCtrl.start();
    expect(pCtrl.getSnapshot().state).toBe(ExerciseState.MEMORIZE_STEP);
    pCtrl.update(20000);
    expect(pCtrl.getRoundSnapshot().wordIdx).toBe(4);
    expect(pCtrl.getSnapshot().state).toBe(ExerciseState.INPUT);
    expect(() =>
      pCtrl.render(
        null as unknown as CanvasRenderingContext2D,
        { width: 360, height: 480, dpr: 1 },
      ),
    ).not.toThrow();

    pCtrl.dispose();
    expect(pClock.pendingCount()).toBe(0);
  });

  it('resets per-probe timeout and keeps roundTimeoutMs > 0 across multi-probe cycles on Round 1+', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<WordMemoBoxParams>(38, 'hard');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const ctrl = new WordMemoBoxController(
      { ...config, warmUpRounds: 0 },
      'en',
      sound,
      { startDifficulty: 24 }, // probesPerCycle=5, timeoutMs=(9000-24*150)*0.8=4320
      clock,
      createSeededRng(3804),
    );

    ctrl.start();
    const stepMs0 = Math.max(
      450,
      Math.round((ctrl.getRoundSnapshot().cycle.enterDurationMs + 500) / 1.25),
    );
    for (let i = 0; i < ctrl.getRoundSnapshot().cycle.enteringWords.length; i++) {
      clock.advanceBy(stepMs0);
    }
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.INPUT);
    expect(ctrl.getSnapshot().levelState).toBe('NEW');

    // Finish Round 0 so Round 1 enters levelState === 'SAME' with active timeoutTimer
    for (let p = 0; p < ctrl.getRoundSnapshot().cycle.probes.length; p++) {
      const snap = ctrl.getRoundSnapshot();
      const probe = snap.cycle.probes[snap.probeIdx];
      ctrl.handleInput({
        type: 'keydown',
        key: probe.expectedInBox ? 'y' : 'n',
        code: 'KeyY',
        repeat: false,
        timestampMs: clock.now(),
      });
    }
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.CORRECT_ANSWER);
    expect(ctrl.getSnapshot().levelState).toBe('SAME');

    // Advance to Round 1
    clock.advanceBy(350);
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.MEMORIZE_STEP);
    const stepMs1 = Math.max(
      450,
      Math.round((ctrl.getRoundSnapshot().cycle.enterDurationMs + 500) / 1.25),
    );
    for (let i = 0; i < ctrl.getRoundSnapshot().cycle.enteringWords.length; i++) {
      clock.advanceBy(stepMs1);
    }
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.INPUT);
    expect(ctrl.getSnapshot().roundTimeoutMs).toBe(4320);
    expect(ctrl.getSnapshot().roundTimeLeftMs).toBe(4320);

    // Spend 4000ms on probe 0, then answer correctly -> probe 1 must get a fresh 4320ms window
    clock.advanceBy(4000);
    expect(ctrl.getSnapshot().roundTimeLeftMs).toBe(320);
    const probe0 = ctrl.getRoundSnapshot().cycle.probes[0];
    ctrl.handleInput({
      type: 'keydown',
      key: probe0.expectedInBox ? 'y' : 'n',
      code: 'KeyY',
      repeat: false,
      timestampMs: clock.now(),
    });
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.INPUT);
    expect(ctrl.getRoundSnapshot().probeIdx).toBe(1);
    expect(ctrl.getSnapshot().roundTimeoutMs).toBe(4320);
    expect(ctrl.getSnapshot().roundTimeLeftMs).toBe(4320);

    // 320ms later probe 1 must NOT time out
    clock.advanceBy(320);
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.INPUT);
    expect(ctrl.getSnapshot().totalBadRuns).toBe(0);

    // Full remaining 4000ms expires probe 1 cleanly
    clock.advanceBy(4000);
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.WRONG_ANSWER);
    expect(ctrl.getSnapshot().totalBadRuns).toBe(1);

    ctrl.dispose();
    expect(clock.pendingCount()).toBe(0);
  });
});
