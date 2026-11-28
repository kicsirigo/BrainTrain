import { describe, expect, it } from 'vitest';
import {
  alphabetSoupGameDef,
  type AlphabetSoupParams,
} from '../../src/config/gameConfigs/alphabetSoup.ts';
import {
  ExerciseState,
  SoundService,
  createManualClock,
} from '../../src/engine/index.ts';
import {
  AlphabetSoupController,
  generateAlphabetSoupRound,
  getFormedWord,
} from '../../src/games/alphabetSoup/index.ts';
import { dictionaryService } from '../../src/i18n/dictionaryService.ts';
import {
  createMockCanvas2dContext,
  createSeededRng,
  getTypedExerciseConfig,
} from './testHelpers.ts';

describe('AlphabetSoup (groupId 4 / 204, 104, 304)', () => {
  it('generates solvable boards across all 9 levels in hu and en with Hungarian digraph support', () => {
    expect(alphabetSoupGameDef.levels).toHaveLength(9);
    const rng = createSeededRng(401);

    for (const locale of ['hu', 'en'] as const) {
      for (let d = 0; d < alphabetSoupGameDef.levels.length; d++) {
        const p = alphabetSoupGameDef.levels[d].params;
        const round = generateAlphabetSoupRound(p, locale, rng);

        expect(round.tiles).toHaveLength(p.gridRows * p.gridCols);
        expect(round.seededTargetWords.length).toBeGreaterThanOrEqual(1);

        const targetWord = round.seededTargetWords[0];
        expect(dictionaryService.isValidWord(locale, targetWord)).toBe(true);
        const tokens = dictionaryService.tokenizeIntoTiles(
          locale,
          targetWord,
          p.itemSize,
        );

        // Verify all required tokens exist on the generated board
        const availableTexts = round.tiles.map((t) => t.text);
        for (const tok of tokens) {
          const idx = availableTexts.indexOf(tok);
          expect(idx).toBeGreaterThanOrEqual(0);
          availableTexts.splice(idx, 1);
        }
      }
    }
  });

  it('preserves selected tile IDs across itemMovement and itemSwitching and validates submissions', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<AlphabetSoupParams>(4, 'hard');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const ctrl = new AlphabetSoupController(
      { ...config, warmUpRounds: 0 },
      'hu',
      sound,
      { startDifficulty: 6 }, // itemMovement=true, itemSwitching=true
      clock,
      createSeededRng(402),
    );

    ctrl.start();
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.INPUT);

    const r1 = ctrl.getRoundSnapshot();
    const targetWord = r1.round.seededTargetWords[0];
    const targetTokens = dictionaryService.tokenizeIntoTiles(
      'hu',
      targetWord,
      r1.round.itemSize,
    );

    // Select first two tokens by tile ID
    const usedIds: string[] = [];
    for (const tok of targetTokens.slice(0, 2)) {
      const tile = r1.round.tiles.find(
        (t) => t.text === tok && !usedIds.includes(t.id),
      )!;
      usedIds.push(tile.id);
      ctrl.selectTileById(tile.id);
    }

    const formedBeforeMove = ctrl.getRoundSnapshot().formedWord;
    expect(formedBeforeMove).toBe(targetTokens.slice(0, 2).join(''));

    // Trigger tile movement & switching via clock
    clock.advanceBy(Math.round(r1.round.moveIntervalMs / 1.25) + 50);
    expect(ctrl.getRoundSnapshot().noticeType).toBe('tilesShifted');
    // Selected word MUST remain intact despite tiles moving/swapping coordinates!
    expect(ctrl.getRoundSnapshot().formedWord).toBe(formedBeforeMove);

    // Complete remaining tokens of the target word via pointerdown on their new coordinates
    const afterMove = ctrl.getRoundSnapshot();
    for (const tok of targetTokens.slice(2)) {
      const tile = afterMove.round.tiles.find(
        (t) => t.text === tok && !usedIds.includes(t.id),
      )!;
      usedIds.push(tile.id);
      const cellRect =
        afterMove.layout.cellRects[
          tile.row * afterMove.round.gridCols + tile.col
        ];
      ctrl.handleInput({
        type: 'pointerdown',
        x: cellRect.x + cellRect.width / 2,
        y: cellRect.y + cellRect.height / 2,
        pointerId: 1,
        button: 0,
        timestampMs: clock.now(),
      });
    }

    expect(
      getFormedWord(
        ctrl.getRoundSnapshot().round.tiles,
        ctrl.getRoundSnapshot().selectedTileIds,
      ),
    ).toBe(targetWord);

    // Submit via Enter key
    ctrl.handleInput({
      type: 'keydown',
      key: 'Enter',
      code: 'Enter',
      repeat: false,
      timestampMs: clock.now(),
    });
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.CORRECT_ANSWER);
    expect(ctrl.getSnapshot().correctRounds).toBe(1);
    expect(ctrl.getRoundSnapshot().foundWords).toContain(targetWord);

    ctrl.dispose();
    expect(clock.pendingCount()).toBe(0);
  });

  it('rejects invalid words, supports keyboard selection/clear, and handles null ctx', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<AlphabetSoupParams>(4, 'easy');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const ctrl = new AlphabetSoupController(
      { ...config, warmUpRounds: 0 },
      'en',
      sound,
      { startDifficulty: 0 },
      clock,
      createSeededRng(403),
    );
    ctrl.start();

    expect(() =>
      ctrl.render(
        null as unknown as CanvasRenderingContext2D,
        { width: 360, height: 480, dpr: 1 },
      ),
    ).not.toThrow();

    const { ctx, drawnTexts } = createMockCanvas2dContext();
    ctrl.render(ctx, { width: 360, height: 480, dpr: 1 });
    expect(
      drawnTexts.some((t) => t.includes('Form valid English words')),
    ).toBe(true);

    // Select 2 tiles via keyboard Space + ArrowRight, then Clear with Escape
    ctrl.handleInput({
      type: 'keydown',
      key: 'ArrowRight',
      code: 'ArrowRight',
      repeat: false,
      timestampMs: clock.now(),
    });
    ctrl.handleInput({
      type: 'keydown',
      key: ' ',
      code: 'Space',
      repeat: false,
      timestampMs: clock.now(),
    });
    expect(ctrl.getRoundSnapshot().selectedTileIds).toHaveLength(1);
    ctrl.handleInput({
      type: 'keydown',
      key: 'Escape',
      code: 'Escape',
      repeat: false,
      timestampMs: clock.now(),
    });
    expect(ctrl.getRoundSnapshot().selectedTileIds).toHaveLength(0);

    // Force an invalid short/nonsense submission via Submit click after 1 tile
    ctrl.handleInput({
      type: 'keydown',
      key: ' ',
      code: 'Space',
      repeat: false,
      timestampMs: clock.now(),
    });
    const subRect = ctrl.getRoundSnapshot().layout.submitRect;
    ctrl.handleInput({
      type: 'pointerdown',
      x: subRect.x + subRect.width / 2,
      y: subRect.y + subRect.height / 2,
      pointerId: 1,
      button: 0,
      timestampMs: clock.now(),
    });
    expect(ctrl.getSnapshot().state).toBe(ExerciseState.WRONG_ANSWER);

    ctrl.dispose();
    expect(clock.pendingCount()).toBe(0);
  });

  it('advances multiple motion steps in a single large update(dtMs) while preserving tile bijection', () => {
    const clock = createManualClock(0);
    const config = getTypedExerciseConfig<AlphabetSoupParams>(4, 'hard');
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const ctrl = new AlphabetSoupController(
      { ...config, warmUpRounds: 0 },
      'en',
      sound,
      { modeOverride: 'practice', startDifficulty: 6 }, // itemMovement=true, itemSwitching=true
      clock,
      createSeededRng(404),
    );
    ctrl.start();
    const snap0 = ctrl.getRoundSnapshot();
    const posBefore = new Map(
      snap0.round.tiles.map((t) => [t.id, `${t.row},${t.col}`]),
    );
    const effectiveMoveMs = Math.max(
      450,
      Math.round(snap0.round.moveIntervalMs / 1.25),
    );

    ctrl.update(effectiveMoveMs * 3 + 50);
    const snap1 = ctrl.getRoundSnapshot();
    expect(snap1.noticeType).toBe('tilesShifted');

    // Cell positions remain a valid bijection and tiles moved
    const cells = new Set(snap1.round.tiles.map((t) => `${t.row},${t.col}`));
    expect(cells.size).toBe(snap1.round.gridRows * snap1.round.gridCols);
    const movedCount = snap1.round.tiles.filter(
      (t) => posBefore.get(t.id) !== `${t.row},${t.col}`,
    ).length;
    expect(movedCount).toBeGreaterThan(0);

    ctrl.dispose();
    expect(clock.pendingCount()).toBe(0);
  });
});
