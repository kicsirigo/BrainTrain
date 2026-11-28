import {
  paritaGameDef,
  type ParitaParams,
} from '../../config/gameConfigs/parita.ts';
import type { IExercisePlugin } from '../../engine/types.ts';
import { ParitaController } from './ParitaController.ts';

export * from './ParitaModel.ts';
export * from './ParitaView.ts';
export * from './ParitaController.ts';

export const paritaPlugin: IExercisePlugin<ParitaParams> = {
  meta: paritaGameDef.meta,
  createInstance(config, locale, sound, options) {
    return new ParitaController(config, locale, sound, options);
  },
};
