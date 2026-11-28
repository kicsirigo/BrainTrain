import { TRAINING_CONFIG } from './trainingConfig.ts';
import {
  ALL_GAME_DEFINITIONS,
  GAME_DEFINITION_BY_GROUP_ID,
  GAME_DEFINITION_BY_ID,
  buildExerciseConfigFromDefinition,
} from './gameConfigs/index.ts';
import { lookupHistogram } from './histograms.ts';
import { CFQ_ITEMS } from './cfqItems.ts';
import { EXTRAS_CATALOG } from './extrasCatalog.ts';
import { STORY_CHAPTERS } from './storyChapters.ts';
import type {
  AgeGroup,
  CfqItem,
  ExerciseConfig,
  ExerciseMeta,
  ExtrasCategory,
  HistogramEntry,
  StoryChapter,
  Tier,
} from './types.ts';

export interface ConfigProvider {
  getTrainingConfig(): typeof TRAINING_CONFIG;
  getAllExerciseMetas(): ExerciseMeta[];
  getActiveTrainingMetas(): ExerciseMeta[];
  getExerciseMeta(groupId: number): ExerciseMeta;
  getExerciseMetaById(id: string): ExerciseMeta;
  getExerciseConfig(
    groupId: number,
    tierOrMode: Tier | 'assessment',
    assessmentWorkoutId?: number,
  ): ExerciseConfig;
  getExerciseConfigByWorkoutId(workoutId: number): ExerciseConfig;
  getHistogram(groupIdOrWorkoutId: number, ageGroup: AgeGroup): HistogramEntry;
  getCfqItems(): CfqItem[];
  getExtrasCatalog(): ExtrasCategory[];
  getStoryChapters(): StoryChapter[];
  getStoryChapterForBrainLevel(
    brainLevel: number,
    completedCycles?: number,
  ): StoryChapter;
}

const VALID_ASSESSMENT_IDS = new Set([
  1005, 1013, 1021, 1025, 1111, 1132, 1133, 1134, 1234,
]);

export class DefaultConfigProvider implements ConfigProvider {
  getTrainingConfig(): typeof TRAINING_CONFIG {
    return TRAINING_CONFIG;
  }

  getAllExerciseMetas(): ExerciseMeta[] {
    return ALL_GAME_DEFINITIONS.map((def) => def.meta);
  }

  getActiveTrainingMetas(): ExerciseMeta[] {
    return ALL_GAME_DEFINITIONS.filter((def) => !def.meta.assessmentOnly).map(
      (def) => def.meta,
    );
  }

  getExerciseMeta(groupId: number): ExerciseMeta {
    const def = GAME_DEFINITION_BY_GROUP_ID.get(groupId);
    if (!def) {
      throw new Error(`Unknown exercise groupId: ${groupId}`);
    }
    return def.meta;
  }

  getExerciseMetaById(id: string): ExerciseMeta {
    const def = GAME_DEFINITION_BY_ID.get(id);
    if (!def) {
      throw new Error(`Unknown exercise id: "${id}"`);
    }
    return def.meta;
  }

  getExerciseConfig(
    groupId: number,
    tierOrMode: Tier | 'assessment',
    assessmentWorkoutId?: number,
  ): ExerciseConfig {
    const def = GAME_DEFINITION_BY_GROUP_ID.get(groupId);
    if (!def) {
      throw new Error(`Unknown exercise groupId: ${groupId}`);
    }
    return buildExerciseConfigFromDefinition(
      def,
      tierOrMode,
      assessmentWorkoutId,
    );
  }

  getExerciseConfigByWorkoutId(workoutId: number): ExerciseConfig {
    if (!Number.isInteger(workoutId)) {
      throw new Error(`Invalid workoutId: ${workoutId}`);
    }

    if (workoutId >= 101 && workoutId <= 199) {
      return this.getExerciseConfig(workoutId - 100, 'medium');
    }
    if (workoutId >= 201 && workoutId <= 299) {
      return this.getExerciseConfig(workoutId - 200, 'easy');
    }
    if (workoutId >= 301 && workoutId <= 399) {
      return this.getExerciseConfig(workoutId - 300, 'hard');
    }
    if (VALID_ASSESSMENT_IDS.has(workoutId)) {
      if (workoutId === 1234) {
        return this.getExerciseConfig(34, 'assessment', 1234);
      }
      if (workoutId >= 1100 && workoutId < 1200) {
        return this.getExerciseConfig(
          workoutId - 1100,
          'assessment',
          workoutId,
        );
      }
      if (workoutId >= 1000 && workoutId < 1100) {
        return this.getExerciseConfig(
          workoutId - 1000,
          'assessment',
          workoutId,
        );
      }
    }

    throw new Error(`Unknown workoutId: ${workoutId}`);
  }

  getHistogram(
    groupIdOrWorkoutId: number,
    ageGroup: AgeGroup,
  ): HistogramEntry {
    if (!Number.isInteger(ageGroup) || ageGroup < 1 || ageGroup > 8) {
      throw new Error(
        `Invalid ageGroup: ${String(ageGroup)} (expected integer 1..8)`,
      );
    }
    const entry = lookupHistogram(groupIdOrWorkoutId, ageGroup);
    if (!entry) {
      throw new Error(
        `Histogram entry not found for keyId=${groupIdOrWorkoutId}, ageGroup=${ageGroup}`,
      );
    }
    return entry;
  }

  getCfqItems(): CfqItem[] {
    return CFQ_ITEMS;
  }

  getExtrasCatalog(): ExtrasCategory[] {
    return EXTRAS_CATALOG;
  }

  getStoryChapters(): StoryChapter[] {
    return STORY_CHAPTERS;
  }

  getStoryChapterForBrainLevel(
    brainLevel: number,
    completedCycles = 0,
  ): StoryChapter {
    let matched = STORY_CHAPTERS[0];
    for (const ch of STORY_CHAPTERS) {
      if (
        brainLevel >= ch.unlockBrainLevel &&
        completedCycles >= ch.unlockCycle
      ) {
        matched = ch;
      }
    }
    return matched;
  }
}

export const configProvider = new DefaultConfigProvider();
