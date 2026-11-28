import type { ExerciseMeta } from '../config/types.ts';
import type { IExercisePlugin } from '../engine/types.ts';
import type { LocalProfile } from '../persistence/types.ts';
import { filterEligibleExercises } from '../personalization/sessionPlanner.ts';
import { alphabetSoupPlugin } from './alphabetSoup/index.ts';
import { chainReactionPlugin } from './chainReaction/index.ts';
import { colorCrazePlugin } from './colorCraze/index.ts';
import { formFusionPlugin } from './formFusion/index.ts';
import { formulaPlugin } from './formula/index.ts';
import { mathBlitzPlugin } from './mathBlitz/index.ts';
import { memoboxPlugin } from './memobox/index.ts';
import { memoflowPlugin } from './memoflow/index.ts';
import { missingLinkPlugin } from './missingLink/index.ts';
import { paritaPlugin } from './parita/index.ts';
import { pathFinderPlugin } from './pathFinder/index.ts';
import { pathFinderReversePlugin } from './pathFinderReverse/index.ts';
import { quantumLeapPlugin } from './quantumLeap/index.ts';
import { quickSwitchPlugin } from './quickSwitch/index.ts';
import { rotatorPlugin } from './rotator/index.ts';
import { shufflerPlugin } from './shuffler/index.ts';
import { symbolismPlugin } from './symbolism/index.ts';
import { verbalVoyagerPlugin } from './verbalVoyager/index.ts';
import { wordMemoBoxPlugin } from './wordMemoBox/index.ts';
import { wordSymbolMemoryPlugin } from './wordSymbolMemory/index.ts';
import { wordsmithPlugin } from './wordsmith/index.ts';

export type ProfileAccessibilityFilter = Pick<
  LocalProfile,
  'colorblind' | 'dyscalculia'
>;

export interface ExerciseFilterOptions {
  includeAssessmentOnly?: boolean;
}

export interface ExerciseRegistry {
  getAllExercises(): ExerciseMeta[];
  getExercise(groupId: number): IExercisePlugin;
  hasExercise(groupId: number): boolean;
  getExerciseById(id: string): IExercisePlugin;
  getByFilter(
    profile: ProfileAccessibilityFilter,
    options?: ExerciseFilterOptions,
  ): ExerciseMeta[];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyExercisePlugin = IExercisePlugin<any>;

export const M3_GROUP_A_PLUGINS: readonly AnyExercisePlugin[] = [
  quantumLeapPlugin,
  pathFinderPlugin,
  pathFinderReversePlugin,
  rotatorPlugin,
  formFusionPlugin,
];

export const M3_GROUP_B_PLUGINS: readonly AnyExercisePlugin[] = [
  missingLinkPlugin,
  quickSwitchPlugin,
  symbolismPlugin,
  memoboxPlugin,
  shufflerPlugin,
];

export const M3_PLUGINS: readonly AnyExercisePlugin[] = [
  ...M3_GROUP_A_PLUGINS,
  ...M3_GROUP_B_PLUGINS,
];

export const M4_GROUP_A_PLUGINS: readonly AnyExercisePlugin[] = [
  wordSymbolMemoryPlugin,
  alphabetSoupPlugin,
  wordsmithPlugin,
  verbalVoyagerPlugin,
  wordMemoBoxPlugin,
  colorCrazePlugin,
];

export const M4_GROUP_B_PLUGINS: readonly AnyExercisePlugin[] = [
  memoflowPlugin,
  mathBlitzPlugin,
  formulaPlugin,
  chainReactionPlugin,
  paritaPlugin,
];

export const M4_PLUGINS: readonly AnyExercisePlugin[] = [
  ...M4_GROUP_A_PLUGINS,
  ...M4_GROUP_B_PLUGINS,
];

export const ALL_PLUGINS: readonly AnyExercisePlugin[] = [
  ...M3_PLUGINS,
  ...M4_PLUGINS,
];

export class DefaultExerciseRegistry implements ExerciseRegistry {
  private readonly pluginsByGroup = new Map<number, AnyExercisePlugin>();
  private readonly pluginsById = new Map<string, AnyExercisePlugin>();

  constructor(plugins: readonly AnyExercisePlugin[] = ALL_PLUGINS) {
    for (const plugin of plugins) {
      this.register(plugin);
    }
  }

  register(
    plugin: AnyExercisePlugin,
    options?: { replace?: boolean },
  ): void {
    const { groupId, id } = plugin.meta;
    const existingByGroup = this.pluginsByGroup.get(groupId);
    if (existingByGroup && !options?.replace) {
      throw new Error(
        `Exercise plugin already registered for groupId: ${groupId} (${existingByGroup.meta.id})`,
      );
    }
    const existingById = this.pluginsById.get(id);
    if (
      existingById &&
      existingById.meta.groupId !== groupId &&
      !options?.replace
    ) {
      throw new Error(
        `Exercise plugin already registered for id: ${id} (groupId: ${existingById.meta.groupId})`,
      );
    }

    if (existingByGroup && existingByGroup.meta.id !== id) {
      this.pluginsById.delete(existingByGroup.meta.id);
    }
    if (existingById && existingById.meta.groupId !== groupId) {
      this.pluginsByGroup.delete(existingById.meta.groupId);
    }

    this.pluginsByGroup.set(groupId, plugin);
    this.pluginsById.set(id, plugin);
  }

  getAllExercises(): ExerciseMeta[] {
    return Array.from(this.pluginsByGroup.values()).map((p) => p.meta);
  }

  hasExercise(groupId: number): boolean {
    return this.pluginsByGroup.has(groupId);
  }

  getExercise(groupId: number): IExercisePlugin {
    const plugin = this.pluginsByGroup.get(groupId);
    if (!plugin) {
      throw new Error(
        `Unknown exercise plugin for groupId: ${groupId}`,
      );
    }
    return plugin;
  }

  getExerciseById(id: string): IExercisePlugin {
    const plugin = this.pluginsById.get(id);
    if (!plugin) {
      throw new Error(`Unknown exercise plugin for id: ${id}`);
    }
    return plugin;
  }

  getByFilter(
    profile: ProfileAccessibilityFilter,
    options?: ExerciseFilterOptions,
  ): ExerciseMeta[] {
    const allMetas = this.getAllExercises();
    if (options?.includeAssessmentOnly) {
      const filtered = allMetas.filter((m) => {
        if (profile.colorblind && m.accessibility.UsesColors) {
          return false;
        }
        if (profile.dyscalculia && m.accessibility.UsesArithmetic) {
          return false;
        }
        return true;
      });
      return filtered.length > 0 ? filtered : allMetas;
    }
    return filterEligibleExercises(allMetas, profile);
  }
}

export function createExerciseRegistry(
  plugins: readonly AnyExercisePlugin[] = ALL_PLUGINS,
): DefaultExerciseRegistry {
  return new DefaultExerciseRegistry(plugins);
}

export const exerciseRegistry = new DefaultExerciseRegistry(ALL_PLUGINS);
