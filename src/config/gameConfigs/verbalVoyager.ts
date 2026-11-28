import type { ExerciseLevelSpec, GameDefinition } from '../types.ts';

export type VerbalVoyagerMode = 'Go' | 'Inverse' | 'NoGo';

export interface VerbalVoyagerParams {
  numDirections: number;
  poolSize: number;
  modes: VerbalVoyagerMode[];
  noGoChance: number;
  inverseChance: number;
  wordLength: number;
}

const levels: ExerciseLevelSpec<VerbalVoyagerParams>[] = Array.from(
  { length: 23 },
  (_, d) => ({
    level: d,
    score: 105 + d * 25,
    goodRuns: 3,
    badRuns: d < 3 ? 3 : 2,
    timeoutMs: 11000 - d * 220,
    params: {
      numDirections: d < 5 ? 2 : d < 13 ? 3 : 4,
      poolSize: Math.min(9, 5 + Math.floor(d / 5)),
      modes:
        d < 6
          ? ['Go']
          : d < 12
            ? ['Go', 'NoGo']
            : ['Go', 'Inverse', 'NoGo'],
      noGoChance: d < 6 ? 0 : 0.25,
      inverseChance: d < 12 ? 0 : 0.35,
      wordLength: Math.min(6, 3 + Math.floor(d / 7)),
    },
  }),
);

export const verbalVoyagerGameDef: GameDefinition<VerbalVoyagerParams> = {
  meta: {
    groupId: 29,
    id: 'VerbalVoyager',
    milestone: 'M4',
    title: { hu: 'SzóUtazó', en: 'Verbal Voyager' },
    shortDescription: {
      hu: 'Döntsd el gyorsan, melyik szó rakható ki a betűkből!',
      en: 'Quickly judge which word can (or cannot) be formed from the pool!',
    },
    fullDescription: {
      hu: 'Verbális rugalmasság és kombinatorikus szóalkotás Go/Inverse/No-Go játékszabályokkal.',
      en: 'Verbal fluency and combinatorial anagram evaluation with Go, Inverse, and No-Go modes.',
    },
    instructions: {
      hu: "Vizsgáld meg a középső betűkészletet! 'Kirakható' módban válaszd a kirakható szót, 'Fordított' módban a NEM kirakhatót, vagy nyomj az 'EGYIK SEM' gombra, ha egyik sem illik!",
      en: "Check the center letter pool! Pick the formable word in Go mode, the UNFORMABLE word in Inverse mode, or tap 'NONE' if no option matches!",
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
    workoutIds: { easy: 229, medium: 129, hard: 329 },
    totalLevels: 23,
    minD: 0,
    maxD: 22,
    multiplierSteps: [4, 5, 5],
    warmUpRounds: 1,
    unlocked: true,
  },
  levels,
};
