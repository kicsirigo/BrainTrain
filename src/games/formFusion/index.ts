import {
  formFusionGameDef,
  type FormFusionParams,
} from '../../config/gameConfigs/formFusion.ts';
import type { IExercisePlugin } from '../../engine/types.ts';
import { FormFusionController } from './FormFusionController.ts';

export const formFusionPlugin: IExercisePlugin<FormFusionParams> = {
  meta: formFusionGameDef.meta,
  createInstance(config, locale, sound, options) {
    return new FormFusionController(config, locale, sound, options);
  },
};

export * from './FormFusionModel.ts';
export * from './FormFusionView.ts';
export * from './FormFusionController.ts';
