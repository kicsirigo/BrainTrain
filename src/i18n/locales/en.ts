import type { LocaleMessages } from '../types.ts';

export const enLocale: LocaleMessages = {
  app: {
    name: 'BrainTrain',
    documentTitle: 'BrainTrain — Adaptive Cognitive Training',
    tagline: 'Personalized daily brain training, 100% local',
  },
  languages: {
    hu: 'Magyar',
    en: 'English',
    switchLabel: 'Language',
  },
  common: {
    ok: 'OK',
    cancel: 'Cancel',
    save: 'Save',
    close: 'Close',
    back: 'Back',
    next: 'Next',
    skip: 'Skip',
    continue: 'Continue',
    start: 'Start',
    retry: 'Retry',
    confirm: 'Confirm',
    delete: 'Delete',
    reset: 'Reset',
    export: 'Export',
    yes: 'Yes',
    no: 'No',
    none: 'None',
    on: 'On',
    off: 'Off',
    all: 'All',
    loading: 'Loading...',
    empty: 'No data',
    done: 'Done',
    undo: 'Undo',
    apply: 'Apply',
    filter: 'Filter',
  },
  plurals: {
    exercise: { one: 'exercise', other: 'exercises' },
    day: { one: 'day', other: 'days' },
    point: { one: 'point', other: 'points' },
    word: { one: 'word', other: 'words' },
    second: { one: 'second', other: 'seconds' },
    minute: { one: 'minute', other: 'minutes' },
    cycle: { one: 'cycle', other: 'cycles' },
    session: { one: 'session', other: 'sessions' },
    mistake: { one: 'mistake', other: 'mistakes' },
    level: { one: 'level', other: 'levels' },
    badge: { one: 'badge', other: 'badges' },
    question: { one: 'question', other: 'questions' },
    round: { one: 'round', other: 'rounds' },
    streakDay: { one: 'day streak', other: 'day streak' },
    lesson: { one: 'lesson', other: 'lessons' },
  },
  time: {
    weekdaysRange: 'Mon–Fri',
    weekendRange: 'Sat–Sun',
    today: 'Today',
    yesterday: 'Yesterday',
    daysAgo: '{days} days ago',
    secondsShort: '{s}s',
    msShort: '{ms} ms',
  },
  errors: {
    generic: 'An unexpected error occurred. Please try again.',
    storageQuota: 'Local browser storage is full — using temporary memory.',
    exportFailed: 'Could not export local data.',
    importInvalidJson: 'The selected file is not a valid BrainTrain backup.',
    ttsUnavailable:
      'Speech synthesis is unavailable in this browser — visual cues are active.',
    audioMutedFallback: 'Sound is muted — visual cues remain active.',
    accessibilityPoolNarrow:
      'Active accessibility filters narrow the exercise pool.',
    noHistory: 'Complete at least one exercise to view history.',
    sliderSumInvalid: 'Domain focus percentages must sum to 100%.',
    resetFailed: 'Could not reset local data.',
    gameLoadFailed: 'Failed to load the exercise.',
    cfqIncomplete: 'Please answer all 25 CFQ questions to continue.',
    noExercisesMatchFilter: 'No exercises match the selected filters.',
  },
  modals: {
    quitWorkoutTitle: 'End Exercise Early?',
    quitWorkoutBody:
      'Your progress in the current round will not be saved if you exit now.',
    quitWorkoutConfirm: 'Exit Exercise',
    resetDataTitle: 'Reset All Local Data?',
    resetDataBody:
      'This will permanently clear your local profile, workout history, cycles, and achievements on this device.',
    resetDataConfirm: 'Delete Everything',
    reOnboardTitle: 'Welcome Back!',
    reOnboardBody:
      'It has been over {days} days since your last session. Would you like to recalibrate with a fresh assessment?',
  },
  onboarding: {
    splash: {
      checking: 'Loading local profile...',
    },
    reOnboard: {
      title: 'Welcome back to BrainTrain!',
      body: 'It has been more than {days} days since your last visit. Would you like to run a new assessment or continue your current plan?',
      retakeBtn: 'New Assessment',
      continueBtn: 'Continue Plan',
      skipToDashboard: 'Go to Dashboard',
    },
    welcome: {
      title: 'Train Your Mind Every Day',
      subtitle:
        'Scientifically grounded cognitive exercises ready for immediate local play.',
      localBadge: '100% local — every exercise and feature unlocked immediately',
      languagePrompt: 'Choose your language',
      startButton: 'Start Training',
      quickStartButton: 'Jump to Assessment',
    },
    survey: {
      title: 'Your Personal Goals',
      subtitle:
        '12 quick questions about your motivation (optional, stored strictly locally).',
      progress: '{current} / {total}',
      skipSurvey: 'Skip Survey',
      nextQuestion: 'Next Question',
      finishSurvey: 'Complete Survey',
      items: {
        q1: {
          question: 'What is your primary goal with BrainTrain?',
          options: [
            'Improve concentration',
            'Strengthen memory',
            'Think faster',
            'Sharpen reasoning',
          ],
        },
        q2: {
          question: 'Which cognitive area feels most challenging right now?',
          options: [
            'Remembering names & tasks',
            'Staying focused amid distractions',
            'Quick decision-making',
            'Spotting complex patterns',
          ],
        },
        q3: {
          question: 'How much time would you like to train each day?',
          options: [
            '5–10 minutes',
            '10–15 minutes',
            '15–25 minutes',
            '25+ minutes',
          ],
        },
        q4: {
          question: 'When do you feel mentally sharpest?',
          options: ['Morning', 'Afternoon', 'Evening', 'It varies'],
        },
        q5: {
          question: 'How many days per week do you plan to train?',
          options: ['2–3 days', '4–5 days', 'Every day'],
        },
        q6: {
          question: 'What kind of challenges do you enjoy most?',
          options: [
            'Spatial & visual puzzles',
            'Word games',
            'Arithmetic tasks',
            'Speed & reflex games',
          ],
        },
        q7: {
          question: 'How do you prefer difficulty to progress?',
          options: [
            'Gradually and gently',
            'Balanced challenge',
            'Push to harder levels quickly',
          ],
        },
        q8: {
          question: 'How often do you feel mentally fatigued during the day?',
          options: ['Rarely', 'Sometimes', 'Often'],
        },
        q9: {
          question: 'Have you used a cognitive training app before?',
          options: ['Never', 'Tried one briefly', 'Regularly'],
        },
        q10: {
          question: 'Which lifestyle habit would you most like to support?',
          options: [
            'Sleep quality',
            'Stress management',
            'Daily energy',
            'Learning new skills',
          ],
        },
        q11: {
          question:
            'Would you like difficulty tiers adjusted automatically or with confirmation?',
          options: ['Automatically', 'Ask me first', 'Decide later in Profile'],
        },
        q12: {
          question: 'What motivates you most to stay consistent?',
          options: [
            'Daily streaks',
            'Beating personal bests',
            'Story & Brain Level progress',
            'Brain science & tips',
          ],
        },
      },
    },
    ageAndData: {
      title: 'Age Group & Local Storage',
      subtitle:
        'Everything runs locally on this device with zero registration required.',
      ageGroupLabel: 'Age group (for percentile comparison)',
      ageGroups: {
        '1': 'Under 18',
        '2': '18–24 years',
        '3': '25–34 years',
        '4': '35–44 years',
        '5': '45–54 years',
        '6': '55–64 years',
        '7': '65–74 years',
        '8': '75+ years',
      },
      localDataTitle: '100% Local Data Storage',
      localDataBody:
        'Your workout scores, statistics, and preferences are stored locally in your browser (IndexedDB / localStorage). You can export a JSON backup or wipe all data at any time.',
      continueBtn: 'Continue to Assessment',
    },
    assessment: {
      title: 'Baseline Assessment',
      cycle1Subtitle:
        '4 quick 60-second tasks to measure all 4 cognitive domains.',
      cycle2Subtitle:
        '5 modern assessment steps and the 25-item CFQ self-check.',
      cycle2Title: 'Cycle 2+ Assessment',
      stepLabel: 'Step {step} / {total}',
      practiceBadge: 'Practice Phase',
      testBadge: 'Test Phase',
      completedStepBadge: 'Completed',
      pendingStepBadge: 'Pending',
      skippedStepBadge: 'Skipped',
      silentTestNotice:
        'Immediate feedback is hidden during the test phase — focus on accuracy and speed.',
      delayedSkipNotice:
        'More than 3 hours have passed since the immediate memory test, so delayed recall was automatically skipped.',
      delayedPendingNotice:
        'Delayed recall (1234) follows the immediate test and must be completed within 3 hours.',
      startStepBtn: 'Start Task',
      skipAssessmentBtn: 'Use Default Baseline Profile',
      finishAssessmentBtn: 'View Report',
    },
    cfq: {
      title: 'Everyday Attention & Memory Self-Check (CFQ)',
      subtitle:
        'Rate how often these everyday slips happened to you over the past 4 weeks.',
      promptPrefix: 'In the last 4 weeks, how often have you...',
      progress: '{answered} / 25 answered',
      questionNumber: 'Question {current} of {total}',
      submitBtn: 'Submit CFQ',
      scoreHint:
        'Lower scores indicate fewer everyday cognitive slips (0–10000).',
      scale: {
        '0': 'Never',
        '1': 'Very rarely',
        '2': 'Occasionally',
        '3': 'Quite often',
        '4': 'Very often',
      },
      subscales: {
        '101': 'Forgetfulness',
        '102': 'Distractibility',
        '103': 'False Triggering',
      },
      items: {
        '10001':
          "Do you read something and find you haven't been thinking about it and must read it again?",
        '10002':
          'Do you find you forget why you went from one part of the house to the other?',
        '10003': 'Do you fail to notice signposts on the road?',
        '10004':
          'Do you find you confuse right and left when giving directions?',
        '10005': 'Do you bump into people?',
        '10006':
          "Do you find you forget whether you've turned off a light or a fire or locked the door?",
        '10007':
          "Do you fail to listen to people's names when you are meeting them?",
        '10008':
          'Do you say something and realize afterwards that it might be taken as insulting?',
        '10009':
          'Do you fail to hear people speaking to you when you are doing something else?',
        '10010': 'Do you lose your temper and regret it?',
        '10011': 'Do you leave important letters or messages unanswered for days?',
        '10012':
          'Do you find you forget which way to turn on a road you know well but rarely use?',
        '10013':
          "Do you fail to see what you want in a supermarket (although it's there)?",
        '10014':
          "Do you find yourself suddenly wondering whether you've used a word correctly?",
        '10015': 'Do you have trouble making up your mind?',
        '10016': 'Do you find you forget appointments?',
        '10017':
          'Do you forget where you put something like a newspaper or a book?',
        '10018':
          'Do you find you accidentally throw away the thing you want and keep what you meant to throw away?',
        '10019':
          'Do you daydream when you ought to be listening to something?',
        '10020': "Do you find you forget people's names?",
        '10021':
          'Do you start doing one thing at home and get distracted into doing something else (unintentionally)?',
        '10022':
          'Do you find you can\'t quite remember something although it\'s "on the tip of your tongue"?',
        '10023': 'Do you find you forget what you came to the shops to buy?',
        '10024': 'Do you drop things?',
        '10025': "Do you find you can't think of anything to say?",
      },
    },
    report: {
      title: 'Assessment Report',
      subtitle: 'Here is your current cognitive profile',
      strengthsTitle: 'Your Strengths',
      weaknessesTitle: 'Focus Areas',
      weakestDomainTag: 'Weakest Domain',
      recommendedTier: 'Recommended starting difficulty: {tier}',
      cfqResultsTitle: 'CFQ Subscales',
      averagePerfLabel: 'Average Relative Performance',
      noCfqYet: 'The 25-item CFQ self-check activates at the start of Cycle 2.',
      defaultProfileNotice:
        'Default baseline profile active — the adaptive engine will calibrate during your first workouts.',
      continueToSetup: 'Configure Training Cycle',
    },
    cycleSetup: {
      title: 'Training Cycle Setup',
      subtitle: 'You can adjust these anytime from the Profile tab.',
      planSummary: 'Plan: {sessions} sessions · {exercises} exercises per session',
      finishSetupBtn: 'Start My Plan!',
    },
  },
  nav: {
    mainLabel: 'Main navigation',
    training: 'Training',
    extras: 'Extras',
    evaluation: 'Evaluation',
    profile: 'Profile',
  },
  training: {
    brainLevel: 'Brain Level {level}',
    brainLevelZero: 'Starter Level',
    brainLevelMax: 'Maximum Level Reached!',
    cycleLabel: 'Cycle {cycle} · Session {session}/{total}',
    storyChapter: 'Chapter {chapter}: {title}',
    storyNextUnlock: 'Next chapter at Brain Level {level}',
    storyProgress: '{unlocked} / {total} chapters',
    storyReadMore: 'Read Story',
    storyLockedChapter: 'Chapter {chapter} — Unlocks at Brain Level {level}',
    storyAllChaptersTitle: 'Story Chapters (1–34)',
    todaySessionTitle: "Today's Training Plan",
    sessionProgress: '{completed} / {total} completed',
    startSession: 'Start Training',
    continueSession: 'Continue Session',
    sessionComplete: "Today's training is complete!",
    startNextSession: 'Prepare Next Session',
    startNewCycle: 'Start New Cycle',
    cycleCompleteTitle: 'Cycle Complete!',
    cycleCompleteBody:
      'Congratulations, you finished Cycle {cycle}! Start a new cycle to continue.',
    cfqDueNotice: 'A baseline check and CFQ self-check open your new cycle.',
    exerciseSlotLabel: 'Exercise {index}',
    slotDone: 'Done',
    slotUpNext: 'Up Next',
    freePlayShortcut: 'Browse All Games',
    currentState: {
      title: 'Current State',
      focusDomain: 'Focus Domain',
      nextExercise: 'Next Exercise',
      streak: '{count} day streak',
      currentTier: 'Current Tier',
      allDoneToday: 'All tasks done for today',
    },
    dailyBooster: {
      title: 'Daily Booster',
      stepsTitle: "Today's Steps",
      markComplete: 'Mark Complete',
      completedBadge: 'Done Today',
      openLesson: 'Open Full Lesson',
      dailyTipTag: 'Daily Tip',
    },
    domains: {
      '1': 'Speed',
      '2': 'Reasoning',
      '3': 'Attention',
      '4': 'Memory',
      '5': 'Self-Regulation',
    },
    tiers: {
      easy: 'Easy',
      medium: 'Medium',
      hard: 'Hard',
      assessment: 'Assessment',
    },
    intensities: {
      easy: 'Easy (18 × 5)',
      normal: 'Normal (22 × 5)',
      intense: 'Intense (21 × 6)',
      max: 'Max (18 × 8)',
    },
  },
  extras: {
    title: 'Extras & Game Library',
    subtitle:
      'Every cognitive lesson, quiz, and all 21 games are unlocked locally.',
    subTabs: {
      lessons: 'Cognitive Lessons',
      catalog: 'Game Catalog',
    },
    categories: {
      body: 'Body & Movement',
      mind: 'Mind & Focus',
      cognitiveHealth: 'Cognitive Health',
      mood: 'Mood & Balance',
      motivation: 'Motivation & Habits',
      sleep: 'Sleep & Recovery',
      nutrition: 'Brain Nutrition',
      memoryTechniques: 'Memory Techniques',
      stressRegulation: 'Stress & Self-Regulation',
      neuroplasticity: 'Neuroplasticity',
    },
    lesson: {
      readMinutes: '{min} min',
      startQuiz: 'Start Quiz',
      nextQuestion: 'Next Question',
      quizResult: '{correct} / {total} correct answers',
      completedTag: 'Completed',
      backToCategories: 'Back to Categories',
      boosterLabel: "Today's Actionable Booster",
      markReadBtn: 'Complete Lesson',
      quizTitle: 'Mini Quiz',
      quizProgress: 'Question {current} of {total}',
      correctBadge: 'Correct!',
      wrongBadge: 'Not quite',
      finishQuizBtn: 'Finish Quiz',
      retakeQuizBtn: 'Retake Quiz',
      allUnlockedBadge: 'All Content Unlocked',
    },
    catalog: {
      filterAll: 'All',
      assessmentOnlyTag: 'Assessment',
      excludedByFilter: 'Hidden by accessibility filter',
      playNow: 'Play Now',
      practiceNow: 'Practice',
      modeLabel: 'Game Mode',
      modeNormal: 'Normal (90s)',
      modePractice: 'Practice',
      modeSurvivor: 'Survivor',
      modeAssessment: 'Assessment',
      tierLabel: 'Difficulty Tier',
      survivorNow: 'Play Survivor',
      launchBtn: 'Launch',
      usesColorsTag: 'Uses Colors',
      usesArithmeticTag: 'Uses Math',
      usesDictionaryTag: 'Uses Words',
      usesComprehensionTag: 'Comprehension',
      showExcludedToggle: 'Show filtered exercises',
      emptyCatalog: 'No exercises match this filter.',
    },
  },
  evaluation: {
    title: 'Evaluation',
    subTabs: {
      performance: 'Performance',
      achievements: 'Achievements',
    },
    performance: {
      domainScoresTitle: 'Cognitive Domains',
      ageComparisonTitle: 'Age Group Comparison',
      percentileLabel: '{pct}th percentile',
      weakestBadge: 'Focus Area',
      scoreCurveTitle: 'Score Progression',
      selectGame: 'Select Exercise',
      weeklyCalendarTitle: 'Weekly Activity',
      streakLabel: '{count} day streak',
      totalWorkouts: 'Total Exercises',
      emptyChart: 'Complete at least one exercise to display the chart.',
      userScoreLegend: 'You',
      ageAverageLegend: 'Age Avg (50th)',
      emptyDomains:
        'Complete an assessment or workout to see your domain profile.',
      scoreAxisLabel: 'Score',
      bestScoreLabel: 'Personal Best',
      avgAccuracyLabel: 'Avg Accuracy',
      sessionsCompletedLabel: 'Sessions Completed',
      activeDayLabel: 'Active day',
      restDayLabel: 'Rest day',
      cfqHistoryTitle: 'Latest CFQ Self-Check',
      noCfqRecorded: 'No CFQ check-in recorded yet.',
    },
    achievements: {
      summary: '{unlocked} / {total} badges unlocked',
      unlockedOn: 'Unlocked: {date}',
      locked: 'Locked',
      unlockedBadge: 'Unlocked',
      progressLabel: '{current} / {target}',
      categories: {
        milestone: 'Milestones',
        streak: 'Streaks',
        mastery: 'Mastery',
        exploration: 'Exploration',
      },
      items: {
        first_assessment: {
          title: 'First Step',
          desc: 'Complete the baseline assessment.',
        },
        first_workout: {
          title: 'Warmed Up',
          desc: 'Complete your first training exercise.',
        },
        first_session: {
          title: 'Daily Finisher',
          desc: 'Complete a full daily training session.',
        },
        cycle_1_complete: {
          title: 'First Cycle',
          desc: 'Complete Cycle 1 (4 sessions).',
        },
        streak_3: {
          title: '3-Day Streak',
          desc: 'Train 3 days in a row.',
        },
        streak_7: {
          title: '7-Day Streak',
          desc: 'Train 7 days in a row.',
        },
        streak_30: {
          title: '30-Day Streak',
          desc: 'Train 30 days in a row.',
        },
        brain_level_5: {
          title: 'Brain Level 5',
          desc: 'Reach Brain Level 5.',
        },
        brain_level_10: {
          title: 'Brain Level 10',
          desc: 'Reach Brain Level 10.',
        },
        brain_level_20: {
          title: 'Brain Level 20',
          desc: 'Reach the maximum Brain Level 20.',
        },
        perfect_accuracy: {
          title: 'Flawless Run',
          desc: 'Achieve 100% accuracy in a normal workout (min. 5 rounds).',
        },
        multiplier_4x: {
          title: 'Peak 4× Multiplier',
          desc: 'Reach the 4× score multiplier during a workout.',
        },
        speed_demon: {
          title: 'Lightning Reflex',
          desc: 'Finish a workout with average reaction time under 800 ms.',
        },
        all_games_played: {
          title: 'Full Catalog Explorer',
          desc: 'Play all 19 active training games.',
        },
        extras_master: {
          title: 'Neuro-Scholar',
          desc: 'Complete lessons and quizzes in all 10 Extras categories.',
        },
        cfq_checkin: {
          title: 'Self-Awareness',
          desc: 'Complete the 25-item CFQ self-assessment.',
        },
      },
    },
  },
  profile: {
    title: 'Profile & Settings',
    localProfileNote: 'Local profile stored on this device only',
    editCycle: {
      title: 'Edit Training Plan',
      domainFocusTitle: 'Domain Focus Split',
      domainFocusTotal: 'Total: {sum}% (100% required)',
      rebalanceBtn: 'Rebalance',
      intensityTitle: 'Cycle Intensity',
      autonomyTitle: 'Difficulty Tier Adaptation',
      autonomyAuto: 'Automatic ("Don\'t ask me")',
      autonomyAsk: 'Ask me after workout',
      autonomyAutoDesc:
        'Automatically updates difficulty tier based on accuracy.',
      autonomyAskDesc:
        'Prompts you to confirm or revert tier changes after workouts.',
      saveCycleBtn: 'Save Training Plan',
      savedNotice: 'Training plan updated!',
      eligibleCountNotice:
        '{count} active exercises eligible with current filters.',
    },
    accessibility: {
      title: 'Accessibility',
      colorblindLabel: 'Colorblind Mode',
      colorblindDesc:
        'Excludes exercises that depend on color discrimination (UsesColors).',
      dyscalculiaLabel: 'Dyscalculia Mode',
      dyscalculiaDesc:
        'Excludes mental arithmetic exercises (UsesArithmetic).',
    },
    appearance: {
      title: 'Appearance & Audio',
      themeLabel: 'Theme',
      themeLight: 'Light',
      themeDark: 'Dark',
      languageLabel: 'Language',
      soundLabel: 'Sound Effects',
      ttsLabel: 'Spoken Digits (TTS)',
    },
    reminders: {
      title: 'Adaptive Reminders',
      weekdayLabel: 'Weekdays ({range})',
      weekendLabel: 'Weekends ({range})',
      adaptiveHint:
        'Automatically shifts toward your real play times (±10 min).',
      ageGroupLabel: 'Age Group',
      timeHint: 'Time (06:00–24:00)',
      doneTodayNote: "Today's training done — remaining reminder cleared.",
    },
    localData: {
      title: 'Local Data Management',
      exportJsonBtn: 'Export Local Data (JSON)',
      exportSuccess: 'Local data downloaded as a JSON file.',
      importJsonBtn: 'Import Backup (JSON)',
      importSuccess: 'Local data restored from backup.',
      reRunAssessmentBtn: 'Retake Assessment',
      resetDataBtn: 'Reset All Local Data',
      resetSuccess: 'All local data has been cleared.',
      storageBackendLabel: 'Storage: {backend}',
      backends: {
        indexeddb: 'IndexedDB',
        localstorage: 'localStorage',
        memory: 'Temporary memory',
      },
    },
  },
  workout: {
    pre: {
      domainBreakdown: 'Targeted Domains',
      difficultySlider: 'Starting Level: {level} / {max}',
      personalGoal: 'Personal Goal: {goal} pts',
      predictorTitle: 'Tier Progression Forecast',
      predictorLikely: 'High chance of advancing',
      predictorBalanced: 'Ideal challenge zone',
      predictorHard: 'High concentration required',
      practiceToggle: 'Practice Mode',
      practiceHint: 'No timer or score pressure — calm practice',
      swapBtn: 'Swap Exercise',
      startBtn: 'Start Exercise',
      tierLabel: 'Tier: {tier}',
      durationLabel: 'Duration: {duration}',
      untimedLabel: 'Untimed',
      inactivityDecayNotice:
        'Starting level adjusted to {level} after a break.',
      startingBonusHint: 'Starting-level compensation bonus active',
      instructionsTitle: 'How to Play',
      swapModalTitle: 'Swap Exercise',
      swapModalEmpty: 'No alternative exercises available with current filters.',
    },
    hud: {
      score: 'Score',
      goal: 'Goal',
      level: 'Level {current}/{max}',
      timeLeft: 'Time Left',
      elapsed: 'Elapsed',
      multiplier: '{value}×',
      streakGood: 'Streak',
      streakBad: 'Misses',
      pause: 'Pause',
      resume: 'Resume',
      stop: 'Exit',
      tutorial: 'Tutorial',
      help: 'Help',
      pausedTitle: 'Exercise Paused',
      loading: 'Preparing...',
      countdown3: '3',
      countdown2: '2',
      countdown1: '1',
      countdownGo: 'Go!',
      warmupBanner: 'Warm-up round — unscored',
      levelUp: 'Level Up!',
      levelDown: 'Level Down',
      timeUp: "Time's up!",
      finalRound: 'Final round — finish up!',
      correct: 'Correct!',
      incorrect: 'Incorrect!',
      watchAndMemorize: 'Watch and memorize!',
      yourTurn: 'Your turn!',
      distractorTask: 'Distractor task',
      practiceBadge: 'Practice Mode',
      survivorBadge: 'Survivor Mode',
      assessmentBadge: 'Assessment',
      roundLabel: 'Round {round}',
      tutorialTitle: 'Tutorial — {game}',
      helpTitle: 'Help — {game}',
      gotItBtn: 'Got it, resume',
      soundToggleLabel: 'Toggle sound',
    },
    post: {
      title: 'Exercise Complete!',
      practiceTitle: 'Practice Finished',
      survivorTitle: 'Survivor Run Complete!',
      assessmentTitle: 'Assessment Step Complete!',
      newPersonalBest: 'New Personal Best!',
      scoreSpeedometerTitle: 'Score vs Goal',
      scoreLabel: 'Score',
      goalLabel: 'Goal',
      goalReached: 'Goal Reached!',
      goalExceeded: '+{delta} pts above goal!',
      goalDelta: '{delta} pts from goal',
      accuracyLabel: 'Accuracy',
      reactionTimeLabel: 'Avg Reaction Time',
      reachedLevelLabel: 'Reached Level',
      correctRoundsLabel: 'Correct rounds: {correct} / {total}',
      highscoresTitle: 'Personal Bests',
      noHighscoresYet: 'This is your first recorded run for this exercise.',
      agePercentileLabel: 'Age group standing: {pct}th percentile',
      feedbackSavedNotice: 'Feedback saved!',
      unlockedBadgesTitle: 'Unlocked Badges',
      reviewCard: {
        upgradeTitle: 'Great job! Ready to advance to {nextTier} tier?',
        downgradeTitle:
          'Would you like to try {nextTier} tier for smoother flow?',
        acceptBtn: 'Switch Tier',
        keepBtn: 'Keep Current',
        appliedNotice: 'Difficulty tier automatically updated to: {tier}',
        followupTitle: 'How does the new ({tier}) tier feel?',
        undoBtn: 'Revert to {prevTier}',
        keepNewBtn: 'Looks good',
        tierRevertedNotice: 'Reverted to {tier} tier',
        keptCurrentNotice: 'Keeping current ({tier}) tier.',
      },
      challengeCard: {
        title: 'How challenging did this feel?',
        tooEasy: 'Too Easy',
        justRight: 'Just Right',
        challenging: 'Challenging',
        tooHard: 'Too Hard',
      },
      nextExerciseBtn: 'Next Exercise',
      finishSessionBtn: 'Finish Session',
    },
    postSession: {
      title: 'Daily Training Complete!',
      subtitle: "Great work — you finished every exercise in today's session.",
      brainLevelTitle: 'Current Brain Level',
      awardsTitle: 'Session Highlights',
      bestAccuracy: 'Best Accuracy',
      mostImproved: 'Most Improved',
      bestReactionTime: 'Fastest Reaction',
      backToDashboard: 'Back to Dashboard',
      cycleCompleteBanner: 'Congratulations! You completed Cycle {cycle}!',
      cfqNextBanner: 'A 25-item CFQ self-check opens your next cycle.',
      sessionSummaryTitle: 'Session Summary',
      totalScoreLabel: 'Total Score',
      avgAccuracyLabel: 'Avg Accuracy',
      exercisesCompletedLabel: 'Exercises Completed',
    },
  },
  games: {
    QuantumLeap: {
      title: 'Quantum Leap',
      shortDesc: 'Jump in the target arrow direction while ignoring distractors!',
      instructions:
        'Jump up-left, up, or up-right matching the center arrow (or the arrow matching your color), avoiding incongruent distractors and traps.',
      tutorial:
        'Look at the center arrow — or the arrow matching your badge color on higher levels — and tap Left, Center, or Right.',
      cues: {
        jumpLeft: 'Up-Left',
        jumpUp: 'Up',
        jumpRight: 'Up-Right',
        matchCenterCue: 'Follow the center arrow!',
        matchColorCue: 'Follow the arrow matching your color!',
      },
    },
    PathFinder: {
      title: 'Path Finder',
      shortDesc: 'Memorize and reproduce the spatial path between dots!',
      instructions:
        'Watch the path connect across the dots, then tap the dots back in the exact same order.',
      tutorial:
        'Wait for the path animation to finish, then tap each dot from first to last.',
      cues: {
        watchPath: 'Watch the path!',
        tapSameOrder: 'Tap the dots in the exact same order!',
      },
    },
    PathFinderReverse: {
      title: 'Path Finder Reverse',
      shortDesc: 'Reproduce the spatial path in reverse order!',
      instructions:
        'Watch the path connect across the dots, then tap the dots backwards from the last dot to the first.',
      tutorial:
        'Observe the entire sequence carefully, then tap from the final dot back to the starting dot.',
      cues: {
        watchPath: 'Watch the path!',
        tapReverseOrder: 'Tap the dots in REVERSE order!',
      },
    },
    Rotator: {
      title: 'Rotator',
      shortDesc: 'Spot the matching rotated 3×3 matrix among moving candidates!',
      instructions:
        'Find the candidate card that matches the 3×3 reference grid after rotation while candidates orbit and rotate.',
      tutorial:
        'Compare the relative cell layout of the reference 3×3 pattern against each rotating candidate and tap the exact match.',
      cues: {
        findMatchingMatrix: 'Find the matching 3×3 reference matrix!',
      },
    },
    FormFusion: {
      title: 'Form Fusion',
      shortDesc: 'Visual union and difference operations on grid patterns!',
      instructions:
        'Combine (+) or subtract (−) the shown grid patterns mentally, then select the matching result from 4 options.',
      tutorial:
        'For (+), keep any cell lit in either pattern. For (−), remove cells present in the second pattern from the first.',
      cues: {
        unionCue: 'Union (+)',
        differenceCue: 'Difference (−)',
        selectResult: 'Select the resulting pattern!',
      },
    },
    MissingLink: {
      title: 'Missing Link',
      shortDesc: 'Raven-style 3×3 visual matrix reasoning (Assessment)',
      instructions:
        'Analyze the visual logic rules across rows and columns of the 3×3 matrix, then select the missing bottom-right tile from 8 choices.',
      tutorial:
        'Check how shapes, counts, or boolean overlays evolve across each row and column to deduce the final cell.',
      cues: {
        completeMatrix: 'Select the pattern that completes the bottom-right cell!',
      },
    },
    QuickSwitch: {
      title: 'Quick Switch',
      shortDesc: 'Trail-Making grid with cyclically alternating rules!',
      instructions:
        'Tap cells in sequence following cyclically alternating rules (Numbers, Letters, Colors, Symbols, Shapes, Rotation, Size).',
      tutorial:
        'Watch the rule banner at the top — each tap advances to the next rule in the cycle.',
      cues: {
        ruleNumbers: 'Numbers',
        ruleLetters: 'Letters',
        ruleColors: 'Colors',
        ruleSymbols: 'Symbols',
        ruleShapes: 'Shapes',
        ruleRotation: 'Rotation',
        ruleSize: 'Size',
        nextTargetCue: 'Next rule: {rule}',
      },
    },
    Symbolism: {
      title: 'Symbolism',
      shortDesc: 'Rapidly match characters to their paired symbols!',
      instructions:
        'Tap the matching code for each symbol. Frequently solved pairs flip face-down for memory recall, and buttons shuffle periodically.',
      tutorial:
        'Use the reference key at the top to match symbols quickly — and remember pairs once they flip face-down!',
      cues: {
        matchSymbol: 'Match the symbol to its character!',
        memorizedHint: 'From memory!',
        shuffledNotice: 'Buttons shuffled!',
      },
    },
    Memobox: {
      title: 'Memobox',
      shortDesc: 'Track shapes jumping into, out of, and between boxes!',
      instructions:
        'Watch colored shapes hop in, out, and across boxes as the boxes swap positions. Answer how many matching items are in the queried box.',
      tutorial:
        'Track each box mentally even when boxes swap places, then answer the count question.',
      cues: {
        questionTemplate: 'How many {color} {shape} are in Box {box}?',
        boxLabel: 'Box {box}',
        colors: {
          red: 'red',
          blue: 'blue',
          green: 'green',
          yellow: 'yellow',
          purple: 'purple',
          orange: 'orange',
        },
        shapesSingular: {
          circle: 'circle',
          triangle: 'triangle',
          square: 'square',
          star: 'star',
          diamond: 'diamond',
        },
        shapesPlural: {
          circle: 'circles',
          triangle: 'triangles',
          square: 'squares',
          star: 'stars',
          diamond: 'diamonds',
        },
      },
    },
    Shuffler: {
      title: 'Shuffler',
      shortDesc: 'Keep your eyes on the target card as cards swap!',
      instructions:
        'Spot the marked target card before it flips face-down, track it through pairwise shuffles, and tap it at the end.',
      tutorial:
        'Keep your gaze locked on the highlighted card while pairs swap positions.',
      cues: {
        memorizeTarget: 'Memorize the marked card!',
        watchShuffles: 'Keep your eyes on the shuffles!',
        tapTarget: 'Where is the target card now?',
      },
    },
    WordSymbolMemory: {
      title: 'Word–Symbol Memory',
      shortDesc: 'Episodic immediate and delayed recognition assessment',
      instructions:
        'Memorize the 20 words and 15 symbols, then indicate Yes or No for each test item on whether it appeared in the study set.',
      tutorial:
        'Form quick mental images for each word and symbol during study, then answer Yes or No accurately.',
      cues: {
        memorizeWords: 'Memorize these words!',
        memorizeSymbols: 'Memorize these symbols!',
        recognitionPrompt: 'Did you see this item earlier?',
        yesButton: 'Yes',
        noButton: 'No',
        delayedIntro: 'Delayed recall — no study phase',
      },
    },
    AlphabetSoup: {
      title: 'Alphabet Soup',
      shortDesc: 'Form valid words from moving letter and syllable tiles!',
      instructions:
        'Tap tiles in sequence to spell valid English words. At higher levels, tiles move and swap positions every few seconds.',
      tutorial:
        'Tap tiles to build a word and press Submit. Clear at any time if you want to start a new word.',
      cues: {
        formWordsPrompt: 'Form valid English words from the tiles!',
        submitWord: 'Submit',
        clearSelection: 'Clear',
        invalidWord: 'Not in dictionary',
        alreadyFound: 'Already found',
        tilesShifted: 'Tiles shifted!',
      },
    },
    Wordsmith: {
      title: 'Wordsmith',
      shortDesc: 'Build target words by picking the right letter at each slot!',
      instructions:
        'Choose between two letters at each position to assemble the word(s). At higher levels, some letters vanish or turn into symbols.',
      tutorial:
        'Select the upper or lower letter in each column to spell the target word from left to right.',
      cues: {
        buildWordPrompt: 'Pick the correct letter for each slot!',
        memoryHiddenCue: 'Recall the hidden letter from memory!',
      },
    },
    VerbalVoyager: {
      title: 'Verbal Voyager',
      shortDesc: 'Quickly judge which word can (or cannot) be formed from the pool!',
      instructions:
        "Check the center letter pool! Pick the formable word in Go mode, the UNFORMABLE word in Inverse mode, or tap 'NONE' if no option matches.",
      tutorial:
        'Each letter in the center pool can be used at most once per word. Read the prompt carefully for Go vs Inverse!',
      cues: {
        goPrompt: 'Which word CAN be formed?',
        inversePrompt: 'Which word CANNOT be formed?',
        noneButton: 'NONE',
      },
    },
    WordMemoBox: {
      title: 'Word MemoBox',
      shortDesc: 'Continuous verbal working memory box challenge!',
      instructions:
        'Words slide into the box. Every few words, answer Yes or No whether the queried word is currently inside the box.',
      tutorial:
        'Keep track of every word that enters the box — and watch out for similar lure words!',
      cues: {
        watchWords: 'Watch the words entering the box!',
        probeQuestion: 'Is "{word}" inside the box?',
        yesButton: 'Yes',
        noButton: 'No',
      },
    },
    ColorCraze: {
      title: 'Color Craze',
      shortDesc: 'Stroop interference with colors, symbols, and negation!',
      instructions:
        "Pick the card matching the prompted rule (Color or Symbol). Watch out for 'NOT' cues — when negated, choose a card that does NOT match.",
      tutorial:
        'Read the rule header first (COLOR or SYMBOL, and whether NOT is active), then tap a matching card.',
      cues: {
        ruleColor: 'COLOR',
        ruleSymbol: 'SYMBOL',
        negationCue: 'NOT',
        matchInstruction: 'Match: {rule}',
        negatedInstruction: 'Does {neg} match: {rule}',
        colors: {
          red: 'Red',
          blue: 'Blue',
          green: 'Green',
          yellow: 'Yellow',
          purple: 'Purple',
          orange: 'Orange',
        },
      },
    },
    Memoflow: {
      title: 'Memoflow',
      shortDesc: 'Classic visual N-back working memory challenge!',
      instructions:
        'Watch the continuous stream of cards and signal whenever the current card matches the one shown N steps ago.',
      tutorial:
        'Compare each new symbol with the symbol that appeared N cards earlier, then tap Match or No Match.',
      cues: {
        nBackLabel: '{n}-back',
        matchButton: 'Match',
        noMatchButton: 'No Match',
      },
    },
    MathBlitz: {
      title: 'Math Blitz',
      shortDesc: 'Fast-paced equation conveyor belt!',
      instructions:
        'Fill in the missing operand or operator in each equation before time runs out!',
      tutorial:
        'Read the equation on the conveyor belt and tap the choice that makes it true.',
      cues: {
        missingOperandCue: 'Fill the missing number!',
        missingOperatorCue: 'Fill the missing operator!',
      },
    },
    Formula: {
      title: 'Formula',
      shortDesc: 'Pick the two number tiles that produce the target result!',
      instructions:
        'Given a target number and operator, tap the two number tiles that combine to equal the target.',
      tutorial:
        'Select the first and second number in order so the operation produces the target value.',
      cues: {
        pickTwoNumbers: 'Pick two numbers that produce the target!',
        targetEquation: '? {op} ? = {target}',
      },
    },
    ChainReaction: {
      title: 'Chain Reaction',
      shortDesc:
        'Continuous mental arithmetic chain with disappearing symbol values!',
      instructions:
        'Compute each operation using the previous result as the next left operand. At higher levels, memorize symbol-to-number substitutions after they vanish.',
      tutorial:
        'Keep the running total in your head after every step — and remember any symbol values shown before they disappear!',
      cues: {
        currentValue: 'Current value: {val}',
        rememberSymbolHint: "Remember the symbol's value!",
        submitAnswer: 'OK',
      },
    },
    Parita: {
      title: 'Parita',
      shortDesc: 'Dual N-back: simultaneous visual symbols and spoken digits!',
      instructions:
        'Track both visual symbols and spoken digits (1–9) at the same time! Press Visual Match or Audio Match whenever either stream matches N steps back.',
      tutorial:
        'Both streams advance together each beat. You can tap Visual Match, Audio Match, both, or neither.',
      cues: {
        nBackLabel: '{n}-back',
        visualMatch: 'Visual Match',
        audioMatch: 'Audio Match',
        ttsLang: 'en-US',
        audioFallbackBadge: 'Audio: {digit}',
        spokenDigits: {
          '1': 'one',
          '2': 'two',
          '3': 'three',
          '4': 'four',
          '5': 'five',
          '6': 'six',
          '7': 'seven',
          '8': 'eight',
          '9': 'nine',
        },
      },
    },
  },
};
