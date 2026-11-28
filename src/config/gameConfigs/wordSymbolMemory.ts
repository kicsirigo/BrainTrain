import type { ExerciseLevelSpec, GameDefinition } from '../types.ts';

export interface WordSymbolMemoryParams {
  numWords: number;
  numSymbols: number;
  lureCount: number;
  totalTestItems: number;
  memorizePerItemMs: number;
  skipMemorizePhase: boolean;
  expirySeconds?: number;
}

const levels: ExerciseLevelSpec<WordSymbolMemoryParams>[] = [
  {
    level: 0,
    score: 0,
    goodRuns: 1,
    badRuns: 1,
    timeoutMs: 15000,
    memorizeTimeoutMs: 2000,
    params: {
      numWords: 3,
      numSymbols: 2,
      lureCount: 5,
      totalTestItems: 10,
      memorizePerItemMs: 2000,
      skipMemorizePhase: false,
    },
  },
  {
    level: 1,
    score: 100,
    goodRuns: 1,
    badRuns: 1,
    timeoutMs: 15000,
    memorizeTimeoutMs: 2000,
    params: {
      numWords: 20,
      numSymbols: 15,
      lureCount: 40,
      totalTestItems: 75,
      memorizePerItemMs: 2000,
      skipMemorizePhase: false,
    },
  },
  {
    level: 2,
    score: 100,
    goodRuns: 1,
    badRuns: 1,
    timeoutMs: 15000,
    memorizeTimeoutMs: 0,
    params: {
      numWords: 20,
      numSymbols: 15,
      lureCount: 40,
      totalTestItems: 75,
      memorizePerItemMs: 0,
      skipMemorizePhase: true,
      expirySeconds: 10800,
    },
  },
];

export const wordSymbolMemoryGameDef: GameDefinition<WordSymbolMemoryParams> = {
  meta: {
    groupId: 34,
    id: 'WordSymbolMemory',
    milestone: 'M4',
    title: { hu: 'Szó–Szimbólum Memória', en: 'Word–Symbol Memory' },
    shortDescription: {
      hu: 'Epizodikus azonnali és késleltetett felismerési felmérő',
      en: 'Episodic immediate and delayed recognition assessment',
    },
    fullDescription: {
      hu: '20 szó és 15 szimbólum epizodikus bevésése, majd 75 elemből álló azonnali és 3 órán belüli késleltetett felismerési felmérés.',
      en: 'Episodic encoding of 20 words and 15 symbols followed by 75-item immediate and delayed (within 3h) recognition tests.',
    },
    instructions: {
      hu: 'Jegyezd meg a megjelenő 20 szót és 15 szimbólumot, majd a tesztben döntsd el mindegyik elemről (Igen/Nem), hogy láttad-e az imént.',
      en: 'Memorize the 20 words and 15 symbols, then indicate Yes or No for each test item on whether it appeared in the study set.',
    },
    domainWeights: { 4: 100 },
    accessibility: {
      UsesColors: false,
      UsesArithmetic: false,
      UsesDictionary: true,
      UsesComprehensionFeature: false,
    },
    accuracyThresholds: [0.3, 0.9],
    assessmentOnly: true,
    workoutIds: { assessment: [1134, 1234] },
    totalLevels: 3,
    minD: 0,
    maxD: 2,
    multiplierSteps: [5, 5, 5],
    warmUpRounds: 0,
    unlocked: true,
  },
  levels,
};
