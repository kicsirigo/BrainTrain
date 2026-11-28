import type { AgeGroup, HistogramEntry } from './types.ts';

export const AGE_GROUP_FACTORS: Record<AgeGroup, number> = {
  1: 0.94,
  2: 1.0,
  3: 0.99,
  4: 0.95,
  5: 0.9,
  6: 0.84,
  7: 0.78,
  8: 0.72,
};

interface HistogramBaseline {
  keyId: number;
  baseThreshold: number;
  baseMax: number;
  hardCapMax?: number;
}

const GAME_HISTOGRAM_BASELINES: readonly HistogramBaseline[] = [
  { keyId: 1, baseThreshold: 1800, baseMax: 4200 }, // Memobox
  { keyId: 4, baseThreshold: 1600, baseMax: 3800 }, // AlphabetSoup
  { keyId: 5, baseThreshold: 2100, baseMax: 4800 }, // Rotator
  { keyId: 7, baseThreshold: 2000, baseMax: 4600 }, // ChainReaction
  { keyId: 9, baseThreshold: 2600, baseMax: 5800 }, // MathBlitz
  { keyId: 11, baseThreshold: 2800, baseMax: 6200 }, // Symbolism
  { keyId: 12, baseThreshold: 1900, baseMax: 4400 }, // Formula
  { keyId: 13, baseThreshold: 2200, baseMax: 5000 }, // FormFusion
  { keyId: 17, baseThreshold: 2400, baseMax: 5400 }, // Memoflow
  { keyId: 19, baseThreshold: 1900, baseMax: 4500 }, // Shuffler
  { keyId: 21, baseThreshold: 2300, baseMax: 5200 }, // PathFinder
  { keyId: 22, baseThreshold: 2100, baseMax: 4900 }, // PathFinderReverse
  { keyId: 23, baseThreshold: 2500, baseMax: 5600 }, // ColorCraze
  { keyId: 25, baseThreshold: 2400, baseMax: 5500 }, // QuantumLeap
  { keyId: 27, baseThreshold: 2000, baseMax: 4600 }, // Wordsmith
  { keyId: 29, baseThreshold: 2100, baseMax: 4800 }, // VerbalVoyager
  { keyId: 32, baseThreshold: 2200, baseMax: 5100 }, // QuickSwitch
  { keyId: 33, baseThreshold: 1400, baseMax: 3200 }, // MissingLink
  { keyId: 34, baseThreshold: 52, baseMax: 75, hardCapMax: 75 }, // WordSymbolMemory
  { keyId: 36, baseThreshold: 2400, baseMax: 5600 }, // Parita
  { keyId: 38, baseThreshold: 2000, baseMax: 4700 }, // WordMemoBox
];

const ASSESSMENT_HISTOGRAM_BASELINES: readonly HistogramBaseline[] = [
  { keyId: 1005, baseThreshold: 1350, baseMax: 3100 }, // Rotator Cycle 1 (60s)
  { keyId: 1013, baseThreshold: 1400, baseMax: 3200 }, // FormFusion Cycle 1 (60s)
  { keyId: 1021, baseThreshold: 1450, baseMax: 3300 }, // PathFinder Cycle 1 (60s)
  { keyId: 1025, baseThreshold: 1500, baseMax: 3400 }, // QuantumLeap Cycle 1 (60s)
  { keyId: 1111, baseThreshold: 45, baseMax: 85 }, // Symbolism Cycle 2+ (120s DSST)
  { keyId: 1132, baseThreshold: 185, baseMax: 255 }, // QuickSwitch Cycle 2+ (TMT)
  { keyId: 1133, baseThreshold: 1400, baseMax: 3200 }, // MissingLink Cycle 2+ (Raven)
  { keyId: 1134, baseThreshold: 52, baseMax: 75, hardCapMax: 75 }, // WordSymbolMemory Immediate
  { keyId: 1234, baseThreshold: 48, baseMax: 75, hardCapMax: 75 }, // WordSymbolMemory Delayed
];

const AGE_GROUPS: readonly AgeGroup[] = [1, 2, 3, 4, 5, 6, 7, 8];

function expandBaseline(b: HistogramBaseline): HistogramEntry[] {
  return AGE_GROUPS.map((ageGroup) => {
    const factor = AGE_GROUP_FACTORS[ageGroup];
    const thresholdResult = Math.max(1, Math.round(b.baseThreshold * factor));
    let maxResult = Math.max(
      thresholdResult + 1,
      Math.round(b.baseMax * factor),
    );
    if (b.hardCapMax !== undefined) {
      maxResult = Math.min(b.hardCapMax, maxResult);
    }
    return {
      keyId: b.keyId,
      ageGroup,
      thresholdResult,
      maxResult,
    };
  });
}

export const HISTOGRAM_TABLE: readonly HistogramEntry[] = [
  ...GAME_HISTOGRAM_BASELINES.flatMap(expandBaseline),
  ...ASSESSMENT_HISTOGRAM_BASELINES.flatMap(expandBaseline),
];

const HISTOGRAM_MAP = new Map<string, HistogramEntry>(
  HISTOGRAM_TABLE.map((entry) => [`${entry.keyId}:${entry.ageGroup}`, entry]),
);

export function lookupHistogram(
  keyId: number,
  ageGroup: AgeGroup,
): HistogramEntry | undefined {
  return HISTOGRAM_MAP.get(`${keyId}:${ageGroup}`);
}
