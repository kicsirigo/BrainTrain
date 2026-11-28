import type { PathFinderParams } from '../../config/gameConfigs/pathFinder.ts';
import { pathFinderReverseGameDef } from '../../config/gameConfigs/pathFinderReverse.ts';
import type { IExercisePlugin } from '../../engine/types.ts';
import { PathFinderController } from '../pathFinder/PathFinderController.ts';

export const pathFinderReversePlugin: IExercisePlugin<PathFinderParams> = {
  meta: pathFinderReverseGameDef.meta,
  createInstance(config, locale, sound, options) {
    return new PathFinderController(config, locale, sound, options);
  },
};
