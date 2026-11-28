import { describe, expect, it } from 'vitest';
import { configProvider } from '../../src/config/configProvider.ts';
import { SoundService } from '../../src/engine/soundService.ts';
import {
  BaseExerciseController,
  ExerciseState,
  type CanvasInputEvent,
  type CanvasSize,
  type IExercisePlugin,
} from '../../src/engine/index.ts';
import {
  ALL_PLUGINS,
  M3_PLUGINS,
  M4_GROUP_A_PLUGINS,
  M4_GROUP_B_PLUGINS,
  M4_PLUGINS,
  alphabetSoupPlugin,
  chainReactionPlugin,
  colorCrazePlugin,
  createExerciseRegistry,
  exerciseRegistry,
  formFusionPlugin,
  formulaPlugin,
  mathBlitzPlugin,
  memoboxPlugin,
  memoflowPlugin,
  missingLinkPlugin,
  paritaPlugin,
  pathFinderPlugin,
  pathFinderReversePlugin,
  quantumLeapPlugin,
  quickSwitchPlugin,
  rotatorPlugin,
  shufflerPlugin,
  symbolismPlugin,
  verbalVoyagerPlugin,
  wordMemoBoxPlugin,
  wordSymbolMemoryPlugin,
  wordsmithPlugin,
} from '../../src/games/index.ts';

describe('ExerciseRegistry (All 21 M3 + M4 Games)', () => {
  it('registers all 21 plugins with matching configProvider metadata and unlocked flags', () => {
    const all = exerciseRegistry.getAllExercises();
    expect(all).toHaveLength(21);
    expect(ALL_PLUGINS).toHaveLength(21);
    expect(M3_PLUGINS).toHaveLength(10);
    expect(M4_GROUP_A_PLUGINS).toHaveLength(6);
    expect(M4_GROUP_B_PLUGINS).toHaveLength(5);
    expect(M4_PLUGINS).toHaveLength(11);

    const expectedGroups = [
      25, 21, 22, 5, 13, 33, 32, 11, 1, 19,
      34, 4, 27, 29, 38, 23,
      17, 9, 12, 7, 36,
    ];
    for (const groupId of expectedGroups) {
      expect(exerciseRegistry.hasExercise(groupId)).toBe(true);
      const plugin = exerciseRegistry.getExercise(groupId);
      const configMeta = configProvider.getExerciseMeta(groupId);
      expect(plugin.meta).toEqual(configMeta);
      expect(plugin.meta.unlocked).toBe(true);
      expect(exerciseRegistry.getExerciseById(configMeta.id)).toBe(plugin);
    }

    expect(exerciseRegistry.getExercise(25)).toBe(quantumLeapPlugin);
    expect(exerciseRegistry.getExercise(21)).toBe(pathFinderPlugin);
    expect(exerciseRegistry.getExercise(22)).toBe(pathFinderReversePlugin);
    expect(exerciseRegistry.getExercise(5)).toBe(rotatorPlugin);
    expect(exerciseRegistry.getExercise(13)).toBe(formFusionPlugin);
    expect(exerciseRegistry.getExercise(33)).toBe(missingLinkPlugin);
    expect(exerciseRegistry.getExercise(32)).toBe(quickSwitchPlugin);
    expect(exerciseRegistry.getExercise(11)).toBe(symbolismPlugin);
    expect(exerciseRegistry.getExercise(1)).toBe(memoboxPlugin);
    expect(exerciseRegistry.getExercise(19)).toBe(shufflerPlugin);

    expect(exerciseRegistry.getExercise(34)).toBe(wordSymbolMemoryPlugin);
    expect(exerciseRegistry.getExercise(4)).toBe(alphabetSoupPlugin);
    expect(exerciseRegistry.getExercise(27)).toBe(wordsmithPlugin);
    expect(exerciseRegistry.getExercise(29)).toBe(verbalVoyagerPlugin);
    expect(exerciseRegistry.getExercise(38)).toBe(wordMemoBoxPlugin);
    expect(exerciseRegistry.getExercise(23)).toBe(colorCrazePlugin);
    expect(exerciseRegistry.getExercise(17)).toBe(memoflowPlugin);
    expect(exerciseRegistry.getExercise(9)).toBe(mathBlitzPlugin);
    expect(exerciseRegistry.getExercise(12)).toBe(formulaPlugin);
    expect(exerciseRegistry.getExercise(7)).toBe(chainReactionPlugin);
    expect(exerciseRegistry.getExercise(36)).toBe(paritaPlugin);
  });

  it('throws descriptive errors for unknown groupId or string id', () => {
    expect(exerciseRegistry.hasExercise(999)).toBe(false);
    expect(() => exerciseRegistry.getExercise(999)).toThrow(/999/);
    expect(() => exerciseRegistry.getExerciseById('NonExistentGame')).toThrow(
      /NonExistentGame/,
    );
  });

  it('filters colorblind, dyscalculia, and assessmentOnly profiles properly via getByFilter', () => {
    const allNormal = exerciseRegistry.getByFilter({
      colorblind: false,
      dyscalculia: false,
    });
    // Excludes assessmentOnly MissingLink (33) and WordSymbolMemory (34) -> 19 active training games
    expect(allNormal).toHaveLength(19);
    expect(allNormal.map((m) => m.groupId)).toEqual([
      25, 21, 22, 5, 13, 32, 11, 1, 19,
      4, 27, 29, 38, 23, 17, 9, 12, 7, 36,
    ]);

    const colorblindFiltered = exerciseRegistry.getByFilter({
      colorblind: true,
      dyscalculia: false,
    });
    // Excludes UsesColors [25, 5, 23] and assessmentOnly [33, 34] -> 16 active games
    expect(colorblindFiltered.map((m) => m.groupId)).toEqual([
      21, 22, 13, 32, 11, 1, 19,
      4, 27, 29, 38, 17, 9, 12, 7, 36,
    ]);
    for (const excludedId of [25, 5, 23]) {
      expect(colorblindFiltered.some((m) => m.groupId === excludedId)).toBe(
        false,
      );
    }

    const dyscalculiaFiltered = exerciseRegistry.getByFilter({
      colorblind: false,
      dyscalculia: true,
    });
    // Excludes UsesArithmetic [9, 12, 7] and assessmentOnly [33, 34] -> 16 active games
    expect(dyscalculiaFiltered.map((m) => m.groupId)).toEqual([
      25, 21, 22, 5, 13, 32, 11, 1, 19,
      4, 27, 29, 38, 23, 17, 36,
    ]);
    for (const excludedId of [9, 12, 7]) {
      expect(dyscalculiaFiltered.some((m) => m.groupId === excludedId)).toBe(
        false,
      );
    }

    const withAssessBoth = exerciseRegistry.getByFilter(
      { colorblind: true, dyscalculia: true },
      { includeAssessmentOnly: true },
    );
    expect(withAssessBoth.map((m) => m.groupId)).toEqual([
      21, 22, 13, 33, 32, 11, 1, 19,
      34, 4, 27, 29, 38, 17, 36,
    ]);
  });

  it('supports isolated registry creation, duplicate guard, replace option, and assessmentOnly filtering', () => {
    const reg = createExerciseRegistry([quantumLeapPlugin]);
    expect(reg.getAllExercises().map((m) => m.groupId)).toEqual([25]);

    expect(() => reg.register(quantumLeapPlugin)).toThrow(/already registered/);
    reg.register(quantumLeapPlugin, { replace: true });
    expect(reg.getAllExercises()).toHaveLength(1);

    class DummyController extends BaseExerciseController<unknown> {
      protected override onInit(): void {}
      protected override onShowRound(): void {
        this.transitionTo(ExerciseState.INPUT);
      }
      protected override onRender(
        _ctx: CanvasRenderingContext2D,
        _size: CanvasSize,
      ): void {}
      protected override onInput(_e: CanvasInputEvent): void {}
    }

    const assessOnlyMeta = configProvider.getExerciseMeta(33);
    const assessPlugin: IExercisePlugin = {
      meta: assessOnlyMeta,
      createInstance: (cfg, loc, snd, opts) =>
        new DummyController(cfg, loc, snd, opts),
    };
    reg.register(assessPlugin);

    const defaultFiltered = reg.getByFilter({
      colorblind: false,
      dyscalculia: false,
    });
    expect(defaultFiltered.map((m) => m.groupId)).toEqual([25]);

    const withAssessColorblind = reg.getByFilter(
      { colorblind: true, dyscalculia: false },
      { includeAssessmentOnly: true },
    );
    expect(withAssessColorblind.map((m) => m.groupId)).toEqual([33]);
  });

  it('instantiates and starts all 21 registered plugins cleanly', () => {
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    for (const meta of exerciseRegistry.getAllExercises()) {
      const plugin = exerciseRegistry.getExercise(meta.groupId);
      const config = meta.assessmentOnly
        ? configProvider.getExerciseConfigByWorkoutId(
            meta.workoutIds.assessment![0],
          )
        : configProvider.getExerciseConfig(meta.groupId, 'medium');
      const instance = plugin.createInstance(config, 'hu', sound);
      instance.start();
      const snap = instance.getSnapshot();
      expect(snap.groupId).toBe(meta.groupId);
      expect(
        snap.state === ExerciseState.INPUT ||
          snap.state === ExerciseState.MEMORIZE_STEP,
      ).toBe(true);
      instance.dispose();
    }
  });
});
