import {
  formulaGameDef,
  type FormulaParams,
} from '../../config/gameConfigs/formula.ts';
import type { IExercisePlugin } from '../../engine/types.ts';
import { FormulaController } from './FormulaController.ts';

export * from './FormulaModel.ts';
export * from './FormulaView.ts';
export * from './FormulaController.ts';

export const formulaPlugin: IExercisePlugin<FormulaParams> = {
  meta: formulaGameDef.meta,
  createInstance(config, locale, sound, options) {
    return new FormulaController(config, locale, sound, options);
  },
};
