import type { LocaleMessages } from '../types.ts';

export const huLocale: LocaleMessages = {
  app: {
    name: 'BrainTrain',
    documentTitle: 'BrainTrain — Adaptív Kognitív Tréning',
    tagline: 'Személyre szabott napi agytréning, teljes egészében helyben',
  },
  languages: {
    hu: 'Magyar',
    en: 'English',
    switchLabel: 'Nyelv',
  },
  common: {
    ok: 'Rendben',
    cancel: 'Mégse',
    save: 'Mentés',
    close: 'Bezárás',
    back: 'Vissza',
    next: 'Tovább',
    skip: 'Kihagyás',
    continue: 'Folytatás',
    start: 'Indítás',
    retry: 'Újra',
    confirm: 'Megerősítés',
    delete: 'Törlés',
    reset: 'Visszaállítás',
    export: 'Exportálás',
    yes: 'Igen',
    no: 'Nem',
    none: 'Egyik sem',
    on: 'Be',
    off: 'Ki',
    all: 'Összes',
    loading: 'Betöltés...',
    empty: 'Nincs adat',
    done: 'Kész',
    undo: 'Visszavonás',
    apply: 'Alkalmaz',
    filter: 'Szűrés',
  },
  plurals: {
    exercise: { one: 'gyakorlat', other: 'gyakorlat' },
    day: { one: 'nap', other: 'nap' },
    point: { one: 'pont', other: 'pont' },
    word: { one: 'szó', other: 'szó' },
    second: { one: 'másodperc', other: 'másodperc' },
    minute: { one: 'perc', other: 'perc' },
    cycle: { one: 'ciklus', other: 'ciklus' },
    session: { one: 'ülés', other: 'ülés' },
    mistake: { one: 'hiba', other: 'hiba' },
    level: { one: 'szint', other: 'szint' },
    badge: { one: 'jelvény', other: 'jelvény' },
    question: { one: 'kérdés', other: 'kérdés' },
    round: { one: 'kör', other: 'kör' },
    streakDay: { one: 'napos sorozat', other: 'napos sorozat' },
    lesson: { one: 'lecke', other: 'lecke' },
  },
  time: {
    weekdaysRange: 'H–P',
    weekendRange: 'Szo–V',
    today: 'Ma',
    yesterday: 'Tegnap',
    daysAgo: '{days} napja',
    secondsShort: '{s} mp',
    msShort: '{ms} ms',
  },
  errors: {
    generic: 'Váratlan hiba történt. Kérjük, próbáld újra.',
    storageQuota:
      'A böngésző helyi tárhelye megtelt — átmeneti memória van használatban.',
    exportFailed: 'Nem sikerült a helyi adatok exportálása.',
    importInvalidJson:
      'A kiválasztott fájl nem érvényes BrainTrain biztonsági mentés.',
    ttsUnavailable:
      'A hangbemondás nem érhető el ebben a böngészőben — vizuális jelzések aktívak.',
    audioMutedFallback:
      'A hang némítva van — a vizuális jelzések aktívak maradnak.',
    accessibilityPoolNarrow:
      'Az aktív akadálymentesítési szűrők szűkítik az elérhető gyakorlatokat.',
    noHistory: 'Teljesíts legalább egy gyakorlatot az előzményekhez.',
    sliderSumInvalid: 'A domén-fókusz arányok összegének 100%-nak kell lennie.',
    resetFailed: 'Nem sikerült a helyi adatok törlése.',
    gameLoadFailed: 'A gyakorlat betöltése nem sikerült.',
    cfqIncomplete: 'Kérjük, válaszolj mind a 25 CFQ kérdésre a folytatáshoz.',
    noExercisesMatchFilter: 'Nincs a kiválasztott szűrőknek megfelelő gyakorlat.',
  },
  modals: {
    quitWorkoutTitle: 'Kilépsz a gyakorlatból?',
    quitWorkoutBody:
      'Ha most kilépsz, az aktuális kör előrehaladása nem kerül mentésre.',
    quitWorkoutConfirm: 'Kilépés a gyakorlatból',
    resetDataTitle: 'Törlöd az összes helyi adatot?',
    resetDataBody:
      'Ez véglegesen törli a helyi profilodat, az edzéselőzményeket, a ciklusokat és a jelvényeket erről az eszközről.',
    resetDataConfirm: 'Minden adat törlése',
    reOnboardTitle: 'Üdv újra!',
    reOnboardBody:
      'Több mint {days} nap telt el az utolsó edzésed óta. Szeretnél új szintfelmérést végezni?',
  },
  onboarding: {
    splash: {
      checking: 'Helyi profil betöltése...',
    },
    reOnboard: {
      title: 'Üdv újra a BrainTrainben!',
      body: 'Több mint {days} napja jártál itt utoljára. Szeretnél új szintfelmérést végezni, vagy folytatod a jelenlegi tervedet?',
      retakeBtn: 'Új szintfelmérés',
      continueBtn: 'Terv folytatása',
      skipToDashboard: 'Ugrás a főképernyőre',
    },
    welcome: {
      title: 'Edzd az elméd minden nap',
      subtitle:
        'Tudományosan felépített kognitív gyakorlatok azonnali, helyi használatra.',
      localBadge: '100% helyben működik — minden gyakorlat és funkció nyitva',
      languagePrompt: 'Válassz nyelvet',
      startButton: 'Edzés indítása',
      quickStartButton: 'Ugrás a felmérésre',
    },
    survey: {
      title: 'Személyes céljaid',
      subtitle:
        '12 rövid kérdés a motivációdról (opcionális, kizárólag helyben tárolva).',
      progress: '{current} / {total}',
      skipSurvey: 'Kérdőív kihagyása',
      nextQuestion: 'Következő kérdés',
      finishSurvey: 'Kérdőív befejezése',
      items: {
        q1: {
          question: 'Mi a legfőbb célod a BrainTrain használatával?',
          options: [
            'Koncentráció javítása',
            'Memória erősítése',
            'Gyorsabb gondolkodás',
            'Logikai készségek fejlesztése',
          ],
        },
        q2: {
          question:
            'Melyik kognitív területet érzed most a legnagyobb kihívásnak?',
          options: [
            'Nevek és teendők megjegyzése',
            'Fókusz megtartása zajban',
            'Gyors döntéshozatal',
            'Összefüggések átlátása',
          ],
        },
        q3: {
          question: 'Naponta mennyi időt szeretnél agytornára szánni?',
          options: ['5–10 perc', '10–15 perc', '15–25 perc', '25+ perc'],
        },
        q4: {
          question: 'Melyik napszakban vagy a legfrissebb szellemileg?',
          options: ['Reggel', 'Délután', 'Este', 'Változó'],
        },
        q5: {
          question: 'Hány napot tervezel edzeni egy héten?',
          options: ['2–3 nap', '4–5 nap', 'Minden nap'],
        },
        q6: {
          question: 'Milyen típusú kihívásokat élvezel a leginkább?',
          options: [
            'Térbeli és vizuális fejtörők',
            'Szójátékok',
            'Számolási feladatok',
            'Gyorsasági és reflexjátékok',
          ],
        },
        q7: {
          question: 'Hogyan viszonyulsz a növekvő nehézséghez?',
          options: [
            'Fokozatosan, kíméletesen',
            'Kiegyensúlyozott kihívással',
            'Gyorsan a nehezebb szintek felé',
          ],
        },
        q8: {
          question:
            'Milyen gyakran érzed magad mentálisan fáradtnak napközben?',
          options: ['Ritkán', 'Néha', 'Gyakran'],
        },
        q9: {
          question: 'Használtál már korábban kognitív tréningalkalmazást?',
          options: ['Még soha', 'Kipróbáltam már', 'Rendszeresen'],
        },
        q10: {
          question:
            'Melyik életmódbeli tényezőn szeretnél leginkább javítani?',
          options: [
            'Alvásminőség',
            'Stresszkezelés',
            'Napi energiaszint',
            'Új készségek tanulása',
          ],
        },
        q11: {
          question:
            'Szeretnéd, hogy a rendszer automatikusan igazítsa a szintet, vagy kérdezzen rá?',
          options: ['Automatikusan', 'Kérdezzen meg', 'Később állítom be'],
        },
        q12: {
          question: 'Mi motivál legjobban a rendszeres gyakorlásban?',
          options: [
            'Napi sorozatok',
            'Saját rekordok megdöntése',
            'A fejlődési történet és agyszint',
            'Tudományos háttér és tippek',
          ],
        },
      },
    },
    ageAndData: {
      title: 'Korcsoport és helyi adatkezelés',
      subtitle:
        'Minden helyben fut ezen az eszközön, regisztráció nélkül.',
      ageGroupLabel: 'Korcsoport (percentilis-viszonyításhoz)',
      ageGroups: {
        '1': '18 év alatt',
        '2': '18–24 év',
        '3': '25–34 év',
        '4': '35–44 év',
        '5': '45–54 év',
        '6': '55–64 év',
        '7': '65–74 év',
        '8': '75+ év',
      },
      localDataTitle: '100% helyi adattárolás',
      localDataBody:
        'Az edzéseredményeid, statisztikáid és beállításaid a böngésződ helyi tárhelyén (IndexedDB / localStorage) tárolódnak, bármikor exportálhatók JSON formátumban, és bármikor törölhetők.',
      continueBtn: 'Tovább a szintfelmérőre',
    },
    assessment: {
      title: 'Alap szintfelmérő',
      cycle1Subtitle:
        '4 gyors, 60 másodperces feladat a 4 kognitív terület felmérésére.',
      cycle2Subtitle:
        '5 modern felmérő lépés és a 25 kérdéses CFQ önértékelés.',
      cycle2Title: '2+ ciklus szintfelmérő',
      stepLabel: '{step} / {total}. lépés',
      practiceBadge: 'Gyakorló fázis',
      testBadge: 'Teszt fázis',
      completedStepBadge: 'Teljesítve',
      pendingStepBadge: 'Következő',
      skippedStepBadge: 'Kihagyva',
      silentTestNotice:
        'A teszt fázisban nincs azonnali visszajelzés — koncentrálj a pontosságra és a tempóra.',
      delayedSkipNotice:
        'Több mint 3 óra telt el az azonnali memóriateszt óta, ezért a késleltetett felidézés automatikusan kimaradt.',
      delayedPendingNotice:
        'A késleltetett felidézés (1234) az azonnali teszt után következik, és 3 órán belül teljesítendő.',
      startStepBtn: 'Feladat indítása',
      skipAssessmentBtn: 'Alapértelmezett profil használata',
      finishAssessmentBtn: 'Jelentés megtekintése',
    },
    cfq: {
      title: 'Mindennapi figyelem- és memória-önértékelés (CFQ)',
      subtitle:
        'Jelöld, milyen gyakran fordulnak elő veled az alábbiak az elmúlt 4 hétben.',
      promptPrefix: 'Az elmúlt 4 hétben milyen gyakran fordult elő veled, hogy...',
      progress: '{answered} / 25 válasz',
      questionNumber: '{current} / {total}. kérdés',
      submitBtn: 'CFQ beküldése',
      scoreHint:
        'Az alacsonyabb érték kevesebb mindennapi figyelmi botlást jelez (0–10000).',
      scale: {
        '0': 'Soha',
        '1': 'Nagyon ritkán',
        '2': 'Néha',
        '3': 'Gyakran',
        '4': 'Nagyon gyakran',
      },
      subscales: {
        '101': 'Feledékenység',
        '102': 'Elterelhetőség',
        '103': 'Hibázási hajlam',
      },
      items: {
        '10001':
          'Olvasás közben észreveszed, hogy elkalandoztál, és újra el kell olvasnod a szöveget?',
        '10002':
          'Elfelejted, miért mentél át a lakás egyik helyiségéből a másikba?',
        '10003':
          'Nem veszed észre az útjelző táblákat vagy feliratokat út közben?',
        '10004':
          'Összekevered a jobb és bal irányt, amikor útbaigazítást adsz?',
        '10005': 'Nekimész másoknak vagy tárgyaknak figyelmetlenségből?',
        '10006':
          'Elfelejted, hogy lekapcsoltad-e a villanyt, elzártad-e a tűzhelyet vagy bezártad-e az ajtót?',
        '10007':
          'Nem figyelsz eléggé az emberek nevére bemutatkozáskor, és azonnal elfelejted?',
        '10008':
          'Mondasz valamit, majd utólag döbbensz rá, hogy félreérthető vagy bántó lehetett?',
        '10009':
          'Nem hallod meg, ha hozzád szólnak, miközben valami mással vagy elfoglalva?',
        '10010': 'Elveszíted a türelmedet, amit később megbánsz?',
        '10011':
          'Napokig válaszolatlanul hagysz fontos leveleket vagy üzeneteket?',
        '10012':
          'Elbizonytalanodsz, merre kell fordulni egy jól ismert, de ritkán használt útvonalon?',
        '10013':
          'Nem találod meg a keresett terméket a boltban, pedig ott van a polcon előtted?',
        '10014':
          'Hirtelen elbizonytalanodsz, hogy helyesen használtál-e egy hétköznapi szót?',
        '10015':
          'Nehezedre esik döntést hozni apróbb hétköznapi helyzetekben?',
        '10016': 'Elfelejtesz megbeszélt találkozókat vagy időpontokat?',
        '10017':
          'Elfelejted, hová tettél le egy könyvet, kulcsot vagy más használati tárgyat?',
        '10018':
          'Véletlenül azt dobod ki, amire szükséged van, és megtartod a szemetet?',
        '10019':
          'Álmodozol vagy elkalandozol, amikor éppen figyelned kellene valakire?',
        '10020': 'Nehezen jutnak eszedbe ismerősök vagy kollégák nevei?',
        '10021':
          'Belekezdesz otthon egy feladatba, majd akaratlanul valami egészen másba fogsz bele?',
        '10022':
          'Érzed, hogy valami a „nyelved hegyén van”, mégsem tudod felidézni?',
        '10023':
          'A boltba érve elfelejted, mit is akartál valójában megvenni?',
        '10024': 'Kiejtesz dolgokat a kezedből?',
        '10025':
          'Elakad a szavad, és hirtelen nem jut eszedbe, mit mondj egy beszélgetésben?',
      },
    },
    report: {
      title: 'Felmérési jelentés',
      subtitle: 'Íme az aktuális kognitív profilod',
      strengthsTitle: 'Erősségeid',
      weaknessesTitle: 'Fejlesztendő területek',
      weakestDomainTag: 'Leggyengébb terület',
      recommendedTier: 'Ajánlott kezdő nehézség: {tier}',
      cfqResultsTitle: 'CFQ alskálák',
      averagePerfLabel: 'Átlagos relatív teljesítmény',
      noCfqYet: 'A 25 kérdéses CFQ önértékelés a 2. ciklus elején aktiválódik.',
      defaultProfileNotice:
        'Alapértelmezett kiinduló profil aktív — az adaptív algoritmus az első edzéseid során finomhangolja.',
      continueToSetup: 'Ciklus beállítása',
    },
    cycleSetup: {
      title: 'Edzésciklus beállítása',
      subtitle: 'Ezeket később a Profil fülön bármikor módosíthatod.',
      planSummary: 'Terv: {sessions} ülés · ülésenként {exercises} gyakorlat',
      finishSetupBtn: 'Kezdjük az edzést!',
    },
  },
  nav: {
    mainLabel: 'Fő navigáció',
    training: 'Edzés',
    extras: 'Extrák',
    evaluation: 'Kiértékelés',
    profile: 'Profil',
  },
  training: {
    brainLevel: 'Agyszint {level}',
    brainLevelZero: 'Kezdő szint',
    brainLevelMax: 'Maximális szint elérve!',
    cycleLabel: '{cycle}. ciklus · {session}/{total}. ülés',
    storyChapter: '{chapter}. fejezet: {title}',
    storyNextUnlock: 'Következő fejezet: {level}. Agyszint',
    storyProgress: '{unlocked} / {total} fejezet',
    storyReadMore: 'Történet olvasása',
    storyLockedChapter: '{chapter}. fejezet — {level}. Agyszinttől',
    storyAllChaptersTitle: 'Fejezetek (1–34)',
    todaySessionTitle: 'Mai edzésterv',
    sessionProgress: '{completed} / {total} teljesítve',
    startSession: 'Edzés indítása',
    continueSession: 'Folytatás',
    sessionComplete: 'A mai edzés teljesítve!',
    startNextSession: 'Következő ülés előkészítése',
    startNewCycle: 'Új ciklus indítása',
    cycleCompleteTitle: 'Ciklus teljesítve!',
    cycleCompleteBody:
      'Gratulálunk, befejezted a(z) {cycle}. ciklust! Indíts új ciklust a folytatáshoz.',
    cfqDueNotice:
      'Az új ciklus elején szintfelmérő és CFQ önértékelés következik.',
    exerciseSlotLabel: '{index}. gyakorlat',
    slotDone: 'Kész',
    slotUpNext: 'Hátralévő',
    freePlayShortcut: 'Összes játék böngészése',
    currentState: {
      title: 'Aktuális állapot',
      focusDomain: 'Fókuszterület',
      nextExercise: 'Következő gyakorlat',
      streak: '{count} napos sorozat',
      currentTier: 'Aktuális kategória',
      allDoneToday: 'Minden mai feladat kész',
    },
    dailyBooster: {
      title: 'Napi Booster',
      stepsTitle: 'Mai lépések',
      markComplete: 'Teljesítve',
      completedBadge: 'Kész mára',
      openLesson: 'Teljes lecke megnyitása',
      dailyTipTag: 'Napi tipp',
    },
    domains: {
      '1': 'Sebesség',
      '2': 'Következtetés',
      '3': 'Figyelem',
      '4': 'Memória',
      '5': 'Önszabályozás',
    },
    tiers: {
      easy: 'Könnyű',
      medium: 'Közepes',
      hard: 'Nehéz',
      assessment: 'Szintfelmérő',
    },
    intensities: {
      easy: 'Könnyű (18 × 5)',
      normal: 'Normál (22 × 5)',
      intense: 'Intenzív (21 × 6)',
      max: 'Maximális (18 × 8)',
    },
  },
  extras: {
    title: 'Extrák és Játéktár',
    subtitle:
      'Minden kognitív lecke, kvíz és a teljes 21 játékos katalógus korlátlanul elérhető.',
    subTabs: {
      lessons: 'Kognitív leckék',
      catalog: 'Játékkatalógus',
    },
    categories: {
      body: 'Test és mozgás',
      mind: 'Elme és fókusz',
      cognitiveHealth: 'Kognitív egészség',
      mood: 'Hangulat és egyensúly',
      motivation: 'Motiváció és szokások',
      sleep: 'Alvás és regeneráció',
      nutrition: 'Agytápláló étrend',
      memoryTechniques: 'Memóriatechnikák',
      stressRegulation: 'Stressz és önszabályozás',
      neuroplasticity: 'Neuroplaszticitás',
    },
    lesson: {
      readMinutes: '{min} perc',
      startQuiz: 'Kvíz indítása',
      nextQuestion: 'Következő kérdés',
      quizResult: '{correct} / {total} helyes válasz',
      completedTag: 'Elolvasva',
      backToCategories: 'Vissza a kategóriákhoz',
      boosterLabel: 'Mai akciótipp',
      markReadBtn: 'Lecke befejezése',
      quizTitle: 'Mini kvíz',
      quizProgress: '{current} / {total}. kérdés',
      correctBadge: 'Helyes válasz!',
      wrongBadge: 'Nem pontos',
      finishQuizBtn: 'Kvíz lezárása',
      retakeQuizBtn: 'Kvíz újrapróbálása',
      allUnlockedBadge: 'Minden tartalom feloldva',
    },
    catalog: {
      filterAll: 'Összes',
      assessmentOnlyTag: 'Szintfelmérő',
      excludedByFilter: 'Akadálymentesítési szűrő által rejtve',
      playNow: 'Indítás',
      practiceNow: 'Gyakorlás',
      modeLabel: 'Játékmód',
      modeNormal: 'Normál (90 mp)',
      modePractice: 'Tanuló (Practice)',
      modeSurvivor: 'Túlélő (Survivor)',
      modeAssessment: 'Szintfelmérő',
      tierLabel: 'Nehézségi szint',
      survivorNow: 'Túlélő indítása',
      launchBtn: 'Indítás',
      usesColorsTag: 'Színérzékeny',
      usesArithmeticTag: 'Számolás',
      usesDictionaryTag: 'Szótár',
      usesComprehensionTag: 'Szövegértés',
      showExcludedToggle: 'Szűrt gyakorlatok megjelenítése',
      emptyCatalog: 'Nincs a szűrőnek megfelelő gyakorlat.',
    },
  },
  evaluation: {
    title: 'Kiértékelés',
    subTabs: {
      performance: 'Teljesítmény',
      achievements: 'Eredmények',
    },
    performance: {
      domainScoresTitle: 'Kognitív domének',
      ageComparisonTitle: 'Korcsoport-összehasonlítás',
      percentileLabel: '{pct}. percentilis',
      weakestBadge: 'Fejlesztendő',
      scoreCurveTitle: 'Pontszámfejlődés',
      selectGame: 'Gyakorlat kiválasztása',
      weeklyCalendarTitle: 'Heti aktivitás',
      streakLabel: '{count} napos sorozat',
      totalWorkouts: 'Összes gyakorlat',
      emptyChart:
        'Játssz le legalább egy gyakorlatot a grafikon megjelenítéséhez.',
      userScoreLegend: 'Te',
      ageAverageLegend: 'Korcsoport átlag (50%)',
      emptyDomains:
        'Teljesíts egy szintfelmérőt vagy gyakorlatot a doménprofilhoz.',
      scoreAxisLabel: 'Pontszám',
      bestScoreLabel: 'Egyéni rekord',
      avgAccuracyLabel: 'Átlagos pontosság',
      sessionsCompletedLabel: 'Teljesített ülések',
      activeDayLabel: 'Aktív nap',
      restDayLabel: 'Pihenőnap',
      cfqHistoryTitle: 'Legutóbbi CFQ önértékelés',
      noCfqRecorded: 'Még nincs rögzített CFQ felmérés.',
    },
    achievements: {
      summary: '{unlocked} / {total} jelvény feloldva',
      unlockedOn: 'Feloldva: {date}',
      locked: 'Még zárolva',
      unlockedBadge: 'Feloldva',
      progressLabel: '{current} / {target}',
      categories: {
        milestone: 'Mérföldkövek',
        streak: 'Sorozatok',
        mastery: 'Mesterfok',
        exploration: 'Felfedezés',
      },
      items: {
        first_assessment: {
          title: 'Első lépés',
          desc: 'Teljesítsd az alap szintfelmérőt.',
        },
        first_workout: {
          title: 'Bemelegítés',
          desc: 'Fejezd be az első edzésgyakorlatot.',
        },
        first_session: {
          title: 'Napi teljesítés',
          desc: 'Teljesíts egy teljes napi edzést.',
        },
        cycle_1_complete: {
          title: 'Első ciklus',
          desc: 'Fejezd be az 1. bevezető ciklust (4 edzés).',
        },
        streak_3: {
          title: '3 napos sorozat',
          desc: 'Edzz 3 egymást követő napon.',
        },
        streak_7: {
          title: 'Egy hét lendület',
          desc: 'Edzz 7 egymást követő napon.',
        },
        streak_30: {
          title: 'Hónap bajnoka',
          desc: 'Edzz 30 egymást követő napon.',
        },
        brain_level_5: {
          title: '5. Agyszint',
          desc: 'Érd el az 5. Agyszintet.',
        },
        brain_level_10: {
          title: '10. Agyszint',
          desc: 'Érd el a 10. Agyszintet.',
        },
        brain_level_20: {
          title: '20. Agyszint',
          desc: 'Érd el a maximális 20. Agyszintet.',
        },
        perfect_accuracy: {
          title: 'Hibátlan futam',
          desc: 'Érj el 100%-os pontosságot egy normál gyakorlatban (min. 5 kör).',
        },
        multiplier_4x: {
          title: 'Csúcssebesség 4×',
          desc: 'Érd el a 4× szorzót egy gyakorlat során.',
        },
        speed_demon: {
          title: 'Villámreakció',
          desc: 'Teljesíts egy gyakorlatot 800 ms alatti átlagos reakcióidővel.',
        },
        all_games_played: {
          title: 'Mindenes felfedező',
          desc: 'Próbáld ki mind a 19 aktív edzésjátékot.',
        },
        extras_master: {
          title: 'Tudásbajnok',
          desc: 'Olvasd el és töltsd ki a kvízt mind a 10 Extrák kategóriában.',
        },
        cfq_checkin: {
          title: 'Önismereti tükör',
          desc: 'Töltsd ki a 25 kérdéses CFQ önértékelést.',
        },
      },
    },
  },
  profile: {
    title: 'Profil és Beállítások',
    localProfileNote: 'Kizárólag ezen az eszközön tárolt helyi profil',
    editCycle: {
      title: 'Edzésterv szerkesztése',
      domainFocusTitle: 'Domén-fókusz arányok',
      domainFocusTotal: 'Összesen: {sum}% (100% szükséges)',
      rebalanceBtn: 'Kiegyenlítés',
      intensityTitle: 'Ciklus intenzitása',
      autonomyTitle: 'Nehézségváltás módja',
      autonomyAuto: 'Automatikus („Ne kérdezze meg”)',
      autonomyAsk: 'Kérdezz meg edzés után',
      autonomyAutoDesc:
        'Pontosság alapján automatikusan módosítja a nehézségi kategóriát.',
      autonomyAskDesc:
        'Minden edzés végén jóváhagyást kér a kategóriaváltáshoz.',
      saveCycleBtn: 'Edzésterv mentése',
      savedNotice: 'Edzésterv sikeresen frissítve!',
      eligibleCountNotice:
        '{count} aktív játék elérhető az aktuális szűrőkkel.',
    },
    accessibility: {
      title: 'Akadálymentesítés',
      colorblindLabel: 'Színtévesztés mód',
      colorblindDesc:
        'Kizárja azokat a gyakorlatokat, amelyek színmegkülönböztetésre épülnek (UsesColors).',
      dyscalculiaLabel: 'Diszkalkulia mód',
      dyscalculiaDesc:
        'Kizárja a fejszámolási és számtani gyakorlatokat (UsesArithmetic).',
    },
    appearance: {
      title: 'Megjelenés és Hang',
      themeLabel: 'Téma',
      themeLight: 'Világos',
      themeDark: 'Sötét',
      languageLabel: 'Nyelv',
      soundLabel: 'Hangeffektek',
      ttsLabel: 'Hangbemondás (TTS)',
    },
    reminders: {
      title: 'Adaptív emlékeztetők',
      weekdayLabel: 'Hétköznap ({range})',
      weekendLabel: 'Hétvége ({range})',
      adaptiveHint:
        'A rendszer automatikusan az edzésidőpontjaidhoz igazítja (±10 perc).',
      ageGroupLabel: 'Korcsoport',
      timeHint: 'Időpont (06:00–24:00)',
      doneTodayNote: 'A mai edzés kész — a mai emlékeztető törölve.',
    },
    localData: {
      title: 'Helyi adatok kezelése',
      exportJsonBtn: 'Adatok exportálása (JSON)',
      exportSuccess: 'A helyi adatok JSON fájlként letöltve.',
      importJsonBtn: 'Adatok importálása (JSON)',
      importSuccess: 'A helyi adatok sikeresen visszaállítva.',
      reRunAssessmentBtn: 'Szintfelmérő megismétlése',
      resetDataBtn: 'Minden helyi adat törlése',
      resetSuccess: 'Minden helyi adat törölve lett.',
      storageBackendLabel: 'Tárhely: {backend}',
      backends: {
        indexeddb: 'IndexedDB',
        localstorage: 'localStorage',
        memory: 'Átmeneti memória',
      },
    },
  },
  workout: {
    pre: {
      domainBreakdown: 'Fejlesztett domének',
      difficultySlider: 'Kezdő nehézség: {level} / {max}',
      personalGoal: 'Személyes cél: {goal} pont',
      predictorTitle: 'Szintlépési előrejelzés',
      predictorLikely: 'Magas esély a szintlépésre',
      predictorBalanced: 'Ideális kihívás',
      predictorHard: 'Nagyobb koncentrációt igényel',
      practiceToggle: 'Tanuló mód (Practice)',
      practiceHint: 'Nincs időkorlát és pontszám — nyugodt gyakorlás',
      swapBtn: 'Gyakorlat cseréje',
      startBtn: 'Játék indítása',
      tierLabel: 'Kategória: {tier}',
      durationLabel: 'Időtartam: {duration}',
      untimedLabel: 'Időkorlát nélkül',
      inactivityDecayNotice:
        'Kihagyás miatt a kezdőszint {level}. szintre igazítva.',
      startingBonusHint: 'Kezdőszint-kompenzációs bónusz aktív',
      instructionsTitle: 'Játékszabály',
      swapModalTitle: 'Gyakorlat cseréje',
      swapModalEmpty: 'Nincs másik választható gyakorlat a szűrőkkel.',
    },
    hud: {
      score: 'Pontszám',
      goal: 'Cél',
      level: 'Szint {current}/{max}',
      timeLeft: 'Hátralévő idő',
      elapsed: 'Eltelt',
      multiplier: '{value}×',
      streakGood: 'Jó sorozat',
      streakBad: 'Hibák',
      pause: 'Szünet',
      resume: 'Folytatás',
      stop: 'Kilépés',
      tutorial: 'Oktató',
      help: 'Súgó',
      pausedTitle: 'Játék szüneteltetve',
      loading: 'Előkészítés...',
      countdown3: '3',
      countdown2: '2',
      countdown1: '1',
      countdownGo: 'Rajt!',
      warmupBanner: 'Bemelegítő kör — nem számít a pontszámba',
      levelUp: 'Szintlépés!',
      levelDown: 'Szint csökkentve',
      timeUp: 'Lejárt az idő!',
      finalRound: 'Utolsó kör — fejezd be!',
      correct: 'Helyes!',
      incorrect: 'Helytelen!',
      watchAndMemorize: 'Figyelj és jegyezd meg!',
      yourTurn: 'Most te jössz!',
      distractorTask: 'Figyelemelterelő feladat',
      practiceBadge: 'Tanuló mód',
      survivorBadge: 'Túlélő mód',
      assessmentBadge: 'Szintfelmérő',
      roundLabel: '{round}. kör',
      tutorialTitle: 'Oktató — {game}',
      helpTitle: 'Súgó — {game}',
      gotItBtn: 'Értem, folytatom',
      soundToggleLabel: 'Hang ki/be',
    },
    post: {
      title: 'Gyakorlat teljesítve!',
      practiceTitle: 'Gyakorlás befejezve',
      survivorTitle: 'Túlélő futam vége!',
      assessmentTitle: 'Felmérő lépés teljesítve!',
      newPersonalBest: 'Új egyéni rekord!',
      scoreSpeedometerTitle: 'Pontszám vs Cél',
      scoreLabel: 'Pontszám',
      goalLabel: 'Célpontszám',
      goalReached: 'Cél teljesítve!',
      goalExceeded: '+{delta} pont a cél felett!',
      goalDelta: '{delta} pont a céltól',
      accuracyLabel: 'Pontosság',
      reactionTimeLabel: 'Átlagos reakcióidő',
      reachedLevelLabel: 'Elért szint',
      correctRoundsLabel: 'Helyes körök: {correct} / {total}',
      highscoresTitle: 'Legjobb eredmények',
      noHighscoresYet: 'Ez az első rögzített eredményed ebben a játékban.',
      agePercentileLabel: 'Korcsoporti helyezés: {pct}. percentilis',
      feedbackSavedNotice: 'Visszajelzés elmentve!',
      unlockedBadgesTitle: 'Elért jelvények',
      reviewCard: {
        upgradeTitle: 'Gratulálunk! Javasoljuk a(z) {nextTier} szintre lépést?',
        downgradeTitle:
          'Kipróbálnád a(z) {nextTier} szintet a gördülékenyebb fejlődéshez?',
        acceptBtn: 'Szintváltás elfogadása',
        keepBtn: 'Maradok a jelenlegin',
        appliedNotice:
          'Nehézségi kategória automatikusan módosítva: {tier}',
        followupTitle: 'Elégedett vagy az új ({tier}) szinttel?',
        undoBtn: 'Visszaváltás erre: {prevTier}',
        keepNewBtn: 'Rendben van',
        tierRevertedNotice: 'Visszaállítva erre a szintre: {tier}',
        keptCurrentNotice: 'Marad a jelenlegi ({tier}) szint.',
      },
      challengeCard: {
        title: 'Milyen nehéznek érezted?',
        tooEasy: 'Túl könnyű',
        justRight: 'Pont jó',
        challenging: 'Kihívás',
        tooHard: 'Túl nehéz',
      },
      nextExerciseBtn: 'Következő gyakorlat',
      finishSessionBtn: 'Ülés lezárása',
    },
    postSession: {
      title: 'Napi edzés teljesítve!',
      subtitle: 'Remek munka — minden mai feladatot elvégeztél.',
      brainLevelTitle: 'Aktuális Agyszint',
      awardsTitle: 'Mai különdíjak',
      bestAccuracy: 'Legjobb pontosság',
      mostImproved: 'Legnagyobb fejlődés',
      bestReactionTime: 'Legjobb reakcióidő',
      backToDashboard: 'Vissza a főképernyőre',
      cycleCompleteBanner: 'Gratulálunk! Teljesítetted a(z) {cycle}. ciklust!',
      cfqNextBanner:
        'A következő ciklus elején 25 kérdéses CFQ önértékelés következik.',
      sessionSummaryTitle: 'Napi összesítő',
      totalScoreLabel: 'Összpontszám',
      avgAccuracyLabel: 'Átlagos pontosság',
      exercisesCompletedLabel: 'Teljesített gyakorlat',
    },
  },
  games: {
    QuantumLeap: {
      title: 'Kvantumugrás',
      shortDesc: 'Ugorj a helyes nyíl irányába a csapdák között!',
      instructions:
        'Ugorj balra-fel, fel vagy jobbra-fel a középső (vagy a színeddel egyező) nyíl irányába, és kerüld el a félrevezető nyilakat meg a csapdákat!',
      tutorial:
        'Nézd a középső nyilat — vagy magasabb szinten a jelvényed színével egyező nyilat —, és koppints balra, középre vagy jobbra.',
      cues: {
        jumpLeft: 'Balra-fel',
        jumpUp: 'Fel',
        jumpRight: 'Jobbra-fel',
        matchCenterCue: 'Kövesd a középső nyilat!',
        matchColorCue: 'Kövesd a színeddel egyező nyilat!',
      },
    },
    PathFinder: {
      title: 'Útvonalkereső',
      shortDesc: 'Jegyezd meg és koppintsd vissza a pontok közti útvonalat!',
      instructions:
        'Figyeld meg a pontok között kirajzolódó útvonalat, majd ugyanabban a sorrendben koppintsd végig a pontokat!',
      tutorial:
        'Várd meg, amíg az útvonal animációja befejeződik, majd koppints a pontokra az elsőtől az utolsóig.',
      cues: {
        watchPath: 'Figyeld az útvonalat!',
        tapSameOrder: 'Koppints a pontokra ugyanabban a sorrendben!',
      },
    },
    PathFinderReverse: {
      title: 'Útvonalkereső Fordítva',
      shortDesc: 'Idézd fel a látott útvonalat visszafelé!',
      instructions:
        'Figyeld meg a pontok közti útvonalat, majd az utolsó ponttól az első felé haladva koppintsd vissza!',
      tutorial:
        'Figyeld végig a teljes sorozatot, majd az utolsó ponttól visszafelé haladva koppints az elsőig.',
      cues: {
        watchPath: 'Figyeld az útvonalat!',
        tapReverseOrder: 'Koppints a pontokra FORDÍTOTT sorrendben!',
      },
    },
    Rotator: {
      title: 'Forgató',
      shortDesc: 'Találd meg az elforgatott 3×3-as mintát!',
      instructions:
        'Keresd meg azt a jelölt kártyát, amely a referencia 3×3-as ábra pontos elforgatott mása, miközben a kártyák keringenek és forognak.',
      tutorial:
        'Hasonlítsd össze a referencia 3×3-as ábra celláinak egymáshoz viszonyított helyzetét a forgó jelöltekkel!',
      cues: {
        findMatchingMatrix: 'Keresd meg a referencia 3×3-as mintát!',
      },
    },
    FormFusion: {
      title: 'Formafúzió',
      shortDesc: 'Vizuális halmazműveletek rácsmintákon!',
      instructions:
        'Add össze (+) vagy vond ki (−) a megadott rácsmintákat fejben, majd válaszd ki a 4 lehetőség közül a helyes eredménymintát.',
      tutorial:
        'Összeadásnál (+) minden mező megmarad, amelyik legalább az egyik ábrán aktív. Kivonásnál (−) az elsőből eltűnnek a második ábra aktív mezői.',
      cues: {
        unionCue: 'Összeadás (+)',
        differenceCue: 'Kivonás (−)',
        selectResult: 'Válaszd ki az eredménymintát!',
      },
    },
    MissingLink: {
      title: 'Hiányzó Láncszem',
      shortDesc: 'Raven-mátrix vizuális logikai következtetés (Szintfelmérő)',
      instructions:
        'Elemezd a 3×3-as mátrix sorain és oszlopain végigfutó logikai szabályokat, majd válaszd ki a jobb alsó hiányzó elemet a 8 lehetőség közül.',
      tutorial:
        'Figyeld meg, hogyan változnak a formák, számosságok vagy halmazműveletek soronként és oszloponként.',
      cues: {
        completeMatrix: 'Válaszd ki a jobb alsó mezőbe illő mintát!',
      },
    },
    QuickSwitch: {
      title: 'Gyorsváltás',
      shortDesc: 'Trail-Making tábla váltakozó szabályokkal!',
      instructions:
        'Koppints sorrendben a mezőkre a kijelölt, ciklikusan váltakozó szabályok (Számok, Betűk, Színek, Szimbólumok, Formák, Forgatás, Méret) szerint!',
      tutorial:
        'Figyeld a felső szabálysávot — minden helyes érintés után a ciklus következő szabályára lépünk.',
      cues: {
        ruleNumbers: 'Számok',
        ruleLetters: 'Betűk',
        ruleColors: 'Színek',
        ruleSymbols: 'Szimbólumok',
        ruleShapes: 'Formák',
        ruleRotation: 'Forgatás',
        ruleSize: 'Méret',
        nextTargetCue: 'Következő szabály: {rule}',
      },
    },
    Symbolism: {
      title: 'Szimbolizmus',
      shortDesc: 'Párosítsd villámgyorsan a karaktereket és szimbólumokat!',
      instructions:
        'Válaszd ki a fenti jelhez tartozó karaktert vagy kódot. A többször eltalált kártyák lefordulnak, a gombok pedig időnként megkeverednek.',
      tutorial:
        'Használd a felső kulcskártyákat a gyors párosításhoz — és jegyezd meg azokat a párokat, amelyek lefordulnak!',
      cues: {
        matchSymbol: 'Párosítsd a szimbólumot a karakterrel!',
        memorizedHint: 'Emlékezetből!',
        shuffledNotice: 'Gombok megkeverve!',
      },
    },
    Memobox: {
      title: 'Memobox',
      shortDesc: 'Kövesd a dobozokba ugró alakzatokat!',
      instructions:
        'Figyeld a színes formákat, ahogy a dobozokba ugranak, majd a dobozok helyet cserélnek. Válaszolj, hány adott elem maradt a kérdezett dobozban.',
      tutorial:
        'Kövesd fejben a dobozok tartalmát akkor is, amikor helyet cserélnek, majd válaszolj a kérdésre!',
      cues: {
        questionTemplate: 'Hány {color} {shape} van a(z) {box}. dobozban?',
        boxLabel: '{box}. doboz',
        colors: {
          red: 'piros',
          blue: 'kék',
          green: 'zöld',
          yellow: 'sárga',
          purple: 'lila',
          orange: 'narancssárga',
        },
        shapesSingular: {
          circle: 'kör',
          triangle: 'háromszög',
          square: 'négyzet',
          star: 'csillag',
          diamond: 'rombusz',
        },
        shapesPlural: {
          circle: 'kör',
          triangle: 'háromszög',
          square: 'négyzet',
          star: 'csillag',
          diamond: 'rombusz',
        },
      },
    },
    Shuffler: {
      title: 'Keverő',
      shortDesc: 'Kövesd szemmel a megjelölt kártyát keverés közben!',
      instructions:
        'Jegyezd meg a megjelölt célkártya helyét, majd kövesd a páros cseréket a lefordított lapok között, és koppints a végén a célra!',
      tutorial:
        'Tartsd a tekinteted végig a kijelölt kártyán, miközben a lapok párosával helyet cserélnek.',
      cues: {
        memorizeTarget: 'Jegyezd meg a megjelölt kártyát!',
        watchShuffles: 'Kövesd szemmel a keverést!',
        tapTarget: 'Hol van most a célkártya?',
      },
    },
    WordSymbolMemory: {
      title: 'Szó–Szimbólum Memória',
      shortDesc: 'Epizodikus azonnali és késleltetett felismerési felmérő',
      instructions:
        'Jegyezd meg a megjelenő 20 szót és 15 szimbólumot, majd a tesztben döntsd el mindegyik elemről (Igen/Nem), hogy láttad-e az imént.',
      tutorial:
        'Köss gyors képeket a látott szavakhoz és szimbólumokhoz, majd a tesztben válaszolj Igennel vagy Nemmel!',
      cues: {
        memorizeWords: 'Jegyezd meg ezeket a szavakat!',
        memorizeSymbols: 'Jegyezd meg ezeket a szimbólumokat!',
        recognitionPrompt: 'Láttad ezt korábban?',
        yesButton: 'Igen',
        noButton: 'Nem',
        delayedIntro: 'Késleltetett felidézés — előzetes bemutatás nélkül',
      },
    },
    AlphabetSoup: {
      title: 'Betűleves',
      shortDesc: 'Alkoss szavakat a mozgó betűcsempékből!',
      instructions:
        'Érintsd meg egymás után a csempéket, hogy értelmes magyar szavakat rakj ki. Magasabb szinten a csempék mozognak és helyet cserélnek.',
      tutorial:
        'Koppints a csempékre a szó kirakásához, majd nyomj a Beküldésre. Bármikor törölheted a kijelölést.',
      cues: {
        formWordsPrompt: 'Alkoss értelmes magyar szavakat a csempékből!',
        submitWord: 'Beküldés',
        clearSelection: 'Törlés',
        invalidWord: 'Nem szerepel a szótárban',
        alreadyFound: 'Már megtaláltad',
        tilesShifted: 'A csempék elmozdultak!',
      },
    },
    Wordsmith: {
      title: 'Szókovács',
      shortDesc: 'Építs szavakat betűpárok közül választva!',
      instructions:
        'Minden pozícióban válassz a két felkínált betű közül, hogy kirakd a szót. Magasabb szinten egyes betűk eltűnnek vagy szimbólummá alakulnak.',
      tutorial:
        'Balról jobbra haladva válaszd ki az egyes helyekhez tartozó helyes betűt.',
      cues: {
        buildWordPrompt: 'Válaszd ki minden helyre a helyes betűt!',
        memoryHiddenCue: 'Emlékezetből pótold a rejtett betűt!',
      },
    },
    VerbalVoyager: {
      title: 'SzóUtazó',
      shortDesc: 'Döntsd el gyorsan, melyik szó rakható ki a betűkből!',
      instructions:
        'Vizsgáld meg a középső betűkészletet! „Kirakható” módban válaszd a kirakható szót, „Fordított” módban a NEM kirakhatót, vagy nyomj az „EGYIK SEM” gombra!',
      tutorial:
        'Minden középső betűt legfeljebb egyszer használhatsz fel egy szóban. Figyeld a feladatirányt!',
      cues: {
        goPrompt: 'Melyik szó rakható ki a betűkből?',
        inversePrompt: 'Melyik szó NEM rakható ki?',
        noneButton: 'EGYIK SEM',
      },
    },
    WordMemoBox: {
      title: 'SzóMemobox',
      shortDesc: 'Folyamatos verbális munkamemória dobozzal!',
      instructions:
        'Szavak úsznak be a dobozba. Minden néhány szó után válaszolj (Igen/Nem), hogy a kérdezett szó jelenleg benne van-e a dobozban!',
      tutorial:
        'Tartsd észben a dobozba került szavakat, és figyelj a megtévesztően hasonló szavakra!',
      cues: {
        watchWords: 'Figyeld a dobozba kerülő szavakat!',
        probeQuestion: 'Benne van a dobozban: „{word}”?',
        yesButton: 'Igen',
        noButton: 'Nem',
      },
    },
    ColorCraze: {
      title: 'Színkavalkád',
      shortDesc: 'Stroop-kihívás színekkel, formákkal és tagadással!',
      instructions:
        'Válaszd ki a kártyát a megadott szabály (Szín vagy Szimbólum) alapján. Vigyázz: ha a „NEM” jelzés szerepel, az ellentétes kártyát keresd!',
      tutorial:
        'Először olvasd el a szabályt (SZÍN vagy SZIMBÓLUM, illetve hogy szerepel-e a NEM), majd válassz kártyát.',
      cues: {
        ruleColor: 'SZÍN',
        ruleSymbol: 'SZIMBÓLUM',
        negationCue: 'NEM',
        matchInstruction: 'Egyezés: {rule}',
        negatedInstruction: '{neg} egyezik: {rule}',
        colors: {
          red: 'Piros',
          blue: 'Kék',
          green: 'Zöld',
          yellow: 'Sárga',
          purple: 'Lila',
          orange: 'Narancs',
        },
      },
    },
    Memoflow: {
      title: 'Memoflow',
      shortDesc: 'Klasszikus vizuális N-back munkamemória!',
      instructions:
        'Figyeld a sorban érkező kártyákat, és jelezd, ha az aktuális kártya megegyezik az N lépéssel korábbival!',
      tutorial:
        'Hasonlítsd össze az aktuális szimbólumot az N lépéssel korábban látottal, majd nyomd meg az Egyezik vagy a Nem egyezik gombot.',
      cues: {
        nBackLabel: '{n}-lépéses egyezés',
        matchButton: 'Egyezik',
        noMatchButton: 'Nem egyezik',
      },
    },
    MathBlitz: {
      title: 'MatekVillám',
      shortDesc: 'Villámgyors egyenlet-futószalag!',
      instructions:
        'Pótold a hiányzó számot vagy műveleti jelet az egyenletben, mielőtt elfogy az idő!',
      tutorial:
        'Olvasd le a futószalagon érkező egyenletet, és válaszd ki a helyes értéket vagy műveleti jelet.',
      cues: {
        missingOperandCue: 'Pótold a hiányzó számot!',
        missingOperatorCue: 'Pótold a hiányzó műveleti jelet!',
      },
    },
    Formula: {
      title: 'Formula',
      shortDesc: 'Válaszd ki a két számot, amelyek kiadják a célt!',
      instructions:
        'Adott egy műveleti jel és egy célszám. Koppints arra a két számcsempére, amelyek sorrendben kiadják a célértéket.',
      tutorial:
        'Válaszd ki sorrendben az első és a második számot úgy, hogy a művelet eredménye a célszám legyen.',
      cues: {
        pickTwoNumbers: 'Válassz ki két számot a céleredményhez!',
        targetEquation: '? {op} ? = {target}',
      },
    },
    ChainReaction: {
      title: 'Láncreakció',
      shortDesc: 'Folyamatos fejszámolási lánc szimbólumokkal!',
      instructions:
        'Számold ki a műveletsort lépésről lépésre! Az előző eredmény lesz a következő kiinduló száma. Magasabb szinten a szimbólumok értékét is meg kell jegyezned.',
      tutorial:
        'Tartsd fejben a részeredményt minden lépés után, és jegyezd meg az eltűnő szimbólumok értékét!',
      cues: {
        currentValue: 'Aktuális érték: {val}',
        rememberSymbolHint: 'Tartsd fejben a szimbólum értékét!',
        submitAnswer: 'OK',
      },
    },
    Parita: {
      title: 'Parita',
      shortDesc: 'Dual N-back: szinkron vizuális és hangos ingerek!',
      instructions:
        'Figyeld egyszerre a megjelenő jeleket és a kimondott számokat (1–9)! Nyomd meg külön a Vizuális vagy a Hang egyezés gombot, ha megegyezik az N lépéssel korábbival.',
      tutorial:
        'Mindkét ingercsatorna egyszerre lép tovább. Jelölheted csak a vizuálist, csak a hangot, mindkettőt vagy egyiket sem.',
      cues: {
        nBackLabel: '{n}-back',
        visualMatch: 'Vizuális egyezés',
        audioMatch: 'Hang egyezés',
        ttsLang: 'hu-HU',
        audioFallbackBadge: 'Hang: {digit}',
        spokenDigits: {
          '1': 'egy',
          '2': 'kettő',
          '3': 'három',
          '4': 'négy',
          '5': 'öt',
          '6': 'hat',
          '7': 'hét',
          '8': 'nyolc',
          '9': 'kilenc',
        },
      },
    },
  },
};
