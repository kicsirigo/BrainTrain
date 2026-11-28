import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { configProvider, type ConfigProvider } from '../../config/configProvider.ts';
import type {
  AgeGroup,
  DomainId,
  ExerciseMeta,
  ExtrasCategory,
  ExtrasLesson,
  StoryChapter,
  Tier,
} from '../../config/types.ts';
import { exerciseRegistry, type ExerciseRegistry } from '../../games/registry.ts';
import { i18nService, type I18nService } from '../../i18n/index.ts';
import { createStorageService, type StorageService } from '../../persistence/exportService.ts';
import type {
  AchievementRecord,
  AutonomyMode,
  CfqResult,
  CycleRecord,
  DailyActivityRecord,
  DomainScoreSnapshot,
  ExerciseMode,
  ExerciseStatistics,
  ExerciseTier,
  IntensityLevel,
  LanguageCode,
  LocalProfile,
  LocalProfilePatch,
  SessionPlannedExercise,
  SessionRecord,
  StorageBackendMode,
  ThemeMode,
  WorkoutResult,
} from '../../persistence/types.ts';
import {
  AdaptationService,
  computeBrainLevel,
  getLocalDateKey,
  shouldOfferReOnboarding,
  shouldTriggerCfq,
} from '../../personalization/adaptationService.ts';
import {
  aggregateAssessmentPerfsByGroup,
  computeComplementaryWeights,
  computeDomainComputation,
  isCfqComplete,
  scoreCfq,
  selectInitialTier,
} from '../../personalization/assessmentEvaluator.ts';
import {
  DOMAIN_IDS,
  type PostWorkoutAdaptationSummary,
} from '../../personalization/models.ts';
import {
  distributeWorkouts,
  filterEligibleExercises,
  generateCyclePlan,
  normalizeDomainWeights,
  orderWorkoutsInSession,
  resolveWorkoutId,
  selectPopularityPool,
  toCycleRecord,
  toSessionRecord,
} from '../../personalization/sessionPlanner.ts';
import { createDefaultProfile } from '../../persistence/profileRepo.ts';

export const EXTRAS_PROGRESS_STORAGE_KEY = 'braintrain:v1:extras_progress';

export interface ExtrasQuizScore {
  correct: number;
  total: number;
}

export interface ExtrasProgressState {
  completedLessonIds: string[];
  completedQuizIds: string[];
  quizScores: Record<string, ExtrasQuizScore>;
  completedBoosterDateKeys: string[];
}

export interface LaunchExerciseRequest {
  groupId: number;
  workoutId?: number;
  tier?: ExerciseTier;
  mode?: ExerciseMode;
  slotIndex?: number;
  returnTab?: 'training' | 'extras';
}

export interface AutoTierSwitchUndoInfo {
  groupId: number;
  fromTier: Exclude<ExerciseTier, 'assessment'>;
  toTier: Exclude<ExerciseTier, 'assessment'>;
}

export type DomainFocusUpdate = Record<DomainId, number>;

export interface UpdateCycleSettingsInput {
  domainFocus?: Record<DomainId, number>;
  intensity?: IntensityLevel;
  autonomy?: AutonomyMode;
  colorblind?: boolean;
  dyscalculia?: boolean;
}

export interface CompleteOnboardingInput {
  ageGroup?: AgeGroup;
  intensity?: IntensityLevel;
  domainFocus?: Record<DomainId, number>;
  autonomy?: AutonomyMode;
  colorblind?: boolean;
  dyscalculia?: boolean;
  surveyAnswers?: Record<number, number>;
  assessmentResults?: WorkoutResult[];
}

export interface AppStateSeed {
  profile?: LocalProfilePatch;
  activeCycle?: CycleRecord;
  cycles?: CycleRecord[];
  sessions?: SessionRecord[];
  workoutResults?: WorkoutResult[];
  domainScores?: DomainScoreSnapshot;
  exerciseStats?: ExerciseStatistics[];
  dailyActivities?: DailyActivityRecord[];
  cfqResults?: CfqResult[];
  achievements?: AchievementRecord[];
  extrasProgress?: Partial<ExtrasProgressState>;
}

export interface AppStateProviderProps {
  children: ReactNode;
  storage?: StorageService;
  i18n?: I18nService;
  config?: ConfigProvider;
  registry?: ExerciseRegistry;
  now?: () => number;
  initialState?: AppStateSeed;
}

export interface SessionProgressInfo {
  completedCount: number;
  totalCount: number;
  isSessionComplete: boolean;
  isCycleComplete: boolean;
}

export interface DailyBoosterInfo {
  category: ExtrasCategory;
  lesson: ExtrasLesson;
  completedToday: boolean;
  dateKey: string;
}

export interface AppStateActions {
  setLanguage: (lang: LanguageCode) => Promise<void>;
  setTheme: (theme: ThemeMode) => Promise<void>;
  updateProfile: (patch: LocalProfilePatch) => Promise<LocalProfile>;
  updateCycleSettings: (patch: UpdateCycleSettingsInput) => Promise<void>;
  completeOnboarding: (params?: CompleteOnboardingInput) => Promise<void>;
  saveBaselineAssessment: (
    results: WorkoutResult[],
    cycleId?: number,
    ageGroupOverride?: AgeGroup,
  ) => Promise<DomainScoreSnapshot>;
  saveCfqAssessment: (
    answers: Record<number, 0 | 1 | 2 | 3 | 4>,
  ) => Promise<CfqResult>;
  submitCfq: (
    answers: Record<number, 0 | 1 | 2 | 3 | 4>,
  ) => Promise<CfqResult>;
  completeCycle2Assessment: (opts?: { skipped?: boolean }) => Promise<void>;
  dismissReOnboarding: () => void;
  startDailySession: () => Promise<SessionRecord | null>;
  launchExercise: (
    groupIdOrRequest: number | LaunchExerciseRequest,
    options?: Omit<Partial<LaunchExerciseRequest>, 'groupId'>,
  ) => void;
  clearActiveLaunch: () => void;
  swapExercise: (
    slotIndex: number,
    replacementGroupId?: number,
  ) => Promise<SessionRecord | null>;
  recordWorkoutCompletion: (
    result: WorkoutResult,
    options?: {
      slotIndex?: number;
      challengeFeedback?: 1 | 2 | 3 | 4;
      maxMultiplier?: number;
    },
  ) => Promise<PostWorkoutAdaptationSummary>;
  saveChallengeFeedback: (
    workoutResultId: string,
    rating: 1 | 2 | 3 | 4,
  ) => Promise<void>;
  applyTierSwitch: (
    groupId: number,
    accept: boolean,
  ) => Promise<ExerciseStatistics | null>;
  undoLastTierSwitch: (groupId: number) => Promise<ExerciseStatistics | null>;
  advanceSessionOrCycle: () => Promise<CycleRecord | null>;
  exportJson: () => Promise<string>;
  importJson: (rawJson: string) => Promise<void>;
  resetLocalData: () => Promise<void>;
  completeExtraLesson: (
    categoryId: string,
    lessonIdOrQuizScore?: string | ExtrasQuizScore,
    quizScore?: ExtrasQuizScore,
  ) => Promise<void>;
  markExtraLessonComplete: (lessonId: string) => Promise<void>;
  recordExtraQuizResult: (
    categoryId: string,
    correct: number,
    total: number,
  ) => Promise<void>;
  markDailyBoosterComplete: (dateKey?: string) => void;
  refresh: () => Promise<void>;
}

export interface AppStateContextValue {
  isLoading: boolean;
  error: string | null;
  backendMode: StorageBackendMode;
  profile: LocalProfile;
  activeCycle: CycleRecord | null;
  allCycles: CycleRecord[];
  cycleSessions: SessionRecord[];
  currentSession: SessionRecord | null;
  currentSessionPlan: SessionPlannedExercise[];
  sessionProgress: SessionProgressInfo;
  workoutResults: WorkoutResult[];
  exerciseStatsMap: Record<number, ExerciseStatistics>;
  domainScores: DomainScoreSnapshot | null;
  latestCfq: CfqResult | null;
  cfqHistory: CfqResult[];
  achievements: AchievementRecord[];
  dailyActivities: DailyActivityRecord[];
  streakDays: number;
  weeklyActiveDays: boolean[];
  todayWeekdayIndex: number;
  completedCyclesCount: number;
  brainLevel: number;
  storyChapter: StoryChapter;
  extrasProgress: ExtrasProgressState;
  dailyBoosterLesson: DailyBoosterInfo;
  dueForCycle2Assessment: boolean;
  dueForReOnboarding: boolean;
  assessment1134Timestamp: number | null;
  activeLaunch: LaunchExerciseRequest | null;
  lastAutoTierSwitch: AutoTierSwitchUndoInfo | null;
  actions: AppStateActions;
}

const EMPTY_EXTRAS_PROGRESS: ExtrasProgressState = {
  completedLessonIds: [],
  completedQuizIds: [],
  quizScores: {},
  completedBoosterDateKeys: [],
};

function normalizeExtrasProgress(
  raw?: Partial<ExtrasProgressState> | null,
): ExtrasProgressState {
  if (!raw || typeof raw !== 'object') {
    return {
      completedLessonIds: [],
      completedQuizIds: [],
      quizScores: {},
      completedBoosterDateKeys: [],
    };
  }
  const completedLessonIds = Array.isArray(raw.completedLessonIds)
    ? Array.from(
        new Set(
          raw.completedLessonIds.filter(
            (id): id is string => typeof id === 'string' && id.length > 0,
          ),
        ),
      )
    : [];
  const completedQuizIds = Array.isArray(raw.completedQuizIds)
    ? Array.from(
        new Set(
          raw.completedQuizIds.filter(
            (id): id is string => typeof id === 'string' && id.length > 0,
          ),
        ),
      )
    : [];
  const completedBoosterDateKeys = Array.isArray(raw.completedBoosterDateKeys)
    ? Array.from(
        new Set(
          raw.completedBoosterDateKeys.filter(
            (k): k is string => typeof k === 'string' && k.length > 0,
          ),
        ),
      )
    : [];
  const quizScores: Record<string, ExtrasQuizScore> = {};
  if (raw.quizScores && typeof raw.quizScores === 'object') {
    for (const [k, v] of Object.entries(raw.quizScores)) {
      if (
        v &&
        typeof v === 'object' &&
        typeof v.correct === 'number' &&
        typeof v.total === 'number' &&
        Number.isFinite(v.correct) &&
        Number.isFinite(v.total)
      ) {
        quizScores[k] = {
          correct: Math.max(0, Math.floor(v.correct)),
          total: Math.max(0, Math.floor(v.total)),
        };
      }
    }
  }
  return {
    completedLessonIds,
    completedQuizIds,
    quizScores,
    completedBoosterDateKeys,
  };
}

function readExtrasProgressFromStorage(): ExtrasProgressState {
  try {
    if (typeof localStorage === 'undefined') {
      return normalizeExtrasProgress();
    }
    const raw = localStorage.getItem(EXTRAS_PROGRESS_STORAGE_KEY);
    if (!raw) {
      return normalizeExtrasProgress();
    }
    return normalizeExtrasProgress(JSON.parse(raw) as Partial<ExtrasProgressState>);
  } catch {
    return normalizeExtrasProgress();
  }
}

function writeExtrasProgressToStorage(next: ExtrasProgressState): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(EXTRAS_PROGRESS_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore storage quota errors
  }
}

function clearExtrasProgressFromStorage(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(EXTRAS_PROGRESS_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

export function normalizeDomainFocusTo100(
  input: Record<DomainId, number>,
): Record<DomainId, number> {
  const raw: Record<DomainId, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
  let sum = 0;
  for (const d of DOMAIN_IDS) {
    const val = input[d];
    const clean =
      typeof val === 'number' && Number.isFinite(val) && val >= 0 ? val : 0;
    raw[d] = clean;
    sum += clean;
  }
  if (sum <= 0) {
    return { 1: 25, 2: 25, 3: 25, 4: 25 };
  }
  const scaled = DOMAIN_IDS.map((d) => ({
    d,
    exact: (raw[d] / sum) * 100,
    floored: Math.floor((raw[d] / sum) * 100),
  }));
  let remainder = 100 - scaled.reduce((acc, item) => acc + item.floored, 0);
  scaled.sort((a, b) => b.exact - b.floored - (a.exact - a.floored));
  const result: Record<DomainId, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
  for (const item of scaled) {
    const add = remainder > 0 ? 1 : 0;
    if (remainder > 0) remainder -= 1;
    result[item.d] = item.floored + add;
  }
  return result;
}

function formatDateKeyLocal(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isActivityActive(act: DailyActivityRecord | undefined): boolean {
  return Boolean(
    act && (act.workoutsCompleted > 0 || act.sessionsCompleted > 0),
  );
}

export function computeStreakAndWeek(
  dailyActivities: readonly DailyActivityRecord[],
  nowTs: number,
): {
  streakDays: number;
  weeklyActiveDays: boolean[];
  todayWeekdayIndex: number;
} {
  const safeNow = Number.isFinite(nowTs) ? nowTs : Date.now();
  const todayDate = new Date(safeNow);
  todayDate.setHours(12, 0, 0, 0);

  const todayWeekdayIndex = (todayDate.getDay() + 6) % 7;

  const byKey = new Map<string, DailyActivityRecord>();
  for (const act of dailyActivities) {
    byKey.set(act.dateKey, act);
  }

  // Compute Monday..Sunday active days for the current week
  const monday = new Date(todayDate);
  monday.setDate(todayDate.getDate() - todayWeekdayIndex);
  const weeklyActiveDays: boolean[] = [];
  for (let i = 0; i < 7; i++) {
    const day = new Date(monday);
    day.setDate(monday.getDate() + i);
    const key = formatDateKeyLocal(day);
    weeklyActiveDays.push(isActivityActive(byKey.get(key)));
  }

  // Compute consecutive active days ending today (or yesterday if today not yet played)
  const cursor = new Date(todayDate);
  const todayKey = formatDateKeyLocal(cursor);
  if (!isActivityActive(byKey.get(todayKey))) {
    cursor.setDate(cursor.getDate() - 1);
  }

  let streakDays = 0;
  for (let i = 0; i < 3650; i++) {
    const key = formatDateKeyLocal(cursor);
    if (!isActivityActive(byKey.get(key))) {
      break;
    }
    streakDays += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return {
    streakDays,
    weeklyActiveDays,
    todayWeekdayIndex,
  };
}

function buildLatestNormalizedPerfsMap(
  workoutResults: readonly WorkoutResult[],
): Record<number, number> {
  // workoutResults are descending by completedAt or arbitrary order; pick latest per groupId
  const latestTsByGroup = new Map<number, number>();
  const map: Record<number, number> = {};
  for (const res of workoutResults) {
    if (res.mode === 'practice') {
      continue;
    }
    const prevTs = latestTsByGroup.get(res.groupId) ?? -Infinity;
    if (res.completedAt >= prevTs) {
      latestTsByGroup.set(res.groupId, res.completedAt);
      const val = Number.isFinite(res.normalizedPerf)
        ? Math.max(0, Math.min(1, res.normalizedPerf))
        : 0.5;
      map[res.groupId] = val;
    }
  }
  return map;
}

function buildLatestInternalPerfsMap(
  workoutResults: readonly WorkoutResult[],
): Record<number, number> {
  const latestTsByGroup = new Map<number, number>();
  const map: Record<number, number> = {};
  for (const res of workoutResults) {
    if (res.mode !== 'normal' && res.mode !== 'survivor' && res.mode !== 'assessment') {
      continue;
    }
    const prevTs = latestTsByGroup.get(res.groupId) ?? -Infinity;
    if (res.completedAt >= prevTs) {
      latestTsByGroup.set(res.groupId, res.completedAt);
      const val = Number.isFinite(res.internalScore)
        ? Math.max(0, Math.min(10000, res.internalScore))
        : 0;
      map[res.groupId] = val;
    }
  }
  return map;
}

function buildTiersByGroup(
  statsList: readonly ExerciseStatistics[],
): Record<number, Tier> {
  const map: Record<number, Tier> = {};
  for (const s of statsList) {
    map[s.groupId] = s.currentTier;
  }
  return map;
}

function countPriorCompletedSessions(
  allCycles: readonly CycleRecord[],
  excludeCycleId?: number,
): number {
  let sum = 0;
  for (const c of allCycles) {
    if (excludeCycleId !== undefined && c.cycleId === excludeCycleId) {
      continue;
    }
    if (c.status === 'completed') {
      sum += c.totalSessions;
    }
  }
  return sum;
}

function computeDailyBoosterLesson(
  categories: readonly ExtrasCategory[],
  dateKey: string,
  completedBoosterDateKeys: readonly string[],
): DailyBoosterInfo {
  const flat: Array<{ category: ExtrasCategory; lesson: ExtrasLesson }> = [];
  for (const cat of categories) {
    for (const lesson of cat.lessons) {
      flat.push({ category: cat, lesson });
    }
  }
  const [yearStr, monthStr, dayStr] = dateKey.split('-');
  const y = Number(yearStr) || 2026;
  const m = Number(monthStr) || 1;
  const d = Number(dayStr) || 1;
  const dayOrdinal = Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
  const idx = flat.length > 0 ? ((dayOrdinal % flat.length) + flat.length) % flat.length : 0;
  const chosen = flat[idx];
  return {
    category: chosen.category,
    lesson: chosen.lesson,
    completedToday: completedBoosterDateKeys.includes(dateKey),
    dateKey,
  };
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

export function AppStateProvider({
  children,
  storage: storageProp,
  i18n: i18nProp,
  config: configProp,
  registry: registryProp,
  now: nowProp,
  initialState,
}: AppStateProviderProps) {
  const defaultStorageRef = useRef<StorageService | null>(null);
  const storage = useMemo(() => {
    if (storageProp) {
      return storageProp;
    }
    if (!defaultStorageRef.current) {
      defaultStorageRef.current = createStorageService();
    }
    return defaultStorageRef.current;
  }, [storageProp]);

  const i18n = i18nProp ?? i18nService;
  const config = configProp ?? configProvider;
  const registry = registryProp ?? exerciseRegistry;
  const nowFn = useMemo(() => nowProp ?? (() => Date.now()), [nowProp]);

  const adaptationService = useMemo(
    () => new AdaptationService(storage, config),
    [storage, config],
  );

  const initialSeedRef = useRef<AppStateSeed | undefined>(initialState);
  const seedPromiseRef = useRef<Promise<void> | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [backendMode, setBackendMode] = useState<StorageBackendMode>(() =>
    storage.getBackendMode(),
  );

  const [profile, setProfile] = useState<LocalProfile>(() => {
    const base = createDefaultProfile(nowFn());
    if (initialState?.profile) {
      return {
        ...base,
        ...initialState.profile,
        domainFocus: initialState.profile.domainFocus
          ? { ...initialState.profile.domainFocus }
          : base.domainFocus,
      };
    }
    return base;
  });

  const [activeCycle, setActiveCycle] = useState<CycleRecord | null>(
    () => initialState?.activeCycle ?? null,
  );
  const [allCycles, setAllCycles] = useState<CycleRecord[]>(
    () => initialState?.cycles ?? (initialState?.activeCycle ? [initialState.activeCycle] : []),
  );
  const [cycleSessions, setCycleSessions] = useState<SessionRecord[]>(
    () => initialState?.sessions ?? [],
  );
  const [workoutResults, setWorkoutResults] = useState<WorkoutResult[]>(
    () => initialState?.workoutResults ?? [],
  );
  const [exerciseStatsMap, setExerciseStatsMap] = useState<
    Record<number, ExerciseStatistics>
  >(() => {
    const map: Record<number, ExerciseStatistics> = {};
    for (const s of initialState?.exerciseStats ?? []) {
      map[s.groupId] = s;
    }
    return map;
  });
  const [domainScores, setDomainScores] = useState<DomainScoreSnapshot | null>(
    () => initialState?.domainScores ?? null,
  );
  const [cfqHistory, setCfqHistory] = useState<CfqResult[]>(
    () => initialState?.cfqResults ?? [],
  );
  const [achievements, setAchievements] = useState<AchievementRecord[]>(
    () => initialState?.achievements ?? [],
  );
  const [dailyActivities, setDailyActivities] = useState<DailyActivityRecord[]>(
    () => initialState?.dailyActivities ?? [],
  );
  const [extrasProgress, setExtrasProgress] = useState<ExtrasProgressState>(() => {
    if (initialState?.extrasProgress) {
      return normalizeExtrasProgress(initialState.extrasProgress);
    }
    return readExtrasProgressFromStorage();
  });
  const extrasProgressRef = useRef<ExtrasProgressState>(extrasProgress);

  const [reOnboardingDismissed, setReOnboardingDismissed] = useState(false);
  const [assessment1134Timestamp, setAssessment1134Timestamp] = useState<
    number | null
  >(null);
  const [activeLaunch, setActiveLaunch] = useState<LaunchExerciseRequest | null>(
    null,
  );
  const [lastAutoTierSwitch, setLastAutoTierSwitch] =
    useState<AutoTierSwitchUndoInfo | null>(null);

  const hydratedRef = useRef(false);

  const syncDomFromProfile = useCallback(
    (p: LocalProfile) => {
      if (i18n.getLanguage() !== p.language) {
        i18n.setLanguage(p.language);
      } else if (typeof document !== 'undefined') {
        document.documentElement.lang = p.language;
        document.title = i18n.t('app.documentTitle');
      }
      if (typeof document !== 'undefined') {
        document.documentElement.setAttribute('data-theme', p.theme);
      }
    },
    [i18n],
  );

  const loadFromStorage = useCallback(async () => {
    const loadedProfile = await storage.getProfile();
    const [
      loadedActiveCycle,
      loadedAllCycles,
      loadedWorkouts,
      loadedDomainScores,
      loadedStats,
      loadedActivities,
      loadedCfq,
      loadedAchievements,
      loaded1134Ts,
    ] = await Promise.all([
      storage.getActiveCycle(),
      storage.getAllCycles(),
      storage.getWorkoutResults({ sortOrder: 'desc' }),
      storage.getLatestDomainScores(),
      storage.getAllExerciseStatistics(),
      storage.getDailyActivity(),
      storage.getCfqHistory(),
      storage.getAchievements(),
      storage.getAssessment1134Timestamp(),
    ]);

    const targetCycleId =
      loadedActiveCycle?.cycleId ??
      (loadedAllCycles.length > 0
        ? loadedAllCycles[loadedAllCycles.length - 1].cycleId
        : null);
    const loadedSessions =
      targetCycleId !== null
        ? await storage.getSessionsByCycle(targetCycleId)
        : [];

    const statsRecord: Record<number, ExerciseStatistics> = {};
    for (const st of loadedStats) {
      statsRecord[st.groupId] = st;
    }

    setProfile(loadedProfile);
    setActiveCycle(loadedActiveCycle);
    setAllCycles(loadedAllCycles);
    setCycleSessions(loadedSessions);
    setWorkoutResults(loadedWorkouts);
    setDomainScores(loadedDomainScores);
    setExerciseStatsMap(statsRecord);
    setDailyActivities(loadedActivities);
    setCfqHistory(loadedCfq);
    setAchievements(loadedAchievements);
    setAssessment1134Timestamp(loaded1134Ts);
    setBackendMode(storage.getBackendMode());
    syncDomFromProfile(loadedProfile);
    hydratedRef.current = true;
  }, [storage, syncDomFromProfile]);

  const applyInitialSeedIfNeeded = useCallback(async () => {
    const seed = initialSeedRef.current;
    if (!seed) {
      return;
    }
    if (seedPromiseRef.current) {
      await seedPromiseRef.current;
      return;
    }
    const promise = (async () => {

    if (seed.profile) {
      await storage.updateProfile(seed.profile);
    }
    if (seed.cycles) {
      for (const c of seed.cycles) {
        await storage.saveCycle(c);
      }
    }
    if (seed.activeCycle) {
      await storage.saveCycle(seed.activeCycle);
    }
    if (seed.sessions) {
      for (const s of seed.sessions) {
        await storage.saveSession(s);
      }
    }
    if (seed.workoutResults) {
      for (const w of seed.workoutResults) {
        await storage.saveWorkoutResult(w);
      }
    }
    if (seed.domainScores) {
      await storage.saveDomainScores(seed.domainScores);
    }
    if (seed.exerciseStats) {
      for (const st of seed.exerciseStats) {
        await storage.upsertExerciseStatistics(st);
      }
    }
    if (seed.dailyActivities) {
      for (const act of seed.dailyActivities) {
        const mins =
          act.playMinutesOfDay.length > 0 ? act.playMinutesOfDay : [540];
        for (let i = 0; i < Math.max(1, act.workoutsCompleted); i++) {
          const min = mins[i] ?? mins[0];
          const dur =
            i === 0 ? act.totalDurationMs : 0;
          const sessDone = i < act.sessionsCompleted;
          await storage.recordDailyActivity(
            act.dateKey,
            dur,
            min,
            act.isWeekend,
            sessDone,
          );
        }
      }
    }
    if (seed.cfqResults) {
      for (const cfq of seed.cfqResults) {
        await storage.saveCfqResult(cfq);
      }
    }
    if (seed.achievements) {
      for (const ach of seed.achievements) {
        await storage.unlockAchievement(ach.id, {
          unlockedAt: ach.unlockedAt,
          progress: ach.progress,
          target: ach.target,
          metadata: ach.metadata,
        });
      }
    }
    if (seed.extrasProgress) {
      const normalized = normalizeExtrasProgress(seed.extrasProgress);
      extrasProgressRef.current = normalized;
      setExtrasProgress(normalized);
      writeExtrasProgressToStorage(normalized);
    }
    })();
    seedPromiseRef.current = promise;
    await promise;
  }, [storage]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setIsLoading(true);
        setError(null);
        await applyInitialSeedIfNeeded();
        if (!cancelled) {
          await loadFromStorage();
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [applyInitialSeedIfNeeded, loadFromStorage]);

  // Keep DOM and profile.language in sync when i18n changes externally
  useEffect(() => {
    const unsub = i18n.subscribe((nextLang) => {
      setProfile((prev) => {
        if (prev.language === nextLang) {
          return prev;
        }
        if (hydratedRef.current) {
          void storage.updateProfile({ language: nextLang }).catch(() => {});
        }
        return { ...prev, language: nextLang };
      });
    });
    return unsub;
  }, [i18n, storage]);

  const refresh = useCallback(async () => {
    setError(null);
    await loadFromStorage();
  }, [loadFromStorage]);

  const setLanguage = useCallback(
    async (lang: LanguageCode) => {
      i18n.setLanguage(lang);
      const updated = await storage.updateProfile({ language: lang });
      setProfile(updated);
      syncDomFromProfile(updated);
    },
    [i18n, storage, syncDomFromProfile],
  );

  const setTheme = useCallback(
    async (theme: ThemeMode) => {
      if (typeof document !== 'undefined') {
        document.documentElement.setAttribute('data-theme', theme);
      }
      const updated = await storage.updateProfile({ theme });
      setProfile(updated);
    },
    [storage],
  );

  const updateProfile = useCallback(
    async (patch: LocalProfilePatch): Promise<LocalProfile> => {
      const sanitizedPatch: LocalProfilePatch = { ...patch };
      if (patch.domainFocus) {
        sanitizedPatch.domainFocus = normalizeDomainFocusTo100(patch.domainFocus);
      }
      const updated = await storage.updateProfile(sanitizedPatch);
      setProfile(updated);
      syncDomFromProfile(updated);
      return updated;
    },
    [storage, syncDomFromProfile],
  );

  const createAndSaveCycle = useCallback(
    async (
      cycleId: number,
      targetProfile: LocalProfile,
      latestScores: DomainScoreSnapshot | null,
      allResults: readonly WorkoutResult[],
      statsMap: Record<number, ExerciseStatistics>,
      existingCycles: readonly CycleRecord[],
    ): Promise<{ cycle: CycleRecord; sessions: SessionRecord[] }> => {
      const normalizedFocusWeights = normalizeDomainWeights(
        targetProfile.domainFocus,
      );
      const domainWeights = latestScores
        ? computeComplementaryWeights(
            latestScores.scores,
            normalizedFocusWeights,
          )
        : normalizedFocusWeights;

      const latestPerfs = buildLatestNormalizedPerfsMap(allResults);
      const tiersByGroup = buildTiersByGroup(Object.values(statsMap));
      const completedCount = existingCycles.filter(
        (c) => c.status === 'completed',
      ).length;
      const priorSessions = countPriorCompletedSessions(existingCycles);

      const plan = generateCyclePlan(
        cycleId,
        targetProfile.intensity,
        domainWeights,
        targetProfile,
        config.getTrainingConfig().workout_group_ids_by_popularity,
        latestPerfs,
        config.getAllExerciseMetas(),
        {
          priorCompletedSessions: priorSessions,
          tiersByGroup,
          initialTier: latestScores
            ? selectInitialTier(latestScores.avgRelativePerf)
            : 'medium',
        },
      );

      const ts = nowFn();
      const cycleRec = toCycleRecord(plan, computeBrainLevel(completedCount), ts);
      await storage.saveCycle(cycleRec);

      const sessions: SessionRecord[] = [];
      for (const planned of plan.sessions) {
        const sRec = toSessionRecord(cycleId, planned, ts);
        await storage.saveSession(sRec);
        sessions.push(sRec);
      }

      return { cycle: cycleRec, sessions };
    },
    [config, nowFn, storage],
  );

  const updateCycleSettings = useCallback(
    async (patch: UpdateCycleSettingsInput) => {
      const nextFocus = patch.domainFocus
        ? normalizeDomainFocusTo100(patch.domainFocus)
        : profile.domainFocus;

      const updatedProfile = await storage.updateProfile({
        ...(patch.domainFocus ? { domainFocus: nextFocus } : {}),
        ...(patch.intensity !== undefined ? { intensity: patch.intensity } : {}),
        ...(patch.autonomy !== undefined ? { autonomy: patch.autonomy } : {}),
        ...(patch.colorblind !== undefined
          ? { colorblind: patch.colorblind }
          : {}),
        ...(patch.dyscalculia !== undefined
          ? { dyscalculia: patch.dyscalculia }
          : {}),
      });
      setProfile(updatedProfile);

      if (!activeCycle || activeCycle.status !== 'active') {
        return;
      }

      const normalizedFocusWeights = normalizeDomainWeights(
        updatedProfile.domainFocus,
      );
      const nextDomainWeights = domainScores
        ? computeComplementaryWeights(
            domainScores.scores,
            normalizedFocusWeights,
          )
        : normalizedFocusWeights;

      const isCycle1 = activeCycle.cycleId <= 1;
      const spec = isCycle1
        ? config.getTrainingConfig().cycle1
        : config.getTrainingConfig().normalCycles[updatedProfile.intensity];

      const latestPerfs = buildLatestNormalizedPerfsMap(workoutResults);
      const allMetas = registry.getAllExercises();
      const eligible = filterEligibleExercises(allMetas, updatedProfile);
      const popularityList =
        config.getTrainingConfig().workout_group_ids_by_popularity;
      const priorSessions = countPriorCompletedSessions(
        allCycles,
        activeCycle.cycleId,
      );

      const storedSessions = await storage.getSessionsByCycle(
        activeCycle.cycleId,
      );
      const sourceSessions =
        storedSessions.length > 0 ? storedSessions : cycleSessions;
      const existingTrainingSessions = sourceSessions
        .filter((s) => s.sessionIndex >= 1)
        .sort((a, b) => a.sessionIndex - b.sessionIndex);

      const updatedSessions: SessionRecord[] = [];
      // Preserve any assessment session (sessionIndex === 0) verbatim
      for (const s of sourceSessions) {
        if (s.sessionIndex === 0) {
          updatedSessions.push(s);
        }
      }

      const metaByGroup = new Map<number, ExerciseMeta>();
      for (const m of allMetas) {
        metaByGroup.set(m.groupId, m);
      }

      const maxSessionIdx = Math.max(
        spec.sessionsCount,
        existingTrainingSessions.reduce(
          (max, s) => Math.max(max, s.sessionIndex),
          0,
        ),
      );

      for (let idx = 1; idx <= maxSessionIdx; idx++) {
        const existing = existingTrainingSessions.find(
          (s) => s.sessionIndex === idx,
        );

        // Preserve completed sessions verbatim
        if (existing && existing.completedAt !== null) {
          updatedSessions.push(existing);
          continue;
        }

        // Beyond new cycle totalSessions: keep only if it already has completed slots; otherwise delete orphaned session
        if (idx > spec.sessionsCount) {
          if (
            existing &&
            existing.plannedExercises.some((slot) => slot.completed)
          ) {
            updatedSessions.push(existing);
          } else if (existing) {
            await storage.deleteSession(activeCycle.cycleId, idx);
          }
          continue;
        }

        const completedSlots = existing
          ? existing.plannedExercises.filter((slot) => slot.completed)
          : [];
        const targetTotal = Math.max(
          spec.exercisesPerSession,
          completedSlots.length,
        );
        const remainingNeeded = targetTotal - completedSlots.length;

        const nextSlots: SessionPlannedExercise[] = completedSlots.map(
          (slot, i) => ({
            ...slot,
            slotIndex: i,
          }),
        );

        if (remainingNeeded > 0) {
          const globalSession = priorSessions + idx;
          const baseEligible =
            eligible.length > 0
              ? eligible
              : allMetas.filter((m) => !m.assessmentOnly);
          const pool = selectPopularityPool(
            baseEligible,
            globalSession,
            popularityList,
          );
          // Use distributeWorkouts + orderWorkoutsInSession with [0, 1] normalizedPerf
          const picked = distributeWorkouts(
            pool.length > 0 ? pool : baseEligible,
            remainingNeeded,
            nextDomainWeights,
            config.getTrainingConfig().workout_repeat_factor,
          );
          const ordered = orderWorkoutsInSession(picked, latestPerfs);
          const fallbackTier: Exclude<ExerciseTier, 'assessment'> = domainScores
            ? selectInitialTier(domainScores.avgRelativePerf)
            : 'medium';

          ordered.forEach((meta, offset) => {
            const tier =
              exerciseStatsMap[meta.groupId]?.currentTier ?? fallbackTier;
            nextSlots.push({
              slotIndex: completedSlots.length + offset,
              groupId: meta.groupId,
              workoutId: resolveWorkoutId(meta.groupId, tier),
              tier,
              completed: false,
            });
          });
        }

        const nextSession: SessionRecord = existing
          ? {
              ...existing,
              plannedExercises: nextSlots,
              completedCount: completedSlots.length,
            }
          : {
              id: `${activeCycle.cycleId}:${idx}`,
              cycleId: activeCycle.cycleId,
              sessionIndex: idx,
              plannedExercises: nextSlots,
              completedCount: 0,
              startedAt: nowFn(),
              completedAt: null,
            };

        await storage.saveSession(nextSession);
        updatedSessions.push(nextSession);
      }

      const completedSessionsCount = updatedSessions.filter(
        (s) => s.sessionIndex >= 1 && s.completedAt !== null,
      ).length;
      const maxKeptSessionIdx = updatedSessions
        .filter((s) => s.sessionIndex >= 1)
        .reduce((max, s) => Math.max(max, s.sessionIndex), 0);

      const updatedCycle: CycleRecord = {
        ...activeCycle,
        intensity: isCycle1 ? activeCycle.intensity : updatedProfile.intensity,
        exercisesPerSession: spec.exercisesPerSession,
        totalSessions: Math.max(
          spec.sessionsCount,
          completedSessionsCount,
          maxKeptSessionIdx,
        ),
        completedSessions: completedSessionsCount,
        domainWeights: { ...nextDomainWeights },
      };

      await storage.saveCycle(updatedCycle);
      await loadFromStorage();
    },
    [
      activeCycle,
      allCycles,
      config,
      cycleSessions,
      domainScores,
      exerciseStatsMap,
      loadFromStorage,
      nowFn,
      profile.domainFocus,
      registry,
      storage,
      workoutResults,
    ],
  );

  const saveBaselineAssessment = useCallback(
    async (
      results: WorkoutResult[],
      cycleId?: number,
      ageGroupOverride?: AgeGroup,
    ): Promise<DomainScoreSnapshot> => {
      const targetCycleId = cycleId ?? activeCycle?.cycleId ?? 1;
      if (results.length === 0) {
        return {
          id: `ds-${targetCycleId}-${nowFn()}`,
          cycleId: targetCycleId,
          scores: { 1: 0, 2: 0, 3: 0, 4: 0 },
          weakestDomain: 1,
          avgRelativePerf: 0,
          source: targetCycleId >= 2 ? 'assessment_c2' : 'assessment_c1',
          recordedAt: nowFn(),
        };
      }

      for (const r of results) {
        await storage.saveWorkoutResult(r);
        if (r.workoutId === 1134) {
          await storage.setAssessment1134Timestamp(r.completedAt);
        }
      }

      const effectiveAgeGroup =
        ageGroupOverride ?? (await storage.getProfile()).ageGroup;

      const perfsByGroup = aggregateAssessmentPerfsByGroup(
        results,
        effectiveAgeGroup,
        config,
      );
      const comp = computeDomainComputation(
        perfsByGroup,
        config.getAllExerciseMetas(),
      );
      const snapshot: DomainScoreSnapshot = {
        id: `ds-${targetCycleId}-${nowFn()}`,
        cycleId: targetCycleId,
        scores: comp.scores,
        weakestDomain: comp.weakestDomain,
        avgRelativePerf: comp.avgRelativePerf,
        source: targetCycleId >= 2 ? 'assessment_c2' : 'assessment_c1',
        recordedAt: nowFn(),
      };
      await storage.saveDomainScores(snapshot);
      await storage.unlockAchievement('first_assessment', {
        unlockedAt: nowFn(),
      });
      await loadFromStorage();
      return snapshot;
    },
    [activeCycle?.cycleId, config, loadFromStorage, nowFn, storage],
  );

  const completeOnboarding = useCallback(
    async (params?: CompleteOnboardingInput) => {
      const patch: LocalProfilePatch = {
        onboardingComplete: true,
        lastActiveAt: nowFn(),
      };
      if (params?.ageGroup !== undefined) patch.ageGroup = params.ageGroup;
      if (params?.intensity !== undefined) patch.intensity = params.intensity;
      if (params?.autonomy !== undefined) patch.autonomy = params.autonomy;
      if (params?.colorblind !== undefined) patch.colorblind = params.colorblind;
      if (params?.dyscalculia !== undefined) {
        patch.dyscalculia = params.dyscalculia;
      }
      if (params?.domainFocus) {
        patch.domainFocus = normalizeDomainFocusTo100(params.domainFocus);
      }
      if (params?.surveyAnswers) {
        patch.onboardingSurveyAnswers = params.surveyAnswers;
      }

      const updatedProfile = await storage.updateProfile(patch);
      let latestScores = domainScores;
      if (params?.assessmentResults && params.assessmentResults.length > 0) {
        latestScores = await saveBaselineAssessment(
          params.assessmentResults,
          1,
          updatedProfile.ageGroup,
        );
      }

      const currentActive = await storage.getActiveCycle();
      if (!currentActive) {
        await createAndSaveCycle(
          1,
          updatedProfile,
          latestScores,
          workoutResults,
          exerciseStatsMap,
          allCycles,
        );
      }
      setReOnboardingDismissed(true);
      await loadFromStorage();
    },
    [
      allCycles,
      createAndSaveCycle,
      domainScores,
      exerciseStatsMap,
      loadFromStorage,
      nowFn,
      saveBaselineAssessment,
      storage,
      workoutResults,
    ],
  );

  const saveCfqAssessment = useCallback(
    async (answers: Record<number, 0 | 1 | 2 | 3 | 4>): Promise<CfqResult> => {
      const items = config.getCfqItems();
      if (!isCfqComplete(answers, items)) {
        throw new Error('CFQ assessment is incomplete (25 items required)');
      }
      const subscales = scoreCfq(answers, items);
      const ts = nowFn();
      const record: CfqResult = {
        id: `cfq-${ts}`,
        cycleId: activeCycle?.cycleId ?? 2,
        answers: { ...answers },
        subscales,
        completedAt: ts,
      };
      await storage.saveCfqResult(record);
      await storage.unlockAchievement('cfq_checkin', { unlockedAt: ts });
      await loadFromStorage();
      return record;
    },
    [activeCycle?.cycleId, config, loadFromStorage, nowFn, storage],
  );

  const completeCycle2Assessment = useCallback(
    async (_opts?: { skipped?: boolean }): Promise<void> => {
      const cycle = activeCycle ?? (await storage.getActiveCycle());
      if (!cycle || cycle.cycleId < 2) {
        return;
      }
      const ts = nowFn();
      const existing = await storage.getSession(cycle.cycleId, 0);
      const session0: SessionRecord = existing
        ? {
            ...existing,
            completedAt: existing.completedAt ?? ts,
          }
        : {
            id: `${cycle.cycleId}:0`,
            cycleId: cycle.cycleId,
            sessionIndex: 0,
            plannedExercises: [],
            completedCount: 0,
            startedAt: ts,
            completedAt: ts,
          };
      await storage.saveSession(session0);
      await loadFromStorage();
    },
    [activeCycle, loadFromStorage, nowFn, storage],
  );

  const dismissReOnboarding = useCallback(() => {
    setReOnboardingDismissed(true);
    void storage.touchLastActive(nowFn()).catch(() => {});
  }, [nowFn, storage]);

  const advanceSessionOrCycle = useCallback(async (): Promise<CycleRecord | null> => {
    if (!activeCycle) {
      const { cycle } = await createAndSaveCycle(
        1,
        profile,
        domainScores,
        workoutResults,
        exerciseStatsMap,
        allCycles,
      );
      await loadFromStorage();
      return cycle;
    }

    const trainingSessions = cycleSessions.filter((s) => s.sessionIndex >= 1);
    const hasIncomplete = trainingSessions.some((s) => s.completedAt === null);
    if (hasIncomplete) {
      return activeCycle;
    }

    const ts = nowFn();
    const completedCycleCount =
      allCycles.filter((c) => c.status === 'completed').length + 1;
    const nextBrainLevel = computeBrainLevel(completedCycleCount);

    const finishedCycle: CycleRecord = {
      ...activeCycle,
      status: 'completed',
      completedSessions: trainingSessions.length,
      brainLevelAfter: nextBrainLevel,
      completedAt: ts,
    };
    await storage.saveCycle(finishedCycle);

    if (activeCycle.cycleId === 1) {
      await storage.updateProfile({ cycle1Complete: true, lastActiveAt: ts });
      await storage.unlockAchievement('cycle_1_complete', { unlockedAt: ts });
    }
    if (nextBrainLevel >= 5) {
      await storage.unlockAchievement('brain_level_5', { unlockedAt: ts });
    }
    if (nextBrainLevel >= 10) {
      await storage.unlockAchievement('brain_level_10', { unlockedAt: ts });
    }
    if (nextBrainLevel >= 20) {
      await storage.unlockAchievement('brain_level_20', { unlockedAt: ts });
    }

    const updatedAllCycles = allCycles.map((c) =>
      c.cycleId === finishedCycle.cycleId ? finishedCycle : c,
    );
    const nextCycleId = activeCycle.cycleId + 1;
    const { cycle: nextCycle } = await createAndSaveCycle(
      nextCycleId,
      { ...profile, cycle1Complete: true },
      domainScores,
      workoutResults,
      exerciseStatsMap,
      updatedAllCycles,
    );

    await loadFromStorage();
    return nextCycle;
  }, [
    activeCycle,
    allCycles,
    createAndSaveCycle,
    cycleSessions,
    domainScores,
    exerciseStatsMap,
    loadFromStorage,
    nowFn,
    profile,
    storage,
    workoutResults,
  ]);

  const startDailySession = useCallback(async (): Promise<SessionRecord | null> => {
    let targetCycle = activeCycle;
    let targetSessions = cycleSessions;

    if (!targetCycle) {
      const created = await createAndSaveCycle(
        1,
        profile,
        domainScores,
        workoutResults,
        exerciseStatsMap,
        allCycles,
      );
      targetCycle = created.cycle;
      targetSessions = created.sessions;
    } else {
      const incomplete = targetSessions.find(
        (s) => s.sessionIndex >= 1 && s.completedAt === null,
      );
      if (!incomplete) {
        const nextCycle = await advanceSessionOrCycle();
        if (nextCycle) {
          targetSessions = await storage.getSessionsByCycle(nextCycle.cycleId);
        }
      }
    }

    const nextSession =
      targetSessions.find((s) => s.sessionIndex >= 1 && s.completedAt === null) ??
      null;
    await loadFromStorage();
    return nextSession;
  }, [
    activeCycle,
    advanceSessionOrCycle,
    allCycles,
    createAndSaveCycle,
    cycleSessions,
    domainScores,
    exerciseStatsMap,
    loadFromStorage,
    profile,
    storage,
    workoutResults,
  ]);

  const launchExercise = useCallback(
    (
      groupIdOrRequest: number | LaunchExerciseRequest,
      options?: Omit<Partial<LaunchExerciseRequest>, 'groupId'>,
    ) => {
      if (typeof groupIdOrRequest === 'number') {
        setActiveLaunch({
          groupId: groupIdOrRequest,
          ...options,
        });
      } else {
        setActiveLaunch({ ...groupIdOrRequest, ...options });
      }
    },
    [],
  );

  const clearActiveLaunch = useCallback(() => {
    setActiveLaunch(null);
  }, []);

  const currentSession = useMemo<SessionRecord | null>(() => {
    const trainingSessions = cycleSessions
      .filter((s) => s.sessionIndex >= 1)
      .sort((a, b) => a.sessionIndex - b.sessionIndex);
    if (trainingSessions.length === 0) {
      return null;
    }
    return (
      trainingSessions.find((s) => s.completedAt === null) ??
      trainingSessions[trainingSessions.length - 1]
    );
  }, [cycleSessions]);

  const currentSessionPlan = useMemo<SessionPlannedExercise[]>(
    () => currentSession?.plannedExercises ?? [],
    [currentSession],
  );

  const swapExercise = useCallback(
    async (
      slotIndex: number,
      replacementGroupId?: number,
    ): Promise<SessionRecord | null> => {
      if (!currentSession) {
        return null;
      }
      const targetSlot = currentSession.plannedExercises[slotIndex];
      if (!targetSlot || targetSlot.completed) {
        return currentSession;
      }

      const eligible = registry.getByFilter(profile);
      if (eligible.length === 0) {
        return currentSession;
      }

      let replacement: ExerciseMeta | undefined;
      if (replacementGroupId !== undefined) {
        replacement = eligible.find((m) => m.groupId === replacementGroupId);
      }
      if (!replacement) {
        const usedIds = new Set(
          currentSession.plannedExercises.map((s) => s.groupId),
        );
        const unused = eligible.filter(
          (m) => !usedIds.has(m.groupId) && m.groupId !== targetSlot.groupId,
        );
        const candidates =
          unused.length > 0
            ? unused
            : eligible.filter((m) => m.groupId !== targetSlot.groupId);
        const pool = candidates.length > 0 ? candidates : eligible;
        const weights =
          activeCycle?.domainWeights ??
          normalizeDomainWeights(profile.domainFocus);
        // Sort by target weight descending for deterministic helpful swap
        const sorted = [...pool].sort((a, b) => {
          const scoreA = DOMAIN_IDS.reduce(
            (acc, d) => acc + (weights[d] ?? 0) * ((a.domainWeights[d] ?? 0) / 100),
            0,
          );
          const scoreB = DOMAIN_IDS.reduce(
            (acc, d) => acc + (weights[d] ?? 0) * ((b.domainWeights[d] ?? 0) / 100),
            0,
          );
          if (scoreB !== scoreA) return scoreB - scoreA;
          return a.groupId - b.groupId;
        });
        replacement = sorted[0];
      }

      if (!replacement) {
        return currentSession;
      }

      const statsTier = exerciseStatsMap[replacement.groupId]?.currentTier;
      const nextTier: Exclude<ExerciseTier, 'assessment'> =
        statsTier ??
        (targetSlot.tier === 'assessment' ? 'medium' : targetSlot.tier);

      const nextPlanned = currentSession.plannedExercises.map((slot, idx) =>
        idx === slotIndex
          ? {
              ...slot,
              groupId: replacement.groupId,
              tier: nextTier,
              workoutId: resolveWorkoutId(replacement.groupId, nextTier),
            }
          : slot,
      );

      const updatedSession: SessionRecord = {
        ...currentSession,
        plannedExercises: nextPlanned,
      };
      await storage.saveSession(updatedSession);
      await loadFromStorage();
      return updatedSession;
    },
    [
      activeCycle?.domainWeights,
      config,
      currentSession,
      exerciseStatsMap,
      loadFromStorage,
      profile,
      registry,
      storage,
    ],
  );

  const updateUncompletedSlotsTier = useCallback(
    async (
      groupId: number,
      nextTier: Exclude<ExerciseTier, 'assessment'>,
      targetCycleId?: number,
    ) => {
      const cycleId =
        targetCycleId ?? activeCycle?.cycleId ?? currentSession?.cycleId ?? null;
      const sessions =
        cycleId !== null
          ? await storage.getSessionsByCycle(cycleId)
          : cycleSessions;
      for (const session of sessions) {
        if (session.completedAt !== null) {
          continue;
        }
        let changed = false;
        const nextPlanned = session.plannedExercises.map((slot) => {
          if (!slot.completed && slot.groupId === groupId && slot.tier !== nextTier) {
            changed = true;
            return {
              ...slot,
              tier: nextTier,
              workoutId: resolveWorkoutId(groupId, nextTier),
            };
          }
          return slot;
        });
        if (changed) {
          await storage.saveSession({
            ...session,
            plannedExercises: nextPlanned,
          });
        }
      }
    },
    [activeCycle?.cycleId, currentSession?.cycleId, cycleSessions, storage],
  );

  const recordWorkoutCompletion = useCallback(
    async (
      result: WorkoutResult,
      options?: {
        slotIndex?: number;
        challengeFeedback?: 1 | 2 | 3 | 4;
        maxMultiplier?: number;
      },
    ): Promise<PostWorkoutAdaptationSummary> => {
      const enrichedResult: WorkoutResult =
        options?.challengeFeedback !== undefined
          ? { ...result, challengeFeedback: options.challengeFeedback }
          : result;

      let sessionJustCompleted = false;
      if (
        options?.slotIndex !== undefined &&
        currentSession &&
        enrichedResult.mode === 'normal'
      ) {
        const nextPlanned = currentSession.plannedExercises.map((slot, idx) =>
          idx === options.slotIndex
            ? {
                ...slot,
                completed: true,
                workoutResultId: enrichedResult.id,
              }
            : slot,
        );
        const completedCount = nextPlanned.filter((s) => s.completed).length;
        sessionJustCompleted =
          nextPlanned.length > 0 && completedCount >= nextPlanned.length;

        const updatedSession: SessionRecord = {
          ...currentSession,
          plannedExercises: nextPlanned,
          completedCount,
          completedAt: sessionJustCompleted
            ? enrichedResult.completedAt
            : currentSession.completedAt,
        };
        await storage.saveSession(updatedSession);

        if (sessionJustCompleted && activeCycle) {
          const allSessions = await storage.getSessionsByCycle(
            activeCycle.cycleId,
          );
          const doneSessionsCount = allSessions.filter(
            (s) => s.sessionIndex >= 1 && s.completedAt !== null,
          ).length;
          await storage.saveCycle({
            ...activeCycle,
            completedSessions: doneSessionsCount,
          });
        }
      }

      const summary = await adaptationService.recordCompletedWorkout(
        enrichedResult,
        {
          sessionCompleted: sessionJustCompleted,
          now: enrichedResult.completedAt,
        },
      );

      if (
        enrichedResult.mode === 'normal' ||
        enrichedResult.mode === 'survivor'
      ) {
        setLastAutoTierSwitch(null);
      }

      if (
        summary.tierEvaluation &&
        summary.tierEvaluation.delta !== 0 &&
        profile.autonomy === 'auto'
      ) {
        const fromTier = summary.tierEvaluation.previousTier as Exclude<
          ExerciseTier,
          'assessment'
        >;
        const toTier = summary.tierEvaluation.nextTier as Exclude<
          ExerciseTier,
          'assessment'
        >;
        setLastAutoTierSwitch({
          groupId: enrichedResult.groupId,
          fromTier,
          toTier,
        });
        await updateUncompletedSlotsTier(
          enrichedResult.groupId,
          toTier,
          currentSession?.cycleId ?? activeCycle?.cycleId,
        );
      }

      // Update domain scores for scored runs
      if (
        enrichedResult.mode === 'normal' ||
        enrichedResult.mode === 'survivor'
      ) {
        const allResults = await storage.getWorkoutResults({ sortOrder: 'desc' });
        const perfsByGroup = buildLatestInternalPerfsMap(allResults);
        const comp = computeDomainComputation(
          perfsByGroup,
          config.getAllExerciseMetas(),
        );
        const snapshot: DomainScoreSnapshot = {
          id: `ds-${activeCycle?.cycleId ?? 1}-${enrichedResult.completedAt}`,
          cycleId: activeCycle?.cycleId ?? 1,
          scores: comp.scores,
          weakestDomain: comp.weakestDomain,
          avgRelativePerf: comp.avgRelativePerf,
          source: 'workout',
          recordedAt: enrichedResult.completedAt,
        };
        await storage.saveDomainScores(snapshot);

        // Unlock achievements
        const ts = enrichedResult.completedAt;
        await storage.unlockAchievement('first_workout', { unlockedAt: ts });
        if (sessionJustCompleted) {
          await storage.unlockAchievement('first_session', { unlockedAt: ts });
        }
        if (enrichedResult.accuracy >= 1 && enrichedResult.totalRounds >= 5) {
          await storage.unlockAchievement('perfect_accuracy', { unlockedAt: ts });
        }
        if (
          options?.maxMultiplier !== undefined &&
          options.maxMultiplier >= 4
        ) {
          await storage.unlockAchievement('multiplier_4x', { unlockedAt: ts });
        }
        if (
          enrichedResult.avgReactionMs > 0 &&
          enrichedResult.avgReactionMs < 800
        ) {
          await storage.unlockAchievement('speed_demon', { unlockedAt: ts });
        }

        const activeMetas = config.getActiveTrainingMetas();
        const activeIds = new Set(activeMetas.map((m) => m.groupId));
        const playedActiveIds = new Set(
          allResults
            .filter((r) => activeIds.has(r.groupId))
            .map((r) => r.groupId),
        );
        if (playedActiveIds.size >= activeIds.size) {
          await storage.unlockAchievement('all_games_played', {
            unlockedAt: ts,
          });
        }

        const activities = await storage.getDailyActivity();
        const { streakDays: nextStreak } = computeStreakAndWeek(activities, ts);
        if (nextStreak >= 3) {
          await storage.unlockAchievement('streak_3', { unlockedAt: ts });
        }
        if (nextStreak >= 7) {
          await storage.unlockAchievement('streak_7', { unlockedAt: ts });
        }
        if (nextStreak >= 30) {
          await storage.unlockAchievement('streak_30', { unlockedAt: ts });
        }
      }

      await loadFromStorage();
      return summary;
    },
    [
      activeCycle,
      adaptationService,
      config,
      currentSession,
      loadFromStorage,
      profile.autonomy,
      storage,
      updateUncompletedSlotsTier,
    ],
  );

  const saveChallengeFeedback = useCallback(
    async (workoutResultId: string, rating: 1 | 2 | 3 | 4): Promise<void> => {
      const all = await storage.getWorkoutResults();
      const target = all.find((w) => w.id === workoutResultId);
      if (!target) {
        return;
      }
      await storage.saveWorkoutResult({
        ...target,
        challengeFeedback: rating,
      });
      await loadFromStorage();
    },
    [loadFromStorage, storage],
  );

  const applyTierSwitch = useCallback(
    async (
      groupId: number,
      accept: boolean,
    ): Promise<ExerciseStatistics | null> => {
      const updated = await adaptationService.applyTierFollowupDecision(
        groupId,
        accept,
      );
      if (accept && updated) {
        await updateUncompletedSlotsTier(groupId, updated.currentTier);
      }
      await loadFromStorage();
      return updated;
    },
    [adaptationService, loadFromStorage, updateUncompletedSlotsTier],
  );

  const undoLastTierSwitch = useCallback(
    async (groupId: number): Promise<ExerciseStatistics | null> => {
      const existing = await storage.getExerciseStatistics(groupId);
      let reverted: ExerciseStatistics | null = null;

      if (existing?.pendingFollowup) {
        reverted = await adaptationService.undoTierChange(groupId);
      } else if (lastAutoTierSwitch && lastAutoTierSwitch.groupId === groupId && existing) {
        reverted = await storage.upsertExerciseStatistics({
          ...existing,
          currentTier: lastAutoTierSwitch.fromTier,
          pendingFollowup: null,
          updatedAt: nowFn(),
        });
        setLastAutoTierSwitch(null);
      } else {
        reverted = existing;
      }

      if (reverted) {
        await updateUncompletedSlotsTier(groupId, reverted.currentTier);
      }
      await loadFromStorage();
      return reverted;
    },
    [
      adaptationService,
      lastAutoTierSwitch,
      loadFromStorage,
      nowFn,
      storage,
      updateUncompletedSlotsTier,
    ],
  );

  const exportJson = useCallback(async (): Promise<string> => {
    return storage.exportAllJson();
  }, [storage]);

  const importJson = useCallback(
    async (rawJson: string): Promise<void> => {
      await storage.importAllJson(rawJson);
      setLastAutoTierSwitch(null);
      setActiveLaunch(null);
      await loadFromStorage();
    },
    [loadFromStorage, storage],
  );

  const resetLocalData = useCallback(async (): Promise<void> => {
    await storage.resetAllData();
    clearExtrasProgressFromStorage();
    const emptyExtras: ExtrasProgressState = {
      ...EMPTY_EXTRAS_PROGRESS,
      completedLessonIds: [],
      completedQuizIds: [],
      quizScores: {},
      completedBoosterDateKeys: [],
    };
    extrasProgressRef.current = emptyExtras;
    setExtrasProgress(emptyExtras);
    setLastAutoTierSwitch(null);
    setActiveLaunch(null);
    setReOnboardingDismissed(false);
    await loadFromStorage();
  }, [loadFromStorage, storage]);

  const checkExtrasMasterAchievement = useCallback(
    async (nextProgress: ExtrasProgressState) => {
      const categories = config.getExtrasCatalog();
      const allLessonsDone = categories.every((cat) =>
        cat.lessons.every((l) =>
          nextProgress.completedLessonIds.includes(l.id),
        ),
      );
      const allQuizzesDone = categories.every((cat) =>
        nextProgress.completedQuizIds.includes(cat.id),
      );
      if (allLessonsDone && allQuizzesDone && categories.length >= 10) {
        await storage.unlockAchievement('extras_master', {
          unlockedAt: nowFn(),
        });
        await loadFromStorage();
      }
    },
    [config, loadFromStorage, nowFn, storage],
  );

  const markExtraLessonComplete = useCallback(
    async (lessonId: string) => {
      const prev = extrasProgressRef.current;
      const nextLessons = prev.completedLessonIds.includes(lessonId)
        ? prev.completedLessonIds
        : [...prev.completedLessonIds, lessonId];
      const next: ExtrasProgressState = {
        ...prev,
        completedLessonIds: nextLessons,
      };
      extrasProgressRef.current = next;
      writeExtrasProgressToStorage(next);
      setExtrasProgress(next);
      await checkExtrasMasterAchievement(next);
    },
    [checkExtrasMasterAchievement],
  );

  const recordExtraQuizResult = useCallback(
    async (categoryId: string, correct: number, total: number) => {
      const prev = extrasProgressRef.current;
      const nextQuizzes = prev.completedQuizIds.includes(categoryId)
        ? prev.completedQuizIds
        : [...prev.completedQuizIds, categoryId];
      const next: ExtrasProgressState = {
        ...prev,
        completedQuizIds: nextQuizzes,
        quizScores: {
          ...prev.quizScores,
          [categoryId]: { correct, total },
        },
      };
      extrasProgressRef.current = next;
      writeExtrasProgressToStorage(next);
      setExtrasProgress(next);
      await checkExtrasMasterAchievement(next);
    },
    [checkExtrasMasterAchievement],
  );

  const completeExtraLesson = useCallback(
    async (
      categoryId: string,
      lessonIdOrQuizScore?: string | ExtrasQuizScore,
      quizScore?: ExtrasQuizScore,
    ) => {
      const lessonId =
        typeof lessonIdOrQuizScore === 'string'
          ? lessonIdOrQuizScore
          : undefined;
      const resolvedQuiz =
        typeof lessonIdOrQuizScore === 'object' && lessonIdOrQuizScore !== null
          ? lessonIdOrQuizScore
          : quizScore;

      const prev = extrasProgressRef.current;
      const nextLessons =
        lessonId && !prev.completedLessonIds.includes(lessonId)
          ? [...prev.completedLessonIds, lessonId]
          : prev.completedLessonIds;
      const nextQuizzes =
        resolvedQuiz && !prev.completedQuizIds.includes(categoryId)
          ? [...prev.completedQuizIds, categoryId]
          : prev.completedQuizIds;
      const nextScores = resolvedQuiz
        ? { ...prev.quizScores, [categoryId]: resolvedQuiz }
        : prev.quizScores;

      const next: ExtrasProgressState = {
        ...prev,
        completedLessonIds: nextLessons,
        completedQuizIds: nextQuizzes,
        quizScores: nextScores,
      };
      extrasProgressRef.current = next;
      writeExtrasProgressToStorage(next);
      setExtrasProgress(next);
      await checkExtrasMasterAchievement(next);
    },
    [checkExtrasMasterAchievement],
  );

  const markDailyBoosterComplete = useCallback(
    (dateKey?: string) => {
      const key = dateKey ?? getLocalDateKey(nowFn());
      const prev = extrasProgressRef.current;
      const exists = prev.completedBoosterDateKeys.includes(key);
      const nextKeys = exists
        ? prev.completedBoosterDateKeys.filter((k) => k !== key)
        : [...prev.completedBoosterDateKeys, key];
      const next: ExtrasProgressState = {
        ...prev,
        completedBoosterDateKeys: nextKeys,
      };
      extrasProgressRef.current = next;
      writeExtrasProgressToStorage(next);
      setExtrasProgress(next);
    },
    [nowFn],
  );

  const completedCyclesCount = useMemo(
    () => allCycles.filter((c) => c.status === 'completed').length,
    [allCycles],
  );

  const brainLevel = useMemo(
    () => computeBrainLevel(completedCyclesCount),
    [completedCyclesCount],
  );

  const storyChapter = useMemo(
    () => config.getStoryChapterForBrainLevel(brainLevel, completedCyclesCount),
    [brainLevel, completedCyclesCount, config],
  );

  const latestCfq = useMemo(
    () => (cfqHistory.length > 0 ? cfqHistory[0] : null),
    [cfqHistory],
  );

  const sessionProgress = useMemo<SessionProgressInfo>(() => {
    const totalCount = currentSessionPlan.length;
    const completedCount = currentSessionPlan.filter((s) => s.completed).length;
    const isSessionComplete = totalCount > 0 && completedCount >= totalCount;
    const trainingSessions = cycleSessions.filter((s) => s.sessionIndex >= 1);
    const isCycleComplete =
      activeCycle !== null &&
      (activeCycle.status === 'completed' ||
        (trainingSessions.length > 0 &&
          trainingSessions.every((s) => s.completedAt !== null)));
    return {
      completedCount,
      totalCount,
      isSessionComplete,
      isCycleComplete,
    };
  }, [activeCycle, currentSessionPlan, cycleSessions]);

  const { streakDays, weeklyActiveDays, todayWeekdayIndex } = useMemo(
    () => computeStreakAndWeek(dailyActivities, nowFn()),
    [dailyActivities, nowFn],
  );

  const todayDateKey = getLocalDateKey(nowFn());

  const dailyBoosterLesson = useMemo(
    () =>
      computeDailyBoosterLesson(
        config.getExtrasCatalog(),
        todayDateKey,
        extrasProgress.completedBoosterDateKeys,
      ),
    [config, extrasProgress.completedBoosterDateKeys, todayDateKey],
  );

  const dueForCycle2Assessment = useMemo(() => {
    if (!activeCycle || activeCycle.cycleId < 2) {
      return false;
    }
    const c2SessionDone = cycleSessions.some(
      (s) => s.sessionIndex === 0 && s.completedAt !== null,
    );
    if (c2SessionDone) {
      return false;
    }
    return shouldTriggerCfq(activeCycle.cycleId, latestCfq, nowFn());
  }, [activeCycle, cycleSessions, latestCfq, nowFn]);

  const dueForReOnboarding = useMemo(
    () =>
      profile.onboardingComplete &&
      !reOnboardingDismissed &&
      shouldOfferReOnboarding(profile.lastActiveAt, nowFn()),
    [nowFn, profile.lastActiveAt, profile.onboardingComplete, reOnboardingDismissed],
  );

  const actions = useMemo<AppStateActions>(
    () => ({
      setLanguage,
      setTheme,
      updateProfile,
      updateCycleSettings,
      completeOnboarding,
      saveBaselineAssessment,
      saveCfqAssessment,
      submitCfq: saveCfqAssessment,
      completeCycle2Assessment,
      dismissReOnboarding,
      startDailySession,
      launchExercise,
      clearActiveLaunch,
      swapExercise,
      recordWorkoutCompletion,
      saveChallengeFeedback,
      applyTierSwitch,
      undoLastTierSwitch,
      advanceSessionOrCycle,
      exportJson,
      importJson,
      resetLocalData,
      completeExtraLesson,
      markExtraLessonComplete,
      recordExtraQuizResult,
      markDailyBoosterComplete,
      refresh,
    }),
    [
      advanceSessionOrCycle,
      applyTierSwitch,
      clearActiveLaunch,
      completeCycle2Assessment,
      completeExtraLesson,
      completeOnboarding,
      dismissReOnboarding,
      exportJson,
      importJson,
      launchExercise,
      markDailyBoosterComplete,
      markExtraLessonComplete,
      recordExtraQuizResult,
      recordWorkoutCompletion,
      refresh,
      resetLocalData,
      saveBaselineAssessment,
      saveCfqAssessment,
      saveChallengeFeedback,
      setLanguage,
      setTheme,
      startDailySession,
      swapExercise,
      undoLastTierSwitch,
      updateCycleSettings,
      updateProfile,
    ],
  );

  const value = useMemo<AppStateContextValue>(
    () => ({
      isLoading,
      error,
      backendMode,
      profile,
      activeCycle,
      allCycles,
      cycleSessions,
      currentSession,
      currentSessionPlan,
      sessionProgress,
      workoutResults,
      exerciseStatsMap,
      domainScores,
      latestCfq,
      cfqHistory,
      achievements,
      dailyActivities,
      streakDays,
      weeklyActiveDays,
      todayWeekdayIndex,
      completedCyclesCount,
      brainLevel,
      storyChapter,
      extrasProgress,
      dailyBoosterLesson,
      dueForCycle2Assessment,
      dueForReOnboarding,
      assessment1134Timestamp,
      activeLaunch,
      lastAutoTierSwitch,
      actions,
    }),
    [
      achievements,
      activeCycle,
      activeLaunch,
      actions,
      allCycles,
      assessment1134Timestamp,
      backendMode,
      brainLevel,
      cfqHistory,
      completedCyclesCount,
      currentSession,
      currentSessionPlan,
      cycleSessions,
      dailyActivities,
      dailyBoosterLesson,
      domainScores,
      dueForCycle2Assessment,
      dueForReOnboarding,
      error,
      exerciseStatsMap,
      extrasProgress,
      isLoading,
      lastAutoTierSwitch,
      latestCfq,
      profile,
      sessionProgress,
      storyChapter,
      streakDays,
      todayWeekdayIndex,
      weeklyActiveDays,
      workoutResults,
    ],
  );

  return (
    <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>
  );
}

export function useAppState(): AppStateContextValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error('useAppState must be used within an AppStateProvider');
  }
  return ctx;
}
