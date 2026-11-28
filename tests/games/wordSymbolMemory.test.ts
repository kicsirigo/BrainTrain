import { beforeEach, describe, expect, it } from 'vitest';
import { configProvider } from '../../src/config/configProvider.ts';
import {
  wordSymbolMemoryGameDef,
  type WordSymbolMemoryParams,
} from '../../src/config/gameConfigs/wordSymbolMemory.ts';
import {
  ExerciseState,
  SoundService,
  createManualClock,
  type AudioCueEvent,
  type ExerciseRunResult,
} from '../../src/engine/index.ts';
import {
  WORD_SYMBOL_CATALOG,
  WordSymbolMemoryController,
  clearWordSymbolMemoryStudySet,
  generateWordSymbolMemorySession,
} from '../../src/games/wordSymbolMemory/index.ts';
import {
  createMockCanvas2dContext,
  createSeededRng,
  getTypedExerciseConfig,
} from './testHelpers.ts';

describe('WordSymbolMemory (groupId 34 / Assessments 1134 & 1234)', () => {
  beforeEach(() => {
    clearWordSymbolMemoryStudySet();
  });

  it('defines >= 35 distinct symbols, enforces assessmentOnly, and generates 75-item disjoint test sessions', () => {
    expect(wordSymbolMemoryGameDef.meta.assessmentOnly).toBe(true);
    expect(WORD_SYMBOL_CATALOG.length).toBeGreaterThanOrEqual(35);
    expect(new Set(WORD_SYMBOL_CATALOG.map((s) => s.id)).size).toBe(
      WORD_SYMBOL_CATALOG.length,
    );

    expect(() => configProvider.getExerciseConfig(34, 'easy')).toThrow();
    expect(() => configProvider.getExerciseConfig(34, 'medium')).toThrow();
    expect(() => configProvider.getExerciseConfig(34, 'hard')).toThrow();

    const rng = createSeededRng(3401);
    const l1 = wordSymbolMemoryGameDef.levels[1].params;
    for (const locale of ['hu', 'en'] as const) {
      const session = generateWordSymbolMemorySession(l1, locale, rng);
      expect(session.studyItems).toHaveLength(35);
      expect(session.targetWords).toHaveLength(20);
      expect(session.targetSymbolIds).toHaveLength(15);
      expect(session.probes).toHaveLength(75);
      expect(session.probes.filter((p) => p.isTarget)).toHaveLength(35);
      expect(session.probes.filter((p) => !p.isTarget)).toHaveLength(40);

      // Targets and lures must be strictly disjoint
      const wordTargetSet = new Set(session.targetWords);
      for (const wl of session.wordLuresUsed) {
        expect(wordTargetSet.has(wl)).toBe(false);
      }
      const symTargetSet = new Set(session.targetSymbolIds);
      for (const sl of session.symbolLuresUsed) {
        expect(symTargetSet.has(sl)).toBe(false);
      }
    }
  });

  it('runs 1134 Practice (10 probes) then silent Test (35 study + 75 probes) with raw 0..75 score and persists study set for 1234', () => {
    const clock = createManualClock(0);
    const cfg1134 = getTypedExerciseConfig<WordSymbolMemoryParams>(
      34,
      'assessment',
      1134,
    );
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const cues: AudioCueEvent[] = [];
    sound.onAudioCue((ev) => cues.push(ev));

    const ctrl1134 = new WordSymbolMemoryController(
      cfg1134,
      'hu',
      sound,
      {},
      clock,
      createSeededRng(3402),
    );
    let res1134: ExerciseRunResult | null = null;
    ctrl1134.onComplete((r) => {
      res1134 = r;
    });

    ctrl1134.start();
    expect(ctrl1134.getRoundSnapshot().assessmentPhase).toBe('practice');
    expect(ctrl1134.getSnapshot().state).toBe(ExerciseState.MEMORIZE_STEP);
    expect(ctrl1134.getSnapshot().levelTimeLeftMs).toBe(0);

    // Practice memorize: 5 items * 2000ms
    for (let i = 0; i < 5; i++) {
      clock.advanceBy(2000);
    }
    expect(ctrl1134.getSnapshot().state).toBe(ExerciseState.INPUT);
    expect(ctrl1134.getRoundSnapshot().session.probes).toHaveLength(10);

    // Complete 10 practice probes (must NOT affect totalRounds or score)
    for (let p = 0; p < 10; p++) {
      const probe = ctrl1134.getRoundSnapshot().session.probes[p];
      ctrl1134.handleInput({
        type: 'keydown',
        key: probe.isTarget ? 'i' : 'n',
        code: probe.isTarget ? 'KeyI' : 'KeyN',
        repeat: false,
        timestampMs: clock.now(),
      });
      expect(ctrl1134.getSnapshot().totalRounds).toBe(0);
      expect(ctrl1134.getSnapshot().score).toBe(0);
      clock.advanceBy(250);
    }

    // Now in Level 1 silent Test phase
    expect(ctrl1134.getRoundSnapshot().assessmentPhase).toBe('test');
    expect(ctrl1134.getSnapshot().silentFeedback).toBe(true);
    expect(ctrl1134.getSnapshot().state).toBe(ExerciseState.MEMORIZE_STEP);
    const studiedTargets1134 = {
      words: [...ctrl1134.getRoundSnapshot().session.targetWords],
      symbols: [...ctrl1134.getRoundSnapshot().session.targetSymbolIds],
    };
    expect(studiedTargets1134.words).toHaveLength(20);
    expect(studiedTargets1134.symbols).toHaveLength(15);

    // Advance 35 study items * 2000ms
    for (let i = 0; i < 35; i++) {
      clock.advanceBy(2000);
    }
    expect(ctrl1134.getSnapshot().state).toBe(ExerciseState.INPUT);

    cues.length = 0;
    let expectedCorrect = 0;
    for (let p = 0; p < 75; p++) {
      const snap = ctrl1134.getRoundSnapshot();
      const probe = snap.session.probes[snap.probeIdx];
      const answerCorrectly = p < 60; // 60 hits, 15 misses
      if (answerCorrectly) {
        expectedCorrect += 1;
      }
      const chooseYes = answerCorrectly ? probe.isTarget : !probe.isTarget;
      const btnRect = chooseYes ? snap.layout.yesRect : snap.layout.noRect;
      ctrl1134.handleInput({
        type: 'pointerdown',
        x: btnRect.x + btnRect.width / 2,
        y: btnRect.y + btnRect.height / 2,
        pointerId: 1,
        button: 0,
        timestampMs: clock.now(),
      });
      expect(ctrl1134.getSnapshot().score).toBe(expectedCorrect);
      if (p < 74) {
        clock.advanceBy(80);
      }
    }

    expect(res1134).not.toBeNull();
    expect(res1134!.workoutId).toBe(1134);
    expect(res1134!.totalRounds).toBe(75);
    expect(res1134!.correctRounds).toBe(60);
    expect(res1134!.score).toBe(60);
    expect(
      cues.some((c) => c.tone === 'correct' || c.tone === 'wrong'),
    ).toBe(false);
    ctrl1134.dispose();
    expect(clock.pendingCount()).toBe(0);

    // Now launch Delayed Recall 1234 -> skips memorize & tests EXACT same 35 targets!
    const clock2 = createManualClock(0);
    const cfg1234 = getTypedExerciseConfig<WordSymbolMemoryParams>(
      34,
      'assessment',
      1234,
    );
    const ctrl1234 = new WordSymbolMemoryController(
      cfg1234,
      'hu',
      sound,
      {},
      clock2,
      createSeededRng(3403),
    );
    let res1234: ExerciseRunResult | null = null;
    ctrl1234.onComplete((r) => {
      res1234 = r;
    });

    ctrl1234.start();
    expect(ctrl1234.getRoundSnapshot().assessmentPhase).toBe('test');
    expect(ctrl1234.getSnapshot().silentFeedback).toBe(true);
    expect(ctrl1234.getSnapshot().state).toBe(ExerciseState.INPUT);
    expect(ctrl1234.getRoundSnapshot().session.targetWords).toEqual(
      studiedTargets1134.words,
    );
    expect(ctrl1234.getRoundSnapshot().session.targetSymbolIds).toEqual(
      studiedTargets1134.symbols,
    );
    expect(ctrl1234.getRoundSnapshot().session.probes).toHaveLength(75);

    // Answer all 75 probes accurately
    for (let p = 0; p < 75; p++) {
      const snap = ctrl1234.getRoundSnapshot();
      const probe = snap.session.probes[snap.probeIdx];
      ctrl1234.handleInput({
        type: 'keydown',
        key: probe.isTarget ? 'ArrowLeft' : 'ArrowRight',
        code: probe.isTarget ? 'ArrowLeft' : 'ArrowRight',
        repeat: false,
        timestampMs: clock2.now(),
      });
      if (p < 74) {
        clock2.advanceBy(80);
      }
    }

    expect(res1234).not.toBeNull();
    expect(res1234!.workoutId).toBe(1234);
    expect(res1234!.totalRounds).toBe(75);
    expect(res1234!.correctRounds).toBe(75);
    expect(res1234!.score).toBe(75);
    ctrl1234.dispose();
    expect(clock2.pendingCount()).toBe(0);
  });

  it('supports standalone 1234 fallback, practice update(dtMs), and null ctx rendering safely', () => {
    const clock = createManualClock(0);
    const cfg1234 = getTypedExerciseConfig<WordSymbolMemoryParams>(
      34,
      'assessment',
      1234,
    );
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const ctrl = new WordSymbolMemoryController(
      cfg1234,
      'en',
      sound,
      {},
      clock,
      createSeededRng(3404),
    );
    ctrl.start();
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.INPUT);
    expect(() =>
      ctrl.render(
        null as unknown as CanvasRenderingContext2D,
        { width: 360, height: 480, dpr: 1 },
      ),
    ).not.toThrow();

    const { ctx, drawnTexts } = createMockCanvas2dContext();
    ctrl.render(ctx, { width: 360, height: 480, dpr: 1 });
    expect(
      drawnTexts.some((t) => t.includes('Did you see this item earlier?')),
    ).toBe(true);
    ctrl.dispose();
    expect(clock.pendingCount()).toBe(0);

    // Practice mode via update(dtMs) never hangs
    const pClock = createManualClock(0);
    const cfg1134 = getTypedExerciseConfig<WordSymbolMemoryParams>(
      34,
      'assessment',
      1134,
    );
    const pCtrl = new WordSymbolMemoryController(
      cfg1134,
      'en',
      sound,
      { modeOverride: 'practice' },
      pClock,
      createSeededRng(3405),
    );
    pCtrl.start();
    expect(pCtrl.getSnapshot().state).toBe(ExerciseState.MEMORIZE_STEP);
    pCtrl.update(20000);
    expect(pCtrl.getRoundSnapshot().studyIdx).toBe(10);
    pCtrl.update(50000);
    expect(pCtrl.getRoundSnapshot().studyIdx).toBe(35);
    expect(pCtrl.getSnapshot().state).toBe(ExerciseState.INPUT);
    pCtrl.dispose();
    expect(pClock.pendingCount()).toBe(0);

    // 1134 Assessment Practice phase (5 items * 2000ms): single update(20000) advances all 5 items to INPUT
    const aClock = createManualClock(0);
    const aCtrl = new WordSymbolMemoryController(
      cfg1134,
      'en',
      sound,
      {},
      aClock,
      createSeededRng(3406),
    );
    aCtrl.start();
    expect(aCtrl.getRoundSnapshot().assessmentPhase).toBe('practice');
    expect(aCtrl.getSnapshot().state).toBe(ExerciseState.MEMORIZE_STEP);
    aCtrl.update(20000);
    expect(aCtrl.getRoundSnapshot().studyIdx).toBe(5);
    expect(aCtrl.getSnapshot().state).toBe(ExerciseState.INPUT);
    aCtrl.dispose();
    expect(aClock.pendingCount()).toBe(0);
  });
});
