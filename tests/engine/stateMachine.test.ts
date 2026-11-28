import { describe, expect, it } from 'vitest';
import {
  ExerciseState,
  ExerciseStateMachine,
  type ExerciseStateId,
} from '../../src/engine/index.ts';

describe('ExerciseStateMachine', () => {
  it('supports core states 1..10 lifecycle transitions and notifies listeners in order', () => {
    const sm = new ExerciseStateMachine();
    const events: Array<[ExerciseStateId, ExerciseStateId]> = [];
    sm.subscribe((prev, next) => {
      events.push([prev, next]);
    });

    expect(sm.current).toBe(ExerciseState.INIT);
    expect(sm.previous).toBeNull();

    expect(sm.transition(ExerciseState.SHOW_ROUND)).toBe(true);
    expect(sm.transition(ExerciseState.MEMORIZE_STEP)).toBe(true);
    expect(sm.transition(ExerciseState.INPUT)).toBe(true);
    expect(sm.transition(ExerciseState.CORRECT_STEP)).toBe(true);
    expect(sm.transition(ExerciseState.WRONG_STEP)).toBe(true);
    expect(sm.transition(ExerciseState.CORRECT_ANSWER)).toBe(true);
    expect(sm.transition(ExerciseState.NEW_LEVEL)).toBe(true);
    expect(sm.transition(ExerciseState.SHOW_ROUND)).toBe(true);
    expect(sm.transition(ExerciseState.LEVEL_FINISHED)).toBe(true);

    expect(events).toEqual([
      [1, 2],
      [2, 8],
      [8, 3],
      [3, 6],
      [6, 7],
      [7, 5],
      [5, 9],
      [9, 2],
      [2, 10],
    ]);
  });

  it('supports custom states 11..13 (e.g. Reflector pattern/disturber/insert)', () => {
    const sm = new ExerciseStateMachine();
    expect(sm.transition(ExerciseState.SHOW_ROUND)).toBe(true);
    expect(sm.transition(ExerciseState.CUSTOM_11)).toBe(true);
    expect(sm.transition(ExerciseState.CUSTOM_12)).toBe(true);
    expect(sm.transition(ExerciseState.CUSTOM_13)).toBe(true);
    expect(sm.transition(ExerciseState.CORRECT_ANSWER)).toBe(true);
    expect(sm.transition(ExerciseState.WRONG_ANSWER)).toBe(false); // invalid from CORRECT_ANSWER
  });

  it('rejects invalid transitions and halts listener chain upon dispose()', () => {
    const sm = new ExerciseStateMachine();
    expect(sm.canTransition(ExerciseState.CORRECT_ANSWER)).toBe(false);
    expect(sm.transition(ExerciseState.CORRECT_ANSWER)).toBe(false);
    expect(sm.current).toBe(ExerciseState.INIT);

    let secondListenerCalled = false;
    sm.subscribe(() => {
      sm.dispose();
    });
    sm.subscribe(() => {
      secondListenerCalled = true;
    });

    expect(sm.transition(ExerciseState.SHOW_ROUND)).toBe(true);
    expect(secondListenerCalled).toBe(false);
    expect(sm.isDisposed).toBe(true);
    expect(sm.transition(ExerciseState.INPUT)).toBe(false);

    // Reset works only before dispose
    const sm2 = new ExerciseStateMachine();
    sm2.transition(ExerciseState.SHOW_ROUND);
    sm2.reset();
    expect(sm2.current).toBe(ExerciseState.INIT);
    expect(sm2.previous).toBeNull();
  });
});
