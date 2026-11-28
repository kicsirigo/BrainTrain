import type { Locale } from '../config/types.ts';
import type { I18nService } from '../i18n/types.ts';
import type {
  AudioCueEvent,
  ISoundService,
  SoundToneType,
} from './types.ts';

export interface SoundServiceOptions {
  soundEnabled?: boolean;
  ttsEnabled?: boolean;
  i18n?: I18nService;
  defaultLocale?: Locale;
}

const SPOKEN_DIGITS_FALLBACK: Record<
  Locale,
  Record<1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9, string>
> = {
  hu: {
    1: 'egy',
    2: 'kettő',
    3: 'három',
    4: 'négy',
    5: 'öt',
    6: 'hat',
    7: 'hét',
    8: 'nyolc',
    9: 'kilenc',
  },
  en: {
    1: 'one',
    2: 'two',
    3: 'three',
    4: 'four',
    5: 'five',
    6: 'six',
    7: 'seven',
    8: 'eight',
    9: 'nine',
  },
};

interface ToneSpec {
  frequencies: number[];
  durationSec: number;
  type: OscillatorType;
  gain: number;
}

const TONE_PRESETS: Record<SoundToneType, ToneSpec> = {
  correct: { frequencies: [523.25, 659.25], durationSec: 0.14, type: 'sine', gain: 0.12 },
  wrong: { frequencies: [220, 185], durationSec: 0.18, type: 'triangle', gain: 0.12 },
  levelUp: { frequencies: [523.25, 659.25, 783.99], durationSec: 0.24, type: 'sine', gain: 0.14 },
  levelDown: { frequencies: [392, 329.63], durationSec: 0.2, type: 'triangle', gain: 0.12 },
  tick: { frequencies: [880], durationSec: 0.03, type: 'sine', gain: 0.05 },
  start: { frequencies: [523.25], durationSec: 0.12, type: 'sine', gain: 0.1 },
  finish: { frequencies: [523.25, 783.99, 1046.5], durationSec: 0.28, type: 'sine', gain: 0.14 },
  stimulus: { frequencies: [659.25], durationSec: 0.09, type: 'sine', gain: 0.1 },
};

export class SoundService implements ISoundService {
  private soundEnabled: boolean;
  private ttsEnabled: boolean;
  private readonly i18n?: I18nService;
  private readonly defaultLocale: Locale;
  private readonly listeners = new Set<(cue: AudioCueEvent) => void>();
  private audioCtx: AudioContext | null = null;
  private nextCueId = 1;
  private lastCueValue: AudioCueEvent | null = null;
  private disposed = false;

  constructor(options: SoundServiceOptions = {}) {
    this.soundEnabled = options.soundEnabled ?? true;
    this.ttsEnabled = options.ttsEnabled ?? true;
    this.i18n = options.i18n;
    this.defaultLocale = options.defaultLocale ?? 'hu';
  }

  setSoundEnabled(enabled: boolean): void {
    this.soundEnabled = Boolean(enabled);
  }

  setTtsEnabled(enabled: boolean): void {
    this.ttsEnabled = Boolean(enabled);
  }

  isSoundEnabled(): boolean {
    return this.soundEnabled;
  }

  isTtsEnabled(): boolean {
    return this.ttsEnabled;
  }

  getLastCue(): AudioCueEvent | null {
    return this.lastCueValue;
  }

  playTone(tone: SoundToneType): void {
    if (this.disposed) {
      return;
    }
    const lang = this.i18n?.getLanguage() ?? this.defaultLocale;
    let played = false;

    if (this.soundEnabled) {
      played = this.tryPlayWebAudioTone(tone);
    }

    this.emitCue({
      id: this.nextCueId++,
      kind: 'tone',
      tone,
      lang,
      spoken: played,
      timestamp: Date.now(),
    });
  }

  speakDigit(digit: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9, lang: Locale): void {
    if (this.disposed) {
      return;
    }
    const key = `games.Parita.cues.spokenDigits.${digit}`;
    let word = SPOKEN_DIGITS_FALLBACK[lang][digit];
    if (this.i18n && this.i18n.getLanguage() === lang) {
      const translated = this.i18n.t(key);
      if (translated && translated !== key) {
        word = translated;
      }
    }
    const spoken = this.ttsEnabled ? this.trySpeak(word, lang) : false;

    this.emitCue({
      id: this.nextCueId++,
      kind: 'speech',
      digit,
      text: word,
      lang,
      spoken,
      timestamp: Date.now(),
    });
  }

  speakText(text: string, lang: Locale): void {
    if (this.disposed) {
      return;
    }
    const spoken = this.ttsEnabled ? this.trySpeak(text, lang) : false;

    this.emitCue({
      id: this.nextCueId++,
      kind: 'speech',
      text,
      lang,
      spoken,
      timestamp: Date.now(),
    });
  }

  onAudioCue(listener: (cue: AudioCueEvent) => void): () => void {
    if (this.disposed) {
      return () => {};
    }
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    try {
      const synth = (globalThis as { speechSynthesis?: SpeechSynthesis })
        .speechSynthesis;
      if (synth && typeof synth.cancel === 'function') {
        synth.cancel();
      }
    } catch {
      // ignore in headless/restricted environments
    }

    if (this.audioCtx) {
      try {
        if (typeof this.audioCtx.close === 'function') {
          void this.audioCtx.close().catch(() => {});
        }
      } catch {
        // ignore close errors
      }
      this.audioCtx = null;
    }

    this.listeners.clear();
  }

  private emitCue(cue: AudioCueEvent): void {
    if (this.disposed) {
      return;
    }
    this.lastCueValue = cue;
    for (const listener of Array.from(this.listeners)) {
      if (this.disposed) {
        break;
      }
      listener(cue);
    }
  }

  private resolveAudioContext(): AudioContext | null {
    if (this.disposed) {
      return null;
    }
    if (this.audioCtx) {
      return this.audioCtx;
    }
    const g = globalThis as {
      AudioContext?: typeof AudioContext;
      webkitAudioContext?: typeof AudioContext;
    };
    const Ctx = g.AudioContext ?? g.webkitAudioContext;
    if (typeof Ctx !== 'function') {
      return null;
    }
    try {
      this.audioCtx = new Ctx();
      return this.audioCtx;
    } catch {
      return null;
    }
  }

  private tryPlayWebAudioTone(tone: SoundToneType): boolean {
    const ctx = this.resolveAudioContext();
    if (!ctx) {
      return false;
    }
    try {
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        void ctx.resume().catch(() => {});
      }
      const spec = TONE_PRESETS[tone];
      const stepDur = spec.durationSec / Math.max(1, spec.frequencies.length);
      const baseTime = ctx.currentTime ?? 0;

      for (let i = 0; i < spec.frequencies.length; i++) {
        const osc = ctx.createOscillator();
        const gainNode = ctx.createGain();
        osc.type = spec.type;
        osc.frequency.value = spec.frequencies[i];
        gainNode.gain.value = spec.gain;

        osc.connect(gainNode);
        gainNode.connect(ctx.destination);

        const startAt = baseTime + i * stepDur;
        const stopAt = startAt + stepDur;
        osc.start(startAt);
        osc.stop(stopAt);
      }
      return true;
    } catch {
      return false;
    }
  }

  private trySpeak(text: string, lang: Locale): boolean {
    try {
      const g = globalThis as {
        speechSynthesis?: SpeechSynthesis;
        SpeechSynthesisUtterance?: typeof SpeechSynthesisUtterance;
      };
      const synth = g.speechSynthesis;
      const Utterance = g.SpeechSynthesisUtterance;
      if (
        !synth ||
        typeof synth.speak !== 'function' ||
        typeof Utterance !== 'function'
      ) {
        return false;
      }

      const voices =
        typeof synth.getVoices === 'function' ? synth.getVoices() : [];
      const utterance = new Utterance(text);
      utterance.lang = lang === 'hu' ? 'hu-HU' : 'en-US';
      synth.speak(utterance);

      return voices.length > 0;
    } catch {
      return false;
    }
  }
}
