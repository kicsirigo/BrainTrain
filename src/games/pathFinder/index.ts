import {
  pathFinderGameDef,
  type PathFinderParams,
} from '../../config/gameConfigs/pathFinder.ts';
import type { IExercisePlugin } from '../../engine/types.ts';
import { PathFinderController } from './PathFinderController.ts';

export const pathFinderPlugin: IExercisePlugin<PathFinderParams> = {
  meta: pathFinderGameDef.meta,
  createInstance(config, locale, sound, options) {
    return new PathFinderController(config, locale, sound, options);
  },
};

export * from './PathFinderModel.ts';
export * from './PathFinderView.ts';
export * from './PathFinderController.ts';
