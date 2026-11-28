import {
  quickSwitchGameDef,
  type QuickSwitchParams,
} from '../../config/gameConfigs/quickSwitch.ts';
import type { IExercisePlugin } from '../../engine/types.ts';
import { QuickSwitchController } from './QuickSwitchController.ts';

export const quickSwitchPlugin: IExercisePlugin<QuickSwitchParams> = {
  meta: quickSwitchGameDef.meta,
  createInstance(config, locale, sound, options) {
    return new QuickSwitchController(config, locale, sound, options);
  },
};

export * from './QuickSwitchModel.ts';
export * from './QuickSwitchView.ts';
export * from './QuickSwitchController.ts';
