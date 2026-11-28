import { useCallback, useSyncExternalStore, type ReactNode } from 'react';
import { i18nService } from './i18nService.ts';
import type { I18nService, Locale, PluralUnitKey, TranslationKey } from './types.ts';

export interface UseI18nResult {
  lang: Locale;
  setLanguage: (lang: Locale) => void;
  t: (
    key: TranslationKey | (string & {}),
    params?: Record<string, string | number>,
  ) => string;
  tPlural: (unit: PluralUnitKey, count: number) => string;
  formatCount: (count: number, unit: PluralUnitKey) => string;
  formatNumber: (n: number, opts?: Intl.NumberFormatOptions) => string;
  formatPercent: (ratio01: number, decimals?: number) => string;
  formatDuration: (seconds: number) => string;
  getWeekdayShorts: () => string[];
  getWeekdayRangeLabels: () => { weekdays: string; weekend: string };
}

export function I18nProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

export function useI18n(service: I18nService = i18nService): UseI18nResult {
  const subscribe = useCallback(
    (onStoreChange: () => void) => service.subscribe(onStoreChange),
    [service],
  );
  const getSnapshot = useCallback(() => service.getLanguage(), [service]);
  const lang = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  return {
    lang,
    setLanguage: (nextLang: Locale) => service.setLanguage(nextLang),
    t: (key, params) => service.t(key, params),
    tPlural: (unit, count) => service.tPlural(unit, count),
    formatCount: (count, unit) => service.formatCount(count, unit),
    formatNumber: (n, opts) => service.formatNumber(n, opts),
    formatPercent: (ratio01, decimals) => service.formatPercent(ratio01, decimals),
    formatDuration: (seconds) => service.formatDuration(seconds),
    getWeekdayShorts: () => service.getWeekdayShorts(),
    getWeekdayRangeLabels: () => service.getWeekdayRangeLabels(),
  };
}
