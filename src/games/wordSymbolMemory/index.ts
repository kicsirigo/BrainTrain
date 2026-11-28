import {
  wordSymbolMemoryGameDef,
  type WordSymbolMemoryParams,
} from '../../config/gameConfigs/wordSymbolMemory.ts';
import type { IExercisePlugin } from '../../engine/types.ts';
import { WordSymbolMemoryController } from './WordSymbolMemoryController.ts';

export const wordSymbolMemoryPlugin: IExercisePlugin<WordSymbolMemoryParams> = {
  meta: wordSymbolMemoryGameDef.meta,
  createInstance(config, locale, sound, options) {
    return new WordSymbolMemoryController(config, locale, sound, options);
  },
};

export * from './WordSymbolMemoryModel.ts';
export * from './WordSymbolMemoryView.ts';
export * from './WordSymbolMemoryController.ts';
