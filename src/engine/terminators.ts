import type { TerminatorClassName } from '../config/types.ts';
import type {
  AssessmentPhase,
  ExerciseMode,
  ExerciseStateId,
  ResolvedExerciseConfig,
} from './types.ts';

export interface TerminationContext {
  mode: ExerciseMode;
  state: ExerciseStateId;
  prevState: ExerciseStateId | null;
  elapsedMs: number;
  durationMs: number;
  isRoundFinished: boolean;
  allowContinueForLevelUp: boolean;
  totalGoodRuns: number;
  totalBadRuns: number;
  totalRounds: number;
  assessmentPhase: AssessmentPhase;
  assessmentRoundsInPhase: number;
  assessmentMaxRoundsInPhase?: number;
  levelTimeoutExpired: boolean;
  manualExitRequested: boolean;
}

export interface TerminationDecision {
  shouldTerminate: boolean;
  reason?:
    | 'time_up'
    | 'survivor_mistake'
    | 'assessment_complete'
    | 'level_timeout'
    | 'manual_exit';
}

export interface ITerminator {
  readonly name: TerminatorClassName;
  readonly timeIsUp: boolean;
  readonly hideClock: boolean;
  readonly hideMotivationalText: boolean;
  onTick(ctx: TerminationContext): TerminationDecision;
  onStateTransition(ctx: TerminationContext): TerminationDecision;
  onRoundComplete(ctx: TerminationContext): TerminationDecision;
  onLevelTimeout(ctx: TerminationContext): TerminationDecision;
  reset(): void;
}

const NO_TERMINATE: TerminationDecision = { shouldTerminate: false };

export class TimeBasedTerminator implements ITerminator {
  readonly name: TerminatorClassName = 'TimeBasedTerminator';
  readonly hideClock = false;
  readonly hideMotivationalText = false;
  private readonly configuredDurationMs: number;
  private _timeIsUp = false;

  constructor(durationSec: number) {
    this.configuredDurationMs =
      Number.isFinite(durationSec) && durationSec > 0 ? durationSec * 1000 : 0;
  }

  get timeIsUp(): boolean {
    return this._timeIsUp;
  }

  private checkTimeUp(ctx: TerminationContext): TerminationDecision {
    if (ctx.manualExitRequested) {
      return { shouldTerminate: true, reason: 'manual_exit' };
    }
    const targetDuration =
      ctx.durationMs > 0 ? ctx.durationMs : this.configuredDurationMs;
    if (targetDuration > 0 && ctx.elapsedMs >= targetDuration) {
      this._timeIsUp = true;
    }
    if (
      this._timeIsUp &&
      ctx.isRoundFinished &&
      !ctx.allowContinueForLevelUp
    ) {
      return { shouldTerminate: true, reason: 'time_up' };
    }
    return NO_TERMINATE;
  }

  onTick(ctx: TerminationContext): TerminationDecision {
    return this.checkTimeUp(ctx);
  }

  onStateTransition(ctx: TerminationContext): TerminationDecision {
    return this.checkTimeUp(ctx);
  }

  onRoundComplete(ctx: TerminationContext): TerminationDecision {
    return this.checkTimeUp(ctx);
  }

  onLevelTimeout(ctx: TerminationContext): TerminationDecision {
    return this.checkTimeUp(ctx);
  }

  reset(): void {
    this._timeIsUp = false;
  }
}

export class SurvivorTerminator implements ITerminator {
  readonly name: TerminatorClassName = 'SurvivorTerminator';
  readonly timeIsUp = false;
  readonly hideClock = false;
  readonly hideMotivationalText = false;

  private check(ctx: TerminationContext): TerminationDecision {
    if (ctx.manualExitRequested) {
      return { shouldTerminate: true, reason: 'manual_exit' };
    }
    if (ctx.totalBadRuns >= 1) {
      return { shouldTerminate: true, reason: 'survivor_mistake' };
    }
    return NO_TERMINATE;
  }

  onTick(ctx: TerminationContext): TerminationDecision {
    return this.check(ctx);
  }

  onStateTransition(ctx: TerminationContext): TerminationDecision {
    return this.check(ctx);
  }

  onRoundComplete(ctx: TerminationContext): TerminationDecision {
    return this.check(ctx);
  }

  onLevelTimeout(ctx: TerminationContext): TerminationDecision {
    return this.check(ctx);
  }

  reset(): void {
    // stateless
  }
}

export class PracticeTerminator implements ITerminator {
  readonly name: TerminatorClassName = 'PracticeTerminator';
  readonly timeIsUp = false;
  readonly hideClock = true;
  readonly hideMotivationalText = true;

  private check(ctx: TerminationContext): TerminationDecision {
    if (ctx.manualExitRequested) {
      return { shouldTerminate: true, reason: 'manual_exit' };
    }
    return NO_TERMINATE;
  }

  onTick(ctx: TerminationContext): TerminationDecision {
    return this.check(ctx);
  }

  onStateTransition(ctx: TerminationContext): TerminationDecision {
    return this.check(ctx);
  }

  onRoundComplete(ctx: TerminationContext): TerminationDecision {
    return this.check(ctx);
  }

  onLevelTimeout(ctx: TerminationContext): TerminationDecision {
    return this.check(ctx);
  }

  reset(): void {
    // stateless
  }
}

export class AssessmentTerminator implements ITerminator {
  readonly name: TerminatorClassName = 'AssessmentTerminator';
  readonly timeIsUp = false;
  readonly hideClock = false;
  readonly hideMotivationalText = false;

  private check(ctx: TerminationContext): TerminationDecision {
    if (ctx.manualExitRequested) {
      return { shouldTerminate: true, reason: 'manual_exit' };
    }
    if (ctx.levelTimeoutExpired) {
      return { shouldTerminate: true, reason: 'level_timeout' };
    }
    if (
      ctx.assessmentPhase === 'test' &&
      ctx.assessmentMaxRoundsInPhase !== undefined &&
      ctx.assessmentRoundsInPhase >= ctx.assessmentMaxRoundsInPhase &&
      ctx.isRoundFinished
    ) {
      return { shouldTerminate: true, reason: 'assessment_complete' };
    }
    return NO_TERMINATE;
  }

  onTick(ctx: TerminationContext): TerminationDecision {
    return this.check(ctx);
  }

  onStateTransition(ctx: TerminationContext): TerminationDecision {
    return this.check(ctx);
  }

  onRoundComplete(ctx: TerminationContext): TerminationDecision {
    return this.check(ctx);
  }

  onLevelTimeout(ctx: TerminationContext): TerminationDecision {
    return this.check(ctx);
  }

  reset(): void {
    // stateless
  }
}

export class CompositeTerminator implements ITerminator {
  readonly name: TerminatorClassName;
  readonly children: readonly ITerminator[];

  constructor(children: readonly ITerminator[]) {
    this.children = children;
    this.name = children[0]?.name ?? 'TimeBasedTerminator';
  }

  get timeIsUp(): boolean {
    return this.children.some((c) => c.timeIsUp);
  }

  get hideClock(): boolean {
    return this.children.some((c) => c.hideClock);
  }

  get hideMotivationalText(): boolean {
    return this.children.some((c) => c.hideMotivationalText);
  }

  onTick(ctx: TerminationContext): TerminationDecision {
    for (const child of this.children) {
      const decision = child.onTick(ctx);
      if (decision.shouldTerminate) {
        return decision;
      }
    }
    return NO_TERMINATE;
  }

  onStateTransition(ctx: TerminationContext): TerminationDecision {
    for (const child of this.children) {
      const decision = child.onStateTransition(ctx);
      if (decision.shouldTerminate) {
        return decision;
      }
    }
    return NO_TERMINATE;
  }

  onRoundComplete(ctx: TerminationContext): TerminationDecision {
    for (const child of this.children) {
      const decision = child.onRoundComplete(ctx);
      if (decision.shouldTerminate) {
        return decision;
      }
    }
    return NO_TERMINATE;
  }

  onLevelTimeout(ctx: TerminationContext): TerminationDecision {
    for (const child of this.children) {
      const decision = child.onLevelTimeout(ctx);
      if (decision.shouldTerminate) {
        return decision;
      }
    }
    return NO_TERMINATE;
  }

  reset(): void {
    for (const child of this.children) {
      child.reset();
    }
  }
}

function instantiateTerminator(
  name: TerminatorClassName,
  durationSec: number,
): ITerminator {
  switch (name) {
    case 'TimeBasedTerminator':
      return new TimeBasedTerminator(durationSec);
    case 'SurvivorTerminator':
      return new SurvivorTerminator();
    case 'PracticeTerminator':
      return new PracticeTerminator();
    case 'AssessmentTerminator':
      return new AssessmentTerminator();
  }
}

export function createTerminator(
  config: Pick<ResolvedExerciseConfig, 'terminatorClassNames' | 'durationSec' | 'mode'>,
): ITerminator {
  let names = config.terminatorClassNames;
  if (names.length === 0) {
    switch (config.mode) {
      case 'practice':
        names = ['PracticeTerminator'];
        break;
      case 'survivor':
        names = ['SurvivorTerminator'];
        break;
      case 'assessment':
        names = ['AssessmentTerminator'];
        break;
      case 'normal':
      default:
        names = ['TimeBasedTerminator'];
        break;
    }
  }

  const instances = names.map((n) => instantiateTerminator(n, config.durationSec));
  if (instances.length === 1) {
    return instances[0];
  }
  return new CompositeTerminator(instances);
}
