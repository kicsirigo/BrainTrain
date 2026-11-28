import type { ExerciseLevelSpec, GameDefinition } from '../types.ts';

export interface ColorCrazeParams {
  numCards: number;
  matchDimension: 'COLOR' | 'SYMBOL' | 'BOTH';
  negationProbability: number;
  incongruentProbability: number;
  numColors: number;
}

const levels: ExerciseLevelSpec<ColorCrazeParams>[] = Array.from(
  { length: 12 },
  (_, d) => ({
    level: d,
    score: 100 + d * 35,
    goodRuns: d < 6 ? 3 : 4,
    badRuns: d < 2 ? 3 : 2,
    timeoutMs: 8000 - d * 320,
    params: {
      numCards: Math.min(12, 3 + Math.floor((d * 9) / 11)),
      matchDimension: d < 3 ? 'COLOR' : d < 6 ? 'SYMBOL' : 'BOTH',
      negationProbability:
        d < 4 ? 0 : Math.min(0.5, Number((0.15 + (d - 4) * 0.05).toFixed(2))),
      incongruentProbability: Number((0.3 + (d * 0.5) / 11).toFixed(2)),
      numColors: d < 4 ? 3 : d < 8 ? 4 : 6,
    },
  }),
);

export const colorCrazeGameDef: GameDefinition<ColorCrazeParams> = {
  meta: {
    groupId: 23,
    id: 'ColorCraze',
    milestone: 'M4',
    title: { hu: 'Színkavalkád', en: 'Color Craze' },
    shortDescription: {
      hu: 'Stroop-kihívás színekkel, formákkal és tagadással!',
      en: 'Stroop interference with colors, symbols, and negation!',
    },
    fullDescription: {
      hu: 'Stroop-interferencia és gátló kontroll játék, ahol szín-, szimbólum- és tagadott (NEM/NOT) szabályokra kell reagálni.',
      en: 'Stroop interference and inhibitory control task combining color, symbol, and negated (NOT) matching rules.',
    },
    instructions: {
      hu: "Válaszd ki a kártyát a megadott szabály (Szín vagy Szimbólum) alapján. Vigyázz: ha a 'NEM' jelzés szerepel, az ellentétes kártyát keresd!",
      en: "Pick the card matching the prompted rule (Color or Symbol). Watch out for 'NOT' cues — when negated, choose a card that does NOT match!",
    },
    domainWeights: { 3: 70, 1: 30 },
    accessibility: {
      UsesColors: true,
      UsesArithmetic: false,
      UsesDictionary: false,
      UsesComprehensionFeature: false,
    },
    accuracyThresholds: [0.3, 0.9],
    assessmentOnly: false,
    workoutIds: { easy: 223, medium: 123, hard: 323 },
    totalLevels: 12,
    minD: 0,
    maxD: 11,
    multiplierSteps: [5, 5, 5],
    warmUpRounds: 2,
    unlocked: true,
  },
  levels,
};
