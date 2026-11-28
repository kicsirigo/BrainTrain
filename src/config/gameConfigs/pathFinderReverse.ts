import type { GameDefinition } from '../types.ts';
import { buildPathFinderLevels, type PathFinderParams } from './pathFinder.ts';

export const pathFinderReverseGameDef: GameDefinition<PathFinderParams> = {
  meta: {
    groupId: 22,
    id: 'PathFinderReverse',
    milestone: 'M3',
    title: { hu: 'Útvonalkereső Fordítva', en: 'Path Finder Reverse' },
    shortDescription: {
      hu: 'Idézd fel a látott útvonalat visszafelé!',
      en: 'Reproduce the spatial path in reverse order!',
    },
    fullDescription: {
      hu: 'Fordított sorrendű téri munkamemória-edzés a végrehajtó funkciók terhelésével.',
      en: 'Backward visuospatial span training taxing working memory manipulation.',
    },
    instructions: {
      hu: 'Figyeld meg a pontok közti útvonalat, majd az UTOLSÓ ponttól az ELSŐ felé haladva koppintsd vissza!',
      en: 'Watch the path connect across the dots, then tap the dots BACKWARDS from the last dot to the first!',
    },
    domainWeights: { 4: 70, 3: 30 },
    accessibility: {
      UsesColors: false,
      UsesArithmetic: false,
      UsesDictionary: false,
      UsesComprehensionFeature: false,
    },
    accuracyThresholds: [0.3, 0.9],
    assessmentOnly: false,
    workoutIds: { easy: 222, medium: 122, hard: 322 },
    totalLevels: 23,
    minD: 0,
    maxD: 22,
    multiplierSteps: [4, 5, 5],
    warmUpRounds: 1,
    unlocked: true,
  },
  levels: buildPathFinderLevels(true),
};
