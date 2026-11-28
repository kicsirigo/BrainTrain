export type Locale = 'hu' | 'en';
export type BilingualText = Record<Locale, string>;

export type DomainId = 1 | 2 | 3 | 4; // 1=Speed, 2=Reasoning, 3=Attention, 4=Memory
export type AuxDomainId = 5; // 5=Self-Regulation
export type CfqSubscaleId = 101 | 102 | 103; // 101=Forgetfulness, 102=Distractibility, 103=False Triggering
export type AgeGroup = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export type Intensity = 'easy' | 'normal' | 'intense' | 'max';
export type Tier = 'easy' | 'medium' | 'hard';
export type ExerciseMode = 'Normal' | 'Survivor' | 'Practice' | 'Assessment';

export type TerminatorClassName =
  | 'TimeBasedTerminator'
  | 'SurvivorTerminator'
  | 'PracticeTerminator'
  | 'AssessmentTerminator';

export interface AccessibilityFlags {
  UsesColors: boolean;
  UsesArithmetic: boolean;
  UsesDictionary: boolean;
  UsesComprehensionFeature: boolean;
}

export interface ExerciseLevelSpec<TParams = unknown> {
  level: number;
  score: number;
  goodRuns: number;
  badRuns: number;
  timeoutMs: number;
  memorizeTimeoutMs?: number;
  params: TParams;
}

export interface ExerciseMeta {
  groupId: number;
  id: string;
  milestone: 'M3' | 'M4';
  title: BilingualText;
  shortDescription: BilingualText;
  fullDescription: BilingualText;
  instructions: BilingualText;
  domainWeights: Partial<Record<DomainId, number>>;
  accessibility: AccessibilityFlags;
  accuracyThresholds: [number, number];
  assessmentOnly: boolean;
  workoutIds: {
    easy?: number;
    medium?: number;
    hard?: number;
    assessment?: number[];
  };
  totalLevels: number;
  minD: number;
  maxD: number;
  multiplierSteps: number[];
  warmUpRounds: number;
  unlocked: true;
}

export interface ExerciseConfig<TParams = unknown> {
  workoutId: number;
  groupId: number;
  id: string;
  tierOrMode: Tier | 'assessment';
  mode: ExerciseMode;
  durationSec: number;
  terminatorClassNames: TerminatorClassName[];
  minD: number;
  maxD: number;
  defaultStartD: number;
  enforceTimeout: boolean;
  animationSpeedFactor: number;
  numberOfCorrections: number;
  multiplierSteps: number[];
  warmUpRounds: number;
  skipMemorizePhase?: boolean;
  levels: ExerciseLevelSpec<TParams>[];
}

export interface GameDefinition<TParams = unknown> {
  meta: ExerciseMeta;
  levels: ExerciseLevelSpec<TParams>[];
}

export interface HistogramEntry {
  keyId: number;
  ageGroup: AgeGroup;
  thresholdResult: number;
  maxResult: number;
}

export interface CfqSubscaleMeta {
  id: CfqSubscaleId;
  color: string;
  name: BilingualText;
  description: BilingualText;
}

export interface CfqItem {
  id: number;
  subscaleId: CfqSubscaleId;
  text: BilingualText;
}

export interface OnboardingSurveyOption {
  value: string;
  label: BilingualText;
}

export interface OnboardingSurveyQuestion {
  id: string;
  order: number;
  analyticsOnly: true;
  question: BilingualText;
  options: OnboardingSurveyOption[];
}

export interface AchievementDef {
  id: string;
  icon: string;
  category: 'milestone' | 'streak' | 'mastery' | 'exploration';
  title: BilingualText;
  description: BilingualText;
  targetValue: number;
}

export interface ExtrasQuizQuestion {
  id: string;
  question: BilingualText;
  options: BilingualText[];
  correctIndex: number;
  explanation: BilingualText;
}

export interface ExtrasLesson {
  id: string;
  durationMinutes: number;
  title: BilingualText;
  summary: BilingualText;
  steps: Array<{
    heading: BilingualText;
    body: BilingualText;
  }>;
  actionableBooster: BilingualText;
}

export interface ExtrasCategory {
  id: string;
  order: number;
  icon: string;
  color: string;
  unlocked: true;
  title: BilingualText;
  description: BilingualText;
  lessons: ExtrasLesson[];
  quiz: ExtrasQuizQuestion[];
}

export type StorySceneType =
  | 'spark'
  | 'synapse'
  | 'prism'
  | 'compass'
  | 'lattice'
  | 'horizon'
  | 'constellation'
  | 'aurora';

export interface StoryChapter {
  chapter: number;
  unlockBrainLevel: number;
  unlockCycle: number;
  sceneType: StorySceneType;
  accentColor: string;
  title: BilingualText;
  caption: BilingualText;
  narrative: BilingualText;
}
