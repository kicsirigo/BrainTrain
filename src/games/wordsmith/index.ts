import {
  wordsmithGameDef,
  type WordsmithParams,
} from '../../config/gameConfigs/wordsmith.ts';
import type { IExercisePlugin } from '../../engine/types.ts';
import { WordsmithController } from './WordsmithController.ts';

export const wordsmithPlugin: IExercisePlugin<WordsmithParams> = {
  meta: wordsmithGameDef.meta,
  createInstance(config, locale, sound, options) {
    return new WordsmithController(config, locale, sound, options);
  },
};

export * from './WordsmithModel.ts';
export * from './WordsmithView.ts';
export * from './WordsmithController.ts';
