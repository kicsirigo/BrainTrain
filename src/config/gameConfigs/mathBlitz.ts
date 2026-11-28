import type { ExerciseLevelSpec, GameDefinition } from '../types.ts';

export interface MathBlitzParams {
  numTerms: number;
  useParentheses: boolean;
  missingTarget: 'OPERAND' | 'OPERATION' | 'BOTH';
  operations: Array<'+' | '-' | '*' | '/'>;
  maxOperand: number;
  numChoices: number;
}

const levels: ExerciseLevelSpec<MathBlitzParams>[] = Array.from(
  { length: 25 },
  (_, d) => ({
    level: d,
    score: 90 + d * 20,
    goodRuns: d < 12 ? 3 : 4,
    badRuns: d < 3 ? 3 : 2,
    timeoutMs: 9000 - d * 180,
    params: {
      numTerms: d < 8 ? 2 : d < 18 ? 3 : 4,
      useParentheses: d >= 10,
      missingTarget:
        d < 6 ? 'OPERAND' : d < 12 ? 'OPERATION' : 'BOTH',
      operations:
        d < 4
          ? ['+', '-']
          : d < 12
            ? ['+', '-', '*']
            : ['+', '-', '*', '/'],
      maxOperand: Math.min(99, 9 + d * 4),
      numChoices: d < 6 ? 3 : 4,
    },
  }),
);

export const mathBlitzGameDef: GameDefinition<MathBlitzParams> = {
  meta: {
    groupId: 9,
    id: 'MathBlitz',
    milestone: 'M4',
    title: { hu: 'MatekVillám', en: 'Math Blitz' },
    shortDescription: {
      hu: 'Villámgyors egyenlet-futószalag!',
      en: 'Fast-paced equation conveyor belt!',
    },
    fullDescription: {
      hu: 'Gyors fejszámolás és aritmetikai feldolgozási sebesség növekvő egyenlet-bonyolultsággal.',
      en: 'Rapid arithmetic processing speed completing missing operands and operators on a conveyor belt.',
    },
    instructions: {
      hu: 'Pótold a hiányzó számot vagy műveleti jelet az egyenletben, mielőtt elfogy az idő!',
      en: 'Fill in the missing operand or operator in each equation before time runs out!',
    },
    domainWeights: { 1: 70, 2: 30 },
    accessibility: {
      UsesColors: false,
      UsesArithmetic: true,
      UsesDictionary: false,
      UsesComprehensionFeature: true,
    },
    accuracyThresholds: [0.3, 0.9],
    assessmentOnly: false,
    workoutIds: { easy: 209, medium: 109, hard: 309 },
    totalLevels: 25,
    minD: 0,
    maxD: 24,
    multiplierSteps: [5, 5, 5],
    warmUpRounds: 2,
    unlocked: true,
  },
  levels,
};
