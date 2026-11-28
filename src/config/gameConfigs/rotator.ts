import type { ExerciseLevelSpec, GameDefinition } from '../types.ts';

export interface RotatorParams {
  gridSize: number;
  numCandidates: number;
  orbitType: 'none' | 'circle' | 'square';
  orbitSpeed: number;
  selfRotate: boolean;
  cardSwaps: number;
  colorCount: number;
}

const levels: ExerciseLevelSpec<RotatorParams>[] = Array.from(
  { length: 15 },
  (_, d) => ({
    level: d,
    score: 110 + d * 30,
    goodRuns: d < 7 ? 3 : 4,
    badRuns: d < 3 ? 3 : 2,
    timeoutMs: 14000 - d * 350,
    params: {
      gridSize: 3,
      numCandidates: Math.min(6, 2 + Math.floor(d / 3)),
      orbitType: d < 3 ? 'none' : d < 9 ? 'circle' : 'square',
      orbitSpeed: d < 3 ? 0 : Number((0.4 + (d - 3) * 0.09).toFixed(2)),
      selfRotate: d >= 2,
      cardSwaps: d < 6 ? 0 : d < 11 ? 1 : 2,
      colorCount: d < 5 ? 2 : d < 10 ? 3 : 4,
    },
  }),
);

export const rotatorGameDef: GameDefinition<RotatorParams> = {
  meta: {
    groupId: 5,
    id: 'Rotator',
    milestone: 'M3',
    title: { hu: 'Forgató', en: 'Rotator' },
    shortDescription: {
      hu: 'Találd meg az elforgatott 3×3-as mintát!',
      en: 'Spot the matching rotated 3×3 matrix among moving candidates!',
    },
    fullDescription: {
      hu: 'Térbeli mentális rotációs gyakorlat mozgó és önmaguk körül forgó 3×3-as színrácsokkal.',
      en: 'Spatial mental rotation exercise with orbiting and self-rotating 3×3 colored grid candidates.',
    },
    instructions: {
      hu: 'Keresd meg azt a jelölt kártyát, amely a referencia 3×3-as ábra pontos elforgatott mása, miközben a kártyák keringenek és forognak.',
      en: 'Find the candidate card that matches the 3×3 reference grid after rotation, while candidates orbit and rotate.',
    },
    domainWeights: { 2: 60, 1: 25, 3: 15 },
    accessibility: {
      UsesColors: true,
      UsesArithmetic: false,
      UsesDictionary: false,
      UsesComprehensionFeature: false,
    },
    accuracyThresholds: [0.3, 0.9],
    assessmentOnly: false,
    workoutIds: { easy: 205, medium: 105, hard: 305, assessment: [1005] },
    totalLevels: 15,
    minD: 0,
    maxD: 14,
    multiplierSteps: [4, 5, 5],
    warmUpRounds: 1,
    unlocked: true,
  },
  levels,
};
