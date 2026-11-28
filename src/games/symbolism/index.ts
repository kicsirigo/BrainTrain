import {
  symbolismGameDef,
  type SymbolismParams,
} from '../../config/gameConfigs/symbolism.ts';
import type { IExercisePlugin } from '../../engine/types.ts';
import { SymbolismController } from './SymbolismController.ts';

export const symbolismPlugin: IExercisePlugin<SymbolismParams> = {
  meta: symbolismGameDef.meta,
  createInstance(config, locale, sound, options) {
    return new SymbolismController(config, locale, sound, options);
  },
};

export * from './SymbolismModel.ts';
export * from './SymbolismView.ts';
export * from './SymbolismController.ts';
