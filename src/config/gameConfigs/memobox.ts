import type { ExerciseLevelSpec, GameDefinition } from '../types.ts';

export interface MemoboxParams {
  numBoxes: number;
  inSteps: number;
  outSteps: number;
  swapSteps: number;
  boxSwap: number;
  numShapes: number;
  numColors: number;
  numQuestions: number;
  stepDurationMs: number;
}

const levels: ExerciseLevelSpec<MemoboxParams>[] = Array.from(
  { length: 21 },
  (_, d) => ({
    level: d,
    score: 120 + d * 30,
    goodRuns: d < 10 ? 3 : 4,
    badRuns: d < 3 ? 3 : 2,
    timeoutMs: 12000 - d * 200,
    params: {
      numBoxes: d < 4 ? 2 : d < 12 ? 3 : 4,
      inSteps: Math.min(12, 1 + Math.floor((d * 11) / 20)),
      outSteps: d < 5 ? 0 : d < 14 ? 1 : 2,
      swapSteps: d < 4 ? 0 : d < 10 ? 1 : d < 16 ? 2 : 3,
      boxSwap: d < 6 ? 1 : d < 12 ? 2 : d < 17 ? 3 : 4,
      numShapes: d < 7 ? 2 : d < 15 ? 3 : 4,
      numColors: d < 6 ? 2 : d < 14 ? 3 : 4,
      numQuestions: d < 12 ? 1 : 2,
      stepDurationMs: 900 - d * 20,
    },
  }),
);

export const memoboxGameDef: GameDefinition<MemoboxParams> = {
  meta: {
    groupId: 1,
    id: 'Memobox',
    milestone: 'M3',
    title: { hu: 'Memobox', en: 'Memobox' },
    shortDescription: {
      hu: 'Kövesd a dobozokba ugró alakzatokat!',
      en: 'Track shapes jumping into, out of, and between boxes!',
    },
    fullDescription: {
      hu: 'Munkamemória- és vizuális követési feladat, ahol színes formák ugranak be és ki a helyet cserélő dobozokba.',
      en: 'Working memory and visual tracking task where colored shapes move in, out, and between swapping boxes.',
    },
    instructions: {
      hu: 'Figyeld a színes formákat, ahogy a dobozokba ugranak, majd a dobozok helyet cserélnek. Válaszolj, hány adott elem maradt a kérdezett dobozban.',
      en: 'Watch colored shapes hop in, out, and across boxes as the boxes swap positions. Answer how many matching items are in the queried box.',
    },
    domainWeights: { 4: 60, 3: 25, 1: 15 },
    accessibility: {
      UsesColors: false,
      UsesArithmetic: false,
      UsesDictionary: false,
      UsesComprehensionFeature: false,
    },
    accuracyThresholds: [0.6, 0.9],
    assessmentOnly: false,
    workoutIds: { easy: 201, medium: 101, hard: 301 },
    totalLevels: 21,
    minD: 0,
    maxD: 20,
    multiplierSteps: [3, 4, 5],
    warmUpRounds: 1,
    unlocked: true,
  },
  levels,
};
