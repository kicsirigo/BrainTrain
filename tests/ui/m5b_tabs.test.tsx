import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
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
  within,
} from '@testing-library/react';
import { configProvider } from '../../src/config/configProvider.ts';
import { i18nService } from '../../src/i18n/index.ts';
import {
  createStorageService,
  type StorageService,
} from '../../src/persistence/exportService.ts';
import type {
  CycleRecord,
  DailyActivityRecord,
  DomainScoreSnapshot,
  SessionRecord,
  WorkoutResult,
} from '../../src/persistence/types.ts';
import { getLocalDateKey } from '../../src/personalization/adaptationService.ts';
import {
  AppShell,
  CurrentStateWidget,
  EditCyclePanel,
  type EditCycleSettings,
} from '../../src/ui/components/index.ts';
import {
  EvaluationTab,
  ExtrasTab,
  ProfileTab,
  TrainingTab,
} from '../../src/ui/screens/index.ts';
import {
  AppStateProvider,
  EXTRAS_PROGRESS_STORAGE_KEY,
  useAppState,
  type AppStateSeed,
  type LaunchExerciseRequest,
} from '../../src/ui/state/index.ts';

const MOJIBAKE_REGEX = /[õÕûÛãÃ\uFFFD]/;
const FORBIDDEN_AUTH_PAYWALL_REGEX =
  /\b(premium|passkey|oauth|billing|subscription|login|password|register|sign\s*in)\b/i;
const RAW_DOTTED_KEY_REGEX =
  /\b(common|profile|training|extras|evaluation|nav|languages|onboarding|workout|errors)\.[a-zA-Z0-9_.]+\b/;

function collectVisibleText(root: HTMLElement): string {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const parts: string[] = [];
  let node = walker.nextNode();
  while (node) {
    if (node.textContent) {
      parts.push(node.textContent);
    }
    node = walker.nextNode();
  }
  return parts.join(' ');
}

function assertNoSvgNaN(container: HTMLElement): void {
  const svgs = container.querySelectorAll('svg');
  for (const svg of Array.from(svgs)) {
    const attrsToCheck = [
      'd',
      'points',
      'cx',
      'cy',
      'r',
      'x',
      'y',
      'x1',
      'y1',
      'x2',
      'y2',
      'width',
      'height',
      'stroke-dasharray',
      'stroke-dashoffset',
    ];
    for (const el of Array.from(svg.querySelectorAll('*'))) {
      for (const attr of attrsToCheck) {
        const val = el.getAttribute(attr);
        if (val !== null) {
          expect(val).not.toContain('NaN');
          expect(val).not.toContain('Infinity');
        }
      }
    }
  }
}

let dbCounter = 0;

function createIsolatedStorage(): StorageService {
  dbCounter += 1;
  return createStorageService({
    dbName: `braintrain_m5b_test_${dbCounter}`,
    idbFactory: new IDBFactory(),
  });
}

function makeSampleSession(
  cycleId: number,
  sessionIndex: number,
  completedSlots: number[] = [],
  completedAt: number | null = null,
): SessionRecord {
  const groupIds = [25, 21, 5, 13, 1];
  return {
    id: `${cycleId}:${sessionIndex}`,
    cycleId,
    sessionIndex,
    plannedExercises: groupIds.map((groupId, idx) => ({
      slotIndex: idx,
      groupId,
      workoutId: 100 + groupId,
      tier: 'medium',
      completed: completedSlots.includes(idx),
      ...(completedSlots.includes(idx) ? { workoutResultId: `wr-${idx}` } : {}),
    })),
    completedCount: completedSlots.length,
    startedAt: 1_764_300_000_000,
    completedAt,
  };
}

function makeWorkoutResult(
  overrides: Partial<WorkoutResult> = {},
): WorkoutResult {
  return {
    id: `wr-${Math.random().toString(36).slice(2, 8)}`,
    groupId: 25,
    workoutId: 125,
    exerciseId: 'QuantumLeap',
    tier: 'medium',
    mode: 'normal',
    score: 1450,
    normalizedPerf: 0.72,
    internalScore: 7200,
    accuracy: 0.95,
    avgReactionMs: 620,
    startDifficulty: 3,
    reachedDifficulty: 5,
    goodRuns: 10,
    badRuns: 1,
    totalRounds: 11,
    correctRounds: 10,
    durationMs: 90_000,
    cycleId: 1,
    sessionIndex: 1,
    completedAt: 1_764_310_000_000,
    ...overrides,
  };
}

function StateHarness({
  onReady,
}: {
  onReady: (ctx: ReturnType<typeof useAppState>) => void;
}) {
  const ctx = useAppState();
  onReady(ctx);
  return (
    <div data-testid="state-probe">
      <span data-testid="probe-loading">{String(ctx.isLoading)}</span>
      <span data-testid="probe-lang">{ctx.profile.language}</span>
      <span data-testid="probe-theme">{ctx.profile.theme}</span>
      <span data-testid="probe-brain-level">{ctx.brainLevel}</span>
      <span data-testid="probe-chapter">{ctx.storyChapter.chapter}</span>
    </div>
  );
}

describe('M5B AppStateContext, Dashboard Widgets & 4-Tab Screens', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.lang = 'hu';
    i18nService.setLanguage('hu');
  });

  it('hydrates AppStateProvider, syncs <html lang>/data-theme, computes BrainLevel/Story, and persists across remount', async () => {
    const storage = createIsolatedStorage();
    const fixedNow = new Date(2026, 10, 28, 12, 0, 0).getTime();

    const completedCycles: CycleRecord[] = [1, 2, 3].map((id) => ({
      cycleId: id,
      intensity: 'normal',
      status: 'completed',
      totalSessions: 4,
      exercisesPerSession: 5,
      completedSessions: 4,
      brainLevelAfter: id,
      domainWeights: { 1: 0.25, 2: 0.25, 3: 0.25, 4: 0.25 },
      startedAt: fixedNow - 10_000_000 * (4 - id),
      completedAt: fixedNow - 5_000_000 * (4 - id),
    }));
    const activeCycle: CycleRecord = {
      cycleId: 4,
      intensity: 'normal',
      status: 'active',
      totalSessions: 22,
      exercisesPerSession: 5,
      completedSessions: 0,
      brainLevelAfter: 3,
      domainWeights: { 1: 0.25, 2: 0.25, 3: 0.25, 4: 0.25 },
      startedAt: fixedNow - 100_000,
      completedAt: null,
    };

    const seed: AppStateSeed = {
      profile: {
        language: 'en',
        theme: 'dark',
        ageGroup: 4,
        onboardingComplete: true,
        cycle1Complete: true,
      },
      cycles: completedCycles,
      activeCycle,
      sessions: [makeSampleSession(4, 1)],
    };

    let latestCtx!: ReturnType<typeof useAppState>;
    const { unmount } = render(
      <AppStateProvider
        storage={storage}
        now={() => fixedNow}
        initialState={seed}
      >
        <StateHarness
          onReady={(ctx) => {
            latestCtx = ctx;
          }}
        />
      </AppStateProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('probe-loading')).toHaveTextContent('false');
    });

    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(screen.getByTestId('probe-brain-level')).toHaveTextContent('3');
    expect(screen.getByTestId('probe-chapter')).toHaveTextContent('4');

    // Verify persistence across remount without initialState
    unmount();
    render(
      <AppStateProvider storage={storage} now={() => fixedNow}>
        <StateHarness
          onReady={(ctx) => {
            latestCtx = ctx;
          }}
        />
      </AppStateProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('probe-loading')).toHaveTextContent('false');
    });
    expect(latestCtx.profile.language).toBe('en');
    expect(latestCtx.profile.theme).toBe('dark');
    expect(latestCtx.profile.ageGroup).toBe(4);
    expect(latestCtx.brainLevel).toBe(3);
  });

  it('preserves completed slots/sessions on swapExercise & updateCycleSettings and supports auto + ask tier undo', async () => {
    const storage = createIsolatedStorage();
    const fixedNow = new Date(2026, 10, 28, 12, 0, 0).getTime();

    const activeCycle: CycleRecord = {
      cycleId: 2,
      intensity: 'normal',
      status: 'active',
      totalSessions: 2,
      exercisesPerSession: 5,
      completedSessions: 1,
      brainLevelAfter: 1,
      domainWeights: { 1: 0.25, 2: 0.25, 3: 0.25, 4: 0.25 },
      startedAt: fixedNow - 200_000,
      completedAt: null,
    };

    const doneSession = makeSampleSession(2, 1, [0, 1, 2, 3, 4], fixedNow - 100_000);
    const activeSession = makeSampleSession(2, 2, [0], null); // slot 0 completed

    let ctx!: ReturnType<typeof useAppState>;
    render(
      <AppStateProvider
        storage={storage}
        now={() => fixedNow}
        initialState={{
          profile: {
            onboardingComplete: true,
            cycle1Complete: true,
            autonomy: 'auto',
          },
          activeCycle,
          sessions: [doneSession, activeSession],
        }}
      >
        <StateHarness
          onReady={(c) => {
            ctx = c;
          }}
        />
      </AppStateProvider>,
    );

    await waitFor(() => expect(ctx.isLoading).toBe(false));

    // Swap slot 0 (completed) should be a no-op; swap slot 1 (uncompleted) should change groupId
    const slot0Before = ctx.currentSessionPlan[0];
    await act(async () => {
      await ctx.actions.swapExercise(0, 11);
    });
    expect(ctx.currentSessionPlan[0].groupId).toBe(slot0Before.groupId);
    expect(ctx.currentSessionPlan[0].completed).toBe(true);

    await act(async () => {
      await ctx.actions.swapExercise(1, 11);
    });
    expect(ctx.currentSessionPlan[1].groupId).toBe(11);

    // updateCycleSettings with colorblind: true preserves completed session 1 & slot 0, excludes UsesColors (25, 5)
    await act(async () => {
      await ctx.actions.updateCycleSettings({
        colorblind: true,
        domainFocus: { 1: 40, 2: 20, 3: 20, 4: 20 },
      });
    });

    const reloadedSession1 = await storage.getSession(2, 1);
    expect(reloadedSession1?.completedAt).toBe(doneSession.completedAt);
    expect(ctx.currentSessionPlan[0].completed).toBe(true);
    expect(ctx.currentSessionPlan[0].groupId).toBe(25); // preserved verbatim
    for (const slot of ctx.currentSessionPlan.slice(1)) {
      const meta = configProvider.getExerciseMeta(slot.groupId);
      expect(meta.accessibility.UsesColors).toBe(false);
    }

    // Auto mode tier upgrade + undoLastTierSwitch reverts currentTier and uncompleted slots
    await act(async () => {
      await ctx.actions.recordWorkoutCompletion(
        makeWorkoutResult({
          groupId: 11,
          workoutId: 111,
          exerciseId: 'Symbolism',
          tier: 'medium',
          accuracy: 0.96, // >= 0.9 -> upgrades medium -> hard
          completedAt: fixedNow,
        }),
      );
    });
    expect(ctx.exerciseStatsMap[11]?.currentTier).toBe('hard');
    expect(ctx.lastAutoTierSwitch).toEqual({
      groupId: 11,
      fromTier: 'medium',
      toTier: 'hard',
    });

    await act(async () => {
      await ctx.actions.undoLastTierSwitch(11);
    });
    expect(ctx.exerciseStatsMap[11]?.currentTier).toBe('medium');

    // Ask mode tier confirmation + undoLastTierSwitch
    await act(async () => {
      await ctx.actions.updateProfile({ autonomy: 'ask' });
      await ctx.actions.recordWorkoutCompletion(
        makeWorkoutResult({
          id: 'wr-ask-1',
          groupId: 21,
          workoutId: 121,
          exerciseId: 'PathFinder',
          tier: 'medium',
          accuracy: 0.96,
          completedAt: fixedNow + 1000,
        }),
      );
    });
    expect(ctx.exerciseStatsMap[21]?.pendingFollowup?.toTier).toBe('hard');
    await act(async () => {
      await ctx.actions.applyTierSwitch(21, true);
    });
    expect(ctx.exerciseStatsMap[21]?.currentTier).toBe('hard');

    await act(async () => {
      await ctx.actions.undoLastTierSwitch(21);
    });
    expect(ctx.exerciseStatsMap[21]?.currentTier).toBe('medium');
  });

  it('TrainingTab renders DashboardStoryAnimation, CurrentStateWidget, DailyBoosterWidget & SessionProgressFooter in hu & en', async () => {
    const storage = createIsolatedStorage();
    const fixedNow = new Date(2026, 10, 28, 12, 0, 0).getTime();
    const onLaunchWorkout = vi.fn<(req: LaunchExerciseRequest) => void>();
    const onOpenExtras = vi.fn();

    let ctx!: ReturnType<typeof useAppState>;
    const { container } = render(
      <AppStateProvider
        storage={storage}
        now={() => fixedNow}
        initialState={{
          profile: { language: 'hu', onboardingComplete: true },
          activeCycle: {
            cycleId: 1,
            intensity: 'normal',
            status: 'active',
            totalSessions: 4,
            exercisesPerSession: 5,
            completedSessions: 0,
            brainLevelAfter: 0,
            domainWeights: { 1: 0.25, 2: 0.25, 3: 0.25, 4: 0.25 },
            startedAt: fixedNow - 10_000,
            completedAt: null,
          },
          sessions: [makeSampleSession(1, 1, [0])],
        }}
      >
        <StateHarness
          onReady={(c) => {
            ctx = c;
          }}
        />
        <AppShell activeTab="training" onSelectTab={vi.fn()}>
          <TrainingTab
            onLaunchWorkout={onLaunchWorkout}
            onOpenExtras={onOpenExtras}
          />
        </AppShell>
      </AppStateProvider>,
    );

    await waitFor(() => expect(ctx.isLoading).toBe(false));

    expect(screen.getByTestId('brain-level-badge')).toBeInTheDocument();
    expect(screen.getByTestId('dashboard-story')).toBeInTheDocument();
    expect(screen.getByTestId('current-state-widget')).toBeInTheDocument();
    expect(screen.getByTestId('daily-booster-widget')).toBeInTheDocument();
    expect(screen.getByTestId('session-progress-footer')).toBeInTheDocument();
    expect(screen.getByTestId('session-progress-count')).toHaveTextContent('1 / 5');
    assertNoSvgNaN(container);

    // Open Story modal and browse chapters 1..34
    fireEvent.click(screen.getByTestId('story-read-more-btn'));
    expect(screen.getByTestId('story-chapter-modal')).toBeInTheDocument();
    expect(screen.getByTestId('story-chapter-pill-1')).not.toBeDisabled();
    expect(screen.getByTestId('story-chapter-pill-34')).toBeDisabled();
    fireEvent.click(screen.getByTestId('modal-close-btn'));
    expect(screen.queryByTestId('story-chapter-modal')).not.toBeInTheDocument();

    // Daily Booster complete toggle & open lesson
    fireEvent.click(screen.getByTestId('daily-booster-complete-btn'));
    expect(screen.getByTestId('daily-booster-complete-btn')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    fireEvent.click(screen.getByTestId('daily-booster-open-btn'));
    expect(onOpenExtras).toHaveBeenCalledWith(
      expect.objectContaining({ subTab: 'lessons' }),
    );

    // Launch workout via footer CTA (launches first incomplete slotIndex=1, groupId=21)
    fireEvent.click(screen.getByTestId('session-footer-cta'));
    expect(onLaunchWorkout).toHaveBeenCalledWith(
      expect.objectContaining({
        groupId: 21,
        slotIndex: 1,
        mode: 'normal',
      }),
    );

    // Reactive language switch hu -> en without reload
    await act(async () => {
      await ctx.actions.setLanguage('en');
    });
    expect(screen.getByTestId('nav-tab-training')).toHaveTextContent('Training');
    expect(screen.getByTestId('session-footer-cta')).toHaveTextContent(
      'Continue Session',
    );
  });

  it('ExtrasTab exposes all 10 unlocked categories, interactive quizzes, and all 21 games with safe assessment/mode/accessibility handling', async () => {
    const storage = createIsolatedStorage();
    const onLaunchFreePlay = vi.fn<(req: LaunchExerciseRequest) => void>();

    let ctx!: ReturnType<typeof useAppState>;
    render(
      <AppStateProvider
        storage={storage}
        initialState={{
          profile: { language: 'en', onboardingComplete: true },
        }}
      >
        <StateHarness
          onReady={(c) => {
            ctx = c;
          }}
        />
        <ExtrasTab onLaunchFreePlay={onLaunchFreePlay} />
      </AppStateProvider>,
    );

    await waitFor(() => expect(ctx.isLoading).toBe(false));

    // All 10 categories unlocked & rendered
    const cats = configProvider.getExtrasCatalog();
    expect(cats).toHaveLength(10);
    for (const c of cats) {
      expect(screen.getByTestId(`extras-category-${c.id}`)).toBeInTheDocument();
    }

    // Read a lesson and mark complete
    fireEvent.click(screen.getByTestId('extras-lesson-btn-body_1'));
    expect(screen.getByTestId('extras-lesson-reader')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('lesson-mark-read-btn'));
    expect(ctx.extrasProgress.completedLessonIds).toContain('body_1');

    // Start quiz, answer questions, verify feedback & result + retake
    fireEvent.click(screen.getByTestId('lesson-start-quiz-btn'));
    expect(screen.getByTestId('extras-quiz-view')).toBeInTheDocument();
    const bodyQuiz = cats[0].quiz;
    const wrongIdx = bodyQuiz[0].correctIndex === 0 ? 1 : 0;
    fireEvent.click(screen.getByTestId(`quiz-option-${wrongIdx}`));
    expect(screen.getByTestId('quiz-feedback')).toHaveTextContent('Not quite');
    fireEvent.click(screen.getByTestId('quiz-next-btn'));
    fireEvent.click(
      screen.getByTestId(`quiz-option-${bodyQuiz[1].correctIndex}`),
    );
    expect(screen.getByTestId('quiz-feedback')).toHaveTextContent('Correct!');
    fireEvent.click(screen.getByTestId('quiz-next-btn'));
    expect(screen.getByTestId('extras-quiz-result')).toHaveTextContent('1 / 2');
    fireEvent.click(screen.getByTestId('quiz-retake-btn'));
    expect(screen.getByTestId('quiz-option-0')).not.toBeDisabled();

    // Switch to 21-game Catalog
    fireEvent.click(screen.getByTestId('extras-subtab-catalog'));
    expect(screen.getAllByTestId(/^catalog-game-/)).toHaveLength(21);

    // Filter by domain 4 (Memory)
    fireEvent.click(screen.getByTestId('catalog-filter-domain-4'));
    expect(screen.getAllByTestId(/^catalog-game-/).length).toBeLessThan(21);
    fireEvent.click(screen.getByTestId('catalog-filter-all'));
    expect(screen.getAllByTestId(/^catalog-game-/)).toHaveLength(21);

    // Mode & Tier selection + launch active game & assessmentOnly game (33, 34)
    fireEvent.click(screen.getByTestId('catalog-mode-practice'));
    fireEvent.click(screen.getByTestId('catalog-tier-hard'));
    fireEvent.click(screen.getByTestId('catalog-launch-25'));
    expect(onLaunchFreePlay).toHaveBeenLastCalledWith(
      expect.objectContaining({
        groupId: 25,
        workoutId: 325,
        tier: 'hard',
        mode: 'practice',
      }),
    );

    fireEvent.click(screen.getByTestId('catalog-mode-survivor'));
    fireEvent.click(screen.getByTestId('catalog-launch-33')); // MissingLink (assessmentOnly)
    expect(onLaunchFreePlay).toHaveBeenLastCalledWith(
      expect.objectContaining({
        groupId: 33,
        workoutId: 1133,
        tier: 'assessment',
        mode: 'assessment',
      }),
    );

    // Accessibility filter (colorblind excludes 3 UsesColors games -> 18)
    await act(async () => {
      await ctx.actions.updateProfile({ colorblind: true });
    });
    expect(screen.getByTestId('catalog-excluded-banner')).toBeInTheDocument();
    expect(screen.getAllByTestId(/^catalog-game-/)).toHaveLength(18);
    expect(screen.queryByTestId('catalog-game-23')).not.toBeInTheDocument();

    // Toggle show excluded restores all 21
    fireEvent.click(screen.getByTestId('catalog-show-excluded-toggle'));
    expect(screen.getAllByTestId(/^catalog-game-/)).toHaveLength(21);
  });

  it('EvaluationTab renders empty and seeded Performance charts, non-duplicated streak, CFQ, and 16 Achievements', async () => {
    const emptyStorage = createIsolatedStorage();
    let emptyCtx!: ReturnType<typeof useAppState>;
    const { container: emptyContainer, unmount: unmountEmpty } = render(
      <AppStateProvider
        storage={emptyStorage}
        initialState={{ profile: { language: 'hu', onboardingComplete: true } }}
      >
        <StateHarness
          onReady={(c) => {
            emptyCtx = c;
          }}
        />
        <EvaluationTab />
      </AppStateProvider>,
    );
    await waitFor(() => expect(emptyCtx.isLoading).toBe(false));
    expect(screen.getByTestId('domain-chart-empty')).toBeInTheDocument();
    expect(screen.getByTestId('line-chart-empty')).toBeInTheDocument();
    expect(screen.getByTestId('eval-cfq-empty')).toBeInTheDocument();
    expect(screen.getByTestId('weekly-streak-count')).toHaveTextContent('0');
    assertNoSvgNaN(emptyContainer);
    unmountEmpty();

    // Seeded state
    const seededStorage = createIsolatedStorage();
    const fixedNow = new Date(2026, 10, 28, 12, 0, 0).getTime();
    const todayKey = getLocalDateKey(fixedNow);
    const yesterdayKey = getLocalDateKey(fixedNow - 86_400_000);

    const activities: DailyActivityRecord[] = [
      {
        key: `activity:${yesterdayKey}`,
        kind: 'activity',
        dateKey: yesterdayKey,
        workoutsCompleted: 2,
        sessionsCompleted: 1,
        totalDurationMs: 180_000,
        playMinutesOfDay: [600],
        isWeekend: false,
        updatedAt: fixedNow - 86_400_000,
      },
      {
        key: `activity:${todayKey}`,
        kind: 'activity',
        dateKey: todayKey,
        workoutsCompleted: 1,
        sessionsCompleted: 0,
        totalDurationMs: 90_000,
        playMinutesOfDay: [720],
        isWeekend: true,
        updatedAt: fixedNow,
      },
    ];

    const domainSnapshot: DomainScoreSnapshot = {
      id: 'ds-1',
      cycleId: 1,
      scores: { 1: 7200, 2: 5100, 3: 6800, 4: 6400 },
      weakestDomain: 2,
      avgRelativePerf: 0.64,
      source: 'assessment_c1',
      recordedAt: fixedNow - 50_000,
    };

    let seededCtx!: ReturnType<typeof useAppState>;
    const { container } = render(
      <AppStateProvider
        storage={seededStorage}
        now={() => fixedNow}
        initialState={{
          profile: { language: 'hu', ageGroup: 3, onboardingComplete: true },
          domainScores: domainSnapshot,
          dailyActivities: activities,
          workoutResults: [
            makeWorkoutResult({ id: 'r1', groupId: 25, score: 1200, completedAt: fixedNow - 20_000 }),
            makeWorkoutResult({ id: 'r2', groupId: 25, score: 1650, completedAt: fixedNow - 10_000 }),
            makeWorkoutResult({ id: 'r3', groupId: 21, workoutId: 121, exerciseId: 'PathFinder', score: 900, completedAt: fixedNow }),
          ],
          cfqResults: [
            {
              id: 'cfq-1',
              cycleId: 2,
              answers: {},
              subscales: { 101: 2400, 102: 3100, 103: 1800 },
              completedAt: fixedNow - 5000,
            },
          ],
          achievements: [{ id: 'first_workout', unlockedAt: fixedNow - 20_000 }],
        }}
      >
        <StateHarness
          onReady={(c) => {
            seededCtx = c;
          }}
        />
        <EvaluationTab />
      </AppStateProvider>,
    );

    await waitFor(() => expect(seededCtx.isLoading).toBe(false));

    expect(screen.getByTestId('domain-chart-svg')).toBeInTheDocument();
    expect(screen.getByTestId('domain-evaluation-svg')).toBeInTheDocument();
    expect(screen.getByTestId('age-group-chip')).toBeInTheDocument();
    expect(screen.getByTestId('line-chart-svg')).toBeInTheDocument();
    // Streak label should NOT duplicate the number (e.g. "2" + "napos sorozat", not "2 2 napos sorozat")
    const weeklyCal = screen.getByTestId('weekly-calendar');
    expect(screen.getByTestId('weekly-streak-count')).toHaveTextContent('2');
    expect(weeklyCal).toHaveTextContent('napos sorozat');
    expect(weeklyCal.textContent).not.toContain('2 2');
    expect(weeklyCal.textContent).not.toContain('22');

    // Change game select dropdown
    fireEvent.change(screen.getByTestId('eval-game-select'), {
      target: { value: '25' },
    });
    expect(screen.getByTestId('line-chart-svg')).toBeInTheDocument();
    assertNoSvgNaN(container);

    // Switch to Achievements sub-tab
    fireEvent.click(screen.getByTestId('eval-subtab-achievements'));
    expect(screen.getByTestId('achievements-summary')).toHaveTextContent('1 / 16');
    expect(screen.getAllByTestId(/^achievement-card-/)).toHaveLength(16);
    expect(screen.getByTestId('achievement-card-first_workout')).toHaveAttribute(
      'data-unlocked',
      'true',
    );
    fireEvent.click(screen.getByTestId('achievement-filter-streak'));
    expect(screen.getAllByTestId(/^achievement-card-/)).toHaveLength(3);
  });

  it('ProfileTab & EditCyclePanel normalize sliders to 100%, filter games, sync settings, export/import JSON, and reset via confirmation Modal', async () => {
    // 1) Isolated EditCyclePanel slider normalization including otherSum === 0 fallback
    const onSaveMock = vi.fn<(s: EditCycleSettings) => void>();
    const { unmount: unmountEditPanel } = render(
      <EditCyclePanel
        value={{
          domainFocus: { 1: 25, 2: 25, 3: 25, 4: 25 },
          intensity: 'normal',
          autonomy: 'auto',
          colorblind: false,
          dyscalculia: false,
        }}
        onSave={onSaveMock}
      />,
    );

    fireEvent.change(screen.getByTestId('domain-slider-1'), {
      target: { value: '70' },
    });
    const sumAfter70 = [1, 2, 3, 4].reduce(
      (acc, d) =>
        acc +
        Number.parseInt(
          screen.getByTestId(`domain-focus-val-${d}`).textContent ?? '0',
          10,
        ),
      0,
    );
    expect(sumAfter70).toBe(100);

    fireEvent.change(screen.getByTestId('domain-slider-1'), {
      target: { value: '100' },
    });
    expect(screen.getByTestId('domain-focus-val-2')).toHaveTextContent('0%');

    // Step down from 100 when others are 0 -> equal split 40 / 20 / 20 / 20
    fireEvent.change(screen.getByTestId('domain-slider-1'), {
      target: { value: '40' },
    });
    expect(screen.getByTestId('domain-focus-val-1')).toHaveTextContent('40%');
    expect(screen.getByTestId('domain-focus-val-2')).toHaveTextContent('20%');
    expect(screen.getByTestId('domain-focus-val-3')).toHaveTextContent('20%');
    expect(screen.getByTestId('domain-focus-val-4')).toHaveTextContent('20%');

    fireEvent.click(screen.getByTestId('edit-cycle-rebalance-btn'));
    expect(screen.getByTestId('domain-focus-val-1')).toHaveTextContent('25%');

    // Accessibility eligible count live update (19 -> 16 -> 13)
    expect(screen.getByTestId('eligible-count-notice')).toHaveTextContent('19');
    fireEvent.click(screen.getByTestId('toggle-colorblind'));
    expect(screen.getByTestId('eligible-count-notice')).toHaveTextContent('16');
    fireEvent.click(screen.getByTestId('toggle-dyscalculia'));
    expect(screen.getByTestId('eligible-count-notice')).toHaveTextContent('13');

    fireEvent.click(screen.getByTestId('edit-cycle-save-btn'));
    expect(onSaveMock).toHaveBeenCalledWith(
      expect.objectContaining({
        domainFocus: { 1: 25, 2: 25, 3: 25, 4: 25 },
        colorblind: true,
        dyscalculia: true,
      }),
    );
    unmountEditPanel();

    // 2) Full ProfileTab integration
    const storage = createIsolatedStorage();
    let ctx!: ReturnType<typeof useAppState>;
    render(
      <AppStateProvider
        storage={storage}
        initialState={{
          profile: {
            language: 'hu',
            ageGroup: 3,
            onboardingComplete: true,
          },
          extrasProgress: {
            completedLessonIds: ['body_1'],
          },
        }}
      >
        <StateHarness
          onReady={(c) => {
            ctx = c;
          }}
        />
        <ProfileTab />
      </AppStateProvider>,
    );

    await waitFor(() => expect(ctx.isLoading).toBe(false));

    // Theme, language, sound, TTS, age group, reminder clamp
    fireEvent.click(screen.getByTestId('theme-dark'));
    await waitFor(() => {
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    });

    fireEvent.click(screen.getByTestId('lang-en'));
    await waitFor(() => {
      expect(document.documentElement.lang).toBe('en');
    });

    fireEvent.click(screen.getByTestId('toggle-sound'));
    await waitFor(() => expect(ctx.profile.soundEnabled).toBe(false));

    fireEvent.click(screen.getByTestId('toggle-tts'));
    await waitFor(() => expect(ctx.profile.ttsEnabled).toBe(false));

    fireEvent.change(screen.getByTestId('profile-age-group'), {
      target: { value: '6' },
    });
    await waitFor(() => expect(ctx.profile.ageGroup).toBe(6));

    // Clamping reminder input 04:00 -> 06:00 (360 min)
    fireEvent.change(screen.getByTestId('reminder-weekday-input'), {
      target: { value: '04:00' },
    });
    await waitFor(() => expect(ctx.profile.reminderWeekdayMin).toBe(360));
    expect(screen.getByTestId('reminder-weekday-display')).toHaveTextContent(
      '06:00',
    );

    // Export JSON
    fireEvent.click(screen.getByTestId('export-json-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('export-json-preview')).toBeInTheDocument();
    });
    const exportedRaw =
      screen.getByTestId('export-json-preview').textContent ?? '';
    expect(exportedRaw).toContain('"app": "BrainTrain"');

    // Invalid JSON import shows error without wiping profile
    const badFile = new File(['{not valid json'], 'bad.json', {
      type: 'application/json',
    });
    fireEvent.change(screen.getByTestId('import-json-input'), {
      target: { files: [badFile] },
    });
    await waitFor(() => {
      expect(screen.getByTestId('local-data-error')).toBeInTheDocument();
    });
    expect(ctx.profile.ageGroup).toBe(6);

    // Valid JSON import restores snapshot
    const goodFile = new File([exportedRaw], 'backup.json', {
      type: 'application/json',
    });
    fireEvent.change(screen.getByTestId('import-json-input'), {
      target: { files: [goodFile] },
    });
    await waitFor(() => {
      expect(screen.getByTestId('local-data-status')).toBeInTheDocument();
    });

    // Reset Data modal: Cancel preserves data, Confirm wipes all local data + extrasProgress
    fireEvent.click(screen.getByTestId('reset-data-btn'));
    expect(screen.getByTestId('modal-dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('reset-cancel-btn'));
    expect(screen.queryByTestId('modal-dialog')).not.toBeInTheDocument();
    expect(ctx.profile.ageGroup).toBe(6);

    fireEvent.click(screen.getByTestId('reset-data-btn'));
    fireEvent.click(screen.getByTestId('reset-confirm-btn'));
    await waitFor(() => {
      expect(ctx.profile.ageGroup).toBe(3);
      expect(ctx.profile.onboardingComplete).toBe(false);
    });
    expect(localStorage.getItem(EXTRAS_PROGRESS_STORAGE_KEY)).toBeNull();
  });

  it('contains zero Auth/Paywall UI, zero mojibake, zero raw dotted keys across all 4 tabs in hu & en, and preserves M5A/dark-contrast CSS rules', async () => {
    const tokensCss = readFileSync(
      resolve(process.cwd(), 'src/ui/theme/tokens.css'),
      'utf-8',
    );
    const globalCss = readFileSync(
      resolve(process.cwd(), 'src/ui/theme/global.css'),
      'utf-8',
    );
    expect(tokensCss).toContain('--color-accent: #0D77B5');
    expect(tokensCss).toContain('--color-primary: #8DD5E7');
    expect(tokensCss).toContain('--accent-text: #0B6CA6');
    expect(tokensCss).toContain('--accent-text: var(--color-primary)');

    expect(globalCss).toContain('440px');
    expect(globalCss).toContain('tabular-nums');
    expect(globalCss).toContain('overflow-x: clip');
    expect(globalCss).toContain('button.bt-session-pill');
    expect(globalCss).toContain('.bt-widget-grid-2x2');
    expect(globalCss).toContain('.bt-booster-steps');
    expect(globalCss).toContain('.bt-file-btn:focus-within');
    expect(globalCss).toContain('color: var(--accent-text)');

    for (const lang of ['hu', 'en'] as const) {
      const storage = createIsolatedStorage();
      let ctx!: ReturnType<typeof useAppState>;
      const { container, unmount } = render(
        <AppStateProvider
          storage={storage}
          initialState={{ profile: { language: lang, onboardingComplete: true } }}
        >
          <StateHarness
            onReady={(c) => {
              ctx = c;
            }}
          />
          <TrainingTab />
          <ExtrasTab />
          <EvaluationTab />
          <ProfileTab />
        </AppStateProvider>,
      );
      await waitFor(() => expect(ctx.isLoading).toBe(false));

      expect(screen.getByTestId('lang-hu')).toHaveTextContent('Magyar');
      expect(screen.getByTestId('lang-en')).toHaveTextContent('English');

      if (lang === 'hu') {
        expect(screen.getByTestId('toggle-colorblind')).toHaveTextContent('Ki');
        expect(screen.getByTestId('toggle-dyscalculia')).toHaveTextContent('Ki');
        expect(screen.getByTestId('toggle-sound')).toHaveTextContent('Be');
        expect(screen.getByTestId('toggle-tts')).toHaveTextContent('Be');
      } else {
        expect(screen.getByTestId('toggle-colorblind')).toHaveTextContent('Off');
        expect(screen.getByTestId('toggle-dyscalculia')).toHaveTextContent('Off');
        expect(screen.getByTestId('toggle-sound')).toHaveTextContent('On');
        expect(screen.getByTestId('toggle-tts')).toHaveTextContent('On');
      }

      const text = collectVisibleText(container);
      expect(FORBIDDEN_AUTH_PAYWALL_REGEX.test(text)).toBe(false);
      expect(MOJIBAKE_REGEX.test(text)).toBe(false);
      expect(text.match(RAW_DOTTED_KEY_REGEX)).toBeNull();
      assertNoSvgNaN(container);
      unmount();
    }
  });

  it('recordWorkoutCompletion with slotIndex in auto mode preserves completed slot in storage AND updates uncompleted matching slots tier', async () => {
    const storage = createIsolatedStorage();
    const fixedNow = new Date(2026, 10, 28, 12, 0, 0).getTime();

    const activeCycle: CycleRecord = {
      cycleId: 2,
      intensity: 'normal',
      status: 'active',
      totalSessions: 2,
      exercisesPerSession: 5,
      completedSessions: 0,
      brainLevelAfter: 1,
      domainWeights: { 1: 0.25, 2: 0.25, 3: 0.25, 4: 0.25 },
      startedAt: fixedNow - 100_000,
      completedAt: null,
    };

    // Session 1 has groupId=11 at slot 1 and slot 3; Session 2 also has groupId=11 at slot 0
    const session1: SessionRecord = {
      id: '2:1',
      cycleId: 2,
      sessionIndex: 1,
      plannedExercises: [
        { slotIndex: 0, groupId: 25, workoutId: 125, tier: 'medium', completed: true, workoutResultId: 'wr-0' },
        { slotIndex: 1, groupId: 11, workoutId: 111, tier: 'medium', completed: false },
        { slotIndex: 2, groupId: 5, workoutId: 105, tier: 'medium', completed: false },
        { slotIndex: 3, groupId: 11, workoutId: 111, tier: 'medium', completed: false },
        { slotIndex: 4, groupId: 1, workoutId: 101, tier: 'medium', completed: false },
      ],
      completedCount: 1,
      startedAt: fixedNow - 50_000,
      completedAt: null,
    };
    const session2: SessionRecord = {
      id: '2:2',
      cycleId: 2,
      sessionIndex: 2,
      plannedExercises: [
        { slotIndex: 0, groupId: 11, workoutId: 111, tier: 'medium', completed: false },
        { slotIndex: 1, groupId: 21, workoutId: 121, tier: 'medium', completed: false },
        { slotIndex: 2, groupId: 5, workoutId: 105, tier: 'medium', completed: false },
        { slotIndex: 3, groupId: 13, workoutId: 113, tier: 'medium', completed: false },
        { slotIndex: 4, groupId: 1, workoutId: 101, tier: 'medium', completed: false },
      ],
      completedCount: 0,
      startedAt: fixedNow - 50_000,
      completedAt: null,
    };

    let ctx!: ReturnType<typeof useAppState>;
    render(
      <AppStateProvider
        storage={storage}
        now={() => fixedNow}
        initialState={{
          profile: {
            onboardingComplete: true,
            cycle1Complete: true,
            autonomy: 'auto',
          },
          activeCycle,
          sessions: [session1, session2],
        }}
      >
        <StateHarness
          onReady={(c) => {
            ctx = c;
          }}
        />
      </AppStateProvider>,
    );

    await waitFor(() => expect(ctx.isLoading).toBe(false));

    const res = makeWorkoutResult({
      id: 'wr-slot1-auto',
      groupId: 11,
      workoutId: 111,
      exerciseId: 'Symbolism',
      tier: 'medium',
      mode: 'normal',
      accuracy: 0.96, // triggers medium -> hard upgrade in auto mode
      cycleId: 2,
      sessionIndex: 1,
      completedAt: fixedNow,
    });

    await act(async () => {
      await ctx.actions.recordWorkoutCompletion(res, { slotIndex: 1 });
    });

    expect(ctx.exerciseStatsMap[11]?.currentTier).toBe('hard');
    // Completed slot 1 must remain completed in both state and storage
    expect(ctx.currentSessionPlan[1].completed).toBe(true);
    expect(ctx.currentSessionPlan[1].workoutResultId).toBe('wr-slot1-auto');
    expect(ctx.currentSessionPlan[1].tier).toBe('medium');

    // Uncompleted matching slot 3 in session 1 and slot 0 in session 2 must update to hard
    expect(ctx.currentSessionPlan[3].completed).toBe(false);
    expect(ctx.currentSessionPlan[3].tier).toBe('hard');

    const persistedS1 = await storage.getSession(2, 1);
    expect(persistedS1?.completedCount).toBe(2);
    expect(persistedS1?.plannedExercises[1].completed).toBe(true);
    expect(persistedS1?.plannedExercises[1].workoutResultId).toBe('wr-slot1-auto');
    expect(persistedS1?.plannedExercises[3].tier).toBe('hard');
    expect(persistedS1?.plannedExercises[3].workoutId).toBe(311);

    const persistedS2 = await storage.getSession(2, 2);
    expect(persistedS2?.plannedExercises[0].tier).toBe('hard');
    expect(persistedS2?.plannedExercises[0].workoutId).toBe(311);
  });

  it('updateCycleSettings deletes orphaned uncompleted sessions 19..22 when shrinking Cycle 2+ from normal (22) to easy (18)', async () => {
    const storage = createIsolatedStorage();
    const fixedNow = new Date(2026, 10, 28, 12, 0, 0).getTime();

    const activeCycle: CycleRecord = {
      cycleId: 2,
      intensity: 'normal',
      status: 'active',
      totalSessions: 22,
      exercisesPerSession: 5,
      completedSessions: 1,
      brainLevelAfter: 1,
      domainWeights: { 1: 0.25, 2: 0.25, 3: 0.25, 4: 0.25 },
      startedAt: fixedNow - 100_000,
      completedAt: null,
    };

    const sessions: SessionRecord[] = Array.from({ length: 22 }, (_, i) => {
      const idx = i + 1;
      return idx === 1
        ? makeSampleSession(2, 1, [0, 1, 2, 3, 4], fixedNow - 50_000)
        : makeSampleSession(2, idx);
    });

    let ctx!: ReturnType<typeof useAppState>;
    render(
      <AppStateProvider
        storage={storage}
        now={() => fixedNow}
        initialState={{
          profile: {
            onboardingComplete: true,
            cycle1Complete: true,
            intensity: 'normal',
          },
          activeCycle,
          sessions,
        }}
      >
        <StateHarness
          onReady={(c) => {
            ctx = c;
          }}
        />
      </AppStateProvider>,
    );

    await waitFor(() => expect(ctx.isLoading).toBe(false));
    expect(await storage.getSessionsByCycle(2)).toHaveLength(22);

    await act(async () => {
      await ctx.actions.updateCycleSettings({ intensity: 'easy' });
    });

    const afterSessions = await storage.getSessionsByCycle(2);
    expect(afterSessions).toHaveLength(18);
    expect(afterSessions.map((s) => s.sessionIndex)).toEqual(
      Array.from({ length: 18 }, (_, i) => i + 1),
    );
    expect(ctx.activeCycle?.totalSessions).toBe(18);
    expect(ctx.cycleSessions).toHaveLength(18);
    expect(await storage.getSession(2, 19)).toBeNull();
    expect(await storage.getSession(2, 22)).toBeNull();
  });

  it('unlocks extras_master achievement reliably under React 19 StrictMode when all 10 categories lessons & quizzes complete', async () => {
    const storage = createIsolatedStorage();
    const fixedNow = new Date(2026, 10, 28, 12, 0, 0).getTime();
    const categories = configProvider.getExtrasCatalog();
    expect(categories).toHaveLength(10);

    let ctx!: ReturnType<typeof useAppState>;
    render(
      <StrictMode>
        <AppStateProvider
          storage={storage}
          now={() => fixedNow}
          initialState={{
            profile: { language: 'en', onboardingComplete: true },
          }}
        >
          <StateHarness
            onReady={(c) => {
              ctx = c;
            }}
          />
        </AppStateProvider>
      </StrictMode>,
    );

    await waitFor(() => expect(ctx.isLoading).toBe(false));

    await act(async () => {
      for (const cat of categories) {
        for (const lesson of cat.lessons) {
          await ctx.actions.markExtraLessonComplete(lesson.id);
        }
        await ctx.actions.recordExtraQuizResult(
          cat.id,
          cat.quiz.length,
          cat.quiz.length,
        );
      }
    });

    await waitFor(() => {
      expect(ctx.achievements.some((a) => a.id === 'extras_master')).toBe(true);
    });
    const storedAchievements = await storage.getAchievements();
    expect(storedAchievements.some((a) => a.id === 'extras_master')).toBe(true);
  });

  it('handles minor polish: CurrentStateWidget tier/streak semantics, no double-count on completed cycles, practice exclusion, and ARIA progressbar/tabpanel', async () => {
    // 1) CurrentStateWidget cell 4 shows tier as primary value and streak as sub-label
    const { unmount: unmountWidget } = render(
      <CurrentStateWidget
        brainLevel={4}
        cycleId={2}
        sessionIndex={3}
        totalSessions={22}
        focusDomainId={1}
        nextExerciseMeta={configProvider.getExerciseMeta(25)}
        nextExerciseTier="hard"
        streakDays={5}
      />,
    );
    const widget = screen.getByTestId('current-state-widget');
    const cells = widget.querySelectorAll('.bt-widget-cell');
    expect(cells).toHaveLength(4);
    expect(cells[3].querySelector('.bt-widget-cell__label')).toHaveTextContent(
      'Aktuális kategória',
    );
    expect(cells[3].querySelector('.bt-widget-cell__value')).toHaveTextContent(
      'Nehéz',
    );
    expect(cells[3].querySelector('.bt-widget-cell__sub')).toHaveTextContent(
      '5 napos sorozat',
    );
    unmountWidget();

    // 2) EvaluationTab: no double counting when activeCycle is null (completed cycle only) + practice runs excluded from bestScore/avgAccuracy/LineChart + ARIA attributes
    const storage = createIsolatedStorage();
    const fixedNow = new Date(2026, 10, 28, 12, 0, 0).getTime();

    const completedCycle: CycleRecord = {
      cycleId: 1,
      intensity: 'normal',
      status: 'completed',
      totalSessions: 4,
      exercisesPerSession: 5,
      completedSessions: 4,
      brainLevelAfter: 1,
      domainWeights: { 1: 0.25, 2: 0.25, 3: 0.25, 4: 0.25 },
      startedAt: fixedNow - 200_000,
      completedAt: fixedNow - 10_000,
    };
    const completedSessions = [1, 2, 3, 4].map((idx) =>
      makeSampleSession(1, idx, [0, 1, 2, 3, 4], fixedNow - 20_000 + idx * 1000),
    );

    let ctx!: ReturnType<typeof useAppState>;
    render(
      <AppStateProvider
        storage={storage}
        now={() => fixedNow}
        initialState={{
          profile: { language: 'en', onboardingComplete: true, cycle1Complete: true },
          cycles: [completedCycle],
          sessions: completedSessions,
          workoutResults: [
            makeWorkoutResult({
              id: 'wr-practice-only',
              groupId: 25,
              mode: 'practice',
              score: 0,
              accuracy: 0.1,
              normalizedPerf: 0,
              completedAt: fixedNow,
            }),
          ],
          cfqResults: [
            {
              id: 'cfq-a11y',
              cycleId: 2,
              answers: {},
              subscales: { 101: 3000, 102: 4000, 103: 2500 },
              completedAt: fixedNow - 5000,
            },
          ],
        }}
      >
        <StateHarness
          onReady={(c) => {
            ctx = c;
          }}
        />
        <EvaluationTab />
        <ExtrasTab />
      </AppStateProvider>,
    );

    await waitFor(() => expect(ctx.isLoading).toBe(false));

    // Must be 4 (not 8) when cycle 1 is completed and activeCycle is null
    expect(screen.getByTestId('kpi-sessions-completed')).toHaveTextContent('4');
    // Practice-only workout excluded from scored KPIs & LineChart
    expect(screen.getByTestId('kpi-best-score')).toHaveTextContent('No data');
    expect(screen.getByTestId('kpi-avg-accuracy')).toHaveTextContent('No data');
    expect(screen.getByTestId('line-chart-empty')).toBeInTheDocument();

    // Verify tabpanel & progressbar ARIA wiring in EvaluationTab & ExtrasTab
    const evalPanel = screen.getByTestId('eval-performance-panel');
    expect(evalPanel).toHaveAttribute('role', 'tabpanel');
    expect(screen.getByTestId('eval-subtab-performance')).toHaveAttribute(
      'aria-controls',
      evalPanel.id,
    );
    const evalProgressBars = within(screen.getByTestId('eval-cfq-card')).getAllByRole(
      'progressbar',
    );
    expect(evalProgressBars).toHaveLength(3);
    expect(evalProgressBars[0]).toHaveAttribute('aria-valuenow', '3000');

    const extrasPanel = screen.getByTestId('extras-lessons-panel');
    expect(extrasPanel).toHaveAttribute('role', 'tabpanel');
    expect(screen.getByTestId('extras-subtab-lessons')).toHaveAttribute(
      'aria-controls',
      extrasPanel.id,
    );

    fireEvent.click(screen.getByTestId('eval-subtab-achievements'));
    const achPanel = screen.getByTestId('eval-achievements-panel');
    expect(achPanel).toHaveAttribute('role', 'tabpanel');
    expect(within(achPanel).getAllByRole('progressbar')).toHaveLength(16);
  });
});
