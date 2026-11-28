import type {
  AchievementDef,
  AgeGroup,
  BilingualText,
  CfqSubscaleId,
  DomainId,
  Intensity,
  OnboardingSurveyQuestion,
} from './types.ts';

export const ONBOARDING_SURVEY_QUESTIONS: OnboardingSurveyQuestion[] = [
  {
    id: 'onb_01',
    order: 1,
    analyticsOnly: true,
    question: {
      hu: 'Mi a legfőbb célod a BrainTrain használatával?',
      en: 'What is your primary goal with BrainTrain?',
    },
    options: [
      { value: 'focus', label: { hu: 'Koncentráció javítása', en: 'Improve concentration' } },
      { value: 'memory', label: { hu: 'Memória erősítése', en: 'Strengthen memory' } },
      { value: 'speed', label: { hu: 'Gyorsabb gondolkodás', en: 'Think faster' } },
      { value: 'logic', label: { hu: 'Logikai készségek fejlesztése', en: 'Sharpen reasoning' } },
    ],
  },
  {
    id: 'onb_02',
    order: 2,
    analyticsOnly: true,
    question: {
      hu: 'Melyik kognitív területet érzed most a legnagyobb kihívásnak?',
      en: 'Which cognitive area feels most challenging right now?',
    },
    options: [
      { value: 'memory', label: { hu: 'Nevek és teendők megjegyzése', en: 'Remembering names & tasks' } },
      { value: 'attention', label: { hu: 'Fókusz megtartása zajban', en: 'Staying focused amid distractions' } },
      { value: 'speed', label: { hu: 'Gyors döntéshozatal', en: 'Quick decision-making' } },
      { value: 'reasoning', label: { hu: 'Összefüggések átlátása', en: 'Spotting complex patterns' } },
    ],
  },
  {
    id: 'onb_03',
    order: 3,
    analyticsOnly: true,
    question: {
      hu: 'Naponta mennyi időt szeretnél agytornára szánni?',
      en: 'How much time would you like to train each day?',
    },
    options: [
      { value: '5m', label: { hu: '5–10 perc', en: '5–10 minutes' } },
      { value: '15m', label: { hu: '10–15 perc', en: '10–15 minutes' } },
      { value: '20m', label: { hu: '15–25 perc', en: '15–25 minutes' } },
      { value: '30m', label: { hu: '25+ perc', en: '25+ minutes' } },
    ],
  },
  {
    id: 'onb_04',
    order: 4,
    analyticsOnly: true,
    question: {
      hu: 'Melyik napszakban vagy a legfrissebb szellemileg?',
      en: 'When do you feel mentally sharpest?',
    },
    options: [
      { value: 'morning', label: { hu: 'Reggel', en: 'Morning' } },
      { value: 'afternoon', label: { hu: 'Délután', en: 'Afternoon' } },
      { value: 'evening', label: { hu: 'Este', en: 'Evening' } },
      { value: 'varies', label: { hu: 'Változó', en: 'It varies' } },
    ],
  },
  {
    id: 'onb_05',
    order: 5,
    analyticsOnly: true,
    question: {
      hu: 'Hány napot tervezel edzeni egy héten?',
      en: 'How many days per week do you plan to train?',
    },
    options: [
      { value: '3d', label: { hu: '2–3 nap', en: '2–3 days' } },
      { value: '5d', label: { hu: '4–5 nap', en: '4–5 days' } },
      { value: '7d', label: { hu: 'Minden nap', en: 'Every day' } },
    ],
  },
  {
    id: 'onb_06',
    order: 6,
    analyticsOnly: true,
    question: {
      hu: 'Milyen típusú kihívásokat élvezel a leginkább?',
      en: 'What kind of challenges do you enjoy most?',
    },
    options: [
      { value: 'spatial', label: { hu: 'Térbeli és vizuális fejtörők', en: 'Spatial & visual puzzles' } },
      { value: 'words', label: { hu: 'Szójátékok', en: 'Word games' } },
      { value: 'math', label: { hu: 'Számolási feladatok', en: 'Arithmetic tasks' } },
      { value: 'reaction', label: { hu: 'Gyorsasági és reflexjátékok', en: 'Speed & reflex games' } },
    ],
  },
  {
    id: 'onb_07',
    order: 7,
    analyticsOnly: true,
    question: {
      hu: 'Hogyan viszonyulsz a növekvő nehézséghez?',
      en: 'How do you prefer difficulty to progress?',
    },
    options: [
      { value: 'steady', label: { hu: 'Fokozatosan, kíméletesen', en: 'Gradually and gently' } },
      { value: 'balanced', label: { hu: 'Kiegyensúlyozott kihívással', en: 'Balanced challenge' } },
      { value: 'intense', label: { hu: 'Gyorsan a nehezebb szintek felé', en: 'Push to harder levels quickly' } },
    ],
  },
  {
    id: 'onb_08',
    order: 8,
    analyticsOnly: true,
    question: {
      hu: 'Milyen gyakran érzed magad mentálisan fáradtnak napközben?',
      en: 'How often do you feel mentally fatigued during the day?',
    },
    options: [
      { value: 'rarely', label: { hu: 'Ritkán', en: 'Rarely' } },
      { value: 'sometimes', label: { hu: 'Néha', en: 'Sometimes' } },
      { value: 'often', label: { hu: 'Gyakran', en: 'Often' } },
    ],
  },
  {
    id: 'onb_09',
    order: 9,
    analyticsOnly: true,
    question: {
      hu: 'Használtál már korábban kognitív tréningalkalmazást?',
      en: 'Have you used a cognitive training app before?',
    },
    options: [
      { value: 'never', label: { hu: 'Még soha', en: 'Never' } },
      { value: 'tried', label: { hu: 'Kipróbáltam már', en: 'Tried one briefly' } },
      { value: 'regular', label: { hu: 'Rendszeresen', en: 'Regularly' } },
    ],
  },
  {
    id: 'onb_10',
    order: 10,
    analyticsOnly: true,
    question: {
      hu: 'Melyik életmódbeli tényezőn szeretnél leginkább javítani?',
      en: 'Which lifestyle habit would you most like to support?',
    },
    options: [
      { value: 'sleep', label: { hu: 'Alvásminőség', en: 'Sleep quality' } },
      { value: 'stress', label: { hu: 'Stresszkezelés', en: 'Stress management' } },
      { value: 'energy', label: { hu: 'Napi energiaszint', en: 'Daily energy' } },
      { value: 'learning', label: { hu: 'Új készségek tanulása', en: 'Learning new skills' } },
    ],
  },
  {
    id: 'onb_11',
    order: 11,
    analyticsOnly: true,
    question: {
      hu: 'Szeretnéd, hogy a rendszer automatikusan igazítsa a szintet, vagy kérdezzen rá?',
      en: 'Would you like difficulty tiers adjusted automatically or with confirmation?',
    },
    options: [
      { value: 'auto', label: { hu: 'Automatikusan', en: 'Automatically' } },
      { value: 'ask', label: { hu: 'Kérdezzen meg', en: 'Ask me first' } },
      { value: 'later', label: { hu: 'Később állítom be', en: 'Decide later in Profile' } },
    ],
  },
  {
    id: 'onb_12',
    order: 12,
    analyticsOnly: true,
    question: {
      hu: 'Mi motivál legjobban a rendszeres gyakorlásban?',
      en: 'What motivates you most to stay consistent?',
    },
    options: [
      { value: 'streaks', label: { hu: 'Napi sorozatok', en: 'Daily streaks' } },
      { value: 'scores', label: { hu: 'Saját rekordok megdöntése', en: 'Beating personal bests' } },
      { value: 'story', label: { hu: 'A fejlődési történet és agyszint', en: 'Story & Brain Level progress' } },
      { value: 'science', label: { hu: 'Tudományos háttér és tippek', en: 'Brain science & tips' } },
    ],
  },
];

export const ACHIEVEMENTS_CATALOG: AchievementDef[] = [
  {
    id: 'first_assessment',
    icon: 'compass',
    category: 'milestone',
    title: { hu: 'Első lépés', en: 'First Step' },
    description: {
      hu: 'Teljesítsd az alap szintfelmérőt.',
      en: 'Complete the baseline assessment.',
    },
    targetValue: 1,
  },
  {
    id: 'first_workout',
    icon: 'flame',
    category: 'milestone',
    title: { hu: 'Bemelegítés', en: 'Warmed Up' },
    description: {
      hu: 'Fejezd be az első edzésgyakorlatot.',
      en: 'Complete your first training exercise.',
    },
    targetValue: 1,
  },
  {
    id: 'first_session',
    icon: 'check-circle',
    category: 'milestone',
    title: { hu: 'Napi teljesítés', en: 'Daily Finisher' },
    description: {
      hu: 'Teljesíts egy teljes napi edzést.',
      en: 'Complete a full daily training session.',
    },
    targetValue: 1,
  },
  {
    id: 'cycle_1_complete',
    icon: 'award',
    category: 'milestone',
    title: { hu: 'Első ciklus', en: 'First Cycle' },
    description: {
      hu: 'Fejezd be az 1. bevezető ciklust (4 edzés).',
      en: 'Complete Cycle 1 (4 sessions).',
    },
    targetValue: 1,
  },
  {
    id: 'streak_3',
    icon: 'zap',
    category: 'streak',
    title: { hu: '3 napos sorozat', en: '3-Day Streak' },
    description: {
      hu: 'Edzz 3 egymást követő napon.',
      en: 'Train 3 days in a row.',
    },
    targetValue: 3,
  },
  {
    id: 'streak_7',
    icon: 'calendar',
    category: 'streak',
    title: { hu: 'Egy hét lendület', en: '7-Day Streak' },
    description: {
      hu: 'Edzz 7 egymást követő napon.',
      en: 'Train 7 days in a row.',
    },
    targetValue: 7,
  },
  {
    id: 'streak_30',
    icon: 'trophy',
    category: 'streak',
    title: { hu: 'Hónap bajnoka', en: '30-Day Streak' },
    description: {
      hu: 'Edzz 30 egymást követő napon.',
      en: 'Train 30 days in a row.',
    },
    targetValue: 30,
  },
  {
    id: 'brain_level_5',
    icon: 'brain',
    category: 'milestone',
    title: { hu: '5. Agyszint', en: 'Brain Level 5' },
    description: {
      hu: 'Érd el az 5. Agyszintet.',
      en: 'Reach Brain Level 5.',
    },
    targetValue: 5,
  },
  {
    id: 'brain_level_10',
    icon: 'brain',
    category: 'milestone',
    title: { hu: '10. Agyszint', en: 'Brain Level 10' },
    description: {
      hu: 'Érd el a 10. Agyszintet.',
      en: 'Reach Brain Level 10.',
    },
    targetValue: 10,
  },
  {
    id: 'brain_level_20',
    icon: 'crown',
    category: 'milestone',
    title: { hu: '20. Agyszint', en: 'Brain Level 20' },
    description: {
      hu: 'Érd el a maximális 20. Agyszintet.',
      en: 'Reach the maximum Brain Level 20.',
    },
    targetValue: 20,
  },
  {
    id: 'perfect_accuracy',
    icon: 'target',
    category: 'mastery',
    title: { hu: 'Hibátlan futam', en: 'Flawless Run' },
    description: {
      hu: 'Érj el 100%-os pontosságot egy normál gyakorlatban (min. 5 kör).',
      en: 'Achieve 100% accuracy in a normal workout (min. 5 rounds).',
    },
    targetValue: 100,
  },
  {
    id: 'multiplier_4x',
    icon: 'rocket',
    category: 'mastery',
    title: { hu: 'Csúcssebesség 4×', en: 'Peak 4× Multiplier' },
    description: {
      hu: 'Érd el a 4× szorzót egy gyakorlat során.',
      en: 'Reach the 4× score multiplier during a workout.',
    },
    targetValue: 4,
  },
  {
    id: 'speed_demon',
    icon: 'bolt',
    category: 'mastery',
    title: { hu: 'Villámreakció', en: 'Lightning Reflex' },
    description: {
      hu: 'Teljesíts egy gyakorlatot 800 ms alatti átlagos reakcióidővel.',
      en: 'Finish a workout with average reaction time under 800 ms.',
    },
    targetValue: 800,
  },
  {
    id: 'all_games_played',
    icon: 'grid',
    category: 'exploration',
    title: { hu: 'Mindenes felfedező', en: 'Full Catalog Explorer' },
    description: {
      hu: 'Próbáld ki mind a 19 aktív edzésjátékot.',
      en: 'Play all 19 active training games.',
    },
    targetValue: 19,
  },
  {
    id: 'extras_master',
    icon: 'book',
    category: 'exploration',
    title: { hu: 'Tudásbajnok', en: 'Neuro-Scholar' },
    description: {
      hu: 'Olvasd el és töltsd ki a kvízt mind a 10 Extrák kategóriában.',
      en: 'Complete lessons and quizzes in all 10 Extras categories.',
    },
    targetValue: 10,
  },
  {
    id: 'cfq_checkin',
    icon: 'sliders',
    category: 'exploration',
    title: { hu: 'Önismereti tükör', en: 'Self-Awareness' },
    description: {
      hu: 'Töltsd ki a 25 kérdéses CFQ önértékelést.',
      en: 'Complete the 25-item CFQ self-assessment.',
    },
    targetValue: 1,
  },
];

export const TRAINING_CONFIG = {
  cycle1: {
    sessionsCount: 4,
    exercisesPerSession: 5,
    cycleDays: 4,
  },
  normalCycles: {
    easy: { sessionsCount: 18, exercisesPerSession: 5, cycleDays: 7 },
    normal: { sessionsCount: 22, exercisesPerSession: 5, cycleDays: 7 },
    intense: { sessionsCount: 21, exercisesPerSession: 6, cycleDays: 7 },
    max: { sessionsCount: 18, exercisesPerSession: 8, cycleDays: 7 },
  } satisfies Record<
    Intensity,
    { sessionsCount: number; exercisesPerSession: number; cycleDays: number }
  >,
  workout_repeat_factor: 2,
  PersonalisationPercentage: 0.75,
  complementaryExponent: 1,
  predefinedDomainWeights: {
    1: 0.25,
    2: 0.25,
    3: 0.25,
    4: 0.25,
  } as Record<DomainId, number>,
  dynamic_balancing_initial_thresholds: [0, 1] as [number, number],
  defaultAccuracyThresholds: [0.3, 0.9] as [number, number],
  workout_group_ids_by_popularity: [
    21, // PathFinder (Memory)
    25, // QuantumLeap (Attention, Colors)
    5, // Rotator (Reasoning, Colors)
    11, // Symbolism (Speed)
    32, // QuickSwitch (Attention)
    13, // FormFusion (Reasoning, Compr)
    17, // Memoflow (Memory)
    1, // Memobox (Memory)
    9, // MathBlitz (Speed, Arith, Compr)
    23, // ColorCraze (Attention, Colors)
    22, // PathFinderReverse (Memory)
    19, // Shuffler (Memory)
    12, // Formula (Reasoning, Arith, Compr)
    27, // Wordsmith (Speed, Dict)
    29, // VerbalVoyager (Speed, Dict)
    38, // WordMemoBox (Memory, Dict)
    7, // ChainReaction (Memory, Arith)
    4, // AlphabetSoup (Speed, Dict)
    36, // Parita (Attention)
  ] as const,
  popularityFunnel: {
    fullPoolUntilSession: 3,
    topPercentUntilSession: 10,
    topPercent: 0.3,
    minPoolSize: 3,
  },
  cycle1Assessments: [
    {
      workoutId: 1025,
      groupId: 25,
      gameId: 'QuantumLeap',
      domainId: 3 as DomainId,
      durationSec: 60,
      order: 1,
    },
    {
      workoutId: 1021,
      groupId: 21,
      gameId: 'PathFinder',
      domainId: 4 as DomainId,
      durationSec: 60,
      order: 2,
    },
    {
      workoutId: 1005,
      groupId: 5,
      gameId: 'Rotator',
      domainId: 2 as DomainId,
      durationSec: 60,
      order: 3,
    },
    {
      workoutId: 1013,
      groupId: 13,
      gameId: 'FormFusion',
      domainId: 1 as DomainId,
      durationSec: 60,
      order: 4,
    },
  ],
  cycle2PlusAssessments: [
    {
      workoutId: 1134,
      groupId: 34,
      gameId: 'WordSymbolMemory',
      domainId: 4 as DomainId,
      durationSec: 0,
      order: 1,
      phase: 'immediate' as const,
      expirySeconds: null,
    },
    {
      workoutId: 1133,
      groupId: 33,
      gameId: 'MissingLink',
      domainId: 2 as DomainId,
      durationSec: 0,
      order: 2,
      phase: 'standard' as const,
      expirySeconds: null,
    },
    {
      workoutId: 1111,
      groupId: 11,
      gameId: 'Symbolism',
      domainId: 1 as DomainId,
      durationSec: 120,
      order: 3,
      phase: 'standard' as const,
      expirySeconds: null,
    },
    {
      workoutId: 1132,
      groupId: 32,
      gameId: 'QuickSwitch',
      domainId: 3 as DomainId,
      durationSec: 0,
      order: 4,
      phase: 'standard' as const,
      expirySeconds: null,
    },
    {
      workoutId: 1234,
      groupId: 34,
      gameId: 'WordSymbolMemory',
      domainId: 4 as DomainId,
      durationSec: 0,
      order: 5,
      phase: 'delayed' as const,
      dependsOnWorkoutId: 1134,
      skipMemorizePhase: true,
      expirySeconds: 10800,
    },
  ],
  cfq: {
    repeat_days: 28,
    startFromCycle: 2,
    sessionIndex: 0,
    likertMin: 0,
    likertMax: 4,
    subscaleColors: {
      101: '#B04A87',
      102: '#96BD62',
      103: '#E36959',
    } as Record<CfqSubscaleId, string>,
  },
  reOnboardingInactivityDays: 90,
  difficultyDecaySteps: [
    { minDays: 30, factor: 0.2 },
    { minDays: 7, factor: 0.1 },
    { minDays: 1, factor: 0.05 },
    { minDays: 0, factor: 0.0 },
  ],
  reminder: {
    minHour: 6,
    maxHour: 24,
    habitShiftThresholdMinutes: 10,
    defaultWeekdayMinutes: 19 * 60,
    defaultWeekendMinutes: 10 * 60,
  },
  ageGroups: [
    { id: 1 as AgeGroup, range: '13-17', label: { hu: '18 év alatt', en: 'Under 18' } },
    { id: 2 as AgeGroup, range: '18-24', label: { hu: '18–24 év', en: '18–24 years' } },
    { id: 3 as AgeGroup, range: '25-34', label: { hu: '25–34 év', en: '25–34 years' } },
    { id: 4 as AgeGroup, range: '35-44', label: { hu: '35–44 év', en: '35–44 years' } },
    { id: 5 as AgeGroup, range: '45-54', label: { hu: '45–54 év', en: '45–54 years' } },
    { id: 6 as AgeGroup, range: '55-64', label: { hu: '55–64 év', en: '55–64 years' } },
    { id: 7 as AgeGroup, range: '65-74', label: { hu: '65–74 év', en: '65–74 years' } },
    { id: 8 as AgeGroup, range: '75+', label: { hu: '75+ év', en: '75+ years' } },
  ] as Array<{ id: AgeGroup; range: string; label: BilingualText }>,
  domains: [
    {
      id: 1 as DomainId,
      key: 'speed',
      color: '#F8C050',
      bgColor: '#FDF2DC',
      name: { hu: 'Sebesség', en: 'Speed' },
    },
    {
      id: 2 as DomainId,
      key: 'reasoning',
      color: '#79E0D6',
      bgColor: '#E4F8F6',
      name: { hu: 'Következtetés', en: 'Reasoning' },
    },
    {
      id: 3 as DomainId,
      key: 'attention',
      color: '#9275DF',
      bgColor: '#E9E3F8',
      name: { hu: 'Figyelem', en: 'Attention' },
    },
    {
      id: 4 as DomainId,
      key: 'memory',
      color: '#66BBD8',
      bgColor: '#E0F1F7',
      name: { hu: 'Memória', en: 'Memory' },
    },
  ],
  onboardingSurveyQuestions: ONBOARDING_SURVEY_QUESTIONS,
  achievements: ACHIEVEMENTS_CATALOG,
};
