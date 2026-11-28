import type { ExerciseLevelSpec, GameDefinition } from '../types.ts';

export interface MemoflowParams {
  nBack: number;
  numCards: number;
  stimulusDurationMs: number;
  isiMs: number;
  matchProbability: number;
  roundsPerLevel: number;
}

const N_BACK_STEPS = [1, 1, 2, 2, 3, 3, 4, 5, 6, 7];

const levels: ExerciseLevelSpec<MemoflowParams>[] = Array.from(
  { length: 10 },
  (_, d) => {
    const stimulusDurationMs = 1400 - d * 60;
    const isiMs = 600 - d * 20;
    return {
      level: d,
      score: 120 + d * 45,
      goodRuns: 4,
      badRuns: d < 2 ? 3 : 2,
      timeoutMs: stimulusDurationMs + isiMs,
      params: {
        nBack: N_BACK_STEPS[d],
        numCards: Math.min(8, 2 + Math.floor((d * 6) / 9)),
        stimulusDurationMs,
        isiMs,
        matchProbability: 0.33,
        roundsPerLevel: 12 + d,
      },
    };
  },
);

export const memoflowGameDef: GameDefinition<MemoflowParams> = {
  meta: {
    groupId: 17,
    id: 'Memoflow',
    milestone: 'M4',
    title: { hu: 'Memoflow', en: 'Memoflow' },
    shortDescription: {
      hu: 'Klasszikus vizuális N-back munkamemória!',
      en: 'Classic visual N-back working memory challenge!',
    },
    fullDescription: {
      hu: 'Folyamatos vizuális N-back munkamemória-edzés 1-backtől egészen 7-back szintig.',
      en: 'Continuous visual N-back working memory training scaling from 1-back up to 7-back.',
    },
    instructions: {
      hu: 'Figyeld a sorban érkező kártyákat, és jelezd, ha az aktuális kártya megegyezik az N lépéssel korábbival!',
      en: 'Watch the continuous stream of cards and signal whenever the current card matches the one shown N steps ago!',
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
    workoutIds: { easy: 217, medium: 117, hard: 317 },
    totalLevels: 10,
    minD: 0,
    maxD: 9,
    multiplierSteps: [4, 5, 5],
    warmUpRounds: 1,
    unlocked: true,
  },
  levels,
};
