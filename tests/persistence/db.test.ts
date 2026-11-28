import { describe, it, expect, beforeEach } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import {
  BrainTrainDatabase,
  DB_NAME,
  DB_VERSION,
  LOCAL_STORAGE_PREFIX,
  STORE_SCHEMAS,
} from '../../src/persistence/index.ts';

describe('BrainTrainDatabase storage engine & fallbacks', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('T1: initializes IndexedDB v1 with all 8 object stores and indexes', async () => {
    const idb = new IDBFactory();
    const db = new BrainTrainDatabase({
      dbName: `${DB_NAME}_t1`,
      idbFactory: idb,
      storage: localStorage,
    });

    const mode = await db.init();
    expect(mode).toBe('indexeddb');
    expect(db.getBackendMode()).toBe('indexeddb');

    await db.put('profile', { id: 'local', language: 'hu' });
    const loaded = await db.get<{ id: string; language: string }>(
      'profile',
      'local',
    );
    expect(loaded).toEqual({ id: 'local', language: 'hu' });
    db.close();

    // Verify raw IDB schema has all 8 stores and their indexes
    const rawDb = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = idb.open(`${DB_NAME}_t1`, DB_VERSION);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });

    expect(rawDb.objectStoreNames.length).toBe(8);
    const tx = rawDb.transaction(
      STORE_SCHEMAS.map((s) => s.name),
      'readonly',
    );
    for (const schema of STORE_SCHEMAS) {
      expect(rawDb.objectStoreNames.contains(schema.name)).toBe(true);
      const store = tx.objectStore(schema.name);
      for (const idx of schema.indexes) {
        expect(store.indexNames.contains(idx.name)).toBe(true);
      }
    }
    rawDb.close();
  });

  it('T2: falls back automatically to localstorage when idbFactory is null or fails', async () => {
    const db1 = new BrainTrainDatabase({
      idbFactory: null,
      storage: localStorage,
    });
    expect(await db1.init()).toBe('localstorage');
    await db1.put('achievements', { id: 'first_workout', unlockedAt: 1000 });
    db1.close();

    // Second instance sharing the same Storage reads persisted records
    const failingIdb = {
      open: () => {
        throw new DOMException('Blocked', 'SecurityError');
      },
    } as unknown as IDBFactory;

    const db2 = new BrainTrainDatabase({
      idbFactory: failingIdb,
      storage: localStorage,
    });
    expect(await db2.init()).toBe('localstorage');
    const rec = await db2.get<{ id: string; unlockedAt: number }>(
      'achievements',
      'first_workout',
    );
    expect(rec).toEqual({ id: 'first_workout', unlockedAt: 1000 });
    db2.close();
  });

  it('T3: falls back to memory mode without throwing when both IDB and localStorage fail', async () => {
    const throwingStorage = {
      length: 0,
      clear: () => {},
      getItem: () => null,
      key: () => null,
      removeItem: () => {},
      setItem: () => {
        throw new DOMException('QuotaExceededError', 'QuotaExceededError');
      },
    } satisfies Storage;

    const db = new BrainTrainDatabase({
      idbFactory: null,
      storage: throwingStorage,
    });
    expect(await db.init()).toBe('memory');
    await db.put('profile', { id: 'local', theme: 'dark' });
    expect(await db.get('profile', 'local')).toEqual({
      id: 'local',
      theme: 'dark',
    });
    db.close();
  });

  it('T4: clearAll wipes all 8 IndexedDB object stores AND removes braintrain:v1:* keys from localStorage', async () => {
    const idb = new IDBFactory();
    const db = new BrainTrainDatabase({
      dbName: `${DB_NAME}_t4`,
      idbFactory: idb,
      storage: localStorage,
    });

    await db.init();
    await db.put('profile', { id: 'local' });
    await db.put('workout_results', { id: 'w1', groupId: 21, completedAt: 1 });
    await db.put('domain_scores', { id: 'd1', cycleId: 1, recordedAt: 1 });
    await db.put('statistics', { key: 'exercise:21', kind: 'exercise', updatedAt: 1 });
    await db.put('cycles', { cycleId: 1, status: 'active', startedAt: 1 });
    await db.put('sessions', { id: '1:1', cycleId: 1, completedAt: null });
    await db.put('cfq_results', { id: 'c1', cycleId: 2, completedAt: 1 });
    await db.put('achievements', { id: 'a1', unlockedAt: 1 });

    localStorage.setItem(`${LOCAL_STORAGE_PREFIX}store:profile`, '{"local":{}}');
    localStorage.setItem('unrelated.key', 'keep-me');

    await db.clearAll();

    for (const schema of STORE_SCHEMAS) {
      expect(await db.getAll(schema.name)).toHaveLength(0);
    }
    expect(localStorage.getItem(`${LOCAL_STORAGE_PREFIX}store:profile`)).toBeNull();
    expect(localStorage.getItem('unrelated.key')).toBe('keep-me');
    db.close();
  });

  it('T4b: hydrates all localStorage stores into memory on mid-session QuotaExceededError without losing prior data', async () => {
    const storeMap = new Map<string, string>();
    const MAX_TOTAL_BYTES = 260;

    const boundedStorage: Storage = {
      get length() {
        return storeMap.size;
      },
      clear: () => storeMap.clear(),
      getItem: (k: string) => storeMap.get(k) ?? null,
      key: (idx: number) => Array.from(storeMap.keys())[idx] ?? null,
      removeItem: (k: string) => {
        storeMap.delete(k);
      },
      setItem: (k: string, v: string) => {
        const next = new Map(storeMap);
        next.set(k, v);
        let total = 0;
        for (const [ek, ev] of next.entries()) {
          total += ek.length + ev.length;
        }
        if (total > MAX_TOTAL_BYTES) {
          throw new DOMException('QuotaExceededError', 'QuotaExceededError');
        }
        storeMap.set(k, v);
      },
    };

    const db = new BrainTrainDatabase({
      idbFactory: null,
      storage: boundedStorage,
    });

    expect(await db.init()).toBe('localstorage');
    await db.put('profile', { id: 'local', language: 'en', ageGroup: 5 });
    await db.put('workout_results', {
      id: 'w1',
      groupId: 21,
      completedAt: 1000,
    });
    expect(db.getBackendMode()).toBe('localstorage');

    // Trigger QuotaExceededError on a larger write
    await db.put('workout_results', {
      id: 'w2',
      groupId: 25,
      completedAt: 2000,
      payload: 'x'.repeat(200),
    });

    expect(db.getBackendMode()).toBe('memory');
    expect(await db.get('profile', 'local')).toEqual({
      id: 'local',
      language: 'en',
      ageGroup: 5,
    });

    const workouts = await db.getAll<{ id: string }>('workout_results');
    expect(workouts.map((w) => w.id).sort()).toEqual(['w1', 'w2']);

    // Subsequent writes continue cleanly in memory
    await db.put('achievements', { id: 'a1', unlockedAt: 3000 });
    expect(await db.get('achievements', 'a1')).toEqual({
      id: 'a1',
      unlockedAt: 3000,
    });
    db.close();
  });

  it('T4c: safely stores, retrieves, and deletes __proto__, constructor, and prototype record keys in localStorage mode', async () => {
    const db = new BrainTrainDatabase({
      idbFactory: null,
      storage: localStorage,
    });
    expect(await db.init()).toBe('localstorage');

    const keys = ['__proto__', 'constructor', 'prototype'] as const;
    for (let i = 0; i < keys.length; i++) {
      await db.put('achievements', { id: keys[i], unlockedAt: 1000 + i });
    }

    expect(({} as Record<string, unknown>).unlockedAt).toBeUndefined();

    for (let i = 0; i < keys.length; i++) {
      expect(await db.get('achievements', keys[i])).toEqual({
        id: keys[i],
        unlockedAt: 1000 + i,
      });
    }

    const all = await db.getAll<{ id: string }>('achievements');
    expect(all.map((a) => a.id).sort()).toEqual([...keys].sort());

    await db.delete('achievements', '__proto__');
    expect(await db.get('achievements', '__proto__')).toBeUndefined();
    expect(await db.get('achievements', 'constructor')).toEqual({
      id: 'constructor',
      unlockedAt: 1001,
    });
    db.close();
  });
});
