import { useEffect, useMemo, useRef, useState } from 'react';
import { configProvider } from '../../config/configProvider.ts';
import type { DomainId, ExerciseMeta } from '../../config/types.ts';
import type { ExerciseRunResult } from '../../engine/types.ts';
import { useI18n } from '../../i18n/index.ts';
import type { PostWorkoutAdaptationSummary } from '../../personalization/models.ts';
import { DOMAIN_IDS } from '../../personalization/models.ts';
import {
  ChallengeFeedbackCard,
  FireworksPortrait,
  ReviewWorkoutCard,
  ScoreSpeedometer,
  SessionProgressFooter,
  WeeklyCalendarView,
  type ChallengeRating,
  type SessionProgressExerciseItem,
} from '../components/index.ts';
import { useAppState, type LaunchExerciseRequest } from '../state/index.ts';
import { computeAgePercentile, runResultToWorkoutResult } from './workoutUtils.ts';

export interface PostWorkoutScreenProps {
  launch: LaunchExerciseRequest;
  runResult: ExerciseRunResult;
  onNextExercise: () => void;
  onFinishSession: () => void;
  onBackToShell: () => void;
  className?: string;
}

interface PostSaveState {
  workoutResultId: string;
  summary: PostWorkoutAdaptationSummary;
  isNewPersonalBest: boolean;
  preUnlockedIds: Set<string>;
}

function getPrimaryDomain(meta: ExerciseMeta): DomainId {
  let best: DomainId = 1;
  let bestWeight = -1;
  for (const d of DOMAIN_IDS) {
    const w = meta.domainWeights[d] ?? 0;
    if (w > bestWeight) {
      bestWeight = w;
      best = d;
    }
  }
  return best;
}

function getMetaSafe(groupId: number): ExerciseMeta | null {
  try {
    return configProvider.getExerciseMeta(groupId);
  } catch {
    return null;
  }
}

export function PostWorkoutScreen({
  launch,
  runResult,
  onNextExercise,
  onFinishSession,
  onBackToShell,
  className,
}: PostWorkoutScreenProps) {
  const {
    lang,
    t,
    tPlural,
    formatNumber,
    formatPercent,
    getWeekdayShorts,
  } = useI18n();
  const {
    isLoading,
    profile,
    activeCycle,
    currentSession,
    currentSessionPlan,
    sessionProgress,
    workoutResults,
    exerciseStatsMap,
    achievements,
    streakDays,
    weeklyActiveDays,
    todayWeekdayIndex,
    lastAutoTierSwitch,
    actions,
  } = useAppState();

  const savedRunRef = useRef<ExerciseRunResult | null>(null);
  const isMountedRef = useRef<boolean>(true);
  const pendingFeedbackRef = useRef<ChallengeRating | null>(null);
  const [saveState, setSaveState] = useState<PostSaveState | null>(null);
  const [selectedFeedback, setSelectedFeedback] =
    useState<ChallengeRating | null>(null);
  const [feedbackSaved, setFeedbackSaved] = useState(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (isLoading || savedRunRef.current === runResult) {
      return;
    }
    savedRunRef.current = runResult;

    const preBestScore = exerciseStatsMap[runResult.groupId]?.bestScore ?? 0;
    const preUnlockedIds = new Set(
      achievements.filter((a) => a.unlockedAt > 0).map((a) => a.id),
    );
    const converted = runResultToWorkoutResult(
      runResult,
      profile.ageGroup,
      configProvider,
      {
        cycleId: activeCycle?.cycleId,
        sessionIndex: currentSession?.sessionIndex,
      },
    );

    setSelectedFeedback(null);
    setFeedbackSaved(false);
    setSaveState(null);
    pendingFeedbackRef.current = null;

    void actions
      .recordWorkoutCompletion(converted, {
        slotIndex: launch.slotIndex,
        maxMultiplier: runResult.maxMultiplierReached,
      })
      .then(async (summary) => {
        if (!isMountedRef.current) {
          return;
        }
        const isScored =
          runResult.mode !== 'practice' && runResult.mode !== 'assessment';
        setSaveState({
          workoutResultId: converted.id,
          summary,
          isNewPersonalBest:
            isScored && runResult.score > 0 && runResult.score > preBestScore,
          preUnlockedIds,
        });
        if (pendingFeedbackRef.current !== null) {
          const rating = pendingFeedbackRef.current;
          pendingFeedbackRef.current = null;
          await actions.saveChallengeFeedback(converted.id, rating);
          if (isMountedRef.current) {
            setFeedbackSaved(true);
          }
        }
      });
  }, [
    achievements,
    actions,
    activeCycle?.cycleId,
    currentSession?.sessionIndex,
    exerciseStatsMap,
    isLoading,
    launch.slotIndex,
    profile.ageGroup,
    runResult,
  ]);

  const isPractice = runResult.mode === 'practice';
  const meta = useMemo(() => getMetaSafe(runResult.groupId), [runResult.groupId]);
  const stats = exerciseStatsMap[runResult.groupId];

  const goalScore = useMemo(() => {
    const recent = stats?.recentScores ?? [];
    if (recent.length > 0) {
      return Math.max(...recent);
    }
    try {
      const hist = configProvider.getHistogram(
        runResult.workoutId,
        profile.ageGroup,
      );
      return Math.round(hist.thresholdResult * 0.1);
    } catch {
      return Math.max(100, runResult.score);
    }
  }, [profile.ageGroup, runResult.score, runResult.workoutId, stats?.recentScores]);

  const agePercentile = useMemo(
    () =>
      computeAgePercentile(
        runResult.score,
        runResult.workoutId,
        runResult.groupId,
        profile.ageGroup,
        configProvider,
      ),
    [profile.ageGroup, runResult.groupId, runResult.score, runResult.workoutId],
  );

  const highscores = useMemo(
    () =>
      workoutResults
        .filter(
          (w) => w.groupId === runResult.groupId && w.mode !== 'practice',
        )
        .sort((a, b) => b.score - a.score)
        .slice(0, 5),
    [runResult.groupId, workoutResults],
  );

  const newlyUnlockedBadges = useMemo(() => {
    if (!saveState) {
      return [];
    }
    return achievements.filter(
      (a) => a.unlockedAt > 0 && !saveState.preUnlockedIds.has(a.id),
    );
  }, [achievements, saveState]);

  const sessionExercises: SessionProgressExerciseItem[] = useMemo(
    () =>
      currentSessionPlan.map((slot) => {
        const slotMeta = getMetaSafe(slot.groupId);
        return {
          groupId: slot.groupId,
          name: slotMeta ? slotMeta.title[lang] : `#${slot.groupId}`,
          completed: slot.completed,
          domainId: slotMeta ? getPrimaryDomain(slotMeta) : 1,
        };
      }),
    [currentSessionPlan, lang],
  );

  const titleText =
    runResult.mode === 'practice'
      ? t('workout.post.practiceTitle')
      : runResult.mode === 'survivor'
        ? t('workout.post.survivorTitle')
        : runResult.mode === 'assessment'
          ? t('workout.post.assessmentTitle')
          : t('workout.post.title');

  const handleSelectFeedback = async (rating: ChallengeRating) => {
    setSelectedFeedback(rating);
    if (!saveState) {
      pendingFeedbackRef.current = rating;
      return;
    }
    await actions.saveChallengeFeedback(saveState.workoutResultId, rating);
    if (isMountedRef.current) {
      setFeedbackSaved(true);
    }
  };

  const hasSessionFooter =
    launch.slotIndex !== undefined &&
    currentSessionPlan.length > 0 &&
    !isPractice;

  return (
    <div
      className={className ? `bt-post-screen ${className}` : 'bt-post-screen'}
      data-testid="post-workout-screen"
      data-mode={runResult.mode}
    >
      {!isPractice ? (
        <FireworksPortrait
          variant={
            runResult.mode === 'survivor'
              ? 'survivor'
              : runResult.mode === 'assessment'
                ? 'assessment'
                : 'normal'
          }
        />
      ) : null}

      <header className="bt-card bt-onboarding-step">
        <div className="bt-section-header">
          <div>
            <h1 className="bt-tab-title" style={{ margin: 0 }} data-testid="post-workout-title">
              {titleText}
            </h1>
            {meta ? (
              <p className="bt-tab-subtitle" style={{ margin: '4px 0 0' }}>
                {meta.title[lang]}
              </p>
            ) : null}
          </div>
          {isPractice ? (
            <span className="bt-badge bt-badge--accent" data-testid="post-practice-badge">
              {t('workout.hud.practiceBadge')}
            </span>
          ) : saveState?.isNewPersonalBest ? (
            <span className="bt-badge bt-badge--accent" data-testid="post-new-best-badge">
              {t('workout.post.newPersonalBest')}
            </span>
          ) : null}
        </div>
      </header>

      {!isPractice ? (
        <ReviewWorkoutCard
          groupId={runResult.groupId}
          tierEvaluation={saveState?.summary.tierEvaluation ?? null}
          autoSwitchInfo={lastAutoTierSwitch}
          pendingFollowup={stats?.pendingFollowup ?? null}
          onAcceptTierSwitch={async (gid) => {
            await actions.applyTierSwitch(gid, true);
          }}
          onKeepTier={async (gid) => {
            await actions.applyTierSwitch(gid, false);
          }}
          onUndoTierSwitch={async (gid) => {
            await actions.undoLastTierSwitch(gid);
          }}
          onDismissFollowup={async (gid) => {
            await actions.applyTierSwitch(gid, false);
          }}
        />
      ) : null}

      {!isPractice ? (
        <ChallengeFeedbackCard
          selectedRating={selectedFeedback}
          saved={feedbackSaved}
          onSelect={handleSelectFeedback}
        />
      ) : null}

      {!isPractice ? (
        <ScoreSpeedometer
          score={runResult.score}
          goal={goalScore}
          scoreLabel={t('workout.post.scoreLabel')}
          goalLabel={t('workout.post.goalLabel')}
          title={t('workout.post.scoreSpeedometerTitle')}
          goalReachedLabel={t('workout.post.goalReached')}
        />
      ) : null}

      <section className="bt-kpi-grid" data-testid="post-kpi-grid">
        <div className="bt-card" data-testid="post-kpi-accuracy">
          <span className="bt-edit-label">{t('workout.post.accuracyLabel')}</span>
          <div className="bt-tabular" style={{ fontSize: '1.25rem', fontWeight: 700, marginTop: 4 }}>
            {formatPercent(runResult.accuracy)}
          </div>
        </div>

        <div className="bt-card" data-testid="post-kpi-rt">
          <span className="bt-edit-label">{t('workout.post.reactionTimeLabel')}</span>
          <div className="bt-tabular" style={{ fontSize: '1.25rem', fontWeight: 700, marginTop: 4 }}>
            {t('time.msShort', {
              ms: formatNumber(Math.round(runResult.avgReactionMs)),
            })}
          </div>
        </div>

        <div className="bt-card" data-testid="post-kpi-level">
          <span className="bt-edit-label">{t('workout.post.reachedLevelLabel')}</span>
          <div className="bt-tabular" style={{ fontSize: '1.25rem', fontWeight: 700, marginTop: 4 }}>
            {formatNumber(runResult.reachedDifficulty)}
          </div>
        </div>

        <div className="bt-card" data-testid="post-kpi-rounds">
          <span className="bt-edit-label">{t('common.done')}</span>
          <div className="bt-tabular" style={{ fontSize: '0.92rem', fontWeight: 700, marginTop: 6 }}>
            {t('workout.post.correctRoundsLabel', {
              correct: formatNumber(runResult.correctRounds),
              total: formatNumber(runResult.totalRounds),
            })}
          </div>
        </div>
      </section>

      {!isPractice ? (
        <section className="bt-card bt-onboarding-step" data-testid="post-highscores-card">
          <div className="bt-section-header">
            <h3 className="bt-chart-title" style={{ margin: 0 }}>
              {t('workout.post.highscoresTitle')}
            </h3>
            <span className="bt-badge bt-tabular" data-testid="post-age-percentile">
              {t('workout.post.agePercentileLabel', {
                pct: formatNumber(agePercentile),
              })}
            </span>
          </div>

          {highscores.length === 0 ? (
            <p className="bt-edit-helper" style={{ margin: 0 }}>
              {t('workout.post.noHighscoresYet')}
            </p>
          ) : (
            <ol className="bt-highscore-list">
              {highscores.map((entry, idx) => (
                <li key={entry.id} className="bt-highscore-row">
                  <span className="bt-tabular">
                    #{formatNumber(idx + 1)} · {t(`training.tiers.${entry.tier}`)}
                  </span>
                  <strong className="bt-tabular">
                    {formatNumber(entry.score)} ({formatPercent(entry.accuracy)})
                  </strong>
                </li>
              ))}
            </ol>
          )}
        </section>
      ) : null}

      <WeeklyCalendarView
        weekdayShorts={getWeekdayShorts()}
        activeDays={weeklyActiveDays}
        todayIndex={todayWeekdayIndex}
        streakDays={streakDays}
        streakLabel={t('evaluation.performance.streakLabel', {
          count: formatNumber(streakDays),
          unit: tPlural('streakDay', streakDays),
        })}
      />

      {newlyUnlockedBadges.length > 0 ? (
        <section className="bt-card bt-onboarding-step" data-testid="post-unlocked-badges">
          <h3 className="bt-chart-title" style={{ margin: 0 }}>
            {t('workout.post.unlockedBadgesTitle')}
          </h3>
          <div className="bt-pre-badges">
            {newlyUnlockedBadges.map((badge) => (
              <span key={badge.id} className="bt-badge bt-badge--accent">
                {t(`evaluation.achievements.items.${badge.id}.title`)}
              </span>
            ))}
          </div>
        </section>
      ) : null}

      {hasSessionFooter ? (
        <SessionProgressFooter
          completedCount={sessionProgress.completedCount}
          totalCount={sessionProgress.totalCount}
          exercises={sessionExercises}
          ctaLabel={
            sessionProgress.isSessionComplete
              ? t('workout.post.finishSessionBtn')
              : t('workout.post.nextExerciseBtn')
          }
          onAction={
            sessionProgress.isSessionComplete ? onFinishSession : onNextExercise
          }
        />
      ) : (
        <button
          type="button"
          className="bt-btn-primary"
          data-testid="post-back-to-shell-btn"
          onClick={onBackToShell}
        >
          {t('workout.postSession.backToDashboard')}
        </button>
      )}
    </div>
  );
}
