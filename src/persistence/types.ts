export type LanguageCode = 'hu' | 'en';
export type AgeGroup = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
export type ThemeMode = 'light' | 'dark';
export type IntensityLevel = 'easy' | 'normal' | 'intense' | 'max';
export type AutonomyMode = 'auto' | 'ask';
export type DomainId = 1 | 2 | 3 | 4; // 1=Speed, 2=Reasoning, 3=Attention, 4=Memory
export type CfqSubscaleId = 101 | 102 | 103; // 101=Forgetfulness, 102=Distractibility, 103=False Triggering
export type ExerciseTier = 'easy' | 'medium' | 'hard' | 'assessment';
export type ExerciseMode = 'normal' | 'survivor' | 'practice' | 'assessment';
export type StorageBackendMode = 'indexeddb' | 'localstorage' | 'memory';

export interface LocalProfile {
  id: 'local';
  language: LanguageCode;
  ageGroup: AgeGroup;
  theme: ThemeMode;
  intensity: IntensityLevel;
  autonomy: AutonomyMode;
  colorblind: boolean;
  dyscalculia: boolean;
  soundEnabled: boolean;
  ttsEnabled: boolean;
  domainFocus: Record<DomainId, number>;
  onboardingComplete: boolean;
  cycle1Complete: boolean;
  createdAt: number;
  lastActiveAt: number;
  reminderWeekdayMin: number; // 360..1440 (06:00..24:00)
  reminderWeekendMin: number; // 360..1440 (06:00..24:00)
  onboardingSurveyAnswers?: Record<number, number>; // non-algorithmic local answers only
}

export type LocalProfilePatch = Partial<Omit<LocalProfile, 'id' | 'createdAt'>>;

export interface WorkoutResult {
  id: string;
  groupId: number;
  workoutId: number; // e.g., 1xx Medium, 2xx Easy, 3xx Hard, 10xx/11xx/12xx Assessment
  exerciseId: string; // e.g., 'PathFinder', 'QuantumLeap'
  tier: ExerciseTier;
  mode: ExerciseMode;
  score: number;
  normalizedPerf: number; // [0, 0.99] UI / [0, 1] calc
  internalScore: number; // 0..10000
  accuracy: number; // 0..1
  avgReactionMs: number;
  startDifficulty: number;
  reachedDifficulty: number;
  goodRuns: number;
  badRuns: number;
  totalRounds: number;
  correctRounds: number;
  durationMs: number;
  cycleId?: number;
  sessionIndex?: number;
  challengeFeedback?: 1 | 2 | 3 | 4; // TooEasy..TooHard
  completedAt: number;
}

export interface WorkoutResultFilter {
  groupId?: number;
  workoutId?: number;
  tier?: ExerciseTier;
  mode?: ExerciseMode;
  cycleId?: number;
  sessionIndex?: number;
  fromTs?: number;
  toTs?: number;
  limit?: number;
  sortOrder?: 'asc' | 'desc'; // default 'desc'
}

export interface DomainScoreSnapshot {
  id: string;
  cycleId: number;
  scores: Record<DomainId, number>; // 0..10000 per domain
  weakestDomain: DomainId;
  avgRelativePerf: number; // 0..1
  source: 'assessment_c1' | 'assessment_c2' | 'workout' | 'manual';
  recordedAt: number;
}

export interface PendingTierFollowup {
  fromTier: Exclude<ExerciseTier, 'assessment'>;
  toTier: Exclude<ExerciseTier, 'assessment'>;
  proposedAt: number;
  accepted: boolean;
}

export interface ExerciseStatistics {
  key: string; // `exercise:${groupId}`
  kind: 'exercise';
  groupId: number;
  currentTier: Exclude<ExerciseTier, 'assessment'>;
  lastCurrentDifficulty: number;
  reachedDifficulty: number;
  bestScore: number;
  bestAccuracy: number;
  bestReactionMs: number | null;
  playCount: number;
  recentScores: number[]; // capped at last 25 for DefaultGoalCalculator
  pendingFollowup: PendingTierFollowup | null;
  lastPlayedAt: number;
  updatedAt: number;
}

export interface DailyActivityRecord {
  key: string; // `activity:YYYY-MM-DD`
  kind: 'activity';
  dateKey: string; // YYYY-MM-DD local date
  workoutsCompleted: number;
  sessionsCompleted: number;
  totalDurationMs: number;
  playMinutesOfDay: number[]; // minutes from midnight (360..1440) for AdaptiveTrainingReminderManager
  isWeekend: boolean;
  updatedAt: number;
}

export interface AssessmentDelayRecord {
  key: 'assessment_delay';
  kind: 'assessment_delay';
  immediate1134CompletedAt: number | null; // checked against 10800s (3h) for 1234
  updatedAt: number;
}

export type StatisticsEntry =
  | ExerciseStatistics
  | DailyActivityRecord
  | AssessmentDelayRecord;

export interface SessionPlannedExercise {
  slotIndex: number;
  groupId: number;
  workoutId: number;
  tier: ExerciseTier;
  completed: boolean;
  workoutResultId?: string;
}

export interface SessionRecord {
  id: string; // `${cycleId}:${sessionIndex}`
  cycleId: number;
  sessionIndex: number; // 0 = assessment session (C2+), 1..N = training sessions
  plannedExercises: SessionPlannedExercise[];
  completedCount: number;
  startedAt: number;
  completedAt: number | null;
}

export interface CycleRecord {
  cycleId: number;
  intensity: IntensityLevel;
  status: 'active' | 'completed' | 'abandoned';
  totalSessions: number;
  exercisesPerSession: number;
  completedSessions: number;
  brainLevelAfter: number; // 0..20
  domainWeights: Record<DomainId, number>;
  startedAt: number;
  completedAt: number | null;
}

export interface CfqResult {
  id: string;
  cycleId: number;
  answers: Record<number, 0 | 1 | 2 | 3 | 4>; // items 10001..10025
  subscales: Record<CfqSubscaleId, number>; // 0..10000
  completedAt: number;
}

export interface AchievementRecord {
  id: string;
  unlockedAt: number;
  progress?: number;
  target?: number;
  metadata?: Record<string, string | number | boolean>;
}

export interface BrainTrainExportEnvelope {
  schemaVersion: 1;
  app: 'BrainTrain';
  exportedAt: number;
  profile: LocalProfile;
  workoutResults: WorkoutResult[];
  domainScores: DomainScoreSnapshot[];
  statistics: StatisticsEntry[];
  cycles: CycleRecord[];
  sessions: SessionRecord[];
  cfqResults: CfqResult[];
  achievements: AchievementRecord[];
}
