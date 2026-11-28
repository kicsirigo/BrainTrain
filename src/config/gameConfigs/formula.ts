import type { ExerciseLevelSpec, GameDefinition } from '../types.ts';

export interface FormulaParams {
  numTiles: number;
  operations: Array<'+' | '-' | '*' | '/'>;
  minTarget: number;
  maxTarget: number;
}

const levels: ExerciseLevelSpec<FormulaParams>[] = Array.from(
  { length: 12 },
  (_, d) => ({
    level: d,
    score: 110 + d * 30,
    goodRuns: 3,
    badRuns: d < 2 ? 3 : 2,
    timeoutMs: 12000 - d * 350,
    params: {
      numTiles: d < 3 ? 3 : d < 7 ? 4 : d < 10 ? 5 : 6,
      operations:
        d < 2
          ? ['+']
          : d < 5
            ? ['+', '-']
            : d < 8
              ? ['+', '-', '*']
              : ['+', '-', '*', '/'],
      minTarget: 10,
      maxTarget: Math.min(250, 25 + d * 20),
    },
  }),
);

export const formulaGameDef: GameDefinition<FormulaParams> = {
  meta: {
    groupId: 12,
    id: 'Formula',
    milestone: 'M4',
    title: { hu: 'Formula', en: 'Formula' },
    shortDescription: {
      hu: 'Válaszd ki a két számot, amelyek kiadják a célt!',
      en: 'Pick the two number tiles that produce the target result!',
    },
    fullDescription: {
      hu: 'Numerikus logika és kombinatorikus következtetés: két operandus kiválasztása egy céleredményhez.',
      en: 'Numerical reasoning and combinatorial deduction choosing two operands matching a target value.',
    },
    instructions: {
      hu: 'Adott egy műveleti jel és egy célszám. Koppints arra a két számcsempére, amelyek sorrendben kiadják a célértéket.',
      en: 'Given a target number and operator, tap the two number tiles that combine to equal the target.',
    },
    domainWeights: { 2: 70, 1: 30 },
    accessibility: {
      UsesColors: false,
      UsesArithmetic: true,
      UsesDictionary: false,
      UsesComprehensionFeature: true,
    },
    accuracyThresholds: [0.3, 0.9],
    assessmentOnly: false,
    workoutIds: { easy: 212, medium: 112, hard: 312 },
    totalLevels: 12,
    minD: 0,
    maxD: 11,
    multiplierSteps: [4, 5, 5],
    warmUpRounds: 1,
    unlocked: true,
  },
  levels,
};
