import { useEffect, useMemo, useState } from 'react';
import { CFQ_ITEMS, CFQ_LIKERT_OPTIONS, CFQ_SUBSCALES } from '../../config/cfqItems.ts';
import { configProvider } from '../../config/configProvider.ts';
import {
  ONBOARDING_SURVEY_QUESTIONS,
  TRAINING_CONFIG,
} from '../../config/trainingConfig.ts';
import type { AgeGroup, CfqSubscaleId, DomainId } from '../../config/types.ts';
import { useI18n } from '../../i18n/index.ts';
import type { ExerciseRunResult } from '../../engine/types.ts';
import type { CfqResult, WorkoutResult } from '../../persistence/types.ts';
import { clampReminderMinutes } from '../../personalization/adaptationService.ts';
import {
  aggregateAssessmentPerfsByGroup,
  checkDelayedRecallValidity,
  computeDomainComputation,
  isCfqComplete,
  scoreCfq,
  selectInitialTier,
} from '../../personalization/assessmentEvaluator.ts';
import { CFQ_SUBSCALE_IDS, DOMAIN_IDS } from '../../personalization/models.ts';
import { getAssessmentSequence } from '../../personalization/sessionPlanner.ts';
import {
  DomainChart,
  DomainEvaluationChart,
  EditCyclePanel,
  type EditCycleSettings,
} from '../components/index.ts';
import { useAppState } from '../state/index.ts';
import { ExerciseActivityScreen } from './ExerciseActivityScreen.tsx';
import { runResultToWorkoutResult } from './workoutUtils.ts';

export type OnboardingMode =
  | 'initial'
  | 're-onboarding'
  | 'cycle2-assessment'
  | 'retake';

export interface OnboardingFlowProps {
  mode?: OnboardingMode;
  onComplete: () => void;
  onCancel?: () => void;
  className?: string;
}

type WizardStage =
  | 'reOnboard'
  | 'welcome'
  | 'survey'
  | 'ageAndData'
  | 'assessment'
  | 'cfq'
  | 'report'
  | 'cycleSetup';

interface AssessmentStepSpec {
  workoutId: number;
  groupId: number;
  gameId: string;
  domainId: DomainId;
  durationSec: number;
  order: number;
}

const DELAYED_RECALL_EXPIRY_SEC =
  TRAINING_CONFIG.cycle2PlusAssessments[4].expirySeconds ?? 10800;

const DOMAIN_COLOR_VAR: Record<DomainId, string> = {
  1: 'var(--domain-speed)',
  2: 'var(--domain-reasoning)',
  3: 'var(--domain-attention)',
  4: 'var(--domain-memory)',
};

const CFQ_COLOR_VAR: Record<CfqSubscaleId, string> = {
  101: 'var(--cfq-101)',
  102: 'var(--cfq-102)',
  103: 'var(--cfq-103)',
};

function resolveInitialStage(
  mode: OnboardingMode | undefined,
  dueForReOnboarding: boolean,
): WizardStage {
  if (mode === 're-onboarding' || (mode === undefined && dueForReOnboarding)) {
    return 'reOnboard';
  }
  if (mode === 'cycle2-assessment') {
    return 'assessment';
  }
  if (mode === 'retake') {
    return 'ageAndData';
  }
  return 'welcome';
}

function minutesToTimeInputValue(minutes: number): string {
  const clamped = clampReminderMinutes(minutes);
  if (clamped >= 1440) {
    return '23:59';
  }
  const hh = String(Math.floor(clamped / 60)).padStart(2, '0');
  const mm = String(clamped % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

function parseTimeInputToMinutes(raw: string): number {
  const parts = raw.split(':');
  if (parts.length !== 2) {
    return 540;
  }
  const hh = Number(parts[0]);
  const mm = Number(parts[1]);
  if (!Number.isFinite(hh) || !Number.isFinite(mm)) {
    return 540;
  }
  return clampReminderMinutes(hh * 60 + mm);
}

export function OnboardingFlow(props: OnboardingFlowProps) {
  const { t } = useI18n();
  const { isLoading } = useAppState();
  const rootClass = props.className
    ? `bt-onboarding-shell ${props.className}`
    : 'bt-onboarding-shell';

  if (isLoading) {
    return (
      <div className={rootClass} data-testid="onboarding-splash">
        <div className="bt-card">
          <p style={{ margin: 0 }} role="status">
            {t('onboarding.splash.checking')}
          </p>
        </div>
      </div>
    );
  }

  return <OnboardingFlowContent {...props} />;
}

function OnboardingFlowContent({
  mode,
  onComplete,
  onCancel,
  className,
}: OnboardingFlowProps) {
  const { lang, t, formatNumber, getWeekdayRangeLabels } = useI18n();
  const {
    profile,
    activeCycle,
    domainScores,
    latestCfq,
    dueForReOnboarding,
    assessment1134Timestamp,
    actions,
  } = useAppState();

  const resolvedMode: OnboardingMode =
    mode ?? (dueForReOnboarding ? 're-onboarding' : 'initial');

  const [stage, setStage] = useState<WizardStage>(() =>
    resolveInitialStage(mode, dueForReOnboarding),
  );
  const [surveyIndex, setSurveyIndex] = useState<number>(0);
  const [surveyAnswers, setSurveyAnswers] = useState<Record<number, number>>(
    () => profile.onboardingSurveyAnswers ?? {},
  );
  const [selectedAgeGroup, setSelectedAgeGroup] = useState<AgeGroup>(
    profile.ageGroup,
  );
  const [assessmentResults, setAssessmentResults] = useState<WorkoutResult[]>(
    [],
  );
  const [local1134Timestamp, setLocal1134Timestamp] = useState<number | null>(
    assessment1134Timestamp,
  );
  const [activeStep, setActiveStep] = useState<AssessmentStepSpec | null>(null);
  const [skippedStepIds, setSkippedStepIds] = useState<number[]>([]);
  const [cfqAnswers, setCfqAnswers] = useState<Record<number, number>>({});
  const [cfqError, setCfqError] = useState<string | null>(null);
  const [savedCfqResult, setSavedCfqResult] = useState<CfqResult | null>(null);
  const [submittingCfq, setSubmittingCfq] = useState(false);

  const [cycleDraft, setCycleDraft] = useState<EditCycleSettings>(() => ({
    domainFocus: { ...profile.domainFocus },
    intensity: profile.intensity,
    autonomy: profile.autonomy,
    colorblind: profile.colorblind,
    dyscalculia: profile.dyscalculia,
  }));
  const [weekdayMin, setWeekdayMin] = useState<number>(
    profile.reminderWeekdayMin,
  );
  const [weekendMin, setWeekendMin] = useState<number>(
    profile.reminderWeekendMin,
  );
  const [savingSetup, setSavingSetup] = useState(false);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());

  useEffect(() => {
    setSelectedAgeGroup(profile.ageGroup);
  }, [profile.ageGroup]);

  useEffect(() => {
    if (assessment1134Timestamp !== null && local1134Timestamp === null) {
      setLocal1134Timestamp(assessment1134Timestamp);
    }
  }, [assessment1134Timestamp, local1134Timestamp]);

  const targetCycleId = useMemo(() => {
    if (resolvedMode === 'cycle2-assessment') {
      return activeCycle && activeCycle.cycleId >= 2 ? activeCycle.cycleId : 2;
    }
    if (resolvedMode === 'retake' || resolvedMode === 're-onboarding') {
      return activeCycle?.cycleId ?? 1;
    }
    return 1;
  }, [activeCycle, resolvedMode]);

  const effective1134Timestamp =
    local1134Timestamp ?? assessment1134Timestamp ?? null;

  const delayedValidity = useMemo(() => {
    if (targetCycleId < 2 || effective1134Timestamp === null) {
      return null;
    }
    return checkDelayedRecallValidity(
      effective1134Timestamp,
      nowTick,
      DELAYED_RECALL_EXPIRY_SEC,
    );
  }, [effective1134Timestamp, nowTick, targetCycleId]);

  const delayedRecallAutoSkipped = Boolean(
    targetCycleId >= 2 &&
      effective1134Timestamp !== null &&
      delayedValidity?.shouldSkip,
  );

  const assessmentSequence = useMemo<AssessmentStepSpec[]>(() => {
    if (targetCycleId < 2) {
      return [...getAssessmentSequence(1, null, nowTick)];
    }
    // Before 1134 runs (effective1134Timestamp === null), keep all 5 steps visible
    // so 1234 shows as pending; once 1134 has a timestamp, let getAssessmentSequence
    // enforce the 3h (10800s) window dynamically.
    const seqTimestamp = effective1134Timestamp ?? nowTick;
    return [...getAssessmentSequence(targetCycleId, seqTimestamp, nowTick)];
  }, [effective1134Timestamp, nowTick, targetCycleId]);

  const completedWorkoutIds = useMemo(
    () => new Set(assessmentResults.map((r) => r.workoutId)),
    [assessmentResults],
  );

  const nextPendingStep = useMemo(
    () =>
      assessmentSequence.find(
        (step) =>
          !completedWorkoutIds.has(step.workoutId) &&
          !skippedStepIds.includes(step.workoutId),
      ) ?? null,
    [assessmentSequence, completedWorkoutIds, skippedStepIds],
  );

  const allAssessmentStepsResolved =
    assessmentSequence.length > 0 && nextPendingStep === null;

  const domainLabels = useMemo<Record<DomainId, string>>(
    () => ({
      1: t('training.domains.1'),
      2: t('training.domains.2'),
      3: t('training.domains.3'),
      4: t('training.domains.4'),
    }),
    [t],
  );

  const reportSummary = useMemo(() => {
    if (assessmentResults.length > 0) {
      const perfsByGroup = aggregateAssessmentPerfsByGroup(
        assessmentResults,
        selectedAgeGroup,
        configProvider,
      );
      const comp = computeDomainComputation(
        perfsByGroup,
        configProvider.getAllExerciseMetas(),
      );
      const sortedDomains = [...DOMAIN_IDS].sort(
        (a, b) => comp.scores[b] - comp.scores[a],
      );
      return {
        isDefault: false,
        scores: comp.scores,
        weakestDomain: comp.weakestDomain,
        avgRelativePerf: comp.avgRelativePerf,
        recommendedTier: selectInitialTier(comp.avgRelativePerf),
        strengths: sortedDomains.slice(0, 2),
        weaknesses: sortedDomains.slice(-2).reverse(),
      };
    }

    if (resolvedMode === 'cycle2-assessment' && domainScores) {
      const sortedDomains = [...DOMAIN_IDS].sort(
        (a, b) => domainScores.scores[b] - domainScores.scores[a],
      );
      return {
        isDefault: true,
        scores: domainScores.scores,
        weakestDomain: domainScores.weakestDomain,
        avgRelativePerf: domainScores.avgRelativePerf,
        recommendedTier: selectInitialTier(domainScores.avgRelativePerf),
        strengths: sortedDomains.slice(0, 2),
        weaknesses: sortedDomains.slice(-2).reverse(),
      };
    }

    return {
      isDefault: true,
      scores: { 1: 0, 2: 0, 3: 0, 4: 0 } as Record<DomainId, number>,
      weakestDomain: 1 as DomainId,
      avgRelativePerf: 0.5,
      recommendedTier: selectInitialTier(0.5),
      strengths: [1, 2] as DomainId[],
      weaknesses: [3, 4] as DomainId[],
    };
  }, [assessmentResults, domainScores, resolvedMode, selectedAgeGroup]);

  const inactiveDays = useMemo(() => {
    const diff = Math.max(0, nowTick - profile.lastActiveAt);
    return Math.max(1, Math.floor(diff / 86_400_000));
  }, [nowTick, profile.lastActiveAt]);

  const handleLanguageChange = (nextLang: 'hu' | 'en') => {
    void actions.setLanguage(nextLang);
  };

  const handleStartAssessmentStep = (step: AssessmentStepSpec) => {
    const currentNow = Date.now();
    setNowTick(currentNow);
    if (step.workoutId === 1234 && targetCycleId >= 2) {
      const validity = checkDelayedRecallValidity(
        local1134Timestamp ?? assessment1134Timestamp,
        currentNow,
        DELAYED_RECALL_EXPIRY_SEC,
      );
      if (validity.shouldSkip) {
        setSkippedStepIds((prev) =>
          prev.includes(1234) ? prev : [...prev, 1234],
        );
        return;
      }
    }
    setActiveStep(step);
  };

  const handleAssessmentStepComplete = async (runResult: ExerciseRunResult) => {
    const converted = runResultToWorkoutResult(
      runResult,
      selectedAgeGroup,
      configProvider,
      {
        cycleId: targetCycleId,
        sessionIndex: 0,
      },
    );
    setAssessmentResults((prev) => [
      ...prev.filter((item) => item.workoutId !== converted.workoutId),
      converted,
    ]);
    setActiveStep(null);
    const completionNow = Date.now();
    setNowTick(completionNow);

    if (runResult.workoutId === 1134) {
      setLocal1134Timestamp(runResult.completedAt);
      try {
        await actions.recordWorkoutCompletion(converted);
      } catch {
        // Keep local1134Timestamp even if background save encounters an issue
      }
    }
  };

  const handleSkipAssessment = () => {
    setNowTick(Date.now());
    if (targetCycleId >= 2) {
      setStage('cfq');
    } else {
      setStage('report');
    }
  };

  const handleFinishAssessment = () => {
    setNowTick(Date.now());
    if (targetCycleId >= 2) {
      setStage('cfq');
    } else {
      setStage('report');
    }
  };

  const handleSubmitCfq = async () => {
    const items = configProvider.getCfqItems();
    if (!isCfqComplete(cfqAnswers, items)) {
      setCfqError(t('errors.cfqIncomplete'));
      return;
    }
    setCfqError(null);
    setSubmittingCfq(true);
    try {
      const typedAnswers = cfqAnswers as Record<number, 0 | 1 | 2 | 3 | 4>;
      const record = await actions.saveCfqAssessment(typedAnswers);
      setSavedCfqResult(record);
      setStage('report');
    } finally {
      setSubmittingCfq(false);
    }
  };

  const handleReportContinue = async () => {
    if (resolvedMode === 'cycle2-assessment') {
      if (assessmentResults.length > 0) {
        await actions.saveBaselineAssessment(
          assessmentResults,
          targetCycleId,
          selectedAgeGroup,
        );
      }
      await actions.completeCycle2Assessment({
        skipped: assessmentResults.length === 0,
      });
      onComplete();
      return;
    }
    setStage('cycleSetup');
  };

  const handleFinishSetup = async (settings: EditCycleSettings) => {
    setSavingSetup(true);
    try {
      const hasSurvey = Object.keys(surveyAnswers).length > 0;
      if (!profile.onboardingComplete) {
        await actions.completeOnboarding({
          ageGroup: selectedAgeGroup,
          intensity: settings.intensity,
          domainFocus: settings.domainFocus,
          autonomy: settings.autonomy,
          colorblind: settings.colorblind,
          dyscalculia: settings.dyscalculia,
          surveyAnswers: hasSurvey ? surveyAnswers : undefined,
          assessmentResults,
        });
        await actions.updateProfile({
          reminderWeekdayMin: weekdayMin,
          reminderWeekendMin: weekendMin,
        });
      } else {
        await actions.updateProfile({
          ageGroup: selectedAgeGroup,
          reminderWeekdayMin: weekdayMin,
          reminderWeekendMin: weekendMin,
          ...(hasSurvey ? { onboardingSurveyAnswers: surveyAnswers } : {}),
        });
        if (assessmentResults.length > 0) {
          await actions.saveBaselineAssessment(
            assessmentResults,
            targetCycleId,
            selectedAgeGroup,
          );
        }
        await actions.updateCycleSettings(settings);
        actions.dismissReOnboarding();
      }
      onComplete();
    } finally {
      setSavingSetup(false);
    }
  };

  if (stage === 'assessment' && activeStep) {
    return (
      <ExerciseActivityScreen
        mode="assessment"
        workoutId={activeStep.workoutId}
        groupId={activeStep.groupId}
        tier="assessment"
        skipCountdown
        onComplete={(res) => {
          void handleAssessmentStepComplete(res);
        }}
        onAbort={() => setActiveStep(null)}
        className={className}
      />
    );
  }

  const rootClass = className
    ? `bt-onboarding-shell ${className}`
    : 'bt-onboarding-shell';

  const stageProgressMap: Record<WizardStage, number> = {
    reOnboard: 10,
    welcome: 15,
    survey: 30,
    ageAndData: 45,
    assessment: 65,
    cfq: 78,
    report: 88,
    cycleSetup: 100,
  };

  const cfqAnsweredCount = CFQ_ITEMS.filter((item) => {
    const val = cfqAnswers[item.id];
    return typeof val === 'number' && val >= 0 && val <= 4;
  }).length;

  const displayedCfqSubscales: Record<CfqSubscaleId, number> | null =
    savedCfqResult?.subscales ??
    (isCfqComplete(cfqAnswers, CFQ_ITEMS)
      ? scoreCfq(cfqAnswers, CFQ_ITEMS)
      : latestCfq && targetCycleId >= 2
        ? latestCfq.subscales
        : null);

  const cycleSpec =
    targetCycleId <= 1
      ? TRAINING_CONFIG.cycle1
      : TRAINING_CONFIG.normalCycles[cycleDraft.intensity];
  const rangeLabels = getWeekdayRangeLabels();

  return (
    <div className={rootClass} data-testid="onboarding-flow" data-stage={stage}>
      <header className="bt-onboarding-header">
        <strong>{t('app.name')}</strong>
        {onCancel && stage !== 'welcome' && stage !== 'reOnboard' ? (
          <button
            type="button"
            className="bt-btn-secondary bt-btn-compact"
            data-testid="onboarding-cancel-btn"
            onClick={onCancel}
          >
            {t('common.cancel')}
          </button>
        ) : null}
      </header>

      <div
        className="bt-onboarding-progress"
        role="progressbar"
        aria-label={t('app.name')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={stageProgressMap[stage]}
      >
        <div
          className="bt-onboarding-progress__fill"
          style={{ width: `${stageProgressMap[stage]}%` }}
        />
      </div>

      {stage === 'reOnboard' ? (
        <section
          className="bt-card bt-onboarding-step"
          data-testid="onboarding-reonboard-stage"
        >
          <h1 className="bt-tab-title">{t('onboarding.reOnboard.title')}</h1>
          <p className="bt-tab-subtitle" data-testid="reonboard-body">
            {t('onboarding.reOnboard.body', {
              days: formatNumber(inactiveDays),
            })}
          </p>
          <div className="bt-pre-actions">
            <button
              type="button"
              className="bt-btn-primary"
              data-testid="reonboard-retake-btn"
              onClick={() => setStage('ageAndData')}
            >
              {t('onboarding.reOnboard.retakeBtn')}
            </button>
            <button
              type="button"
              className="bt-btn-secondary"
              data-testid="reonboard-continue-btn"
              onClick={() => {
                actions.dismissReOnboarding();
                onComplete();
              }}
            >
              {t('onboarding.reOnboard.continueBtn')}
            </button>
            <button
              type="button"
              className="bt-btn-secondary"
              data-testid="reonboard-skip-btn"
              onClick={() => {
                actions.dismissReOnboarding();
                onComplete();
              }}
            >
              {t('onboarding.reOnboard.skipToDashboard')}
            </button>
          </div>
        </section>
      ) : null}

      {stage === 'welcome' ? (
        <section
          className="bt-onboarding-step"
          data-testid="onboarding-welcome-stage"
        >
          <div className="bt-welcome-hero">
            <div className="bt-welcome-emblem" aria-hidden="true">
              <svg width="56" height="56" viewBox="0 0 64 64" fill="none">
                <circle
                  cx="32"
                  cy="32"
                  r="26"
                  stroke="var(--color-accent)"
                  strokeWidth="2.5"
                  strokeDasharray="4 4"
                />
                <circle cx="22" cy="24" r="4" fill="var(--domain-speed)" />
                <circle cx="42" cy="24" r="4" fill="var(--domain-reasoning)" />
                <circle cx="24" cy="42" r="4" fill="var(--domain-attention)" />
                <circle cx="40" cy="42" r="4" fill="var(--domain-memory)" />
                <path
                  d="M22 24L42 24L40 42L24 42Z"
                  stroke="var(--color-accent)"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <circle cx="32" cy="32" r="4.5" fill="var(--color-accent)" />
              </svg>
            </div>

            <h1 className="bt-tab-title" style={{ margin: 0 }}>
              {t('onboarding.welcome.title')}
            </h1>
            <p className="bt-tab-subtitle" style={{ margin: 0 }}>
              {t('onboarding.welcome.subtitle')}
            </p>
            <span
              className="bt-badge bt-badge--accent"
              data-testid="welcome-local-badge"
            >
              {t('onboarding.welcome.localBadge')}
            </span>
          </div>

          <div className="bt-card bt-onboarding-step">
            <span className="bt-edit-label">
              {t('onboarding.welcome.languagePrompt')}
            </span>
            <div
              className="bt-welcome-lang-row"
              role="group"
              aria-label={t('languages.switchLabel')}
            >
              <button
                type="button"
                className="bt-filter-chip"
                data-testid="lang-hu"
                aria-pressed={lang === 'hu'}
                onClick={() => handleLanguageChange('hu')}
              >
                {t('languages.hu')}
              </button>
              <button
                type="button"
                className="bt-filter-chip"
                data-testid="lang-en"
                aria-pressed={lang === 'en'}
                onClick={() => handleLanguageChange('en')}
              >
                {t('languages.en')}
              </button>
            </div>

            <button
              type="button"
              className="bt-btn-primary"
              data-testid="onboarding-start-btn"
              onClick={() => {
                setSurveyIndex(0);
                setStage('survey');
              }}
            >
              {t('onboarding.welcome.startButton')}
            </button>

            <button
              type="button"
              className="bt-btn-secondary"
              data-testid="onboarding-quickstart-btn"
              onClick={() => setStage('ageAndData')}
            >
              {t('onboarding.welcome.quickStartButton')}
            </button>
          </div>
        </section>
      ) : null}

      {stage === 'survey' ? (
        <section
          className="bt-card bt-onboarding-step"
          data-testid="onboarding-survey-stage"
        >
          {(() => {
            const q = ONBOARDING_SURVEY_QUESTIONS[surveyIndex];
            const selectedOption = surveyAnswers[q.order];
            const isLast =
              surveyIndex >= ONBOARDING_SURVEY_QUESTIONS.length - 1;
            const surveyItemKey = `q${q.order}` as
              | 'q1'
              | 'q2'
              | 'q3'
              | 'q4'
              | 'q5'
              | 'q6'
              | 'q7'
              | 'q8'
              | 'q9'
              | 'q10'
              | 'q11'
              | 'q12';

            return (
              <>
                <div className="bt-section-header">
                  <div>
                    <h2 className="bt-tab-title" style={{ margin: 0 }}>
                      {t('onboarding.survey.title')}
                    </h2>
                    <p className="bt-tab-subtitle" style={{ margin: '4px 0 0' }}>
                      {t('onboarding.survey.subtitle')}
                    </p>
                  </div>
                  <span className="bt-badge bt-tabular" data-testid="survey-progress">
                    {t('onboarding.survey.progress', {
                      current: formatNumber(surveyIndex + 1),
                      total: formatNumber(ONBOARDING_SURVEY_QUESTIONS.length),
                    })}
                  </span>
                </div>

                <h3
                  className="bt-chart-title"
                  style={{ margin: '6px 0' }}
                  data-testid="survey-question-text"
                >
                  {t(`onboarding.survey.items.${surveyItemKey}.question`)}
                </h3>

                <div className="bt-onboarding-step">
                  {q.options.map((opt, idx) => (
                    <button
                      key={opt.value}
                      type="button"
                      className="bt-filter-chip"
                      data-testid={`survey-option-${idx}`}
                      aria-pressed={selectedOption === idx}
                      onClick={() =>
                        setSurveyAnswers((prev) => ({
                          ...prev,
                          [q.order]: idx,
                        }))
                      }
                    >
                      {opt.label[lang]}
                    </button>
                  ))}
                </div>

                <div className="bt-onboarding-actions">
                  <button
                    type="button"
                    className="bt-btn-secondary bt-btn-compact"
                    data-testid="survey-back-btn"
                    onClick={() => {
                      if (surveyIndex > 0) {
                        setSurveyIndex((i) => i - 1);
                      } else {
                        setStage('welcome');
                      }
                    }}
                  >
                    {t('common.back')}
                  </button>

                  <button
                    type="button"
                    className="bt-btn-secondary bt-btn-compact"
                    data-testid="survey-skip-btn"
                    onClick={() => setStage('ageAndData')}
                  >
                    {t('onboarding.survey.skipSurvey')}
                  </button>

                  <button
                    type="button"
                    className="bt-btn-primary bt-btn-compact"
                    data-testid="survey-next-btn"
                    onClick={() => {
                      if (!isLast) {
                        setSurveyIndex((i) => i + 1);
                      } else {
                        setStage('ageAndData');
                      }
                    }}
                  >
                    {isLast
                      ? t('onboarding.survey.finishSurvey')
                      : t('onboarding.survey.nextQuestion')}
                  </button>
                </div>
              </>
            );
          })()}
        </section>
      ) : null}

      {stage === 'ageAndData' ? (
        <section
          className="bt-card bt-onboarding-step"
          data-testid="onboarding-age-stage"
        >
          <h2 className="bt-tab-title" style={{ margin: 0 }}>
            {t('onboarding.ageAndData.title')}
          </h2>
          <p className="bt-tab-subtitle" style={{ margin: 0 }}>
            {t('onboarding.ageAndData.subtitle')}
          </p>

          <span className="bt-edit-label">
            {t('onboarding.ageAndData.ageGroupLabel')}
          </span>
          <div className="bt-pill-filter-row" role="group" aria-label={t('onboarding.ageAndData.ageGroupLabel')}>
            {TRAINING_CONFIG.ageGroups.map((ag) => {
              const key = String(ag.id) as
                | '1'
                | '2'
                | '3'
                | '4'
                | '5'
                | '6'
                | '7'
                | '8';
              return (
                <button
                  key={ag.id}
                  type="button"
                  className="bt-filter-chip"
                  data-testid={`age-group-btn-${ag.id}`}
                  aria-pressed={selectedAgeGroup === ag.id}
                  onClick={() => {
                    setSelectedAgeGroup(ag.id);
                    void actions.updateProfile({ ageGroup: ag.id });
                  }}
                >
                  {t(`onboarding.ageAndData.ageGroups.${key}`)}
                </button>
              );
            })}
          </div>

          <div
            className="bt-notice-banner"
            data-testid="local-data-notice"
          >
            <strong>{t('onboarding.ageAndData.localDataTitle')}</strong>
            <p style={{ margin: '6px 0 0' }}>
              {t('onboarding.ageAndData.localDataBody')}
            </p>
          </div>

          <div className="bt-onboarding-actions">
            {resolvedMode === 'initial' ? (
              <button
                type="button"
                className="bt-btn-secondary bt-btn-compact"
                data-testid="age-back-btn"
                onClick={() => setStage('survey')}
              >
                {t('common.back')}
              </button>
            ) : null}
            <button
              type="button"
              className="bt-btn-primary"
              data-testid="age-continue-btn"
              onClick={() => {
                setNowTick(Date.now());
                setStage('assessment');
              }}
            >
              {t('onboarding.ageAndData.continueBtn')}
            </button>
          </div>
        </section>
      ) : null}

      {stage === 'assessment' ? (
        <section
          className="bt-card bt-onboarding-step"
          data-testid="onboarding-assessment-stage"
        >
          <div className="bt-section-header">
            <div>
              <h2 className="bt-tab-title" style={{ margin: 0 }}>
                {targetCycleId >= 2
                  ? t('onboarding.assessment.cycle2Title')
                  : t('onboarding.assessment.title')}
              </h2>
              <p className="bt-tab-subtitle" style={{ margin: '4px 0 0' }}>
                {targetCycleId >= 2
                  ? t('onboarding.assessment.cycle2Subtitle')
                  : t('onboarding.assessment.cycle1Subtitle')}
              </p>
            </div>
            <span className="bt-badge bt-tabular" data-testid="assessment-step-counter">
              {t('onboarding.assessment.stepLabel', {
                step: formatNumber(
                  Math.min(
                    assessmentSequence.length,
                    completedWorkoutIds.size + (nextPendingStep ? 1 : 0),
                  ),
                ),
                total: formatNumber(assessmentSequence.length),
              })}
            </span>
          </div>

          {delayedRecallAutoSkipped ? (
            <div
              className="bt-notice-banner bt-notice-banner--warn"
              data-testid="delayed-skip-notice"
            >
              {t('onboarding.assessment.delayedSkipNotice')}
            </div>
          ) : targetCycleId >= 2 &&
            assessmentSequence.some((s) => s.workoutId === 1234) ? (
            <div className="bt-notice-banner" data-testid="delayed-pending-notice">
              {t('onboarding.assessment.delayedPendingNotice')}
            </div>
          ) : null}

          <div className="bt-wizard-steps" data-testid="assessment-step-list">
            {assessmentSequence.map((step) => {
              const isDone = completedWorkoutIds.has(step.workoutId);
              const isSkipped = skippedStepIds.includes(step.workoutId);
              const isActive = nextPendingStep?.workoutId === step.workoutId;
              const status = isDone
                ? 'done'
                : isActive
                  ? 'active'
                  : 'pending';
              const meta = configProvider.getExerciseMeta(step.groupId);

              return (
                <div
                  key={step.workoutId}
                  className="bt-wizard-step-pill"
                  data-status={status}
                  data-testid={`assessment-step-${step.workoutId}`}
                >
                  <span>{meta.title[lang]}</span>
                  <span>
                    ·{' '}
                    {isDone
                      ? t('onboarding.assessment.completedStepBadge')
                      : isSkipped
                        ? t('onboarding.assessment.skippedStepBadge')
                        : t('onboarding.assessment.pendingStepBadge')}
                  </span>
                </div>
              );
            })}

            {delayedRecallAutoSkipped ? (
              <div
                className="bt-wizard-step-pill"
                data-status="pending"
                data-testid="assessment-step-1234-skipped"
              >
                <span>{configProvider.getExerciseMeta(34).title[lang]} (1234)</span>
                <span>· {t('onboarding.assessment.skippedStepBadge')}</span>
              </div>
            ) : null}
          </div>

          <div className="bt-pre-actions">
            {nextPendingStep ? (
              <button
                type="button"
                className="bt-btn-primary"
                data-testid="assessment-start-step-btn"
                onClick={() => handleStartAssessmentStep(nextPendingStep)}
              >
                {t('onboarding.assessment.startStepBtn')} —{' '}
                {configProvider.getExerciseMeta(nextPendingStep.groupId).title[lang]}
              </button>
            ) : null}

            {allAssessmentStepsResolved ? (
              <button
                type="button"
                className="bt-btn-primary"
                data-testid="assessment-finish-btn"
                onClick={handleFinishAssessment}
              >
                {t('onboarding.assessment.finishAssessmentBtn')}
              </button>
            ) : null}

            <button
              type="button"
              className="bt-btn-secondary"
              data-testid="assessment-skip-btn"
              onClick={handleSkipAssessment}
            >
              {t('onboarding.assessment.skipAssessmentBtn')}
            </button>
          </div>
        </section>
      ) : null}

      {stage === 'cfq' ? (
        <section
          className="bt-card bt-onboarding-step"
          data-testid="onboarding-cfq-stage"
        >
          <div className="bt-section-header">
            <div>
              <h2 className="bt-tab-title" style={{ margin: 0 }}>
                {t('onboarding.cfq.title')}
              </h2>
              <p className="bt-tab-subtitle" style={{ margin: '4px 0 0' }}>
                {t('onboarding.cfq.subtitle')}
              </p>
            </div>
            <span className="bt-badge bt-tabular" data-testid="cfq-progress">
              {t('onboarding.cfq.progress', {
                answered: formatNumber(cfqAnsweredCount),
              })}
            </span>
          </div>

          <p className="bt-edit-helper" style={{ margin: 0 }}>
            {t('onboarding.cfq.promptPrefix')}
          </p>

          <div className="bt-cfq-card">
            {CFQ_ITEMS.map((item, idx) => {
              const selected = cfqAnswers[item.id];
              const itemKey = String(item.id) as keyof typeof cfqAnswers extends never
                ? never
                : `${10001}` | string;
              void itemKey;

              return (
                <div
                  key={item.id}
                  className="bt-card"
                  style={{ padding: '10px 12px' }}
                  data-testid={`cfq-item-${item.id}`}
                >
                  <p style={{ margin: '0 0 8px', fontWeight: 600, fontSize: '0.86rem' }}>
                    {t('onboarding.cfq.questionNumber', {
                      current: formatNumber(idx + 1),
                      total: formatNumber(CFQ_ITEMS.length),
                    })}{' '}
                    — {item.text[lang]}
                  </p>

                  <div className="bt-cfq-scale" role="group" aria-label={item.text[lang]}>
                    {CFQ_LIKERT_OPTIONS.map((opt) => {
                      const scaleKey = String(opt.value) as '0' | '1' | '2' | '3' | '4';
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          className="bt-cfq-option"
                          data-testid={`cfq-item-${item.id}-opt-${opt.value}`}
                          aria-pressed={selected === opt.value}
                          onClick={() => {
                            setCfqError(null);
                            setCfqAnswers((prev) => ({
                              ...prev,
                              [item.id]: opt.value,
                            }));
                          }}
                        >
                          <span className="bt-tabular">{formatNumber(opt.value)}</span>
                          <span>{t(`onboarding.cfq.scale.${scaleKey}`)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {cfqError ? (
            <p
              className="bt-notice-banner bt-notice-banner--error"
              role="alert"
              data-testid="cfq-error"
            >
              {cfqError}
            </p>
          ) : null}

          <button
            type="button"
            className="bt-btn-primary"
            disabled={submittingCfq}
            data-testid="cfq-submit-btn"
            onClick={() => void handleSubmitCfq()}
          >
            {submittingCfq ? t('common.loading') : t('onboarding.cfq.submitBtn')}
          </button>
        </section>
      ) : null}

      {stage === 'report' ? (
        <section
          className="bt-onboarding-step"
          data-testid="onboarding-report-stage"
        >
          <div className="bt-card">
            <h2 className="bt-tab-title" style={{ margin: 0 }}>
              {t('onboarding.report.title')}
            </h2>
            <p className="bt-tab-subtitle" style={{ margin: '4px 0 10px' }}>
              {t('onboarding.report.subtitle')}
            </p>

            {reportSummary.isDefault ? (
              <div
                className="bt-notice-banner"
                data-testid="default-profile-notice"
              >
                {t('onboarding.report.defaultProfileNotice')}
              </div>
            ) : null}

            <div className="bt-pre-badges" style={{ marginTop: 10 }}>
              <span
                className="bt-badge bt-badge--accent"
                data-testid="report-weakest-domain"
              >
                {t('onboarding.report.weakestDomainTag')}:{' '}
                {domainLabels[reportSummary.weakestDomain]}
              </span>
              <span
                className="bt-badge"
                data-testid="report-recommended-tier"
              >
                {t('onboarding.report.recommendedTier', {
                  tier: t(`training.tiers.${reportSummary.recommendedTier}`),
                })}
              </span>
            </div>
          </div>

          <DomainChart
            scores={reportSummary.scores}
            labels={domainLabels}
            weakestDomain={reportSummary.weakestDomain}
          />

          <DomainEvaluationChart
            domainScores={reportSummary.scores}
            ageGroup={selectedAgeGroup}
            labels={domainLabels}
          />

          <div className="bt-card bt-onboarding-step">
            <h3 className="bt-chart-title" style={{ margin: 0 }}>
              {t('onboarding.report.strengthsTitle')}
            </h3>
            <div className="bt-pre-badges">
              {reportSummary.strengths.map((d) => (
                <span key={`str-${d}`} className="bt-badge">
                  <span
                    className="bt-domain-dot"
                    style={{ backgroundColor: DOMAIN_COLOR_VAR[d] }}
                    aria-hidden="true"
                  />
                  {domainLabels[d]}
                </span>
              ))}
            </div>

            <h3 className="bt-chart-title" style={{ margin: '8px 0 0' }}>
              {t('onboarding.report.weaknessesTitle')}
            </h3>
            <div className="bt-pre-badges">
              {reportSummary.weaknesses.map((d) => (
                <span key={`wk-${d}`} className="bt-badge">
                  <span
                    className="bt-domain-dot"
                    style={{ backgroundColor: DOMAIN_COLOR_VAR[d] }}
                    aria-hidden="true"
                  />
                  {domainLabels[d]}
                </span>
              ))}
            </div>
          </div>

          <div className="bt-card bt-onboarding-step" data-testid="report-cfq-section">
            <h3 className="bt-chart-title" style={{ margin: 0 }}>
              {t('onboarding.report.cfqResultsTitle')}
            </h3>
            {displayedCfqSubscales ? (
              <div className="bt-slider-list">
                {CFQ_SUBSCALE_IDS.map((subId) => {
                  const subMeta = CFQ_SUBSCALES.find((s) => s.id === subId);
                  const val = displayedCfqSubscales[subId] ?? 0;
                  const pct = Math.max(0, Math.min(100, (val / 10000) * 100));
                  const subKey = String(subId) as '101' | '102' | '103';
                  return (
                    <div key={subId} className="bt-streak-item">
                      <div className="bt-streak-item__head">
                        <span>
                          {subMeta
                            ? subMeta.name[lang]
                            : t(`onboarding.cfq.subscales.${subKey}`)}
                        </span>
                        <span className="bt-tabular">{formatNumber(val)}</span>
                      </div>
                      <div className="bt-streak-track">
                        <div
                          className="bt-streak-fill"
                          style={{
                            width: `${pct.toFixed(1)}%`,
                            backgroundColor: CFQ_COLOR_VAR[subId],
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
                <p className="bt-edit-helper" style={{ margin: 0 }}>
                  {t('onboarding.cfq.scoreHint')}
                </p>
              </div>
            ) : (
              <p className="bt-edit-helper" style={{ margin: 0 }} data-testid="report-no-cfq">
                {t('onboarding.report.noCfqYet')}
              </p>
            )}
          </div>

          <button
            type="button"
            className="bt-btn-primary"
            data-testid="report-continue-btn"
            onClick={() => void handleReportContinue()}
          >
            {resolvedMode === 'cycle2-assessment'
              ? t('common.done')
              : t('onboarding.report.continueToSetup')}
          </button>
        </section>
      ) : null}

      {stage === 'cycleSetup' ? (
        <section
          className="bt-onboarding-step"
          data-testid="onboarding-cycle-setup-stage"
        >
          <div className="bt-card">
            <h2 className="bt-tab-title" style={{ margin: 0 }}>
              {t('onboarding.cycleSetup.title')}
            </h2>
            <p className="bt-tab-subtitle" style={{ margin: '4px 0 8px' }}>
              {t('onboarding.cycleSetup.subtitle')}
            </p>
            <div
              className="bt-notice-banner"
              data-testid="cycle-setup-plan-summary"
            >
              {t('onboarding.cycleSetup.planSummary', {
                sessions: formatNumber(cycleSpec.sessionsCount),
                exercises: formatNumber(cycleSpec.exercisesPerSession),
              })}
            </div>
          </div>

          <div className="bt-card bt-onboarding-step">
            <h3 className="bt-chart-title" style={{ margin: 0 }}>
              {t('profile.reminders.title')}
            </h3>
            <div className="bt-reminder-grid">
              <label className="bt-select-field">
                <span className="bt-edit-label">
                  {t('profile.reminders.weekdayLabel', {
                    range: rangeLabels.weekdays,
                  })}
                </span>
                <input
                  type="time"
                  className="bt-time-input bt-tabular"
                  data-testid="setup-reminder-weekday"
                  value={minutesToTimeInputValue(weekdayMin)}
                  onChange={(e) =>
                    setWeekdayMin(parseTimeInputToMinutes(e.target.value))
                  }
                />
              </label>

              <label className="bt-select-field">
                <span className="bt-edit-label">
                  {t('profile.reminders.weekendLabel', {
                    range: rangeLabels.weekend,
                  })}
                </span>
                <input
                  type="time"
                  className="bt-time-input bt-tabular"
                  data-testid="setup-reminder-weekend"
                  value={minutesToTimeInputValue(weekendMin)}
                  onChange={(e) =>
                    setWeekendMin(parseTimeInputToMinutes(e.target.value))
                  }
                />
              </label>
            </div>
          </div>

          <EditCyclePanel
            value={cycleDraft}
            onChange={setCycleDraft}
            onSave={handleFinishSetup}
            saving={savingSetup}
            submitLabel={t('onboarding.cycleSetup.finishSetupBtn')}
            submitTestId="finish-setup-btn"
          />
        </section>
      ) : null}
    </div>
  );
}
