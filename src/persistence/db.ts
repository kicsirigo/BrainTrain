import type { StorageBackendMode } from './types.ts';

export const DB_NAME = 'braintrain_db';
export const DB_VERSION = 1;
export const LOCAL_STORAGE_PREFIX = 'braintrain:v1:';

export type StoreName =
  | 'profile'
  | 'workout_results'
  | 'domain_scores'
  | 'statistics'
  | 'cycles'
  | 'sessions'
  | 'cfq_results'
  | 'achievements';

interface IndexSchema {
  name: string;
  keyPath: string;
  unique?: boolean;
}

interface StoreSchema {
  name: StoreName;
  keyPath: string;
  indexes: IndexSchema[];
}

export const STORE_SCHEMAS: readonly StoreSchema[] = [
  {
    name: 'profile',
    keyPath: 'id',
    indexes: [],
  },
  {
    name: 'workout_results',
    keyPath: 'id',
    indexes: [
      { name: 'by_groupId', keyPath: 'groupId' },
      { name: 'by_completedAt', keyPath: 'completedAt' },
      { name: 'by_cycleId', keyPath: 'cycleId' },
      { name: 'by_mode', keyPath: 'mode' },
    ],
  },
  {
    name: 'domain_scores',
    keyPath: 'id',
    indexes: [
      { name: 'by_recordedAt', keyPath: 'recordedAt' },
      { name: 'by_cycleId', keyPath: 'cycleId' },
    ],
  },
  {
    name: 'statistics',
    keyPath: 'key',
    indexes: [
      { name: 'by_kind', keyPath: 'kind' },
      { name: 'by_updatedAt', keyPath: 'updatedAt' },
    ],
  },
  {
    name: 'cycles',
    keyPath: 'cycleId',
    indexes: [
      { name: 'by_status', keyPath: 'status' },
      { name: 'by_startedAt', keyPath: 'startedAt' },
    ],
  },
  {
    name: 'sessions',
    keyPath: 'id',
    indexes: [
      { name: 'by_cycleId', keyPath: 'cycleId' },
      { name: 'by_completedAt', keyPath: 'completedAt' },
    ],
  },
  {
    name: 'cfq_results',
    keyPath: 'id',
    indexes: [
      { name: 'by_completedAt', keyPath: 'completedAt' },
      { name: 'by_cycleId', keyPath: 'cycleId' },
    ],
  },
  {
    name: 'achievements',
    keyPath: 'id',
    indexes: [{ name: 'by_unlockedAt', keyPath: 'unlockedAt' }],
  },
];

const KEY_PATH_BY_STORE: Record<StoreName, string> = STORE_SCHEMAS.reduce(
  (acc, schema) => {
    acc[schema.name] = schema.keyPath;
    return acc;
  },
  {} as Record<StoreName, string>,
);

export interface DatabaseOptions {
  dbName?: string;
  idbFactory?: IDBFactory | null;
  storage?: Storage | null;
}

function getDefaultIdbFactory(): IDBFactory | null {
  try {
    return typeof globalThis !== 'undefined' && 'indexedDB' in globalThis
      ? (globalThis.indexedDB ?? null)
      : null;
  } catch {
    return null;
  }
}

function getDefaultStorage(): Storage | null {
  try {
    return typeof globalThis !== 'undefined' && 'localStorage' in globalThis
      ? (globalThis.localStorage ?? null)
      : null;
  } catch {
    return null;
  }
}

export class BrainTrainDatabase {
  private readonly dbName: string;
  private readonly idbFactory: IDBFactory | null;
  private readonly storage: Storage | null;

  private backendMode: StorageBackendMode = 'memory';
  private db: IDBDatabase | null = null;
  private initPromise: Promise<StorageBackendMode> | null = null;
  private initialized = false;
  private readonly memoryStores = new Map<StoreName, Map<string, unknown>>();

  constructor(options?: DatabaseOptions) {
    this.dbName = options?.dbName ?? DB_NAME;
    this.idbFactory =
      options && 'idbFactory' in options
        ? (options.idbFactory ?? null)
        : getDefaultIdbFactory();
    this.storage =
      options && 'storage' in options
        ? (options.storage ?? null)
        : getDefaultStorage();

    for (const schema of STORE_SCHEMAS) {
      this.memoryStores.set(schema.name, new Map());
    }
  }

  getBackendMode(): StorageBackendMode {
    return this.backendMode;
  }

  async init(): Promise<StorageBackendMode> {
    if (this.initialized) {
      return this.backendMode;
    }
    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = this.performInit();
    try {
      return await this.initPromise;
    } finally {
      this.initPromise = null;
    }
  }

  private async performInit(): Promise<StorageBackendMode> {
    if (this.idbFactory) {
      try {
        const openedDb = await this.openIndexedDb(this.idbFactory);
        this.db = openedDb;
        this.backendMode = 'indexeddb';
        this.initialized = true;
        return this.backendMode;
      } catch {
        this.db = null;
      }
    }

    if (this.probeLocalStorage()) {
      this.backendMode = 'localstorage';
      this.initialized = true;
      return this.backendMode;
    }

    this.backendMode = 'memory';
    this.initialized = true;
    return this.backendMode;
  }

  private openIndexedDb(factory: IDBFactory): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      let request: IDBOpenDBRequest;
      try {
        request = factory.open(this.dbName, DB_VERSION);
      } catch (err) {
        reject(err);
        return;
      }

      request.onupgradeneeded = () => {
        const database = request.result;
        for (const schema of STORE_SCHEMAS) {
          let objectStore: IDBObjectStore;
          if (!database.objectStoreNames.contains(schema.name)) {
            objectStore = database.createObjectStore(schema.name, {
              keyPath: schema.keyPath,
            });
          } else if (request.transaction) {
            objectStore = request.transaction.objectStore(schema.name);
          } else {
            continue;
          }

          for (const idx of schema.indexes) {
            if (!objectStore.indexNames.contains(idx.name)) {
              objectStore.createIndex(idx.name, idx.keyPath, {
                unique: Boolean(idx.unique),
              });
            }
          }
        }
      };

      request.onsuccess = () => {
        const database = request.result;
        database.onversionchange = () => {
          database.close();
          if (this.db === database) {
            this.db = null;
            this.initialized = false;
          }
        };
        resolve(database);
      };

      request.onerror = () => {
        reject(request.error ?? new Error('Failed to open IndexedDB'));
      };

      request.onblocked = () => {
        reject(new Error('IndexedDB open blocked'));
      };
    });
  }

  private probeLocalStorage(): boolean {
    if (!this.storage) {
      return false;
    }
    const probeKey = `${LOCAL_STORAGE_PREFIX}__probe__`;
    try {
      this.storage.setItem(probeKey, '1');
      const readBack = this.storage.getItem(probeKey);
      this.storage.removeItem(probeKey);
      return readBack === '1';
    } catch {
      return false;
    }
  }

  private getLocalStorageBucketKey(store: StoreName): string {
    return `${LOCAL_STORAGE_PREFIX}store:${store}`;
  }

  private readLocalStorageStore(store: StoreName): Record<string, unknown> {
    const safeBucket = Object.create(null) as Record<string, unknown>;
    if (!this.storage) {
      return safeBucket;
    }
    try {
      const raw = this.storage.getItem(this.getLocalStorageBucketKey(store));
      if (!raw) {
        return safeBucket;
      }
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        for (const key of Object.keys(parsed)) {
          const desc = Object.getOwnPropertyDescriptor(parsed, key);
          if (desc) {
            Object.defineProperty(safeBucket, key, {
              value: desc.value,
              enumerable: true,
              writable: true,
              configurable: true,
            });
          }
        }
      }
      return safeBucket;
    } catch {
      return safeBucket;
    }
  }

  private migrateLocalStorageToMemory(): void {
    for (const schema of STORE_SCHEMAS) {
      const mem = this.memoryStores.get(schema.name);
      if (!mem) {
        continue;
      }
      const existingBucket = this.readLocalStorageStore(schema.name);
      for (const key of Object.keys(existingBucket)) {
        const desc = Object.getOwnPropertyDescriptor(existingBucket, key);
        if (desc) {
          mem.set(key, this.cloneValue(desc.value));
        }
      }
    }
  }

  private writeLocalStorageStore(
    store: StoreName,
    bucket: Record<string, unknown>,
  ): boolean {
    if (!this.storage) {
      return false;
    }
    try {
      this.storage.setItem(
        this.getLocalStorageBucketKey(store),
        JSON.stringify(bucket),
      );
      return true;
    } catch {
      if (this.backendMode === 'localstorage') {
        this.migrateLocalStorageToMemory();
      }
      this.backendMode = 'memory';
      return false;
    }
  }

  private extractRecordKey(store: StoreName, value: unknown): string {
    const keyPath = KEY_PATH_BY_STORE[store];
    if (!value || typeof value !== 'object') {
      throw new Error(`Invalid record for store ${store}: expected object`);
    }
    const keyVal = (value as Record<string, unknown>)[keyPath];
    if (keyVal === undefined || keyVal === null) {
      throw new Error(
        `Invalid record for store ${store}: missing keyPath "${keyPath}"`,
      );
    }
    return String(keyVal);
  }

  private cloneValue<T>(value: T): T {
    if (typeof structuredClone === 'function') {
      return structuredClone(value);
    }
    return JSON.parse(JSON.stringify(value)) as T;
  }

  async get<T>(store: StoreName, key: IDBValidKey): Promise<T | undefined> {
    await this.init();

    if (this.backendMode === 'indexeddb' && this.db) {
      const database = this.db;
      return new Promise<T | undefined>((resolve, reject) => {
        const tx = database.transaction(store, 'readonly');
        const req = tx.objectStore(store).get(key);
        req.onsuccess = () => {
          resolve(req.result as T | undefined);
        };
        req.onerror = () => {
          reject(req.error ?? new Error(`IndexedDB get failed on ${store}`));
        };
      });
    }

    const strKey = String(key);
    if (this.backendMode === 'localstorage') {
      const bucket = this.readLocalStorageStore(store);
      if (Object.hasOwn(bucket, strKey)) {
        const desc = Object.getOwnPropertyDescriptor(bucket, strKey);
        return desc ? this.cloneValue(desc.value as T) : undefined;
      }
      return undefined;
    }

    const mem = this.memoryStores.get(store);
    const val = mem?.get(strKey);
    return val === undefined ? undefined : this.cloneValue(val as T);
  }

  async getAll<T>(store: StoreName): Promise<T[]> {
    await this.init();

    if (this.backendMode === 'indexeddb' && this.db) {
      const database = this.db;
      return new Promise<T[]>((resolve, reject) => {
        const tx = database.transaction(store, 'readonly');
        const req = tx.objectStore(store).getAll();
        req.onsuccess = () => {
          resolve((req.result ?? []) as T[]);
        };
        req.onerror = () => {
          reject(req.error ?? new Error(`IndexedDB getAll failed on ${store}`));
        };
      });
    }

    if (this.backendMode === 'localstorage') {
      const bucket = this.readLocalStorageStore(store);
      return Object.keys(bucket).map((k) => {
        const desc = Object.getOwnPropertyDescriptor(bucket, k);
        return this.cloneValue((desc ? desc.value : undefined) as T);
      });
    }

    const mem = this.memoryStores.get(store);
    return mem
      ? Array.from(mem.values()).map((item) => this.cloneValue(item as T))
      : [];
  }

  async put<T>(store: StoreName, value: T): Promise<void> {
    await this.init();

    if (this.backendMode === 'indexeddb' && this.db) {
      const database = this.db;
      return new Promise<void>((resolve, reject) => {
        const tx = database.transaction(store, 'readwrite');
        tx.objectStore(store).put(value);
        tx.oncomplete = () => resolve();
        tx.onerror = () => {
          reject(tx.error ?? new Error(`IndexedDB put failed on ${store}`));
        };
        tx.onabort = () => {
          reject(tx.error ?? new Error(`IndexedDB put aborted on ${store}`));
        };
      });
    }

    const strKey = this.extractRecordKey(store, value);
    const cloned = this.cloneValue(value);

    if (this.backendMode === 'localstorage') {
      const bucket = this.readLocalStorageStore(store);
      Object.defineProperty(bucket, strKey, {
        value: cloned,
        enumerable: true,
        writable: true,
        configurable: true,
      });
      if (this.writeLocalStorageStore(store, bucket)) {
        return;
      }
    }

    this.memoryStores.get(store)?.set(strKey, cloned);
  }

  async putMany<T>(store: StoreName, values: T[]): Promise<void> {
    if (values.length === 0) {
      return;
    }
    await this.init();

    if (this.backendMode === 'indexeddb' && this.db) {
      const database = this.db;
      return new Promise<void>((resolve, reject) => {
        const tx = database.transaction(store, 'readwrite');
        const objStore = tx.objectStore(store);
        for (const item of values) {
          objStore.put(item);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => {
          reject(tx.error ?? new Error(`IndexedDB putMany failed on ${store}`));
        };
        tx.onabort = () => {
          reject(tx.error ?? new Error(`IndexedDB putMany aborted on ${store}`));
        };
      });
    }

    if (this.backendMode === 'localstorage') {
      const bucket = this.readLocalStorageStore(store);
      for (const item of values) {
        const strKey = this.extractRecordKey(store, item);
        Object.defineProperty(bucket, strKey, {
          value: this.cloneValue(item),
          enumerable: true,
          writable: true,
          configurable: true,
        });
      }
      if (this.writeLocalStorageStore(store, bucket)) {
        return;
      }
    }

    const mem = this.memoryStores.get(store);
    if (mem) {
      for (const item of values) {
        const strKey = this.extractRecordKey(store, item);
        mem.set(strKey, this.cloneValue(item));
      }
    }
  }

  async delete(store: StoreName, key: IDBValidKey): Promise<void> {
    await this.init();

    if (this.backendMode === 'indexeddb' && this.db) {
      const database = this.db;
      return new Promise<void>((resolve, reject) => {
        const tx = database.transaction(store, 'readwrite');
        tx.objectStore(store).delete(key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => {
          reject(tx.error ?? new Error(`IndexedDB delete failed on ${store}`));
        };
      });
    }

    const strKey = String(key);
    if (this.backendMode === 'localstorage') {
      const bucket = this.readLocalStorageStore(store);
      if (Object.hasOwn(bucket, strKey)) {
        delete bucket[strKey];
      }
      if (this.writeLocalStorageStore(store, bucket)) {
        return;
      }
    }

    this.memoryStores.get(store)?.delete(strKey);
  }

  async clearStore(store: StoreName): Promise<void> {
    await this.init();

    if (this.backendMode === 'indexeddb' && this.db) {
      const database = this.db;
      await new Promise<void>((resolve, reject) => {
        const tx = database.transaction(store, 'readwrite');
        tx.objectStore(store).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => {
          reject(tx.error ?? new Error(`IndexedDB clearStore failed on ${store}`));
        };
      });
    }

    if (this.storage) {
      try {
        this.storage.removeItem(this.getLocalStorageBucketKey(store));
      } catch {
        // ignore storage errors on cleanup
      }
    }

    this.memoryStores.get(store)?.clear();
  }

  async clearAll(): Promise<void> {
    await this.init();

    if (this.backendMode === 'indexeddb' && this.db) {
      const database = this.db;
      const allStores = STORE_SCHEMAS.map((s) => s.name);
      await new Promise<void>((resolve, reject) => {
        const tx = database.transaction(allStores, 'readwrite');
        for (const storeName of allStores) {
          tx.objectStore(storeName).clear();
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => {
          reject(tx.error ?? new Error('IndexedDB clearAll failed'));
        };
      });
    }

    if (this.storage) {
      try {
        const keysToRemove: string[] = [];
        for (let i = 0; i < this.storage.length; i++) {
          const k = this.storage.key(i);
          if (k && k.startsWith(LOCAL_STORAGE_PREFIX)) {
            keysToRemove.push(k);
          }
        }
        for (const k of keysToRemove) {
          this.storage.removeItem(k);
        }
      } catch {
        // ignore storage errors on cleanup
      }
    }

    for (const map of this.memoryStores.values()) {
      map.clear();
    }
  }

  close(): void {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
    this.initialized = false;
    this.initPromise = null;
  }
}
