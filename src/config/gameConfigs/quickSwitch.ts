import type { ExerciseLevelSpec, GameDefinition } from '../types.ts';

export type QuickSwitchRule =
  | 'Number'
  | 'Letter'
  | 'Color'
  | 'Symbol'
  | 'Shape'
  | 'Rotation'
  | 'Size';

export interface QuickSwitchParams {
  gridRows: number;
  gridCols: number;
  numTargets: number;
  ruleCycle: QuickSwitchRule[];
  numberStep: number;
}

function getRuleCycle(d: number): QuickSwitchRule[] {
  if (d <= 2) return ['Number'];
  if (d <= 6) return ['Number', 'Letter'];
  if (d <= 10) return ['Number', 'Letter', 'Color'];
  if (d <= 14) return ['Number', 'Letter', 'Color', 'Symbol', 'Shape'];
  return ['Number', 'Letter', 'Color', 'Symbol', 'Shape', 'Rotation', 'Size'];
}

const levels: ExerciseLevelSpec<QuickSwitchParams>[] = Array.from(
  { length: 20 },
  (_, d) => ({
    level: d,
    score: 130 + d * 30,
    goodRuns: 3,
    badRuns: d < 3 ? 3 : 2,
    timeoutMs: 22000 - d * 400,
    params: {
      gridRows: 5,
      gridCols: d < 10 ? 6 : 9,
      numTargets: Math.min(20, 8 + Math.floor((d * 12) / 19)),
      ruleCycle: getRuleCycle(d),
      numberStep: 1 + Math.floor(d / 4),
    },
  }),
);

export const quickSwitchGameDef: GameDefinition<QuickSwitchParams> = {
  meta: {
    groupId: 32,
    id: 'QuickSwitch',
    milestone: 'M3',
    title: { hu: 'Gyorsváltás', en: 'Quick Switch' },
    shortDescription: {
      hu: 'Trail-Making tábla váltakozó szabályokkal!',
      en: 'Trail-Making grid with cyclically alternating rules!',
    },
    fullDescription: {
      hu: 'Kognitív rugalmasság és figyelmi váltás (Trail-Making A/B) többdimenziós szabályciklusokkal.',
      en: 'Cognitive flexibility and set-shifting (Trail-Making A/B) with multi-rule cyclic sequences.',
    },
    instructions: {
      hu: 'Koppints sorrendben a mezőkre a kijelölt, ciklikusan váltakozó szabályok (Számok, Betűk, Színek, Szimbólumok, Formák) szerint!',
      en: 'Tap cells in sequence following cyclically alternating rules (Numbers, Letters, Colors, Symbols, Shapes, Rotation, Size)!',
    },
    domainWeights: { 3: 60, 4: 25, 1: 15 },
    accessibility: {
      UsesColors: false,
      UsesArithmetic: false,
      UsesDictionary: false,
      UsesComprehensionFeature: false,
    },
    accuracyThresholds: [0.3, 0.9],
    assessmentOnly: false,
    workoutIds: { easy: 232, medium: 132, hard: 332, assessment: [1132] },
    totalLevels: 20,
    minD: 0,
    maxD: 19,
    multiplierSteps: [4, 5, 5],
    warmUpRounds: 1,
    unlocked: true,
  },
  levels,
};
