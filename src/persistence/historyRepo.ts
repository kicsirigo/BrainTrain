import type { BrainTrainDatabase } from './db.ts';
import type {
  AchievementRecord,
  AssessmentDelayRecord,
  CfqResult,
  CycleRecord,
  DailyActivityRecord,
  DomainScoreSnapshot,
  ExerciseStatistics,
  ExerciseTier,
  PendingTierFollowup,
  SessionRecord,
  StatisticsEntry,
  WorkoutResult,
  WorkoutResultFilter,
} from './types.ts';

const MAX_RECENT_SCORES = 25;

export class WorkoutHistoryRepository {
  private readonly db: BrainTrainDatabase;
  private readonly achievementLocks = new Map<string, Promise<unknown>>();

  constructor(db: BrainTrainDatabase) {
    this.db = db;
  }

  // --- Workout Results ---

  async saveWorkoutResult(res: WorkoutResult): Promise<WorkoutResult> {
    await this.db.put('workout_results', res);
    return res;
  }

  async getWorkoutResults(
    filter?: WorkoutResultFilter,
  ): Promise<WorkoutResult[]> {
    const all = await this.db.getAll<WorkoutResult>('workout_results');
    let filtered = all;

    if (filter) {
      filtered = all.filter((item) => {
        if (filter.groupId !== undefined && item.groupId !== filter.groupId) {
          return false;
        }
        if (
          filter.workoutId !== undefined &&
          item.workoutId !== filter.workoutId
        ) {
          return false;
        }
        if (filter.tier !== undefined && item.tier !== filter.tier) {
          return false;
        }
        if (filter.mode !== undefined && item.mode !== filter.mode) {
          return false;
        }
        if (filter.cycleId !== undefined && item.cycleId !== filter.cycleId) {
          return false;
        }
        if (
          filter.sessionIndex !== undefined &&
          item.sessionIndex !== filter.sessionIndex
        ) {
          return false;
        }
        if (filter.fromTs !== undefined && item.completedAt < filter.fromTs) {
          return false;
        }
        if (filter.toTs !== undefined && item.completedAt > filter.toTs) {
          return false;
        }
        return true;
      });
    }

    const order = filter?.sortOrder ?? 'desc';
    filtered.sort((a, b) =>
      order === 'asc'
        ? a.completedAt - b.completedAt
        : b.completedAt - a.completedAt,
    );

    if (filter?.limit !== undefined && filter.limit >= 0) {
      return filtered.slice(0, filter.limit);
    }
    return filtered;
  }

  // --- Domain Scores ---

  async saveDomainScores(
    scores: DomainScoreSnapshot,
  ): Promise<DomainScoreSnapshot> {
    await this.db.put('domain_scores', scores);
    return scores;
  }

  async getLatestDomainScores(): Promise<DomainScoreSnapshot | null> {
    const history = await this.getDomainScoreHistory(1);
    return history.length > 0 ? history[0] : null;
  }

  async getDomainScoreHistory(limit?: number): Promise<DomainScoreSnapshot[]> {
    const all = await this.db.getAll<DomainScoreSnapshot>('domain_scores');
    all.sort((a, b) => b.recordedAt - a.recordedAt);
    if (limit !== undefined && limit >= 0) {
      return all.slice(0, limit);
    }
    return all;
  }

  // --- Statistics ---

  async getExerciseStatistics(
    groupId: number,
  ): Promise<ExerciseStatistics | null> {
    const entry = await this.db.get<StatisticsEntry>(
      'statistics',
      `exercise:${groupId}`,
    );
    if (!entry || entry.kind !== 'exercise') {
      return null;
    }
    return entry;
  }

  async upsertExerciseStatistics(
    stats: ExerciseStatistics,
  ): Promise<ExerciseStatistics> {
    await this.db.put('statistics', stats);
    return stats;
  }

  async recordWorkoutIntoStatistics(
    res: WorkoutResult,
    nextTier?: Exclude<ExerciseTier, 'assessment'>,
    pendingFollowup?: PendingTierFollowup | null,
  ): Promise<ExerciseStatistics> {
    const existing = await this.getExerciseStatistics(res.groupId);
    const now = Date.now();
    const fallbackTier: Exclude<ExerciseTier, 'assessment'> =
      res.tier === 'assessment' ? 'medium' : res.tier;

    const baseRecent = existing ? [...existing.recentScores] : [];
    baseRecent.push(res.score);
    const trimmedRecent =
      baseRecent.length > MAX_RECENT_SCORES
        ? baseRecent.slice(baseRecent.length - MAX_RECENT_SCORES)
        : baseRecent;

    const prevBestReaction = existing?.bestReactionMs ?? null;
    let nextBestReaction: number | null = prevBestReaction;
    if (res.avgReactionMs > 0) {
      nextBestReaction =
        prevBestReaction === null
          ? res.avgReactionMs
          : Math.min(prevBestReaction, res.avgReactionMs);
    }

    const updated: ExerciseStatistics = {
      key: `exercise:${res.groupId}`,
      kind: 'exercise',
      groupId: res.groupId,
      currentTier:
        nextTier ?? existing?.currentTier ?? fallbackTier,
      lastCurrentDifficulty: res.reachedDifficulty,
      reachedDifficulty: Math.max(
        existing?.reachedDifficulty ?? 0,
        res.reachedDifficulty,
      ),
      bestScore: Math.max(existing?.bestScore ?? 0, res.score),
      bestAccuracy: Math.max(existing?.bestAccuracy ?? 0, res.accuracy),
      bestReactionMs: nextBestReaction,
      playCount: (existing?.playCount ?? 0) + 1,
      recentScores: trimmedRecent,
      pendingFollowup:
        pendingFollowup !== undefined
          ? pendingFollowup
          : (existing?.pendingFollowup ?? null),
      lastPlayedAt: Math.max(existing?.lastPlayedAt ?? 0, res.completedAt),
      updatedAt: now,
    };

    await this.db.put('statistics', updated);
    return updated;
  }

  async getAllExerciseStatistics(): Promise<ExerciseStatistics[]> {
    const all = await this.db.getAll<StatisticsEntry>('statistics');
    return all.filter(
      (entry): entry is ExerciseStatistics => entry.kind === 'exercise',
    );
  }

  async recordDailyActivity(
    dateKey: string,
    durationMs: number,
    playMinuteOfDay: number,
    isWeekend: boolean,
    sessionCompleted = false,
  ): Promise<DailyActivityRecord> {
    const key = `activity:${dateKey}`;
    const existing = await this.db.get<StatisticsEntry>('statistics', key);
    const prev =
      existing && existing.kind === 'activity' ? existing : null;

    const clampedMinute = Math.max(360, Math.min(1440, Math.round(playMinuteOfDay)));
    const safeDuration = Math.max(0, durationMs);

    const updated: DailyActivityRecord = {
      key,
      kind: 'activity',
      dateKey,
      workoutsCompleted: (prev?.workoutsCompleted ?? 0) + 1,
      sessionsCompleted:
        (prev?.sessionsCompleted ?? 0) + (sessionCompleted ? 1 : 0),
      totalDurationMs: (prev?.totalDurationMs ?? 0) + safeDuration,
      playMinutesOfDay: [...(prev?.playMinutesOfDay ?? []), clampedMinute],
      isWeekend,
      updatedAt: Date.now(),
    };

    await this.db.put('statistics', updated);
    return updated;
  }

  async getDailyActivity(
    fromDateKey?: string,
    toDateKey?: string,
  ): Promise<DailyActivityRecord[]> {
    const all = await this.db.getAll<StatisticsEntry>('statistics');
    const activities = all.filter(
      (entry): entry is DailyActivityRecord => entry.kind === 'activity',
    );
    const filtered = activities.filter((item) => {
      if (fromDateKey !== undefined && item.dateKey < fromDateKey) {
        return false;
      }
      if (toDateKey !== undefined && item.dateKey > toDateKey) {
        return false;
      }
      return true;
    });
    filtered.sort((a, b) => a.dateKey.localeCompare(b.dateKey));
    return filtered;
  }

  async getAssessment1134Timestamp(): Promise<number | null> {
    const entry = await this.db.get<StatisticsEntry>(
      'statistics',
      'assessment_delay',
    );
    if (!entry || entry.kind !== 'assessment_delay') {
      return null;
    }
    return entry.immediate1134CompletedAt;
  }

  async setAssessment1134Timestamp(ts: number | null): Promise<void> {
    const record: AssessmentDelayRecord = {
      key: 'assessment_delay',
      kind: 'assessment_delay',
      immediate1134CompletedAt: ts,
      updatedAt: Date.now(),
    };
    await this.db.put('statistics', record);
  }

  // --- Cycles & Sessions ---

  async saveCycle(cycle: CycleRecord): Promise<CycleRecord> {
    await this.db.put('cycles', cycle);
    return cycle;
  }

  async getActiveCycle(): Promise<CycleRecord | null> {
    const all = await this.db.getAll<CycleRecord>('cycles');
    const active = all.filter((c) => c.status === 'active');
    if (active.length === 0) {
      return null;
    }
    active.sort((a, b) => b.cycleId - a.cycleId);
    return active[0];
  }

  async getCycleById(cycleId: number): Promise<CycleRecord | null> {
    const cycle = await this.db.get<CycleRecord>('cycles', cycleId);
    return cycle ?? null;
  }

  async getAllCycles(): Promise<CycleRecord[]> {
    const all = await this.db.getAll<CycleRecord>('cycles');
    all.sort((a, b) => a.cycleId - b.cycleId);
    return all;
  }

  async saveSession(session: SessionRecord): Promise<SessionRecord> {
    await this.db.put('sessions', session);
    return session;
  }

  async getSession(
    cycleId: number,
    sessionIndex: number,
  ): Promise<SessionRecord | null> {
    const session = await this.db.get<SessionRecord>(
      'sessions',
      `${cycleId}:${sessionIndex}`,
    );
    return session ?? null;
  }

  async getSessionsByCycle(cycleId: number): Promise<SessionRecord[]> {
    const all = await this.db.getAll<SessionRecord>('sessions');
    const filtered = all.filter((s) => s.cycleId === cycleId);
    filtered.sort((a, b) => a.sessionIndex - b.sessionIndex);
    return filtered;
  }

  async deleteSession(cycleId: number, sessionIndex: number): Promise<void> {
    await this.db.delete('sessions', `${cycleId}:${sessionIndex}`);
  }

  // --- CFQ Results ---

  async saveCfqResult(cfq: CfqResult): Promise<CfqResult> {
    await this.db.put('cfq_results', cfq);
    return cfq;
  }

  async getLatestCfqResult(): Promise<CfqResult | null> {
    const history = await this.getCfqHistory();
    return history.length > 0 ? history[0] : null;
  }

  async getCfqHistory(): Promise<CfqResult[]> {
    const all = await this.db.getAll<CfqResult>('cfq_results');
    all.sort((a, b) => b.completedAt - a.completedAt);
    return all;
  }

  // --- Achievements ---

  async getAchievements(): Promise<AchievementRecord[]> {
    const all = await this.db.getAll<AchievementRecord>('achievements');
    all.sort((a, b) => a.unlockedAt - b.unlockedAt);
    return all;
  }

  async unlockAchievement(
    id: string,
    options?: {
      unlockedAt?: number;
      progress?: number;
      target?: number;
      metadata?: Record<string, string | number | boolean>;
    },
  ): Promise<AchievementRecord> {
    const prev = this.achievementLocks.get(id) ?? Promise.resolve();
    const run = prev
      .catch(() => undefined)
      .then(async (): Promise<AchievementRecord> => {
        const existing = await this.db.get<AchievementRecord>(
          'achievements',
          id,
        );
        if (existing) {
          return existing;
        }

        const record: AchievementRecord = {
          id,
          unlockedAt: options?.unlockedAt ?? Date.now(),
          ...(options?.progress !== undefined
            ? { progress: options.progress }
            : {}),
          ...(options?.target !== undefined ? { target: options.target } : {}),
          ...(options?.metadata !== undefined
            ? { metadata: options.metadata }
            : {}),
        };
        await this.db.put('achievements', record);
        return record;
      });

    this.achievementLocks.set(id, run);
    try {
      return await run;
    } finally {
      if (this.achievementLocks.get(id) === run) {
        this.achievementLocks.delete(id);
      }
    }
  }
}
