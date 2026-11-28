import type { ExtrasCategory } from './types.ts';

export const EXTRAS_CATALOG: ExtrasCategory[] = [
  {
    id: 'body',
    order: 1,
    icon: 'activity',
    color: '#F8C050',
    unlocked: true,
    title: { hu: 'Test és mozgás', en: 'Body & Movement' },
    description: {
      hu: 'Hogyan támogatja a fizikai aktivitás az agyi vérellátást és a végrehajtó funkciókat.',
      en: 'How physical movement boosts cerebral blood flow and executive function.',
    },
    lessons: [
      {
        id: 'body_1',
        durationMinutes: 3,
        title: { hu: 'Aerob mozgás és BDNF', en: 'Aerobic Exercise & BDNF' },
        summary: {
          hu: 'A tempós séta és a mérsékelt kardió fokozza az idegsejtek közötti új kapcsolatok kialakulását.',
          en: 'Brisk walking and moderate cardio elevate growth factors that support new neural connections.',
        },
        steps: [
          {
            heading: { hu: 'Agyi vérellátás', en: 'Cerebral Blood Flow' },
            body: {
              hu: 'Már 10–15 perc tempós séta megemeli az oxigén- és tápanyag-ellátást a prefrontális kéregben.',
              en: 'Even 10–15 minutes of brisk walking boosts oxygen and nutrient delivery to the prefrontal cortex.',
            },
          },
          {
            heading: { hu: 'BDNF neurotróf faktor', en: 'BDNF Neurotrophic Factor' },
            body: {
              hu: 'Az aerob mozgás serkenti a BDNF fehérje termelődését, amely a hippokampusz memóriafolyamatait védi.',
              en: 'Aerobic activity increases BDNF protein levels, supporting synaptic plasticity in the hippocampus.',
            },
          },
          {
            heading: { hu: 'Edzés előtti bemelegítés', en: 'Pre-Session Priming' },
            body: {
              hu: 'Egy rövid mozgásszünet után a reakcióidő és a szelektív figyelem is élesebbé válik.',
              en: 'A brief movement break sharpens reaction speed and selective attention right before training.',
            },
          },
        ],
        actionableBooster: {
          hu: 'Sétálj 10 percet tempósan a mai edzés előtt!',
          en: "Take a brisk 10-minute walk before today's session!",
        },
      },
      {
        id: 'body_2',
        durationMinutes: 2,
        title: { hu: 'Mikromozgás és testtartás', en: 'Micro-Movement & Posture' },
        summary: {
          hu: 'Az óránkénti rövid nyújtás és légzésfrissítés megelőzi a délutáni mentális kimerülést.',
          en: 'Hourly stretching and posture resets help prevent afternoon mental fatigue.',
        },
        steps: [
          {
            heading: { hu: 'Ülés közbeni fáradás', en: 'Sedentary Slump' },
            body: {
              hu: 'A hosszas mozdulatlan ülés csökkenti az éberséget és lassítja a feldolgozási sebességet.',
              en: 'Prolonged stillness lowers alertness and gradually slows cognitive processing speed.',
            },
          },
          {
            heading: { hu: 'Egyenes tartás és légzés', en: 'Posture & Oxygenation' },
            body: {
              hu: 'A vállak hátraengedése és három mély hasi légzés azonnal javítja az oxigenizációt.',
              en: 'Opening your shoulders and taking three deep diaphragmatic breaths restores oxygenation.',
            },
          },
          {
            heading: { hu: 'Szempihentető fókuszváltás', en: 'Visual Distance Break' },
            body: {
              hu: 'Nézz 20 másodpercig távolra (6+ méterre), hogy csökkentsd a képernyő okozta terhelést.',
              en: 'Look at a distant point (20+ feet) for 20 seconds to relax screen-strained eye muscles.',
            },
          },
        ],
        actionableBooster: {
          hu: 'Állj fel és nyújtózz 60 másodpercig minden órában!',
          en: 'Stand up and stretch for 60 seconds every hour!',
        },
      },
    ],
    quiz: [
      {
        id: 'body_q1',
        question: {
          hu: 'Melyik fehérje termelődését serkenti leginkább a rendszeres aerob mozgás?',
          en: 'Which protein is most strongly boosted by regular aerobic exercise?',
        },
        options: [
          { hu: 'BDNF', en: 'BDNF' },
          { hu: 'Inzulin', en: 'Insulin' },
          { hu: 'Melatonin', en: 'Melatonin' },
        ],
        correctIndex: 0,
        explanation: {
          hu: 'A BDNF (Brain-Derived Neurotrophic Factor) támogatja az új szinapszisok kialakulását.',
          en: 'BDNF (Brain-Derived Neurotrophic Factor) supports synaptic growth and learning.',
        },
      },
      {
        id: 'body_q2',
        question: {
          hu: 'Mennyi tempós séta már mérhetően javítja az azonnali figyelmi teljesítményt?',
          en: 'How much brisk walking measurably improves immediate attention?',
        },
        options: [
          { hu: '10–20 perc', en: '10–20 min' },
          { hu: '4 óra', en: '4 hours' },
          { hu: 'Csak éjszaka', en: 'Only at night' },
        ],
        correctIndex: 0,
        explanation: {
          hu: 'Már 10–20 perc mérsékelt tempójú séta élénkíti az agyi vérellátást és a figyelmet.',
          en: 'Just 10–20 minutes of moderate brisk walking improves blood flow and executive attention.',
        },
      },
    ],
  },
  {
    id: 'mind',
    order: 2,
    icon: 'eye',
    color: '#9275DF',
    unlocked: true,
    title: { hu: 'Elme és fókusz', en: 'Mind & Focus' },
    description: {
      hu: 'Mély fókusz, figyelem-átkapcsolási költségek csökkentése és mentális tisztaság.',
      en: 'Deep focus, reducing task-switching costs, and mental clarity.',
    },
    lessons: [
      {
        id: 'mind_1',
        durationMinutes: 3,
        title: {
          hu: 'Az egyidejű multitasking ára',
          en: 'The Hidden Cost of Multitasking',
        },
        summary: {
          hu: 'A gyors feladatváltogatás figyelmi maradványt hagy maga után, rontva a pontosságot.',
          en: 'Rapid context switching leaves attention residue that reduces accuracy and speed.',
        },
        steps: [
          {
            heading: { hu: 'Figyelmi maradvány', en: 'Attention Residue' },
            body: {
              hu: 'Amikor félbehagysz egy feladatot egy értesítés miatt, a figyelmed egy része az előző témán ragad.',
              en: 'Switching tasks mid-stream leaves part of your working memory stuck on the unfinished task.',
            },
          },
          {
            heading: { hu: '25 perces fókuszblokkok', en: '25-Minute Focus Blocks' },
            body: {
              hu: 'Dolgozz egyetlen feladaton megszakítás nélkül 25 percig, majd tarts 5 perc tudatos szünetet.',
              en: 'Work on one task uninterrupted for 25 minutes, then take a deliberate 5-minute break.',
            },
          },
          {
            heading: { hu: 'Értesítési higiénia', en: 'Notification Hygiene' },
            body: {
              hu: 'A felugró jelzések némítása edzés közben megóvja a munkamemória-kapacitást.',
              en: 'Muting pop-up alerts during deep work protects fragile working memory capacity.',
            },
          },
        ],
        actionableBooster: {
          hu: 'Némítsd le az értesítéseket 25 percre egy fontos feladat közben!',
          en: 'Silence notifications for 25 minutes during one focused task!',
        },
      },
      {
        id: 'mind_2',
        durationMinutes: 3,
        title: {
          hu: 'Tudatos figyelemirányítás',
          en: 'Mindful Attention Reset',
        },
        summary: {
          hu: 'A rövid légzési horgony segít visszaterelni a figyelmet elkalandozás után.',
          en: 'A short breath anchor brings scattered attention back under conscious control.',
        },
        steps: [
          {
            heading: { hu: '4-4-6 légzésritmus', en: '4-4-6 Breathing Cadence' },
            body: {
              hu: 'Lélegezz be 4 másodpercig, tartsd benn 4 másodpercig, majd fújd ki lassan 6 másodperc alatt.',
              en: 'Inhale for 4 seconds, hold for 4 seconds, and exhale slowly over 6 seconds.',
            },
          },
          {
            heading: { hu: 'Érzékszervi horgony', en: 'Sensory Grounding' },
            body: {
              hu: 'Tudatosíts három környezeti hangot vagy fizikai érzetet a gondolati zaj lecsendesítésére.',
              en: 'Notice three neutral physical sensations to quiet racing mental chatter.',
            },
          },
          {
            heading: { hu: 'Ítélkezésmentes visszatérés', en: 'Non-Judgmental Return' },
            body: {
              hu: 'Ha elkalandoztál, egyszerűen vedd észre és térj vissza az aktuális feladathoz.',
              en: 'Whenever your mind wanders, simply notice it and gently return to your target cue.',
            },
          },
        ],
        actionableBooster: {
          hu: 'Végezz 3 lassú, mély kilégzést, mielőtt új feladatba kezdesz!',
          en: 'Take 3 slow, deep exhales before starting a new task!',
        },
      },
    ],
    quiz: [
      {
        id: 'mind_q1',
        question: {
          hu: 'Mi a „figyelmi maradvány” (attention residue)?',
          en: 'What is "attention residue"?',
        },
        options: [
          {
            hu: 'Az előző feladaton ragadt figyelem váltáskor',
            en: 'Attention lingering on a prior task after switching',
          },
          { hu: 'Alváshiány', en: 'Sleep debt' },
          { hu: 'Rövidlátás', en: 'Nearsightedness' },
        ],
        correctIndex: 0,
        explanation: {
          hu: 'Feladatváltás után a figyelem lassabban áll át teljesen az új feladatra.',
          en: 'After switching tasks, part of your attention remains stuck on the previous activity.',
        },
      },
      {
        id: 'mind_q2',
        question: {
          hu: 'Mi csökkenti legjobban a feladatváltási veszteséget?',
          en: 'What best reduces task-switching overhead?',
        },
        options: [
          {
            hu: 'Időblokkokban való fókuszált munka',
            en: 'Focused single-task time blocks',
          },
          {
            hu: 'Egyszerre 4 ablak figyelése',
            en: 'Watching 4 windows at once',
          },
          { hu: 'Folyamatos értesítések', en: 'Constant alerts' },
        ],
        correctIndex: 0,
        explanation: {
          hu: 'Az egypályás, időblokkos fókusz minimalizálja a kontextusváltás mentális árát.',
          en: 'Dedicated single-task time blocks minimize context-switching costs.',
        },
      },
    ],
  },
  {
    id: 'cognitive_health',
    order: 3,
    icon: 'shield',
    color: '#66BBD8',
    unlocked: true,
    title: { hu: 'Kognitív egészség', en: 'Cognitive Health' },
    description: {
      hu: 'Hosszú távú agyi tartalék, érzékszervi védelem és élethosszig tartó tanulás.',
      en: 'Building long-term cognitive reserve through lifelong learning and brain care.',
    },
    lessons: [
      {
        id: 'cog_1',
        durationMinutes: 4,
        title: {
          hu: 'Mi az a kognitív tartalék?',
          en: 'What Is Cognitive Reserve?',
        },
        summary: {
          hu: 'A sokszínű szellemi kihívások tartalék idegi útvonalakat építenek ki.',
          en: 'Varied mental challenges build resilient, redundant neural pathways.',
        },
        steps: [
          {
            heading: { hu: 'Idegi tartalékhálózat', en: 'Neural Redundancy' },
            body: {
              hu: 'A több irányból edzett agy könnyebben talál kerülőutat terhelés vagy fáradás esetén.',
              en: 'An actively challenged brain can recruit alternate pathways when under load.',
            },
          },
          {
            heading: { hu: 'Újdonság és változatosság', en: 'Novelty & Variety' },
            body: {
              hu: 'A megszokott rutinok helyett az új szabályok és ismeretlen feladatok aktiválják leginkább a kérget.',
              en: 'Unfamiliar rules and varied puzzles stimulate cortical networks more than automatic routines.',
            },
          },
          {
            heading: { hu: 'Társas beszélgetések', en: 'Social Engagement' },
            body: {
              hu: 'Az élő párbeszéd egyszerre dolgoztatja a memóriát, a nyelvi gyorsaságot és az empátiát.',
              en: 'Active conversation exercises memory, verbal fluency, and perspective-taking together.',
            },
          },
        ],
        actionableBooster: {
          hu: 'Tanulj meg ma egy új fogalmat vagy idegen szót!',
          en: 'Learn one new concept or foreign word today!',
        },
      },
      {
        id: 'cog_2',
        durationMinutes: 3,
        title: {
          hu: 'Érzékszervek és szellemi frissesség',
          en: 'Sensory Care & Mental Sharpness',
        },
        summary: {
          hu: 'A hidratáltság és a jó megvilágítás közvetlenül támogatja a figyelmi teljesítményt.',
          en: 'Proper hydration and clear lighting directly protect attention and speed.',
        },
        steps: [
          {
            heading: { hu: 'Hidratáltság', en: 'Hydration Matters' },
            body: {
              hu: 'Már 1–2%-os folyadékhiány is mérhetően lassítja a reakcióidőt és rontja a koncentrációt.',
              en: 'Even 1–2% mild dehydration measurably slows reaction time and degrades working memory.',
            },
          },
          {
            heading: { hu: 'Természetes fény', en: 'Daylight Exposure' },
            body: {
              hu: 'A délelőtti természetes fény stabilizálja az éberségi ciklust és csökkenti a szemfáradást.',
              en: 'Morning daylight anchors alertness rhythms and eases visual strain.',
            },
          },
          {
            heading: { hu: 'Zajszint csökkentése', en: 'Acoustic Clarity' },
            body: {
              hu: 'Csendes környezetben vagy egyenletes háttérzaj mellett a munkamemória kevésbé terhelődik túl.',
              en: 'A quiet workspace preserves auditory working memory for tasks like Dual N-back.',
            },
          },
        ],
        actionableBooster: {
          hu: 'Igyál egy pohár vizet közvetlenül a napi agytorna előtt!',
          en: 'Drink a glass of water right before your daily brain training!',
        },
      },
    ],
    quiz: [
      {
        id: 'cog_q1',
        question: {
          hu: 'Mi építi legerősebben a kognitív tartalékot?',
          en: 'What builds cognitive reserve most effectively?',
        },
        options: [
          {
            hu: 'Új, változatos mentális kihívások',
            en: 'Novel, varied mental challenges',
          },
          {
            hu: 'Ugyanaz a rutin változtatás nélkül',
            en: 'Identical routine with no variation',
          },
          { hu: 'Teljes tétlenség', en: 'Complete inactivity' },
        ],
        correctIndex: 0,
        explanation: {
          hu: 'Az újszerű, többféle készséget megmozgató feladatok alakítanak ki gazdag ideghálózatot.',
          en: 'Novel challenges across multiple cognitive domains strengthen adaptive neural networks.',
        },
      },
      {
        id: 'cog_q2',
        question: {
          hu: 'Milyen hatása van az enyhe dehidratációnak a munkamemóriára?',
          en: 'How does mild dehydration affect working memory?',
        },
        options: [
          {
            hu: 'Lassítja a reakcióidőt és rontja a koncentrációt',
            en: 'Slows reaction time and impairs concentration',
          },
          { hu: 'Nincs semmilyen hatása', en: 'Has zero effect' },
          { hu: 'Megduplázza a sebességet', en: 'Doubles speed' },
        ],
        correctIndex: 0,
        explanation: {
          hu: 'A folyadékhiány csökkenti a mentális frissességet és növeli a hibázási esélyt.',
          en: 'Even mild dehydration impairs alertness, speed, and working memory accuracy.',
        },
      },
    ],
  },
  {
    id: 'mood',
    order: 4,
    icon: 'sun',
    color: '#79E0D6',
    unlocked: true,
    title: { hu: 'Hangulat és egyensúly', en: 'Mood & Balance' },
    description: {
      hu: 'Érzelmi szabályozás, pozitív pszichológia és a hangulat hatása a gondolkodásra.',
      en: 'Emotional regulation, positive psychology, and how mood shapes cognition.',
    },
    lessons: [
      {
        id: 'mood_1',
        durationMinutes: 3,
        title: {
          hu: 'Érzelmek és munkamemória',
          en: 'Emotion & Working Memory',
        },
        summary: {
          hu: 'A túlzott aggodalom leköti a munkamemória erőforrásait; az átkeretezés felszabadítja őket.',
          en: 'Rumination consumes working memory slots; cognitive reappraisal frees them up.',
        },
        steps: [
          {
            heading: { hu: 'Érzelmi terhelés', en: 'Emotional Load' },
            body: {
              hu: 'A feszültség vagy szorongás közvetlenül versenyez a munkamemóriával ugyanazokért az erőforrásokért.',
              en: 'Acute stress or worry competes directly with working memory for prefrontal bandwidth.',
            },
          },
          {
            heading: { hu: 'Kognitív átkeretezés', en: 'Cognitive Reappraisal' },
            body: {
              hu: 'Ha egy nehéz feladatot fenyegetés helyett tanulási kísérletnek tekintesz, nő a kitartásod.',
              en: 'Viewing a hard exercise as calibration rather than judgment preserves calm focus.',
            },
          },
          {
            heading: { hu: 'Hála és pozitív fókusz', en: 'Positive Anchoring' },
            body: {
              hu: 'Három apró napi siker felidézése javítja a mentális rugalmasságot és a kreatív gondolkodást.',
              en: 'Recalling three small daily wins broadens attention and cognitive flexibility.',
            },
          },
        ],
        actionableBooster: {
          hu: 'Írj le 3 dolgot ma, ami jól sikerült vagy örömet okozott!',
          en: 'Note 3 things today that went well or brought joy!',
        },
      },
      {
        id: 'mood_2',
        durationMinutes: 3,
        title: {
          hu: 'Természet és mentális felüdülés',
          en: 'Nature & Attention Restoration',
        },
        summary: {
          hu: 'A zöld környezet szemlélése pihenteti az akaratlagos figyelmi rendszert.',
          en: 'Natural scenery engages gentle attention, allowing directed focus to recover.',
        },
        steps: [
          {
            heading: { hu: 'Lágy lenyűgözöttség', en: 'Soft Fascination' },
            body: {
              hu: 'A lombok, a víz vagy az égbolt mozgása erőfeszítés nélkül köti le a figyelmet, így az agy töltődik.',
              en: 'Trees, sky, and water hold attention effortlessly, letting directed focus replenish.',
            },
          },
          {
            heading: { hu: 'Rövid zöld szünetek', en: '5-Minute Green Breaks' },
            body: {
              hu: 'Már egy 5 perces szabadtéri szünet mérhetően javítja a későbbi munkamemória-teljesítményt.',
              en: 'Even a 5-minute outdoor pause boosts subsequent working memory scores.',
            },
          },
          {
            heading: { hu: 'Képernyőmentes átmenet', en: 'Screen-Free Transition' },
            body: {
              hu: 'Használd a természetet átmenetként a munka és az esti pihenés között.',
              en: 'Use natural daylight and fresh air as a buffer between work and rest.',
            },
          },
        ],
        actionableBooster: {
          hu: 'Nézz ki a szabadba vagy sétálj fák közelében 5 percet!',
          en: 'Step outside or look at natural greenery for 5 minutes!',
        },
      },
    ],
    quiz: [
      {
        id: 'mood_q1',
        question: {
          hu: 'Miért segíti az ún. „lágy lenyűgözöttség” (pl. természet szemlélése) a figyelmet?',
          en: 'Why does nature\'s "soft fascination" restore attention?',
        },
        options: [
          {
            hu: 'Pihenteti az irányított figyelmi rendszert',
            en: 'It lets directed attention rest and recover',
          },
          { hu: 'Túlterheli a hallást', en: 'It overloads hearing' },
          { hu: 'Kikapcsolja az emlékezetet', en: 'It disables memory' },
        ],
        correctIndex: 0,
        explanation: {
          hu: 'A természeti ingerek erőfeszítés nélküli figyelmet váltanak ki, tehermentesítve a prefrontális kérget.',
          en: 'Natural stimuli engage involuntary gentle attention so executive focus can recover.',
        },
      },
      {
        id: 'mood_q2',
        question: {
          hu: 'Mi a kognitív átkeretezés?',
          en: 'What is cognitive reappraisal?',
        },
        options: [
          {
            hu: 'Egy helyzet értelmezésének tudatos megváltoztatása',
            en: 'Consciously reframing how you interpret a situation',
          },
          { hu: 'A tények figyelmen kívül hagyása', en: 'Ignoring facts' },
          { hu: 'Hangos kiabálás', en: 'Shouting' },
        ],
        correctIndex: 0,
        explanation: {
          hu: 'Az értelmezés átalakítása csökkenti a stresszreakciót és megőrzi a tiszta gondolkodást.',
          en: 'Reframing lowers emotional threat and preserves clear cognitive processing.',
        },
      },
    ],
  },
  {
    id: 'motivation',
    order: 5,
    icon: 'compass',
    color: '#F8C050',
    unlocked: true,
    title: { hu: 'Motiváció és szokások', en: 'Motivation & Habits' },
    description: {
      hu: 'Szokáshurkok, kis lépések ereje és tartós napi következetesség.',
      en: 'Habit loops, tiny daily steps, and building lasting consistency.',
    },
    lessons: [
      {
        id: 'mot_1',
        durationMinutes: 3,
        title: {
          hu: 'A szokás-összekapcsolás (Habit Stacking)',
          en: 'Habit Stacking',
        },
        summary: {
          hu: 'Új napi rutin kialakítása a legerősebb, ha egy már meglévő szokáshoz kötöd.',
          en: 'New daily habits stick best when anchored right after an existing routine.',
        },
        steps: [
          {
            heading: { hu: 'Jelzés – Rutin – Jutalom', en: 'Cue – Routine – Reward' },
            body: {
              hu: 'Minden szokás egy kiváltó jelzéssel indul, amely automatikusan elindítja a cselekvést.',
              en: 'Every habit runs on a three-part loop: an obvious cue, a simple routine, and a reward.',
            },
          },
          {
            heading: { hu: 'Meglévő horgony', en: 'Anchor to Existing Habits' },
            body: {
              hu: 'Például: „A reggeli kávé után rögtön elindítok egy 5 perces BrainTrain edzést.”',
              en: 'For example: "Right after my morning coffee, I will complete one BrainTrain session."',
            },
          },
          {
            heading: { hu: 'Alacsony belépési küszöb', en: 'Keep Friction Low' },
            body: {
              hu: 'Nehezebb napokon is tarts ki egy rövid gyakorlattal, hogy a napi lánc ne szakadjon meg.',
              en: 'On busy days, even one quick round keeps your consistency chain intact.',
            },
          },
        ],
        actionableBooster: {
          hu: 'Kösd a napi edzést egy már meglévő napi szokásodhoz!',
          en: "Anchor today's training to an existing daily habit!",
        },
      },
      {
        id: 'mot_2',
        durationMinutes: 3,
        title: {
          hu: 'Belső motiváció és növekedési szemlélet',
          en: 'Growth Mindset in Adaptive Training',
        },
        summary: {
          hu: 'Az adaptív szintcsökkentés nem kudarc, hanem pontos kalibráció a fejlődés határához.',
          en: 'Adaptive step-downs are calibration signals pointing directly to your learning edge.',
        },
        steps: [
          {
            heading: { hu: 'Az optimális nehézségi zóna', en: 'The Sweet Spot of Difficulty' },
            body: {
              hu: 'Akkor tanul az agy a leggyorsabban, ha a pontosság 75–85% körül mozog: sem túl könnyű, sem túl nehéz.',
              en: 'Neuroplasticity peaks when accuracy sits around 75–85% — challenging yet achievable.',
            },
          },
          {
            heading: { hu: 'Hibák mint visszajelzés', en: 'Errors as Calibration' },
            body: {
              hu: 'Minden téves válasz segít a rendszernek beállítani a számodra leghasznosabb tempót.',
              en: 'Each missed trial helps the adaptive engine tune parameters to your exact skill frontier.',
            },
          },
          {
            heading: { hu: 'Saját rekordok követése', en: 'Self-Referenced Progress' },
            body: {
              hu: 'Hasonlítsd magad a múlt heti önmagadhoz — a rendszeres gyakorlás mérhetően gyarapodik.',
              en: 'Compare against your own past baseline — steady practice compounds over cycles.',
            },
          },
        ],
        actionableBooster: {
          hu: 'Tekints minden hibás körre a kalibráció részeként!',
          en: 'Treat every missed round as useful calibration feedback!',
        },
      },
    ],
    quiz: [
      {
        id: 'mot_q1',
        question: {
          hu: 'Miből áll a klasszikus szokáshurok?',
          en: 'What are the 3 core parts of a habit loop?',
        },
        options: [
          { hu: 'Jelzés – Rutin – Jutalom', en: 'Cue – Routine – Reward' },
          {
            hu: 'Terv – Halogatás – Kifogás',
            en: 'Plan – Delay – Excuse',
          },
          { hu: 'Alvás – Ébredés – Kávé', en: 'Sleep – Wake – Coffee' },
        ],
        correctIndex: 0,
        explanation: {
          hu: 'A jelzés indítja a rutint, a jutalom pedig megerősíti az agyban a szokást.',
          en: 'A cue triggers the routine, and the reward reinforces the loop for next time.',
        },
      },
      {
        id: 'mot_q2',
        question: {
          hu: 'Mit jelent a „hibázás” az adaptív nehézségi rendszerben?',
          en: 'What do errors signify in an adaptive difficulty system?',
        },
        options: [
          {
            hu: 'Hogy elértük a tanulási határunkat, ahol az agy fejlődik',
            en: 'That you reached the learning edge where growth happens',
          },
          {
            hu: 'Hogy azonnal abba kell hagyni',
            en: 'That you should quit immediately',
          },
          { hu: 'Semmit', en: 'Nothing' },
        ],
        correctIndex: 0,
        explanation: {
          hu: 'A hibázási határ közelében végzett gyakorlás ösztönzi leginkább az alkalmazkodást.',
          en: 'Training near your error threshold drives the strongest cognitive adaptation.',
        },
      },
    ],
  },
  {
    id: 'sleep',
    order: 6,
    icon: 'moon',
    color: '#66BBD8',
    unlocked: true,
    title: { hu: 'Alvás és regeneráció', en: 'Sleep & Recovery' },
    description: {
      hu: 'Memóriakonszolidáció alvás közben, cirkadián ritmus és alváshigiénia.',
      en: 'Memory consolidation during sleep, circadian rhythm, and sleep hygiene.',
    },
    lessons: [
      {
        id: 'sleep_1',
        durationMinutes: 4,
        title: {
          hu: 'Alvás és memóriakonszolidáció',
          en: 'Sleep & Memory Consolidation',
        },
        summary: {
          hu: 'Alvás közben az agy újrajátssza és hosszú távú tárhelyre menti a napközben tanultakat.',
          en: 'During sleep, the brain replays and transfers daytime memories into long-term storage.',
        },
        steps: [
          {
            heading: { hu: 'Mélyalvás és REM-ciklusok', en: 'Slow-Wave & REM Sleep' },
            body: {
              hu: 'A mélyalvás a ténybeli emlékeket, míg a REM-fázis a készségeket és problémamegoldást erősíti.',
              en: 'Deep slow-wave sleep stabilizes declarative facts while REM integrates procedural skills.',
            },
          },
          {
            heading: { hu: 'Glimfatikus tisztítás', en: 'Glymphatic Clearance' },
            body: {
              hu: 'Alvás során az agy megtisztul a napközben felhalmozódott anyagcsere-melléktermékektől.',
              en: 'Sleep activates glymphatic flow that clears metabolic byproducts accumulated while awake.',
            },
          },
          {
            heading: { hu: 'Állandó alvásidő', en: 'Consistent Schedule' },
            body: {
              hu: 'A rendszeres ébredési időpont stabilizálja a cirkadián ritmust és a reggeli figyelmet.',
              en: 'A steady wake time anchors circadian rhythms and boosts morning alertness.',
            },
          },
        ],
        actionableBooster: {
          hu: 'Tarts állandó lefekvési időt ma este ±30 percen belül!',
          en: 'Keep your bedtime within ±30 minutes of your target tonight!',
        },
      },
      {
        id: 'sleep_2',
        durationMinutes: 3,
        title: {
          hu: 'Kék fény és esti lecsendesedés',
          en: 'Evening Wind-Down',
        },
        summary: {
          hu: 'Az esti fények tompítása támogatja a természetes melatonintermelést.',
          en: 'Dimming bright screens in the evening preserves natural melatonin onset.',
        },
        steps: [
          {
            heading: { hu: 'Melatonin és kék fény', en: 'Melatonin Suppression' },
            body: {
              hu: 'A késő esti erős képernyőfény nappali jelzést küld a látóidegnek, késleltetve az elalvást.',
              en: 'Bright blue-enriched light at night signals daytime to the circadian clock.',
            },
          },
          {
            heading: { hu: 'Hűvös szobahőmérséklet', en: 'Cool Sleep Environment' },
            body: {
              hu: 'A 18–20 °C körüli hálószoba segíti a test természetes elalvási hőmérséklet-csökkenését.',
              en: 'A cool bedroom (~18–20 °C) aids the natural core temperature drop needed for deep sleep.',
            },
          },
          {
            heading: { hu: '30 perces lecsendesedés', en: '30-Minute Buffer' },
            body: {
              hu: 'Válts olvasásra vagy nyugodt nyújtásra fél órával elalvás előtt.',
              en: 'Switch to light reading or quiet stretching 30 minutes before turning in.',
            },
          },
        ],
        actionableBooster: {
          hu: 'Kapcsold be az éjszakai fényt vagy tedd félre a képernyőt lefekvés előtt 30 perccel!',
          en: 'Dim screens 30 minutes before sleep tonight!',
        },
      },
    ],
    quiz: [
      {
        id: 'sleep_q1',
        question: {
          hu: 'Mikor rögzülnek leginkább a napközben tanult tények és készségek?',
          en: 'When are newly learned facts and skills most strongly consolidated?',
        },
        options: [
          {
            hu: 'Mélyalvás és REM-fázis alatt',
            en: 'During deep sleep and REM cycles',
          },
          { hu: 'Kizárólag tévézés közben', en: 'Only while watching TV' },
          { hu: 'Ebéd közben', en: 'During lunch' },
        ],
        correctIndex: 0,
        explanation: {
          hu: 'A mélyalvás és a REM-fázis kulcsszerepet játszik a memóriakonszolidációban.',
          en: 'Both slow-wave deep sleep and REM cycles are essential for memory consolidation.',
        },
      },
      {
        id: 'sleep_q2',
        question: {
          hu: 'Miért zavarja a késő esti erős kék fény az alvást?',
          en: 'Why does bright blue light late at night disrupt sleep?',
        },
        options: [
          {
            hu: 'Elnyomja a melatonin-termelést',
            en: 'It suppresses melatonin release',
          },
          {
            hu: 'Növeli a szobahőmérsékletet',
            en: 'It raises room temperature',
          },
          {
            hu: 'Gyorsítja a pulzust örökre',
            en: 'It permanently speeds up heart rate',
          },
        ],
        correctIndex: 0,
        explanation: {
          hu: 'A kék hullámhosszú fény gátolja az alváshormon, a melatonin esti felszabadulását.',
          en: 'Blue-spectrum light delays evening melatonin release and shifts the circadian clock.',
        },
      },
    ],
  },
  {
    id: 'nutrition',
    order: 7,
    icon: 'leaf',
    color: '#96BD62',
    unlocked: true,
    title: { hu: 'Agytápláló étrend', en: 'Brain Nutrition' },
    description: {
      hu: 'Omega-3 zsírsavak, antioxidánsok és stabil vércukorszint a szellemi teljesítményért.',
      en: 'Omega-3s, antioxidants, and steady glucose for peak mental clarity.',
    },
    lessons: [
      {
        id: 'nut_1',
        durationMinutes: 3,
        title: {
          hu: 'Stabil energia az agynak',
          en: 'Steady Brain Fuel',
        },
        summary: {
          hu: 'Az egyenletes vércukorszint megelőzi a hirtelen koncentráció-visszaesést.',
          en: 'Balanced meals prevent sharp glucose spikes and mid-afternoon mental crashes.',
        },
        steps: [
          {
            heading: { hu: 'Finomított cukor csapdája', en: 'Avoiding Sugar Crashes' },
            body: {
              hu: 'A gyors cukorbevitel rövid löket után fáradtságot és figyelemzavart okozhat.',
              en: 'Refined sugars trigger quick spikes followed by dips that cloud attention.',
            },
          },
          {
            heading: { hu: 'Komplex szénhidrát + fehérje', en: 'Complex Carbs & Protein' },
            body: {
              hu: 'A teljes kiőrlésű gabonák, magvak és fehérjék egyenletes energiaellátást biztosítanak.',
              en: 'Pairing whole grains with protein and healthy fats sustains steady mental energy.',
            },
          },
          {
            heading: { hu: 'Okos délutáni falatok', en: 'Smart Afternoon Snacks' },
            body: {
              hu: 'Egy marék dió vagy bogyós gyümölcs terhelés nélkül támogatja az éberséget.',
              en: 'A handful of walnuts or berries supports alertness without post-meal sluggishness.',
            },
          },
        ],
        actionableBooster: {
          hu: 'Válassz egy marék diót vagy bogyós gyümölcsöt délutáni nassolnivalónak!',
          en: 'Choose a handful of walnuts or berries for an afternoon snack!',
        },
      },
      {
        id: 'nut_2',
        durationMinutes: 3,
        title: {
          hu: 'Polifenolok és Omega-3',
          en: 'Polyphenols & Omega-3s',
        },
        summary: {
          hu: 'A tengeri halak, diófélék és bogyós gyümölcsök védik az idegsejtek membránjait.',
          en: 'Fatty fish, walnuts, and berries nourish neuronal membranes and blood vessels.',
        },
        steps: [
          {
            heading: { hu: 'Omega-3 építőelemek', en: 'Omega-3 Building Blocks' },
            body: {
              hu: 'A DHA és EPA zsírsavak az idegsejtek sejthártyájának rugalmasságát őrzik.',
              en: 'DHA and EPA fatty acids maintain neuronal membrane fluidity and signaling.',
            },
          },
          {
            heading: { hu: 'Antioxidáns védelem', en: 'Antioxidant Protection' },
            body: {
              hu: 'Az áfonya, a zöld tea és a sötétzöld leveles zöldségek polifenoljai védik a sejteket.',
              en: 'Polyphenols in berries, green tea, and leafy greens reduce oxidative stress.',
            },
          },
          {
            heading: { hu: 'Tiszta folyadékpótlás', en: 'Clean Hydration' },
            body: {
              hu: 'Délután részesítsd előnyben a vizet vagy a cukormentes teát.',
              en: 'Favor plain water or unsweetened herbal/green tea throughout the afternoon.',
            },
          },
        ],
        actionableBooster: {
          hu: 'Pótold a folyadékot cukormentes teával vagy vízzel délután!',
          en: 'Hydrate with unsweetened tea or water this afternoon!',
        },
      },
    ],
    quiz: [
      {
        id: 'nut_q1',
        question: {
          hu: 'Melyik tápanyagcsoport fontos kiemelten az idegsejtek membránjának felépítéséhez?',
          en: 'Which nutrient family is vital for neuronal cell membranes?',
        },
        options: [
          { hu: 'Omega-3 zsírsavak', en: 'Omega-3 fatty acids' },
          { hu: 'Finomított cukor', en: 'Refined sugar' },
          { hu: 'Asztali só', en: 'Table salt' },
        ],
        correctIndex: 0,
        explanation: {
          hu: 'Az Omega-3 zsírsavak (különösen a DHA) kulcsfontosságúak az agyi sejtmembránokban.',
          en: 'Omega-3 fatty acids, especially DHA, are core structural lipids in brain cell membranes.',
        },
      },
      {
        id: 'nut_q2',
        question: {
          hu: 'Mi történik gyors vércukor-ingadozás után gyakran a figyelemmel?',
          en: 'What often happens to attention after a rapid blood-sugar spike and crash?',
        },
        options: [
          {
            hu: 'Fáradtság és koncentrációcsökkenés',
            en: 'Fatigue and reduced concentration',
          },
          { hu: 'Tartós szuperfókusz', en: 'Permanent hyper-focus' },
          { hu: 'Jobb alvás', en: 'Better sleep' },
        ],
        correctIndex: 0,
        explanation: {
          hu: 'A hirtelen leeső vércukorszint álmosságot és lassabb reakcióidőt okozhat.',
          en: 'Post-spike glucose dips frequently cause drowsiness and slower mental reaction.',
        },
      },
    ],
  },
  {
    id: 'memory_techniques',
    order: 8,
    icon: 'layers',
    color: '#66BBD8',
    unlocked: true,
    title: { hu: 'Memóriatechnikák', en: 'Memory Techniques' },
    description: {
      hu: 'Tömbösítés (chunking), memória-palota és aktív felidézés a mindennapokban.',
      en: 'Chunking, method of loci, and active recall strategies.',
    },
    lessons: [
      {
        id: 'mem_1',
        durationMinutes: 3,
        title: {
          hu: 'Tömbösítés (Chunking)',
          en: 'Chunking Information',
        },
        summary: {
          hu: 'Több különálló elem összevonása jelentésteli egységekbe megsokszorozza a munkamemóriát.',
          en: 'Grouping isolated items into meaningful chunks multiplies working memory capacity.',
        },
        steps: [
          {
            heading: { hu: 'A 4±1 kapacitás', en: 'Working Memory Slots' },
            body: {
              hu: 'A munkamemória egyszerre körülbelül 4 önálló egységet tud kényelmesen megtartani.',
              en: 'Working memory comfortably holds roughly 4 independent chunks at once.',
            },
          },
          {
            heading: { hu: 'Jelentés alapú csoportosítás', en: 'Meaningful Grouping' },
            body: {
              hu: 'Számjegyeket vagy szavakat köss össze párokba, hármasokba vagy kategóriákba.',
              en: 'Bundle digits or words into pairs, triplets, or familiar semantic categories.',
            },
          },
          {
            heading: {
              hu: 'Alkalmazás az Útvonalkeresőben',
              en: 'Apply in Path Finder',
            },
            body: {
              hu: 'Az útvonalak pontjait is érdemes 2–3 lépéses geometriai alakzatokra bontani!',
              en: 'In Path Finder, group long dot trails into 2–3 step geometric shapes!',
            },
          },
        ],
        actionableBooster: {
          hu: 'Csoportosítsd a következő bevásárlólistát 3-as kategóriákba!',
          en: 'Group your next shopping list into meaningful clusters of 3!',
        },
      },
      {
        id: 'mem_2',
        durationMinutes: 4,
        title: {
          hu: 'A memória-palota módszere',
          en: 'Method of Loci',
        },
        summary: {
          hu: 'Ismert terekhez és vizuális képekhez kötve a hosszú listák is könnyen felidézhetők.',
          en: 'Anchoring vivid mental images along a familiar route makes long lists effortless to recall.',
        },
        steps: [
          {
            heading: { hu: 'Ismerős útvonal választása', en: 'Pick a Familiar Route' },
            body: {
              hu: 'Képzeld el a lakásod helyiségeit az előszobától a konyháig fix sorrendben.',
              en: 'Picture rooms in your home from front door to kitchen in a fixed sequence.',
            },
          },
          {
            heading: { hu: 'Élénk, szokatlan képek', en: 'Vivid Mental Imagery' },
            body: {
              hu: 'Helyezz el minden megjegyzendő szót egy-egy állomáson minél látványosabb képként.',
              en: 'Place each word to remember at a station using exaggerated, memorable imagery.',
            },
          },
          {
            heading: { hu: 'Vizuális séta visszafelé', en: 'Mental Walk Recall' },
            body: {
              hu: 'Felidézéskor sétálj végig gondolatban ugyanazon az útvonalon.',
              en: 'During recall, simply walk mentally through the same route in order.',
            },
          },
        ],
        actionableBooster: {
          hu: 'Képzelj el 3 teendőt a bejárati ajtódtól az asztalodig vezető úton!',
          en: 'Visualize 3 tasks placed along your walk from the front door!',
        },
      },
    ],
    quiz: [
      {
        id: 'mem_q1',
        question: {
          hu: 'Hogyan segíti a „chunking” (tömbösítés) a munkamemóriát?',
          en: 'How does "chunking" help working memory?',
        },
        options: [
          {
            hu: 'Több egyedi elemet egyetlen jelentésteli egységbe fog össze',
            en: 'Combines multiple items into single meaningful units',
          },
          { hu: 'Törli a régi emlékeket', en: 'Deletes old memories' },
          { hu: 'Csökkenti az alvásigényt', en: 'Cuts sleep need' },
        ],
        correctIndex: 0,
        explanation: {
          hu: 'A tömbösítés révén ugyanannyi memóriaférőhelyen több információ tárolható.',
          en: 'Chunking packs more raw information into the same limited working memory slots.',
        },
      },
      {
        id: 'mem_q2',
        question: {
          hu: 'Min alapul a memória-palota (Method of Loci)?',
          en: 'What does the Method of Loci rely on?',
        },
        options: [
          {
            hu: 'Ismert térbeli útvonalakhoz kötött élénk képeken',
            en: 'Vivid mental imagery anchored to familiar spatial routes',
          },
          { hu: 'Véletlenszerű ismétlésen', en: 'Random repetition' },
          { hu: 'Számológépen', en: 'Calculators' },
        ],
        correctIndex: 0,
        explanation: {
          hu: 'Az emberi agy kiváló téri memóriáját használja fel szavak és fogalmak rögzítésére.',
          en: 'It leverages our natural spatial memory to anchor verbal or abstract items.',
        },
      },
    ],
  },
  {
    id: 'stress_regulation',
    order: 9,
    icon: 'heart',
    color: '#E36959',
    unlocked: true,
    title: {
      hu: 'Stressz és önszabályozás',
      en: 'Stress & Self-Regulation',
    },
    description: {
      hu: 'Kortizolszint csökkentése, dobozlégzés és az impulzuskontroll erősítése.',
      en: 'Lowering cortisol, box breathing, and strengthening impulse control.',
    },
    lessons: [
      {
        id: 'str_1',
        durationMinutes: 2,
        title: {
          hu: 'Dobozlégzés (4-4-4-4)',
          en: 'Box Breathing Reset',
        },
        summary: {
          hu: 'A szimmetrikus légzés aktiválja a bolygóideget és csökkenti a stresszreakciót.',
          en: 'Symmetric breathing activates vagal tone and rapidly calms stress arousal.',
        },
        steps: [
          {
            heading: { hu: 'Négy egyenlő szakasz', en: 'Four Equal Phases' },
            body: {
              hu: '4 másodperc belégzés, 4 másodperc benntartás, 4 másodperc kilégzés, 4 másodperc szünet.',
              en: 'Inhale 4 seconds, hold 4 seconds, exhale 4 seconds, pause empty for 4 seconds.',
            },
          },
          {
            heading: { hu: 'Autonóm egyensúly', en: 'Autonomic Balance' },
            body: {
              hu: 'Két percnyi dobozlégzés mérsékli a pulzust és javítja a prefrontális kontrollt.',
              en: 'Just two minutes lowers heart rate and restores prefrontal executive control.',
            },
          },
          {
            heading: { hu: 'Verseny előtti fókusz', en: 'Pre-Test Calm' },
            body: {
              hu: 'Használd szintfelmérők vagy gyorsasági játékok előtt.',
              en: 'Use it right before timed assessments or high-speed reaction tasks.',
            },
          },
        ],
        actionableBooster: {
          hu: 'Próbáld ki a 4-4-4-4 dobozlégzést 4 körön át!',
          en: 'Practice 4 cycles of 4-4-4-4 box breathing right now!',
        },
      },
      {
        id: 'str_2',
        durationMinutes: 3,
        title: {
          hu: 'Gátló kontroll és szünet gomb',
          en: 'Impulse Control & The Pause',
        },
        summary: {
          hu: 'A fél másodperces tudatos szünet megelőzi az automatikus félrekattintásokat.',
          en: 'A half-second deliberate pause prevents automatic Stroop and flanker errors.',
        },
        steps: [
          {
            heading: { hu: 'Inger és válasz között', en: 'Gap Between Stimulus & Action' },
            body: {
              hu: 'A gátló kontroll lehetővé teszi, hogy az első reflexet megállítsd és a szabályt kövesd.',
              en: 'Inhibitory control lets you suppress an automatic reflex in favor of the active rule.',
            },
          },
          {
            heading: { hu: 'Szabályváltási fegyelem', en: 'Rule-Check Habit' },
            body: {
              hu: 'A Színkavalkádban és Kvantumugrásban a pillanatnyi ellenőrzés többet ér a vak sietségnél.',
              en: 'In Color Craze and Quantum Leap, verifying the cue beats blind speed.',
            },
          },
          {
            heading: { hu: 'Mindennapi nyugalom', en: 'Everyday Self-Regulation' },
            body: {
              hu: 'Ez a készség a hétköznapi döntésekben és türelmesebb reakciókban is megtérül.',
              en: 'Stronger inhibition carries over into calmer decisions and everyday patience.',
            },
          },
        ],
        actionableBooster: {
          hu: 'Várj egy fél másodpercet, mielőtt válaszolsz egy nehéz helyzetben!',
          en: 'Take a half-second pause before reacting in a tense moment!',
        },
      },
    ],
    quiz: [
      {
        id: 'str_q1',
        question: {
          hu: 'Milyen tempót követ a dobozlégzés?',
          en: 'What cadence does box breathing follow?',
        },
        options: [
          {
            hu: '4s belégzés – 4s benntartás – 4s kilégzés – 4s szünet',
            en: '4s inhale – 4s hold – 4s exhale – 4s hold',
          },
          { hu: '1s kapkodó légzés', en: '1s rapid breaths' },
          {
            hu: 'Lélegzet-visszatartás 3 percig',
            en: 'Holding breath for 3 minutes',
          },
        ],
        correctIndex: 0,
        explanation: {
          hu: 'A négy egyenlő (4-4-4-4 másodperces) szakasz adja a „doboz” formát.',
          en: 'Four equal 4-second phases form the calming "box" rhythm.',
        },
      },
      {
        id: 'str_q2',
        question: {
          hu: 'Melyik kognitív funkció felel az automatikus, hibás válasz visszatartásáért?',
          en: 'Which cognitive function stops an automatic but incorrect impulse?',
        },
        options: [
          {
            hu: 'Gátló kontroll (inhibíció)',
            en: 'Inhibitory control',
          },
          { hu: 'Hallásélesség', en: 'Hearing acuity' },
          { hu: 'Ízlelés', en: 'Taste' },
        ],
        correctIndex: 0,
        explanation: {
          hu: 'A gátló kontroll (inhibíció) szűri ki a zavaró ingereket és impulzusokat.',
          en: 'Inhibitory control filters out irrelevant distractors and impulsive responses.',
        },
      },
    ],
  },
  {
    id: 'neuroplasticity',
    order: 10,
    icon: 'sparkles',
    color: '#B04A87',
    unlocked: true,
    title: { hu: 'Neuroplaszticitás', en: 'Neuroplasticity' },
    description: {
      hu: 'Hogyan alakulnak át az idegpályák gyakorlás hatására minden életkorban.',
      en: 'How neural pathways reorganize through deliberate practice at every age.',
    },
    lessons: [
      {
        id: 'neu_1',
        durationMinutes: 3,
        title: {
          hu: 'Használd vagy elveszíted',
          en: 'Use It or Lose It',
        },
        summary: {
          hu: 'Az agy élethosszig képes új szinaptikus kapcsolatokat erősíteni célzott gyakorlással.',
          en: 'The human brain remains plastic throughout life, strengthening active circuits.',
        },
        steps: [
          {
            heading: { hu: 'Hebb-féle szabály', en: "Hebb's Rule" },
            body: {
              hu: 'Az együtt aktiválódó idegsejtek közötti kapcsolat minden ismétléssel erősebbé válik.',
              en: 'Neurons that fire together wire together, making pathways faster and more reliable.',
            },
          },
          {
            heading: { hu: 'Élethosszig tartó plaszticitás', en: 'Lifelong Adaptation' },
            body: {
              hu: 'A felnőtt és idősebb agy is képes új készségek elsajátítására és kompenzálásra.',
              en: 'Adult and older brains retain the capacity to reorganize and learn new patterns.',
            },
          },
          {
            heading: { hu: 'Gyengébb területek edzése', en: 'Targeting Weakest Domains' },
            body: {
              hu: 'A BrainTrain ezért ad nagyobb súlyt a gyengébb domének fejlesztésének.',
              en: 'That is why BrainTrain gives extra training weight to your lowest-scoring domains.',
            },
          },
        ],
        actionableBooster: {
          hu: 'Próbálj ki ma egy olyan feladatot, amit ritkán gyakorolsz!',
          en: 'Try an exercise today from a domain you rarely practice!',
        },
      },
      {
        id: 'neu_2',
        durationMinutes: 3,
        title: {
          hu: 'Elosztott gyakorlás (Spacing Effect)',
          en: 'The Spacing Effect',
        },
        summary: {
          hu: 'A napi 10–15 perc rendszeres edzés tartósabb fejlődést hoz a ritka maratonoknál.',
          en: 'Daily 10–15 minute sessions produce far stronger gains than occasional cramming.',
        },
        steps: [
          {
            heading: { hu: 'Időközi konszolidáció', en: 'Consolidation Between Sessions' },
            body: {
              hu: 'Két edzés között az idegpályák pihennek és stabilizálódnak, így mélyebb a tanulás.',
              en: 'Rest and sleep between sessions allow structural synaptic changes to lock in.',
            },
          },
          {
            heading: { hu: 'Fáradás nélküli csúcsteljesítmény', en: 'High-Quality Reps' },
            body: {
              hu: 'Rövid ülésekben végig meg tudod őrizni a magas koncentrációt és pontosságot.',
              en: 'Short sessions keep focus sharp and avoid fatigue-driven sloppy habits.',
            },
          },
          {
            heading: { hu: 'Ciklusok ereje', en: 'Power of Cycles' },
            body: {
              hu: 'Minden befejezett ciklus újabb szintre emeli az alapvonalaidat.',
              en: 'Each completed cycle steadily compounds your baseline across all four domains.',
            },
          },
        ],
        actionableBooster: {
          hu: 'Törekedj inkább rövid, rendszeres napi edzésekre!',
          en: 'Aim for short, consistent daily sessions over rare marathons!',
        },
      },
    ],
    quiz: [
      {
        id: 'neu_q1',
        question: {
          hu: 'Mit jelent a Hebb-féle szabály röviden?',
          en: "What does Hebb's rule state in short?",
        },
        options: [
          {
            hu: 'Az együtt aktiválódó idegsejtek kapcsolata megerősödik',
            en: 'Neurons that fire together, wire together',
          },
          {
            hu: 'Az agy 20 évesen megáll a fejlődésben',
            en: 'Brain plasticity stops at age 20',
          },
          { hu: 'Csak az izmok fejlődnek', en: 'Only muscles adapt' },
        ],
        correctIndex: 0,
        explanation: {
          hu: 'Az egyidejű aktiváció növeli a szinaptikus kapcsolat hatékonyságát.',
          en: 'Repeated co-activation strengthens synaptic efficiency between neurons.',
        },
      },
      {
        id: 'neu_q2',
        question: {
          hu: 'Miért hatékonyabb az elosztott gyakorlás (napi 15 perc) a maratoni magolásnál?',
          en: 'Why does spaced practice beat cramming?',
        },
        options: [
          {
            hu: 'Időt ad az idegi kapcsolatok megerősödésének az edzések között',
            en: 'Gives synapses time to consolidate between sessions',
          },
          { hu: 'Kevesebb áramot fogyaszt', en: 'Uses less electricity' },
          { hu: 'Véletlenszerű', en: 'Pure luck' },
        ],
        correctIndex: 0,
        explanation: {
          hu: 'Az edzések közötti pihenő és alvás rögzíti az új idegi mintázatokat.',
          en: 'Gaps between sessions allow sleep and rest to consolidate newly formed pathways.',
        },
      },
    ],
  },
];
