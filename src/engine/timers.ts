export type TimeoutHandle = ReturnType<typeof globalThis.setTimeout>;
export type IntervalHandle = ReturnType<typeof globalThis.setInterval>;

export interface TimerScheduler {
  now(): number;
  setTimeout(fn: () => void, ms: number): TimeoutHandle;
  clearTimeout(id: TimeoutHandle): void;
  setInterval(fn: () => void, ms: number): IntervalHandle;
  clearInterval(id: IntervalHandle): void;
}

export const defaultTimerScheduler: TimerScheduler = {
  now: () =>
    typeof performance !== 'undefined' && typeof performance.now === 'function'
      ? performance.now()
      : Date.now(),
  setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
  clearTimeout: (id) => globalThis.clearTimeout(id),
  setInterval: (fn, ms) => globalThis.setInterval(fn, ms),
  clearInterval: (id) => globalThis.clearInterval(id),
};

export interface ManualClock extends TimerScheduler {
  advanceBy(ms: number): void;
  pendingCount(): number;
}

interface ScheduledTask {
  id: number;
  runAt: number;
  intervalMs: number | null;
  fn: () => void;
  cancelled: boolean;
}

export function createManualClock(initialNowMs = 0): ManualClock {
  let currentNow = initialNowMs;
  let nextId = 1;
  const tasks = new Map<number, ScheduledTask>();

  return {
    now: () => currentNow,
    setTimeout: (fn, ms) => {
      const id = nextId++;
      const delay = Number.isFinite(ms) ? Math.max(0, ms) : 0;
      tasks.set(id, {
        id,
        runAt: currentNow + delay,
        intervalMs: null,
        fn,
        cancelled: false,
      });
      return id as unknown as TimeoutHandle;
    },
    clearTimeout: (id) => {
      const numericId = id as unknown as number;
      const task = tasks.get(numericId);
      if (task) {
        task.cancelled = true;
        tasks.delete(numericId);
      }
    },
    setInterval: (fn, ms) => {
      const id = nextId++;
      const period = Number.isFinite(ms) ? Math.max(1, ms) : 1;
      tasks.set(id, {
        id,
        runAt: currentNow + period,
        intervalMs: period,
        fn,
        cancelled: false,
      });
      return id as unknown as IntervalHandle;
    },
    clearInterval: (id) => {
      const numericId = id as unknown as number;
      const task = tasks.get(numericId);
      if (task) {
        task.cancelled = true;
        tasks.delete(numericId);
      }
    },
    advanceBy: (ms) => {
      if (!Number.isFinite(ms) || ms <= 0) {
        return;
      }
      const targetNow = currentNow + ms;
      while (true) {
        let earliest: ScheduledTask | null = null;
        for (const task of tasks.values()) {
          if (task.cancelled || task.runAt > targetNow) {
            continue;
          }
          if (
            !earliest ||
            task.runAt < earliest.runAt ||
            (task.runAt === earliest.runAt && task.id < earliest.id)
          ) {
            earliest = task;
          }
        }
        if (!earliest) {
          break;
        }
        currentNow = earliest.runAt;
        if (earliest.intervalMs !== null) {
          earliest.runAt += earliest.intervalMs;
        } else {
          tasks.delete(earliest.id);
        }
        earliest.fn();
      }
      currentNow = targetNow;
    },
    pendingCount: () => tasks.size,
  };
}

export class CountdownTimer {
  private readonly scheduler: TimerScheduler;
  private handle: TimeoutHandle | null = null;
  private deadlineMs = 0;
  private remainingMs = 0;
  private active = false;
  private paused = false;
  private onExpireCb: (() => void) | null = null;

  constructor(scheduler: TimerScheduler = defaultTimerScheduler) {
    this.scheduler = scheduler;
  }

  start(durationMs: number, onExpire: () => void): void {
    this.reset();
    if (!Number.isFinite(durationMs) || durationMs <= 0) {
      return;
    }
    this.remainingMs = durationMs;
    this.deadlineMs = this.scheduler.now() + durationMs;
    this.active = true;
    this.paused = false;
    this.onExpireCb = onExpire;
    this.arm(durationMs);
  }

  pause(): void {
    if (!this.active || this.paused) {
      return;
    }
    this.remainingMs = Math.max(0, this.deadlineMs - this.scheduler.now());
    this.clearHandle();
    this.paused = true;
  }

  resume(): void {
    if (!this.active || !this.paused) {
      return;
    }
    this.paused = false;
    if (this.remainingMs <= 0) {
      const cb = this.onExpireCb;
      this.reset();
      cb?.();
      return;
    }
    this.deadlineMs = this.scheduler.now() + this.remainingMs;
    this.arm(this.remainingMs);
  }

  reset(): void {
    this.clearHandle();
    this.deadlineMs = 0;
    this.remainingMs = 0;
    this.active = false;
    this.paused = false;
    this.onExpireCb = null;
  }

  getTimeLeftMs(): number {
    if (!this.active) {
      return 0;
    }
    if (this.paused) {
      return Math.max(0, this.remainingMs);
    }
    return Math.max(0, this.deadlineMs - this.scheduler.now());
  }

  isActive(): boolean {
    return this.active;
  }

  isPaused(): boolean {
    return this.paused;
  }

  private arm(delayMs: number): void {
    this.clearHandle();
    this.handle = this.scheduler.setTimeout(() => {
      this.handle = null;
      const cb = this.onExpireCb;
      this.active = false;
      this.paused = false;
      this.remainingMs = 0;
      this.deadlineMs = 0;
      this.onExpireCb = null;
      cb?.();
    }, delayMs);
  }

  private clearHandle(): void {
    if (this.handle !== null) {
      this.scheduler.clearTimeout(this.handle);
      this.handle = null;
    }
  }
}

export class ExerciseTickTimer {
  private readonly scheduler: TimerScheduler;
  private handle: TimeoutHandle | null = null;
  private accumulatedElapsedMs = 0;
  private segmentStartMs = 0;
  private nextTickTargetMs = 1000;
  private active = false;
  private paused = false;
  private onTickCb: ((elapsedMs: number) => void) | null = null;

  constructor(scheduler: TimerScheduler = defaultTimerScheduler) {
    this.scheduler = scheduler;
  }

  start(onTick: (elapsedMs: number) => void): void {
    this.stop();
    this.accumulatedElapsedMs = 0;
    this.segmentStartMs = this.scheduler.now();
    this.nextTickTargetMs = 1000;
    this.active = true;
    this.paused = false;
    this.onTickCb = onTick;
    this.scheduleNextTick();
  }

  pause(): void {
    if (!this.active || this.paused) {
      return;
    }
    this.accumulatedElapsedMs += Math.max(
      0,
      this.scheduler.now() - this.segmentStartMs,
    );
    this.clearHandle();
    this.paused = true;
  }

  resume(): void {
    if (!this.active || !this.paused) {
      return;
    }
    this.paused = false;
    this.segmentStartMs = this.scheduler.now();
    this.scheduleNextTick();
  }

  stop(): void {
    this.clearHandle();
    this.accumulatedElapsedMs = 0;
    this.segmentStartMs = 0;
    this.nextTickTargetMs = 1000;
    this.active = false;
    this.paused = false;
    this.onTickCb = null;
  }

  getElapsedMs(): number {
    if (!this.active) {
      return this.accumulatedElapsedMs;
    }
    if (this.paused) {
      return this.accumulatedElapsedMs;
    }
    return (
      this.accumulatedElapsedMs +
      Math.max(0, this.scheduler.now() - this.segmentStartMs)
    );
  }

  isActive(): boolean {
    return this.active;
  }

  isPaused(): boolean {
    return this.paused;
  }

  private scheduleNextTick(): void {
    this.clearHandle();
    if (!this.active || this.paused) {
      return;
    }
    const elapsed = this.getElapsedMs();
    const delay = Math.max(1, this.nextTickTargetMs - elapsed);
    this.handle = this.scheduler.setTimeout(() => {
      this.handle = null;
      if (!this.active || this.paused) {
        return;
      }
      const currentElapsed = this.getElapsedMs();
      this.nextTickTargetMs += 1000;
      if (this.nextTickTargetMs <= currentElapsed) {
        this.nextTickTargetMs = Math.floor(currentElapsed / 1000) * 1000 + 1000;
      }
      this.onTickCb?.(currentElapsed);
      if (this.active && !this.paused) {
        this.scheduleNextTick();
      }
    }, delay);
  }

  private clearHandle(): void {
    if (this.handle !== null) {
      this.scheduler.clearTimeout(this.handle);
      this.handle = null;
    }
  }
}

export class EngineTimerSuite {
  readonly scheduler: TimerScheduler;
  readonly exerciseTimer: ExerciseTickTimer;
  readonly timeoutTimer: CountdownTimer;
  readonly levelTimeoutTimer: CountdownTimer;

  constructor(scheduler: TimerScheduler = defaultTimerScheduler) {
    this.scheduler = scheduler;
    this.exerciseTimer = new ExerciseTickTimer(scheduler);
    this.timeoutTimer = new CountdownTimer(scheduler);
    this.levelTimeoutTimer = new CountdownTimer(scheduler);
  }

  pauseAll(): void {
    this.exerciseTimer.pause();
    this.timeoutTimer.pause();
    this.levelTimeoutTimer.pause();
  }

  resumeAll(): void {
    this.exerciseTimer.resume();
    this.timeoutTimer.resume();
    this.levelTimeoutTimer.resume();
  }

  disposeAll(): void {
    this.exerciseTimer.stop();
    this.timeoutTimer.reset();
    this.levelTimeoutTimer.reset();
  }
}
