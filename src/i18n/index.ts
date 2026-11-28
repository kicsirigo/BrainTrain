export * from './types.ts';
export {
  LOCALE_STORAGE_KEY,
  DefaultI18nService,
  resolveInitialLocale,
  i18nService,
} from './i18nService.ts';
export { I18nProvider, useI18n, type UseI18nResult } from './react.tsx';
export {
  DefaultDictionaryService,
  normalizeDictionaryWord,
  dictionaryService,
} from './dictionaryService.ts';
export { huLocale } from './locales/hu.ts';
export { enLocale } from './locales/en.ts';
export { huDictionary } from './dictionaries/hu.ts';
export { enDictionary } from './dictionaries/en.ts';
