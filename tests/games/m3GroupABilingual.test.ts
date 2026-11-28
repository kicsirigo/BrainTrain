import { render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { configProvider } from '../../src/config/configProvider.ts';
import type { FormFusionParams } from '../../src/config/gameConfigs/formFusion.ts';
import type { PathFinderParams } from '../../src/config/gameConfigs/pathFinder.ts';
import type { QuantumLeapParams } from '../../src/config/gameConfigs/quantumLeap.ts';
import type { RotatorParams } from '../../src/config/gameConfigs/rotator.ts';
import type { Locale } from '../../src/config/types.ts';
import {
  CanvasHost,
  SoundService,
  createManualClock,
  type ExerciseHost,
  type HudSnapshot,
} from '../../src/engine/index.ts';
import {
  FormFusionController,
  M3_GROUP_A_PLUGINS,
  PathFinderController,
  QuantumLeapController,
  RotatorController,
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

describe('M3 Group A Bilingual Parity & CanvasHost Integration (hu / en)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it.each(['hu', 'en'] as const)(
    'mounts and unmounts all 5 Group A plugins cleanly inside CanvasHost in %s locale',
    (locale: Locale) => {
      vi.useFakeTimers();
      const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });

      for (const groupPlugin of M3_GROUP_A_PLUGINS) {
        const meta = groupPlugin.meta;
        const plugin = exerciseRegistry.getExercise(meta.groupId);
        const config = configProvider.getExerciseConfig(meta.groupId, 'medium');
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

        // Verify i18n title, instructions, tutorial, cues & HUD labels are non-empty & mojibake-free
        const gameI18n = getGameLocale(
          locale,
          meta.id as
            | 'QuantumLeap'
            | 'PathFinder'
            | 'PathFinderReverse'
            | 'Rotator'
            | 'FormFusion',
        );
        expect(gameI18n.title.length).toBeGreaterThan(0);
        expect(gameI18n.shortDesc.length).toBeGreaterThan(0);
        expect(gameI18n.instructions.length).toBeGreaterThan(0);
        expect(gameI18n.tutorial.length).toBeGreaterThan(0);
        for (const val of Object.values(gameI18n.cues)) {
          expect(typeof val).toBe('string');
          expect(val.length).toBeGreaterThan(0);
          expect(MOJIBAKE_REGEX.test(val)).toBe(false);
        }

        const hudI18n = getHudLocale(locale);
        expect(hudI18n.score.length).toBeGreaterThan(0);
        expect(MOJIBAKE_REGEX.test(hudI18n.score)).toBe(false);

        unmount();
        vi.advanceTimersByTime(500);
      }
    },
  );

  it('renders localized Canvas 2D cue text for all 5 games in hu and en with zero mojibake and zero pending timers after dispose', () => {
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });

    const expectedCueSubstrings: Record<
      number,
      Record<Locale, string>
    > = {
      25: {
        hu: 'Kövesd a középső nyilat!',
        en: 'Follow the center arrow!',
      },
      21: {
        hu: 'Figyeld az útvonalat!',
        en: 'Watch the path!',
      },
      22: {
        hu: 'Figyeld az útvonalat!',
        en: 'Watch the path!',
      },
      5: {
        hu: 'Keresd meg a referencia 3×3-as mintát!',
        en: 'Find the matching 3×3 reference matrix!',
      },
      13: {
        hu: 'Válaszd ki az eredménymintát!',
        en: 'Select the resulting pattern!',
      },
    };

    for (const locale of ['hu', 'en'] as const) {
      for (const groupId of [25, 21, 22, 5, 13]) {
        const clock = createManualClock(0);
        const rng = createSeededRng(groupId * 100);

        const controller =
          groupId === 25
            ? new QuantumLeapController(
                getTypedExerciseConfig<QuantumLeapParams>(groupId, 'medium'),
                locale,
                sound,
                { startDifficulty: 2 },
                clock,
                rng,
              )
            : groupId === 21 || groupId === 22
              ? new PathFinderController(
                  getTypedExerciseConfig<PathFinderParams>(groupId, 'medium'),
                  locale,
                  sound,
                  { startDifficulty: 2 },
                  clock,
                  rng,
                )
              : groupId === 5
                ? new RotatorController(
                    getTypedExerciseConfig<RotatorParams>(groupId, 'medium'),
                    locale,
                    sound,
                    { startDifficulty: 2 },
                    clock,
                    rng,
                  )
                : new FormFusionController(
                    getTypedExerciseConfig<FormFusionParams>(groupId, 'medium'),
                    locale,
                    sound,
                    { startDifficulty: 2 },
                    clock,
                    rng,
                  );

        controller.start();
        const { ctx, drawnTexts } = createMockCanvas2dContext();
        controller.render(ctx, { width: 360, height: 480, dpr: 1 });

        const expected = expectedCueSubstrings[groupId][locale];
        expect(drawnTexts.some((t) => t.includes(expected))).toBe(true);
        for (const text of drawnTexts) {
          expect(MOJIBAKE_REGEX.test(text)).toBe(false);
        }

        // Check Hungarian proper UTF-8 diacritics specifically on PathFinderReverse recall
        if (groupId === 22 && locale === 'hu') {
          clock.advanceBy(3000);
          const recallSpy = createMockCanvas2dContext();
          controller.render(recallSpy.ctx, { width: 360, height: 480, dpr: 1 });
          expect(
            recallSpy.drawnTexts.some((t) => t.includes('FORDÍTOTT')),
          ).toBe(true);
        }

        controller.dispose();
        expect(clock.pendingCount()).toBe(0);
      }
    }
  });
});
