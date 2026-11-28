import { render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { configProvider } from '../../src/config/configProvider.ts';
import type { MemoboxParams } from '../../src/config/gameConfigs/memobox.ts';
import type { MissingLinkParams } from '../../src/config/gameConfigs/missingLink.ts';
import type { QuickSwitchParams } from '../../src/config/gameConfigs/quickSwitch.ts';
import type { ShufflerParams } from '../../src/config/gameConfigs/shuffler.ts';
import type { SymbolismParams } from '../../src/config/gameConfigs/symbolism.ts';
import type { Locale } from '../../src/config/types.ts';
import {
  CanvasHost,
  SoundService,
  createManualClock,
  type ExerciseHost,
  type HudSnapshot,
} from '../../src/engine/index.ts';
import {
  M3_PLUGINS,
  MemoboxController,
  MissingLinkController,
  QuickSwitchController,
  ShufflerController,
  SymbolismController,
  createExerciseRegistry,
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

describe('M3 All 10 Games Integration & Bilingual Parity (hu / en)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('registers all 10 unlocked M3 games in both M3_PLUGINS and exerciseRegistry with zero auth/paywall gating', () => {
    const m3Reg = createExerciseRegistry(M3_PLUGINS);
    const m3All = m3Reg.getAllExercises();
    expect(m3All).toHaveLength(10);
    expect(m3All.map((m) => m.groupId)).toEqual([
      25, 21, 22, 5, 13, 33, 32, 11, 1, 19,
    ]);
    for (const meta of m3All) {
      expect(meta.unlocked).toBe(true);
      expect(exerciseRegistry.hasExercise(meta.groupId)).toBe(true);
      expect(exerciseRegistry.getExercise(meta.groupId).meta.unlocked).toBe(
        true,
      );
    }
  });

  it.each(['hu', 'en'] as const)(
    'mounts and unmounts all 10 M3 plugins cleanly inside CanvasHost in %s locale',
    (locale: Locale) => {
      vi.useFakeTimers();
      const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
      const m3Reg = createExerciseRegistry(M3_PLUGINS);

      for (const meta of m3Reg.getAllExercises()) {
        const plugin = m3Reg.getExercise(meta.groupId);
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
            | 'QuantumLeap'
            | 'PathFinder'
            | 'PathFinderReverse'
            | 'Rotator'
            | 'FormFusion'
            | 'MissingLink'
            | 'QuickSwitch'
            | 'Symbolism'
            | 'Memobox'
            | 'Shuffler',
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

  it('renders localized Canvas 2D cue text for all 5 Group B games in hu and en with zero mojibake and zero pending timers after dispose', () => {
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });

    const expectedSubstrings: Record<number, Record<Locale, string>> = {
      33: {
        hu: 'Válaszd ki a jobb alsó',
        en: 'Select the pattern',
      },
      32: {
        hu: 'Következő szabály:',
        en: 'Next rule:',
      },
      11: {
        hu: 'Párosítsd a szimbólumot',
        en: 'Match the symbol',
      },
      1: {
        hu: 'Figyelj és jegyezd meg!',
        en: 'Watch and memorize!',
      },
      19: {
        hu: 'Jegyezd meg a megjelölt kártyát!',
        en: 'Memorize the marked card!',
      },
    };

    for (const locale of ['hu', 'en'] as const) {
      for (const groupId of [33, 32, 11, 1, 19]) {
        const clock = createManualClock(0);
        const rng = createSeededRng(groupId * 97);

        const controller =
          groupId === 33
            ? new MissingLinkController(
                getTypedExerciseConfig<MissingLinkParams>(
                  33,
                  'assessment',
                  1133,
                ),
                locale,
                sound,
                {},
                clock,
                rng,
              )
            : groupId === 32
              ? new QuickSwitchController(
                  getTypedExerciseConfig<QuickSwitchParams>(32, 'medium'),
                  locale,
                  sound,
                  { startDifficulty: 2 },
                  clock,
                  rng,
                )
              : groupId === 11
                ? new SymbolismController(
                    getTypedExerciseConfig<SymbolismParams>(11, 'medium'),
                    locale,
                    sound,
                    { startDifficulty: 2 },
                    clock,
                    rng,
                  )
                : groupId === 1
                  ? new MemoboxController(
                      getTypedExerciseConfig<MemoboxParams>(1, 'medium'),
                      locale,
                      sound,
                      { startDifficulty: 2 },
                      clock,
                      rng,
                    )
                  : new ShufflerController(
                      getTypedExerciseConfig<ShufflerParams>(19, 'medium'),
                      locale,
                      sound,
                      { startDifficulty: 2 },
                      clock,
                      rng,
                    );

        controller.start();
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
