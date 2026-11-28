import {
  missingLinkGameDef,
  type MissingLinkParams,
} from '../../config/gameConfigs/missingLink.ts';
import type { IExercisePlugin } from '../../engine/types.ts';
import { MissingLinkController } from './MissingLinkController.ts';

export const missingLinkPlugin: IExercisePlugin<MissingLinkParams> = {
  meta: missingLinkGameDef.meta,
  createInstance(config, locale, sound, options) {
    return new MissingLinkController(config, locale, sound, options);
  },
};

export * from './MissingLinkModel.ts';
export * from './MissingLinkView.ts';
export * from './MissingLinkController.ts';
