import type { StoryChapter, StorySceneType } from './types.ts';

const ACCENT_BY_SCENE: Record<StorySceneType, string> = {
  spark: '#F8C050',
  synapse: '#66BBD8',
  prism: '#79E0D6',
  compass: '#9275DF',
  lattice: '#4CA6C8',
  horizon: '#5AC4BA',
  constellation: '#B04A87',
  aurora: '#96BD62',
};

interface RawStorySeed {
  chapter: number;
  unlockBrainLevel: number;
  unlockCycle: number;
  sceneType: StorySceneType;
  titleHu: string;
  titleEn: string;
  captionHu: string;
  captionEn: string;
  narrativeHu: string;
  narrativeEn: string;
}

const RAW_CHAPTERS: readonly RawStorySeed[] = [
  {
    chapter: 1,
    unlockBrainLevel: 0,
    unlockCycle: 0,
    sceneType: 'spark',
    titleHu: 'Az első szikra',
    titleEn: 'The First Spark',
    captionHu: 'Minden gondolat egy apró fényjellel kezdődik.',
    captionEn: 'Every thought begins with a single spark.',
    narrativeHu:
      'Elindultál a kognitív felfedezőúton. Az első apró szikra felébreszti az alvó idegpályákat.',
    narrativeEn:
      'Your cognitive journey begins. A single bright spark awakens dormant neural pathways.',
  },
  {
    chapter: 2,
    unlockBrainLevel: 1,
    unlockCycle: 1,
    sceneType: 'synapse',
    titleHu: 'Első kapcsolatok',
    titleEn: 'First Connections',
    captionHu: 'Az új idegpályák máris keresik egymást.',
    captionEn: 'New neural pathways are already reaching out.',
    narrativeHu:
      'Az 1. ciklus teljesítésével az első szinaptikus hidak összekapcsolódtak a hálózaton belül.',
    narrativeEn:
      'With Cycle 1 complete, your first synaptic bridges link together across the network.',
  },
  {
    chapter: 3,
    unlockBrainLevel: 2,
    unlockCycle: 2,
    sceneType: 'compass',
    titleHu: 'A figyelem iránytűje',
    titleEn: 'Compass of Attention',
    captionHu: 'Megtanulod kiszűrni a zajt a lényegből.',
    captionEn: 'Learning to filter signal from surrounding noise.',
    narrativeHu:
      'A belső iránytű segít megtartani az irányt a zavaró ingerek között is.',
    narrativeEn:
      'An inner compass emerges, guiding your focus cleanly past distracting noise.',
  },
  {
    chapter: 4,
    unlockBrainLevel: 3,
    unlockCycle: 3,
    sceneType: 'prism',
    titleHu: 'Színek és formák',
    titleEn: 'Colors & Forms',
    captionHu: 'A vizuális felismerés gyorsul és élesedik.',
    captionEn: 'Visual recognition grows sharper and faster.',
    narrativeHu:
      'A mintázatok élesebben rajzolódnak ki, a színek és alakzatok gyorsan értelmet nyernek.',
    narrativeEn:
      'Shapes and colors separate cleanly through the prism of faster visual recognition.',
  },
  {
    chapter: 5,
    unlockBrainLevel: 4,
    unlockCycle: 4,
    sceneType: 'lattice',
    titleHu: 'Munkamemória-háló',
    titleEn: 'Working Memory Lattice',
    captionHu: 'Több szálat tartasz kézben egyszerre.',
    captionEn: 'Holding multiple threads effortlessly in mind.',
    narrativeHu:
      'A munkamemória finom kristályrácsa egyszerre több adatot képes stabilan megtartani.',
    narrativeEn:
      'A structured lattice forms in working memory, holding multiple threads steady at once.',
  },
  {
    chapter: 6,
    unlockBrainLevel: 5,
    unlockCycle: 5,
    sceneType: 'horizon',
    titleHu: 'Térbeli látóhatár',
    titleEn: 'Spatial Horizon',
    captionHu: 'Az útvonalak és forgatások egyre tisztábbak.',
    captionEn: 'Paths and mental rotations become crystal clear.',
    narrativeHu:
      'A téri képzeleted kitágul: könnyebben látod át a forgatott formákat és útvonalakat.',
    narrativeEn:
      'Your spatial horizon widens, making rotated grids and paths effortless to track.',
  },
  {
    chapter: 7,
    unlockBrainLevel: 6,
    unlockCycle: 6,
    sceneType: 'synapse',
    titleHu: 'Gyorsuló jelátvitel',
    titleEn: 'Faster Transmission',
    captionHu: 'A reakcióidőd mérhetően rövidül.',
    captionEn: 'Your reaction speed steadily sharpens.',
    narrativeHu:
      'Az ismételt gyakorlás szigeteli a pályákat, így a döntéseid gyorsabbá és biztosabbá válnak.',
    narrativeEn:
      'Repeated training strengthens myelination, carrying signals faster with fewer slips.',
  },
  {
    chapter: 8,
    unlockBrainLevel: 7,
    unlockCycle: 7,
    sceneType: 'prism',
    titleHu: 'Logikai prizma',
    titleEn: 'Prism of Logic',
    captionHu: 'A rejtett összefüggések feltárulnak.',
    captionEn: 'Hidden logical patterns emerge into view.',
    narrativeHu:
      'A szabályok és összefüggések átlátható rendszerré állnak össze a gondolkodásodban.',
    narrativeEn:
      'Underlying rules and transformations snap into view through clearer deduction.',
  },
  {
    chapter: 9,
    unlockBrainLevel: 8,
    unlockCycle: 8,
    sceneType: 'compass',
    titleHu: 'Belső egyensúly',
    titleEn: 'Inner Balance',
    captionHu: 'A gátló kontroll megőrzi a nyugalmadat.',
    captionEn: 'Inhibitory control keeps you steady under pressure.',
    narrativeHu:
      'Nyomás alatt is meg tudsz állni egy pillanatra, hogy a pontos választ válaszd.',
    narrativeEn:
      'Even under time pressure, you pause impulsivity and choose the accurate response.',
  },
  {
    chapter: 10,
    unlockBrainLevel: 9,
    unlockCycle: 9,
    sceneType: 'constellation',
    titleHu: 'Első csillagkép',
    titleEn: 'First Constellation',
    captionHu: 'A négy kognitív domén összhangba rendeződik.',
    captionEn: 'All four cognitive domains align into harmony.',
    narrativeHu:
      'Sebesség, következtetés, figyelem és memória együtt alkotják az első fénylő csillagképedet.',
    narrativeEn:
      'Speed, reasoning, attention, and memory align into your first glowing constellation.',
  },
  {
    chapter: 11,
    unlockBrainLevel: 10,
    unlockCycle: 10,
    sceneType: 'aurora',
    titleHu: 'Kettős szinkron',
    titleEn: 'Dual Synchrony',
    captionHu: 'Két csatornán figyelsz egyszerre, zavartalanul.',
    captionEn: 'Tracking dual streams without losing your beat.',
    narrativeHu:
      'A látott és hallott ingerek párhuzamos követése gördülékeny ritmusba kerül.',
    narrativeEn:
      'Visual and auditory streams synchronize smoothly without overloading your focus.',
  },
  {
    chapter: 12,
    unlockBrainLevel: 10,
    unlockCycle: 11,
    sceneType: 'lattice',
    titleHu: 'Mélyebb rétegek',
    titleEn: 'Deeper Layers',
    captionHu: 'A komplex munkamemória új szintekre lép.',
    captionEn: 'Complex working memory reaches deeper capacity.',
    narrativeHu:
      'Már a fordított sorrendű és többlépéses emlékezeti feladatok sem okoznak zavart.',
    narrativeEn:
      'Reverse spans and multi-step memory updates feel structured and dependable.',
  },
  {
    chapter: 13,
    unlockBrainLevel: 11,
    unlockCycle: 12,
    sceneType: 'spark',
    titleHu: 'Szavak áramlása',
    titleEn: 'Stream of Words',
    captionHu: 'A verbális gyorsaság természetes ritmusra talál.',
    captionEn: 'Verbal fluency finds an effortless rhythm.',
    narrativeHu:
      'A szavak és betűminták gyorsabban összeállnak, gazdagítva a nyelvi rugalmasságot.',
    narrativeEn:
      'Letters and words assemble smoothly as verbal fluency gains momentum.',
  },
  {
    chapter: 14,
    unlockBrainLevel: 11,
    unlockCycle: 13,
    sceneType: 'horizon',
    titleHu: 'Tiszta perspektíva',
    titleEn: 'Clear Perspective',
    captionHu: 'A mentális térkép magabiztosan rajzolódik ki.',
    captionEn: 'Your mental map unfolds with confidence.',
    narrativeHu:
      'A téri viszonyok és az összetett ábrák egyetlen pillantással átláthatóvá válnak.',
    narrativeEn:
      'Complex spatial relationships unfold into a clear and navigable mental map.',
  },
  {
    chapter: 15,
    unlockBrainLevel: 12,
    unlockCycle: 14,
    sceneType: 'prism',
    titleHu: 'Számok tánca',
    titleEn: 'Dance of Numbers',
    captionHu: 'A számolási láncok gördülékennyé válnak.',
    captionEn: 'Arithmetic chains flow with quiet precision.',
    narrativeHu:
      'A fejszámolási lépések és képletek természetes eleganciával követik egymást.',
    narrativeEn:
      'Mental arithmetic chains and numeric combinations flow with quiet precision.',
  },
  {
    chapter: 16,
    unlockBrainLevel: 12,
    unlockCycle: 15,
    sceneType: 'synapse',
    titleHu: 'Sűrűsödő hálózat',
    titleEn: 'Dense Network',
    captionHu: 'A napi szokás erősebbé teszi a szinapszisokat.',
    captionEn: 'Daily consistency strengthens every synapse.',
    narrativeHu:
      'Tizenöt ciklus kitartása sűrű, ellenálló kapcsolathálót hozott létre.',
    narrativeEn:
      'Fifteen cycles of persistence have woven a dense, resilient neural network.',
  },
  {
    chapter: 17,
    unlockBrainLevel: 13,
    unlockCycle: 16,
    sceneType: 'compass',
    titleHu: 'Zavarmentes fókusz',
    titleEn: 'Unshaken Focus',
    captionHu: 'A megtévesztő ingerek már nem térítenek el.',
    captionEn: 'Incongruent distractions no longer pull you off course.',
    narrativeHu:
      'Az ellentétes jelzések és tagadások közepette is sziklaszilárd marad a koncentrációd.',
    narrativeEn:
      'Your concentration holds steady amid Stroop interference and negated cues.',
  },
  {
    chapter: 18,
    unlockBrainLevel: 13,
    unlockCycle: 17,
    sceneType: 'constellation',
    titleHu: 'Rendszeres lendület',
    titleEn: 'Steady Momentum',
    captionHu: 'A kitartás átalakítja a gondolkodási tempót.',
    captionEn: 'Persistence transforms your cognitive pace.',
    narrativeHu:
      'A napi edzés már nem erőfeszítés, hanem természetes szellemi lendület.',
    narrativeEn:
      'Daily brain training shifts from effort into steady cognitive momentum.',
  },
  {
    chapter: 19,
    unlockBrainLevel: 14,
    unlockCycle: 18,
    sceneType: 'aurora',
    titleHu: 'Rugalmas váltás',
    titleEn: 'Agile Switching',
    captionHu: 'Szabályok között könnyedén váltasz.',
    captionEn: 'Shifting fluidly across changing rules.',
    narrativeHu:
      'A gyors szabályváltásoknál az elméd azonnal átáll anélkül, hogy elveszítené a ritmust.',
    narrativeEn:
      'Your mind shifts effortlessly across changing rules without dropping a beat.',
  },
  {
    chapter: 20,
    unlockBrainLevel: 14,
    unlockCycle: 20,
    sceneType: 'lattice',
    titleHu: 'Többszintes felidézés',
    titleEn: 'Multi-Layer Recall',
    captionHu: 'A részletek és minták hosszabb távon is megmaradnak.',
    captionEn: 'Details and patterns stay sharp across delays.',
    narrativeHu:
      'Az epizodikus emlékek és késleltetett felidézések tiszták és megbízhatók maradnak.',
    narrativeEn:
      'Episodic details and delayed cues remain crisp and accessible over hours.',
  },
  {
    chapter: 21,
    unlockBrainLevel: 15,
    unlockCycle: 21,
    sceneType: 'horizon',
    titleHu: 'Távoli horizont',
    titleEn: 'Distant Horizon',
    captionHu: 'Messzebbre látsz a problémák szerkezetében.',
    captionEn: 'Seeing deeper into the structure of every puzzle.',
    narrativeHu:
      'A részletek mögött hamarabb felismered a teljes szerkezetet és megoldási utat.',
    narrativeEn:
      'Beyond surface details, you anticipate the underlying structure of each challenge.',
  },
  {
    chapter: 22,
    unlockBrainLevel: 15,
    unlockCycle: 23,
    sceneType: 'spark',
    titleHu: 'Villámreflex',
    titleEn: 'Lightning Reflex',
    captionHu: 'A gyors döntések pontosak maradnak.',
    captionEn: 'Split-second decisions remain remarkably accurate.',
    narrativeHu:
      'A nagy sebesség és a precizitás többé nem zárják ki egymást.',
    narrativeEn:
      'High speed and fine accuracy now reinforce one another seamlessly.',
  },
  {
    chapter: 23,
    unlockBrainLevel: 16,
    unlockCycle: 24,
    sceneType: 'prism',
    titleHu: 'Mesteri következtetés',
    titleEn: 'Master Deduction',
    captionHu: 'A többváltozós szabályokat azonnal átlátod.',
    captionEn: 'Multi-rule matrices reveal their logic at a glance.',
    narrativeHu:
      'Az összetett logikai mátrixok is világos mintázattá állnak össze.',
    narrativeEn:
      'Multi-rule logical matrices unveil their hidden symmetries at a glance.',
  },
  {
    chapter: 24,
    unlockBrainLevel: 16,
    unlockCycle: 26,
    sceneType: 'synapse',
    titleHu: 'Összekapcsolt tudás',
    titleEn: 'Connected Mastery',
    captionHu: 'Az elme gyorsasága és pontossága egyensúlyban van.',
    captionEn: 'Speed and accuracy move together in balance.',
    narrativeHu:
      'Az agyi hálózatok összehangolt működése minden területen érezhető.',
    narrativeEn:
      'Coordinated neural networks elevate performance across every cognitive task.',
  },
  {
    chapter: 25,
    unlockBrainLevel: 17,
    unlockCycle: 27,
    sceneType: 'compass',
    titleHu: 'Belső iránytű',
    titleEn: 'Inner Guidance',
    captionHu: 'Ösztönösen érzed a helyes megoldási stratégiát.',
    captionEn: 'Intuitively selecting the sharpest strategy.',
    narrativeHu:
      'A felhalmozott tapasztalat gyors stratégiai tisztánlátássá érett.',
    narrativeEn:
      'Accumulated practice matures into rapid, intuitive strategic clarity.',
  },
  {
    chapter: 26,
    unlockBrainLevel: 17,
    unlockCycle: 29,
    sceneType: 'constellation',
    titleHu: 'Fényes csillagösvény',
    titleEn: 'Luminous Starpath',
    captionHu: 'Már több mint két tucat cikluson vagy túl.',
    captionEn: 'Over two dozen training cycles behind you.',
    narrativeHu:
      'Minden egyes ciklus egy újabb fénypontot helyezett el a saját csillagtérképeden.',
    narrativeEn:
      'Each completed cycle has placed another bright star along your cognitive map.',
  },
  {
    chapter: 27,
    unlockBrainLevel: 18,
    unlockCycle: 30,
    sceneType: 'aurora',
    titleHu: 'Északi fény az elmében',
    titleEn: 'Aurora of Mind',
    captionHu: 'A magasabb N-back szintek is természetesnek hatnak.',
    captionEn: 'Even high N-back streams feel natural.',
    narrativeHu:
      'A folyamatos munkamemória-terhelésben is nyugodt, áramló figyelmet tartasz.',
    narrativeEn:
      'Even deep N-back streams glow with calm, effortless flow.',
  },
  {
    chapter: 28,
    unlockBrainLevel: 18,
    unlockCycle: 33,
    sceneType: 'lattice',
    titleHu: 'Kristálytiszta szerkezet',
    titleEn: 'Crystal Structure',
    captionHu: 'A munkamemória terhelés alatt is stabil marad.',
    captionEn: 'Working memory holds firm under heavy load.',
    narrativeHu:
      'Az információk elrendezése szilárd és tiszta marad még a legnehezebb szinteken is.',
    narrativeEn:
      'Information stays organized like crystal even at peak cognitive load.',
  },
  {
    chapter: 29,
    unlockBrainLevel: 18,
    unlockCycle: 36,
    sceneType: 'horizon',
    titleHu: 'Végtelen tér',
    titleEn: 'Boundless Space',
    captionHu: 'Térbeli forgatás és útvonalak határok nélkül.',
    captionEn: 'Spatial rotation and recall without limits.',
    narrativeHu:
      'A mozgó pontok és elfordított rácsok természetes könnyedséggel követhetők.',
    narrativeEn:
      'Moving spatial paths and rotating matrices unfold without boundaries.',
  },
  {
    chapter: 30,
    unlockBrainLevel: 19,
    unlockCycle: 40,
    sceneType: 'prism',
    titleHu: 'Tökéletes szimmetria',
    titleEn: 'Perfect Symmetry',
    captionHu: 'Az analitikus és vizuális gondolkodás összeér.',
    captionEn: 'Analytical and visual reasoning unite.',
    narrativeHu:
      'Negyven ciklus után a logika és az intuíció harmonikus egységben dolgozik.',
    narrativeEn:
      'After forty cycles, analytical logic and visual intuition work as one.',
  },
  {
    chapter: 31,
    unlockBrainLevel: 19,
    unlockCycle: 43,
    sceneType: 'synapse',
    titleHu: 'Aranykor',
    titleEn: 'Golden Circuit',
    captionHu: 'A neuroplaszticitás hosszú távú gyümölcsei.',
    captionEn: 'The lasting harvest of neuroplasticity.',
    narrativeHu:
      'A kitartó napi tréning tartós kognitív frissességben és magabiztosságban mutatkozik meg.',
    narrativeEn:
      'Consistent daily practice bears lasting fruit in clarity and resilience.',
  },
  {
    chapter: 32,
    unlockBrainLevel: 19,
    unlockCycle: 46,
    sceneType: 'constellation',
    titleHu: 'A csúcs közelében',
    titleEn: 'Near the Summit',
    captionHu: 'Minden doménben magabiztos teljesítményt nyújtasz.',
    captionEn: 'Confident performance across every cognitive domain.',
    narrativeHu:
      'Már csak néhány lépés választ el a maximális Agyszint elérésétől.',
    narrativeEn:
      'Only a few steps remain before reaching the highest Brain Level.',
  },
  {
    chapter: 33,
    unlockBrainLevel: 19,
    unlockCycle: 49,
    sceneType: 'aurora',
    titleHu: 'Határtalan figyelem',
    titleEn: 'Limitless Attention',
    captionHu: 'Elérted a legmagasabb agyszint küszöbét.',
    captionEn: 'Standing at the threshold of the highest Brain Level.',
    narrativeHu:
      'A 20. Agyszint küszöbén az elméd edzettsége és figyelmi élessége ragyogóan kiteljesedik.',
    narrativeEn:
      'At the threshold of Brain Level 20, your focus and mental agility shine brightest.',
  },
  {
    chapter: 34,
    unlockBrainLevel: 20,
    unlockCycle: 50,
    sceneType: 'constellation',
    titleHu: 'Az Éber Elme Koronája',
    titleEn: 'Crown of the Mindful Brain',
    captionHu: '20. Agyszint teljesítve — az utazás és a fejlődés örök.',
    captionEn: 'Brain Level 20 achieved — mastery is an ongoing journey.',
    narrativeHu:
      'Gratulálunk! Elérted az utazás csúcspontját, de az elme karbantartása minden új nappal tovább él.',
    narrativeEn:
      'Congratulations! You reached the summit of the journey — and cognitive growth continues every day.',
  },
];

export const STORY_CHAPTERS: StoryChapter[] = RAW_CHAPTERS.map((seed) => ({
  chapter: seed.chapter,
  unlockBrainLevel: seed.unlockBrainLevel,
  unlockCycle: seed.unlockCycle,
  sceneType: seed.sceneType,
  accentColor: ACCENT_BY_SCENE[seed.sceneType],
  title: { hu: seed.titleHu, en: seed.titleEn },
  caption: { hu: seed.captionHu, en: seed.captionEn },
  narrative: { hu: seed.narrativeHu, en: seed.narrativeEn },
}));
