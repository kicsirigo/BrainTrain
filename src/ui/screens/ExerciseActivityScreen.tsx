import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { configProvider } from '../../config/configProvider.ts';
import type { Tier } from '../../config/types.ts';
import { CanvasHost } from '../../engine/canvasHost.tsx';
import { SoundService } from '../../engine/soundService.ts';
import type {
  AudioCueEvent,
  ExerciseHost,
  ExerciseLaunchOptions,
  ExerciseMode,
  ExerciseRunResult,
  HudSnapshot,
} from '../../engine/types.ts';
import { exerciseRegistry } from '../../games/registry.ts';
import { useI18n } from '../../i18n/index.ts';
import type { ExerciseTier } from '../../persistence/types.ts';
import { Modal } from '../components/index.ts';
import { useAppState } from '../state/index.ts';

export interface ExerciseActivityScreenProps {
  mode?: ExerciseMode | 'assessment';
  workoutId?: number;
  groupId: number;
  tier?: ExerciseTier | 'assessment';
  startDifficulty?: number;
  goalScore?: number;
  skipCountdown?: boolean;
  onComplete: (result: ExerciseRunResult) => void;
  onAbort: () => void;
  className?: string;
}

type CountdownPhase = '3' | '2' | '1' | 'go' | 'done';
type ActiveModal = null | 'tutorial' | 'help' | 'pause' | 'quit';

interface FallbackSpeechCue {
  id: number;
  digit?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  text?: string;
}

export function ExerciseActivityScreen({
  mode,
  workoutId,
  groupId,
  tier,
  startDifficulty,
  goalScore,
  skipCountdown = false,
  onComplete,
  onAbort,
  className,
}: ExerciseActivityScreenProps) {
  const { lang, t, formatNumber, formatDuration } = useI18n();
  const { profile, actions } = useAppState();

  const plugin = useMemo(() => exerciseRegistry.getExercise(groupId), [groupId]);

  const config = useMemo(() => {
    if (workoutId !== undefined) {
      try {
        return configProvider.getExerciseConfigByWorkoutId(workoutId);
      } catch {
        // Fallback to groupId + tier config lookup
      }
    }
    const resolvedTier: Tier | 'assessment' =
      mode === 'assessment' || tier === 'assessment'
        ? 'assessment'
        : (tier ?? 'medium');
    return configProvider.getExerciseConfig(
      groupId,
      resolvedTier,
      resolvedTier === 'assessment' ? workoutId : undefined,
    );
  }, [groupId, mode, tier, workoutId]);

  const resolvedModeOverride: ExerciseMode | undefined =
    mode === 'assessment' ? 'assessment' : mode;

  // Latch launch preferences per exercise mount so live mute toggle never restarts CanvasHost
  const initialLaunchPrefs = useMemo(
    () => ({
      soundEnabled: profile.soundEnabled,
      ttsEnabled: profile.ttsEnabled,
      colorblind: profile.colorblind,
      dyscalculia: profile.dyscalculia,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [groupId, workoutId, resolvedModeOverride, tier],
  );

  const launchOptions = useMemo<ExerciseLaunchOptions>(
    () => ({
      ...(resolvedModeOverride !== undefined
        ? { modeOverride: resolvedModeOverride }
        : {}),
      ...(startDifficulty !== undefined ? { startDifficulty } : {}),
      ...(goalScore !== undefined ? { goalScore } : {}),
      soundEnabled: initialLaunchPrefs.soundEnabled,
      ttsEnabled: initialLaunchPrefs.ttsEnabled,
      colorblind: initialLaunchPrefs.colorblind,
      dyscalculia: initialLaunchPrefs.dyscalculia,
    }),
    [resolvedModeOverride, startDifficulty, goalScore, initialLaunchPrefs],
  );

  const sound = useMemo(
    () =>
      new SoundService({
        soundEnabled: initialLaunchPrefs.soundEnabled,
        ttsEnabled: initialLaunchPrefs.ttsEnabled,
        defaultLocale: lang,
      }),
    [initialLaunchPrefs, lang],
  );

  useEffect(() => {
    return () => {
      sound.dispose();
    };
  }, [sound]);

  const [hudSoundEnabled, setHudSoundEnabled] = useState<boolean>(
    initialLaunchPrefs.soundEnabled,
  );
  const [snapshot, setSnapshot] = useState<HudSnapshot | null>(null);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [countdownPhase, setCountdownPhase] = useState<CountdownPhase>(() =>
    skipCountdown ? 'done' : '3',
  );
  const [fallbackSpeechCue, setFallbackSpeechCue] =
    useState<FallbackSpeechCue | null>(null);

  const hostRef = useRef<ExerciseHost | null>(null);
  const startedAfterCountdownRef = useRef<boolean>(skipCountdown);
  const completedRef = useRef<boolean>(false);

  // Reset per-run flags if exercise identity changes
  useEffect(() => {
    completedRef.current = false;
    startedAfterCountdownRef.current = skipCountdown;
    setCountdownPhase(skipCountdown ? 'done' : '3');
    setActiveModal(null);
    setFallbackSpeechCue(null);
    setHudSoundEnabled(initialLaunchPrefs.soundEnabled);
  }, [groupId, workoutId, resolvedModeOverride, tier, skipCountdown, initialLaunchPrefs.soundEnabled]);

  // Countdown progression when !skipCountdown
  useEffect(() => {
    if (skipCountdown || countdownPhase === 'done' || activeModal !== null) {
      return undefined;
    }
    const nextMap: Record<Exclude<CountdownPhase, 'done'>, CountdownPhase> = {
      '3': '2',
      '2': '1',
      '1': 'go',
      go: 'done',
    };
    const timer = globalThis.setTimeout(() => {
      setCountdownPhase(nextMap[countdownPhase]);
    }, 420);
    return () => {
      globalThis.clearTimeout(timer);
    };
  }, [skipCountdown, countdownPhase, activeModal]);

  // Start host when countdown finishes
  useEffect(() => {
    if (
      countdownPhase === 'done' &&
      !startedAfterCountdownRef.current &&
      hostRef.current
    ) {
      startedAfterCountdownRef.current = true;
      hostRef.current.start();
    }
  }, [countdownPhase]);

  // Subscribe to SoundService audio cues for silent/muted speech visual fallback
  useEffect(() => {
    const unsub = sound.onAudioCue((cue: AudioCueEvent) => {
      if (cue.kind === 'speech' && !cue.spoken) {
        setFallbackSpeechCue({
          id: cue.id,
          digit: cue.digit,
          text: cue.text,
        });
      }
    });
    return unsub;
  }, [sound]);

  const handleHostReady = useCallback(
    (host: ExerciseHost) => {
      hostRef.current = host;
      if (
        countdownPhase === 'done' &&
        !startedAfterCountdownRef.current
      ) {
        startedAfterCountdownRef.current = true;
        host.start();
      }
    },
    [countdownPhase],
  );

  const handleHudUpdate = useCallback((next: HudSnapshot) => {
    setSnapshot(next);
  }, []);

  const handleCanvasComplete = useCallback(
    (result: ExerciseRunResult) => {
      if (completedRef.current) {
        return;
      }
      completedRef.current = true;
      const effectiveMode = mode ?? result.mode;
      if (result.aborted && effectiveMode !== 'practice') {
        onAbort();
        return;
      }
      if (
        effectiveMode === 'practice' &&
        result.aborted &&
        result.totalRounds === 0
      ) {
        onAbort();
        return;
      }
      onComplete(result);
    },
    [mode, onAbort, onComplete],
  );

  const openModalWithPause = (modal: Exclude<ActiveModal, null>) => {
    if (countdownPhase === 'done') {
      hostRef.current?.pause();
    }
    setActiveModal(modal);
  };

  const closeModalAndResume = () => {
    setActiveModal(null);
    if (countdownPhase === 'done') {
      hostRef.current?.resume();
    }
  };

  const handleToggleSound = () => {
    const next = !hudSoundEnabled;
    setHudSoundEnabled(next);
    sound.setSoundEnabled(next);
    void actions.updateProfile({ soundEnabled: next }).catch(() => {});
  };

  const handleConfirmQuit = () => {
    setActiveModal(null);
    if (countdownPhase !== 'done' || !hostRef.current) {
      if (!completedRef.current) {
        completedRef.current = true;
        onAbort();
      }
      return;
    }
    hostRef.current.abort();
  };

  const gameTitle = plugin.meta.title[lang];
  const effectiveMode: ExerciseMode =
    snapshot?.mode ??
    resolvedModeOverride ??
    (tier === 'assessment' ? 'assessment' : 'normal');

  const hideClock = Boolean(snapshot?.hideClock || effectiveMode === 'practice');
  const hideMotivationalText = Boolean(
    snapshot?.hideMotivationalText || effectiveMode === 'practice',
  );
  const silentFeedback = Boolean(snapshot?.silentFeedback);

  const remainingMs = snapshot
    ? snapshot.durationMs > 0
      ? snapshot.timeLeftMs
      : snapshot.levelTimeLeftMs
    : 0;
  const showRemainingTime =
    !hideClock &&
    Boolean(snapshot) &&
    ((snapshot?.durationMs ?? 0) > 0 || (snapshot?.levelTimeLeftMs ?? 0) > 0);

  const goodPct = snapshot
    ? Math.max(
        0,
        Math.min(
          100,
          (snapshot.goodRuns / Math.max(1, snapshot.goodRunsTarget)) * 100,
        ),
      )
    : 0;
  const badPct = snapshot
    ? Math.max(
        0,
        Math.min(
          100,
          (snapshot.badRuns / Math.max(1, snapshot.badRunsTarget)) * 100,
        ),
      )
    : 0;
  const badCritical = snapshot
    ? snapshot.badRuns >= Math.max(1, snapshot.badRunsTarget - 1) &&
      snapshot.badRuns > 0
    : false;
  const multPct = snapshot
    ? Math.max(0, Math.min(100, snapshot.multiplierProgress * 100))
    : 0;

  const countdownLabel =
    countdownPhase === '3'
      ? t('workout.hud.countdown3')
      : countdownPhase === '2'
        ? t('workout.hud.countdown2')
        : countdownPhase === '1'
          ? t('workout.hud.countdown1')
          : t('workout.hud.countdownGo');

  return (
    <div
      className={
        className ? `bt-activity-root ${className}` : 'bt-activity-root'
      }
      data-testid="exercise-activity-screen"
      data-mode={effectiveMode}
    >
      <header className="bt-hud-bar" data-testid="exercise-hud">
        <div className="bt-hud-row">
          <div className="bt-pre-badges">
            <strong data-testid="hud-game-title">{gameTitle}</strong>
            {effectiveMode === 'practice' ? (
              <span className="bt-badge bt-badge--accent" data-testid="hud-mode-badge">
                {t('workout.hud.practiceBadge')}
              </span>
            ) : effectiveMode === 'survivor' ? (
              <span className="bt-badge bt-badge--warn" data-testid="hud-mode-badge">
                {t('workout.hud.survivorBadge')}
              </span>
            ) : effectiveMode === 'assessment' ? (
              <span className="bt-badge bt-badge--accent" data-testid="hud-mode-badge">
                {t('workout.hud.assessmentBadge')}
              </span>
            ) : null}
            {snapshot?.assessmentPhase ? (
              <span className="bt-badge" data-testid="hud-assessment-phase">
                {snapshot.assessmentPhase === 'practice'
                  ? t('onboarding.assessment.practiceBadge')
                  : t('onboarding.assessment.testBadge')}
              </span>
            ) : null}
          </div>

          <div className="bt-hud-controls">
            <button
              type="button"
              className="bt-hud-btn"
              data-testid="hud-sound-toggle"
              aria-pressed={hudSoundEnabled}
              aria-label={t('workout.hud.soundToggleLabel')}
              onClick={handleToggleSound}
            >
              {hudSoundEnabled ? t('common.on') : t('common.off')}
            </button>
            <button
              type="button"
              className="bt-hud-btn"
              data-testid="hud-tutorial-btn"
              onClick={() => openModalWithPause('tutorial')}
            >
              {t('workout.hud.tutorial')}
            </button>
            <button
              type="button"
              className="bt-hud-btn"
              data-testid="hud-help-btn"
              onClick={() => openModalWithPause('help')}
            >
              {t('workout.hud.help')}
            </button>
            <button
              type="button"
              className="bt-hud-btn"
              data-testid="hud-pause-btn"
              onClick={() => openModalWithPause('pause')}
            >
              {t('workout.hud.pause')}
            </button>
            <button
              type="button"
              className="bt-hud-btn bt-hud-btn--danger"
              data-testid="hud-stop-btn"
              onClick={() => openModalWithPause('quit')}
            >
              {t('workout.hud.stop')}
            </button>
          </div>
        </div>

        <div className="bt-hud-metrics">
          <div className="bt-hud-metric" data-testid="hud-level">
            <span className="bt-hud-metric__label">
              {t('workout.hud.level', {
                current: formatNumber(snapshot?.currentDifficulty ?? config.defaultStartD),
                max: formatNumber(snapshot?.maxDifficulty ?? config.maxD),
              })}
            </span>
            <span className="bt-hud-metric__value bt-tabular">
              {formatNumber(snapshot?.currentDifficulty ?? config.defaultStartD)} /{' '}
              {formatNumber(snapshot?.maxDifficulty ?? config.maxD)}
            </span>
          </div>

          {effectiveMode !== 'practice' ? (
            <div className="bt-hud-metric" data-testid="hud-score">
              <span className="bt-hud-metric__label">{t('workout.hud.score')}</span>
              <span className="bt-hud-metric__value bt-tabular">
                {silentFeedback
                  ? t('common.empty')
                  : formatNumber(snapshot?.score ?? 0)}
              </span>
            </div>
          ) : null}

          {snapshot && snapshot.goalScore > 0 && !hideClock ? (
            <div className="bt-hud-metric" data-testid="hud-goal">
              <span className="bt-hud-metric__label">{t('workout.hud.goal')}</span>
              <span className="bt-hud-metric__value bt-tabular">
                {formatNumber(snapshot.goalScore)}
              </span>
            </div>
          ) : null}

          {showRemainingTime ? (
            <div className="bt-hud-metric" data-testid="hud-time-left">
              <span className="bt-hud-metric__label">{t('workout.hud.timeLeft')}</span>
              <span className="bt-hud-metric__value bt-tabular">
                {formatDuration(Math.max(0, Math.ceil(remainingMs / 1000)))}
              </span>
            </div>
          ) : null}

          <div className="bt-hud-metric" data-testid="hud-elapsed">
            <span className="bt-hud-metric__label">{t('workout.hud.elapsed')}</span>
            <span className="bt-hud-metric__value bt-tabular">
              {formatDuration(
                Math.max(0, Math.floor((snapshot?.elapsedMs ?? 0) / 1000)),
              )}
            </span>
          </div>
        </div>

        {effectiveMode !== 'practice' && !silentFeedback ? (
          <div className="bt-hud-row">
            <div className="bt-hud-metric" style={{ flex: '0 0 96px' }} data-testid="hud-multiplier">
              <div className="bt-streak-item__head">
                <span>
                  {t('workout.hud.multiplier', {
                    value: formatNumber(snapshot?.multiplier ?? 1),
                  })}
                </span>
              </div>
              <div
                className="bt-streak-track"
                role="progressbar"
                aria-label={t('workout.hud.multiplier', {
                  value: formatNumber(snapshot?.multiplier ?? 1),
                })}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(multPct)}
              >
                <div
                  className="bt-streak-fill bt-streak-fill--accent"
                  style={{ width: `${multPct.toFixed(1)}%` }}
                />
              </div>
            </div>

            <div className="bt-streak-group">
              <div className="bt-streak-item" data-testid="hud-good-streak">
                <div className="bt-streak-item__head">
                  <span>{t('workout.hud.streakGood')}</span>
                  <span className="bt-tabular">
                    {formatNumber(snapshot?.goodRuns ?? 0)} /{' '}
                    {formatNumber(snapshot?.goodRunsTarget ?? 1)}
                  </span>
                </div>
                <div
                  className="bt-streak-track"
                  role="progressbar"
                  aria-label={t('workout.hud.streakGood')}
                  aria-valuemin={0}
                  aria-valuemax={Math.max(1, snapshot?.goodRunsTarget ?? 1)}
                  aria-valuenow={snapshot?.goodRuns ?? 0}
                >
                  <div
                    className="bt-streak-fill bt-streak-fill--good"
                    style={{ width: `${goodPct.toFixed(1)}%` }}
                  />
                </div>
              </div>

              <div className="bt-streak-item" data-testid="hud-bad-streak">
                <div className="bt-streak-item__head">
                  <span>{t('workout.hud.streakBad')}</span>
                  <span className="bt-tabular">
                    {formatNumber(snapshot?.badRuns ?? 0)} /{' '}
                    {formatNumber(snapshot?.badRunsTarget ?? 1)}
                  </span>
                </div>
                <div
                  className="bt-streak-track"
                  role="progressbar"
                  aria-label={t('workout.hud.streakBad')}
                  aria-valuemin={0}
                  aria-valuemax={Math.max(1, snapshot?.badRunsTarget ?? 1)}
                  aria-valuenow={snapshot?.badRuns ?? 0}
                >
                  <div
                    className={`bt-streak-fill ${
                      badCritical ? 'bt-streak-fill--error' : 'bt-streak-fill--warn'
                    }`}
                    style={{ width: `${badPct.toFixed(1)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </header>

      {snapshot?.warmUpState === 'Enabled' ? (
        <div
          className="bt-hud-banner bt-hud-banner--warn"
          data-testid="hud-warmup-banner"
        >
          {t('workout.hud.warmupBanner')}
        </div>
      ) : null}

      {snapshot?.statusBannerKey ? (
        <div className="bt-hud-banner" data-testid="hud-status-banner">
          {t(snapshot.statusBannerKey)}
        </div>
      ) : null}

      {!hideMotivationalText && snapshot?.timeIsUp ? (
        <div
          className="bt-hud-banner bt-hud-banner--warn"
          data-testid="hud-timeup-banner"
        >
          {t('workout.hud.timeUp')}
        </div>
      ) : !hideMotivationalText && snapshot?.isFinalRound ? (
        <div
          className="bt-hud-banner bt-hud-banner--warn"
          data-testid="hud-final-round-banner"
        >
          {t('workout.hud.finalRound')}
        </div>
      ) : !hideMotivationalText &&
        !silentFeedback &&
        snapshot?.feedbackTone === 'levelUp' ? (
        <div
          className="bt-hud-banner bt-hud-banner--success"
          data-testid="hud-feedback-banner"
        >
          {t('workout.hud.levelUp')}
        </div>
      ) : !hideMotivationalText &&
        !silentFeedback &&
        snapshot?.feedbackTone === 'levelDown' ? (
        <div
          className="bt-hud-banner bt-hud-banner--warn"
          data-testid="hud-feedback-banner"
        >
          {t('workout.hud.levelDown')}
        </div>
      ) : null}

      {fallbackSpeechCue ? (
        <div
          className="bt-hud-fallback-cue"
          data-testid="hud-audio-fallback"
          aria-live="polite"
        >
          {fallbackSpeechCue.digit
            ? t('games.Parita.cues.audioFallbackBadge', {
                digit: fallbackSpeechCue.digit,
              })
            : (fallbackSpeechCue.text ?? '')}
        </div>
      ) : null}

      <div className="bt-canvas-stage">
        {!snapshot ? (
          <div className="bt-hud-banner" data-testid="hud-loading-banner">
            {t('workout.hud.loading')}
          </div>
        ) : null}

        <CanvasHost
          plugin={plugin}
          config={config}
          locale={lang}
          sound={sound}
          launchOptions={launchOptions}
          autoStart={skipCountdown}
          onHudUpdate={handleHudUpdate}
          onComplete={handleCanvasComplete}
          onHostReady={handleHostReady}
          ariaLabel={gameTitle}
        />

        {countdownPhase !== 'done' ? (
          <div
            className="bt-countdown-overlay"
            data-testid="hud-countdown-overlay"
            aria-live="assertive"
          >
            <div className="bt-countdown-badge" data-testid="hud-countdown-value">
              {countdownLabel}
            </div>
          </div>
        ) : null}
      </div>

      <Modal
        open={activeModal === 'tutorial'}
        title={t('workout.hud.tutorialTitle', { game: gameTitle })}
        onClose={closeModalAndResume}
        actions={
          <button
            type="button"
            className="bt-btn-primary"
            data-testid="hud-tutorial-close-btn"
            onClick={closeModalAndResume}
          >
            {t('workout.hud.gotItBtn')}
          </button>
        }
      >
        <p data-testid="hud-tutorial-text">
          {t(`games.${plugin.meta.id}.tutorial`)}
        </p>
      </Modal>

      <Modal
        open={activeModal === 'help'}
        title={t('workout.hud.helpTitle', { game: gameTitle })}
        onClose={closeModalAndResume}
        actions={
          <button
            type="button"
            className="bt-btn-primary"
            data-testid="hud-help-close-btn"
            onClick={closeModalAndResume}
          >
            {t('workout.hud.gotItBtn')}
          </button>
        }
      >
        <p data-testid="hud-help-text">
          {t(`games.${plugin.meta.id}.instructions`)}
        </p>
      </Modal>

      <Modal
        open={activeModal === 'pause'}
        title={t('workout.hud.pausedTitle')}
        onClose={closeModalAndResume}
        actions={
          <>
            <button
              type="button"
              className="bt-btn-secondary"
              data-testid="hud-pause-quit-btn"
              onClick={() => setActiveModal('quit')}
            >
              {t('workout.hud.stop')}
            </button>
            <button
              type="button"
              className="bt-btn-primary"
              data-testid="hud-pause-resume-btn"
              onClick={closeModalAndResume}
            >
              {t('workout.hud.resume')}
            </button>
          </>
        }
      >
        <p>{gameTitle}</p>
      </Modal>

      <Modal
        open={activeModal === 'quit'}
        title={t('modals.quitWorkoutTitle')}
        onClose={closeModalAndResume}
        actions={
          <>
            <button
              type="button"
              className="bt-btn-secondary"
              data-testid="hud-quit-cancel-btn"
              onClick={closeModalAndResume}
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              className="bt-btn-danger"
              data-testid="hud-quit-confirm-btn"
              onClick={handleConfirmQuit}
            >
              {t('modals.quitWorkoutConfirm')}
            </button>
          </>
        }
      >
        <p>{t('modals.quitWorkoutBody')}</p>
      </Modal>
    </div>
  );
}
