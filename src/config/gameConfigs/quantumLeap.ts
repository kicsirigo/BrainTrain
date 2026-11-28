import type { ExerciseLevelSpec, GameDefinition } from '../types.ts';

export interface QuantumLeapParams {
  gridCols: number;
  visibleRows: number;
  numArrows: number;
  incongruentChance: number;
  colorFilterMode: boolean;
  trapProbability: number;
  scrollSpeed: number;
}

const ARROW_COUNTS = [1, 1, 3, 3, 3, 5, 5, 5, 5, 5, 7, 7, 7, 7, 7, 7, 7];

const levels: ExerciseLevelSpec<QuantumLeapParams>[] = Array.from(
  { length: 17 },
  (_, d) => ({
    level: d,
    score: 95 + d * 25,
    goodRuns: 4,
    badRuns: d < 3 ? 3 : 2,
    timeoutMs: 5500 - d * 150,
    params: {
      gridCols: 5,
      visibleRows: 6,
      numArrows: ARROW_COUNTS[d],
      incongruentChance: Number(Math.min(0.7, d * 0.045).toFixed(2)),
      colorFilterMode: d >= 8,
      trapProbability:
        d < 4 ? 0 : Number(Math.min(0.35, (d - 3) * 0.025).toFixed(2)),
      scrollSpeed: Number((1.0 + d * 0.075).toFixed(2)),
    },
  }),
);

export const quantumLeapGameDef: GameDefinition<QuantumLeapParams> = {
  meta: {
    groupId: 25,
    id: 'QuantumLeap',
    milestone: 'M3',
    title: { hu: 'Kvantumugrás', en: 'Quantum Leap' },
    shortDescription: {
      hu: 'Ugorj a helyes nyíl irányába a csapdák között!',
      en: "Jump in the target arrow's direction while ignoring distractors!",
    },
    fullDescription: {
      hu: 'Eriksen Flanker-alapú szelektív figyelmi és gátló kontroll játék gördülő mezőkkel.',
      en: 'Eriksen Flanker-inspired selective attention and inhibitory control game on a scrolling grid.',
    },
    instructions: {
      hu: 'Ugorj balra-fel, fel vagy jobbra-fel a középső (vagy a színeddel egyező) nyíl irányába, és kerüld el a félrevezető nyilakat meg a csapdákat!',
      en: 'Jump up-left, up, or up-right matching the center arrow (or the arrow matching your color), avoiding incongruent distractors and traps!',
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
    workoutIds: { easy: 225, medium: 125, hard: 325, assessment: [1025] },
    totalLevels: 17,
    minD: 0,
    maxD: 16,
    multiplierSteps: [5, 5, 5],
    warmUpRounds: 2,
    unlocked: true,
  },
  levels,
};
