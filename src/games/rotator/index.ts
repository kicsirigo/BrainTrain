import {
  rotatorGameDef,
  type RotatorParams,
} from '../../config/gameConfigs/rotator.ts';
import type { IExercisePlugin } from '../../engine/types.ts';
import { RotatorController } from './RotatorController.ts';

export const rotatorPlugin: IExercisePlugin<RotatorParams> = {
  meta: rotatorGameDef.meta,
  createInstance(config, locale, sound, options) {
    return new RotatorController(config, locale, sound, options);
  },
};

export * from './RotatorModel.ts';
export * from './RotatorView.ts';
export * from './RotatorController.ts';
