import {
  alphabetSoupGameDef,
  type AlphabetSoupParams,
} from '../../config/gameConfigs/alphabetSoup.ts';
import type { IExercisePlugin } from '../../engine/types.ts';
import { AlphabetSoupController } from './AlphabetSoupController.ts';

export const alphabetSoupPlugin: IExercisePlugin<AlphabetSoupParams> = {
  meta: alphabetSoupGameDef.meta,
  createInstance(config, locale, sound, options) {
    return new AlphabetSoupController(config, locale, sound, options);
  },
};

export * from './AlphabetSoupModel.ts';
export * from './AlphabetSoupView.ts';
export * from './AlphabetSoupController.ts';
