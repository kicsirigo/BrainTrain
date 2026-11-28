import type { ReactNode } from 'react';
import { StrictMode } from 'react';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { configProvider } from '../../src/config/configProvider.ts';
import { CFQ_ITEMS } from '../../src/config/cfqItems.ts';
import type { ExerciseConfig, ExerciseLevelSpec } from '../../src/config/types.ts';
import {
  BaseExerciseController,
  type CanvasInputEvent,
  type CanvasSize,
  type ExerciseLaunchOptions,
  type ExerciseRunResult,
  type IExercisePlugin,
  type ISoundService,
} from '../../src/engine/index.ts';
import { exerciseRegistry } from '../../src/games/registry.ts';
import { i18nService } from '../../src/i18n/index.ts';
import {
  createStorageService,
  type StorageService,
} from '../../src/persistence/exportService.ts';
import type {
  CycleRecord,
  SessionRecord,
  WorkoutResult,
} from '../../src/persistence/types.ts';
import {
  ExerciseActivityScreen,
  OnboardingFlow,
  PostSessionScreen,
  PostWorkoutScreen,
  PreWorkoutScreen,
} from '../../src/ui/screens/index.ts';
import {
  AppStateProvider,
  useAppState,
  type AppStateSeed,
  type LaunchExerciseRequest,
} from '../../src/ui/state/index.ts';

let dbCounter = 0;

function createIsolatedStorage(): StorageService {
  dbCounter += 1;
  return createStorageService({
    dbName: `braintrain_m5c_test_${dbCounter}`,
    idbFactory: new IDBFactory(),
  });
}

function Hydrated({ children }: { children: ReactNode }) {
  const { isLoading } = useAppState();
  if (isLoading) {
    return null;
  }
  return <>{children}</>;
}

class QuickTestController extends BaseExerciseController<unknown> {
  constructor(
    config: ExerciseConfig<unknown>,
    locale: 'hu' | 'en',
    sound: ISoundService,
    options?: ExerciseLaunchOptions,
  ) {
    super({ ...config, warmUpRounds: 0 }, locale, sound, options);
  }

  protected override onInit(): void {}

  protected override onShowRound(_level: ExerciseLevelSpec<unknown>): void {
    this.transitionTo(3); // INPUT
  }

  protected override onRender(
    _ctx: CanvasRenderingContext2D,
    _size: CanvasSize,
  ): void {}

  protected override onInput(event: CanvasInputEvent): void {
    if (event.type === 'keydown' && event.key === 'Enter') {
      this.submitRoundOutcome(true);
      this.finishExercise('timer', false);
    } else if (event.type === 'keydown' && event.key === 'x') {
      this.submitRoundOutcome(false);
    }
  }
}

function makeQuickPlugin(baseGroupId: number): IExercisePlugin<unknown> {
  const realMeta = configProvider.getExerciseMeta(baseGroupId);
  return {
    meta: realMeta,
    createInstance: (cfg, locale, sound, options) =>
      new QuickTestController(cfg, locale, sound, options),
  };
}

function makeSampleRunResult(
  overrides: Partial<ExerciseRunResult> = {},
): ExerciseRunResult {
  return {
    workoutId: 121,
    groupId: 21,
    exerciseId: 'PathFinder',
    tier: 'medium',
    mode: 'normal',
    score: 820,
    accuracy: 0.94,
    avgReactionMs: 620,
    startDifficulty: 1,
    reachedDifficulty: 4,
    finalDifficulty: 4,
    goodRuns: 4,
    badRuns: 0,
    totalRounds: 8,
    correctRounds: 8,
    durationMs: 42000,
    maxMultiplierReached: 4,
    aborted: false,
    completedAt: Date.now(),
    ...overrides,
  };
}

describe('M5C OnboardingFlow, PreWorkout, ExerciseActivity, PostWorkout & PostSession', () => {
  beforeEach(() => {
    localStorage.clear();
    i18nService.setLanguage('hu');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    cleanup();
  });

  it('shows 90-day re-onboarding splash with inactive days and supports dismiss or retake', async () => {
    const storage = createIsolatedStorage();
    const ninetyFiveDaysAgo = Date.now() - 95 * 86_400_000;
    const onComplete = vi.fn();

    render(
      <AppStateProvider
        storage={storage}
        initialState={{
          profile: {
            language: 'en',
            onboardingComplete: true,
            lastActiveAt: ninetyFiveDaysAgo,
          },
        }}
      >
        <OnboardingFlow onComplete={onComplete} />
      </AppStateProvider>,
    );

    await waitFor(() =>
      expect(screen.getByTestId('onboarding-reonboard-stage')).toBeInTheDocument(),
    );
    expect(screen.getByTestId('reonboard-body').textContent).toContain('95');

    fireEvent.click(screen.getByTestId('reonboard-retake-btn'));
    expect(screen.getByTestId('onboarding-age-stage')).toBeInTheDocument();

    // Verify skip/dismiss works on fresh mount
    cleanup();
    const onComplete2 = vi.fn();
    render(
      <AppStateProvider
        storage={storage}
        initialState={{
          profile: {
            language: 'en',
            onboardingComplete: true,
            lastActiveAt: ninetyFiveDaysAgo,
          },
        }}
      >
        <OnboardingFlow mode="re-onboarding" onComplete={onComplete2} />
      </AppStateProvider>,
    );
    await waitFor(() =>
      expect(screen.getByTestId('reonboard-skip-btn')).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByTestId('reonboard-skip-btn'));
    expect(onComplete2).toHaveBeenCalledTimes(1);
  });

  it('handles Welcome language toggle, 12-item survey skip (preserving domainFocus), Age-Group 1..8, Cycle 1 skip, Report & Cycle Setup', async () => {
    const storage = createIsolatedStorage();
    const onComplete = vi.fn();

    function ProfileProbe() {
      const { profile } = useAppState();
      return (
        <div
          data-testid="probe-profile"
          data-age={profile.ageGroup}
          data-focus={JSON.stringify(profile.domainFocus)}
        />
      );
    }

    render(
      <AppStateProvider storage={storage}>
        <OnboardingFlow onComplete={onComplete} />
        <ProfileProbe />
      </AppStateProvider>,
    );

    await waitFor(() =>
      expect(screen.getByTestId('onboarding-welcome-stage')).toBeInTheDocument(),
    );
    expect(screen.getByTestId('welcome-local-badge')).toBeInTheDocument();
    expect(screen.getByTestId('onboarding-start-btn')).toHaveTextContent(
      'Edzés indítása',
    );

    // Immediate hu -> en toggle
    fireEvent.click(screen.getByTestId('lang-en'));
    await waitFor(() =>
      expect(screen.getByTestId('onboarding-start-btn')).toHaveTextContent(
        'Start Training',
      ),
    );

    // Start survey -> step through Q1 then skip
    fireEvent.click(screen.getByTestId('onboarding-start-btn'));
    expect(screen.getByTestId('onboarding-survey-stage')).toBeInTheDocument();
    expect(screen.getByTestId('survey-progress')).toHaveTextContent('1 / 12');

    fireEvent.click(screen.getByTestId('survey-option-1'));
    fireEvent.click(screen.getByTestId('survey-next-btn'));
    expect(screen.getByTestId('survey-progress')).toHaveTextContent('2 / 12');

    fireEvent.click(screen.getByTestId('survey-skip-btn'));
    expect(screen.getByTestId('onboarding-age-stage')).toBeInTheDocument();
    expect(screen.getByTestId('local-data-notice')).toBeInTheDocument();

    // Select Age Group 4 -> updates profile without altering domainFocus
    fireEvent.click(screen.getByTestId('age-group-btn-4'));
    await waitFor(() =>
      expect(screen.getByTestId('probe-profile').getAttribute('data-age')).toBe('4'),
    );
    expect(screen.getByTestId('probe-profile').getAttribute('data-focus')).toBe(
      JSON.stringify({ 1: 25, 2: 25, 3: 25, 4: 25 }),
    );

    // Continue -> Cycle 1 assessment (1025, 1021, 1005, 1013)
    fireEvent.click(screen.getByTestId('age-continue-btn'));
    expect(screen.getByTestId('onboarding-assessment-stage')).toBeInTheDocument();
    expect(screen.getByTestId('assessment-step-1025')).toBeInTheDocument();
    expect(screen.getByTestId('assessment-step-1021')).toBeInTheDocument();
    expect(screen.getByTestId('assessment-step-1005')).toBeInTheDocument();
    expect(screen.getByTestId('assessment-step-1013')).toBeInTheDocument();

    // Skip assessment -> Report shows default baseline notice + noCfqYet
    fireEvent.click(screen.getByTestId('assessment-skip-btn'));
    expect(screen.getByTestId('onboarding-report-stage')).toBeInTheDocument();
    expect(screen.getByTestId('default-profile-notice')).toBeInTheDocument();
    expect(screen.getByTestId('report-no-cfq')).toBeInTheDocument();

    // Continue to Cycle Setup -> 4x5 Cycle 1 summary -> Finish
    fireEvent.click(screen.getByTestId('report-continue-btn'));
    expect(screen.getByTestId('onboarding-cycle-setup-stage')).toBeInTheDocument();
    expect(screen.getByTestId('cycle-setup-plan-summary')).toHaveTextContent(
      '4 sessions',
    );
    expect(screen.getByTestId('cycle-setup-plan-summary')).toHaveTextContent(
      '5 exercises',
    );

    fireEvent.click(screen.getByTestId('finish-setup-btn'));
    await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));

    const savedProfile = await storage.getProfile();
    expect(savedProfile.onboardingComplete).toBe(true);
    expect(savedProfile.ageGroup).toBe(4);
    expect(savedProfile.domainFocus).toEqual({ 1: 25, 2: 25, 3: 25, 4: 25 });
  });

  it('executes Cycle 1 assessment steps via CanvasHost and computes non-default Report', async () => {
    const storage = createIsolatedStorage();
    vi.spyOn(exerciseRegistry, 'getExercise').mockImplementation((gid) =>
      makeQuickPlugin(gid),
    );
    const onComplete = vi.fn();

    render(
      <AppStateProvider storage={storage}>
        <OnboardingFlow mode="retake" onComplete={onComplete} />
      </AppStateProvider>,
    );

    await waitFor(() =>
      expect(screen.getByTestId('onboarding-age-stage')).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByTestId('age-continue-btn'));

    for (const workoutId of [1025, 1021, 1005, 1013]) {
      expect(
        screen.getByTestId(`assessment-step-${workoutId}`),
      ).toBeInTheDocument();
      fireEvent.click(screen.getByTestId('assessment-start-step-btn'));
      await waitFor(() =>
        expect(screen.getByTestId('exercise-canvas')).toBeInTheDocument(),
      );
      fireEvent.keyDown(screen.getByTestId('exercise-canvas'), {
        key: 'Enter',
        code: 'Enter',
      });
      await waitFor(() =>
        expect(
          screen.getByTestId('onboarding-assessment-stage'),
        ).toBeInTheDocument(),
      );
    }

    fireEvent.click(screen.getByTestId('assessment-finish-btn'));
    expect(screen.getByTestId('onboarding-report-stage')).toBeInTheDocument();
    expect(screen.queryByTestId('default-profile-notice')).toBeNull();
    expect(screen.getByTestId('domain-chart')).toBeInTheDocument();
    expect(screen.getByTestId('domain-evaluation-chart')).toBeInTheDocument();
  });

  it('runs Cycle 2+ assessment (1134->1133->1111->1132->1234), auto-skips 1234 after >10800s, and validates/scores 25-item CFQ', async () => {
    const storage = createIsolatedStorage();
    const c2Cycle: CycleRecord = {
      cycleId: 2,
      intensity: 'normal',
      domainWeights: { 1: 0.25, 2: 0.25, 3: 0.25, 4: 0.25 },
      totalSessions: 22,
      completedSessions: 0,
      exercisesPerSession: 5,
      brainLevelAfter: 1,
      startedAt: Date.now() - 1000,
      completedAt: null,
      status: 'active',
    };

    // First verify fresh Cycle 2+ lists all 5 steps (1134, 1133, 1111, 1132, 1234)
    const freshStorage = createIsolatedStorage();
    render(
      <AppStateProvider
        storage={freshStorage}
        initialState={{
          profile: { language: 'en', onboardingComplete: true, cycle1Complete: true },
          activeCycle: c2Cycle,
          cycles: [c2Cycle],
        }}
      >
        <OnboardingFlow mode="cycle2-assessment" onComplete={vi.fn()} />
      </AppStateProvider>,
    );
    await waitFor(() =>
      expect(screen.getByTestId('assessment-step-1234')).toBeInTheDocument(),
    );
    expect(screen.getByTestId('delayed-pending-notice')).toBeInTheDocument();
    cleanup();

    const fourHoursAgo = Date.now() - 11000 * 1000;
    await storage.setAssessment1134Timestamp(fourHoursAgo);

    const onComplete = vi.fn();
    render(
      <AppStateProvider
        storage={storage}
        initialState={{
          profile: { language: 'en', onboardingComplete: true, cycle1Complete: true },
          activeCycle: c2Cycle,
          cycles: [c2Cycle],
        }}
      >
        <OnboardingFlow mode="cycle2-assessment" onComplete={onComplete} />
      </AppStateProvider>,
    );

    await waitFor(() =>
      expect(
        screen.getByTestId('onboarding-assessment-stage'),
      ).toBeInTheDocument(),
    );

    // 1134 timestamp > 10800s ago -> 1234 auto-skipped with notice
    expect(screen.getByTestId('delayed-skip-notice')).toBeInTheDocument();
    expect(
      screen.getByTestId('assessment-step-1234-skipped'),
    ).toBeInTheDocument();
    expect(screen.queryByTestId('assessment-step-1234')).toBeNull();
    expect(screen.getByTestId('assessment-step-1134')).toBeInTheDocument();
    expect(screen.getByTestId('assessment-step-1133')).toBeInTheDocument();
    expect(screen.getByTestId('assessment-step-1111')).toBeInTheDocument();
    expect(screen.getByTestId('assessment-step-1132')).toBeInTheDocument();

    // Skip into CFQ
    fireEvent.click(screen.getByTestId('assessment-skip-btn'));
    expect(screen.getByTestId('onboarding-cfq-stage')).toBeInTheDocument();

    // Incomplete submission triggers errors.cfqIncomplete
    fireEvent.click(screen.getByTestId('cfq-submit-btn'));
    expect(screen.getByTestId('cfq-error')).toHaveTextContent(
      'Please answer all 25 CFQ questions to continue.',
    );

    // Answer all 25 items (item 10001..10025)
    for (const item of CFQ_ITEMS) {
      const optVal = item.subscaleId === 101 ? 2 : item.subscaleId === 102 ? 1 : 3;
      fireEvent.click(screen.getByTestId(`cfq-item-${item.id}-opt-${optVal}`));
    }
    expect(screen.getByTestId('cfq-progress')).toHaveTextContent('25 / 25');

    fireEvent.click(screen.getByTestId('cfq-submit-btn'));
    await waitFor(() =>
      expect(screen.getByTestId('onboarding-report-stage')).toBeInTheDocument(),
    );

    // Subscale bars rendered in Report and persisted in storage
    expect(screen.getByTestId('report-cfq-section')).toBeInTheDocument();
    expect(screen.queryByTestId('report-no-cfq')).toBeNull();

    const latestCfq = await storage.getLatestCfqResult();
    expect(latestCfq).not.toBeNull();
    expect(latestCfq?.subscales).toEqual({
      101: 5000,
      102: 2500,
      103: 7500,
    });

    fireEvent.click(screen.getByTestId('report-continue-btn'));
    await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));

    const session0 = await storage.getSession(2, 0);
    expect(session0?.completedAt).not.toBeNull();
  });

  it('PreWorkoutScreen displays GradientSeekBar, WorkoutSuccessPredictor, inactivity decay, Practice toggle, and Swap Exercise modal', async () => {
    const storage = createIsolatedStorage();
    const tenDaysAgo = Date.now() - 10 * 86_400_000;
    const sampleSession: SessionRecord = {
      id: '1:1',
      cycleId: 1,
      sessionIndex: 1,
      plannedExercises: [
        { slotIndex: 0, groupId: 21, workoutId: 121, tier: 'medium', completed: false },
        { slotIndex: 1, groupId: 25, workoutId: 125, tier: 'medium', completed: false },
      ],
      completedCount: 0,
      startedAt: Date.now(),
      completedAt: null,
    };

    const seed: AppStateSeed = {
      profile: { language: 'en', onboardingComplete: true },
      activeCycle: {
        cycleId: 1,
        intensity: 'normal',
        domainWeights: { 1: 0.25, 2: 0.25, 3: 0.25, 4: 0.25 },
        totalSessions: 4,
        completedSessions: 0,
        exercisesPerSession: 2,
        brainLevelAfter: 0,
        startedAt: Date.now(),
        completedAt: null,
        status: 'active',
      },
      sessions: [sampleSession],
      exerciseStats: [
        {
          key: 'exercise:21',
          kind: 'exercise',
          groupId: 21,
          currentTier: 'medium',
          lastCurrentDifficulty: 5,
          reachedDifficulty: 6,
          bestScore: 520,
          bestAccuracy: 0.9,
          bestReactionMs: 550,
          playCount: 3,
          recentScores: [400, 460, 500],
          lastPlayedAt: tenDaysAgo,
          updatedAt: tenDaysAgo,
          pendingFollowup: null,
        },
      ],
    };

    const onStart = vi.fn();
    const onBack = vi.fn();

    function PreWorkoutHost() {
      const { activeLaunch } = useAppState();
      const launch: LaunchExerciseRequest = activeLaunch ?? {
        groupId: 21,
        workoutId: 121,
        tier: 'medium',
        mode: 'normal',
        slotIndex: 0,
      };
      return <PreWorkoutScreen launch={launch} onStart={onStart} onBack={onBack} />;
    }

    render(
      <AppStateProvider storage={storage} initialState={seed}>
        <Hydrated>
          <PreWorkoutHost />
        </Hydrated>
      </AppStateProvider>,
    );

    await waitFor(() =>
      expect(screen.getByTestId('pre-workout-screen')).toBeInTheDocument(),
    );
    expect(screen.getByTestId('gradient-seekbar')).toBeInTheDocument();
    expect(screen.getByTestId('workout-success-predictor')).toBeInTheDocument();
    expect(screen.getByTestId('inactivity-decay-notice')).toBeInTheDocument();

    // Toggle practice mode
    const practiceBtn = screen.getByTestId('pre-practice-toggle');
    expect(practiceBtn).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(practiceBtn);
    expect(practiceBtn).toHaveAttribute('aria-checked', 'true');

    // Open Swap Exercise modal and swap to groupId 5 (Rotator)
    fireEvent.click(screen.getByTestId('pre-swap-btn'));
    expect(screen.getByTestId('swap-candidate-list')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('swap-option-5'));

    await waitFor(() =>
      expect(screen.getByTestId('pre-game-title')).toHaveTextContent('Rotator'),
    );

    fireEvent.click(screen.getByTestId('pre-start-btn'));
    expect(onStart).toHaveBeenCalledWith(
      expect.objectContaining({ mode: 'practice', goalScore: 0 }),
    );
  });

  it('ExerciseActivityScreen renders real CanvasHost, HUD controls, Tutorial/Help/Pause/Quit modals, Practice hidden clock, and real completion', async () => {
    const storage = createIsolatedStorage();
    const onComplete = vi.fn();
    const onAbort = vi.fn();

    // 1. Practice mode with real QuantumLeap plugin -> hides Remaining Time & Score, Stop confirms abort -> completes cleanly after 1 round
    render(
      <AppStateProvider
        storage={storage}
        initialState={{ profile: { language: 'en', onboardingComplete: true } }}
      >
        <Hydrated>
          <ExerciseActivityScreen
            mode="practice"
            groupId={25}
            tier="medium"
            skipCountdown
            onComplete={onComplete}
            onAbort={onAbort}
          />
        </Hydrated>
      </AppStateProvider>,
    );

    await waitFor(() =>
      expect(screen.getByTestId('exercise-canvas')).toBeInTheDocument(),
    );
    expect(screen.getByTestId('hud-mode-badge')).toHaveTextContent(
      'Practice Mode',
    );
    expect(screen.queryByTestId('hud-time-left')).toBeNull();
    expect(screen.queryByTestId('hud-score')).toBeNull();
    expect(screen.getByTestId('hud-elapsed')).toBeInTheDocument();

    // Tutorial & Help modals
    fireEvent.click(screen.getByTestId('hud-tutorial-btn'));
    expect(screen.getByTestId('hud-tutorial-text')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('hud-tutorial-close-btn'));

    fireEvent.click(screen.getByTestId('hud-help-btn'));
    expect(screen.getByTestId('hud-help-text')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('hud-help-close-btn'));

    // Pause modal
    fireEvent.click(screen.getByTestId('hud-pause-btn'));
    expect(screen.getByTestId('hud-pause-resume-btn')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('hud-pause-resume-btn'));

    // Quit modal with 0 rounds in Practice -> calls onAbort
    fireEvent.click(screen.getByTestId('hud-stop-btn'));
    fireEvent.click(screen.getByTestId('hud-quit-confirm-btn'));
    expect(onAbort).toHaveBeenCalledTimes(1);

    cleanup();

    // 2. Normal mode with QuickTestController on real CanvasHost -> shows Remaining Time, Score, Goal, Multiplier, Streak bars, and completes
    vi.spyOn(exerciseRegistry, 'getExercise').mockReturnValue(
      makeQuickPlugin(21),
    );
    const onCompleteNormal = vi.fn();
    render(
      <AppStateProvider
        storage={storage}
        initialState={{ profile: { language: 'en', onboardingComplete: true } }}
      >
        <Hydrated>
          <ExerciseActivityScreen
            mode="normal"
            groupId={21}
            tier="medium"
            goalScore={500}
            skipCountdown
            onComplete={onCompleteNormal}
            onAbort={vi.fn()}
          />
        </Hydrated>
      </AppStateProvider>,
    );

    await waitFor(() =>
      expect(screen.getByTestId('hud-time-left')).toBeInTheDocument(),
    );
    expect(screen.getByTestId('hud-score')).toBeInTheDocument();
    expect(screen.getByTestId('hud-goal')).toHaveTextContent('500');
    expect(screen.getByTestId('hud-multiplier')).toBeInTheDocument();
    expect(screen.getByTestId('hud-good-streak')).toBeInTheDocument();
    expect(screen.getByTestId('hud-bad-streak')).toBeInTheDocument();

    fireEvent.keyDown(screen.getByTestId('exercise-canvas'), {
      key: 'Enter',
      code: 'Enter',
    });
    await waitFor(() => expect(onCompleteNormal).toHaveBeenCalledTimes(1));
    expect(onCompleteNormal.mock.calls[0][0].score).toBeGreaterThan(0);
  });

  it('PostWorkoutScreen saves strictly once in StrictMode, supports ReviewWorkoutCard ask & auto undo, ChallengeFeedbackCard, ScoreSpeedometer & WeeklyCalendarView', async () => {
    const storage = createIsolatedStorage();
    const session: SessionRecord = {
      id: '1:1',
      cycleId: 1,
      sessionIndex: 1,
      plannedExercises: [
        { slotIndex: 0, groupId: 21, workoutId: 121, tier: 'medium', completed: false },
        { slotIndex: 1, groupId: 25, workoutId: 125, tier: 'medium', completed: false },
      ],
      completedCount: 0,
      startedAt: Date.now(),
      completedAt: null,
    };

    const runResult = makeSampleRunResult({ accuracy: 0.96, score: 910 });

    render(
      <StrictMode>
        <AppStateProvider
          storage={storage}
          initialState={{
            profile: { language: 'en', onboardingComplete: true, autonomy: 'ask' },
            activeCycle: {
              cycleId: 1,
              intensity: 'normal',
              domainWeights: { 1: 0.25, 2: 0.25, 3: 0.25, 4: 0.25 },
              totalSessions: 4,
              completedSessions: 0,
              exercisesPerSession: 2,
              brainLevelAfter: 0,
              startedAt: Date.now(),
              completedAt: null,
              status: 'active',
            },
            sessions: [session],
          }}
        >
          <Hydrated>
            <PostWorkoutScreen
              launch={{ groupId: 21, workoutId: 121, tier: 'medium', mode: 'normal', slotIndex: 0 }}
              runResult={runResult}
              onNextExercise={vi.fn()}
              onFinishSession={vi.fn()}
              onBackToShell={vi.fn()}
            />
          </Hydrated>
        </AppStateProvider>
      </StrictMode>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('review-workout-card')).toBeInTheDocument();
      expect(screen.getByTestId('post-new-best-badge')).toBeInTheDocument();
    });

    // StrictMode saved exactly 1 workout result
    const allResults = await storage.getWorkoutResults();
    expect(allResults).toHaveLength(1);

    expect(screen.getByTestId('fireworks-portrait')).toBeInTheDocument();
    expect(screen.getByTestId('score-speedometer')).toBeInTheDocument();
    expect(screen.getByTestId('post-age-percentile')).toBeInTheDocument();
    expect(screen.getByTestId('weekly-calendar')).toBeInTheDocument();
    expect(screen.getByTestId('session-progress-footer')).toBeInTheDocument();

    // Ask mode accept tier switch
    fireEvent.click(screen.getByTestId('review-accept-tier-btn'));
    await waitFor(() =>
      expect(screen.getByTestId('review-resolution-notice')).toBeInTheDocument(),
    );
    const statsAfterAccept = await storage.getExerciseStatistics(21);
    expect(statsAfterAccept?.currentTier).toBe('hard');

    // Challenge feedback face 2 -> saved
    fireEvent.click(screen.getByTestId('challenge-face-2'));
    await waitFor(() =>
      expect(screen.getByTestId('challenge-feedback-saved')).toBeInTheDocument(),
    );
    const updatedResults = await storage.getWorkoutResults();
    expect(updatedResults[0].challengeFeedback).toBe(2);

    cleanup();

    // Auto mode -> undo reverts tier switch
    const autoStorage = createIsolatedStorage();
    render(
      <AppStateProvider
        storage={autoStorage}
        initialState={{
          profile: { language: 'en', onboardingComplete: true, autonomy: 'auto' },
        }}
      >
        <Hydrated>
          <PostWorkoutScreen
            launch={{ groupId: 21, workoutId: 121, tier: 'medium', mode: 'normal' }}
            runResult={makeSampleRunResult({ accuracy: 0.96, score: 910, completedAt: Date.now() + 500 })}
            onNextExercise={vi.fn()}
            onFinishSession={vi.fn()}
            onBackToShell={vi.fn()}
          />
        </Hydrated>
      </AppStateProvider>,
    );

    await waitFor(() =>
      expect(screen.getByTestId('review-undo-tier-btn')).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByTestId('review-undo-tier-btn'));
    await waitFor(async () => {
      const stats = await autoStorage.getExerciseStatistics(21);
      expect(stats?.currentTier).toBe('medium');
    });
  });

  it('PostSessionScreen renders awards, BrainLevelBadge, cycle completion & Cycle 2+ CFQ notice, and advances cycle', async () => {
    const storage = createIsolatedStorage();
    const now = Date.now();
    const r1: WorkoutResult = {
      id: 'wr-1',
      groupId: 21,
      workoutId: 121,
      exerciseId: 'PathFinder',
      tier: 'medium',
      mode: 'normal',
      score: 700,
      normalizedPerf: 0.7,
      internalScore: 7000,
      accuracy: 0.95,
      avgReactionMs: 540,
      startDifficulty: 1,
      reachedDifficulty: 4,
      goodRuns: 3,
      badRuns: 0,
      totalRounds: 6,
      correctRounds: 6,
      durationMs: 30000,
      cycleId: 1,
      sessionIndex: 1,
      completedAt: now,
    };
    const r2: WorkoutResult = {
      ...r1,
      id: 'wr-2',
      groupId: 25,
      workoutId: 125,
      exerciseId: 'QuantumLeap',
      score: 850,
      accuracy: 0.88,
      avgReactionMs: 410,
      reachedDifficulty: 5,
    };

    const doneSession: SessionRecord = {
      id: '1:1',
      cycleId: 1,
      sessionIndex: 1,
      plannedExercises: [
        { slotIndex: 0, groupId: 21, workoutId: 121, tier: 'medium', completed: true, workoutResultId: 'wr-1' },
        { slotIndex: 1, groupId: 25, workoutId: 125, tier: 'medium', completed: true, workoutResultId: 'wr-2' },
      ],
      completedCount: 2,
      startedAt: now - 60000,
      completedAt: now,
    };

    const onComplete = vi.fn();

    render(
      <AppStateProvider
        storage={storage}
        initialState={{
          profile: { language: 'en', onboardingComplete: true },
          activeCycle: {
            cycleId: 1,
            intensity: 'normal',
            domainWeights: { 1: 0.25, 2: 0.25, 3: 0.25, 4: 0.25 },
            totalSessions: 1,
            completedSessions: 1,
            exercisesPerSession: 2,
            brainLevelAfter: 0,
            startedAt: now - 60000,
            completedAt: null,
            status: 'active',
          },
          sessions: [doneSession],
          workoutResults: [r1, r2],
        }}
      >
        <Hydrated>
          <PostSessionScreen onComplete={onComplete} />
        </Hydrated>
      </AppStateProvider>,
    );

    await waitFor(() =>
      expect(screen.getByTestId('post-session-screen')).toBeInTheDocument(),
    );
    expect(screen.getByTestId('post-session-cycle-complete')).toBeInTheDocument();
    expect(screen.getByTestId('post-session-cfq-notice')).toBeInTheDocument();
    expect(screen.getByTestId('award-best-accuracy')).toHaveTextContent('Path Finder');
    expect(screen.getByTestId('award-best-rt')).toHaveTextContent('Quantum Leap');
    expect(screen.getByTestId('post-session-summary')).toHaveTextContent('1,550');

    await act(async () => {
      fireEvent.click(screen.getByTestId('post-session-done-btn'));
    });

    await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));
    const nextCycle = await storage.getActiveCycle();
    expect(nextCycle?.cycleId).toBe(2);
    const updatedProfile = await storage.getProfile();
    expect(updatedProfile.cycle1Complete).toBe(true);
  });
});
