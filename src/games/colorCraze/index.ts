import {
  colorCrazeGameDef,
  type ColorCrazeParams,
} from '../../config/gameConfigs/colorCraze.ts';
import type { IExercisePlugin } from '../../engine/types.ts';
import { ColorCrazeController } from './ColorCrazeController.ts';

export const colorCrazePlugin: IExercisePlugin<ColorCrazeParams> = {
  meta: colorCrazeGameDef.meta,
  createInstance(config, locale, sound, options) {
    return new ColorCrazeController(config, locale, sound, options);
  },
};

export * from './ColorCrazeModel.ts';
export * from './ColorCrazeView.ts';
export * from './ColorCrazeController.ts';
