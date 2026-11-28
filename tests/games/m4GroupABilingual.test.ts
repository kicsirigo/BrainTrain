import { render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { configProvider } from '../../src/config/configProvider.ts';
import type { AlphabetSoupParams } from '../../src/config/gameConfigs/alphabetSoup.ts';
import type { ColorCrazeParams } from '../../src/config/gameConfigs/colorCraze.ts';
import type { VerbalVoyagerParams } from '../../src/config/gameConfigs/verbalVoyager.ts';
import type { WordMemoBoxParams } from '../../src/config/gameConfigs/wordMemoBox.ts';
import type { WordSymbolMemoryParams } from '../../src/config/gameConfigs/wordSymbolMemory.ts';
import type { WordsmithParams } from '../../src/config/gameConfigs/wordsmith.ts';
import type { Locale } from '../../src/config/types.ts';
import {
  CanvasHost,
  SoundService,
  createManualClock,
  type ExerciseHost,
  type HudSnapshot,
} from '../../src/engine/index.ts';
import {
  AlphabetSoupController,
  alphabetSoupPlugin,
} from '../../src/games/alphabetSoup/index.ts';
import {
  ColorCrazeController,
  colorCrazePlugin,
} from '../../src/games/colorCraze/index.ts';
import { getGameLocale, getHudLocale } from '../../src/games/shared/index.ts';
import {
  VerbalVoyagerController,
  verbalVoyagerPlugin,
} from '../../src/games/verbalVoyager/index.ts';
import {
  WordMemoBoxController,
  wordMemoBoxPlugin,
} from '../../src/games/wordMemoBox/index.ts';
import {
  WordSymbolMemoryController,
  wordSymbolMemoryPlugin,
} from '../../src/games/wordSymbolMemory/index.ts';
import {
  WordsmithController,
  wordsmithPlugin,
} from '../../src/games/wordsmith/index.ts';
import {
  createMockCanvas2dContext,
  createSeededRng,
  getTypedExerciseConfig,
} from './testHelpers.ts';

const MOJIBAKE_REGEX = /[õÕûÛãÃ\uFFFD]/;

const M4_GROUP_A_PLUGINS = [
  wordSymbolMemoryPlugin,
  alphabetSoupPlugin,
  wordsmithPlugin,
  verbalVoyagerPlugin,
  wordMemoBoxPlugin,
  colorCrazePlugin,
] as const;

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

describe('M4 Group A Bilingual Parity & CanvasHost Integration (hu / en)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it.each(['hu', 'en'] as const)(
    'mounts and unmounts all 6 M4 Group A plugins cleanly inside CanvasHost in %s locale',
    (locale: Locale) => {
      vi.useFakeTimers();
      const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });

      for (const plugin of M4_GROUP_A_PLUGINS) {
        const meta = plugin.meta;
        expect(meta.unlocked).toBe(true);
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
            | 'ColorCraze',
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

  it('renders localized Canvas 2D cue text for all 6 Group A games in hu and en with zero mojibake and zero pending timers after dispose', () => {
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });

    const expectedSubstrings: Record<number, Record<Locale, string>> = {
      34: {
        hu: 'Jegyezd meg ezeket a szavakat!',
        en: 'Memorize these words!',
      },
      4: {
        hu: 'Alkoss értelmes magyar szavakat a csempékből!',
        en: 'Form valid English words from the tiles!',
      },
      27: {
        hu: 'Válaszd ki minden helyre a helyes betűt!',
        en: 'Pick the correct letter for each slot!',
      },
      29: {
        hu: 'Melyik szó',
        en: 'Which word',
      },
      38: {
        hu: 'Figyeld a dobozba kerülő szavakat!',
        en: 'Watch the words entering the box!',
      },
      23: {
        hu: 'Egyezés: SZÍN',
        en: 'Match: COLOR',
      },
    };

    for (const locale of ['hu', 'en'] as const) {
      for (const groupId of [34, 4, 27, 29, 38, 23]) {
        const clock = createManualClock(0);
        const rng = createSeededRng(groupId * 113);

        const controller =
          groupId === 34
            ? new WordSymbolMemoryController(
                getTypedExerciseConfig<WordSymbolMemoryParams>(
                  34,
                  'assessment',
                  1134,
                ),
                locale,
                sound,
                {},
                clock,
                rng,
              )
            : groupId === 4
              ? new AlphabetSoupController(
                  getTypedExerciseConfig<AlphabetSoupParams>(4, 'medium'),
                  locale,
                  sound,
                  { startDifficulty: 2 },
                  clock,
                  rng,
                )
              : groupId === 27
                ? new WordsmithController(
                    getTypedExerciseConfig<WordsmithParams>(27, 'medium'),
                    locale,
                    sound,
                    { startDifficulty: 2 },
                    clock,
                    rng,
                  )
                : groupId === 29
                  ? new VerbalVoyagerController(
                      getTypedExerciseConfig<VerbalVoyagerParams>(29, 'medium'),
                      locale,
                      sound,
                      { startDifficulty: 6 },
                      clock,
                      rng,
                    )
                  : groupId === 38
                    ? new WordMemoBoxController(
                        getTypedExerciseConfig<WordMemoBoxParams>(38, 'medium'),
                        locale,
                        sound,
                        { startDifficulty: 2 },
                        clock,
                        rng,
                      )
                    : new ColorCrazeController(
                        getTypedExerciseConfig<ColorCrazeParams>(23, 'medium'),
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
            t.toLowerCase().includes(expectedSubstrings[groupId][locale].toLowerCase()),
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
