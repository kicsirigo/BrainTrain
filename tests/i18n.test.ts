import { describe, it, expect, beforeEach } from 'vitest';
import { createElement } from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import {
  DefaultI18nService,
  LOCALE_STORAGE_KEY,
  i18nService,
  huLocale,
  enLocale,
  huDictionary,
  enDictionary,
} from '../src/i18n/index.ts';
import { App } from '../src/App.tsx';

const MOJIBAKE_REGEX = /[õÕûÛãÃ\uFFFD]/;

function flattenStrings(obj: unknown, prefix = ''): Record<string, string> {
  const result: Record<string, string> = {};
  if (typeof obj === 'string') {
    result[prefix] = obj;
    return result;
  }
  if (Array.isArray(obj)) {
    obj.forEach((item, idx) => {
      Object.assign(result, flattenStrings(item, `${prefix}[${idx}]`));
    });
    return result;
  }
  if (obj && typeof obj === 'object') {
    for (const [key, val] of Object.entries(obj)) {
      const nextPrefix = prefix ? `${prefix}.${key}` : key;
      Object.assign(result, flattenStrings(val, nextPrefix));
    }
  }
  return result;
}

function extractPlaceholders(template: string): string[] {
  const matches = template.match(/\{([a-zA-Z0-9_]+)\}/g) ?? [];
  return Array.from(new Set(matches)).sort();
}

const EXPECTED_21_GAME_IDS = [
  'QuantumLeap',
  'PathFinder',
  'PathFinderReverse',
  'Rotator',
  'FormFusion',
  'MissingLink',
  'QuickSwitch',
  'Symbolism',
  'Memobox',
  'Shuffler',
  'WordSymbolMemory',
  'AlphabetSoup',
  'Wordsmith',
  'VerbalVoyager',
  'WordMemoBox',
  'ColorCraze',
  'Memoflow',
  'MathBlitz',
  'Formula',
  'ChainReaction',
  'Parita',
] as const;

describe('i18n parity, UTF-8 integrity, and formatting', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.lang = 'hu';
  });

  it('has 100% key parity and non-empty leaves between huLocale and enLocale', () => {
    const huFlat = flattenStrings(huLocale);
    const enFlat = flattenStrings(enLocale);

    const huKeys = Object.keys(huFlat).sort();
    const enKeys = Object.keys(enFlat).sort();

    expect(huKeys).toEqual(enKeys);
    expect(huKeys.length).toBeGreaterThan(250);

    for (const key of huKeys) {
      expect(huFlat[key].trim().length).toBeGreaterThan(0);
      expect(enFlat[key].trim().length).toBeGreaterThan(0);
    }
  });

  it('has 100% interpolation placeholder parity across all keys', () => {
    const huFlat = flattenStrings(huLocale);
    const enFlat = flattenStrings(enLocale);

    for (const key of Object.keys(huFlat)) {
      expect(extractPlaceholders(huFlat[key])).toEqual(
        extractPlaceholders(enFlat[key]),
      );
    }
  });

  it('contains zero mojibake and uses genuine Hungarian UTF-8 diacritics', () => {
    const allStrings = [
      ...Object.values(flattenStrings(huLocale)),
      ...Object.values(flattenStrings(enLocale)),
      ...Object.values(flattenStrings(huDictionary)),
      ...Object.values(flattenStrings(enDictionary)),
    ];

    for (const str of allStrings) {
      expect(MOJIBAKE_REGEX.test(str)).toBe(false);
    }

    const huSerialized = JSON.stringify(huLocale);
    expect(/[őŐűŰ]/.test(huSerialized)).toBe(true);
    expect(/[áéíóöúüÁÉÍÓÖÚÜ]/.test(huSerialized)).toBe(true);
  });

  it('includes all 25 CFQ items, 12 survey items, 21 games, and zero auth/paywall keys', () => {
    expect(Object.keys(huLocale.onboarding.cfq.items)).toHaveLength(25);
    expect(Object.keys(enLocale.onboarding.cfq.items)).toHaveLength(25);

    const surveyItems = Object.values(huLocale.onboarding.survey.items);
    expect(surveyItems).toHaveLength(12);
    for (const item of surveyItems) {
      expect(item.options.length).toBeGreaterThanOrEqual(2);
    }

    for (const gameId of EXPECTED_21_GAME_IDS) {
      expect(huLocale.games[gameId]).toBeDefined();
      expect(enLocale.games[gameId]).toBeDefined();
      expect(huLocale.games[gameId].title.trim().length).toBeGreaterThan(0);
      expect(huLocale.games[gameId].shortDesc.trim().length).toBeGreaterThan(0);
      expect(huLocale.games[gameId].instructions.trim().length).toBeGreaterThan(0);
      expect(huLocale.games[gameId].tutorial.trim().length).toBeGreaterThan(0);
      expect(Object.keys(huLocale.games[gameId].cues).length).toBeGreaterThan(0);
    }

    const forbiddenPattern =
      /\b(premium|passkey|oauth|billing|subscription|login|password)\b/i;
    const allNavOnboardingProfile = [
      ...Object.values(flattenStrings(huLocale.nav)),
      ...Object.values(flattenStrings(enLocale.nav)),
      ...Object.values(flattenStrings(huLocale.onboarding)),
      ...Object.values(flattenStrings(enLocale.onboarding)),
      ...Object.values(flattenStrings(huLocale.profile)),
      ...Object.values(flattenStrings(enLocale.profile)),
    ];
    for (const val of allNavOnboardingProfile) {
      expect(forbiddenPattern.test(val)).toBe(false);
    }
  });

  it('applies Hungarian singular-after-number and English pluralization rules', () => {
    const huSvc = new DefaultI18nService('hu');
    expect(huSvc.formatCount(0, 'exercise')).toBe('0 gyakorlat');
    expect(huSvc.formatCount(1, 'exercise')).toBe('1 gyakorlat');
    expect(huSvc.formatCount(5, 'exercise')).toBe('5 gyakorlat');
    expect(huSvc.formatCount(25, 'point')).toBe('25 pont');

    const enSvc = new DefaultI18nService('en');
    expect(enSvc.formatCount(0, 'exercise')).toBe('0 exercises');
    expect(enSvc.formatCount(1, 'exercise')).toBe('1 exercise');
    expect(enSvc.formatCount(5, 'exercise')).toBe('5 exercises');
    expect(enSvc.formatCount(1, 'day')).toBe('1 day');
    expect(enSvc.formatCount(7, 'day')).toBe('7 days');
  });

  it('returns Monday-first localized weekday shorts and range labels', () => {
    const huSvc = new DefaultI18nService('hu');
    expect(huSvc.getWeekdayShorts()).toEqual([
      'H',
      'K',
      'Sze',
      'Cs',
      'P',
      'Szo',
      'V',
    ]);
    expect(huSvc.getWeekdayRangeLabels()).toEqual({
      weekdays: 'H–P',
      weekend: 'Szo–V',
    });

    const enSvc = new DefaultI18nService('en');
    expect(enSvc.getWeekdayShorts()).toEqual([
      'M',
      'T',
      'W',
      'T',
      'F',
      'S',
      'S',
    ]);
    expect(enSvc.getWeekdayRangeLabels()).toEqual({
      weekdays: 'Mon–Fri',
      weekend: 'Sat–Sun',
    });
  });

  it('syncs <html lang>, persists to localStorage, and notifies subscribers reactively', () => {
    const svc = new DefaultI18nService('en');
    const seen: string[] = [];
    const unsubscribe = svc.subscribe((lang) => seen.push(lang));

    svc.setLanguage('hu');
    expect(document.documentElement.lang).toBe('hu');
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('hu');
    expect(seen).toEqual(['hu']);

    const restored = new DefaultI18nService();
    expect(restored.getLanguage()).toBe('hu');

    svc.setLanguage('en');
    expect(document.documentElement.lang).toBe('en');
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('en');
    expect(seen).toEqual(['hu', 'en']);

    unsubscribe();
    svc.setLanguage('hu');
    expect(seen).toEqual(['hu', 'en']);
  });

  it('interpolates parameters cleanly and formats numbers per locale', () => {
    const huSvc = new DefaultI18nService('hu');
    expect(
      huSvc.t('games.Memobox.cues.questionTemplate', {
        color: 'kék',
        shape: 'háromszög',
        box: 2,
      }),
    ).toBe('Hány kék háromszög van a(z) 2. dobozban?');

    expect(huSvc.formatNumber(1234.5)).toBe(
      new Intl.NumberFormat('hu-HU').format(1234.5),
    );

    const enSvc = new DefaultI18nService('en');
    expect(enSvc.formatNumber(1234.5)).toBe('1,234.5');
  });

  it('updates React UI immediately via useI18n() without page reload', async () => {
    i18nService.setLanguage('hu');
    render(createElement(App));
    await waitFor(() =>
      expect(screen.getByTestId('lang-en')).toBeInTheDocument(),
    );
    expect(screen.getByText('Edzés indítása')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('lang-en'));
    await waitFor(() =>
      expect(screen.getByText('Start Training')).toBeInTheDocument(),
    );
    expect(document.documentElement.lang).toBe('en');
  });

  it('guards non-finite inputs in formatDuration and formatPercent', () => {
    for (const lang of ['hu', 'en'] as const) {
      const svc = new DefaultI18nService(lang);
      expect(svc.formatDuration(Number.NaN)).toBe('00:00');
      expect(svc.formatDuration(Number.POSITIVE_INFINITY)).toBe('00:00');
      expect(svc.formatDuration(Number.NEGATIVE_INFINITY)).toBe('00:00');
      expect(svc.formatDuration(75)).toBe('01:15');

      expect(svc.formatPercent(Number.NaN)).toBe('0%');
      expect(svc.formatPercent(Number.POSITIVE_INFINITY)).toBe('0%');
      expect(svc.formatPercent(Number.NEGATIVE_INFINITY)).toBe('0%');
    }
  });
});
