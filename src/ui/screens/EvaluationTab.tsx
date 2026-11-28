import { useEffect, useMemo, useState } from 'react';
import { TRAINING_CONFIG } from '../../config/trainingConfig.ts';
import type { AchievementDef, DomainId } from '../../config/types.ts';
import { exerciseRegistry } from '../../games/registry.ts';
import { useI18n } from '../../i18n/index.ts';
import type { CfqSubscaleId } from '../../persistence/types.ts';
import { CFQ_SUBSCALE_IDS } from '../../personalization/models.ts';
import {
  DomainChart,
  DomainEvaluationChart,
  LineChart,
  WeeklyCalendarView,
  type LineChartPoint,
} from '../components/index.ts';
import { useAppState } from '../state/index.ts';

export interface EvaluationTabProps {
  className?: string;
}

type AchievementFilter = 'all' | AchievementDef['category'];

const ACHIEVEMENT_CATEGORIES: readonly AchievementFilter[] = [
  'all',
  'milestone',
  'streak',
  'mastery',
  'exploration',
];

const CFQ_COLOR_VAR: Record<CfqSubscaleId, string> = {
  101: 'var(--cfq-101)',
  102: 'var(--cfq-102)',
  103: 'var(--cfq-103)',
};

export function EvaluationTab({ className }: EvaluationTabProps) {
  const { lang, t, tPlural, formatNumber, formatPercent } = useI18n();
  const {
    profile,
    activeCycle,
    allCycles,
    cycleSessions,
    workoutResults,
    domainScores,
    latestCfq,
    cfqHistory,
    achievements,
    brainLevel,
    streakDays,
    weeklyActiveDays,
    todayWeekdayIndex,
    extrasProgress,
  } = useAppState();

  const [subTab, setSubTab] = useState<'performance' | 'achievements'>(
    'performance',
  );
  const [achCategory, setAchCategory] = useState<AchievementFilter>('all');

  const allGames = useMemo(() => exerciseRegistry.getAllExercises(), []);

  const scoredResults = useMemo(
    () => workoutResults.filter((r) => r.mode !== 'practice'),
    [workoutResults],
  );

  const [selectedGroupId, setSelectedGroupId] = useState<number>(() => {
    if (scoredResults.length > 0) {
      return scoredResults[0].groupId;
    }
    if (workoutResults.length > 0) {
      return workoutResults[0].groupId;
    }
    return allGames[0]?.groupId ?? 25;
  });

  useEffect(() => {
    const preferred = scoredResults.length > 0 ? scoredResults : workoutResults;
    if (
      preferred.length > 0 &&
      !preferred.some((w) => w.groupId === selectedGroupId)
    ) {
      setSelectedGroupId(preferred[0].groupId);
    }
  }, [scoredResults, selectedGroupId, workoutResults]);

  const domainLabels: Record<DomainId, string> = useMemo(
    () => ({
      1: t('training.domains.1'),
      2: t('training.domains.2'),
      3: t('training.domains.3'),
      4: t('training.domains.4'),
    }),
    [t],
  );

  const safeScores: Record<DomainId, number> = domainScores?.scores ?? {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
  };

  const completedSessionsCount = useMemo(() => {
    const completedPrior = allCycles
      .filter((c) => c.status === 'completed')
      .reduce((acc, c) => acc + c.completedSessions, 0);
    const activeDone =
      activeCycle?.status === 'active'
        ? cycleSessions.filter(
            (s) => s.sessionIndex >= 1 && s.completedAt !== null,
          ).length
        : 0;
    return completedPrior + activeDone;
  }, [activeCycle?.status, allCycles, cycleSessions]);

  const bestScore = useMemo(() => {
    if (scoredResults.length === 0) return null;
    return scoredResults.reduce((max, r) => Math.max(max, r.score), 0);
  }, [scoredResults]);

  const avgAccuracy = useMemo(() => {
    if (scoredResults.length === 0) return null;
    const sum = scoredResults.reduce(
      (acc, r) => acc + (Number.isFinite(r.accuracy) ? r.accuracy : 0),
      0,
    );
    return sum / scoredResults.length;
  }, [scoredResults]);

  const lineChartPoints: LineChartPoint[] = useMemo(() => {
    const filtered = scoredResults
      .filter((r) => r.groupId === selectedGroupId)
      .sort((a, b) => a.completedAt - b.completedAt);

    return filtered.map((r, idx) => ({
      label: `#${idx + 1}`,
      value: Number.isFinite(r.score) ? r.score : 0,
      dateTs: r.completedAt,
    }));
  }, [scoredResults, selectedGroupId]);

  const unlockedById = useMemo(() => {
    const map = new Map<string, (typeof achievements)[number]>();
    for (const a of achievements) {
      map.set(a.id, a);
    }
    return map;
  }, [achievements]);

  const activePlayedGamesCount = useMemo(() => {
    const activeSet = new Set(
      allGames.filter((g) => !g.assessmentOnly).map((g) => g.groupId),
    );
    const played = new Set(
      scoredResults
        .filter((r) => activeSet.has(r.groupId))
        .map((r) => r.groupId),
    );
    return played.size;
  }, [allGames, scoredResults]);

  const completedExtrasCategoriesCount = useMemo(() => {
    return extrasProgress.completedQuizIds.length;
  }, [extrasProgress.completedQuizIds]);

  const getAchievementProgress = (def: AchievementDef): number => {
    if (unlockedById.has(def.id)) {
      return def.targetValue;
    }
    switch (def.id) {
      case 'first_assessment':
        return domainScores ? 1 : 0;
      case 'first_workout':
        return Math.min(1, scoredResults.length);
      case 'first_session':
        return Math.min(1, completedSessionsCount);
      case 'cycle_1_complete':
        return profile.cycle1Complete ||
          allCycles.some((c) => c.cycleId >= 1 && c.status === 'completed')
          ? 1
          : 0;
      case 'streak_3':
      case 'streak_7':
      case 'streak_30':
        return Math.min(def.targetValue, streakDays);
      case 'brain_level_5':
      case 'brain_level_10':
      case 'brain_level_20':
        return Math.min(def.targetValue, brainLevel);
      case 'perfect_accuracy': {
        const best = scoredResults
          .filter((r) => r.totalRounds >= 5)
          .reduce(
            (m, r) => Math.max(m, Math.round((r.accuracy ?? 0) * 100)),
            0,
          );
        return Math.min(100, best);
      }
      case 'multiplier_4x':
        return scoredResults.length > 0 ? 1 : 0;
      case 'speed_demon': {
        const validRts = scoredResults
          .map((r) => r.avgReactionMs)
          .filter((rt) => Number.isFinite(rt) && rt > 0);
        if (validRts.length === 0) return 0;
        const fastest = Math.min(...validRts);
        return fastest < 800 ? 800 : 0;
      }
      case 'all_games_played':
        return Math.min(19, activePlayedGamesCount);
      case 'extras_master':
        return Math.min(10, completedExtrasCategoriesCount);
      case 'cfq_checkin':
        return cfqHistory.length > 0 ? 1 : 0;
      default:
        return 0;
    }
  };

  const visibleAchievements = useMemo(() => {
    if (achCategory === 'all') {
      return TRAINING_CONFIG.achievements;
    }
    return TRAINING_CONFIG.achievements.filter(
      (a) => a.category === achCategory,
    );
  }, [achCategory]);

  const dateLocale = lang === 'hu' ? 'hu-HU' : 'en-US';

  return (
    <div
      className={className ? `bt-tab-stack ${className}` : 'bt-tab-stack'}
      data-testid="evaluation-tab"
    >
      <header className="bt-tab-intro">
        <h2 className="bt-tab-title">{t('evaluation.title')}</h2>
      </header>

      <div
        className="bt-subtabs"
        role="tablist"
        aria-label={t('evaluation.title')}
      >
        <button
          type="button"
          id="eval-tab-performance"
          role="tab"
          aria-selected={subTab === 'performance'}
          aria-controls="eval-panel-performance"
          data-testid="eval-subtab-performance"
          className="bt-subtab"
          onClick={() => setSubTab('performance')}
        >
          {t('evaluation.subTabs.performance')}
        </button>
        <button
          type="button"
          id="eval-tab-achievements"
          role="tab"
          aria-selected={subTab === 'achievements'}
          aria-controls="eval-panel-achievements"
          data-testid="eval-subtab-achievements"
          className="bt-subtab"
          onClick={() => setSubTab('achievements')}
        >
          {t('evaluation.subTabs.achievements')}
        </button>
      </div>

      {subTab === 'performance' ? (
        <div
          id="eval-panel-performance"
          role="tabpanel"
          aria-labelledby="eval-tab-performance"
          className="bt-tab-stack"
          data-testid="eval-performance-panel"
        >
          <div className="bt-card">
            <div className="bt-widget-grid-2x2">
              <div className="bt-widget-cell">
                <span className="bt-widget-cell__label">
                  {t('evaluation.performance.totalWorkouts')}
                </span>
                <strong
                  className="bt-widget-cell__value bt-tabular"
                  data-testid="kpi-total-workouts"
                >
                  {formatNumber(workoutResults.length)}
                </strong>
              </div>
              <div className="bt-widget-cell">
                <span className="bt-widget-cell__label">
                  {t('evaluation.performance.sessionsCompletedLabel')}
                </span>
                <strong
                  className="bt-widget-cell__value bt-tabular"
                  data-testid="kpi-sessions-completed"
                >
                  {formatNumber(completedSessionsCount)}
                </strong>
              </div>
              <div className="bt-widget-cell">
                <span className="bt-widget-cell__label">
                  {t('evaluation.performance.bestScoreLabel')}
                </span>
                <strong
                  className="bt-widget-cell__value bt-tabular"
                  data-testid="kpi-best-score"
                >
                  {bestScore !== null ? formatNumber(bestScore) : t('common.empty')}
                </strong>
              </div>
              <div className="bt-widget-cell">
                <span className="bt-widget-cell__label">
                  {t('evaluation.performance.avgAccuracyLabel')}
                </span>
                <strong
                  className="bt-widget-cell__value bt-tabular"
                  data-testid="kpi-avg-accuracy"
                >
                  {avgAccuracy !== null
                    ? formatPercent(avgAccuracy)
                    : t('common.empty')}
                </strong>
              </div>
            </div>
          </div>

          <DomainChart
            scores={safeScores}
            labels={domainLabels}
            weakestDomain={domainScores?.weakestDomain}
            emptyMessage={t('evaluation.performance.emptyDomains')}
          />

          <DomainEvaluationChart
            domainScores={safeScores}
            ageGroup={profile.ageGroup}
            labels={domainLabels}
            emptyMessage={t('evaluation.performance.emptyDomains')}
          />

          <div className="bt-card" data-testid="eval-score-curve-card">
            <label className="bt-select-field">
              <span className="bt-edit-label">
                {t('evaluation.performance.selectGame')}
              </span>
              <select
                className="bt-select"
                data-testid="eval-game-select"
                value={selectedGroupId}
                onChange={(e) => setSelectedGroupId(Number(e.target.value))}
              >
                {allGames.map((g) => (
                  <option key={g.groupId} value={g.groupId}>
                    {g.title[lang]}
                  </option>
                ))}
              </select>
            </label>

            <LineChart
              points={lineChartPoints}
              title={t('evaluation.performance.scoreCurveTitle')}
              emptyMessage={t('evaluation.performance.emptyChart')}
              valueFormatter={(n) => formatNumber(Math.round(n))}
            />
          </div>

          <WeeklyCalendarView
            weekdayShorts={[]}
            activeDays={weeklyActiveDays}
            todayIndex={todayWeekdayIndex}
            streakDays={streakDays}
            streakLabel={tPlural('streakDay', streakDays)}
          />

          <section className="bt-card" data-testid="eval-cfq-card">
            <h3 className="bt-chart-title">
              {t('evaluation.performance.cfqHistoryTitle')}
            </h3>
            {latestCfq ? (
              <div className="bt-cfq-bars">
                {CFQ_SUBSCALE_IDS.map((subId) => {
                  const val = latestCfq.subscales[subId] ?? 0;
                  const pct = Math.max(0, Math.min(100, (val / 10000) * 100));
                  return (
                    <div key={subId} className="bt-cfq-row">
                      <div className="bt-cfq-row__top">
                        <span>{t(`onboarding.cfq.subscales.${subId}`)}</span>
                        <span className="bt-tabular">
                          {formatNumber(val)} / {formatNumber(10000)}
                        </span>
                      </div>
                      <div
                        className="bt-cfq-bar-track"
                        role="progressbar"
                        aria-label={t(`onboarding.cfq.subscales.${subId}`)}
                        aria-valuemin={0}
                        aria-valuemax={10000}
                        aria-valuenow={Math.max(0, Math.min(10000, Math.round(val)))}
                      >
                        <div
                          className="bt-cfq-bar-fill"
                          style={{
                            width: `${pct.toFixed(2)}%`,
                            backgroundColor: CFQ_COLOR_VAR[subId],
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="bt-empty-state" data-testid="eval-cfq-empty">
                {t('evaluation.performance.noCfqRecorded')}
              </div>
            )}
          </section>
        </div>
      ) : (
        <div
          id="eval-panel-achievements"
          role="tabpanel"
          aria-labelledby="eval-tab-achievements"
          className="bt-tab-stack"
          data-testid="eval-achievements-panel"
        >
          <div className="bt-card">
            <div className="bt-section-header">
              <strong data-testid="achievements-summary">
                {t('evaluation.achievements.summary', {
                  unlocked: formatNumber(achievements.length),
                  total: formatNumber(TRAINING_CONFIG.achievements.length),
                })}
              </strong>
            </div>
            <div className="bt-pill-filter-row" style={{ marginTop: 10 }}>
              {ACHIEVEMENT_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className="bt-filter-chip"
                  data-testid={`achievement-filter-${cat}`}
                  aria-pressed={achCategory === cat}
                  onClick={() => setAchCategory(cat)}
                >
                  {cat === 'all'
                    ? t('extras.catalog.filterAll')
                    : t(`evaluation.achievements.categories.${cat}`)}
                </button>
              ))}
            </div>
          </div>

          <div className="bt-achievements-list">
            {visibleAchievements.map((def) => {
              const unlocked = unlockedById.get(def.id);
              const currentProg = getAchievementProgress(def);
              const pct = Math.max(
                0,
                Math.min(100, (currentProg / Math.max(1, def.targetValue)) * 100),
              );
              const itemTitle = t(`evaluation.achievements.items.${def.id}.title`);
              const itemDesc = t(`evaluation.achievements.items.${def.id}.desc`);

              return (
                <article
                  key={def.id}
                  className="bt-card bt-achievement-card"
                  data-testid={`achievement-card-${def.id}`}
                  data-unlocked={unlocked ? 'true' : 'false'}
                >
                  <div className="bt-section-header">
                    <div>
                      <h3 className="bt-achievement-title">{itemTitle}</h3>
                      <p className="bt-achievement-desc">{itemDesc}</p>
                    </div>
                    <span
                      className={`bt-badge ${
                        unlocked ? 'bt-badge--success' : ''
                      }`}
                    >
                      {unlocked
                        ? t('evaluation.achievements.unlockedBadge')
                        : t('evaluation.achievements.locked')}
                    </span>
                  </div>

                  <div
                    className="bt-cfq-bar-track"
                    role="progressbar"
                    aria-label={itemTitle}
                    aria-valuemin={0}
                    aria-valuemax={Math.max(1, def.targetValue)}
                    aria-valuenow={Math.max(
                      0,
                      Math.min(Math.max(1, def.targetValue), currentProg),
                    )}
                  >
                    <div
                      className="bt-cfq-bar-fill"
                      style={{
                        width: `${pct.toFixed(2)}%`,
                        backgroundColor: unlocked
                          ? 'var(--hud-correct)'
                          : 'var(--color-accent)',
                      }}
                    />
                  </div>

                  <div className="bt-achievement-meta bt-tabular">
                    <span>
                      {t('evaluation.achievements.progressLabel', {
                        current: formatNumber(currentProg),
                        target: formatNumber(def.targetValue),
                      })}
                    </span>
                    {unlocked ? (
                      <span>
                        {t('evaluation.achievements.unlockedOn', {
                          date: new Date(unlocked.unlockedAt).toLocaleDateString(
                            dateLocale,
                          ),
                        })}
                      </span>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
