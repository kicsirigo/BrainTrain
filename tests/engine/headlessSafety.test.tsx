import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { configProvider } from '../../src/config/configProvider.ts';
import type { ExerciseLevelSpec } from '../../src/config/types.ts';
import {
  BaseExerciseController,
  CanvasHost,
  SoundService,
  type AudioCueEvent,
  type CanvasInputEvent,
  type CanvasSize,
  type ExerciseHost,
  type ExerciseRunResult,
  type HudSnapshot,
  type IExercisePlugin,
} from '../../src/engine/index.ts';
import { DefaultI18nService } from '../../src/i18n/i18nService.ts';

class TestCanvasController extends BaseExerciseController<unknown> {
  public renderedSizes: CanvasSize[] = [];
  public receivedInputs: CanvasInputEvent[] = [];

  protected override onInit(): void {}
  protected override onShowRound(_level: ExerciseLevelSpec<unknown>): void {
    this.transitionTo(3); // ExerciseState.INPUT
  }
  protected override onRender(
    _ctx: CanvasRenderingContext2D,
    size: CanvasSize,
  ): void {
    this.renderedSizes.push(size);
  }
  protected override onInput(event: CanvasInputEvent): void {
    this.receivedInputs.push(event);
  }
}

describe('Headless & jsdom safety (SoundService & CanvasHost)', () => {
  const originalAudioContext = Object.getOwnPropertyDescriptor(
    globalThis,
    'AudioContext',
  );
  const originalSpeechSynthesis = Object.getOwnPropertyDescriptor(
    globalThis,
    'speechSynthesis',
  );
  const originalUtterance = Object.getOwnPropertyDescriptor(
    globalThis,
    'SpeechSynthesisUtterance',
  );
  const originalResizeObserver = Object.getOwnPropertyDescriptor(
    globalThis,
    'ResizeObserver',
  );
  const originalRaf = Object.getOwnPropertyDescriptor(
    globalThis,
    'requestAnimationFrame',
  );
  const originalCaf = Object.getOwnPropertyDescriptor(
    globalThis,
    'cancelAnimationFrame',
  );
  const originalDpr = Object.getOwnPropertyDescriptor(
    window,
    'devicePixelRatio',
  );

  afterEach(() => {
    vi.useRealTimers();
    const restoreGlobal = (
      target: object,
      key: string,
      desc: PropertyDescriptor | undefined,
    ) => {
      if (desc) {
        Object.defineProperty(target, key, desc);
      } else {
        Reflect.deleteProperty(target, key);
      }
    };
    restoreGlobal(globalThis, 'AudioContext', originalAudioContext);
    restoreGlobal(globalThis, 'speechSynthesis', originalSpeechSynthesis);
    restoreGlobal(globalThis, 'SpeechSynthesisUtterance', originalUtterance);
    restoreGlobal(globalThis, 'ResizeObserver', originalResizeObserver);
    restoreGlobal(globalThis, 'requestAnimationFrame', originalRaf);
    restoreGlobal(globalThis, 'cancelAnimationFrame', originalCaf);
    restoreGlobal(window, 'devicePixelRatio', originalDpr);
  });

  it('runs SoundService safely in bare jsdom without AudioContext or speechSynthesis and emits AudioCueEvents', () => {
    const sound = new SoundService();
    const cues: AudioCueEvent[] = [];
    sound.onAudioCue((c) => cues.push(c));

    sound.playTone('correct');
    sound.speakDigit(3, 'hu');
    sound.speakDigit(7, 'en');
    sound.speakText('Teszt', 'hu');
    sound.dispose();

    expect(cues).toHaveLength(4);
    expect(cues[0]).toMatchObject({ kind: 'tone', tone: 'correct', spoken: false });
    expect(cues[1]).toMatchObject({
      kind: 'speech',
      digit: 3,
      text: 'három',
      lang: 'hu',
      spoken: false,
    });
    expect(cues[2]).toMatchObject({
      kind: 'speech',
      digit: 7,
      text: 'seven',
      lang: 'en',
      spoken: false,
    });
  });

  it('handles suspended AudioContext with failing resume() and empty speechSynthesis voices cleanly', () => {
    const fakeOsc = {
      type: 'sine' as OscillatorType,
      frequency: { value: 440 },
      connect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
    };
    const fakeGain = {
      gain: { value: 0.1 },
      connect: vi.fn(),
    };
    class FakeAudioContext {
      state = 'suspended';
      currentTime = 0;
      destination = {};
      resume = vi.fn().mockRejectedValue(new Error('autoplay blocked'));
      createOscillator = vi.fn(() => fakeOsc);
      createGain = vi.fn(() => fakeGain);
      close = vi.fn().mockResolvedValue(undefined);
    }

    const speakMock = vi.fn();
    const cancelMock = vi.fn();
    class FakeUtterance {
      text: string;
      lang = '';
      constructor(text: string) {
        this.text = text;
      }
    }

    Object.defineProperty(globalThis, 'AudioContext', {
      configurable: true,
      writable: true,
      value: FakeAudioContext,
    });
    Object.defineProperty(globalThis, 'speechSynthesis', {
      configurable: true,
      writable: true,
      value: {
        speak: speakMock,
        cancel: cancelMock,
        getVoices: () => [],
      },
    });
    Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', {
      configurable: true,
      writable: true,
      value: FakeUtterance,
    });

    const sound = new SoundService({ soundEnabled: true, ttsEnabled: true });
    const cues: AudioCueEvent[] = [];
    sound.onAudioCue((c) => cues.push(c));

    sound.playTone('levelUp');
    sound.speakDigit(5, 'hu');
    expect(speakMock).toHaveBeenCalledTimes(1);
    expect(cues[0].spoken).toBe(true);
    // Empty voices -> visual fallback badge remains needed (spoken: false)
    expect(cues[1].spoken).toBe(false);

    sound.setSoundEnabled(false);
    sound.setTtsEnabled(false);
    sound.playTone('wrong');
    sound.speakDigit(2, 'en');
    expect(cues[2].spoken).toBe(false);
    expect(cues[3].spoken).toBe(false);
    expect(speakMock).toHaveBeenCalledTimes(1);

    sound.dispose();
    expect(cancelMock).toHaveBeenCalledTimes(1);
  });

  it('mounts, handles pointer/keyboard input, aborts, and unmounts CanvasHost in bare jsdom (getContext null, 0x0 rect)', () => {
    vi.useFakeTimers();
    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const config = configProvider.getExerciseConfig(21, 'easy');
    let lastController: TestCanvasController | null = null;
    const plugin: IExercisePlugin = {
      meta: configProvider.getExerciseMeta(21),
      createInstance: (cfg, loc, snd, opts) => {
        lastController = new TestCanvasController(cfg, loc, snd, opts);
        return lastController;
      },
    };

    const hosts: ExerciseHost[] = [];
    const completedResults: ExerciseRunResult[] = [];

    const { unmount } = render(
      <CanvasHost
        plugin={plugin}
        config={config}
        locale="hu"
        sound={sound}
        onHostReady={(h) => {
          hosts.push(h);
        }}
        onComplete={(r) => {
          completedResults.push(r);
        }}
      />,
    );

    const canvas = screen.getByTestId('exercise-canvas');
    expect(canvas).toBeInTheDocument();
    expect(hosts).toHaveLength(1);
    const readyHost = hosts[0];
    expect(readyHost.getSnapshot()?.state).toBe(3);

    fireEvent.pointerDown(canvas, { clientX: 50, clientY: 60, pointerId: 1, button: 0 });
    fireEvent.keyDown(canvas, { key: 'Enter', code: 'Enter' });

    expect(lastController).not.toBeNull();
    expect(lastController!.receivedInputs.length).toBeGreaterThanOrEqual(2);
    expect(lastController!.receivedInputs[0]).toMatchObject({
      type: 'pointerdown',
      x: 50,
      y: 60,
    });

    readyHost.pause();
    expect(readyHost.getSnapshot()?.paused).toBe(true);
    readyHost.resume();
    expect(readyHost.getSnapshot()?.paused).toBe(false);

    readyHost.abort();
    expect(completedResults).toHaveLength(1);
    expect(completedResults[0].aborted).toBe(true);

    unmount();
    vi.advanceTimersByTime(100);
  });

  it('handles DPR=2, ResizeObserver, 2D context transform, and clean disconnect on unmount', () => {
    const disconnectSpy = vi.fn();
    let resizeCb: ResizeObserverCallback | null = null;
    class FakeResizeObserver {
      constructor(cb: ResizeObserverCallback) {
        resizeCb = cb;
      }
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = disconnectSpy;
    }

    const cancelRafSpy = vi.fn();
    const rafCallbacks: FrameRequestCallback[] = [];
    Object.defineProperty(globalThis, 'ResizeObserver', {
      configurable: true,
      writable: true,
      value: FakeResizeObserver,
    });
    Object.defineProperty(globalThis, 'requestAnimationFrame', {
      configurable: true,
      writable: true,
      value: (cb: FrameRequestCallback) => {
        rafCallbacks.push(cb);
        return rafCallbacks.length;
      },
    });
    Object.defineProperty(globalThis, 'cancelAnimationFrame', {
      configurable: true,
      writable: true,
      value: cancelRafSpy,
    });
    Object.defineProperty(window, 'devicePixelRatio', {
      configurable: true,
      writable: true,
      value: 2,
    });

    const setTransformSpy = vi.fn();
    const fakeCtx = { setTransform: setTransformSpy } as unknown as CanvasRenderingContext2D;
    const getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue(fakeCtx);
    const rectSpy = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue({
        width: 320,
        height: 440,
        left: 10,
        top: 20,
        right: 330,
        bottom: 460,
        x: 10,
        y: 20,
        toJSON: () => ({}),
      });

    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const config = configProvider.getExerciseConfig(21, 'medium');
    let controller: TestCanvasController | null = null;
    const plugin: IExercisePlugin = {
      meta: configProvider.getExerciseMeta(21),
      createInstance: (cfg, loc, snd, opts) => {
        controller = new TestCanvasController(cfg, loc, snd, opts);
        return controller;
      },
    };

    const { unmount } = render(
      <CanvasHost plugin={plugin} config={config} locale="en" sound={sound} />,
    );

    const canvas = screen.getByTestId('exercise-canvas') as HTMLCanvasElement;
    expect(canvas.width).toBe(640);
    expect(canvas.height).toBe(880);
    expect(setTransformSpy).toHaveBeenCalledWith(2, 0, 0, 2, 0, 0);

    // Step one rAF frame
    expect(rafCallbacks.length).toBeGreaterThan(0);
    rafCallbacks[0](16);
    expect(controller!.renderedSizes.length).toBe(1);
    expect(controller!.renderedSizes[0]).toEqual({ width: 320, height: 440, dpr: 2 });

    // Trigger ResizeObserver callback
    expect(resizeCb).not.toBeNull();
    rectSpy.mockReturnValue({
      width: 400,
      height: 500,
      left: 0,
      top: 0,
      right: 400,
      bottom: 500,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    resizeCb!([], {} as ResizeObserver);
    expect(canvas.width).toBe(800);
    expect(canvas.height).toBe(1000);

    unmount();
    expect(disconnectSpy).toHaveBeenCalledTimes(1);
    expect(cancelRafSpy).toHaveBeenCalled();

    getContextSpy.mockRestore();
    rectSpy.mockRestore();
  });

  it('prevents restart loops on inline launchOptions with onHudUpdate state and resizes recreated instances on primitive launchOptions changes', () => {
    const rectSpy = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue({
        width: 300,
        height: 400,
        left: 0,
        top: 0,
        right: 300,
        bottom: 400,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      });

    const sound = new SoundService({ soundEnabled: false, ttsEnabled: false });
    const config = configProvider.getExerciseConfig(21, 'easy');
    const createdInstances: Array<{
      controller: TestCanvasController;
      resizes: CanvasSize[];
      disposed: boolean;
    }> = [];

    class TrackingCanvasController extends TestCanvasController {
      private readonly record: {
        controller: TestCanvasController;
        resizes: CanvasSize[];
        disposed: boolean;
      };
      constructor(
        cfg: typeof config,
        loc: 'hu' | 'en',
        snd: SoundService,
        opts: Parameters<IExercisePlugin['createInstance']>[3],
      ) {
        super(cfg, loc, snd, opts);
        this.record = { controller: this, resizes: [], disposed: false };
        createdInstances.push(this.record);
      }
      override resize(size: CanvasSize): void {
        this.record.resizes.push(size);
        super.resize(size);
      }
      override dispose(): void {
        this.record.disposed = true;
        super.dispose();
      }
    }

    const plugin: IExercisePlugin = {
      meta: configProvider.getExerciseMeta(21),
      createInstance: (cfg, loc, snd, opts) =>
        new TrackingCanvasController(cfg, loc, snd as SoundService, opts),
    };

    function ParentHarness({ startDiff }: { startDiff: number }) {
      const [hud, setHud] = useState<HudSnapshot | null>(null);
      return (
        <div data-testid="hud-diff" data-diff={hud?.currentDifficulty ?? -1}>
          <CanvasHost
            plugin={plugin}
            config={config}
            locale="hu"
            sound={sound}
            launchOptions={{ startDifficulty: startDiff }}
            onHudUpdate={(snap) => setHud(snap)}
          />
        </div>
      );
    }

    const { rerender, unmount } = render(<ParentHarness startDiff={1} />);

    // Inline launchOptions={{ startDifficulty: 1 }} + setHud state update must NOT restart
    expect(createdInstances).toHaveLength(1);
    expect(createdInstances[0].disposed).toBe(false);
    expect(createdInstances[0].resizes).toEqual([
      { width: 300, height: 400, dpr: 1 },
    ]);
    expect(screen.getByTestId('hud-diff').getAttribute('data-diff')).toBe('1');

    // Re-rendering with a fresh inline object of identical primitive values also must NOT restart
    rerender(<ParentHarness startDiff={1} />);
    expect(createdInstances).toHaveLength(1);
    expect(createdInstances[0].disposed).toBe(false);

    // Changing a primitive launchOptions field recreates the instance AND applies container resize
    rerender(<ParentHarness startDiff={2} />);
    expect(createdInstances).toHaveLength(2);
    expect(createdInstances[0].disposed).toBe(true);
    expect(createdInstances[1].disposed).toBe(false);
    expect(createdInstances[1].resizes).toEqual([
      { width: 300, height: 400, dpr: 1 },
    ]);
    expect(screen.getByTestId('hud-diff').getAttribute('data-diff')).toBe('2');

    unmount();
    rectSpy.mockRestore();
  });

  it('uses explicit lang in SoundService.speakDigit even when i18n differs, and suppresses AudioContext creation after dispose()', () => {
    let audioCtxConstructions = 0;
    class CountingAudioContext {
      state = 'running';
      currentTime = 0;
      destination = {};
      constructor() {
        audioCtxConstructions += 1;
      }
      resume = vi.fn().mockResolvedValue(undefined);
      createOscillator = vi.fn(() => ({
        type: 'sine' as OscillatorType,
        frequency: { value: 440 },
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      }));
      createGain = vi.fn(() => ({
        gain: { value: 0.1 },
        connect: vi.fn(),
      }));
      close = vi.fn().mockResolvedValue(undefined);
    }

    Object.defineProperty(globalThis, 'AudioContext', {
      configurable: true,
      writable: true,
      value: CountingAudioContext,
    });

    const i18n = new DefaultI18nService('hu');
    const sound = new SoundService({
      soundEnabled: true,
      ttsEnabled: false,
      i18n,
    });
    const cues: AudioCueEvent[] = [];
    sound.onAudioCue((c) => cues.push(c));

    sound.speakDigit(4, 'en');
    expect(cues[0]).toMatchObject({
      kind: 'speech',
      digit: 4,
      lang: 'en',
      text: 'four',
    });

    sound.speakDigit(4, 'hu');
    expect(cues[1]).toMatchObject({
      kind: 'speech',
      digit: 4,
      lang: 'hu',
      text: 'négy',
    });

    // Dispose before ever creating an AudioContext
    sound.dispose();
    expect(audioCtxConstructions).toBe(0);

    // Post-dispose calls must be no-ops and must NOT instantiate AudioContext or emit cues
    sound.playTone('correct');
    sound.speakDigit(1, 'en');
    sound.speakText('hello', 'en');
    expect(audioCtxConstructions).toBe(0);
    expect(cues).toHaveLength(2);
  });
});
