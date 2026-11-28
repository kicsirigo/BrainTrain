import { useEffect, useMemo, useState } from 'react';
import { configProvider } from '../../config/configProvider.ts';
import type {
  DomainId,
  ExerciseMeta,
  ExtrasCategory,
  ExtrasLesson,
} from '../../config/types.ts';
import { exerciseRegistry } from '../../games/registry.ts';
import { useI18n } from '../../i18n/index.ts';
import type { ExerciseMode, ExerciseTier } from '../../persistence/types.ts';
import { DOMAIN_IDS } from '../../personalization/models.ts';
import {
  useAppState,
  type LaunchExerciseRequest,
} from '../state/index.ts';

export interface ExtrasTabProps {
  initialSubTab?: 'lessons' | 'catalog';
  initialCategoryId?: string;
  initialLessonId?: string;
  onLaunchFreePlay?: (req: LaunchExerciseRequest) => void;
  className?: string;
}

const DOMAIN_COLOR_VAR: Record<DomainId, string> = {
  1: 'var(--domain-speed)',
  2: 'var(--domain-reasoning)',
  3: 'var(--domain-attention)',
  4: 'var(--domain-memory)',
};

const MODES: readonly ExerciseMode[] = [
  'normal',
  'practice',
  'survivor',
  'assessment',
];

const TIERS: readonly Exclude<ExerciseTier, 'assessment'>[] = [
  'easy',
  'medium',
  'hard',
];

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

function isExcludedByProfile(
  meta: ExerciseMeta,
  colorblind: boolean,
  dyscalculia: boolean,
): boolean {
  if (colorblind && meta.accessibility.UsesColors) return true;
  if (dyscalculia && meta.accessibility.UsesArithmetic) return true;
  return false;
}

export function ExtrasTab({
  initialSubTab = 'lessons',
  initialCategoryId,
  initialLessonId,
  onLaunchFreePlay,
  className,
}: ExtrasTabProps) {
  const { lang, t, formatNumber } = useI18n();
  const { profile, extrasProgress, actions } = useAppState();

  const categories = useMemo(() => configProvider.getExtrasCatalog(), []);
  const allGames = useMemo(() => exerciseRegistry.getAllExercises(), []);

  const [subTab, setSubTab] = useState<'lessons' | 'catalog'>(initialSubTab);

  // Lesson & Quiz state
  const [activeLessonPair, setActiveLessonPair] = useState<{
    category: ExtrasCategory;
    lesson: ExtrasLesson;
  } | null>(() => {
    if (!initialCategoryId || !initialLessonId) return null;
    const cat = categories.find((c) => c.id === initialCategoryId);
    const les = cat?.lessons.find((l) => l.id === initialLessonId);
    return cat && les ? { category: cat, lesson: les } : null;
  });

  const [activeQuizCategory, setActiveQuizCategory] =
    useState<ExtrasCategory | null>(null);
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [quizCorrectCount, setQuizCorrectCount] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);

  // Catalog state
  const [domainFilter, setDomainFilter] = useState<'all' | DomainId>('all');
  const [selectedMode, setSelectedMode] = useState<ExerciseMode>('normal');
  const [selectedTier, setSelectedTier] =
    useState<Exclude<ExerciseTier, 'assessment'>>('medium');
  const [showExcluded, setShowExcluded] = useState(false);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    if (initialCategoryId && initialLessonId) {
      const cat = categories.find((c) => c.id === initialCategoryId);
      const les = cat?.lessons.find((l) => l.id === initialLessonId);
      if (cat && les) {
        setActiveLessonPair({ category: cat, lesson: les });
        setActiveQuizCategory(null);
      }
    }
  }, [categories, initialCategoryId, initialLessonId]);

  const startQuiz = (cat: ExtrasCategory) => {
    setActiveLessonPair(null);
    setActiveQuizCategory(cat);
    setQuizIndex(0);
    setSelectedOption(null);
    setQuizCorrectCount(0);
    setQuizFinished(false);
  };

  const handleSelectQuizOption = (optIdx: number) => {
    if (!activeQuizCategory || selectedOption !== null) return;
    setSelectedOption(optIdx);
    const currentQ = activeQuizCategory.quiz[quizIndex];
    if (currentQ && optIdx === currentQ.correctIndex) {
      setQuizCorrectCount((c) => c + 1);
    }
  };

  const handleNextOrFinishQuiz = async () => {
    if (!activeQuizCategory) return;
    if (quizIndex + 1 < activeQuizCategory.quiz.length) {
      setQuizIndex((i) => i + 1);
      setSelectedOption(null);
    } else {
      setQuizFinished(true);
      await actions.recordExtraQuizResult(
        activeQuizCategory.id,
        quizCorrectCount,
        activeQuizCategory.quiz.length,
      );
    }
  };

  const hasAccessibilityFilter = profile.colorblind || profile.dyscalculia;

  const filteredGames = useMemo(() => {
    return allGames.filter((meta) => {
      if (domainFilter !== 'all') {
        const w = meta.domainWeights[domainFilter] ?? 0;
        if (w <= 0) return false;
      }
      if (
        hasAccessibilityFilter &&
        !showExcluded &&
        isExcludedByProfile(meta, profile.colorblind, profile.dyscalculia)
      ) {
        return false;
      }
      return true;
    });
  }, [
    allGames,
    domainFilter,
    hasAccessibilityFilter,
    profile.colorblind,
    profile.dyscalculia,
    showExcluded,
  ]);

  const excludedTotalCount = useMemo(
    () =>
      allGames.filter((m) =>
        isExcludedByProfile(m, profile.colorblind, profile.dyscalculia),
      ).length,
    [allGames, profile.colorblind, profile.dyscalculia],
  );

  const handleLaunchGame = (meta: ExerciseMeta) => {
    let req: LaunchExerciseRequest;
    if (meta.assessmentOnly) {
      const cfg = configProvider.getExerciseConfig(meta.groupId, 'assessment');
      const mode: ExerciseMode =
        selectedMode === 'practice' ? 'practice' : 'assessment';
      req = {
        groupId: meta.groupId,
        workoutId: cfg.workoutId,
        tier: 'assessment',
        mode,
        returnTab: 'extras',
      };
    } else if (
      selectedMode === 'assessment' &&
      meta.workoutIds.assessment &&
      meta.workoutIds.assessment.length > 0
    ) {
      const cfg = configProvider.getExerciseConfig(meta.groupId, 'assessment');
      req = {
        groupId: meta.groupId,
        workoutId: cfg.workoutId,
        tier: 'assessment',
        mode: 'assessment',
        returnTab: 'extras',
      };
    } else {
      const cfg = configProvider.getExerciseConfig(meta.groupId, selectedTier);
      const effectiveMode: ExerciseMode =
        selectedMode === 'assessment' ? 'normal' : selectedMode;
      req = {
        groupId: meta.groupId,
        workoutId: cfg.workoutId,
        tier: selectedTier,
        mode: effectiveMode,
        returnTab: 'extras',
      };
    }

    if (onLaunchFreePlay) {
      onLaunchFreePlay(req);
    } else {
      actions.launchExercise(req);
    }
  };

  return (
    <div
      className={className ? `bt-tab-stack ${className}` : 'bt-tab-stack'}
      data-testid="extras-tab"
    >
      <header className="bt-tab-intro">
        <h2 className="bt-tab-title">{t('extras.title')}</h2>
        <p className="bt-tab-subtitle">{t('extras.subtitle')}</p>
      </header>

      <div className="bt-subtabs" role="tablist" aria-label={t('extras.title')}>
        <button
          type="button"
          id="extras-tab-lessons"
          role="tab"
          aria-selected={subTab === 'lessons'}
          aria-controls="extras-panel-lessons"
          data-testid="extras-subtab-lessons"
          className="bt-subtab"
          onClick={() => setSubTab('lessons')}
        >
          {t('extras.subTabs.lessons')}
        </button>
        <button
          type="button"
          id="extras-tab-catalog"
          role="tab"
          aria-selected={subTab === 'catalog'}
          aria-controls="extras-panel-catalog"
          data-testid="extras-subtab-catalog"
          className="bt-subtab"
          onClick={() => setSubTab('catalog')}
        >
          {t('extras.subTabs.catalog')}
        </button>
      </div>

      {subTab === 'lessons' ? (
        <div
          id="extras-panel-lessons"
          role="tabpanel"
          aria-labelledby="extras-tab-lessons"
          className="bt-tab-stack"
          data-testid="extras-lessons-panel"
        >
          {activeQuizCategory ? (
            <section className="bt-card" data-testid="extras-quiz-view">
              <button
                type="button"
                className="bt-btn-secondary bt-btn-compact"
                data-testid="quiz-back-btn"
                onClick={() => setActiveQuizCategory(null)}
              >
                ← {t('extras.lesson.backToCategories')}
              </button>

              <h3 className="bt-chart-title" style={{ marginTop: 12 }}>
                {t('extras.lesson.quizTitle')} — {activeQuizCategory.title[lang]}
              </h3>

              {quizFinished ? (
                <div className="bt-quiz-result" data-testid="extras-quiz-result">
                  <p className="bt-quiz-result__score bt-tabular">
                    {t('extras.lesson.quizResult', {
                      correct: formatNumber(quizCorrectCount),
                      total: formatNumber(activeQuizCategory.quiz.length),
                    })}
                  </p>
                  <div className="bt-booster-actions">
                    <button
                      type="button"
                      className="bt-btn-secondary"
                      data-testid="quiz-retake-btn"
                      onClick={() => startQuiz(activeQuizCategory)}
                    >
                      {t('extras.lesson.retakeQuizBtn')}
                    </button>
                    <button
                      type="button"
                      className="bt-btn-primary"
                      onClick={() => setActiveQuizCategory(null)}
                    >
                      {t('extras.lesson.backToCategories')}
                    </button>
                  </div>
                </div>
              ) : (
                (() => {
                  const q = activeQuizCategory.quiz[quizIndex];
                  if (!q) return null;
                  const isCorrect =
                    selectedOption !== null &&
                    selectedOption === q.correctIndex;
                  return (
                    <div className="bt-quiz-question">
                      <span className="bt-badge bt-tabular">
                        {t('extras.lesson.quizProgress', {
                          current: formatNumber(quizIndex + 1),
                          total: formatNumber(activeQuizCategory.quiz.length),
                        })}
                      </span>
                      <p className="bt-quiz-prompt">{q.question[lang]}</p>

                      <div className="bt-quiz-options">
                        {q.options.map((opt, idx) => {
                          const isChosen = selectedOption === idx;
                          const stateAttr =
                            selectedOption === null
                              ? 'idle'
                              : idx === q.correctIndex
                                ? 'correct'
                                : isChosen
                                  ? 'wrong'
                                  : 'idle';
                          return (
                            <button
                              key={idx}
                              type="button"
                              className="bt-quiz-option"
                              data-testid={`quiz-option-${idx}`}
                              data-state={stateAttr}
                              disabled={selectedOption !== null}
                              onClick={() => handleSelectQuizOption(idx)}
                            >
                              {opt[lang]}
                            </button>
                          );
                        })}
                      </div>

                      {selectedOption !== null ? (
                        <div
                          className={`bt-notice-banner ${
                            isCorrect
                              ? 'bt-notice-banner--success'
                              : 'bt-notice-banner--error'
                          }`}
                          data-testid="quiz-feedback"
                        >
                          <div>
                            <strong>
                              {isCorrect
                                ? t('extras.lesson.correctBadge')
                                : t('extras.lesson.wrongBadge')}
                            </strong>
                            <p style={{ margin: '4px 0 0' }}>
                              {q.explanation[lang]}
                            </p>
                          </div>
                        </div>
                      ) : null}

                      {selectedOption !== null ? (
                        <button
                          type="button"
                          className="bt-btn-primary"
                          data-testid="quiz-next-btn"
                          onClick={() => void handleNextOrFinishQuiz()}
                        >
                          {quizIndex + 1 < activeQuizCategory.quiz.length
                            ? t('extras.lesson.nextQuestion')
                            : t('extras.lesson.finishQuizBtn')}
                        </button>
                      ) : null}
                    </div>
                  );
                })()
              )}
            </section>
          ) : activeLessonPair ? (
            <section className="bt-card" data-testid="extras-lesson-reader">
              <button
                type="button"
                className="bt-btn-secondary bt-btn-compact"
                data-testid="lesson-back-btn"
                onClick={() => setActiveLessonPair(null)}
              >
                ← {t('extras.lesson.backToCategories')}
              </button>

              <div className="bt-lesson-reader-head">
                <span className="bt-badge">
                  {activeLessonPair.category.title[lang]}
                </span>
                <span className="bt-badge bt-tabular">
                  {t('extras.lesson.readMinutes', {
                    min: formatNumber(activeLessonPair.lesson.durationMinutes),
                  })}
                </span>
              </div>

              <h3 className="bt-story-title">
                {activeLessonPair.lesson.title[lang]}
              </h3>
              <p style={{ color: 'var(--text-secondary)', marginTop: 0 }}>
                {activeLessonPair.lesson.summary[lang]}
              </p>

              <ol className="bt-lesson-steps-full">
                {activeLessonPair.lesson.steps.map((step, i) => (
                  <li key={i} className="bt-booster-step">
                    <strong>{step.heading[lang]}</strong>
                    <span>{step.body[lang]}</span>
                  </li>
                ))}
              </ol>

              <div className="bt-booster-action-box">
                <strong>{t('extras.lesson.boosterLabel')}: </strong>
                <span>{activeLessonPair.lesson.actionableBooster[lang]}</span>
              </div>

              <div className="bt-booster-actions">
                <button
                  type="button"
                  className="bt-btn-secondary"
                  data-testid="lesson-mark-read-btn"
                  onClick={() =>
                    void actions.markExtraLessonComplete(
                      activeLessonPair.lesson.id,
                    )
                  }
                >
                  {extrasProgress.completedLessonIds.includes(
                    activeLessonPair.lesson.id,
                  )
                    ? `✓ ${t('extras.lesson.completedTag')}`
                    : t('extras.lesson.markReadBtn')}
                </button>
                <button
                  type="button"
                  className="bt-btn-primary"
                  data-testid="lesson-start-quiz-btn"
                  onClick={() => startQuiz(activeLessonPair.category)}
                >
                  {t('extras.lesson.startQuiz')}
                </button>
              </div>
            </section>
          ) : (
            <>
              <div className="bt-notice-banner" data-testid="extras-unlocked-banner">
                <span>✓ {t('extras.lesson.allUnlockedBadge')}</span>
              </div>
              {categories.map((cat) => {
                const quizScore = extrasProgress.quizScores[cat.id];
                return (
                  <article
                    key={cat.id}
                    className="bt-card bt-extras-cat-card"
                    data-testid={`extras-category-${cat.id}`}
                    style={{ borderLeft: `4px solid ${cat.color}` }}
                  >
                    <div className="bt-section-header">
                      <h3 className="bt-chart-title" style={{ margin: 0 }}>
                        {cat.title[lang]}
                      </h3>
                      {quizScore ? (
                        <span className="bt-badge bt-tabular">
                          {t('extras.lesson.quizResult', {
                            correct: formatNumber(quizScore.correct),
                            total: formatNumber(quizScore.total),
                          })}
                        </span>
                      ) : null}
                    </div>
                    <p className="bt-cat-desc">{cat.description[lang]}</p>

                    <div className="bt-lesson-list">
                      {cat.lessons.map((les) => {
                        const done =
                          extrasProgress.completedLessonIds.includes(les.id);
                        return (
                          <button
                            key={les.id}
                            type="button"
                            className="bt-lesson-row-btn"
                            data-testid={`extras-lesson-btn-${les.id}`}
                            onClick={() =>
                              setActiveLessonPair({ category: cat, lesson: les })
                            }
                          >
                            <span className="bt-lesson-row-btn__title">
                              {les.title[lang]}
                            </span>
                            <span className="bt-lesson-row-btn__meta bt-tabular">
                              {t('extras.lesson.readMinutes', {
                                min: formatNumber(les.durationMinutes),
                              })}
                              {done
                                ? ` · ✓ ${t('extras.lesson.completedTag')}`
                                : ''}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      className="bt-btn-secondary"
                      data-testid={`extras-quiz-btn-${cat.id}`}
                      onClick={() => startQuiz(cat)}
                    >
                      {t('extras.lesson.startQuiz')}
                    </button>
                  </article>
                );
              })}
            </>
          )}
        </div>
      ) : (
        <div
          id="extras-panel-catalog"
          role="tabpanel"
          aria-labelledby="extras-tab-catalog"
          className="bt-tab-stack"
          data-testid="extras-catalog-panel"
        >
          <div className="bt-card bt-catalog-controls">
            <div className="bt-pill-filter-row" role="group" aria-label={t('extras.subTabs.catalog')}>
              <button
                type="button"
                className="bt-filter-chip"
                data-testid="catalog-filter-all"
                aria-pressed={domainFilter === 'all'}
                onClick={() => setDomainFilter('all')}
              >
                {t('extras.catalog.filterAll')}
              </button>
              {DOMAIN_IDS.map((d) => (
                <button
                  key={d}
                  type="button"
                  className="bt-filter-chip"
                  data-testid={`catalog-filter-domain-${d}`}
                  aria-pressed={domainFilter === d}
                  onClick={() => setDomainFilter(d)}
                >
                  <span
                    className="bt-domain-dot"
                    style={{ backgroundColor: DOMAIN_COLOR_VAR[d] }}
                    aria-hidden="true"
                  />
                  <span>{t(`training.domains.${d}`)}</span>
                </button>
              ))}
            </div>

            <div className="bt-catalog-selector-group">
              <span className="bt-edit-label">
                {t('extras.catalog.modeLabel')}
              </span>
              <div className="bt-pill-filter-row">
                {MODES.map((m) => (
                  <button
                    key={m}
                    type="button"
                    className="bt-filter-chip"
                    data-testid={`catalog-mode-${m}`}
                    aria-pressed={selectedMode === m}
                    onClick={() => setSelectedMode(m)}
                  >
                    {m === 'normal'
                      ? t('extras.catalog.modeNormal')
                      : m === 'practice'
                        ? t('extras.catalog.modePractice')
                        : m === 'survivor'
                          ? t('extras.catalog.modeSurvivor')
                          : t('extras.catalog.modeAssessment')}
                  </button>
                ))}
              </div>
            </div>

            {selectedMode !== 'assessment' ? (
              <div className="bt-catalog-selector-group">
                <span className="bt-edit-label">
                  {t('extras.catalog.tierLabel')}
                </span>
                <div className="bt-pill-filter-row">
                  {TIERS.map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      className="bt-filter-chip"
                      data-testid={`catalog-tier-${tier}`}
                      aria-pressed={selectedTier === tier}
                      onClick={() => setSelectedTier(tier)}
                    >
                      {t(`training.tiers.${tier}`)}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {hasAccessibilityFilter && excludedTotalCount > 0 ? (
              <div className="bt-switch-row" data-testid="catalog-excluded-banner">
                <span className="bt-edit-helper">
                  {t('extras.catalog.excludedByFilter')} ({formatNumber(excludedTotalCount)})
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={showExcluded}
                  data-testid="catalog-show-excluded-toggle"
                  className="bt-filter-chip"
                  onClick={() => setShowExcluded((v) => !v)}
                >
                  {t('extras.catalog.showExcludedToggle')}
                </button>
              </div>
            ) : null}
          </div>

          {filteredGames.length === 0 ? (
            <div className="bt-card">
              <div className="bt-empty-state" data-testid="catalog-empty">
                {t('extras.catalog.emptyCatalog')}
              </div>
            </div>
          ) : (
            filteredGames.map((meta) => {
              const primaryDomain = getPrimaryDomain(meta);
              const excluded =
                hasAccessibilityFilter &&
                isExcludedByProfile(
                  meta,
                  profile.colorblind,
                  profile.dyscalculia,
                );

              return (
                <article
                  key={meta.groupId}
                  className="bt-card bt-catalog-card"
                  data-testid={`catalog-game-${meta.groupId}`}
                  data-assessment-only={meta.assessmentOnly ? 'true' : 'false'}
                >
                  <div className="bt-catalog-card__top">
                    <div>
                      <h3 className="bt-catalog-card__title">
                        {meta.title[lang]}
                      </h3>
                      <p className="bt-catalog-card__desc">
                        {meta.shortDescription[lang]}
                      </p>
                    </div>
                    <span className="bt-badge bt-domain-inline">
                      <span
                        className="bt-domain-dot"
                        style={{
                          backgroundColor: DOMAIN_COLOR_VAR[primaryDomain],
                        }}
                        aria-hidden="true"
                      />
                      <span>{t(`training.domains.${primaryDomain}`)}</span>
                    </span>
                  </div>

                  <div className="bt-tag-row">
                    {meta.assessmentOnly ? (
                      <span className="bt-badge bt-badge--accent">
                        {t('extras.catalog.assessmentOnlyTag')}
                      </span>
                    ) : null}
                    {excluded ? (
                      <span className="bt-badge bt-badge--warn">
                        {t('extras.catalog.excludedByFilter')}
                      </span>
                    ) : null}
                    {meta.accessibility.UsesColors ? (
                      <span className="bt-badge">
                        {t('extras.catalog.usesColorsTag')}
                      </span>
                    ) : null}
                    {meta.accessibility.UsesArithmetic ? (
                      <span className="bt-badge">
                        {t('extras.catalog.usesArithmeticTag')}
                      </span>
                    ) : null}
                    {meta.accessibility.UsesDictionary ? (
                      <span className="bt-badge">
                        {t('extras.catalog.usesDictionaryTag')}
                      </span>
                    ) : null}
                    {meta.accessibility.UsesComprehensionFeature ? (
                      <span className="bt-badge">
                        {t('extras.catalog.usesComprehensionTag')}
                      </span>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    className="bt-btn-primary"
                    data-testid={`catalog-launch-${meta.groupId}`}
                    onClick={() => handleLaunchGame(meta)}
                  >
                    {selectedMode === 'practice'
                      ? t('extras.catalog.practiceNow')
                      : selectedMode === 'survivor'
                        ? t('extras.catalog.survivorNow')
                        : t('extras.catalog.launchBtn')}
                  </button>
                </article>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
