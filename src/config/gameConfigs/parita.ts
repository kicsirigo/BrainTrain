import type { ExerciseLevelSpec, GameDefinition } from '../types.ts';

export interface ParitaParams {
  nBack: number;
  numVisualSymbols: number;
  numAudioDigits: number;
  stimulusDurationMs: number;
  isiMs: number;
  visualMatchChance: number;
  audioMatchChance: number;
}

const levels: ExerciseLevelSpec<ParitaParams>[] = Array.from(
  { length: 35 },
  (_, d) => {
    const stimulusDurationMs = Math.max(1200, 2200 - d * 28);
    const isiMs = Math.max(600, 1000 - d * 10);
    return {
      level: d,
      score: 120 + d * 25,
      goodRuns: 4,
      badRuns: d < 3 ? 3 : 2,
      timeoutMs: stimulusDurationMs + isiMs,
      params: {
        nBack: Math.min(7, 1 + Math.floor(d / 5)),
        numVisualSymbols: Math.min(9, 6 + Math.floor(d / 10)),
        numAudioDigits: 9,
        stimulusDurationMs,
        isiMs,
        visualMatchChance: 0.3,
        audioMatchChance: 0.3,
      },
    };
  },
);

export const paritaGameDef: GameDefinition<ParitaParams> = {
  meta: {
    groupId: 36,
    id: 'Parita',
    milestone: 'M4',
    title: { hu: 'Parita', en: 'Parita' },
    shortDescription: {
      hu: 'Dual N-back: szinkron vizuális és hangos ingerek!',
      en: 'Dual N-back: simultaneous visual symbols and spoken digits!',
    },
    fullDescription: {
      hu: 'Kettős csatornás Dual N-back gyakorlat szinkronizált vizuális szimbólumokkal és magyar/angol hangbemondású számjegyekkel.',
      en: 'Dual-stream N-back training combining visual symbols with localized spoken digits (1–9) and visual fallback cues.',
    },
    instructions: {
      hu: 'Figyeld egyszerre a megjelenő jeleket és a kimondott számokat (1–9)! Nyomd meg külön a Vizuális vagy a Hang egyezés gombot, ha megegyezik az N lépéssel korábbival.',
      en: 'Track both visual symbols and spoken digits (1–9) at the same time! Press Visual Match or Audio Match whenever either stream matches N steps back.',
    },
    domainWeights: { 3: 70, 4: 30 },
    accessibility: {
      UsesColors: false,
      UsesArithmetic: false,
      UsesDictionary: false,
      UsesComprehensionFeature: false,
    },
    accuracyThresholds: [0.3, 0.9],
    assessmentOnly: false,
    workoutIds: { easy: 236, medium: 136, hard: 336 },
    totalLevels: 35,
    minD: 0,
    maxD: 34,
    multiplierSteps: [4, 5, 5],
    warmUpRounds: 2,
    unlocked: true,
  },
  levels,
};
