import type { ExerciseLevelSpec, GameDefinition } from '../types.ts';

export type MissingLinkRule =
  | 'Progression'
  | 'Xor'
  | 'Or'
  | 'And'
  | 'ConsistentUnion';

export interface MissingLinkParams {
  matrixSize: number;
  numOptions: number;
  numRules: number;
  rulePool: MissingLinkRule[];
  levelTimeoutSec: number;
}

function getRulePool(d: number): MissingLinkRule[] {
  if (d < 5) return ['Progression', 'ConsistentUnion'];
  if (d < 12) return ['Progression', 'Or', 'ConsistentUnion'];
  if (d < 20) return ['Progression', 'Xor', 'Or', 'ConsistentUnion'];
  return ['Progression', 'Xor', 'Or', 'And', 'ConsistentUnion'];
}

const levels: ExerciseLevelSpec<MissingLinkParams>[] = Array.from(
  { length: 27 },
  (_, d) => ({
    level: d,
    score: 150 + d * 25,
    goodRuns: 1,
    badRuns: 1,
    timeoutMs: 45000,
    params: {
      matrixSize: 3,
      numOptions: 8,
      numRules: d < 9 ? 1 : d < 18 ? 2 : 3,
      rulePool: getRulePool(d),
      levelTimeoutSec: 300,
    },
  }),
);

export const missingLinkGameDef: GameDefinition<MissingLinkParams> = {
  meta: {
    groupId: 33,
    id: 'MissingLink',
    milestone: 'M3',
    title: { hu: 'Hiányzó Láncszem', en: 'Missing Link' },
    shortDescription: {
      hu: 'Raven-mátrix vizuális logikai következtetés (Szintfelmérő)',
      en: 'Raven-style 3×3 visual matrix reasoning (Assessment)',
    },
    fullDescription: {
      hu: 'Nonverbális folyékony intelligencia és induktív következtetés 3×3-as Raven progresszív mátrixokkal.',
      en: 'Nonverbal fluid reasoning and pattern induction using 3×3 Raven-style progressive matrices.',
    },
    instructions: {
      hu: 'Elemezd a 3×3-as mátrix sorain és oszlopain végigfutó logikai szabályokat, majd válaszd ki a jobb alsó hiányzó elemet a 8 lehetőség közül.',
      en: 'Analyze the visual logic rules across rows and columns of the 3×3 matrix, then select the missing bottom-right tile from 8 choices.',
    },
    domainWeights: { 2: 70, 3: 30 },
    accessibility: {
      UsesColors: false,
      UsesArithmetic: false,
      UsesDictionary: false,
      UsesComprehensionFeature: false,
    },
    accuracyThresholds: [0.3, 0.9],
    assessmentOnly: true,
    workoutIds: { assessment: [1133] },
    totalLevels: 27,
    minD: 0,
    maxD: 26,
    multiplierSteps: [4, 5, 5],
    warmUpRounds: 0,
    unlocked: true,
  },
  levels,
};
