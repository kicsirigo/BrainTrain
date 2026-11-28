import type { ExerciseLevelSpec, GameDefinition } from '../types.ts';

export interface SymbolismParams {
  numPairs: number;
  flipAfterCorrectCount: number;
  shuffleButtonsEvery: number;
}

const levels: ExerciseLevelSpec<SymbolismParams>[] = Array.from(
  { length: 13 },
  (_, d) => ({
    level: d,
    score: 80 + d * 25,
    goodRuns: 4,
    badRuns: d < 2 ? 3 : 2,
    timeoutMs: 6000 - d * 200,
    params: {
      numPairs: Math.min(12, 2 + Math.floor((d * 10) / 12)),
      flipAfterCorrectCount:
        d < 3 ? 0 : Math.max(2, 5 - Math.floor((d - 3) / 3)),
      shuffleButtonsEvery:
        d < 5 ? 0 : Math.max(3, 8 - Math.floor((d - 5) / 2)),
    },
  }),
);

export const symbolismGameDef: GameDefinition<SymbolismParams> = {
  meta: {
    groupId: 11,
    id: 'Symbolism',
    milestone: 'M3',
    title: { hu: 'Szimbolizmus', en: 'Symbolism' },
    shortDescription: {
      hu: 'Párosítsd villámgyorsan a karaktereket és szimbólumokat!',
      en: 'Rapidly match characters to their paired symbols!',
    },
    fullDescription: {
      hu: 'Digit-Symbol Substitution (DSST) ihletésű feldolgozási sebesség és asszociatív memória feladat.',
      en: 'Processing speed and associative memory task inspired by the Digit-Symbol Substitution Test (DSST).',
    },
    instructions: {
      hu: 'Válaszd ki a fenti jelhez tartozó karaktert vagy kódot. A többször eltalált kártyák lefordulnak, a gombok pedig időnként megkeverednek.',
      en: 'Tap the matching code for each symbol. Frequently solved pairs flip face-down for memory recall, and buttons shuffle periodically.',
    },
    domainWeights: { 1: 70, 4: 30 },
    accessibility: {
      UsesColors: false,
      UsesArithmetic: false,
      UsesDictionary: false,
      UsesComprehensionFeature: false,
    },
    accuracyThresholds: [0.3, 0.9],
    assessmentOnly: false,
    workoutIds: { easy: 211, medium: 111, hard: 311, assessment: [1111] },
    totalLevels: 13,
    minD: 0,
    maxD: 12,
    multiplierSteps: [5, 5, 5],
    warmUpRounds: 2,
    unlocked: true,
  },
  levels,
};
