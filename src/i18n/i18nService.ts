import { enLocale } from './locales/en.ts';
import { huLocale } from './locales/hu.ts';
import type {
  I18nService,
  Locale,
  LocaleListener,
  LocaleMessages,
  PluralUnitKey,
  TranslationKey,
} from './types.ts';

export const LOCALE_STORAGE_KEY = 'braintrain.locale';

const LOCALES: Record<Locale, LocaleMessages> = {
  hu: huLocale,
  en: enLocale,
};

function getNestedValue(obj: unknown, path: string): string | undefined {
  const parts = path.split('.');
  let current: unknown = obj;
  for (const part of parts) {
    if (
      current === null ||
      current === undefined ||
      typeof current !== 'object' ||
      !Object.prototype.hasOwnProperty.call(current, part)
    ) {
      return undefined;
    }
    current = (current as Record<string, unknown>)[part];
  }
  return typeof current === 'string' ? current : undefined;
}

function readStoredLocale(): Locale | null {
  try {
    if (typeof localStorage === 'undefined') {
      return null;
    }
    const stored = localStorage.getItem(LOCALE_STORAGE_KEY);
    if (stored === 'hu' || stored === 'en') {
      return stored;
    }
    return null;
  } catch {
    return null;
  }
}

function writeStoredLocale(lang: Locale): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LOCALE_STORAGE_KEY, lang);
    }
  } catch {
    // ignore storage errors in restricted environments
  }
}

export function resolveInitialLocale(explicitInitialLang?: Locale): Locale {
  if (explicitInitialLang === 'hu' || explicitInitialLang === 'en') {
    return explicitInitialLang;
  }
  const stored = readStoredLocale();
  if (stored) {
    return stored;
  }
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.language === 'string'
  ) {
    if (navigator.language.toLowerCase().startsWith('hu')) {
      return 'hu';
    }
  }
  return 'en';
}

export class DefaultI18nService implements I18nService {
  private currentLang: Locale;
  private readonly listeners = new Set<LocaleListener>();
  private readonly enPluralRules = new Intl.PluralRules('en-US');

  constructor(initialLang?: Locale) {
    this.currentLang = resolveInitialLocale(initialLang);
    this.syncDocumentMeta(this.currentLang);
  }

  private syncDocumentMeta(lang: Locale): void {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
      const title = getNestedValue(LOCALES[lang], 'app.documentTitle');
      if (title) {
        document.title = title;
      }
    }
  }

  getLanguage(): Locale {
    return this.currentLang;
  }

  setLanguage(lang: Locale): void {
    if (lang !== 'hu' && lang !== 'en') {
      return;
    }
    const prev = this.currentLang;
    this.currentLang = lang;
    writeStoredLocale(lang);
    this.syncDocumentMeta(lang);

    if (prev !== lang) {
      for (const listener of Array.from(this.listeners)) {
        listener(lang);
      }
    }
  }

  subscribe(listener: LocaleListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  onLanguageChange(cb: LocaleListener): () => void {
    return this.subscribe(cb);
  }

  t(
    key: TranslationKey | (string & {}),
    params?: Record<string, string | number>,
  ): string {
    const primary = getNestedValue(LOCALES[this.currentLang], key);
    const template = primary ?? getNestedValue(LOCALES.en, key) ?? key;
    if (!params) {
      return template;
    }
    return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, token: string) => {
      if (Object.prototype.hasOwnProperty.call(params, token)) {
        return String(params[token]);
      }
      return match;
    });
  }

  tPlural(unit: PluralUnitKey, count: number): string {
    const forms = LOCALES[this.currentLang].plurals[unit];
    if (this.currentLang === 'hu') {
      // Hungarian uses singular noun forms after cardinal numbers (0, 1, 2, 5...)
      return forms.one;
    }
    const rule = this.enPluralRules.select(Math.abs(count));
    return rule === 'one' ? forms.one : forms.other;
  }

  formatCount(count: number, unit: PluralUnitKey): string {
    return `${this.formatNumber(count)} ${this.tPlural(unit, count)}`;
  }

  formatNumber(n: number, opts?: Intl.NumberFormatOptions): string {
    const localeTag = this.currentLang === 'hu' ? 'hu-HU' : 'en-US';
    return new Intl.NumberFormat(localeTag, opts).format(n);
  }

  formatPercent(ratio01: number, decimals = 0): string {
    if (!Number.isFinite(ratio01)) {
      return '0%';
    }
    const clamped = Math.max(0, Math.min(1, ratio01));
    const safeDecimals = Number.isFinite(decimals)
      ? Math.max(0, Math.min(20, Math.floor(decimals)))
      : 0;
    const localeTag = this.currentLang === 'hu' ? 'hu-HU' : 'en-US';
    return new Intl.NumberFormat(localeTag, {
      style: 'percent',
      minimumFractionDigits: safeDecimals,
      maximumFractionDigits: safeDecimals,
    }).format(clamped);
  }

  formatDuration(seconds: number): string {
    if (!Number.isFinite(seconds)) {
      return '00:00';
    }
    const safeSec = Math.max(0, Math.floor(seconds));
    const mins = Math.floor(safeSec / 60);
    const secs = safeSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  getWeekdayShorts(): string[] {
    if (this.currentLang === 'hu') {
      return ['H', 'K', 'Sze', 'Cs', 'P', 'Szo', 'V'];
    }
    return ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  }

  getWeekdayRangeLabels(): { weekdays: string; weekend: string } {
    return {
      weekdays: this.t('time.weekdaysRange'),
      weekend: this.t('time.weekendRange'),
    };
  }
}

export const i18nService = new DefaultI18nService();
