import type { ExerciseLevelSpec, GameDefinition } from '../types.ts';

export interface WordsmithParams {
  numWords: number;
  wordLength: number;
  vanishAfterMs: number;
  symbolMaskRatio: number;
}

const levels: ExerciseLevelSpec<WordsmithParams>[] = Array.from(
  { length: 26 },
  (_, d) => ({
    level: d,
    score: 100 + d * 20,
    goodRuns: 3,
    badRuns: d < 3 ? 3 : 2,
    timeoutMs: 12000 - d * 200,
    params: {
      numWords: d < 15 ? 1 : 2,
      wordLength: Math.min(7, 3 + Math.floor(d / 6)),
      vanishAfterMs: d < 8 ? 0 : Math.max(1800, 4000 - (d - 8) * 120),
      symbolMaskRatio:
        d < 12 ? 0 : Number(Math.min(0.5, 0.15 + (d - 12) * 0.03).toFixed(2)),
    },
  }),
);

export const wordsmithGameDef: GameDefinition<WordsmithParams> = {
  meta: {
    groupId: 27,
    id: 'Wordsmith',
    milestone: 'M4',
    title: { hu: 'Szókovács', en: 'Wordsmith' },
    shortDescription: {
      hu: 'Építs szavakat betűpárok közül választva!',
      en: 'Build target words by picking the right letter at each slot!',
    },
    fullDescription: {
      hu: 'Gyors lexikai döntés és betűdiszkrimináció eltűnő vagy maszkolt betűkkel.',
      en: 'Rapid lexical recognition and orthographic discrimination with vanishing and masked letters.',
    },
    instructions: {
      hu: 'Minden pozícióban válassz a két felkínált betű közül, hogy kirakd a szót. Magasabb szinten egyes betűk eltűnnek vagy szimbólummá alakulnak.',
      en: 'Choose between two letters at each position to assemble the word(s). At higher levels, some letters vanish or turn into symbols.',
    },
    domainWeights: { 1: 70, 2: 30 },
    accessibility: {
      UsesColors: false,
      UsesArithmetic: false,
      UsesDictionary: true,
      UsesComprehensionFeature: false,
    },
    accuracyThresholds: [0.3, 0.9],
    assessmentOnly: false,
    workoutIds: { easy: 227, medium: 127, hard: 327 },
    totalLevels: 26,
    minD: 0,
    maxD: 25,
    multiplierSteps: [4, 5, 5],
    warmUpRounds: 1,
    unlocked: true,
  },
  levels,
};
