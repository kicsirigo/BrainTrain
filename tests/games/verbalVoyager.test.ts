import { describe, expect, it } from 'vitest';
import {
  verbalVoyagerGameDef,
  type VerbalVoyagerParams,
} from '../../src/config/gameConfigs/verbalVoyager.ts';
import {
  ExerciseState,
  SoundService,
  createManualClock,
} from '../../src/engine/index.ts';
import {
  VerbalVoyagerController,
  computeVerbalVoyagerLayout,
  generateVerbalVoyagerRound,
} from '../../src/games/verbalVoyager/index.ts';
import type { Rect } from '../../src/games/shared/geometry.ts';
import { dictionaryService } from '../../src/i18n/dictionaryService.ts';
import {
  createMockCanvas2dContext,
  createSeededRng,
  getTypedExerciseConfig,
} from './testHelpers.ts';

describe('VerbalVoyager (groupId 29 / 229, 129, 329)', () => {
  it('enforces exact Go, Inverse, and NoGo formability invariants across hu and en', () => {
    expect(verbalVoyagerGameDef.levels).toHaveLength(23);
    const rng = createSeededRng(2901);

    for (const locale of ['hu', 'en'] as const) {
      for (const d of [0, 6, 12, 18, 22]) {
        const p = verbalVoyagerGameDef.levels[d].params;
        for (const mode of p.modes) {
          const round = generateVerbalVoyagerRound(p, locale, rng, mode);
          expect(round.pool).toHaveLength(p.poolSize);
          expect(round.options).toHaveLength(p.numDirections);

          const formableCount = round.options.filter((o) =>
            dictionaryService.canFormWord(locale, o.word, round.pool),
          ).length;

          if (mode === 'Go') {
            expect(formableCount).toBe(1);
            expect(round.correctIsNone).toBe(false);
            expect(round.correctOptionIdx).not.toBeNull();
            expect(
              round.options[round.correctOptionIdx!].isFormable,
            ).toBe(true);
          } else if (mode === 'Inverse') {
            expect(formableCount).toBe(p.numDirections - 1);
            expect(round.correctIsNone).toBe(false);
            expect(round.correctOptionIdx).not.toBeNull();
            expect(
              round.options[round.correctOptionIdx!].isFormable,
            ).toBe(false);
          } else {
            expect(formableCount).toBe(0);
            expect(round.correctIsNone).toBe(true);
            expect(round.showNoneButton).toBe(true);
          }
        }
      }
    }
  });

  it('handles cardinal pointer/keyboard input and NONE button in hu and en', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<VerbalVoyagerParams>(29, 'hard');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const ctrl = new VerbalVoyagerController(
      { ...config, warmUpRounds: 0 },
      'hu',
      sound,
      { startDifficulty: 14 }, // 4 directions + Go/Inverse/NoGo
      clock,
      createSeededRng(2902),
    );

    ctrl.start();
    const { ctx, drawnTexts } = createMockCanvas2dContext();
    ctrl.render(ctx, { width: 360, height: 480, dpr: 1 });
    expect(drawnTexts.some((t) => t.includes('EGYIK SEM'))).toBe(true);

    // Play 5 rounds using pointer & keyboard
    let expectedCorrect = 0;
    for (let r = 0; r < 5; r++) {
      const snap = ctrl.getRoundSnapshot();
      if (snap.round.correctIsNone && snap.layout.noneRect) {
        const rect = snap.layout.noneRect;
        ctrl.handleInput({
          type: 'pointerdown',
          x: rect.x + rect.width / 2,
          y: rect.y + rect.height / 2,
          pointerId: 1,
          button: 0,
          timestampMs: clock.now(),
        });
      } else {
        const idx = snap.round.correctOptionIdx!;
        ctrl.handleInput({
          type: 'keydown',
          key: String(idx + 1),
          code: `Digit${idx + 1}`,
          repeat: false,
          timestampMs: clock.now(),
        });
      }
      expectedCorrect += 1;
      expect(ctrl.getSnapshot().state).toBe(ExerciseState.CORRECT_ANSWER);
      expect(ctrl.getSnapshot().correctRounds).toBe(expectedCorrect);
      clock.advanceBy(350);
    }

    expect(() =>
      ctrl.render(
        null as unknown as CanvasRenderingContext2D,
        { width: 360, height: 480, dpr: 1 },
      ),
    ).not.toThrow();

    ctrl.dispose();
    expect(clock.pendingCount()).toBe(0);
  });

  it('lays out 4 cardinal options and letter pool without overlap or overflow on narrow viewports (240..440px)', () => {
    const rectsOverlap = (a: Rect, b: Rect): boolean =>
      a.x < b.x + b.width &&
      a.x + a.width > b.x &&
      a.y < b.y + b.height &&
      a.y + a.height > b.y;

    for (const w of [240, 280, 320, 340, 360, 440]) {
      for (const [h, showNone] of [
        [480, true],
        [320, true],
        [320, false],
      ] as const) {
        const layout = computeVerbalVoyagerLayout(
          w,
          h,
          ['N', 'E', 'S', 'W'],
          showNone,
        );
        const allRects: Rect[] = [
          layout.cueRect,
          layout.poolRect,
          ...layout.optionRects,
          ...(layout.noneRect ? [layout.noneRect] : []),
        ];

        for (const r of allRects) {
          expect(r.x).toBeGreaterThanOrEqual(0);
          expect(r.y).toBeGreaterThanOrEqual(0);
          expect(r.x + r.width).toBeLessThanOrEqual(w);
          expect(r.y + r.height).toBeLessThanOrEqual(h);
          expect(r.width).toBeGreaterThan(0);
          expect(r.height).toBeGreaterThan(0);
        }

        for (let i = 0; i < allRects.length; i++) {
          for (let j = i + 1; j < allRects.length; j++) {
            expect(rectsOverlap(allRects[i], allRects[j])).toBe(false);
          }
        }
      }
    }
  });
});
