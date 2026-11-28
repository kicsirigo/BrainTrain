import { useEffect, useRef, useState } from 'react';
import type { ExerciseConfig, Locale } from '../config/types.ts';
import type {
  CanvasInputEvent,
  CanvasSize,
  ExerciseHost,
  ExerciseLaunchOptions,
  ExerciseRunResult,
  HudSnapshot,
  IExerciseInstance,
  IExercisePlugin,
  ISoundService,
} from './types.ts';

export interface CanvasHostProps<TParams = unknown> {
  plugin: IExercisePlugin<TParams>;
  config: ExerciseConfig<TParams>;
  locale: Locale;
  sound: ISoundService;
  launchOptions?: ExerciseLaunchOptions;
  autoStart?: boolean;
  onHudUpdate?: (snapshot: HudSnapshot) => void;
  onComplete?: (result: ExerciseRunResult) => void;
  onHostReady?: (host: ExerciseHost) => void;
  className?: string;
  ariaLabel?: string;
}

const DEFAULT_FALLBACK_SIZE: CanvasSize = {
  width: 360,
  height: 480,
  dpr: 1,
};

function getSafeDpr(): number {
  if (typeof window === 'undefined') {
    return 1;
  }
  const dpr = window.devicePixelRatio;
  if (typeof dpr === 'number' && Number.isFinite(dpr) && dpr > 0) {
    return Math.min(dpr, 3);
  }
  return 1;
}

function measureContainer(
  container: HTMLElement | null,
): CanvasSize {
  const dpr = getSafeDpr();
  if (!container) {
    return { ...DEFAULT_FALLBACK_SIZE, dpr };
  }
  const rect = container.getBoundingClientRect();
  const width =
    Number.isFinite(rect.width) && rect.width > 0
      ? Math.round(rect.width)
      : DEFAULT_FALLBACK_SIZE.width;
  const height =
    Number.isFinite(rect.height) && rect.height > 0
      ? Math.round(rect.height)
      : DEFAULT_FALLBACK_SIZE.height;
  return { width, height, dpr };
}

function scheduleFrame(cb: (ts: number) => void): {
  handle: number;
  isRaf: boolean;
} {
  if (typeof globalThis.requestAnimationFrame === 'function') {
    return {
      handle: globalThis.requestAnimationFrame(cb),
      isRaf: true,
    };
  }
  const timer = globalThis.setTimeout(() => {
    const now =
      typeof performance !== 'undefined' && typeof performance.now === 'function'
        ? performance.now()
        : Date.now();
    cb(now);
  }, 16);
  return {
    handle: timer as unknown as number,
    isRaf: false,
  };
}

function cancelFrame(scheduled: { handle: number; isRaf: boolean }): void {
  if (scheduled.isRaf && typeof globalThis.cancelAnimationFrame === 'function') {
    globalThis.cancelAnimationFrame(scheduled.handle);
  } else {
    globalThis.clearTimeout(scheduled.handle as unknown as ReturnType<typeof setTimeout>);
  }
}

export function useExerciseHost<TParams = unknown>(params: {
  plugin: IExercisePlugin<TParams>;
  config: ExerciseConfig<TParams>;
  locale: Locale;
  sound: ISoundService;
  launchOptions?: ExerciseLaunchOptions;
  autoStart?: boolean;
  onHudUpdate?: (snapshot: HudSnapshot) => void;
  onComplete?: (result: ExerciseRunResult) => void;
}): {
  host: ExerciseHost;
  snapshot: HudSnapshot | null;
  instanceRef: React.MutableRefObject<IExerciseInstance | null>;
} {
  const {
    plugin,
    config,
    locale,
    sound,
    launchOptions,
    autoStart = true,
    onHudUpdate,
    onComplete,
  } = params;

  const modeOverride = launchOptions?.modeOverride;
  const startDifficulty = launchOptions?.startDifficulty;
  const goalScore = launchOptions?.goalScore;
  const soundEnabled = launchOptions?.soundEnabled;
  const ttsEnabled = launchOptions?.ttsEnabled;
  const colorblind = launchOptions?.colorblind;
  const dyscalculia = launchOptions?.dyscalculia;

  const instanceRef = useRef<IExerciseInstance | null>(null);
  const [snapshot, setSnapshot] = useState<HudSnapshot | null>(null);

  const onHudUpdateRef = useRef(onHudUpdate);
  onHudUpdateRef.current = onHudUpdate;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const hudListenersRef = useRef(new Set<(s: HudSnapshot) => void>());
  const completeListenersRef = useRef(
    new Set<(r: ExerciseRunResult) => void>(),
  );

  const hostRef = useRef<ExerciseHost>({
    start: () => instanceRef.current?.start(),
    pause: () => instanceRef.current?.pause(),
    resume: () => instanceRef.current?.resume(),
    abort: () => instanceRef.current?.abort(),
    getSnapshot: () => instanceRef.current?.getSnapshot() ?? null,
    subscribeHud: (listener) => {
      hudListenersRef.current.add(listener);
      return () => {
        hudListenersRef.current.delete(listener);
      };
    },
    onComplete: (listener) => {
      completeListenersRef.current.add(listener);
      return () => {
        completeListenersRef.current.delete(listener);
      };
    },
  });

  useEffect(() => {
    const resolvedOptions: ExerciseLaunchOptions | undefined =
      modeOverride !== undefined ||
      startDifficulty !== undefined ||
      goalScore !== undefined ||
      soundEnabled !== undefined ||
      ttsEnabled !== undefined ||
      colorblind !== undefined ||
      dyscalculia !== undefined
        ? {
            ...(modeOverride !== undefined ? { modeOverride } : {}),
            ...(startDifficulty !== undefined ? { startDifficulty } : {}),
            ...(goalScore !== undefined ? { goalScore } : {}),
            ...(soundEnabled !== undefined ? { soundEnabled } : {}),
            ...(ttsEnabled !== undefined ? { ttsEnabled } : {}),
            ...(colorblind !== undefined ? { colorblind } : {}),
            ...(dyscalculia !== undefined ? { dyscalculia } : {}),
          }
        : undefined;

    const instance = plugin.createInstance(
      config,
      locale,
      sound,
      resolvedOptions,
    );
    instanceRef.current = instance;

    const unsubHud = instance.subscribeHud((next) => {
      setSnapshot(next);
      onHudUpdateRef.current?.(next);
      for (const listener of Array.from(hudListenersRef.current)) {
        listener(next);
      }
    });

    const unsubComplete = instance.onComplete((result) => {
      onCompleteRef.current?.(result);
      for (const listener of Array.from(completeListenersRef.current)) {
        listener(result);
      }
    });

    if (autoStart) {
      instance.start();
    } else {
      setSnapshot(instance.getSnapshot());
    }

    return () => {
      unsubHud();
      unsubComplete();
      instance.dispose();
      if (instanceRef.current === instance) {
        instanceRef.current = null;
      }
    };
  }, [
    plugin,
    config,
    locale,
    sound,
    autoStart,
    modeOverride,
    startDifficulty,
    goalScore,
    soundEnabled,
    ttsEnabled,
    colorblind,
    dyscalculia,
  ]);

  return {
    host: hostRef.current,
    snapshot,
    instanceRef,
  };
}

export function CanvasHost<TParams = unknown>(
  props: CanvasHostProps<TParams>,
): React.JSX.Element {
  const {
    plugin,
    config,
    locale,
    sound,
    launchOptions,
    autoStart = true,
    onHudUpdate,
    onComplete,
    onHostReady,
    className,
    ariaLabel,
  } = props;

  const modeOverride = launchOptions?.modeOverride;
  const startDifficulty = launchOptions?.startDifficulty;
  const goalScore = launchOptions?.goalScore;
  const soundEnabled = launchOptions?.soundEnabled;
  const ttsEnabled = launchOptions?.ttsEnabled;
  const colorblind = launchOptions?.colorblind;
  const dyscalculia = launchOptions?.dyscalculia;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sizeRef = useRef<CanvasSize>(DEFAULT_FALLBACK_SIZE);
  const onHostReadyRef = useRef(onHostReady);
  onHostReadyRef.current = onHostReady;

  const { host, instanceRef } = useExerciseHost({
    plugin,
    config,
    locale,
    sound,
    launchOptions,
    autoStart,
    onHudUpdate,
    onComplete,
  });

  useEffect(() => {
    onHostReadyRef.current?.(host);
  }, [host]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;

    const applyResize = () => {
      const nextSize = measureContainer(container);
      sizeRef.current = nextSize;
      if (canvas) {
        canvas.width = Math.max(1, Math.floor(nextSize.width * nextSize.dpr));
        canvas.height = Math.max(1, Math.floor(nextSize.height * nextSize.dpr));
        try {
          const ctx = canvas.getContext('2d');
          if (ctx && typeof ctx.setTransform === 'function') {
            ctx.setTransform(nextSize.dpr, 0, 0, nextSize.dpr, 0, 0);
          }
        } catch {
          // jsdom may not support 2d context
        }
      }
      instanceRef.current?.resize(nextSize);
    };

    applyResize();

    let observer: ResizeObserver | null = null;
    if (container && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        applyResize();
      });
      observer.observe(container);
    }

    const onWinResize = () => applyResize();
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', onWinResize);
    }

    let cancelled = false;
    let lastFrameMs: number | null = null;
    let scheduled: { handle: number; isRaf: boolean } | null = null;

    const step = (ts: number) => {
      if (cancelled) {
        return;
      }
      const inst = instanceRef.current;
      if (inst) {
        const dtMs =
          lastFrameMs === null ? 16 : Math.max(0, Math.min(100, ts - lastFrameMs));
        lastFrameMs = ts;
        inst.update(dtMs);

        if (canvas) {
          let ctx: CanvasRenderingContext2D | null = null;
          try {
            ctx = canvas.getContext('2d');
          } catch {
            ctx = null;
          }
          if (ctx) {
            inst.render(ctx, sizeRef.current);
          }
        }
      }
      if (!cancelled) {
        scheduled = scheduleFrame(step);
      }
    };

    scheduled = scheduleFrame(step);

    return () => {
      cancelled = true;
      if (scheduled) {
        cancelFrame(scheduled);
      }
      observer?.disconnect();
      if (typeof window !== 'undefined') {
        window.removeEventListener('resize', onWinResize);
      }
    };
  }, [
    instanceRef,
    plugin,
    config,
    locale,
    sound,
    autoStart,
    modeOverride,
    startDifficulty,
    goalScore,
    soundEnabled,
    ttsEnabled,
    colorblind,
    dyscalculia,
  ]);

  const toPointerEvent = (
    type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel',
    e: React.PointerEvent<HTMLCanvasElement>,
  ): CanvasInputEvent => {
    const canvas = canvasRef.current;
    const rect = canvas?.getBoundingClientRect();
    const x =
      rect && Number.isFinite(rect.left) && rect.width > 0
        ? e.clientX - rect.left
        : e.clientX;
    const y =
      rect && Number.isFinite(rect.top) && rect.height > 0
        ? e.clientY - rect.top
        : e.clientY;
    return {
      type,
      x: Number.isFinite(x) ? x : 0,
      y: Number.isFinite(y) ? y : 0,
      pointerId: e.pointerId,
      button: e.button,
      timestampMs: e.timeStamp,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (canvas && typeof canvas.setPointerCapture === 'function') {
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // jsdom / synthetic pointer events may throw
      }
    }
    instanceRef.current?.handleInput(toPointerEvent('pointerdown', e));
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    instanceRef.current?.handleInput(toPointerEvent('pointermove', e));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (canvas && typeof canvas.releasePointerCapture === 'function') {
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        // ignore synthetic capture errors
      }
    }
    instanceRef.current?.handleInput(toPointerEvent('pointerup', e));
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    instanceRef.current?.handleInput(toPointerEvent('pointercancel', e));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    instanceRef.current?.handleInput({
      type: 'keydown',
      key: e.key,
      code: e.code,
      repeat: e.repeat,
      timestampMs: e.timeStamp,
    });
  };

  const handleKeyUp = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    instanceRef.current?.handleInput({
      type: 'keyup',
      key: e.key,
      code: e.code,
      repeat: e.repeat,
      timestampMs: e.timeStamp,
    });
  };

  return (
    <div
      ref={containerRef}
      className={className}
      style={{ width: '100%', height: '100%', position: 'relative' }}
    >
      <canvas
        ref={canvasRef}
        tabIndex={0}
        aria-label={ariaLabel ?? config.id}
        data-testid="exercise-canvas"
        style={{
          touchAction: 'none',
          width: '100%',
          height: '100%',
          display: 'block',
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onKeyDown={handleKeyDown}
        onKeyUp={handleKeyUp}
      />
    </div>
  );
}
