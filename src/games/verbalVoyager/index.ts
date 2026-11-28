import {
  verbalVoyagerGameDef,
  type VerbalVoyagerParams,
} from '../../config/gameConfigs/verbalVoyager.ts';
import type { IExercisePlugin } from '../../engine/types.ts';
import { VerbalVoyagerController } from './VerbalVoyagerController.ts';

export const verbalVoyagerPlugin: IExercisePlugin<VerbalVoyagerParams> = {
  meta: verbalVoyagerGameDef.meta,
  createInstance(config, locale, sound, options) {
    return new VerbalVoyagerController(config, locale, sound, options);
  },
};

export * from './VerbalVoyagerModel.ts';
export * from './VerbalVoyagerView.ts';
export * from './VerbalVoyagerController.ts';
