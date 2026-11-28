import {
  wordMemoBoxGameDef,
  type WordMemoBoxParams,
} from '../../config/gameConfigs/wordMemoBox.ts';
import type { IExercisePlugin } from '../../engine/types.ts';
import { WordMemoBoxController } from './WordMemoBoxController.ts';

export const wordMemoBoxPlugin: IExercisePlugin<WordMemoBoxParams> = {
  meta: wordMemoBoxGameDef.meta,
  createInstance(config, locale, sound, options) {
    return new WordMemoBoxController(config, locale, sound, options);
  },
};

export * from './WordMemoBoxModel.ts';
export * from './WordMemoBoxView.ts';
export * from './WordMemoBoxController.ts';
