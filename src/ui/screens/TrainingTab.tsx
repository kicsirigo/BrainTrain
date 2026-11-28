import { useMemo, useState } from 'react';
import { configProvider } from '../../config/configProvider.ts';
import type { DomainId, ExerciseMeta } from '../../config/types.ts';
import { useI18n } from '../../i18n/index.ts';
import { DOMAIN_IDS } from '../../personalization/models.ts';
import {
  BrainLevelBadge,
  CurrentStateWidget,
  DailyBoosterWidget,
  DashboardStoryAnimation,
  SessionProgressFooter,
  type SessionProgressExerciseItem,
} from '../components/index.ts';
import {
  useAppState,
  type LaunchExerciseRequest,
} from '../state/index.ts';

export interface TrainingTabProps {
  onLaunchWorkout?: (req: LaunchExerciseRequest) => void;
  onOpenExtras?: (options?: {
    subTab?: 'lessons' | 'catalog';
    categoryId?: string;
    lessonId?: string;
  }) => void;
  onStartAssessment?: () => void;
  className?: string;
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

export function TrainingTab({
  onLaunchWorkout,
  onOpenExtras,
  onStartAssessment,
  className,
}: TrainingTabProps) {
  const { lang, t, formatNumber } = useI18n();
  const {
    profile,
    activeCycle,
    currentSession,
    currentSessionPlan,
    sessionProgress,
    domainScores,
    completedCyclesCount,
    brainLevel,
    streakDays,
    dailyBoosterLesson,
    dueForCycle2Assessment,
    actions,
  } = useAppState();

  const [busy, setBusy] = useState(false);

  const exerciseItems: SessionProgressExerciseItem[] = useMemo(() => {
    return currentSessionPlan.map((slot) => {
      // eslint-disable-next-line @typescript-eslint/no-use-before-define
      const meta = getMetaSafe(slot.groupId);
      return {
        groupId: slot.groupId,
        name: meta ? meta.title[lang] : `#${slot.groupId}`,
        completed: slot.completed,
        domainId: meta ? getPrimaryDomain(meta) : 1,
      };
    });
  }, [currentSessionPlan, lang]);

  const nextIncompleteSlot = useMemo(
    () => currentSessionPlan.find((s) => !s.completed) ?? null,
    [currentSessionPlan],
  );

  const nextExerciseMeta = useMemo(
    () => (nextIncompleteSlot ? getMetaSafe(nextIncompleteSlot.groupId) : null),
    [nextIncompleteSlot],
  );

  const focusDomainId: DomainId = useMemo(() => {
    if (domainScores?.weakestDomain) {
      return domainScores.weakestDomain;
    }
    let best: DomainId = 1;
    let bestFocus = -1;
    for (const d of DOMAIN_IDS) {
      const v = profile.domainFocus[d] ?? 0;
      if (v > bestFocus) {
        bestFocus = v;
        best = d;
      }
    }
    return best;
  }, [domainScores, profile.domainFocus]);

  const dispatchLaunch = (req: LaunchExerciseRequest) => {
    if (onLaunchWorkout) {
      onLaunchWorkout(req);
    } else {
      actions.launchExercise(req);
    }
  };

  const handleLaunchSlot = (slotIndex: number) => {
    const slot = currentSessionPlan[slotIndex];
    if (!slot) return;
    dispatchLaunch({
      groupId: slot.groupId,
      workoutId: slot.workoutId,
      tier: slot.tier,
      mode: 'normal',
      slotIndex: slot.slotIndex,
      returnTab: 'training',
    });
  };

  const handlePrimaryCta = async () => {
    setBusy(true);
    try {
      if (sessionProgress.isCycleComplete) {
        await actions.advanceSessionOrCycle();
        return;
      }
      if (!currentSession || sessionProgress.isSessionComplete) {
        const nextSess = await actions.startDailySession();
        const firstIncomplete = nextSess?.plannedExercises.find(
          (s) => !s.completed,
        );
        if (firstIncomplete) {
          dispatchLaunch({
            groupId: firstIncomplete.groupId,
            workoutId: firstIncomplete.workoutId,
            tier: firstIncomplete.tier,
            mode: 'normal',
            slotIndex: firstIncomplete.slotIndex,
            returnTab: 'training',
          });
        }
        return;
      }
      if (nextIncompleteSlot) {
        handleLaunchSlot(nextIncompleteSlot.slotIndex);
      }
    } finally {
      setBusy(false);
    }
  };

  const ctaLabel = useMemo(() => {
    if (sessionProgress.isCycleComplete) {
      return t('training.startNewCycle');
    }
    if (!currentSession || sessionProgress.isSessionComplete) {
      return currentSessionPlan.length > 0
        ? t('training.startNextSession')
        : t('training.startSession');
    }
    if (sessionProgress.completedCount > 0) {
      return t('training.continueSession');
    }
    return t('training.startSession');
  }, [
    currentSession,
    currentSessionPlan.length,
    sessionProgress.completedCount,
    sessionProgress.isCycleComplete,
    sessionProgress.isSessionComplete,
    t,
  ]);

  const cycleId = activeCycle?.cycleId ?? 1;
  const sessionIndex = currentSession?.sessionIndex ?? 1;
  const totalSessions = activeCycle?.totalSessions ?? 4;

  return (
    <div
      className={className ? `bt-tab-stack ${className}` : 'bt-tab-stack'}
      data-testid="training-tab"
    >
      <div className="bt-training-hero">
        <BrainLevelBadge
          level={brainLevel}
          subtitle={t('training.cycleLabel', {
            cycle: formatNumber(cycleId),
            session: formatNumber(sessionIndex),
            total: formatNumber(totalSessions),
          })}
          size="md"
        />
      </div>

      {dueForCycle2Assessment ? (
        <div className="bt-notice-banner" data-testid="cycle2-assessment-banner">
          <span>{t('training.cfqDueNotice')}</span>
          {onStartAssessment ? (
            <button
              type="button"
              className="bt-btn-secondary bt-btn-compact"
              onClick={onStartAssessment}
            >
              {t('onboarding.assessment.startStepBtn')}
            </button>
          ) : null}
        </div>
      ) : null}

      {sessionProgress.isCycleComplete ? (
        <div
          className="bt-card bt-cycle-complete-card"
          data-testid="cycle-complete-banner"
        >
          <h3 className="bt-chart-title" style={{ margin: 0 }}>
            {t('training.cycleCompleteTitle')}
          </h3>
          <p style={{ margin: '6px 0 12px', color: 'var(--text-secondary)' }}>
            {t('training.cycleCompleteBody', {
              cycle: formatNumber(cycleId),
            })}
          </p>
          <button
            type="button"
            className="bt-btn-primary"
            disabled={busy}
            data-testid="start-new-cycle-btn"
            onClick={() => void actions.advanceSessionOrCycle()}
          >
            {t('training.startNewCycle')}
          </button>
        </div>
      ) : null}

      <DashboardStoryAnimation
        brainLevel={brainLevel}
        completedCycles={completedCyclesCount}
        sessionCompletedCount={sessionProgress.completedCount}
        sessionTotalCount={sessionProgress.totalCount}
      />

      <CurrentStateWidget
        brainLevel={brainLevel}
        cycleId={cycleId}
        sessionIndex={sessionIndex}
        totalSessions={totalSessions}
        focusDomainId={focusDomainId}
        nextExerciseMeta={nextExerciseMeta}
        nextExerciseTier={nextIncompleteSlot?.tier ?? 'medium'}
        streakDays={streakDays}
        allDoneToday={
          currentSessionPlan.length > 0 && sessionProgress.isSessionComplete
        }
        onSelectNext={
          nextIncompleteSlot
            ? () => handleLaunchSlot(nextIncompleteSlot.slotIndex)
            : undefined
        }
      />

      <DailyBoosterWidget
        category={dailyBoosterLesson.category}
        lesson={dailyBoosterLesson.lesson}
        completed={dailyBoosterLesson.completedToday}
        onMarkComplete={() =>
          actions.markDailyBoosterComplete(dailyBoosterLesson.dateKey)
        }
        onOpenLesson={(categoryId, lessonId) =>
          onOpenExtras?.({ subTab: 'lessons', categoryId, lessonId })
        }
      />

      <SessionProgressFooter
        completedCount={sessionProgress.completedCount}
        totalCount={sessionProgress.totalCount}
        exercises={exerciseItems}
        ctaLabel={ctaLabel}
        disabled={busy}
        onSelectExercise={handleLaunchSlot}
        onAction={() => void handlePrimaryCta()}
      />

      {onOpenExtras ? (
        <button
          type="button"
          className="bt-btn-secondary"
          data-testid="training-free-play-btn"
          onClick={() => onOpenExtras({ subTab: 'catalog' })}
        >
          {t('training.freePlayShortcut')}
        </button>
      ) : null}
    </div>
  );
}

function getMetaSafe(groupId: number): ExerciseMeta | null {
  try {
    return configProvider.getExerciseMeta(groupId);
  } catch {
    return null;
  }
}
