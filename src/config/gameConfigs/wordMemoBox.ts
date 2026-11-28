import type { ExerciseLevelSpec, GameDefinition } from '../types.ts';

export interface WordMemoBoxParams {
  minWordLen: number;
  maxWordLen: number;
  enterDurationMs: number;
  wordsBetweenProbes: number;
  probesPerCycle: number;
  lureProbability: number;
  recycledLureProbability: number;
}

const levels: ExerciseLevelSpec<WordMemoBoxParams>[] = Array.from(
  { length: 25 },
  (_, d) => ({
    level: d,
    score: 110 + d * 25,
    goodRuns: 3,
    badRuns: d < 3 ? 3 : 2,
    timeoutMs: 9000 - d * 150,
    params: {
      minWordLen: d < 10 ? 3 : 4,
      maxWordLen: Math.min(8, 4 + Math.floor(d / 5)),
      enterDurationMs: Math.max(300, 600 - d * 12),
      wordsBetweenProbes: Math.min(7, 2 + Math.floor(d / 4)),
      probesPerCycle: Math.min(5, 1 + Math.floor(d / 5)),
      lureProbability: 0.3,
      recycledLureProbability: 0.2,
    },
  }),
);

export const wordMemoBoxGameDef: GameDefinition<WordMemoBoxParams> = {
  meta: {
    groupId: 38,
    id: 'WordMemoBox',
    milestone: 'M4',
    title: { hu: 'SzóMemobox', en: 'Word MemoBox' },
    shortDescription: {
      hu: 'Folyamatos verbális munkamemória dobozzal!',
      en: 'Continuous verbal working memory box challenge!',
    },
    fullDescription: {
      hu: 'Folyamatos verbális munkamemória-frissítés dobozba érkező és onnan kikerülő szavakkal.',
      en: 'Continuous verbal working memory updating tracking words entering and leaving the memory box.',
    },
    instructions: {
      hu: 'Szavak úsznak be a dobozba. Minden néhány szó után válaszolj (Igen/Nem), hogy a kérdezett szó jelenleg benne van-e a dobozban!',
      en: 'Words slide into the box. Every few words, answer Yes or No whether the queried word is currently inside the box!',
    },
    domainWeights: { 4: 70, 3: 30 },
    accessibility: {
      UsesColors: false,
      UsesArithmetic: false,
      UsesDictionary: true,
      UsesComprehensionFeature: false,
    },
    accuracyThresholds: [0.3, 0.9],
    assessmentOnly: false,
    workoutIds: { easy: 238, medium: 138, hard: 338 },
    totalLevels: 25,
    minD: 0,
    maxD: 24,
    multiplierSteps: [4, 5, 5],
    warmUpRounds: 1,
    unlocked: true,
  },
  levels,
};
