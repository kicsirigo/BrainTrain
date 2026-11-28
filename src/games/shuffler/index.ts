import {
  shufflerGameDef,
  type ShufflerParams,
} from '../../config/gameConfigs/shuffler.ts';
import type { IExercisePlugin } from '../../engine/types.ts';
import { ShufflerController } from './ShufflerController.ts';

export const shufflerPlugin: IExercisePlugin<ShufflerParams> = {
  meta: shufflerGameDef.meta,
  createInstance(config, locale, sound, options) {
    return new ShufflerController(config, locale, sound, options);
  },
};

export * from './ShufflerModel.ts';
export * from './ShufflerView.ts';
export * from './ShufflerController.ts';
