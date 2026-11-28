import { describe, expect, it } from 'vitest';
import {
  paritaGameDef,
  type ParitaParams,
} from '../../src/config/gameConfigs/parita.ts';
import {
  ExerciseState,
  SoundService,
  createManualClock,
  type AudioCueEvent,
  type ExerciseRunResult,
} from '../../src/engine/index.ts';
import {
  ParitaController,
  generateParitaBeat,
  type ParitaHistoryEntry,
} from '../../src/games/parita/index.ts';
import {
  createMockCanvas2dContext,
  createSeededRng,
  getTypedExerciseConfig,
} from './testHelpers.ts';

describe('Parita (groupId 36 / 236, 136, 336)', () => {
  it('supports all 35 levels (1-back..7-back) with colorblind-safe visual symbols and digits 1..9', () => {
    expect(paritaGameDef.levels).toHaveLength(35);
    expect(paritaGameDef.meta.accessibility.UsesColors).toBe(false);

    const rng = createSeededRng(3601);
    for (let d = 0; d < paritaGameDef.levels.length; d += 5) {
      const p = paritaGameDef.levels[d].params;
      const history: ParitaHistoryEntry[] = [];
      for (let i = 0; i < p.nBack; i++) {
        const beat = generateParitaBeat(p, history, rng);
        expect(beat.isPriming).toBe(true);
        expect(beat.audioDigit).toBeGreaterThanOrEqual(1);
        expect(beat.audioDigit).toBeLessThanOrEqual(9);
        history.push({
          visualSymbolIdx: beat.visualSymbolIdx,
          audioDigit: beat.audioDigit,
        });
      }
      const evalBeat = generateParitaBeat(p, history, rng);
      expect(evalBeat.isPriming).toBe(false);
      const target = history[history.length - p.nBack];
      expect(evalBeat.isVisualMatch).toBe(
        evalBeat.visualSymbolIdx === target.visualSymbolIdx,
      );
      expect(evalBeat.isAudioMatch).toBe(
        evalBeat.audioDigit === target.audioDigit,
      );
    }
  });

  it('calls SoundService.speakDigit, renders localized audioFallbackBadge during stimulus and clears during ISI', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<ParitaParams>(36, 'medium');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const cues: AudioCueEvent[] = [];
    const unsub = sound.onAudioCue((c) => cues.push(c));

    const ctrl = new ParitaController(
      { ...config, warmUpRounds: 0 },
      'hu',
      sound,
      { startDifficulty: 0 }, // 1-back
      clock,
      createSeededRng(3602),
    );
    ctrl.start();

    const speechCues = cues.filter((c) => c.kind === 'speech');
    expect(speechCues.length).toBeGreaterThanOrEqual(1);
    const digit = speechCues[0].digit!;
    expect(digit).toBeGreaterThanOrEqual(1);
    expect(digit).toBeLessThanOrEqual(9);
    expect(speechCues[0].lang).toBe('hu');

    // During stimulusDurationMs, audioFallbackBadge is visible
    const cStim = createMockCanvas2dContext();
    ctrl.render(cStim.ctx, { width: 360, height: 480, dpr: 1 });
    expect(
      cStim.drawnTexts.some((t) => t.includes(`Hang: ${digit}`)),
    ).toBe(true);
    expect(cStim.drawnTexts).toContain('Vizuális egyezés');
    expect(cStim.drawnTexts).toContain('Hang egyezés');

    // Advance past stimulusDurationMs into ISI -> symbol & audioFallbackBadge clear
    const stimMs = config.levels[0].params.stimulusDurationMs;
    clock.advanceBy(stimMs + 50);
    expect(ctrl.getRoundSnapshot().stimulusVisible).toBe(false);
    const cIsi = createMockCanvas2dContext();
    ctrl.render(cIsi.ctx, { width: 360, height: 480, dpr: 1 });
    expect(
      cIsi.drawnTexts.some((t) => t.includes(`Hang: ${digit}`)),
    ).toBe(false);

    unsub();
    ctrl.dispose();
    expect(clock.pendingCount()).toBe(0);
  });

  it('evaluates neither-match beats as CORRECT on timeout/beat-end and records dual-channel customMetrics', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<ParitaParams>(36, 'medium');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const ctrl = new ParitaController(
      { ...config, warmUpRounds: 0 },
      'en',
      sound,
      { startDifficulty: 0 },
      clock,
      createSeededRng(3603),
    );

    const results: ExerciseRunResult[] = [];
    ctrl.onComplete((r) => results.push(r));

    ctrl.start();
    const beatMs = config.levels[0].timeoutMs;

    // 1 priming beat
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.MEMORIZE_STEP);
    clock.advanceBy(beatMs);
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.INPUT);

    // Run 10 beats, answering accurately per channel (including pressing NEITHER when neither matches!)
    let sawNeitherCorrect = false;
    let sawMatchCorrect = false;
    for (let i = 0; i < 10; i++) {
      const snap = ctrl.getRoundSnapshot();
      const curBeatMs =
        config.levels[ctrl.getSnapshot().currentDifficulty].timeoutMs;
      if (snap.state === ExerciseState.MEMORIZE_STEP) {
        clock.advanceBy(curBeatMs);
        continue;
      }
      expect(snap.state).toBe(ExerciseState.INPUT);
      const { isVisualMatch, isAudioMatch } = snap.beat;

      if (isVisualMatch) {
        ctrl.handleInput({
          type: 'keydown',
          key: 'v',
          code: 'KeyV',
          repeat: false,
          timestampMs: clock.now(),
        });
      }
      if (isAudioMatch) {
        ctrl.handleInput({
          type: 'keydown',
          key: 'h',
          code: 'KeyH',
          repeat: false,
          timestampMs: clock.now(),
        });
      }

      const prevCorrect = ctrl.getSnapshot().correctRounds;
      // Let beat expire (triggers onTimeout(INPUT) in timed non-mercy rounds, or beat timer in mercy rounds)
      clock.advanceBy(curBeatMs);
      expect(ctrl.getSnapshot().state).toBe(ExerciseState.CORRECT_ANSWER);
      expect(ctrl.getSnapshot().correctRounds).toBe(prevCorrect + 1);

      if (!isVisualMatch && !isAudioMatch) {
        sawNeitherCorrect = true;
      } else {
        sawMatchCorrect = true;
      }

      // Advance feedback delay to next beat
      clock.advanceBy(280);
    }

    expect(sawNeitherCorrect).toBe(true);
    expect(sawMatchCorrect).toBe(true);

    ctrl.abort();
    expect(results).toHaveLength(1);
    const m = results[0].customMetrics!;
    expect(m.visualCorrectRejections).toBeGreaterThanOrEqual(1);
    expect(m.audioCorrectRejections).toBeGreaterThanOrEqual(1);
    expect(m.nBack).toBeGreaterThanOrEqual(1);

    ctrl.dispose();
    expect(clock.pendingCount()).toBe(0);
  });

  it('handles Easy mode beat completion via update(dtMs) and null ctx safely', () => {
    const clock = createManualClock(0);
    const easyConfig = getTypedExerciseConfig<ParitaParams>(36, 'easy');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const ctrl = new ParitaController(
      { ...easyConfig, warmUpRounds: 0 },
      'en',
      sound,
      { startDifficulty: 0 },
      clock,
      createSeededRng(3604),
    );
    ctrl.start();

    expect(() =>
      ctrl.render(
        null as unknown as CanvasRenderingContext2D,
        { width: 360, height: 480, dpr: 1 },
      ),
    ).not.toThrow();

    const beatMs = Math.round(
      (easyConfig.levels[0].params.stimulusDurationMs +
        easyConfig.levels[0].params.isiMs) /
        easyConfig.animationSpeedFactor,
    );

    // Advance priming beat via update(dtMs)
    ctrl.update(beatMs + 10);
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.INPUT);

    // Respond matching current beat flags via pointer
    const snap = ctrl.getRoundSnapshot();
    if (snap.beat.isVisualMatch) {
      const r = snap.layout.visualMatchRect;
      ctrl.handleInput({
        type: 'pointerdown',
        x: r.x + r.width / 2,
        y: r.y + r.height / 2,
        pointerId: 1,
        button: 0,
        timestampMs: clock.now(),
      });
    }
    if (snap.beat.isAudioMatch) {
      const r = snap.layout.audioMatchRect;
      ctrl.handleInput({
        type: 'pointerdown',
        x: r.x + r.width / 2,
        y: r.y + r.height / 2,
        pointerId: 1,
        button: 0,
        timestampMs: clock.now(),
      });
    }

    ctrl.update(beatMs + 10);
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.CORRECT_ANSWER);

    ctrl.dispose();
    expect(clock.pendingCount()).toBe(0);
  });
});
