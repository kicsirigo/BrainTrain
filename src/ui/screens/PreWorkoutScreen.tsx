import { useEffect, useMemo, useState } from 'react';
import { configProvider } from '../../config/configProvider.ts';
import type { DomainId, Tier } from '../../config/types.ts';
import type { ExerciseMode } from '../../engine/types.ts';
import { exerciseRegistry } from '../../games/registry.ts';
import { useI18n } from '../../i18n/index.ts';
import {
  computeGoal,
  computeStartDifficulty,
} from '../../personalization/adaptationService.ts';
import { DOMAIN_IDS } from '../../personalization/models.ts';
import {
  GradientSeekBar,
  Modal,
  WorkoutSuccessPredictor,
} from '../components/index.ts';
import { useAppState, type LaunchExerciseRequest } from '../state/index.ts';

export interface PreWorkoutScreenProps {
  launch: LaunchExerciseRequest;
  onStart: (opts: {
    startDifficulty: number;
    goalScore: number;
    mode: ExerciseMode;
  }) => void;
  onBack: () => void;
  className?: string;
}

const DOMAIN_COLOR_VAR: Record<DomainId, string> = {
  1: 'var(--domain-speed)',
  2: 'var(--domain-reasoning)',
  3: 'var(--domain-attention)',
  4: 'var(--domain-memory)',
};

export function PreWorkoutScreen({
  launch,
  onStart,
  onBack,
  className,
}: PreWorkoutScreenProps) {
  const { lang, t, formatNumber, formatDuration } = useI18n();
  const { profile, exerciseStatsMap, actions } = useAppState();

  const meta = useMemo(
    () => configProvider.getExerciseMeta(launch.groupId),
    [launch.groupId],
  );
  const stats = exerciseStatsMap[launch.groupId];

  const resolvedTier: Tier | 'assessment' =
    launch.tier === 'assessment' || launch.mode === 'assessment'
      ? 'assessment'
      : (launch.tier ?? stats?.currentTier ?? 'medium');

  const baseConfig = useMemo(
    () =>
      configProvider.getExerciseConfig(
        launch.groupId,
        resolvedTier,
        resolvedTier === 'assessment' ? launch.workoutId : undefined,
      ),
    [launch.groupId, launch.workoutId, resolvedTier],
  );

  const hist = useMemo(() => {
    try {
      return configProvider.getHistogram(
        baseConfig.workoutId,
        profile.ageGroup,
      );
    } catch {
      return configProvider.getHistogram(launch.groupId, profile.ageGroup);
    }
  }, [baseConfig.workoutId, launch.groupId, profile.ageGroup]);

  const decayComputation = useMemo(() => {
    if (!stats) {
      return {
        defaultDifficulty: baseConfig.defaultStartD,
        decayed: false,
      };
    }
    const daysSincePlay =
      stats.lastPlayedAt && stats.lastPlayedAt > 0
        ? Math.max(0, Math.floor((Date.now() - stats.lastPlayedAt) / 86_400_000))
        : 0;
    const computed = computeStartDifficulty(
      stats.lastCurrentDifficulty,
      stats.reachedDifficulty,
      daysSincePlay,
    );
    const clamped = Math.max(
      baseConfig.minD,
      Math.min(baseConfig.maxD, computed),
    );
    return {
      defaultDifficulty: clamped,
      decayed:
        daysSincePlay >= 1 &&
        clamped < Math.min(baseConfig.maxD, stats.lastCurrentDifficulty),
    };
  }, [baseConfig.defaultStartD, baseConfig.maxD, baseConfig.minD, stats]);

  const goalScore = useMemo(
    () => computeGoal(stats?.recentScores ?? [], hist.thresholdResult),
    [hist.thresholdResult, stats?.recentScores],
  );

  const [startDifficulty, setStartDifficulty] = useState<number>(
    decayComputation.defaultDifficulty,
  );
  const [practiceMode, setPracticeMode] = useState<boolean>(
    launch.mode === 'practice',
  );
  const [swapModalOpen, setSwapModalOpen] = useState(false);
  const [swapping, setSwapping] = useState(false);

  useEffect(() => {
    setStartDifficulty(decayComputation.defaultDifficulty);
  }, [decayComputation.defaultDifficulty]);

  useEffect(() => {
    setPracticeMode(launch.mode === 'practice');
  }, [launch.groupId, launch.mode, launch.tier, launch.workoutId]);

  const isAssessment =
    launch.mode === 'assessment' || resolvedTier === 'assessment';
  const effectiveMode: ExerciseMode = practiceMode
    ? 'practice'
    : (launch.mode ?? (isAssessment ? 'assessment' : 'normal'));
  const canSwap = launch.slotIndex !== undefined && !isAssessment;

  const swapCandidates = useMemo(
    () =>
      exerciseRegistry
        .getByFilter(profile)
        .filter((item) => item.groupId !== launch.groupId),
    [launch.groupId, profile],
  );

  const weightedDomains = useMemo(
    () =>
      DOMAIN_IDS.map((d) => ({
        domainId: d,
        weight: meta.domainWeights[d] ?? 0,
      })).filter((item) => item.weight > 0),
    [meta.domainWeights],
  );

  const handleChooseSwap = async (chosenGroupId: number) => {
    if (launch.slotIndex === undefined) {
      return;
    }
    setSwapping(true);
    try {
      const updatedSession = await actions.swapExercise(
        launch.slotIndex,
        chosenGroupId,
      );
      const nextSlot = updatedSession?.plannedExercises[launch.slotIndex];
      if (nextSlot) {
        actions.launchExercise({
          ...launch,
          groupId: nextSlot.groupId,
          workoutId: nextSlot.workoutId,
          tier: nextSlot.tier,
        });
      }
      setSwapModalOpen(false);
    } finally {
      setSwapping(false);
    }
  };

  return (
    <div
      className={className ? `bt-pre-screen ${className}` : 'bt-pre-screen'}
      data-testid="pre-workout-screen"
    >
      <div className="bt-section-header">
        <button
          type="button"
          className="bt-btn-secondary bt-btn-compact"
          data-testid="pre-back-btn"
          onClick={onBack}
        >
          {t('common.back')}
        </button>
        <div className="bt-pre-badges">
          <span className="bt-badge bt-badge--accent" data-testid="pre-tier-badge">
            {t('workout.pre.tierLabel', {
              tier: t(`training.tiers.${resolvedTier}`),
            })}
          </span>
          <span className="bt-badge bt-tabular" data-testid="pre-duration-badge">
            {t('workout.pre.durationLabel', {
              duration:
                baseConfig.durationSec > 0
                  ? formatDuration(baseConfig.durationSec)
                  : t('workout.pre.untimedLabel'),
            })}
          </span>
        </div>
      </div>

      <section className="bt-card bt-pre-header">
        <h1 className="bt-tab-title" style={{ margin: 0 }} data-testid="pre-game-title">
          {meta.title[lang]}
        </h1>
        <p className="bt-tab-subtitle" style={{ margin: 0 }}>
          {meta.shortDescription[lang]}
        </p>

        <div className="bt-pre-domains" aria-label={t('workout.pre.domainBreakdown')}>
          {weightedDomains.map((item) => (
            <span key={item.domainId} className="bt-badge">
              <span
                className="bt-domain-dot"
                style={{ backgroundColor: DOMAIN_COLOR_VAR[item.domainId] }}
                aria-hidden="true"
              />
              <span>
                {t(`training.domains.${item.domainId}`)} {formatNumber(item.weight)}%
              </span>
            </span>
          ))}
        </div>

        <div style={{ marginTop: 6 }}>
          <strong style={{ fontSize: '0.82rem' }}>
            {t('workout.pre.instructionsTitle')}
          </strong>
          <p style={{ margin: '4px 0 0', fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
            {t(`games.${meta.id}.instructions`)}
          </p>
        </div>
      </section>

      <section className="bt-card bt-onboarding-step">
        <GradientSeekBar
          min={baseConfig.minD}
          max={baseConfig.maxD}
          value={startDifficulty}
          onChange={setStartDifficulty}
          label={t('workout.pre.difficultySlider')}
          disabled={isAssessment}
        />

        {decayComputation.decayed ? (
          <div
            className="bt-notice-banner bt-notice-banner--warn"
            data-testid="inactivity-decay-notice"
          >
            {t('workout.pre.inactivityDecayNotice', {
              level: formatNumber(decayComputation.defaultDifficulty),
            })}
          </div>
        ) : null}

        {startDifficulty > baseConfig.minD && !practiceMode && !isAssessment ? (
          <p className="bt-edit-helper" style={{ margin: 0 }} data-testid="starting-bonus-hint">
            {t('workout.pre.startingBonusHint')}
          </p>
        ) : null}

        <WorkoutSuccessPredictor
          accuracyThresholds={meta.accuracyThresholds}
          startDifficulty={startDifficulty}
          minD={baseConfig.minD}
          maxD={baseConfig.maxD}
          historicalBestAccuracy={stats?.bestAccuracy}
        />

        {!practiceMode ? (
          <div className="bt-section-header" data-testid="pre-personal-goal">
            <span className="bt-edit-label">{t('workout.pre.personalGoal')}</span>
            <strong className="bt-tabular">{formatNumber(goalScore)}</strong>
          </div>
        ) : null}
      </section>

      <section className="bt-card bt-onboarding-step">
        <div className="bt-switch-row">
          <div className="bt-switch-row__text">
            <strong>{t('workout.pre.practiceToggle')}</strong>
            <span>{t('workout.pre.practiceHint')}</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={practiceMode}
            aria-label={t('workout.pre.practiceToggle')}
            data-testid="pre-practice-toggle"
            className="bt-switch-btn"
            disabled={isAssessment}
            onClick={() => setPracticeMode((prev) => !prev)}
          >
            {practiceMode ? t('common.on') : t('common.off')}
          </button>
        </div>

        <div className="bt-pre-actions">
          {canSwap ? (
            <button
              type="button"
              className="bt-btn-secondary"
              data-testid="pre-swap-btn"
              onClick={() => setSwapModalOpen(true)}
            >
              {t('workout.pre.swapBtn')}
            </button>
          ) : null}

          <button
            type="button"
            className="bt-btn-primary"
            data-testid="pre-start-btn"
            onClick={() =>
              onStart({
                startDifficulty,
                goalScore: practiceMode ? 0 : goalScore,
                mode: effectiveMode,
              })
            }
          >
            {t('workout.pre.startBtn')}
          </button>
        </div>
      </section>

      <Modal
        open={swapModalOpen}
        title={t('workout.pre.swapModalTitle')}
        onClose={() => setSwapModalOpen(false)}
        closeLabel={t('common.close')}
      >
        {swapCandidates.length === 0 ? (
          <p data-testid="swap-modal-empty">{t('workout.pre.swapModalEmpty')}</p>
        ) : (
          <div className="bt-onboarding-step" data-testid="swap-candidate-list">
            {swapCandidates.map((candidate) => (
              <button
                key={candidate.groupId}
                type="button"
                className="bt-btn-secondary"
                style={{ justifyContent: 'space-between' }}
                disabled={swapping}
                data-testid={`swap-option-${candidate.groupId}`}
                onClick={() => void handleChooseSwap(candidate.groupId)}
              >
                <span>{candidate.title[lang]}</span>
                <span style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                  {candidate.shortDescription[lang]}
                </span>
              </button>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
