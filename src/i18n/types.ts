export type Locale = 'hu' | 'en';

export type PluralUnitKey =
  | 'exercise'
  | 'day'
  | 'point'
  | 'word'
  | 'second'
  | 'minute'
  | 'cycle'
  | 'session'
  | 'mistake'
  | 'level'
  | 'badge'
  | 'question'
  | 'round'
  | 'streakDay'
  | 'lesson';

export interface PluralForms {
  one: string;
  other: string;
}

export interface SurveyItemTranslation {
  question: string;
  options: readonly string[];
}

export interface AchievementTranslation {
  title: string;
  desc: string;
}

export interface GameTranslationBase<TCues = Record<string, unknown>> {
  title: string;
  shortDesc: string;
  instructions: string;
  tutorial: string;
  cues: TCues;
}

export interface LocaleMessages {
  app: {
    name: string;
    documentTitle: string;
    tagline: string;
  };
  languages: {
    hu: string;
    en: string;
    switchLabel: string;
  };
  common: {
    ok: string;
    cancel: string;
    save: string;
    close: string;
    back: string;
    next: string;
    skip: string;
    continue: string;
    start: string;
    retry: string;
    confirm: string;
    delete: string;
    reset: string;
    export: string;
    yes: string;
    no: string;
    none: string;
    on: string;
    off: string;
    all: string;
    loading: string;
    empty: string;
    done: string;
    undo: string;
    apply: string;
    filter: string;
  };
  plurals: Record<PluralUnitKey, PluralForms>;
  time: {
    weekdaysRange: string;
    weekendRange: string;
    today: string;
    yesterday: string;
    daysAgo: string;
    secondsShort: string;
    msShort: string;
  };
  errors: {
    generic: string;
    storageQuota: string;
    exportFailed: string;
    importInvalidJson: string;
    ttsUnavailable: string;
    audioMutedFallback: string;
    accessibilityPoolNarrow: string;
    noHistory: string;
    sliderSumInvalid: string;
    resetFailed: string;
    gameLoadFailed: string;
    cfqIncomplete: string;
    noExercisesMatchFilter: string;
  };
  modals: {
    quitWorkoutTitle: string;
    quitWorkoutBody: string;
    quitWorkoutConfirm: string;
    resetDataTitle: string;
    resetDataBody: string;
    resetDataConfirm: string;
    reOnboardTitle: string;
    reOnboardBody: string;
  };
  onboarding: {
    splash: {
      checking: string;
    };
    reOnboard: {
      title: string;
      body: string;
      retakeBtn: string;
      continueBtn: string;
      skipToDashboard: string;
    };
    welcome: {
      title: string;
      subtitle: string;
      localBadge: string;
      languagePrompt: string;
      startButton: string;
      quickStartButton: string;
    };
    survey: {
      title: string;
      subtitle: string;
      progress: string;
      skipSurvey: string;
      nextQuestion: string;
      finishSurvey: string;
      items: Record<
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
        | 'q12',
        SurveyItemTranslation
      >;
    };
    ageAndData: {
      title: string;
      subtitle: string;
      ageGroupLabel: string;
      ageGroups: Record<'1' | '2' | '3' | '4' | '5' | '6' | '7' | '8', string>;
      localDataTitle: string;
      localDataBody: string;
      continueBtn: string;
    };
    assessment: {
      title: string;
      cycle1Subtitle: string;
      cycle2Subtitle: string;
      cycle2Title: string;
      stepLabel: string;
      practiceBadge: string;
      testBadge: string;
      completedStepBadge: string;
      pendingStepBadge: string;
      skippedStepBadge: string;
      silentTestNotice: string;
      delayedSkipNotice: string;
      delayedPendingNotice: string;
      startStepBtn: string;
      skipAssessmentBtn: string;
      finishAssessmentBtn: string;
    };
    cfq: {
      title: string;
      subtitle: string;
      promptPrefix: string;
      progress: string;
      questionNumber: string;
      submitBtn: string;
      scoreHint: string;
      scale: Record<'0' | '1' | '2' | '3' | '4', string>;
      subscales: Record<'101' | '102' | '103', string>;
      items: Record<
        | '10001'
        | '10002'
        | '10003'
        | '10004'
        | '10005'
        | '10006'
        | '10007'
        | '10008'
        | '10009'
        | '10010'
        | '10011'
        | '10012'
        | '10013'
        | '10014'
        | '10015'
        | '10016'
        | '10017'
        | '10018'
        | '10019'
        | '10020'
        | '10021'
        | '10022'
        | '10023'
        | '10024'
        | '10025',
        string
      >;
    };
    report: {
      title: string;
      subtitle: string;
      strengthsTitle: string;
      weaknessesTitle: string;
      weakestDomainTag: string;
      recommendedTier: string;
      cfqResultsTitle: string;
      averagePerfLabel: string;
      noCfqYet: string;
      defaultProfileNotice: string;
      continueToSetup: string;
    };
    cycleSetup: {
      title: string;
      subtitle: string;
      planSummary: string;
      finishSetupBtn: string;
    };
  };
  nav: {
    mainLabel: string;
    training: string;
    extras: string;
    evaluation: string;
    profile: string;
  };
  training: {
    brainLevel: string;
    brainLevelZero: string;
    brainLevelMax: string;
    cycleLabel: string;
    storyChapter: string;
    storyNextUnlock: string;
    storyProgress: string;
    storyReadMore: string;
    storyLockedChapter: string;
    storyAllChaptersTitle: string;
    todaySessionTitle: string;
    sessionProgress: string;
    startSession: string;
    continueSession: string;
    sessionComplete: string;
    startNextSession: string;
    startNewCycle: string;
    cycleCompleteTitle: string;
    cycleCompleteBody: string;
    cfqDueNotice: string;
    exerciseSlotLabel: string;
    slotDone: string;
    slotUpNext: string;
    freePlayShortcut: string;
    currentState: {
      title: string;
      focusDomain: string;
      nextExercise: string;
      streak: string;
      currentTier: string;
      allDoneToday: string;
    };
    dailyBooster: {
      title: string;
      stepsTitle: string;
      markComplete: string;
      completedBadge: string;
      openLesson: string;
      dailyTipTag: string;
    };
    domains: Record<'1' | '2' | '3' | '4' | '5', string>;
    tiers: {
      easy: string;
      medium: string;
      hard: string;
      assessment: string;
    };
    intensities: {
      easy: string;
      normal: string;
      intense: string;
      max: string;
    };
  };
  extras: {
    title: string;
    subtitle: string;
    subTabs: {
      lessons: string;
      catalog: string;
    };
    categories: {
      body: string;
      mind: string;
      cognitiveHealth: string;
      mood: string;
      motivation: string;
      sleep: string;
      nutrition: string;
      memoryTechniques: string;
      stressRegulation: string;
      neuroplasticity: string;
    };
    lesson: {
      readMinutes: string;
      startQuiz: string;
      nextQuestion: string;
      quizResult: string;
      completedTag: string;
      backToCategories: string;
      boosterLabel: string;
      markReadBtn: string;
      quizTitle: string;
      quizProgress: string;
      correctBadge: string;
      wrongBadge: string;
      finishQuizBtn: string;
      retakeQuizBtn: string;
      allUnlockedBadge: string;
    };
    catalog: {
      filterAll: string;
      assessmentOnlyTag: string;
      excludedByFilter: string;
      playNow: string;
      practiceNow: string;
      modeLabel: string;
      modeNormal: string;
      modePractice: string;
      modeSurvivor: string;
      modeAssessment: string;
      tierLabel: string;
      survivorNow: string;
      launchBtn: string;
      usesColorsTag: string;
      usesArithmeticTag: string;
      usesDictionaryTag: string;
      usesComprehensionTag: string;
      showExcludedToggle: string;
      emptyCatalog: string;
    };
  };
  evaluation: {
    title: string;
    subTabs: {
      performance: string;
      achievements: string;
    };
    performance: {
      domainScoresTitle: string;
      ageComparisonTitle: string;
      percentileLabel: string;
      weakestBadge: string;
      scoreCurveTitle: string;
      selectGame: string;
      weeklyCalendarTitle: string;
      streakLabel: string;
      totalWorkouts: string;
      emptyChart: string;
      userScoreLegend: string;
      ageAverageLegend: string;
      emptyDomains: string;
      scoreAxisLabel: string;
      bestScoreLabel: string;
      avgAccuracyLabel: string;
      sessionsCompletedLabel: string;
      activeDayLabel: string;
      restDayLabel: string;
      cfqHistoryTitle: string;
      noCfqRecorded: string;
    };
    achievements: {
      summary: string;
      unlockedOn: string;
      locked: string;
      unlockedBadge: string;
      progressLabel: string;
      categories: Record<'milestone' | 'streak' | 'mastery' | 'exploration', string>;
      items: Record<
        | 'first_assessment'
        | 'first_workout'
        | 'first_session'
        | 'cycle_1_complete'
        | 'streak_3'
        | 'streak_7'
        | 'streak_30'
        | 'brain_level_5'
        | 'brain_level_10'
        | 'brain_level_20'
        | 'perfect_accuracy'
        | 'multiplier_4x'
        | 'speed_demon'
        | 'all_games_played'
        | 'extras_master'
        | 'cfq_checkin',
        AchievementTranslation
      >;
    };
  };
  profile: {
    title: string;
    localProfileNote: string;
    editCycle: {
      title: string;
      domainFocusTitle: string;
      domainFocusTotal: string;
      rebalanceBtn: string;
      intensityTitle: string;
      autonomyTitle: string;
      autonomyAuto: string;
      autonomyAsk: string;
      autonomyAutoDesc: string;
      autonomyAskDesc: string;
      saveCycleBtn: string;
      savedNotice: string;
      eligibleCountNotice: string;
    };
    accessibility: {
      title: string;
      colorblindLabel: string;
      colorblindDesc: string;
      dyscalculiaLabel: string;
      dyscalculiaDesc: string;
    };
    appearance: {
      title: string;
      themeLabel: string;
      themeLight: string;
      themeDark: string;
      languageLabel: string;
      soundLabel: string;
      ttsLabel: string;
    };
    reminders: {
      title: string;
      weekdayLabel: string;
      weekendLabel: string;
      adaptiveHint: string;
      ageGroupLabel: string;
      timeHint: string;
      doneTodayNote: string;
    };
    localData: {
      title: string;
      exportJsonBtn: string;
      exportSuccess: string;
      importJsonBtn: string;
      importSuccess: string;
      reRunAssessmentBtn: string;
      resetDataBtn: string;
      resetSuccess: string;
      storageBackendLabel: string;
      backends: {
        indexeddb: string;
        localstorage: string;
        memory: string;
      };
    };
  };
  workout: {
    pre: {
      domainBreakdown: string;
      difficultySlider: string;
      personalGoal: string;
      predictorTitle: string;
      predictorLikely: string;
      predictorBalanced: string;
      predictorHard: string;
      practiceToggle: string;
      practiceHint: string;
      swapBtn: string;
      startBtn: string;
      tierLabel: string;
      durationLabel: string;
      untimedLabel: string;
      inactivityDecayNotice: string;
      startingBonusHint: string;
      instructionsTitle: string;
      swapModalTitle: string;
      swapModalEmpty: string;
    };
    hud: {
      score: string;
      goal: string;
      level: string;
      timeLeft: string;
      elapsed: string;
      multiplier: string;
      streakGood: string;
      streakBad: string;
      pause: string;
      resume: string;
      stop: string;
      tutorial: string;
      help: string;
      pausedTitle: string;
      loading: string;
      countdown3: string;
      countdown2: string;
      countdown1: string;
      countdownGo: string;
      warmupBanner: string;
      levelUp: string;
      levelDown: string;
      timeUp: string;
      finalRound: string;
      correct: string;
      incorrect: string;
      watchAndMemorize: string;
      yourTurn: string;
      distractorTask: string;
      practiceBadge: string;
      survivorBadge: string;
      assessmentBadge: string;
      roundLabel: string;
      tutorialTitle: string;
      helpTitle: string;
      gotItBtn: string;
      soundToggleLabel: string;
    };
    post: {
      title: string;
      practiceTitle: string;
      survivorTitle: string;
      assessmentTitle: string;
      newPersonalBest: string;
      scoreSpeedometerTitle: string;
      scoreLabel: string;
      goalLabel: string;
      goalReached: string;
      goalExceeded: string;
      goalDelta: string;
      accuracyLabel: string;
      reactionTimeLabel: string;
      reachedLevelLabel: string;
      correctRoundsLabel: string;
      highscoresTitle: string;
      noHighscoresYet: string;
      agePercentileLabel: string;
      feedbackSavedNotice: string;
      unlockedBadgesTitle: string;
      reviewCard: {
        upgradeTitle: string;
        downgradeTitle: string;
        acceptBtn: string;
        keepBtn: string;
        appliedNotice: string;
        followupTitle: string;
        undoBtn: string;
        keepNewBtn: string;
        tierRevertedNotice: string;
        keptCurrentNotice: string;
      };
      challengeCard: {
        title: string;
        tooEasy: string;
        justRight: string;
        challenging: string;
        tooHard: string;
      };
      nextExerciseBtn: string;
      finishSessionBtn: string;
    };
    postSession: {
      title: string;
      subtitle: string;
      brainLevelTitle: string;
      awardsTitle: string;
      bestAccuracy: string;
      mostImproved: string;
      bestReactionTime: string;
      backToDashboard: string;
      cycleCompleteBanner: string;
      cfqNextBanner: string;
      sessionSummaryTitle: string;
      totalScoreLabel: string;
      avgAccuracyLabel: string;
      exercisesCompletedLabel: string;
    };
  };
  games: {
    QuantumLeap: GameTranslationBase<{
      jumpLeft: string;
      jumpUp: string;
      jumpRight: string;
      matchCenterCue: string;
      matchColorCue: string;
    }>;
    PathFinder: GameTranslationBase<{
      watchPath: string;
      tapSameOrder: string;
    }>;
    PathFinderReverse: GameTranslationBase<{
      watchPath: string;
      tapReverseOrder: string;
    }>;
    Rotator: GameTranslationBase<{
      findMatchingMatrix: string;
    }>;
    FormFusion: GameTranslationBase<{
      unionCue: string;
      differenceCue: string;
      selectResult: string;
    }>;
    MissingLink: GameTranslationBase<{
      completeMatrix: string;
    }>;
    QuickSwitch: GameTranslationBase<{
      ruleNumbers: string;
      ruleLetters: string;
      ruleColors: string;
      ruleSymbols: string;
      ruleShapes: string;
      ruleRotation: string;
      ruleSize: string;
      nextTargetCue: string;
    }>;
    Symbolism: GameTranslationBase<{
      matchSymbol: string;
      memorizedHint: string;
      shuffledNotice: string;
    }>;
    Memobox: GameTranslationBase<{
      questionTemplate: string;
      boxLabel: string;
      colors: Record<'red' | 'blue' | 'green' | 'yellow' | 'purple' | 'orange', string>;
      shapesSingular: Record<'circle' | 'triangle' | 'square' | 'star' | 'diamond', string>;
      shapesPlural: Record<'circle' | 'triangle' | 'square' | 'star' | 'diamond', string>;
    }>;
    Shuffler: GameTranslationBase<{
      memorizeTarget: string;
      watchShuffles: string;
      tapTarget: string;
    }>;
    WordSymbolMemory: GameTranslationBase<{
      memorizeWords: string;
      memorizeSymbols: string;
      recognitionPrompt: string;
      yesButton: string;
      noButton: string;
      delayedIntro: string;
    }>;
    AlphabetSoup: GameTranslationBase<{
      formWordsPrompt: string;
      submitWord: string;
      clearSelection: string;
      invalidWord: string;
      alreadyFound: string;
      tilesShifted: string;
    }>;
    Wordsmith: GameTranslationBase<{
      buildWordPrompt: string;
      memoryHiddenCue: string;
    }>;
    VerbalVoyager: GameTranslationBase<{
      goPrompt: string;
      inversePrompt: string;
      noneButton: string;
    }>;
    WordMemoBox: GameTranslationBase<{
      watchWords: string;
      probeQuestion: string;
      yesButton: string;
      noButton: string;
    }>;
    ColorCraze: GameTranslationBase<{
      ruleColor: string;
      ruleSymbol: string;
      negationCue: string;
      matchInstruction: string;
      negatedInstruction: string;
      colors: Record<'red' | 'blue' | 'green' | 'yellow' | 'purple' | 'orange', string>;
    }>;
    Memoflow: GameTranslationBase<{
      nBackLabel: string;
      matchButton: string;
      noMatchButton: string;
    }>;
    MathBlitz: GameTranslationBase<{
      missingOperandCue: string;
      missingOperatorCue: string;
    }>;
    Formula: GameTranslationBase<{
      pickTwoNumbers: string;
      targetEquation: string;
    }>;
    ChainReaction: GameTranslationBase<{
      currentValue: string;
      rememberSymbolHint: string;
      submitAnswer: string;
    }>;
    Parita: GameTranslationBase<{
      nBackLabel: string;
      visualMatch: string;
      audioMatch: string;
      ttsLang: string;
      audioFallbackBadge: string;
      spokenDigits: Record<'1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9', string>;
    }>;
  };
}

type DotPaths<T> = {
  [K in keyof T & string]: T[K] extends string
    ? K
    : T[K] extends readonly unknown[]
      ? never
      : T[K] extends Record<string, unknown>
        ? `${K}.${DotPaths<T[K]>}`
        : never;
}[keyof T & string];

export type TranslationKey = DotPaths<LocaleMessages>;
export type LocaleListener = (lang: Locale) => void;

export interface I18nService {
  getLanguage(): Locale;
  setLanguage(lang: Locale): void;
  t(key: TranslationKey | (string & {}), params?: Record<string, string | number>): string;
  formatNumber(n: number, opts?: Intl.NumberFormatOptions): string;
  getWeekdayShorts(): string[];

  subscribe(listener: LocaleListener): () => void;
  onLanguageChange(cb: LocaleListener): () => void;
  tPlural(unit: PluralUnitKey, count: number): string;
  formatCount(count: number, unit: PluralUnitKey): string;
  formatPercent(ratio01: number, decimals?: number): string;
  formatDuration(seconds: number): string;
  getWeekdayRangeLabels(): { weekdays: string; weekend: string };
}

export interface MemoryWordSet {
  targets: string[];
  lures: string[];
}

export interface VerbalVoyagerRoundData {
  pool: string[];
  formable: string[];
  lures: string[];
}

export interface DictionaryCorpus {
  lang: Locale;
  alphabet: readonly string[];
  singleLetters: readonly string[];
  digraphs: readonly string[];
  syllableTiles: readonly string[];
  taskWords: readonly string[];
  extraCheckWords: readonly string[];
  wordSymbolMemory: {
    targets: readonly string[];
    lures: readonly string[];
  };
  confusableLetters: Record<string, readonly string[]>;
}

export interface DictionaryService {
  getTaskWords(lang: Locale, minLen: number, maxLen: number, count: number): string[];
  isValidWord(lang: Locale, word: string): boolean;
  getAlphabet(lang: Locale): string[];

  getSingleLetters(lang: Locale): string[];
  getDigraphs(lang: Locale): string[];
  getAlphabetTiles(lang: Locale, itemSize: 1 | 2 | 3): string[];
  tokenizeIntoTiles(lang: Locale, word: string, maxTileSize?: 1 | 2 | 3): string[];
  getWordSymbolMemoryPool(lang: Locale): {
    targets: readonly string[];
    lures: readonly string[];
  };
  getMemoryWordSet(lang: Locale, targetCount?: number, lureCount?: number): MemoryWordSet;
  getLetterDistractor(lang: Locale, targetChar: string): string;
  canFormWord(lang: Locale, word: string, letterPool: readonly string[]): boolean;
  getVerbalVoyagerPool(
    lang: Locale,
    formableCount: number,
    lureCount: number,
    minLen?: number,
    maxLen?: number,
    poolSize?: number,
  ): VerbalVoyagerRoundData;
}
