import {
  mathBlitzGameDef,
  type MathBlitzParams,
} from '../../config/gameConfigs/mathBlitz.ts';
import type { IExercisePlugin } from '../../engine/types.ts';
import { MathBlitzController } from './MathBlitzController.ts';

export * from './MathBlitzModel.ts';
export * from './MathBlitzView.ts';
export * from './MathBlitzController.ts';

export const mathBlitzPlugin: IExercisePlugin<MathBlitzParams> = {
  meta: mathBlitzGameDef.meta,
  createInstance(config, locale, sound, options) {
    return new MathBlitzController(config, locale, sound, options);
  },
};
