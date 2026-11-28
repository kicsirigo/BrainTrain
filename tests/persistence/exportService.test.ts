import { describe, it, expect, beforeEach } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import {
  BrainTrainDatabase,
  DataExportService,
  ProfileRepository,
  WorkoutHistoryRepository,
  createStorageService,
  validateExportJson,
} from '../../src/persistence/index.ts';

describe('DataExportService & StorageService facade', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('T18: exportAllJson preserves Hungarian UTF-8 diacritics across all 8 stores with zero forbidden keys', async () => {
    const storage = createStorageService({
      dbName: 'bt_export_t18',
      idbFactory: new IDBFactory(),
    });

    await storage.updateProfile({
      language: 'hu',
      onboardingComplete: true,
    });
    await storage.saveWorkoutResult({
      id: 'w_utf8',
      groupId: 38,
      workoutId: 138,
      exerciseId: 'WordMemoBox',
      tier: 'medium',
      mode: 'normal',
      score: 2300,
      normalizedPerf: 0.65,
      internalScore: 6500,
      accuracy: 0.9,
      avgReactionMs: 850,
      startDifficulty: 2,
      reachedDifficulty: 5,
      goodRuns: 10,
      badRuns: 1,
      totalRounds: 11,
      correctRounds: 10,
      durationMs: 90_000,
      completedAt: 10_000,
    });
    await storage.unlockAchievement('first_workout', {
      unlockedAt: 10_000,
      metadata: { note: 'Árvíztűrő tükörfúrógép áéíóöőúüű ÁÉÍÓÖŐÚÜŰ' },
    });

    const json = await storage.exportAllJson();
    expect(json).toContain('Árvíztűrő tükörfúrógép áéíóöőúüű ÁÉÍÓÖŐÚÜŰ');

    const envelope = validateExportJson(json);
    expect(envelope.schemaVersion).toBe(1);
    expect(envelope.app).toBe('BrainTrain');
    expect(envelope.profile.id).toBe('local');
    expect(envelope.workoutResults).toHaveLength(1);
    expect(envelope.achievements).toHaveLength(1);
  });

  it('T19: validateExportJson rejects invalid JSON, bad schemaVersion, missing arrays, and forbidden auth/paywall keys', () => {
    expect(() => validateExportJson('{invalid')).toThrow(/Invalid JSON/i);

    expect(() =>
      validateExportJson(
        JSON.stringify({ schemaVersion: 2, app: 'BrainTrain' }),
      ),
    ).toThrow(/schemaVersion/i);

    expect(() =>
      validateExportJson(
        JSON.stringify({
          schemaVersion: 1,
          app: 'BrainTrain',
          exportedAt: 123,
          profile: { id: 'local' },
          workoutResults: [],
        }),
      ),
    ).toThrow(/Missing or invalid array/i);

    const validBase = {
      schemaVersion: 1,
      app: 'BrainTrain',
      exportedAt: 123,
      profile: { id: 'local', authToken: 'secret' },
      workoutResults: [],
      domainScores: [],
      statistics: [],
      cycles: [],
      sessions: [],
      cfqResults: [],
      achievements: [],
    };
    expect(() => validateExportJson(JSON.stringify(validBase))).toThrow(
      /authToken/,
    );

    const paywallInjected = {
      ...validBase,
      profile: { id: 'local', isPremium: true },
    };
    expect(() => validateExportJson(JSON.stringify(paywallInjected))).toThrow(
      /isPremium/,
    );
  });

  it('T20: resetAllData wipes data and importAllJson restores full snapshot in both IDB and localStorage fallback', async () => {
    for (const useIdb of [true, false]) {
      localStorage.clear();
      const storage = createStorageService({
        dbName: useIdb ? 'bt_export_t20_idb' : undefined,
        idbFactory: useIdb ? new IDBFactory() : null,
        storage: localStorage,
      });

      await storage.updateProfile({ language: 'en', ageGroup: 5 });
      await storage.saveCycle({
        cycleId: 1,
        intensity: 'normal',
        status: 'active',
        totalSessions: 4,
        exercisesPerSession: 5,
        completedSessions: 2,
        brainLevelAfter: 0,
        domainWeights: { 1: 0.25, 2: 0.25, 3: 0.25, 4: 0.25 },
        startedAt: 5000,
        completedAt: null,
      });
      await storage.unlockAchievement('first_assessment', { unlockedAt: 5100 });

      const exported = await storage.exportAllJson();
      await storage.resetAllData();

      const afterResetProfile = await storage.getProfile();
      expect(afterResetProfile.language).toBe('hu');
      expect(await storage.getActiveCycle()).toBeNull();
      expect(await storage.getAchievements()).toHaveLength(0);

      await storage.importAllJson(exported);
      const restoredProfile = await storage.getProfile();
      expect(restoredProfile.language).toBe('en');
      expect(restoredProfile.ageGroup).toBe(5);
      expect((await storage.getActiveCycle())?.completedSessions).toBe(2);
      expect(await storage.getAchievements()).toHaveLength(1);
    }
  });

  it('T21: validateExportJson rejects prototype-pollution keys and malformed array items', () => {
    const validBase = {
      schemaVersion: 1,
      app: 'BrainTrain',
      exportedAt: 123,
      profile: { id: 'local' },
      workoutResults: [],
      domainScores: [],
      statistics: [],
      cycles: [],
      sessions: [],
      cfqResults: [],
      achievements: [],
    };

    const protoInProfile = JSON.stringify({
      ...validBase,
    }).replace('"profile":{"id":"local"}', '"profile":{"id":"local","__proto__":{"isAdmin":true}}');
    expect(() => validateExportJson(protoInProfile)).toThrow(/__proto__/);

    const constructorInArray = JSON.stringify({
      ...validBase,
    }).replace(
      '"achievements":[]',
      '"achievements":[{"id":"a1","unlockedAt":1,"constructor":{"prototype":{"polluted":true}}}]',
    );
    expect(() => validateExportJson(constructorInArray)).toThrow(/constructor/);

    const prototypeKey = JSON.stringify({
      ...validBase,
      profile: { id: 'local', prototype: { x: 1 } },
    });
    expect(() => validateExportJson(prototypeKey)).toThrow(/prototype/);

    const nullArrayItem = JSON.stringify({
      ...validBase,
      workoutResults: [null],
    });
    expect(() => validateExportJson(nullArrayItem)).toThrow(/workoutResults\[0\]/);

    const badCycleKey = JSON.stringify({
      ...validBase,
      cycles: [{ status: 'active' }],
    });
    expect(() => validateExportJson(badCycleKey)).toThrow(/cycleId/);

    const emptyAchievementId = JSON.stringify({
      ...validBase,
      achievements: [{ id: '   ', unlockedAt: 1 }],
    });
    expect(() => validateExportJson(emptyAchievementId)).toThrow(/achievements\[0\]/);
  });

  it('T22: importAllJson is atomic and preserves existing data on validation or write failure', async () => {
    const db = new BrainTrainDatabase({
      dbName: 'bt_export_t22',
      idbFactory: new IDBFactory(),
    });
    const profileRepo = new ProfileRepository(db);
    const historyRepo = new WorkoutHistoryRepository(db);
    const exportService = new DataExportService(db, profileRepo, historyRepo);

    await profileRepo.updateProfile({ language: 'en', ageGroup: 7 });
    await historyRepo.unlockAchievement('legit', { unlockedAt: 5000 });

    // 1. Validation failure (e.g. null element inside array) must not wipe existing data
    const invalidPayload = JSON.stringify({
      schemaVersion: 1,
      app: 'BrainTrain',
      exportedAt: 999,
      profile: { id: 'local', language: 'hu', ageGroup: 2 },
      workoutResults: [null],
      domainScores: [],
      statistics: [],
      cycles: [],
      sessions: [],
      cfqResults: [],
      achievements: [],
    });

    await expect(exportService.importAllJson(invalidPayload)).rejects.toThrow();
    expect((await profileRepo.getProfile()).ageGroup).toBe(7);
    expect((await historyRepo.getAchievements()).map((a) => a.id)).toEqual([
      'legit',
    ]);

    // 2. Write failure mid-import must roll back to pre-import snapshot
    const validPayload = JSON.stringify({
      schemaVersion: 1,
      app: 'BrainTrain',
      exportedAt: 1000,
      profile: { id: 'local', language: 'hu', ageGroup: 2 },
      workoutResults: [],
      domainScores: [],
      statistics: [],
      cycles: [],
      sessions: [],
      cfqResults: [],
      achievements: [{ id: 'new_ach', unlockedAt: 1000 }],
    });

    const origPutMany = db.putMany.bind(db);
    let failOnce = true;
    db.putMany = async (store, values) => {
      if (failOnce && store === 'achievements') {
        failOnce = false;
        throw new Error('Simulated write failure');
      }
      return origPutMany(store, values);
    };

    await expect(exportService.importAllJson(validPayload)).rejects.toThrow(
      /Simulated write failure/,
    );
    expect((await profileRepo.getProfile()).ageGroup).toBe(7);
    expect((await profileRepo.getProfile()).language).toBe('en');
    expect((await historyRepo.getAchievements()).map((a) => a.id)).toEqual([
      'legit',
    ]);
    db.close();
  });
});
