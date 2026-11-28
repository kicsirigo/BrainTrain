import { Component, useEffect, useRef, useState, type ErrorInfo, type ReactNode } from 'react';
import type { ExerciseMode, ExerciseRunResult } from './engine/types.ts';
import { useI18n } from './i18n/index.ts';
import { AppShell, type AppTab } from './ui/components/index.ts';
import {
  EvaluationTab,
  ExerciseActivityScreen,
  ExtrasTab,
  OnboardingFlow,
  PostSessionScreen,
  PostWorkoutScreen,
  PreWorkoutScreen,
  ProfileTab,
  TrainingTab,
  type OnboardingMode,
} from './ui/screens/index.ts';
import {
  AppStateProvider,
  useAppState,
  type AppStateProviderProps,
  type LaunchExerciseRequest,
} from './ui/state/index.ts';

export interface AppProps {
  appStateProps?: Omit<AppStateProviderProps, 'children'>;
  skipCountdown?: boolean;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class AppErrorBoundary extends Component<
  { children: ReactNode; fallbackTitle: string; retryLabel: string },
  ErrorBoundaryState
> {
  override state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Error caught by UI boundary
  }

  override render(): ReactNode {
    if (this.state.hasError) {
      return (
        <main className="bt-onboarding-shell" data-testid="app-error-boundary">
          <div className="bt-card bt-onboarding-step">
            <h1 className="bt-tab-title" style={{ margin: 0 }}>
              {this.props.fallbackTitle}
            </h1>
            <button
              type="button"
              className="bt-btn-primary"
              onClick={() => this.setState({ hasError: false })}
            >
              {this.props.retryLabel}
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}

type WorkoutStage = 'pre' | 'playing' | 'post' | 'postSession';

interface ActiveRunParams {
  startDifficulty: number;
  goalScore: number;
  mode: ExerciseMode;
}

function AppContent({ skipCountdown = false }: { skipCountdown?: boolean }) {
  const { t } = useI18n();
  const {
    isLoading,
    profile,
    currentSessionPlan,
    dueForReOnboarding,
    activeLaunch,
    actions,
  } = useAppState();

  const [activeTab, setActiveTab] = useState<AppTab>('training');
  const [extrasIntent, setExtrasIntent] = useState<{
    subTab?: 'lessons' | 'catalog';
    categoryId?: string;
    lessonId?: string;
  }>({});
  const [onboardingOverride, setOnboardingOverride] =
    useState<OnboardingMode | null>(null);
  const [workoutStage, setWorkoutStage] = useState<WorkoutStage>('pre');
  const [runParams, setRunParams] = useState<ActiveRunParams | null>(null);
  const [lastRunResult, setLastRunResult] = useState<ExerciseRunResult | null>(
    null,
  );

  const prevLaunchRef = useRef<LaunchExerciseRequest | null>(null);

  useEffect(() => {
    if (activeLaunch && activeLaunch !== prevLaunchRef.current) {
      const sameExerciseSwap =
        prevLaunchRef.current !== null &&
        prevLaunchRef.current.slotIndex !== undefined &&
        prevLaunchRef.current.slotIndex === activeLaunch.slotIndex &&
        workoutStage === 'pre';

      prevLaunchRef.current = activeLaunch;
      if (!sameExerciseSwap) {
        const isAssessment =
          activeLaunch.mode === 'assessment' ||
          activeLaunch.tier === 'assessment';
        setWorkoutStage(isAssessment ? 'playing' : 'pre');
        setRunParams(null);
        setLastRunResult(null);
      }
    } else if (!activeLaunch) {
      prevLaunchRef.current = null;
    }
  }, [activeLaunch, workoutStage]);

  const exitWorkoutToShell = () => {
    const returnTab = activeLaunch?.returnTab;
    actions.clearActiveLaunch();
    setWorkoutStage('pre');
    setRunParams(null);
    setLastRunResult(null);
    if (returnTab) {
      setActiveTab(returnTab);
    }
  };

  const handleNextSessionExercise = () => {
    const nextSlot = currentSessionPlan.find((s) => !s.completed);
    if (!nextSlot) {
      setWorkoutStage('postSession');
      return;
    }
    setWorkoutStage('pre');
    setRunParams(null);
    setLastRunResult(null);
    actions.launchExercise({
      groupId: nextSlot.groupId,
      workoutId: nextSlot.workoutId,
      tier: nextSlot.tier,
      mode: 'normal',
      slotIndex: nextSlot.slotIndex,
      returnTab: 'training',
    });
  };

  if (isLoading) {
    return (
      <main className="bt-onboarding-shell" data-testid="app-loading">
        <div className="bt-card">
          <p style={{ margin: 0 }} role="status">
            {t('onboarding.splash.checking')}
          </p>
        </div>
      </main>
    );
  }

  if (
    onboardingOverride !== null ||
    !profile.onboardingComplete ||
    dueForReOnboarding
  ) {
    const flowMode: OnboardingMode =
      onboardingOverride ?? (dueForReOnboarding ? 're-onboarding' : 'initial');
    return (
      <OnboardingFlow
        mode={flowMode}
        onComplete={() => {
          setOnboardingOverride(null);
          setActiveTab('training');
        }}
        onCancel={
          onboardingOverride ? () => setOnboardingOverride(null) : undefined
        }
      />
    );
  }

  if (workoutStage === 'postSession') {
    return (
      <PostSessionScreen
        onComplete={() => {
          actions.clearActiveLaunch();
          setWorkoutStage('pre');
          setRunParams(null);
          setLastRunResult(null);
          setActiveTab('training');
        }}
      />
    );
  }

  if (activeLaunch) {
    if (workoutStage === 'pre') {
      return (
        <PreWorkoutScreen
          launch={activeLaunch}
          onStart={(opts) => {
            setRunParams(opts);
            setWorkoutStage('playing');
          }}
          onBack={exitWorkoutToShell}
        />
      );
    }

    if (workoutStage === 'playing') {
      return (
        <ExerciseActivityScreen
          mode={runParams?.mode ?? activeLaunch.mode}
          workoutId={activeLaunch.workoutId}
          groupId={activeLaunch.groupId}
          tier={activeLaunch.tier}
          startDifficulty={runParams?.startDifficulty}
          goalScore={runParams?.goalScore}
          skipCountdown={skipCountdown}
          onComplete={(res) => {
            setLastRunResult(res);
            setWorkoutStage('post');
          }}
          onAbort={exitWorkoutToShell}
        />
      );
    }

    if (workoutStage === 'post' && lastRunResult) {
      return (
        <PostWorkoutScreen
          launch={activeLaunch}
          runResult={lastRunResult}
          onNextExercise={handleNextSessionExercise}
          onFinishSession={() => setWorkoutStage('postSession')}
          onBackToShell={exitWorkoutToShell}
        />
      );
    }
  }

  const headerControls = (
    <div className="bt-hud-controls" style={{ gap: 4 }}>
      <button
        type="button"
        className="bt-filter-chip"
        style={{ minHeight: 34, padding: '4px 8px' }}
        data-testid={activeTab === 'profile' ? 'header-lang-hu' : 'lang-hu'}
        aria-pressed={profile.language === 'hu'}
        aria-label={t('languages.hu')}
        onClick={() => void actions.setLanguage('hu')}
      >
        HU
      </button>
      <button
        type="button"
        className="bt-filter-chip"
        style={{ minHeight: 34, padding: '4px 8px' }}
        data-testid={activeTab === 'profile' ? 'header-lang-en' : 'lang-en'}
        aria-pressed={profile.language === 'en'}
        aria-label={t('languages.en')}
        onClick={() => void actions.setLanguage('en')}
      >
        EN
      </button>
      <button
        type="button"
        className="bt-filter-chip"
        style={{ minHeight: 34, padding: '4px 8px' }}
        data-testid="header-theme-toggle"
        aria-pressed={profile.theme === 'dark'}
        aria-label={t('profile.appearance.themeLabel')}
        onClick={() =>
          void actions.setTheme(profile.theme === 'dark' ? 'light' : 'dark')
        }
      >
        {profile.theme === 'dark'
          ? t('profile.appearance.themeDark')
          : t('profile.appearance.themeLight')}
      </button>
    </div>
  );

  return (
    <AppShell
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      headerRight={headerControls}
    >
      {activeTab === 'training' ? (
        <TrainingTab
          onOpenExtras={(opts) => {
            setExtrasIntent(opts ?? {});
            setActiveTab('extras');
          }}
          onStartAssessment={() => setOnboardingOverride('cycle2-assessment')}
        />
      ) : activeTab === 'extras' ? (
        <ExtrasTab
          initialSubTab={extrasIntent.subTab}
          initialCategoryId={extrasIntent.categoryId}
          initialLessonId={extrasIntent.lessonId}
        />
      ) : activeTab === 'evaluation' ? (
        <EvaluationTab />
      ) : (
        <ProfileTab
          onRetakeAssessment={() => setOnboardingOverride('retake')}
        />
      )}
    </AppShell>
  );
}

export function App({ appStateProps, skipCountdown = false }: AppProps = {}) {
  const { t } = useI18n();

  return (
    <AppErrorBoundary
      fallbackTitle={t('errors.generic')}
      retryLabel={t('common.retry')}
    >
      <AppStateProvider {...appStateProps}>
        <AppContent skipCountdown={skipCountdown} />
      </AppStateProvider>
    </AppErrorBoundary>
  );
}
