import type { ExerciseLevelSpec, GameDefinition } from '../types.ts';

export interface ShufflerParams {
  totalCards: number;
  revealedCards: number;
  numShuffles: number;
  shuffleSpeedMs: number;
  memorizeMs: number;
}

const levels: ExerciseLevelSpec<ShufflerParams>[] = Array.from(
  { length: 19 },
  (_, d) => {
    const totalCards = Math.min(11, 2 + Math.floor(d / 2));
    return {
      level: d,
      score: 100 + d * 25,
      goodRuns: 3,
      badRuns: d < 3 ? 3 : 2,
      timeoutMs: 9000 - d * 150,
      memorizeTimeoutMs: Math.max(1200, 2400 - d * 60),
      params: {
        totalCards,
        revealedCards: Math.min(10, Math.max(1, totalCards - 1)),
        numShuffles: Math.min(6, 1 + Math.floor(d / 3)),
        shuffleSpeedMs: Math.max(300, 850 - d * 30),
        memorizeMs: Math.max(1200, 2400 - d * 60),
      },
    };
  },
);

export const shufflerGameDef: GameDefinition<ShufflerParams> = {
  meta: {
    groupId: 19,
    id: 'Shuffler',
    milestone: 'M3',
    title: { hu: 'Keverő', en: 'Shuffler' },
    shortDescription: {
      hu: 'Kövesd szemmel a megjelölt kártyát keverés közben!',
      en: 'Keep your eyes on the target card as cards swap!',
    },
    fullDescription: {
      hu: 'Vizuális figyelem- és munkamemória-követés klasszikus kártyacsere mechanikával.',
      en: 'Dynamic visual attention and object tracking through pairwise card swaps.',
    },
    instructions: {
      hu: 'Jegyezd meg a megjelölt célkártya helyét, majd kövesd a páros cseréket a lefordított lapok között, és koppints a végén a célra!',
      en: 'Spot the marked target card before it flips face-down, track it through pairwise shuffles, and tap it at the end!',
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
    workoutIds: { easy: 219, medium: 119, hard: 319 },
    totalLevels: 19,
    minD: 0,
    maxD: 18,
    multiplierSteps: [4, 5, 5],
    warmUpRounds: 1,
    unlocked: true,
  },
  levels,
};
