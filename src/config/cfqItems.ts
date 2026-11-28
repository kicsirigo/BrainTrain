import type { BilingualText, CfqItem, CfqSubscaleMeta } from './types.ts';

export const CFQ_SUBSCALES: CfqSubscaleMeta[] = [
  {
    id: 101,
    color: '#B04A87',
    name: { hu: 'Feledékenység', en: 'Forgetfulness' },
    description: {
      hu: 'Tendencia a szándékok, nevek és mindennapi teendők elfelejtésére.',
      en: 'Tendency to let go from mind something known or planned.',
    },
  },
  {
    id: 102,
    color: '#96BD62',
    name: { hu: 'Elterelhetőség', en: 'Distractibility' },
    description: {
      hu: 'A figyelem elkalandozása és a környezeti jelek figyelmen kívül hagyása.',
      en: 'Lapses in focused attention, primarily in perception and social interaction.',
    },
  },
  {
    id: 103,
    color: '#E36959',
    name: { hu: 'Hibázási hajlam', en: 'False Triggering' },
    description: {
      hu: 'Szándék és cselekvés szétcsúszása, téves mozdulatok és botlások.',
      en: 'Interrupted processing of sequences of cognitive and motor actions.',
    },
  },
];

export const CFQ_LIKERT_OPTIONS: Array<{
  value: 0 | 1 | 2 | 3 | 4;
  label: BilingualText;
}> = [
  { value: 0, label: { hu: 'Soha', en: 'Never' } },
  { value: 1, label: { hu: 'Nagyon ritkán', en: 'Very rarely' } },
  { value: 2, label: { hu: 'Néha', en: 'Occasionally' } },
  { value: 3, label: { hu: 'Gyakran', en: 'Quite often' } },
  { value: 4, label: { hu: 'Nagyon gyakran', en: 'Very often' } },
];

export const CFQ_ITEMS: CfqItem[] = [
  {
    id: 10001,
    subscaleId: 102,
    text: {
      hu: 'Olvasás közben észreveszed, hogy elkalandoztál, és újra el kell olvasnod a szöveget?',
      en: "Do you read something and find you haven't been thinking about it and must read it again?",
    },
  },
  {
    id: 10002,
    subscaleId: 101,
    text: {
      hu: 'Elfelejted, miért mentél át a lakás egyik helyiségéből a másikba?',
      en: 'Do you find you forget why you went from one part of the house to the other?',
    },
  },
  {
    id: 10003,
    subscaleId: 102,
    text: {
      hu: 'Nem veszed észre az útjelző táblákat vagy feliratokat út közben?',
      en: 'Do you fail to notice signposts on the road?',
    },
  },
  {
    id: 10004,
    subscaleId: 102,
    text: {
      hu: 'Összekevered a jobb és bal irányt, amikor útbaigazítást adsz?',
      en: 'Do you find you confuse right and left when giving directions?',
    },
  },
  {
    id: 10005,
    subscaleId: 103,
    text: {
      hu: 'Nekimész másoknak vagy tárgyaknak figyelmetlenségből?',
      en: 'Do you bump into people?',
    },
  },
  {
    id: 10006,
    subscaleId: 101,
    text: {
      hu: 'Elfelejted, hogy lekapcsoltad-e a villanyt, elzártad-e a tűzhelyet vagy bezártad-e az ajtót?',
      en: "Do you find you forget whether you've turned off a light or a fire or locked the door?",
    },
  },
  {
    id: 10007,
    subscaleId: 101,
    text: {
      hu: 'Nem figyelsz eléggé az emberek nevére bemutatkozáskor, és azonnal elfelejted?',
      en: "Do you fail to listen to people's names when you are meeting them?",
    },
  },
  {
    id: 10008,
    subscaleId: 103,
    text: {
      hu: 'Mondasz valamit, majd utólag döbbensz rá, hogy félreérthető vagy bántó lehetett?',
      en: 'Do you say something and realize afterwards that it might be taken as insulting?',
    },
  },
  {
    id: 10009,
    subscaleId: 102,
    text: {
      hu: 'Nem hallod meg, ha hozzád szólnak, miközben valami mással vagy elfoglalva?',
      en: 'Do you fail to hear people speaking to you when you are doing something else?',
    },
  },
  {
    id: 10010,
    subscaleId: 103,
    text: {
      hu: 'Elveszíted a türelmedet, amit később megbánsz?',
      en: 'Do you lose your temper and regret it?',
    },
  },
  {
    id: 10011,
    subscaleId: 102,
    text: {
      hu: 'Napokig válaszolatlanul hagysz fontos leveleket vagy üzeneteket?',
      en: 'Do you leave important letters or messages unanswered for days?',
    },
  },
  {
    id: 10012,
    subscaleId: 103,
    text: {
      hu: 'Elbizonytalanodsz, merre kell fordulni egy jól ismert, de ritkán használt útvonalon?',
      en: 'Do you find you forget which way to turn on a road you know well but rarely use?',
    },
  },
  {
    id: 10013,
    subscaleId: 102,
    text: {
      hu: 'Nem találod meg a keresett terméket a boltban, pedig ott van a polcon előtted?',
      en: "Do you fail to see what you want in a supermarket (although it's there)?",
    },
  },
  {
    id: 10014,
    subscaleId: 102,
    text: {
      hu: 'Hirtelen elbizonytalanodsz, hogy helyesen használtál-e egy hétköznapi szót?',
      en: "Do you find yourself suddenly wondering whether you've used a word correctly?",
    },
  },
  {
    id: 10015,
    subscaleId: 102,
    text: {
      hu: 'Nehezedre esik döntést hozni apróbb hétköznapi helyzetekben?',
      en: 'Do you have trouble making up your mind?',
    },
  },
  {
    id: 10016,
    subscaleId: 101,
    text: {
      hu: 'Elfelejtesz megbeszélt találkozókat vagy időpontokat?',
      en: 'Do you find you forget appointments?',
    },
  },
  {
    id: 10017,
    subscaleId: 101,
    text: {
      hu: 'Elfelejted, hová tettél le egy könyvet, kulcsot vagy más használati tárgyat?',
      en: 'Do you forget where you put something like a newspaper or a book?',
    },
  },
  {
    id: 10018,
    subscaleId: 103,
    text: {
      hu: 'Véletlenül azt dobod ki, amire szükséged van, és megtartod a szemetet?',
      en: 'Do you find you accidentally throw away the thing you want and keep what you meant to throw away?',
    },
  },
  {
    id: 10019,
    subscaleId: 102,
    text: {
      hu: 'Álmodozol vagy elkalandozol, amikor éppen figyelned kellene valakire?',
      en: 'Do you daydream when you ought to be listening to something?',
    },
  },
  {
    id: 10020,
    subscaleId: 101,
    text: {
      hu: 'Nehezen jutnak eszedbe ismerősök vagy kollégák nevei?',
      en: "Do you find you forget people's names?",
    },
  },
  {
    id: 10021,
    subscaleId: 101,
    text: {
      hu: 'Belekezdesz otthon egy feladatba, majd akaratlanul valami egészen másba fogsz bele?',
      en: 'Do you start doing one thing at home and get distracted into doing something else (unintentionally)?',
    },
  },
  {
    id: 10022,
    subscaleId: 101,
    text: {
      hu: 'Érzed, hogy valami a „nyelved hegyén van”, mégsem tudod felidézni?',
      en: 'Do you find you can\'t quite remember something although it\'s "on the tip of your tongue"?',
    },
  },
  {
    id: 10023,
    subscaleId: 103,
    text: {
      hu: 'A boltba érve elfelejted, mit is akartál valójában megvenni?',
      en: 'Do you find you forget what you came to the shops to buy?',
    },
  },
  {
    id: 10024,
    subscaleId: 103,
    text: {
      hu: 'Kiejtesz dolgokat a kezedből?',
      en: 'Do you drop things?',
    },
  },
  {
    id: 10025,
    subscaleId: 103,
    text: {
      hu: 'Elakad a szavad, és hirtelen nem jut eszedbe, mit mondj egy beszélgetésben?',
      en: "Do you find you can't think of anything to say?",
    },
  },
];
