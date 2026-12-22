/**
 * 本地学习数据层。
 * 优先 IndexedDB；不可用时降级到 localStorage；再不行就只用内存（仍可导出备份）。
 * 不依赖任何后端，不发送任何数据。
 */
import type { VocabItem } from '../types';
import { cardId, isDue, scheduleCard, type Grade, type SrsCard, type SrsKind } from './srs';

export type { Grade, SrsCard, SrsKind } from './srs';

const DB_NAME = 'seibi-study';
const DB_VERSION = 1;
const LS_KEY = 'seibi-study-data-v1';

type StoreName = 'settings' | 'srs' | 'attempts' | 'units' | 'vocab' | 'notes';
const STORES: StoreName[] = ['settings', 'srs', 'attempts', 'units', 'vocab', 'notes'];
const KEY_PATHS: Record<StoreName, string> = {
  settings: 'key',
  srs: 'id',
  attempts: 'id',
  units: 'unitId',
  vocab: 'term',
  notes: 'unitId',
};

export type StorageBackendKind = 'indexeddb' | 'localstorage' | 'memory';

export interface StorageInfo {
  backend: StorageBackendKind;
  persisted: boolean;
}

export interface Settings {
  showFurigana: boolean;
  fontSize: 'md' | 'lg';
}

export const DEFAULT_SETTINGS: Settings = {
  showFurigana: true,
  fontSize: 'md',
};

export type AttemptMode = 'practice' | 'review' | 'wrong';

export interface QuestionAttempt {
  id: string;
  questionId: string;
  chosen: number;
  correct: boolean;
  at: string;
  mode: AttemptMode;
}

export interface QuestionStat {
  total: number;
  correct: number;
  lastCorrect: boolean;
  lastAt: string;
  lastChosen: number;
}

export interface UnitProgress {
  unitId: string;
  pretestDone: boolean;
  pretestAnswer?: boolean;
  /** 已答对过的 check id 列表 */
  checksDone: string[];
  readDone: boolean;
  feynmanDone: boolean;
  updatedAt: string;
}

export interface FeynmanNote {
  unitId: string;
  text: string;
  updatedAt: string;
}

export interface VocabEntry extends VocabItem {
  addedAt: string;
}

export interface BackupData {
  version: 1;
  exportedAt: string;
  settings: Settings;
  srs: SrsCard[];
  attempts: QuestionAttempt[];
  units: UnitProgress[];
  vocab: VocabEntry[];
  notes: FeynmanNote[];
}

interface Backend {
  kind: StorageBackendKind;
  getAll<T>(store: StoreName): Promise<T[]>;
  get<T>(store: StoreName, key: string): Promise<T | undefined>;
  put<T>(store: StoreName, value: T): Promise<void>;
  del(store: StoreName, key: string): Promise<void>;
  clear(store: StoreName): Promise<void>;
}

function openIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    let req: IDBOpenDBRequest;
    try {
      req = indexedDB.open(DB_NAME, DB_VERSION);
    } catch (err) {
      reject(err);
      return;
    }
    const timer = setTimeout(() => reject(new Error('IndexedDB open timeout')), 4000);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const store of STORES) {
        if (!db.objectStoreNames.contains(store)) {
          db.createObjectStore(store, { keyPath: KEY_PATHS[store] });
        }
      }
    };
    req.onsuccess = () => {
      clearTimeout(timer);
      resolve(req.result);
    };
    req.onerror = () => {
      clearTimeout(timer);
      reject(req.error ?? new Error('IndexedDB open failed'));
    };
    req.onblocked = () => {
      clearTimeout(timer);
      reject(new Error('IndexedDB blocked'));
    };
  });
}

function wrapRequest<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'));
  });
}

class IdbBackend implements Backend {
  readonly kind = 'indexeddb' as const;

  constructor(private readonly db: IDBDatabase) {}

  private tx(store: StoreName, mode: IDBTransactionMode): IDBObjectStore {
    return this.db.transaction(store, mode).objectStore(store);
  }

  async getAll<T>(store: StoreName): Promise<T[]> {
    return wrapRequest(this.tx(store, 'readonly').getAll() as IDBRequest<T[]>);
  }

  async get<T>(store: StoreName, key: string): Promise<T | undefined> {
    return wrapRequest(this.tx(store, 'readonly').get(key) as IDBRequest<T | undefined>);
  }

  async put<T>(store: StoreName, value: T): Promise<void> {
    const tx = this.db.transaction(store, 'readwrite');
    await wrapRequest(tx.objectStore(store).put(value));
  }

  async del(store: StoreName, key: string): Promise<void> {
    const tx = this.db.transaction(store, 'readwrite');
    await wrapRequest(tx.objectStore(store).delete(key));
  }

  async clear(store: StoreName): Promise<void> {
    const tx = this.db.transaction(store, 'readwrite');
    await wrapRequest(tx.objectStore(store).clear());
  }
}

type Snapshot = Record<StoreName, unknown[]>;

function emptySnapshot(): Snapshot {
  return { settings: [], srs: [], attempts: [], units: [], vocab: [], notes: [] };
}

class MapBackend implements Backend {
  private readonly data: Record<StoreName, Map<string, unknown>>;

  constructor(
    readonly kind: 'localstorage' | 'memory',
    snapshot: Partial<Snapshot> = {},
  ) {
    this.data = {
      settings: new Map(),
      srs: new Map(),
      attempts: new Map(),
      units: new Map(),
      vocab: new Map(),
      notes: new Map(),
    };
    for (const store of STORES) {
      const items = Array.isArray(snapshot[store]) ? (snapshot[store] as Record<string, unknown>[]) : [];
      for (const item of items) {
        if (!item || typeof item !== 'object') continue;
        const key = item[KEY_PATHS[store]];
        if (typeof key === 'string') this.data[store].set(key, item);
      }
    }
  }

  private persist(): void {
    if (this.kind !== 'localstorage') return;
    try {
      const snapshot = this.snapshot();
      localStorage.setItem(LS_KEY, JSON.stringify(snapshot));
    } catch (err) {
      console.warn('[storage] localStorage write failed', err);
    }
  }

  private snapshot(): Snapshot {
    const out = emptySnapshot();
    for (const store of STORES) out[store] = [...this.data[store].values()];
    return out;
  }

  async getAll<T>(store: StoreName): Promise<T[]> {
    return [...this.data[store].values()] as T[];
  }

  async get<T>(store: StoreName, key: string): Promise<T | undefined> {
    return this.data[store].get(key) as T | undefined;
  }

  async put<T>(store: StoreName, value: T): Promise<void> {
    const record = value as Record<string, unknown>;
    const key = record[KEY_PATHS[store]];
    if (typeof key !== 'string') throw new Error(`Invalid key for store ${store}`);
    this.data[store].set(key, value);
    this.persist();
  }

  async del(store: StoreName, key: string): Promise<void> {
    this.data[store].delete(key);
    this.persist();
  }

  async clear(store: StoreName): Promise<void> {
    this.data[store].clear();
    this.persist();
  }
}

let backendPromise: Promise<Backend> | null = null;
let storageInfo: StorageInfo = { backend: 'memory', persisted: false };

async function createBackend(): Promise<Backend> {
  try {
    const db = await openIdb();
    const idb = new IdbBackend(db);
    const probeKey = '__probe__';
    await idb.put('settings', { key: probeKey, value: Date.now() });
    const probe = await idb.get<{ key: string; value: number }>('settings', probeKey);
    await idb.del('settings', probeKey);
    if (!probe) throw new Error('IndexedDB probe failed');
    return idb;
  } catch (err) {
    console.warn('[storage] IndexedDB 不可用，尝试降级:', err);
  }

  try {
    const probeKey = '__seibi_probe__';
    localStorage.setItem(probeKey, '1');
    localStorage.removeItem(probeKey);
    let snapshot: Partial<Snapshot> = {};
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) snapshot = JSON.parse(raw) as Partial<Snapshot>;
    } catch {
      snapshot = {};
    }
    return new MapBackend('localstorage', snapshot);
  } catch (err) {
    console.warn('[storage] localStorage 不可用，使用内存模式:', err);
    return new MapBackend('memory');
  }
}

async function getBackend(): Promise<Backend> {
  if (!backendPromise) {
    backendPromise = createBackend().then((backend) => {
      storageInfo = { ...storageInfo, backend: backend.kind };
      return backend;
    });
  }
  return backendPromise;
}

/** App 启动时调用一次，同时尝试申请持久化存储权限。 */
export async function initStorage(): Promise<StorageInfo> {
  const backend = await getBackend();
  let persisted = storageInfo.persisted;
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      await navigator.storage.persist();
    }
    if (typeof navigator !== 'undefined' && navigator.storage?.persisted) {
      persisted = await navigator.storage.persisted();
    }
  } catch {
    // 某些环境不支持持久化 API，忽略
  }
  storageInfo = { backend: backend.kind, persisted };
  return { ...storageInfo };
}

export async function getStorageInfo(): Promise<StorageInfo> {
  if (!backendPromise) return initStorage();
  await getBackend();
  return { ...storageInfo };
}

export async function runStorageSelfTest(): Promise<StorageInfo & { ok: boolean }> {
  const backend = await getBackend();
  const key = `__selftest_${Date.now()}`;
  const value = Math.random();
  let ok = false;
  try {
    await backend.put('settings', { key, value });
    const got = await backend.get<{ key: string; value: number }>('settings', key);
    await backend.del('settings', key);
    ok = got?.value === value;
  } catch (err) {
    console.warn('[storage] self-test failed', err);
  }
  return { backend: backend.kind, persisted: storageInfo.persisted, ok };
}

/* ------------------------------------------------------------------ */
/* 设置                                                                */
/* ------------------------------------------------------------------ */

function normalizeSettings(raw: unknown): Settings {
  const src = (raw && typeof raw === 'object' ? raw : {}) as Partial<Settings>;
  return {
    showFurigana: typeof src.showFurigana === 'boolean' ? src.showFurigana : DEFAULT_SETTINGS.showFurigana,
    fontSize: src.fontSize === 'lg' ? 'lg' : 'md',
  };
}

export async function getSettings(): Promise<Settings> {
  const backend = await getBackend();
  const record = await backend.get<{ key: string; settings?: unknown }>('settings', 'app');
  return normalizeSettings(record?.settings);
}

export async function saveSettings(patch: Partial<Settings>): Promise<Settings> {
  const current = await getSettings();
  const next = normalizeSettings({ ...current, ...patch });
  const backend = await getBackend();
  await backend.put('settings', { key: 'app', settings: next });
  return next;
}

/* ------------------------------------------------------------------ */
/* SRS                                                                 */
/* ------------------------------------------------------------------ */

export async function getSrsCards(): Promise<SrsCard[]> {
  return (await getBackend()).getAll<SrsCard>('srs');
}

export async function getSrsCard(kind: SrsKind, itemId: string): Promise<SrsCard | undefined> {
  return (await getBackend()).get<SrsCard>('srs', cardId(kind, itemId));
}

export async function saveSrsCard(card: SrsCard): Promise<void> {
  await (await getBackend()).put('srs', card);
}

/** 按评价更新一张卡并返回新卡。 */
export async function gradeCard(
  kind: SrsKind,
  itemId: string,
  grade: Grade,
  now: Date = new Date(),
): Promise<SrsCard> {
  const existing = await getSrsCard(kind, itemId);
  const card = scheduleCard(existing, kind, itemId, grade, now);
  await saveSrsCard(card);
  return card;
}

export async function getDueCards(now: Date = new Date()): Promise<SrsCard[]> {
  const cards = await getSrsCards();
  return cards.filter((card) => isDue(card, now)).sort((a, b) => Date.parse(a.due) - Date.parse(b.due));
}

/* ------------------------------------------------------------------ */
/* 答题记录                                                            */
/* ------------------------------------------------------------------ */

let attemptSeq = 0;

export async function addAttempt(input: {
  questionId: string;
  chosen: number;
  correct: boolean;
  mode: AttemptMode;
}): Promise<QuestionAttempt> {
  const record: QuestionAttempt = {
    id: `${Date.now()}-${++attemptSeq}-${Math.random().toString(36).slice(2, 7)}`,
    at: new Date().toISOString(),
    ...input,
  };
  await (await getBackend()).put('attempts', record);
  return record;
}

export async function getAttempts(): Promise<QuestionAttempt[]> {
  const all = await (await getBackend()).getAll<QuestionAttempt>('attempts');
  return all.sort((a, b) => a.at.localeCompare(b.at));
}

export async function getQuestionStats(): Promise<Record<string, QuestionStat>> {
  const attempts = await getAttempts();
  const stats: Record<string, QuestionStat> = {};
  for (const attempt of attempts) {
    const prev = stats[attempt.questionId];
    stats[attempt.questionId] = {
      total: (prev?.total ?? 0) + 1,
      correct: (prev?.correct ?? 0) + (attempt.correct ? 1 : 0),
      lastCorrect: attempt.correct,
      lastAt: attempt.at,
      lastChosen: attempt.chosen,
    };
  }
  return stats;
}

/** 错题本：最近一次作答是错的题目。 */
export async function getWrongQuestionIds(): Promise<string[]> {
  const stats = await getQuestionStats();
  return Object.entries(stats)
    .filter(([, stat]) => !stat.lastCorrect)
    .sort((a, b) => b[1].lastAt.localeCompare(a[1].lastAt))
    .map(([id]) => id);
}

/* ------------------------------------------------------------------ */
/* 阅读单元进度                                                        */
/* ------------------------------------------------------------------ */

function blankUnitProgress(unitId: string): UnitProgress {
  return {
    unitId,
    pretestDone: false,
    checksDone: [],
    readDone: false,
    feynmanDone: false,
    updatedAt: '',
  };
}

export async function getUnitProgress(unitId: string): Promise<UnitProgress> {
  const backend = await getBackend();
  const record = await backend.get<UnitProgress>('units', unitId);
  if (!record) return blankUnitProgress(unitId);
  return {
    ...blankUnitProgress(unitId),
    ...record,
    checksDone: Array.isArray(record.checksDone) ? record.checksDone : [],
  };
}

export async function patchUnitProgress(
  unitId: string,
  patch: Partial<Omit<UnitProgress, 'unitId'>>,
): Promise<UnitProgress> {
  const current = await getUnitProgress(unitId);
  const next: UnitProgress = {
    ...current,
    ...patch,
    unitId,
    updatedAt: new Date().toISOString(),
  };
  await (await getBackend()).put('units', next);
  return next;
}

export async function getAllUnitProgress(): Promise<Record<string, UnitProgress>> {
  const list = await (await getBackend()).getAll<UnitProgress>('units');
  const map: Record<string, UnitProgress> = {};
  for (const item of list) map[item.unitId] = item;
  return map;
}

/* ------------------------------------------------------------------ */
/* 阅读位置记忆                                                        */
/* ------------------------------------------------------------------ */

export interface LastReadingUnit {
  unitId: string;
  chapterId: string;
  openedAt: string;
}

const LAST_READING_KEY = 'reading';

function normalizeLastReading(raw: unknown): LastReadingUnit | null {
  if (!raw || typeof raw !== 'object') return null;
  const src = raw as Partial<LastReadingUnit>;
  if (typeof src.unitId !== 'string' || !src.unitId) return null;
  if (typeof src.chapterId !== 'string' || !src.chapterId) return null;
  if (typeof src.openedAt !== 'string' || !src.openedAt) return null;
  return { unitId: src.unitId, chapterId: src.chapterId, openedAt: src.openedAt };
}

/** 读取上一次打开的阅读单元；没有记录时返回 null。 */
export async function getLastReadingUnit(): Promise<LastReadingUnit | null> {
  const backend = await getBackend();
  const record = await backend.get<{ key: string; reading?: unknown }>('settings', LAST_READING_KEY);
  return normalizeLastReading(record?.reading);
}

/** 记录最近打开的阅读单元和打开时间（存于 settings store，不改变备份格式）。 */
export async function saveLastReadingUnit(
  unitId: string,
  chapterId: string,
  openedAt: string = new Date().toISOString(),
): Promise<LastReadingUnit> {
  const next: LastReadingUnit = { unitId, chapterId, openedAt };
  const backend = await getBackend();
  await backend.put('settings', { key: LAST_READING_KEY, reading: next });
  return next;
}

/* ------------------------------------------------------------------ */
/* 生词本                                                              */
/* ------------------------------------------------------------------ */

export async function getVocab(): Promise<VocabEntry[]> {
  const all = await (await getBackend()).getAll<VocabEntry>('vocab');
  return all.sort((a, b) => b.addedAt.localeCompare(a.addedAt));
}

export async function addVocab(item: VocabItem): Promise<void> {
  const entry: VocabEntry = { ...item, addedAt: new Date().toISOString() };
  await (await getBackend()).put('vocab', entry);
}

export async function removeVocab(term: string): Promise<void> {
  await (await getBackend()).del('vocab', term);
}

/* ------------------------------------------------------------------ */
/* 费曼笔记                                                            */
/* ------------------------------------------------------------------ */

export async function getFeynmanNote(unitId: string): Promise<string> {
  const record = await (await getBackend()).get<FeynmanNote>('notes', unitId);
  return record?.text ?? '';
}

export async function saveFeynmanNote(unitId: string, text: string): Promise<void> {
  const record: FeynmanNote = { unitId, text, updatedAt: new Date().toISOString() };
  await (await getBackend()).put('notes', record);
}

/* ------------------------------------------------------------------ */
/* 备份 / 恢复 / 重置                                                  */
/* ------------------------------------------------------------------ */

export async function exportBackup(): Promise<BackupData> {
  const backend = await getBackend();
  const [settings, srs, attempts, units, vocab, notes] = await Promise.all([
    getSettings(),
    backend.getAll<SrsCard>('srs'),
    backend.getAll<QuestionAttempt>('attempts'),
    backend.getAll<UnitProgress>('units'),
    backend.getAll<VocabEntry>('vocab'),
    backend.getAll<FeynmanNote>('notes'),
  ]);
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    settings,
    srs,
    attempts,
    units,
    vocab,
    notes,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

/** 导入备份；格式不对会抛错，原数据保持不动（先校验后清空）。 */
export async function importBackup(raw: unknown): Promise<void> {
  if (!isRecord(raw) || raw.version !== 1) {
    throw new Error('不是有效的备份文件（缺少 version: 1）');
  }
  const settings = normalizeSettings(raw.settings);
  const srs = asArray(raw.srs).filter(
    (x): x is SrsCard => isRecord(x) && typeof x.id === 'string' && typeof x.due === 'string',
  );
  const attempts = asArray(raw.attempts).filter(
    (x): x is QuestionAttempt =>
      isRecord(x) && typeof x.id === 'string' && typeof x.questionId === 'string',
  );
  const units = asArray(raw.units).filter(
    (x): x is UnitProgress => isRecord(x) && typeof x.unitId === 'string',
  );
  const vocab = asArray(raw.vocab).filter(
    (x): x is VocabEntry => isRecord(x) && typeof x.term === 'string',
  );
  const notes = asArray(raw.notes).filter(
    (x): x is FeynmanNote => isRecord(x) && typeof x.unitId === 'string',
  );

  const backend = await getBackend();
  for (const store of STORES) await backend.clear(store);
  await backend.put('settings', { key: 'app', settings });
  for (const item of srs) await backend.put('srs', item);
  for (const item of attempts) await backend.put('attempts', item);
  for (const item of units) await backend.put('units', item);
  for (const item of vocab) await backend.put('vocab', item);
  for (const item of notes) await backend.put('notes', item);
}

export async function resetAll(): Promise<void> {
  const backend = await getBackend();
  for (const store of STORES) await backend.clear(store);
}
