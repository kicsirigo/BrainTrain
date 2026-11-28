import { describe, it, expect, beforeEach } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import {
  BrainTrainDatabase,
  FORBIDDEN_KEYS,
  ProfileRepository,
} from '../../src/persistence/index.ts';

describe('ProfileRepository CRUD & zero-auth constraints', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('T5: seeds and persists default LocalProfile on first launch with zero auth/paywall properties', async () => {
    const db = new BrainTrainDatabase({
      dbName: 'bt_profile_t5',
      idbFactory: new IDBFactory(),
    });
    const repo = new ProfileRepository(db);

    const profile = await repo.getProfile();
    expect(profile.id).toBe('local');
    expect(profile.onboardingComplete).toBe(false);
    expect(profile.cycle1Complete).toBe(false);
    expect(profile.domainFocus).toEqual({ 1: 25, 2: 25, 3: 25, 4: 25 });

    for (const key of Object.keys(profile)) {
      expect(FORBIDDEN_KEYS.has(key)).toBe(false);
    }
    db.close();
  });

  it('T6: updates language, theme, accessibility flags, intensity, autonomy, and domainFocus while preserving id & createdAt', async () => {
    const db = new BrainTrainDatabase({
      dbName: 'bt_profile_t6',
      idbFactory: new IDBFactory(),
    });
    const repo = new ProfileRepository(db);
    const initial = await repo.getProfile();

    const updated = await repo.updateProfile({
      language: 'en',
      theme: 'dark',
      colorblind: true,
      dyscalculia: true,
      intensity: 'intense',
      autonomy: 'ask',
      domainFocus: { 1: 40, 2: 20, 3: 20, 4: 20 },
      onboardingComplete: true,
      lastActiveAt: initial.createdAt + 5000,
    });

    expect(updated.id).toBe('local');
    expect(updated.createdAt).toBe(initial.createdAt);
    expect(updated.lastActiveAt).toBe(initial.createdAt + 5000);
    expect(updated.language).toBe('en');
    expect(updated.theme).toBe('dark');
    expect(updated.colorblind).toBe(true);
    expect(updated.dyscalculia).toBe(true);
    expect(updated.intensity).toBe('intense');
    expect(updated.autonomy).toBe('ask');
    expect(updated.domainFocus).toEqual({ 1: 40, 2: 20, 3: 20, 4: 20 });
    db.close();
  });

  it('T7: clamps ageGroup to [1..8] and reminder minutes to [360..1440]', async () => {
    const db = new BrainTrainDatabase({
      dbName: 'bt_profile_t7',
      idbFactory: new IDBFactory(),
    });
    const repo = new ProfileRepository(db);

    const low = await repo.updateProfile({
      ageGroup: 0 as 1,
      reminderWeekdayMin: 120,
      reminderWeekendMin: 200,
    });
    expect(low.ageGroup).toBe(1);
    expect(low.reminderWeekdayMin).toBe(360);
    expect(low.reminderWeekendMin).toBe(360);

    const high = await repo.updateProfile({
      ageGroup: 12 as 8,
      reminderWeekdayMin: 1800,
      reminderWeekendMin: 2000,
    });
    expect(high.ageGroup).toBe(8);
    expect(high.reminderWeekdayMin).toBe(1440);
    expect(high.reminderWeekendMin).toBe(1440);
    db.close();
  });

  it('T8: saveOnboardingSurvey persists answers without modifying domainFocus', async () => {
    const db = new BrainTrainDatabase({
      dbName: 'bt_profile_t8',
      idbFactory: new IDBFactory(),
    });
    const repo = new ProfileRepository(db);
    await repo.updateProfile({ domainFocus: { 1: 10, 2: 30, 3: 30, 4: 30 } });

    const after = await repo.saveOnboardingSurvey({ 1: 2, 2: 0, 12: 3 });
    expect(after.onboardingSurveyAnswers).toEqual({ 1: 2, 2: 0, 12: 3 });
    expect(after.domainFocus).toEqual({ 1: 10, 2: 30, 3: 30, 4: 30 });
    db.close();
  });

  it('T9: retains updated profile fields across simulated browser reload', async () => {
    const sharedIdb = new IDBFactory();
    const db1 = new BrainTrainDatabase({
      dbName: 'bt_profile_t9',
      idbFactory: sharedIdb,
    });
    const repo1 = new ProfileRepository(db1);
    await repo1.updateProfile({
      language: 'en',
      theme: 'dark',
      cycle1Complete: true,
    });
    db1.close();

    const db2 = new BrainTrainDatabase({
      dbName: 'bt_profile_t9',
      idbFactory: sharedIdb,
    });
    const repo2 = new ProfileRepository(db2);
    const reloaded = await repo2.getProfile();
    expect(reloaded.language).toBe('en');
    expect(reloaded.theme).toBe('dark');
    expect(reloaded.cycle1Complete).toBe(true);
    db2.close();
  });

  it('T9b: guards NaN/Infinity ageGroup and rejects forbidden/prototype keys while whitelisting fields', async () => {
    const db = new BrainTrainDatabase({
      dbName: 'bt_profile_t9b',
      idbFactory: new IDBFactory(),
    });
    const repo = new ProfileRepository(db);
    await repo.updateProfile({ ageGroup: 5 });

    const afterNaN = await repo.updateProfile({ ageGroup: Number.NaN as 1 });
    expect(Number.isFinite(afterNaN.ageGroup)).toBe(true);
    expect(afterNaN.ageGroup).toBe(5);

    const afterInf = await repo.updateProfile({
      ageGroup: Number.POSITIVE_INFINITY as 1,
    });
    expect(Number.isFinite(afterInf.ageGroup)).toBe(true);
    expect(afterInf.ageGroup).toBe(5);

    await expect(
      repo.updateProfile({ isPremium: true } as never),
    ).rejects.toThrow(/isPremium/);

    await expect(
      repo.updateProfile({ authToken: 'secret' } as never),
    ).rejects.toThrow(/authToken/);

    const protoPatch = JSON.parse('{"__proto__":{"isAdmin":true}}');
    await expect(repo.updateProfile(protoPatch)).rejects.toThrow(/__proto__/);

    const patched = await repo.updateProfile({
      theme: 'dark',
      unexpectedField: 'should-not-persist',
    } as never);
    expect(patched.theme).toBe('dark');
    expect(
      Object.prototype.hasOwnProperty.call(patched, 'unexpectedField'),
    ).toBe(false);
    db.close();
  });

  it('T9c: handles null domainFocus and null onboardingSurveyAnswers gracefully without throwing TypeError', async () => {
    const db = new BrainTrainDatabase({
      dbName: 'bt_profile_t9c',
      idbFactory: new IDBFactory(),
    });
    const repo = new ProfileRepository(db);
    await repo.updateProfile({
      domainFocus: { 1: 40, 2: 20, 3: 20, 4: 20 },
    });

    const afterNullFocus = await repo.updateProfile({
      domainFocus: null as never,
    });
    expect(afterNullFocus.domainFocus).toEqual({
      1: 40,
      2: 20,
      3: 20,
      4: 20,
    });

    const afterNullSurvey = await repo.updateProfile({
      onboardingSurveyAnswers: null as never,
    });
    expect(afterNullSurvey.onboardingSurveyAnswers).toEqual({});

    const afterSaveNull = await repo.saveOnboardingSurvey(null as never);
    expect(afterSaveNull.onboardingSurveyAnswers).toEqual({});
    db.close();
  });
});
