import type {
  ExerciseConfig,
  ExerciseLevelSpec,
  ExerciseMeta,
  ExerciseMode as ConfigExerciseMode,
  Locale,
} from '../config/types.ts';
import type {
  ExerciseMode as PersistenceExerciseMode,
  ExerciseTier,
} from '../persistence/types.ts';

/** Canonical lowercase runtime mode matching src/persistence/types.ts */
export type ExerciseMode = PersistenceExerciseMode;

export function normalizeExerciseMode(
  mode: ConfigExerciseMode | PersistenceExerciseMode,
): ExerciseMode {
  switch (mode) {
    case 'Normal':
    case 'normal':
      return 'normal';
    case 'Survivor':
    case 'survivor':
      return 'survivor';
    case 'Practice':
    case 'practice':
      return 'practice';
    case 'Assessment':
    case 'assessment':
      return 'assessment';
  }
}

export function toConfigExerciseMode(mode: ExerciseMode): ConfigExerciseMode {
  switch (mode) {
    case 'normal':
      return 'Normal';
    case 'survivor':
      return 'Survivor';
    case 'practice':
      return 'Practice';
    case 'assessment':
      return 'Assessment';
  }
}

export const ExerciseState = {
  INIT: 1,
  SHOW_ROUND: 2,
  INPUT: 3,
  WRONG_ANSWER: 4,
  CORRECT_ANSWER: 5,
  CORRECT_STEP: 6,
  WRONG_STEP: 7,
  MEMORIZE_STEP: 8,
  NEW_LEVEL: 9,
  LEVEL_FINISHED: 10,
  CUSTOM_11: 11,
  CUSTOM_12: 12,
  CUSTOM_13: 13,
} as const;

export type ExerciseStateId =
  (typeof ExerciseState)[keyof typeof ExerciseState]; // 1..13

export type LevelState = 'NEW' | 'UP' | 'DOWN' | 'SAME';
export type WarmUpState = 'Disabled' | 'Enabled' | 'Finished';
export type AssessmentPhase = 'practice' | 'test';
export type FeedbackTone =
  | 'none'
  | 'correct'
  | 'wrong'
  | 'levelUp'
  | 'levelDown';

export interface CanvasSize {
  width: number; // CSS pixels
  height: number; // CSS pixels
  dpr: number;
}

export type CanvasInputEvent =
  | {
      type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel';
      x: number; // CSS px relative to canvas top-left
      y: number; // CSS px relative to canvas top-left
      pointerId: number;
      button: number;
      timestampMs: number;
    }
  | {
      type: 'keydown' | 'keyup';
      key: string;
      code: string;
      repeat: boolean;
      timestampMs: number;
    };

export interface HudSnapshot {
  workoutId: number;
  groupId: number;
  exerciseId: string;
  tier: ExerciseTier;
  mode: ExerciseMode;
  state: ExerciseStateId;
  paused: boolean;

  score: number;
  goalScore: number;
  currentDifficulty: number;
  minDifficulty: number;
  maxDifficulty: number;
  levelState: LevelState;

  multiplier: number; // 1..4
  multiplierProgress: number; // 0..1 progress toward next multiplier tier
  goodRuns: number; // current streak in level
  goodRunsTarget: number; // level.goodRuns
  badRuns: number; // current bad streak in level
  badRunsTarget: number; // level.badRuns
  totalGoodRuns: number;
  totalBadRuns: number;
  totalRounds: number;
  correctRounds: number;

  warmUpState: WarmUpState;
  warmUpRemaining: number;

  elapsedMs: number;
  durationMs: number; // 0 if untimed
  timeLeftMs: number; // 0 if untimed or expired
  roundTimeoutMs: number; // 0 if mercy-disabled / !enforceTimeout
  roundTimeLeftMs: number;
  levelTimeLeftMs: number; // assessment level timeout

  timeIsUp: boolean;
  isFinalRound: boolean;
  hideClock: boolean; // true in Practice mode
  hideMotivationalText: boolean; // true in Practice mode
  silentFeedback: boolean; // true in Assessment Test phase
  assessmentPhase?: AssessmentPhase;
  feedbackTone: FeedbackTone;
  statusBannerKey?: string;
}

export interface ExerciseRunResult {
  workoutId: number;
  groupId: number;
  exerciseId: string;
  tier: ExerciseTier;
  mode: ExerciseMode;
  score: number;
  accuracy: number; // 0..1
  avgReactionMs: number; // integer ms excluding pause & memorize/show phases
  startDifficulty: number;
  reachedDifficulty: number;
  finalDifficulty: number;
  goodRuns: number;
  badRuns: number;
  totalRounds: number;
  correctRounds: number;
  durationMs: number; // active play duration excluding paused time
  maxMultiplierReached: number;
  aborted: boolean;
  completedAt: number;
  customMetrics?: Record<string, number>;
}

export interface ExerciseLaunchOptions {
  modeOverride?: ExerciseMode;
  startDifficulty?: number;
  goalScore?: number;
  soundEnabled?: boolean;
  ttsEnabled?: boolean;
  colorblind?: boolean;
  dyscalculia?: boolean;
}

export interface ResolvedExerciseConfig<TParams = unknown>
  extends Omit<ExerciseConfig<TParams>, 'mode'> {
  mode: ExerciseMode;
  configMode: ConfigExerciseMode;
  startDifficulty: number;
}

export type SoundToneType =
  | 'correct'
  | 'wrong'
  | 'levelUp'
  | 'levelDown'
  | 'tick'
  | 'start'
  | 'finish'
  | 'stimulus';

export interface AudioCueEvent {
  id: number;
  kind: 'tone' | 'speech';
  tone?: SoundToneType;
  text?: string;
  digit?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  lang: Locale;
  spoken: boolean;
  timestamp: number;
}

export interface ISoundService {
  setSoundEnabled(enabled: boolean): void;
  setTtsEnabled(enabled: boolean): void;
  isSoundEnabled(): boolean;
  isTtsEnabled(): boolean;
  playTone(tone: SoundToneType): void;
  speakDigit(digit: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9, lang: Locale): void;
  speakText(text: string, lang: Locale): void;
  onAudioCue(listener: (cue: AudioCueEvent) => void): () => void;
  dispose(): void;
}

export interface ExerciseContext<TParams = unknown> {
  config: ResolvedExerciseConfig<TParams>;
  locale: Locale;
  sound: ISoundService;
  goalScore: number;
  colorblind: boolean;
  dyscalculia: boolean;
}

export interface IExerciseInstance {
  start(): void;
  pause(): void;
  resume(): void;
  abort(): void;
  resize(size: CanvasSize): void;
  render(ctx: CanvasRenderingContext2D, size: CanvasSize): void;
  update(dtMs: number): void;
  handleInput(event: CanvasInputEvent): void;
  getSnapshot(): HudSnapshot;
  subscribeHud(listener: (snapshot: HudSnapshot) => void): () => void;
  onComplete(listener: (result: ExerciseRunResult) => void): () => void;
  dispose(): void;
}

export interface IExercisePlugin<TParams = unknown> {
  meta: ExerciseMeta;
  createInstance(
    config: ExerciseConfig<TParams>,
    locale: Locale,
    sound: ISoundService,
    options?: ExerciseLaunchOptions,
  ): IExerciseInstance;
}

export interface ExerciseHost {
  start(): void;
  pause(): void;
  resume(): void;
  abort(): void;
  getSnapshot(): HudSnapshot | null;
  subscribeHud(listener: (snapshot: HudSnapshot) => void): () => void;
  onComplete(listener: (result: ExerciseRunResult) => void): () => void;
}

export function getLevelSpec<TParams>(
  config: Pick<ExerciseConfig<TParams>, 'levels'>,
  difficulty: number,
): ExerciseLevelSpec<TParams> {
  if (config.levels.length === 0) {
    throw new Error('ExerciseConfig must contain at least one level specification');
  }
  const exact = config.levels.find((lvl) => lvl.level === difficulty);
  if (exact) {
    return exact;
  }
  const idx = Math.max(
    0,
    Math.min(config.levels.length - 1, Math.floor(difficulty)),
  );
  return config.levels[idx];
}

export function resolveLevelTimeoutMs<TParams>(
  level: ExerciseLevelSpec<TParams>,
  phaseOverrideMs?: number,
): number {
  if (
    typeof phaseOverrideMs === 'number' &&
    Number.isFinite(phaseOverrideMs) &&
    phaseOverrideMs > 0
  ) {
    return phaseOverrideMs;
  }
  const withTimeout = level as { levelTimeoutMs?: unknown };
  if (
    typeof withTimeout.levelTimeoutMs === 'number' &&
    Number.isFinite(withTimeout.levelTimeoutMs) &&
    withTimeout.levelTimeoutMs > 0
  ) {
    return withTimeout.levelTimeoutMs;
  }
  if (level.params && typeof level.params === 'object') {
    const paramsObj = level.params as Record<string, unknown>;
    if (
      typeof paramsObj.levelTimeoutSec === 'number' &&
      Number.isFinite(paramsObj.levelTimeoutSec) &&
      paramsObj.levelTimeoutSec > 0
    ) {
      return paramsObj.levelTimeoutSec * 1000;
    }
  }
  return 0;
}
