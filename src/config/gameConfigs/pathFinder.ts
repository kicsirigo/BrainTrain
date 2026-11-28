import type { ExerciseLevelSpec, GameDefinition } from '../types.ts';

export interface PathFinderParams {
  reverseOrder: boolean;
  numDots: number;
  pathLength: number;
  numCrossings: number;
  allowMultiVisit: boolean;
  maxVisitsPerDot: number;
  dotMoveConfig: {
    enabled: boolean;
    speed: number;
  };
  stepShowMs: number;
}

export function buildPathFinderLevels(
  reverseOrder: boolean,
): ExerciseLevelSpec<PathFinderParams>[] {
  return Array.from({ length: 23 }, (_, d) => {
    const pathLength = Math.min(12, 1 + Math.floor((d * 11) / 22));
    return {
      level: d,
      score: 100 + d * 25,
      goodRuns: 3,
      badRuns: d < 3 ? 3 : 2,
      timeoutMs: 12000 + pathLength * 600,
      params: {
        reverseOrder,
        numDots: Math.min(12, 4 + Math.floor(d / 3)),
        pathLength,
        numCrossings: d < 5 ? 0 : Math.min(4, Math.floor((d - 4) / 4)),
        allowMultiVisit: d >= 9,
        maxVisitsPerDot: d >= 9 ? 2 : 1,
        dotMoveConfig: {
          enabled: d >= 14,
          speed: d >= 14 ? Number((0.4 + (d - 14) * 0.12).toFixed(2)) : 0,
        },
        stepShowMs: Math.max(450, 800 - d * 15),
      },
    };
  });
}

export const pathFinderGameDef: GameDefinition<PathFinderParams> = {
  meta: {
    groupId: 21,
    id: 'PathFinder',
    milestone: 'M3',
    title: { hu: 'Útvonalkereső', en: 'Path Finder' },
    shortDescription: {
      hu: 'Jegyezd meg és koppintsd vissza a pontok közti útvonalat!',
      en: 'Memorize and reproduce the spatial path between dots!',
    },
    fullDescription: {
      hu: 'Térbeli szekvenciális munkamemória-játék egyre hosszabb és kereszteződő útvonalakkal.',
      en: 'Visuospatial sequential working memory game with increasing path length, crossings, and moving dots.',
    },
    instructions: {
      hu: 'Figyeld meg a pontok között kirajzolódó útvonalat, majd ugyanabban a sorrendben koppintsd végig a pontokat!',
      en: 'Watch the path connect across the dots, then tap the dots back in the exact same order!',
    },
    domainWeights: { 4: 70, 3: 30 },
    accessibility: {
      UsesColors: false,
      UsesArithmetic: false,
      UsesDictionary: false,
      UsesComprehensionFeature: false,
    },
    accuracyThresholds: [0.3, 0.9],
    assessmentOnly: false,
    workoutIds: { easy: 221, medium: 121, hard: 321, assessment: [1021] },
    totalLevels: 23,
    minD: 0,
    maxD: 22,
    multiplierSteps: [4, 5, 5],
    warmUpRounds: 1,
    unlocked: true,
  },
  levels: buildPathFinderLevels(false),
};
