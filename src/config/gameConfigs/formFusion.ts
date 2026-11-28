import type { ExerciseLevelSpec, GameDefinition } from '../types.ts';

export interface FormFusionParams {
  gridSize: number;
  numTerms: number;
  operations: Array<'+' | '-'>;
  numOptions: number;
  minActiveCells: number;
  maxActiveCells: number;
}

const levels: ExerciseLevelSpec<FormFusionParams>[] = Array.from(
  { length: 15 },
  (_, d) => {
    const gridSize = d < 4 ? 2 : d < 10 ? 3 : 4;
    return {
      level: d,
      score: 115 + d * 30,
      goodRuns: d < 7 ? 3 : 4,
      badRuns: d < 3 ? 3 : 2,
      timeoutMs: 13000 - d * 300,
      params: {
        gridSize,
        numTerms: d < 7 ? 2 : 3,
        operations: d < 3 ? ['+'] : ['+', '-'],
        numOptions: 4,
        minActiveCells: Math.max(1, Math.floor(gridSize * gridSize * 0.25)),
        maxActiveCells: Math.ceil(gridSize * gridSize * 0.65),
      },
    };
  },
);

export const formFusionGameDef: GameDefinition<FormFusionParams> = {
  meta: {
    groupId: 13,
    id: 'FormFusion',
    milestone: 'M3',
    title: { hu: 'Formafúzió', en: 'Form Fusion' },
    shortDescription: {
      hu: 'Vizuális halmazműveletek rácsmintákon!',
      en: 'Visual union and difference operations on grid patterns!',
    },
    fullDescription: {
      hu: 'Logikai és téri következtetés: rácsábrák uniója (+) és különbsége (−) időnyomás alatt.',
      en: 'Visual-spatial logical reasoning combining grid pattern union (+) and difference (−) operations.',
    },
    instructions: {
      hu: 'Add össze (+) vagy vond ki (−) a megadott rácsmintákat fejben, majd válaszd ki a 4 lehetőség közül a helyes eredménymintát.',
      en: 'Combine (+) or subtract (−) the shown grid patterns mentally, then select the matching result from the 4 options.',
    },
    domainWeights: { 2: 70, 1: 30 },
    accessibility: {
      UsesColors: false,
      UsesArithmetic: false,
      UsesDictionary: false,
      UsesComprehensionFeature: true,
    },
    accuracyThresholds: [0.3, 0.9],
    assessmentOnly: false,
    workoutIds: { easy: 213, medium: 113, hard: 313, assessment: [1013] },
    totalLevels: 15,
    minD: 0,
    maxD: 14,
    multiplierSteps: [4, 5, 5],
    warmUpRounds: 1,
    unlocked: true,
  },
  levels,
};
