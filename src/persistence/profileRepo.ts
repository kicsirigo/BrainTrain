import type { BrainTrainDatabase } from './db.ts';
import { assertNoForbiddenKeys } from './security.ts';
import type {
  AgeGroup,
  DomainId,
  LocalProfile,
  LocalProfilePatch,
} from './types.ts';

export function createDefaultProfile(now = Date.now()): LocalProfile {
  return {
    id: 'local',
    language: 'hu',
    ageGroup: 3,
    theme: 'light',
    intensity: 'normal',
    autonomy: 'auto',
    colorblind: false,
    dyscalculia: false,
    soundEnabled: true,
    ttsEnabled: true,
    domainFocus: {
      1: 25,
      2: 25,
      3: 25,
      4: 25,
    },
    onboardingComplete: false,
    cycle1Complete: false,
    createdAt: now,
    lastActiveAt: now,
    reminderWeekdayMin: 540,
    reminderWeekendMin: 600,
  };
}

function clampAgeGroup(val: number, fallback: AgeGroup = 3): AgeGroup {
  if (!Number.isFinite(val)) return fallback;
  const rounded = Math.round(val);
  if (rounded <= 1) return 1;
  if (rounded >= 8) return 8;
  return rounded as AgeGroup;
}

function clampReminderMinutes(val: number): number {
  if (!Number.isFinite(val)) return 540;
  return Math.max(360, Math.min(1440, Math.round(val)));
}

function sanitizeDomainFocus(
  input: Record<DomainId, number>,
  fallback: Record<DomainId, number>,
): Record<DomainId, number> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { ...fallback };
  }
  const domains: DomainId[] = [1, 2, 3, 4];
  const result = { ...fallback };
  for (const d of domains) {
    const val = input[d];
    if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
      result[d] = val;
    }
  }
  return result;
}

function sanitizeOnboardingAnswers(
  answers: Record<number, number>,
): Record<number, number> {
  if (!answers || typeof answers !== 'object' || Array.isArray(answers)) {
    return {};
  }
  const sanitized: Record<number, number> = {};
  for (const [k, v] of Object.entries(answers)) {
    const qId = Number(k);
    if (Number.isFinite(qId) && typeof v === 'number' && Number.isFinite(v)) {
      sanitized[qId] = v;
    }
  }
  return sanitized;
}

export class ProfileRepository {
  private readonly db: BrainTrainDatabase;

  constructor(db: BrainTrainDatabase) {
    this.db = db;
  }

  async getProfile(): Promise<LocalProfile> {
    const existing = await this.db.get<LocalProfile>('profile', 'local');
    if (existing) {
      return existing;
    }
    const seeded = createDefaultProfile();
    await this.db.put('profile', seeded);
    return seeded;
  }

  async updateProfile(patch: LocalProfilePatch): Promise<LocalProfile> {
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
      throw new Error('Profile patch must be a plain object');
    }
    assertNoForbiddenKeys(patch, 'patch');

    const current = await this.getProfile();
    const now = Date.now();
    const fallbackAge: AgeGroup = Number.isFinite(current.ageGroup)
      ? clampAgeGroup(current.ageGroup, 3)
      : 3;

    const nextAgeGroup =
      patch.ageGroup !== undefined
        ? clampAgeGroup(patch.ageGroup, fallbackAge)
        : fallbackAge;

    const nextWeekdayMin =
      patch.reminderWeekdayMin !== undefined
        ? clampReminderMinutes(patch.reminderWeekdayMin)
        : current.reminderWeekdayMin;

    const nextWeekendMin =
      patch.reminderWeekendMin !== undefined
        ? clampReminderMinutes(patch.reminderWeekendMin)
        : current.reminderWeekendMin;

    const nextDomainFocus =
      patch.domainFocus !== undefined
        ? sanitizeDomainFocus(patch.domainFocus, current.domainFocus)
        : current.domainFocus;

    const nextLanguage =
      patch.language === 'hu' || patch.language === 'en'
        ? patch.language
        : current.language;

    const nextTheme =
      patch.theme === 'light' || patch.theme === 'dark'
        ? patch.theme
        : current.theme;

    const nextIntensity =
      patch.intensity === 'easy' ||
      patch.intensity === 'normal' ||
      patch.intensity === 'intense' ||
      patch.intensity === 'max'
        ? patch.intensity
        : current.intensity;

    const nextAutonomy =
      patch.autonomy === 'auto' || patch.autonomy === 'ask'
        ? patch.autonomy
        : current.autonomy;

    const nextOnboardingSurveyAnswers =
      patch.onboardingSurveyAnswers !== undefined
        ? sanitizeOnboardingAnswers(patch.onboardingSurveyAnswers)
        : current.onboardingSurveyAnswers;

    const updated: LocalProfile = {
      id: 'local',
      language: nextLanguage,
      ageGroup: nextAgeGroup,
      theme: nextTheme,
      intensity: nextIntensity,
      autonomy: nextAutonomy,
      colorblind:
        typeof patch.colorblind === 'boolean'
          ? patch.colorblind
          : current.colorblind,
      dyscalculia:
        typeof patch.dyscalculia === 'boolean'
          ? patch.dyscalculia
          : current.dyscalculia,
      soundEnabled:
        typeof patch.soundEnabled === 'boolean'
          ? patch.soundEnabled
          : current.soundEnabled,
      ttsEnabled:
        typeof patch.ttsEnabled === 'boolean'
          ? patch.ttsEnabled
          : current.ttsEnabled,
      domainFocus: nextDomainFocus,
      onboardingComplete:
        typeof patch.onboardingComplete === 'boolean'
          ? patch.onboardingComplete
          : current.onboardingComplete,
      cycle1Complete:
        typeof patch.cycle1Complete === 'boolean'
          ? patch.cycle1Complete
          : current.cycle1Complete,
      createdAt: current.createdAt,
      lastActiveAt:
        typeof patch.lastActiveAt === 'number' &&
        Number.isFinite(patch.lastActiveAt)
          ? patch.lastActiveAt
          : now,
      reminderWeekdayMin: nextWeekdayMin,
      reminderWeekendMin: nextWeekendMin,
      ...(nextOnboardingSurveyAnswers !== undefined
        ? { onboardingSurveyAnswers: nextOnboardingSurveyAnswers }
        : {}),
    };

    await this.db.put('profile', updated);
    return updated;
  }

  async touchLastActive(timestamp = Date.now()): Promise<LocalProfile> {
    return this.updateProfile({ lastActiveAt: timestamp });
  }

  async saveOnboardingSurvey(
    answers: Record<number, number>,
  ): Promise<LocalProfile> {
    return this.updateProfile({
      onboardingSurveyAnswers: sanitizeOnboardingAnswers(answers),
    });
  }

  async resetProfile(): Promise<LocalProfile> {
    const fresh = createDefaultProfile();
    await this.db.put('profile', fresh);
    return fresh;
  }
}
