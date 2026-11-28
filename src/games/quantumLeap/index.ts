import {
  quantumLeapGameDef,
  type QuantumLeapParams,
} from '../../config/gameConfigs/quantumLeap.ts';
import type { IExercisePlugin } from '../../engine/types.ts';
import { QuantumLeapController } from './QuantumLeapController.ts';

export const quantumLeapPlugin: IExercisePlugin<QuantumLeapParams> = {
  meta: quantumLeapGameDef.meta,
  createInstance(config, locale, sound, options) {
    return new QuantumLeapController(config, locale, sound, options);
  },
};

export * from './QuantumLeapModel.ts';
export * from './QuantumLeapView.ts';
export * from './QuantumLeapController.ts';
