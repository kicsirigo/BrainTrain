import { CountdownTimer, type TimerScheduler } from '../../engine/timers.ts';

/**
 * Pause-safe, ManualClock-compatible timer group for game-level phase delays
 * (such as MEMORIZE_STEP reveals and post-round feedback pauses).
 */
export class PhaseTimerGroup {
  private readonly scheduler: TimerScheduler;
  private readonly timers = new Set<CountdownTimer>();

  constructor(scheduler: TimerScheduler) {
    this.scheduler = scheduler;
  }

  create(): CountdownTimer {
    const timer = new CountdownTimer(this.scheduler);
    this.timers.add(timer);
    return timer;
  }

  scheduleOnce(delayMs: number, callback: () => void): CountdownTimer {
    const timer = this.create();
    timer.start(Math.max(1, delayMs), () => {
      this.timers.delete(timer);
      callback();
    });
    return timer;
  }

  pauseAll(): void {
    for (const timer of this.timers) {
      timer.pause();
    }
  }

  resumeAll(): void {
    for (const timer of Array.from(this.timers)) {
      timer.resume();
    }
  }

  resetAll(): void {
    for (const timer of this.timers) {
      timer.reset();
    }
    this.timers.clear();
  }
}
