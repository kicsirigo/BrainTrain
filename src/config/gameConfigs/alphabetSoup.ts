import type { ExerciseLevelSpec, GameDefinition } from '../types.ts';

export interface AlphabetSoupParams {
  gridRows: number;
  gridCols: number;
  itemSize: 1 | 2 | 3;
  minWordLen: number;
  maxWordLen: number;
  itemMovement: boolean;
  itemSwitching: boolean;
  moveIntervalMs: number;
}

const GRID_ROWS = [3, 3, 4, 4, 4, 5, 5, 5, 5];
const GRID_COLS = [3, 4, 4, 4, 5, 5, 5, 5, 6];
const ITEM_SIZES: Array<1 | 2 | 3> = [1, 1, 1, 2, 2, 2, 2, 3, 3];

const levels: ExerciseLevelSpec<AlphabetSoupParams>[] = Array.from(
  { length: 9 },
  (_, d) => ({
    level: d,
    score: 100 + d * 40,
    goodRuns: 3,
    badRuns: d < 2 ? 3 : 2,
    timeoutMs: 18000 - d * 600,
    params: {
      gridRows: GRID_ROWS[d],
      gridCols: GRID_COLS[d],
      itemSize: ITEM_SIZES[d],
      minWordLen: d < 4 ? 3 : 4,
      maxWordLen: Math.min(8, 5 + Math.floor(d / 2)),
      itemMovement: d >= 3,
      itemSwitching: d >= 6,
      moveIntervalMs:
        d < 3 ? 0 : Math.max(2000, 3000 - (d - 3) * 200),
    },
  }),
);

export const alphabetSoupGameDef: GameDefinition<AlphabetSoupParams> = {
  meta: {
    groupId: 4,
    id: 'AlphabetSoup',
    milestone: 'M4',
    title: { hu: 'Betűleves', en: 'Alphabet Soup' },
    shortDescription: {
      hu: 'Alkoss szavakat a mozgó betűcsempékből!',
      en: 'Form valid words from moving letter and syllable tiles!',
    },
    fullDescription: {
      hu: 'Verbális gyorsaság és vizuális keresés mozgó betű- és szótagcsempékből alkotott magyar és angol szavakkal.',
      en: 'Verbal fluency and visual scanning forming words from dynamic letter and syllable tiles.',
    },
    instructions: {
      hu: 'Érintsd meg egymás után a csempéket, hogy értelmes magyar szavakat rakj ki. Magasabb szinten a csempék mozognak és helyet cserélnek.',
      en: 'Tap tiles in sequence to spell valid English words. At higher levels, tiles move and swap positions every few seconds.',
    },
    domainWeights: { 1: 70, 3: 30 },
    accessibility: {
      UsesColors: false,
      UsesArithmetic: false,
      UsesDictionary: true,
      UsesComprehensionFeature: false,
    },
    accuracyThresholds: [0.3, 0.9],
    assessmentOnly: false,
    workoutIds: { easy: 204, medium: 104, hard: 304 },
    totalLevels: 9,
    minD: 0,
    maxD: 8,
    multiplierSteps: [3, 4, 5],
    warmUpRounds: 1,
    unlocked: true,
  },
  levels,
};
