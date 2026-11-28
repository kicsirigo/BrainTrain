import type { ExerciseLevelSpec, GameDefinition } from '../types.ts';

export interface ChainReactionParams {
  chainLength: number;
  operations: Array<'+' | '-' | '*' | '/'>;
  maxOperand: number;
  numSymbolSubstitutions: number;
  vanishAfterSteps: number;
  numChoices: number;
}

const levels: ExerciseLevelSpec<ChainReactionParams>[] = Array.from(
  { length: 15 },
  (_, d) => ({
    level: d,
    score: 120 + d * 35,
    goodRuns: 3,
    badRuns: d < 3 ? 3 : 2,
    timeoutMs: 12000 - d * 250,
    params: {
      chainLength: Math.min(8, 3 + Math.floor(d / 3)),
      operations:
        d < 3
          ? ['+', '-']
          : d < 8
            ? ['+', '-', '*']
            : ['+', '-', '*', '/'],
      maxOperand: Math.min(50, 9 + d * 3),
      numSymbolSubstitutions:
        d < 4 ? 0 : Math.min(5, 1 + Math.floor((d - 4) / 2)),
      vanishAfterSteps: 1,
      numChoices: 4,
    },
  }),
);

export const chainReactionGameDef: GameDefinition<ChainReactionParams> = {
  meta: {
    groupId: 7,
    id: 'ChainReaction',
    milestone: 'M4',
    title: { hu: 'Láncreakció', en: 'Chain Reaction' },
    shortDescription: {
      hu: 'Folyamatos fejszámolási lánc szimbólumokkal!',
      en: 'Continuous mental arithmetic chain with disappearing symbol values!',
    },
    fullDescription: {
      hu: 'Munkamemória-alapú számtani láncreakció eltűnő szimbólum-értékhelyettesítésekkel.',
      en: 'Working memory mental arithmetic chains with vanishing symbol-to-number substitutions.',
    },
    instructions: {
      hu: 'Számold ki a műveletsort lépésről lépésre! Az előző eredmény lesz a következő kiinduló száma. Magasabb szinten a szimbólumok értékét is meg kell jegyezned.',
      en: 'Compute each operation using the previous result as the next left operand. At higher levels, memorize symbol-to-number substitutions after they vanish.',
    },
    domainWeights: { 4: 60, 1: 25, 2: 15 },
    accessibility: {
      UsesColors: false,
      UsesArithmetic: true,
      UsesDictionary: false,
      UsesComprehensionFeature: false,
    },
    accuracyThresholds: [0.3, 0.9],
    assessmentOnly: false,
    workoutIds: { easy: 207, medium: 107, hard: 307 },
    totalLevels: 15,
    minD: 0,
    maxD: 14,
    multiplierSteps: [4, 5, 5],
    warmUpRounds: 1,
    unlocked: true,
  },
  levels,
};
