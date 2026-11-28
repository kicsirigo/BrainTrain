import {
  chainReactionGameDef,
  type ChainReactionParams,
} from '../../config/gameConfigs/chainReaction.ts';
import type { IExercisePlugin } from '../../engine/types.ts';
import { ChainReactionController } from './ChainReactionController.ts';

export * from './ChainReactionModel.ts';
export * from './ChainReactionView.ts';
export * from './ChainReactionController.ts';

export const chainReactionPlugin: IExercisePlugin<ChainReactionParams> = {
  meta: chainReactionGameDef.meta,
  createInstance(config, locale, sound, options) {
    return new ChainReactionController(config, locale, sound, options);
  },
};
