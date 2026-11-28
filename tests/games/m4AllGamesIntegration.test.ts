import { render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { configProvider } from '../../src/config/configProvider.ts';
import type { ChainReactionParams } from '../../src/config/gameConfigs/chainReaction.ts';
import type { FormulaParams } from '../../src/config/gameConfigs/formula.ts';
import type { MathBlitzParams } from '../../src/config/gameConfigs/mathBlitz.ts';
import type { MemoflowParams } from '../../src/config/gameConfigs/memoflow.ts';
import type { ParitaParams } from '../../src/config/gameConfigs/parita.ts';
import type { WordSymbolMemoryParams } from '../../src/config/gameConfigs/wordSymbolMemory.ts';
import type { Locale } from '../../src/config/types.ts';
import {
  CanvasHost,
  ExerciseState,
  SoundService,
  createManualClock,
  type AudioCueEvent,
  type ExerciseHost,
  type HudSnapshot,
} from '../../src/engine/index.ts';
import {
  ALL_PLUGINS,
  ChainReactionController,
  FormulaController,
  M4_PLUGINS,
  MathBlitzController,
  MemoflowController,
  ParitaController,
  WordSymbolMemoryController,
  exerciseRegistry,
  getGameLocale,
  getHudLocale,
} from '../../src/games/index.ts';
import {
  createMockCanvas2dContext,
  createSeededRng,
  getTypedExerciseConfig,
} from './testHelpers.ts';

const MOJIBAKE_REGEX = /[õÕûÛãÃ\uFFFD]/;

function collectStrings(value: unknown): string[] {
  if (typeof value === 'string') {
    return [value];
  }
  if (value && typeof value === 'object') {
    const out: string[] = [];
    for (const v of Object.values(value)) {
      out.push(...collectStrings(v));
    }
    return out;
  }
  return [];
}

describe('M4 All 11 Games Integration, Registry & Bilingual Parity (hu / en)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('registers all 21 unlocked games (19 active + 2 assessmentOnly) in exerciseRegistry', () => {
    const all = exerciseRegistry.getAllExercises();
    expect(all).toHaveLength(21);
    expect(ALL_PLUGINS).toHaveLength(21);
    expect(M4_PLUGINS).toHaveLength(11);

    const active = all.filter((m) => !m.assessmentOnly);
    const assess = all.filter((m) => m.assessmentOnly);
    expect(active).toHaveLength(19);
    expect(assess.map((m) => m.groupId)).toEqual([33, 34]);

    for (const meta of all) {
      expect(meta.unlocked).toBe(true);
    }
  });

  it.each(['hu', 'en'] as const)(
    'mounts and unmounts all 11 M4 plugins cleanly inside CanvasHost in %s locale',
    (locale: Locale) => {
      vi.useFakeTimers();
      const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });

      for (const plugin of M4_PLUGINS) {
        const meta = plugin.meta;
        const config = meta.assessmentOnly
          ? configProvider.getExerciseConfigByWorkoutId(
              meta.workoutIds.assessment![0],
            )
          : configProvider.getExerciseConfig(meta.groupId, 'medium');
        const hosts: ExerciseHost[] = [];
        const huds: HudSnapshot[] = [];

        const { unmount } = render(
          createElement(CanvasHost, {
            plugin,
            config,
            locale,
            sound,
            onHostReady: (h) => hosts.push(h),
            onHudUpdate: (snap) => huds.push(snap),
          }),
        );

        const canvas = screen.getByTestId('exercise-canvas');
        expect(canvas.getAttribute('aria-label')).toBe(meta.id);
        expect(hosts).toHaveLength(1);
        expect(huds.length).toBeGreaterThanOrEqual(1);
        expect(hosts[0].getSnapshot()?.groupId).toBe(meta.groupId);

        const gameI18n = getGameLocale(
          locale,
          meta.id as
            | 'WordSymbolMemory'
            | 'AlphabetSoup'
            | 'Wordsmith'
            | 'VerbalVoyager'
            | 'WordMemoBox'
            | 'ColorCraze'
            | 'Memoflow'
            | 'MathBlitz'
            | 'Formula'
            | 'ChainReaction'
            | 'Parita',
        );
        expect(gameI18n.title.length).toBeGreaterThan(0);
        expect(gameI18n.shortDesc.length).toBeGreaterThan(0);
        expect(gameI18n.instructions.length).toBeGreaterThan(0);
        expect(gameI18n.tutorial.length).toBeGreaterThan(0);
        for (const str of collectStrings(gameI18n.cues)) {
          expect(str.length).toBeGreaterThan(0);
          expect(MOJIBAKE_REGEX.test(str)).toBe(false);
        }

        const hudI18n = getHudLocale(locale);
        expect(hudI18n.score.length).toBeGreaterThan(0);
        expect(MOJIBAKE_REGEX.test(hudI18n.score)).toBe(false);

        unmount();
        vi.advanceTimersByTime(500);
      }
    },
  );

  it('supports WordSymbolMemory 1134/1234 assessment flow and Parita dual-channel cues in hu and en', () => {
    for (const locale of ['hu', 'en'] as const) {
      const clock = createManualClock(0);
      const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });

      // WordSymbolMemory 1134 -> 1234
      const wsm1134 = new WordSymbolMemoryController(
        getTypedExerciseConfig<WordSymbolMemoryParams>(34, 'assessment', 1134),
        locale,
        sound,
        {},
        clock,
        createSeededRng(3409),
      );
      wsm1134.start();
      expect(wsm1134.getSnapshot().state).toBe(ExerciseState.MEMORIZE_STEP);
      expect(() =>
        wsm1134.render(
          null as unknown as CanvasRenderingContext2D,
          { width: 360, height: 480, dpr: 1 },
        ),
      ).not.toThrow();
      wsm1134.dispose();

      const wsm1234 = new WordSymbolMemoryController(
        getTypedExerciseConfig<WordSymbolMemoryParams>(34, 'assessment', 1234),
        locale,
        sound,
        {},
        clock,
        createSeededRng(3410),
      );
      wsm1234.start();
      expect(wsm1234.getSnapshot().state).toBe(ExerciseState.INPUT);
      expect(wsm1234.getSnapshot().silentFeedback).toBe(true);
      wsm1234.dispose();

      // Parita dual-channel audio+visual cues
      const audioCues: AudioCueEvent[] = [];
      const unsub = sound.onAudioCue((c) => {
        if (c.kind === 'speech') audioCues.push(c);
      });
      const parita = new ParitaController(
        getTypedExerciseConfig<ParitaParams>(36, 'medium'),
        locale,
        sound,
        { startDifficulty: 0 },
        clock,
        createSeededRng(3610),
      );
      parita.start();
      expect(audioCues).toHaveLength(1);
      expect(audioCues[0].lang).toBe(locale);
      const { ctx, drawnTexts } = createMockCanvas2dContext();
      parita.render(ctx, { width: 360, height: 480, dpr: 1 });
      const expectedPrefix = locale === 'hu' ? 'Hang:' : 'Audio:';
      expect(drawnTexts.some((t) => t.startsWith(expectedPrefix))).toBe(true);
      for (const t of drawnTexts) {
        expect(MOJIBAKE_REGEX.test(t)).toBe(false);
      }
      unsub();
      parita.dispose();
      expect(clock.pendingCount()).toBe(0);
    }
  });

  it('renders localized Canvas 2D cue text for all 5 Group B games in hu and en with zero mojibake and zero pending timers after dispose', () => {
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });

    const expectedSubstrings: Record<number, Record<Locale, string>> = {
      17: {
        hu: '1-lépéses egyezés',
        en: '1-back',
      },
      9: {
        hu: 'Pótold a hiányzó',
        en: 'Fill the missing',
      },
      12: {
        hu: 'Válassz ki két számot',
        en: 'Pick two numbers',
      },
      7: {
        hu: 'Aktuális érték:',
        en: 'Current value:',
      },
      36: {
        hu: 'Vizuális egyezés',
        en: 'Visual Match',
      },
    };

    for (const locale of ['hu', 'en'] as const) {
      for (const groupId of [17, 9, 12, 7, 36]) {
        const clock = createManualClock(0);
        const rng = createSeededRng(groupId * 131);

        const controller =
          groupId === 17
            ? new MemoflowController(
                getTypedExerciseConfig<MemoflowParams>(17, 'medium'),
                locale,
                sound,
                { startDifficulty: 0 },
                clock,
                rng,
              )
            : groupId === 9
              ? new MathBlitzController(
                  getTypedExerciseConfig<MathBlitzParams>(9, 'medium'),
                  locale,
                  sound,
                  { startDifficulty: 2 },
                  clock,
                  rng,
                )
              : groupId === 12
                ? new FormulaController(
                    getTypedExerciseConfig<FormulaParams>(12, 'medium'),
                    locale,
                    sound,
                    { startDifficulty: 2 },
                    clock,
                    rng,
                  )
                : groupId === 7
                  ? new ChainReactionController(
                      getTypedExerciseConfig<ChainReactionParams>(7, 'medium'),
                      locale,
                      sound,
                      { startDifficulty: 0 },
                      clock,
                      rng,
                    )
                  : new ParitaController(
                      getTypedExerciseConfig<ParitaParams>(36, 'medium'),
                      locale,
                      sound,
                      { startDifficulty: 0 },
                      clock,
                      rng,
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

        expect(
          drawnTexts.some((t) =>
            t.includes(expectedSubstrings[groupId][locale]),
          ),
        ).toBe(true);
        for (const text of drawnTexts) {
          expect(MOJIBAKE_REGEX.test(text)).toBe(false);
        }

        controller.dispose();
        expect(clock.pendingCount()).toBe(0);
      }
    }
  });
});
