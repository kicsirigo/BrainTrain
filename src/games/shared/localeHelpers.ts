import type { Locale } from '../../config/types.ts';
import { enLocale } from '../../i18n/locales/en.ts';
import { huLocale } from '../../i18n/locales/hu.ts';
import type { LocaleMessages } from '../../i18n/types.ts';

export function getLocaleMessages(locale: Locale): LocaleMessages {
  return locale === 'hu' ? huLocale : enLocale;
}

export function getGameLocale<K extends keyof LocaleMessages['games']>(
  locale: Locale,
  gameId: K,
): LocaleMessages['games'][K] {
  return getLocaleMessages(locale).games[gameId];
}

export function getHudLocale(locale: Locale): LocaleMessages['workout']['hud'] {
  return getLocaleMessages(locale).workout.hud;
}

export function formatTemplate(
  template: string,
  params?: Record<string, string | number>,
): string {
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
