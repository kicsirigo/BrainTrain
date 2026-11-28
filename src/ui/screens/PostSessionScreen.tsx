import { useMemo, useState } from 'react';
import { configProvider } from '../../config/configProvider.ts';
import type { ExerciseMeta } from '../../config/types.ts';
import { useI18n } from '../../i18n/index.ts';
import type { WorkoutResult } from '../../persistence/types.ts';
import { BrainLevelBadge, FireworksPortrait } from '../components/index.ts';
import { useAppState } from '../state/index.ts';

export interface PostSessionScreenProps {
  onComplete: () => void;
  className?: string;
}

function getMetaSafe(groupId: number): ExerciseMeta | null {
  try {
    return configProvider.getExerciseMeta(groupId);
  } catch {
    return null;
  }
}

export function PostSessionScreen({
  onComplete,
  className,
}: PostSessionScreenProps) {
  const { lang, t, formatNumber, formatPercent } = useI18n();
  const {
    activeCycle,
    currentSession,
    currentSessionPlan,
    sessionProgress,
    workoutResults,
    brainLevel,
    actions,
  } = useAppState();
  const [finishing, setFinishing] = useState(false);

  const sessionResults = useMemo<WorkoutResult[]>(() => {
    const slotResultIds = new Set(
      currentSessionPlan
        .map((s) => s.workoutResultId)
        .filter((id): id is string => Boolean(id)),
    );
    if (slotResultIds.size > 0) {
      return workoutResults.filter((r) => slotResultIds.has(r.id));
    }
    if (activeCycle && currentSession) {
      return workoutResults.filter(
        (r) =>
          r.cycleId === activeCycle.cycleId &&
          r.sessionIndex === currentSession.sessionIndex &&
          r.mode !== 'practice',
      );
    }
    return [];
  }, [activeCycle, currentSession, currentSessionPlan, workoutResults]);

  const summaryStats = useMemo(() => {
    const totalScore = sessionResults.reduce((acc, r) => acc + r.score, 0);
    const avgAccuracy =
      sessionResults.length > 0
        ? sessionResults.reduce((acc, r) => acc + r.accuracy, 0) /
          sessionResults.length
        : 0;
    const completedCount =
      sessionResults.length > 0
        ? sessionResults.length
        : sessionProgress.completedCount;

    return {
      totalScore,
      avgAccuracy,
      completedCount,
    };
  }, [sessionProgress.completedCount, sessionResults]);

  const awards = useMemo(() => {
    if (sessionResults.length === 0) {
      return null;
    }

    let bestAcc = sessionResults[0];
    for (const r of sessionResults) {
      if (r.accuracy > bestAcc.accuracy) {
        bestAcc = r;
      }
    }

    const withRt = sessionResults.filter((r) => r.avgReactionMs > 0);
    let fastestRt = withRt[0] ?? sessionResults[0];
    for (const r of withRt) {
      if (r.avgReactionMs < fastestRt.avgReactionMs) {
        fastestRt = r;
      }
    }

    const sessionResultIds = new Set(sessionResults.map((r) => r.id));
    let mostImproved = sessionResults[0];
    let bestGain = Number.NEGATIVE_INFINITY;
    for (const r of sessionResults) {
      const priorScores = workoutResults
        .filter(
          (w) =>
            w.groupId === r.groupId &&
            w.mode !== 'practice' &&
            !sessionResultIds.has(w.id) &&
            w.completedAt < r.completedAt,
        )
        .map((w) => w.score);
      const gain =
        priorScores.length > 0
          ? r.score - Math.max(...priorScores)
          : r.reachedDifficulty - r.startDifficulty;
      if (gain > bestGain) {
        bestGain = gain;
        mostImproved = r;
      }
    }

    return {
      bestAcc,
      mostImproved,
      fastestRt,
    };
  }, [sessionResults, workoutResults]);

  const handleFinish = async () => {
    setFinishing(true);
    try {
      if (sessionProgress.isCycleComplete) {
        await actions.advanceSessionOrCycle();
      }
      onComplete();
    } finally {
      setFinishing(false);
    }
  };

  const currentCycleId = activeCycle?.cycleId ?? 1;

  return (
    <div
      className={className ? `bt-post-screen ${className}` : 'bt-post-screen'}
      data-testid="post-session-screen"
    >
      <FireworksPortrait variant="session" />

      <header className="bt-card bt-onboarding-step">
        <h1 className="bt-tab-title" style={{ margin: 0 }} data-testid="post-session-title">
          {t('workout.postSession.title')}
        </h1>
        <p className="bt-tab-subtitle" style={{ margin: 0 }}>
          {t('workout.postSession.subtitle')}
        </p>

        <div style={{ marginTop: 8 }}>
          <BrainLevelBadge
            level={brainLevel}
            label={t('workout.postSession.brainLevelTitle')}
            size="lg"
          />
        </div>
      </header>

      {sessionProgress.isCycleComplete ? (
        <section
          className="bt-card bt-onboarding-step"
          data-testid="post-session-cycle-complete"
        >
          <div className="bt-notice-banner bt-notice-banner--success">
            {t('workout.postSession.cycleCompleteBanner', {
              cycle: formatNumber(currentCycleId),
            })}
          </div>
          {currentCycleId + 1 >= 2 ? (
            <div className="bt-notice-banner" data-testid="post-session-cfq-notice">
              {t('workout.postSession.cfqNextBanner')}
            </div>
          ) : null}
        </section>
      ) : null}

      <section className="bt-card bt-onboarding-step" data-testid="post-session-summary">
        <h3 className="bt-chart-title" style={{ margin: 0 }}>
          {t('workout.postSession.sessionSummaryTitle')}
        </h3>
        <div className="bt-kpi-grid">
          <div className="bt-hud-metric">
            <span className="bt-hud-metric__label">
              {t('workout.postSession.totalScoreLabel')}
            </span>
            <span className="bt-hud-metric__value bt-tabular">
              {formatNumber(summaryStats.totalScore)}
            </span>
          </div>
          <div className="bt-hud-metric">
            <span className="bt-hud-metric__label">
              {t('workout.postSession.avgAccuracyLabel')}
            </span>
            <span className="bt-hud-metric__value bt-tabular">
              {formatPercent(summaryStats.avgAccuracy)}
            </span>
          </div>
          <div className="bt-hud-metric">
            <span className="bt-hud-metric__label">
              {t('workout.postSession.exercisesCompletedLabel')}
            </span>
            <span className="bt-hud-metric__value bt-tabular">
              {formatNumber(summaryStats.completedCount)}
            </span>
          </div>
        </div>
      </section>

      {awards ? (
        <section className="bt-card bt-onboarding-step" data-testid="post-session-awards">
          <h3 className="bt-chart-title" style={{ margin: 0 }}>
            {t('workout.postSession.awardsTitle')}
          </h3>
          <div className="bt-awards-grid">
            <div className="bt-award-card" data-testid="award-best-accuracy">
              <div>
                <div className="bt-edit-label">
                  {t('workout.postSession.bestAccuracy')}
                </div>
                <strong>
                  {getMetaSafe(awards.bestAcc.groupId)?.title[lang] ??
                    `#${awards.bestAcc.groupId}`}
                </strong>
              </div>
              <span className="bt-badge bt-badge--accent bt-tabular">
                {formatPercent(awards.bestAcc.accuracy)}
              </span>
            </div>

            <div className="bt-award-card" data-testid="award-most-improved">
              <div>
                <div className="bt-edit-label">
                  {t('workout.postSession.mostImproved')}
                </div>
                <strong>
                  {getMetaSafe(awards.mostImproved.groupId)?.title[lang] ??
                    `#${awards.mostImproved.groupId}`}
                </strong>
              </div>
              <span className="bt-badge bt-tabular">
                {formatNumber(awards.mostImproved.score)}
              </span>
            </div>

            <div className="bt-award-card" data-testid="award-best-rt">
              <div>
                <div className="bt-edit-label">
                  {t('workout.postSession.bestReactionTime')}
                </div>
                <strong>
                  {getMetaSafe(awards.fastestRt.groupId)?.title[lang] ??
                    `#${awards.fastestRt.groupId}`}
                </strong>
              </div>
              <span className="bt-badge bt-tabular">
                {t('time.msShort', {
                  ms: formatNumber(Math.round(awards.fastestRt.avgReactionMs)),
                })}
              </span>
            </div>
          </div>
        </section>
      ) : null}

      <button
        type="button"
        className="bt-btn-primary"
        disabled={finishing}
        data-testid="post-session-done-btn"
        onClick={() => void handleFinish()}
      >
        {finishing ? t('common.loading') : t('workout.postSession.backToDashboard')}
      </button>
    </div>
  );
}
