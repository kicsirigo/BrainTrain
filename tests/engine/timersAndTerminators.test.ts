import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AssessmentTerminator,
  CompositeTerminator,
  CountdownTimer,
  EngineTimerSuite,
  ExerciseState,
  ExerciseTickTimer,
  PracticeTerminator,
  SurvivorTerminator,
  TimeBasedTerminator,
  createManualClock,
  createTerminator,
  type TerminationContext,
} from '../../src/engine/index.ts';

function makeTermCtx(
  overrides: Partial<TerminationContext> = {},
): TerminationContext {
  return {
    mode: 'normal',
    state: ExerciseState.INPUT,
    prevState: ExerciseState.SHOW_ROUND,
    elapsedMs: 0,
    durationMs: 90_000,
    isRoundFinished: false,
    allowContinueForLevelUp: false,
    totalGoodRuns: 0,
    totalBadRuns: 0,
    totalRounds: 0,
    assessmentPhase: 'test',
    assessmentRoundsInPhase: 0,
    levelTimeoutExpired: false,
    manualExitRequested: false,
    ...overrides,
  };
}

describe('Engine timers & terminators', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  describe('CountdownTimer, ExerciseTickTimer & EngineTimerSuite', () => {
    it('ticks ExerciseTickTimer every 1000ms and preserves sub-second remainder across pause/resume without drift', () => {
      const clock = createManualClock(1000);
      const tickTimer = new ExerciseTickTimer(clock);
      const ticks: number[] = [];

      tickTimer.start((elapsed) => ticks.push(elapsed));

      clock.advanceBy(2400);
      expect(ticks).toEqual([1000, 2000]);
      expect(tickTimer.getElapsedMs()).toBe(2400);

      // Pause for 5000ms — must NOT tick or advance elapsed
      tickTimer.pause();
      clock.advanceBy(5000);
      expect(ticks).toEqual([1000, 2000]);
      expect(tickTimer.getElapsedMs()).toBe(2400);

      // Resume: remaining 600ms fires 3000ms tick cleanly
      tickTimer.resume();
      clock.advanceBy(599);
      expect(ticks).toEqual([1000, 2000]);
      clock.advanceBy(1);
      expect(ticks).toEqual([1000, 2000, 3000]);
      expect(tickTimer.getElapsedMs()).toBe(3000);

      tickTimer.stop();
      expect(clock.pendingCount()).toBe(0);
    });

    it('pauses and resumes CountdownTimer with exact remainingMs and cleans up on disposeAll', () => {
      const clock = createManualClock(0);
      const suite = new EngineTimerSuite(clock);
      let expired = 0;
      let levelExpired = 0;

      suite.exerciseTimer.start(() => {});
      suite.timeoutTimer.start(3000, () => {
        expired += 1;
      });
      suite.levelTimeoutTimer.start(10_000, () => {
        levelExpired += 1;
      });

      clock.advanceBy(1200);
      expect(suite.timeoutTimer.getTimeLeftMs()).toBe(1800);

      suite.pauseAll();
      clock.advanceBy(5000);
      expect(expired).toBe(0);
      expect(suite.timeoutTimer.getTimeLeftMs()).toBe(1800);

      suite.resumeAll();
      clock.advanceBy(1799);
      expect(expired).toBe(0);
      clock.advanceBy(1);
      expect(expired).toBe(1);
      expect(levelExpired).toBe(0);

      suite.disposeAll();
      expect(clock.pendingCount()).toBe(0);
    });

    it('works identically with Vitest fake timers', () => {
      vi.useFakeTimers();
      const cd = new CountdownTimer();
      let fired = false;
      cd.start(2500, () => {
        fired = true;
      });
      vi.advanceTimersByTime(1000);
      cd.pause();
      vi.advanceTimersByTime(10_000);
      expect(fired).toBe(false);
      cd.resume();
      vi.advanceTimersByTime(1500);
      expect(fired).toBe(true);
    });
  });

  describe('Terminators', () => {
    it('TimeBasedTerminator sets timeIsUp at 90s/60s, waits mid-round, and stops on round finish', () => {
      const term = new TimeBasedTerminator(90);

      // Mid-round at 90s -> timeIsUp=true, wait!
      const midRound = term.onTick(
        makeTermCtx({ elapsedMs: 90_000, isRoundFinished: false }),
      );
      expect(term.timeIsUp).toBe(true);
      expect(midRound.shouldTerminate).toBe(false);

      // allowContinueForLevelUp defers termination
      const defer = term.onRoundComplete(
        makeTermCtx({
          elapsedMs: 91_000,
          isRoundFinished: true,
          allowContinueForLevelUp: true,
        }),
      );
      expect(defer.shouldTerminate).toBe(false);

      // Round finished cleanly -> terminates
      const done = term.onRoundComplete(
        makeTermCtx({
          elapsedMs: 91_000,
          isRoundFinished: true,
          allowContinueForLevelUp: false,
        }),
      );
      expect(done).toEqual({ shouldTerminate: true, reason: 'time_up' });

      // Untimed durationSec = 0 never auto-expires
      const untimed = new TimeBasedTerminator(0);
      expect(
        untimed.onTick(makeTermCtx({ durationMs: 0, elapsedMs: 999_999, isRoundFinished: true })),
      ).toEqual({ shouldTerminate: false });
    });

    it('SurvivorTerminator terminates on first mistake (totalBadRuns >= 1)', () => {
      const term = new SurvivorTerminator();
      expect(term.onRoundComplete(makeTermCtx({ totalBadRuns: 0 }))).toEqual({
        shouldTerminate: false,
      });
      expect(term.onRoundComplete(makeTermCtx({ totalBadRuns: 1 }))).toEqual({
        shouldTerminate: true,
        reason: 'survivor_mistake',
      });
    });

    it('PracticeTerminator hides clock/motivational text and only exits manually', () => {
      const term = new PracticeTerminator();
      expect(term.hideClock).toBe(true);
      expect(term.hideMotivationalText).toBe(true);
      expect(
        term.onTick(
          makeTermCtx({
            mode: 'practice',
            elapsedMs: 1_000_000,
            totalBadRuns: 50,
            isRoundFinished: true,
          }),
        ),
      ).toEqual({ shouldTerminate: false });
      expect(
        term.onTick(makeTermCtx({ mode: 'practice', manualExitRequested: true })),
      ).toEqual({ shouldTerminate: true, reason: 'manual_exit' });
    });

    it('AssessmentTerminator + CompositeTerminator support round cap, level timeout, and timed assessments', () => {
      const assess = new AssessmentTerminator();
      expect(
        assess.onRoundComplete(
          makeTermCtx({
            mode: 'assessment',
            assessmentPhase: 'practice',
            assessmentRoundsInPhase: 3,
            assessmentMaxRoundsInPhase: 3,
            isRoundFinished: true,
          }),
        ),
      ).toEqual({ shouldTerminate: false });

      expect(
        assess.onRoundComplete(
          makeTermCtx({
            mode: 'assessment',
            assessmentPhase: 'test',
            assessmentRoundsInPhase: 10,
            assessmentMaxRoundsInPhase: 10,
            isRoundFinished: true,
          }),
        ),
      ).toEqual({ shouldTerminate: true, reason: 'assessment_complete' });

      expect(
        assess.onLevelTimeout(
          makeTermCtx({ mode: 'assessment', levelTimeoutExpired: true }),
        ),
      ).toEqual({ shouldTerminate: true, reason: 'level_timeout' });

      const composite = createTerminator({
        terminatorClassNames: ['TimeBasedTerminator', 'AssessmentTerminator'],
        durationSec: 60,
        mode: 'assessment',
      });
      expect(composite).toBeInstanceOf(CompositeTerminator);
      expect(
        composite.onTick(
          makeTermCtx({
            mode: 'assessment',
            durationMs: 60_000,
            elapsedMs: 60_000,
            isRoundFinished: true,
          }),
        ),
      ).toEqual({ shouldTerminate: true, reason: 'time_up' });
    });
  });
});
