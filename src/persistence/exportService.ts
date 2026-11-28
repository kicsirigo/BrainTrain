import {
  BrainTrainDatabase,
  STORE_SCHEMAS,
  type DatabaseOptions,
  type StoreName,
} from './db.ts';
import { ProfileRepository } from './profileRepo.ts';
import { WorkoutHistoryRepository } from './historyRepo.ts';
import { FORBIDDEN_KEYS, assertNoForbiddenKeys } from './security.ts';
import type {
  AchievementRecord,
  BrainTrainExportEnvelope,
  CfqResult,
  CycleRecord,
  DailyActivityRecord,
  DomainScoreSnapshot,
  ExerciseStatistics,
  ExerciseTier,
  LocalProfile,
  LocalProfilePatch,
  PendingTierFollowup,
  SessionRecord,
  StatisticsEntry,
  StorageBackendMode,
  WorkoutResult,
  WorkoutResultFilter,
} from './types.ts';

export { FORBIDDEN_KEYS };

const ARRAY_STORE_SPECS: ReadonlyArray<{
  field:
    | 'workoutResults'
    | 'domainScores'
    | 'statistics'
    | 'cycles'
    | 'sessions'
    | 'cfqResults'
    | 'achievements';
  keyPath: 'id' | 'key' | 'cycleId';
  keyType: 'string' | 'number';
}> = [
  { field: 'workoutResults', keyPath: 'id', keyType: 'string' },
  { field: 'domainScores', keyPath: 'id', keyType: 'string' },
  { field: 'statistics', keyPath: 'key', keyType: 'string' },
  { field: 'cycles', keyPath: 'cycleId', keyType: 'number' },
  { field: 'sessions', keyPath: 'id', keyType: 'string' },
  { field: 'cfqResults', keyPath: 'id', keyType: 'string' },
  { field: 'achievements', keyPath: 'id', keyType: 'string' },
];

export function serializeExportEnvelope(
  envelope: BrainTrainExportEnvelope,
): string {
  assertNoForbiddenKeys(envelope);
  return JSON.stringify(envelope, null, 2);
}

export function validateExportJson(rawJson: string): BrainTrainExportEnvelope {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (err) {
    throw new Error(
      `Invalid JSON format: ${err instanceof Error ? err.message : 'parse error'}`,
    );
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Export payload must be a JSON object');
  }

  const obj = parsed as Record<string, unknown>;
  assertNoForbiddenKeys(obj);

  if (obj.schemaVersion !== 1) {
    throw new Error(
      `Unsupported schemaVersion: ${String(obj.schemaVersion)} (expected 1)`,
    );
  }
  if (obj.app !== 'BrainTrain') {
    throw new Error(
      `Invalid app identifier: ${String(obj.app)} (expected "BrainTrain")`,
    );
  }
  if (typeof obj.exportedAt !== 'number' || !Number.isFinite(obj.exportedAt)) {
    throw new Error('Missing or invalid numeric exportedAt timestamp');
  }

  if (!obj.profile || typeof obj.profile !== 'object' || Array.isArray(obj.profile)) {
    throw new Error('Missing or invalid profile object');
  }
  const profile = obj.profile as Record<string, unknown>;
  if (profile.id !== 'local') {
    throw new Error('Profile id must be "local"');
  }

  for (const spec of ARRAY_STORE_SPECS) {
    const arr = obj[spec.field];
    if (!Array.isArray(arr)) {
      throw new Error(`Missing or invalid array field "${spec.field}"`);
    }
    for (let i = 0; i < arr.length; i++) {
      const item: unknown = arr[i];
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        throw new Error(
          `Invalid item at "${spec.field}[${i}]": expected non-null plain object`,
        );
      }
      const desc = Object.getOwnPropertyDescriptor(item, spec.keyPath);
      const keyVal = desc ? desc.value : undefined;
      if (spec.keyType === 'number') {
        if (typeof keyVal !== 'number' || !Number.isFinite(keyVal)) {
          throw new Error(
            `Invalid keyPath "${spec.keyPath}" at "${spec.field}[${i}]": expected finite number`,
          );
        }
      } else if (typeof keyVal !== 'string' || keyVal.trim().length === 0) {
        throw new Error(
          `Invalid keyPath "${spec.keyPath}" at "${spec.field}[${i}]": expected non-empty string`,
        );
      }
    }
  }

  return obj as unknown as BrainTrainExportEnvelope;
}

export class DataExportService {
  private readonly db: BrainTrainDatabase;
  private readonly profileRepo: ProfileRepository;
  private readonly historyRepo: WorkoutHistoryRepository;

  constructor(
    db: BrainTrainDatabase,
    profileRepo: ProfileRepository,
    historyRepo: WorkoutHistoryRepository,
  ) {
    this.db = db;
    this.profileRepo = profileRepo;
    this.historyRepo = historyRepo;
  }

  async buildSnapshot(): Promise<BrainTrainExportEnvelope> {
    const [
      profile,
      workoutResults,
      domainScores,
      statistics,
      cycles,
      sessions,
      cfqResults,
      achievements,
    ] = await Promise.all([
      this.profileRepo.getProfile(),
      this.db.getAll<WorkoutResult>('workout_results'),
      this.db.getAll<DomainScoreSnapshot>('domain_scores'),
      this.db.getAll<StatisticsEntry>('statistics'),
      this.db.getAll<CycleRecord>('cycles'),
      this.db.getAll<SessionRecord>('sessions'),
      this.db.getAll<CfqResult>('cfq_results'),
      this.historyRepo.getAchievements(),
    ]);

    return {
      schemaVersion: 1,
      app: 'BrainTrain',
      exportedAt: Date.now(),
      profile,
      workoutResults,
      domainScores,
      statistics,
      cycles,
      sessions,
      cfqResults,
      achievements,
    };
  }

  async exportAllJson(): Promise<string> {
    const snapshot = await this.buildSnapshot();
    return serializeExportEnvelope(snapshot);
  }

  async importAllJson(rawJson: string): Promise<void> {
    const envelope = validateExportJson(rawJson);

    const backup = new Map<StoreName, unknown[]>();
    for (const schema of STORE_SCHEMAS) {
      backup.set(schema.name, await this.db.getAll(schema.name));
    }

    try {
      await this.db.clearAll();
      await Promise.all([
        this.db.put('profile', envelope.profile),
        this.db.putMany('workout_results', envelope.workoutResults),
        this.db.putMany('domain_scores', envelope.domainScores),
        this.db.putMany('statistics', envelope.statistics),
        this.db.putMany('cycles', envelope.cycles),
        this.db.putMany('sessions', envelope.sessions),
        this.db.putMany('cfq_results', envelope.cfqResults),
        this.db.putMany('achievements', envelope.achievements),
      ]);
    } catch (err) {
      try {
        await this.db.clearAll();
        await Promise.all(
          STORE_SCHEMAS.map((schema) =>
            this.db.putMany(schema.name, backup.get(schema.name) ?? []),
          ),
        );
      } catch {
        // best-effort rollback
      }
      throw err;
    }
  }

  async resetAllData(): Promise<void> {
    await this.db.clearAll();
  }
}

export interface StorageService {
  getBackendMode(): StorageBackendMode;
  getProfile(): Promise<LocalProfile>;
  updateProfile(patch: LocalProfilePatch): Promise<LocalProfile>;
  touchLastActive(timestamp?: number): Promise<LocalProfile>;
  resetProfile(): Promise<LocalProfile>;
  saveOnboardingSurvey(answers: Record<number, number>): Promise<LocalProfile>;
  saveWorkoutResult(res: WorkoutResult): Promise<WorkoutResult>;
  getWorkoutResults(filter?: WorkoutResultFilter): Promise<WorkoutResult[]>;
  saveDomainScores(scores: DomainScoreSnapshot): Promise<DomainScoreSnapshot>;
  getLatestDomainScores(): Promise<DomainScoreSnapshot | null>;
  getDomainScoreHistory(limit?: number): Promise<DomainScoreSnapshot[]>;
  saveCycle(cycle: CycleRecord): Promise<CycleRecord>;
  getActiveCycle(): Promise<CycleRecord | null>;
  getCycleById(cycleId: number): Promise<CycleRecord | null>;
  getAllCycles(): Promise<CycleRecord[]>;
  saveSession(session: SessionRecord): Promise<SessionRecord>;
  getSession(cycleId: number, sessionIndex: number): Promise<SessionRecord | null>;
  getSessionsByCycle(cycleId: number): Promise<SessionRecord[]>;
  deleteSession(cycleId: number, sessionIndex: number): Promise<void>;
  saveCfqResult(cfq: CfqResult): Promise<CfqResult>;
  getLatestCfqResult(): Promise<CfqResult | null>;
  getCfqHistory(): Promise<CfqResult[]>;
  getAchievements(): Promise<AchievementRecord[]>;
  unlockAchievement(
    id: string,
    options?: {
      unlockedAt?: number;
      progress?: number;
      target?: number;
      metadata?: Record<string, string | number | boolean>;
    },
  ): Promise<AchievementRecord>;
  getExerciseStatistics(groupId: number): Promise<ExerciseStatistics | null>;
  getAllExerciseStatistics(): Promise<ExerciseStatistics[]>;
  upsertExerciseStatistics(stats: ExerciseStatistics): Promise<ExerciseStatistics>;
  recordWorkoutIntoStatistics(
    res: WorkoutResult,
    nextTier?: Exclude<ExerciseTier, 'assessment'>,
    pendingFollowup?: PendingTierFollowup | null,
  ): Promise<ExerciseStatistics>;
  recordDailyActivity(
    dateKey: string,
    durationMs: number,
    playMinuteOfDay: number,
    isWeekend: boolean,
    sessionCompleted?: boolean,
  ): Promise<DailyActivityRecord>;
  getDailyActivity(
    fromDateKey?: string,
    toDateKey?: string,
  ): Promise<DailyActivityRecord[]>;
  getAssessment1134Timestamp(): Promise<number | null>;
  setAssessment1134Timestamp(ts: number | null): Promise<void>;
  exportAllJson(): Promise<string>;
  importAllJson(rawJson: string): Promise<void>;
  resetAllData(): Promise<void>;
}

export function createStorageService(options?: DatabaseOptions): StorageService {
  const db = new BrainTrainDatabase(options);
  const profileRepo = new ProfileRepository(db);
  const historyRepo = new WorkoutHistoryRepository(db);
  const exportService = new DataExportService(db, profileRepo, historyRepo);

  return {
    getBackendMode: () => db.getBackendMode(),
    getProfile: () => profileRepo.getProfile(),
    updateProfile: (patch) => profileRepo.updateProfile(patch),
    touchLastActive: (timestamp) => profileRepo.touchLastActive(timestamp),
    resetProfile: () => profileRepo.resetProfile(),
    saveOnboardingSurvey: (answers) => profileRepo.saveOnboardingSurvey(answers),
    saveWorkoutResult: (res) => historyRepo.saveWorkoutResult(res),
    getWorkoutResults: (filter) => historyRepo.getWorkoutResults(filter),
    saveDomainScores: (scores) => historyRepo.saveDomainScores(scores),
    getLatestDomainScores: () => historyRepo.getLatestDomainScores(),
    getDomainScoreHistory: (limit) => historyRepo.getDomainScoreHistory(limit),
    saveCycle: (cycle) => historyRepo.saveCycle(cycle),
    getActiveCycle: () => historyRepo.getActiveCycle(),
    getCycleById: (cycleId) => historyRepo.getCycleById(cycleId),
    getAllCycles: () => historyRepo.getAllCycles(),
    saveSession: (session) => historyRepo.saveSession(session),
    getSession: (cycleId, sessionIndex) =>
      historyRepo.getSession(cycleId, sessionIndex),
    getSessionsByCycle: (cycleId) => historyRepo.getSessionsByCycle(cycleId),
    deleteSession: (cycleId, sessionIndex) =>
      historyRepo.deleteSession(cycleId, sessionIndex),
    saveCfqResult: (cfq) => historyRepo.saveCfqResult(cfq),
    getLatestCfqResult: () => historyRepo.getLatestCfqResult(),
    getCfqHistory: () => historyRepo.getCfqHistory(),
    getAchievements: () => historyRepo.getAchievements(),
    unlockAchievement: (id, opts) => historyRepo.unlockAchievement(id, opts),
    getExerciseStatistics: (groupId) =>
      historyRepo.getExerciseStatistics(groupId),
    getAllExerciseStatistics: () => historyRepo.getAllExerciseStatistics(),
    upsertExerciseStatistics: (stats) =>
      historyRepo.upsertExerciseStatistics(stats),
    recordWorkoutIntoStatistics: (res, nextTier, pendingFollowup) =>
      historyRepo.recordWorkoutIntoStatistics(res, nextTier, pendingFollowup),
    recordDailyActivity: (
      dateKey,
      durationMs,
      playMinuteOfDay,
      isWeekend,
      sessionCompleted,
    ) =>
      historyRepo.recordDailyActivity(
        dateKey,
        durationMs,
        playMinuteOfDay,
        isWeekend,
        sessionCompleted,
      ),
    getDailyActivity: (fromDateKey, toDateKey) =>
      historyRepo.getDailyActivity(fromDateKey, toDateKey),
    getAssessment1134Timestamp: () =>
      historyRepo.getAssessment1134Timestamp(),
    setAssessment1134Timestamp: (ts) =>
      historyRepo.setAssessment1134Timestamp(ts),
    exportAllJson: () => exportService.exportAllJson(),
    importAllJson: (rawJson) => exportService.importAllJson(rawJson),
    resetAllData: () => exportService.resetAllData(),
  };
}
