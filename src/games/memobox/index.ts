import {
  memoboxGameDef,
  type MemoboxParams,
} from '../../config/gameConfigs/memobox.ts';
import type { IExercisePlugin } from '../../engine/types.ts';
import { MemoboxController } from './MemoboxController.ts';

export const memoboxPlugin: IExercisePlugin<MemoboxParams> = {
  meta: memoboxGameDef.meta,
  createInstance(config, locale, sound, options) {
    return new MemoboxController(config, locale, sound, options);
  },
};

export * from './MemoboxModel.ts';
export * from './MemoboxView.ts';
export * from './MemoboxController.ts';
