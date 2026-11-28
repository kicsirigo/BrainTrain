import { ExerciseState, type ExerciseStateId } from './types.ts';

export type StateTransitionListener = (
  prev: ExerciseStateId,
  next: ExerciseStateId,
) => void;

const ALLOWED_TRANSITIONS: Readonly<
  Record<ExerciseStateId, ReadonlySet<ExerciseStateId>>
> = {
  [ExerciseState.INIT]: new Set([
    ExerciseState.SHOW_ROUND,
    ExerciseState.NEW_LEVEL,
    ExerciseState.MEMORIZE_STEP,
  ]),
  [ExerciseState.SHOW_ROUND]: new Set([
    ExerciseState.INPUT,
    ExerciseState.MEMORIZE_STEP,
    ExerciseState.NEW_LEVEL,
    ExerciseState.LEVEL_FINISHED,
    ExerciseState.CUSTOM_11,
  ]),
  [ExerciseState.MEMORIZE_STEP]: new Set([
    ExerciseState.INPUT,
    ExerciseState.SHOW_ROUND,
    ExerciseState.CUSTOM_11,
    ExerciseState.CUSTOM_12,
    ExerciseState.CUSTOM_13,
  ]),
  [ExerciseState.INPUT]: new Set([
    ExerciseState.CORRECT_ANSWER,
    ExerciseState.WRONG_ANSWER,
    ExerciseState.CORRECT_STEP,
    ExerciseState.WRONG_STEP,
    ExerciseState.CUSTOM_12,
    ExerciseState.CUSTOM_13,
    ExerciseState.LEVEL_FINISHED,
  ]),
  [ExerciseState.CORRECT_STEP]: new Set([
    ExerciseState.INPUT,
    ExerciseState.MEMORIZE_STEP,
    ExerciseState.CORRECT_STEP,
    ExerciseState.WRONG_STEP,
    ExerciseState.CORRECT_ANSWER,
    ExerciseState.WRONG_ANSWER,
    ExerciseState.CUSTOM_11,
    ExerciseState.CUSTOM_12,
    ExerciseState.CUSTOM_13,
  ]),
  [ExerciseState.WRONG_STEP]: new Set([
    ExerciseState.INPUT,
    ExerciseState.CORRECT_STEP,
    ExerciseState.WRONG_STEP,
    ExerciseState.WRONG_ANSWER,
    ExerciseState.CORRECT_ANSWER,
    ExerciseState.SHOW_ROUND,
    ExerciseState.CUSTOM_12,
    ExerciseState.CUSTOM_13,
  ]),
  [ExerciseState.CORRECT_ANSWER]: new Set([
    ExerciseState.SHOW_ROUND,
    ExerciseState.NEW_LEVEL,
    ExerciseState.LEVEL_FINISHED,
  ]),
  [ExerciseState.WRONG_ANSWER]: new Set([
    ExerciseState.SHOW_ROUND,
    ExerciseState.NEW_LEVEL,
    ExerciseState.LEVEL_FINISHED,
  ]),
  [ExerciseState.NEW_LEVEL]: new Set([
    ExerciseState.SHOW_ROUND,
    ExerciseState.MEMORIZE_STEP,
    ExerciseState.INPUT,
    ExerciseState.CUSTOM_11,
  ]),
  [ExerciseState.LEVEL_FINISHED]: new Set([
    ExerciseState.NEW_LEVEL,
    ExerciseState.SHOW_ROUND,
  ]),
  [ExerciseState.CUSTOM_11]: new Set([
    ExerciseState.CUSTOM_12,
    ExerciseState.CUSTOM_13,
    ExerciseState.INPUT,
    ExerciseState.MEMORIZE_STEP,
    ExerciseState.CORRECT_STEP,
    ExerciseState.WRONG_STEP,
    ExerciseState.CORRECT_ANSWER,
    ExerciseState.WRONG_ANSWER,
    ExerciseState.SHOW_ROUND,
    ExerciseState.LEVEL_FINISHED,
  ]),
  [ExerciseState.CUSTOM_12]: new Set([
    ExerciseState.CUSTOM_11,
    ExerciseState.CUSTOM_13,
    ExerciseState.INPUT,
    ExerciseState.MEMORIZE_STEP,
    ExerciseState.CORRECT_STEP,
    ExerciseState.WRONG_STEP,
    ExerciseState.CORRECT_ANSWER,
    ExerciseState.WRONG_ANSWER,
    ExerciseState.SHOW_ROUND,
    ExerciseState.LEVEL_FINISHED,
  ]),
  [ExerciseState.CUSTOM_13]: new Set([
    ExerciseState.CUSTOM_11,
    ExerciseState.CUSTOM_12,
    ExerciseState.INPUT,
    ExerciseState.MEMORIZE_STEP,
    ExerciseState.CORRECT_STEP,
    ExerciseState.WRONG_STEP,
    ExerciseState.CORRECT_ANSWER,
    ExerciseState.WRONG_ANSWER,
    ExerciseState.SHOW_ROUND,
    ExerciseState.LEVEL_FINISHED,
  ]),
};

export class ExerciseStateMachine {
  private currentState: ExerciseStateId = ExerciseState.INIT;
  private previousState: ExerciseStateId | null = null;
  private disposed = false;
  private readonly listeners = new Set<StateTransitionListener>();

  get current(): ExerciseStateId {
    return this.currentState;
  }

  get previous(): ExerciseStateId | null {
    return this.previousState;
  }

  get isDisposed(): boolean {
    return this.disposed;
  }

  canTransition(next: ExerciseStateId): boolean {
    if (this.disposed) {
      return false;
    }
    const allowed = ALLOWED_TRANSITIONS[this.currentState];
    return allowed ? allowed.has(next) : false;
  }

  transition(next: ExerciseStateId): boolean {
    if (!this.canTransition(next)) {
      return false;
    }
    const prev = this.currentState;
    this.previousState = prev;
    this.currentState = next;

    for (const listener of Array.from(this.listeners)) {
      if (this.disposed) {
        break;
      }
      listener(prev, next);
    }
    return true;
  }

  subscribe(listener: StateTransitionListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  reset(): void {
    if (this.disposed) {
      return;
    }
    this.previousState = null;
    this.currentState = ExerciseState.INIT;
  }

  dispose(): void {
    this.disposed = true;
    this.listeners.clear();
  }
}
