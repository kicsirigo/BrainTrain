import {
  memoflowGameDef,
  type MemoflowParams,
} from '../../config/gameConfigs/memoflow.ts';
import type { IExercisePlugin } from '../../engine/types.ts';
import { MemoflowController } from './MemoflowController.ts';

export * from './MemoflowModel.ts';
export * from './MemoflowView.ts';
export * from './MemoflowController.ts';

export const memoflowPlugin: IExercisePlugin<MemoflowParams> = {
  meta: memoflowGameDef.meta,
  createInstance(config, locale, sound, options) {
    return new MemoflowController(config, locale, sound, options);
  },
};
