import type {
  ExerciseConfig,
  ExerciseLevelSpec,
  ExerciseMeta,
  GameDefinition,
  Tier,
} from '../types.ts';
import { memoboxGameDef } from './memobox.ts';
import { alphabetSoupGameDef } from './alphabetSoup.ts';
import { rotatorGameDef } from './rotator.ts';
import { chainReactionGameDef } from './chainReaction.ts';
import { mathBlitzGameDef } from './mathBlitz.ts';
import { symbolismGameDef } from './symbolism.ts';
import { formulaGameDef } from './formula.ts';
import { formFusionGameDef } from './formFusion.ts';
import { memoflowGameDef } from './memoflow.ts';
import { shufflerGameDef } from './shuffler.ts';
import { pathFinderGameDef } from './pathFinder.ts';
import { pathFinderReverseGameDef } from './pathFinderReverse.ts';
import { colorCrazeGameDef } from './colorCraze.ts';
import { quantumLeapGameDef } from './quantumLeap.ts';
import { wordsmithGameDef } from './wordsmith.ts';
import { verbalVoyagerGameDef } from './verbalVoyager.ts';
import { quickSwitchGameDef } from './quickSwitch.ts';
import { missingLinkGameDef } from './missingLink.ts';
import { wordSymbolMemoryGameDef } from './wordSymbolMemory.ts';
import { paritaGameDef } from './parita.ts';
import { wordMemoBoxGameDef } from './wordMemoBox.ts';

export const ALL_GAME_DEFINITIONS: readonly GameDefinition<unknown>[] = [
  memoboxGameDef as GameDefinition<unknown>,
  alphabetSoupGameDef as GameDefinition<unknown>,
  rotatorGameDef as GameDefinition<unknown>,
  chainReactionGameDef as GameDefinition<unknown>,
  mathBlitzGameDef as GameDefinition<unknown>,
  symbolismGameDef as GameDefinition<unknown>,
  formulaGameDef as GameDefinition<unknown>,
  formFusionGameDef as GameDefinition<unknown>,
  memoflowGameDef as GameDefinition<unknown>,
  shufflerGameDef as GameDefinition<unknown>,
  pathFinderGameDef as GameDefinition<unknown>,
  pathFinderReverseGameDef as GameDefinition<unknown>,
  colorCrazeGameDef as GameDefinition<unknown>,
  quantumLeapGameDef as GameDefinition<unknown>,
  wordsmithGameDef as GameDefinition<unknown>,
  verbalVoyagerGameDef as GameDefinition<unknown>,
  quickSwitchGameDef as GameDefinition<unknown>,
  missingLinkGameDef as GameDefinition<unknown>,
  wordSymbolMemoryGameDef as GameDefinition<unknown>,
  paritaGameDef as GameDefinition<unknown>,
  wordMemoBoxGameDef as GameDefinition<unknown>,
];

export const GAME_DEFINITION_BY_GROUP_ID = new Map<
  number,
  GameDefinition<unknown>
>(ALL_GAME_DEFINITIONS.map((def) => [def.meta.groupId, def]));

export const GAME_DEFINITION_BY_ID = new Map<string, GameDefinition<unknown>>(
  ALL_GAME_DEFINITIONS.map((def) => [def.meta.id, def]),
);

function scaleLevels<TParams>(
  levels: ExerciseLevelSpec<TParams>[],
  scoreScale: number,
  timeoutScale: number,
): ExerciseLevelSpec<TParams>[] {
  return levels.map((lvl) => ({
    ...lvl,
    score: Math.round(lvl.score * scoreScale),
    timeoutMs:
      lvl.timeoutMs > 0 ? Math.round(lvl.timeoutMs * timeoutScale) : 0,
    ...(lvl.memorizeTimeoutMs !== undefined
      ? {
          memorizeTimeoutMs:
            lvl.memorizeTimeoutMs > 0
              ? Math.round(lvl.memorizeTimeoutMs * timeoutScale)
              : 0,
        }
      : {}),
  }));
}

export function buildExerciseConfigFromDefinition<TParams>(
  def: GameDefinition<TParams>,
  tierOrMode: Tier | 'assessment',
  assessmentWorkoutId?: number,
): ExerciseConfig<TParams> {
  const { meta, levels } = def;

  if (
    tierOrMode !== 'easy' &&
    tierOrMode !== 'medium' &&
    tierOrMode !== 'hard' &&
    tierOrMode !== 'assessment'
  ) {
    throw new Error(
      `Invalid tierOrMode "${String(tierOrMode)}" for exercise ${meta.id} (${meta.groupId})`,
    );
  }

  if (tierOrMode === 'easy') {
    if (meta.assessmentOnly) {
      throw new Error(
        `Exercise ${meta.id} (${meta.groupId}) is assessment-only and has no 'easy' tier`,
      );
    }
    const maxD = Math.floor(meta.maxD * 0.65);
    return {
      workoutId: 200 + meta.groupId,
      groupId: meta.groupId,
      id: meta.id,
      tierOrMode: 'easy',
      mode: 'Normal',
      durationSec: 90,
      terminatorClassNames: ['TimeBasedTerminator'],
      minD: 0,
      maxD,
      defaultStartD: 0,
      enforceTimeout: false,
      animationSpeedFactor: 0.85,
      numberOfCorrections: 0,
      multiplierSteps: [3, 4, 5],
      warmUpRounds: meta.warmUpRounds + 1,
      levels: scaleLevels(levels, 0.85, 1.25),
    };
  }

  if (tierOrMode === 'medium') {
    if (meta.assessmentOnly) {
      throw new Error(
        `Exercise ${meta.id} (${meta.groupId}) is assessment-only and has no 'medium' tier`,
      );
    }
    return {
      workoutId: 100 + meta.groupId,
      groupId: meta.groupId,
      id: meta.id,
      tierOrMode: 'medium',
      mode: 'Normal',
      durationSec: 90,
      terminatorClassNames: ['TimeBasedTerminator'],
      minD: 0,
      maxD: meta.maxD,
      defaultStartD: Math.floor(meta.maxD * 0.15),
      enforceTimeout: true,
      animationSpeedFactor: 1.0,
      numberOfCorrections: 0,
      multiplierSteps: [...meta.multiplierSteps],
      warmUpRounds: meta.warmUpRounds,
      levels: scaleLevels(levels, 1.0, 1.0),
    };
  }

  if (tierOrMode === 'hard') {
    if (meta.assessmentOnly) {
      throw new Error(
        `Exercise ${meta.id} (${meta.groupId}) is assessment-only and has no 'hard' tier`,
      );
    }
    const minD = Math.floor(meta.maxD * 0.3);
    const defaultStartD = Math.max(minD, Math.floor(meta.maxD * 0.35));
    return {
      workoutId: 300 + meta.groupId,
      groupId: meta.groupId,
      id: meta.id,
      tierOrMode: 'hard',
      mode: 'Normal',
      durationSec: 90,
      terminatorClassNames: ['TimeBasedTerminator'],
      minD,
      maxD: meta.maxD,
      defaultStartD,
      enforceTimeout: true,
      animationSpeedFactor: 1.25,
      numberOfCorrections: 0,
      multiplierSteps: [5, 5, 5],
      warmUpRounds: Math.max(0, meta.warmUpRounds - 1),
      levels: scaleLevels(levels, 1.25, 0.8),
    };
  }

  // Assessment mode
  const availableAssessments = meta.workoutIds.assessment ?? [];
  if (availableAssessments.length === 0) {
    throw new Error(
      `Exercise ${meta.id} (${meta.groupId}) does not define any assessment workoutId`,
    );
  }
  const resolvedAssessId = assessmentWorkoutId ?? availableAssessments[0];
  if (!availableAssessments.includes(resolvedAssessId)) {
    throw new Error(
      `Assessment workoutId ${resolvedAssessId} does not belong to ${meta.id} (${meta.groupId})`,
    );
  }

  // Classic Cycle 1 60s assessments (1005, 1013, 1021, 1025)
  if (resolvedAssessId >= 1000 && resolvedAssessId < 1100) {
    return {
      workoutId: resolvedAssessId,
      groupId: meta.groupId,
      id: meta.id,
      tierOrMode: 'assessment',
      mode: 'Assessment',
      durationSec: 60,
      terminatorClassNames: ['TimeBasedTerminator', 'AssessmentTerminator'],
      minD: 0,
      maxD: meta.maxD,
      defaultStartD: 0,
      enforceTimeout: true,
      animationSpeedFactor: 1.0,
      numberOfCorrections: 0,
      multiplierSteps: [4, 5, 5],
      warmUpRounds: 1,
      levels: scaleLevels(levels, 1.0, 1.0),
    };
  }

  // Symbolism DSST 1111 (120s, 8 symbol-code pairs at level 8)
  if (resolvedAssessId === 1111) {
    return {
      workoutId: 1111,
      groupId: meta.groupId,
      id: meta.id,
      tierOrMode: 'assessment',
      mode: 'Assessment',
      durationSec: 120,
      terminatorClassNames: ['TimeBasedTerminator', 'AssessmentTerminator'],
      minD: 8,
      maxD: 8,
      defaultStartD: 8,
      enforceTimeout: true,
      animationSpeedFactor: 1.0,
      numberOfCorrections: 0,
      multiplierSteps: [5, 5, 5],
      warmUpRounds: 0,
      levels: scaleLevels(levels, 1.0, 1.0),
    };
  }

  // Immediate WordSymbolMemory 1134 (20 words + 15 symbols + 40 lures = 75 test items at level 1)
  if (resolvedAssessId === 1134) {
    return {
      workoutId: 1134,
      groupId: meta.groupId,
      id: meta.id,
      tierOrMode: 'assessment',
      mode: 'Assessment',
      durationSec: 0,
      terminatorClassNames: ['AssessmentTerminator'],
      minD: 1,
      maxD: 1,
      defaultStartD: 1,
      enforceTimeout: true,
      animationSpeedFactor: 1.0,
      numberOfCorrections: 0,
      multiplierSteps: [5, 5, 5],
      warmUpRounds: 0,
      levels: scaleLevels(levels, 1.0, 1.0),
    };
  }

  // Delayed WordSymbolMemory 1234
  if (resolvedAssessId === 1234) {
    return {
      workoutId: 1234,
      groupId: meta.groupId,
      id: meta.id,
      tierOrMode: 'assessment',
      mode: 'Assessment',
      durationSec: 0,
      terminatorClassNames: ['AssessmentTerminator'],
      minD: 2,
      maxD: 2,
      defaultStartD: 2,
      enforceTimeout: true,
      animationSpeedFactor: 1.0,
      numberOfCorrections: 0,
      multiplierSteps: [5, 5, 5],
      warmUpRounds: 0,
      skipMemorizePhase: true,
      levels: scaleLevels(levels, 1.0, 1.0),
    };
  }

  // Modern assessments (1132, 1133)
  return {
    workoutId: resolvedAssessId,
    groupId: meta.groupId,
    id: meta.id,
    tierOrMode: 'assessment',
    mode: 'Assessment',
    durationSec: 0,
    terminatorClassNames: ['AssessmentTerminator'],
    minD: 0,
    maxD: meta.maxD,
    defaultStartD: 0,
    enforceTimeout: true,
    animationSpeedFactor: 1.0,
    numberOfCorrections: 0,
    multiplierSteps: [5, 5, 5],
    warmUpRounds: 0,
    levels: scaleLevels(levels, 1.0, 1.0),
  };
}

export function getAllGameMetas(): ExerciseMeta[] {
  return ALL_GAME_DEFINITIONS.map((d) => d.meta);
}

export {
  memoboxGameDef,
  alphabetSoupGameDef,
  rotatorGameDef,
  chainReactionGameDef,
  mathBlitzGameDef,
  symbolismGameDef,
  formulaGameDef,
  formFusionGameDef,
  memoflowGameDef,
  shufflerGameDef,
  pathFinderGameDef,
  pathFinderReverseGameDef,
  colorCrazeGameDef,
  quantumLeapGameDef,
  wordsmithGameDef,
  verbalVoyagerGameDef,
  quickSwitchGameDef,
  missingLinkGameDef,
  wordSymbolMemoryGameDef,
  paritaGameDef,
  wordMemoBoxGameDef,
};
