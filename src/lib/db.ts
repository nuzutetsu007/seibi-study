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
  /** 每日新词上限（闪卡），默认 20；0 表示不限 */
  dailyNewCards?: number;
}

export const DEFAULT_SETTINGS: Settings = {
  showFurigana: true,
  fontSize: 'md',
  dailyNewCards: 20,
};

export const DEFAULT_DAILY_NEW_CARDS = 20;

/** 每日新词可选档位（0 = 不限）。 */
export const DAILY_NEW_CARDS_OPTIONS: { value: number; label: string }[] = [
  { value: 10, label: '10' },
  { value: 20, label: '20' },
  { value: 30, label: '30' },
  { value: 50, label: '50' },
  { value: 0, label: '不限' },
];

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

/** 本地数据写入后的变更事件名；云同步监听它来安排推送。 */
export const DATA_CHANGED_EVENT = 'seibi-data-changed';

/** 广播「本地学习数据已变更」（供云同步防抖推送用；不改变任何数据）。 */
export function notifyDataChanged(): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(DATA_CHANGED_EVENT));
  } catch {
    // 极端环境不支持 CustomEvent 时忽略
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
  const rawDaily = typeof src.dailyNewCards === 'number' && Number.isFinite(src.dailyNewCards)
    ? Math.max(0, Math.floor(src.dailyNewCards))
    : undefined;
  return {
    showFurigana: typeof src.showFurigana === 'boolean' ? src.showFurigana : DEFAULT_SETTINGS.showFurigana,
    fontSize: src.fontSize === 'lg' ? 'lg' : 'md',
    dailyNewCards: rawDaily ?? DEFAULT_DAILY_NEW_CARDS,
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
  notifyDataChanged();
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
  notifyDataChanged();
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
  notifyDataChanged();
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
  notifyDataChanged();
}

export async function removeVocab(term: string): Promise<void> {
  await (await getBackend()).del('vocab', term);
  notifyDataChanged();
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
  notifyDataChanged();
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
  notifyDataChanged();
}

/**
 * 云同步专用：把合并后的记录逐条写回本地。
 * 只 put，不清空任何 store，也不碰 settings store（保留 last-reading 与闪卡当日计数）。
 * 不广播 data-changed（避免同步写入再次触发推送）。
 */
export async function applyMergedSync(
  data: Pick<BackupData, 'srs' | 'attempts' | 'units' | 'vocab' | 'notes'>,
): Promise<void> {
  const backend = await getBackend();
  const list = <T>(value: T[] | undefined): T[] => (Array.isArray(value) ? value : []);
  for (const item of list(data.srs)) await backend.put('srs', item);
  for (const item of list(data.attempts)) await backend.put('attempts', item);
  for (const item of list(data.units)) await backend.put('units', item);
  for (const item of list(data.vocab)) await backend.put('vocab', item);
  for (const item of list(data.notes)) await backend.put('notes', item);
}

export async function resetAll(): Promise<void> {
  const backend = await getBackend();
  for (const store of STORES) await backend.clear(store);
}

/* ------------------------------------------------------------------ */
/* 单词闪卡（独立区块；不改动上面既有函数行为）                          */
/* ------------------------------------------------------------------ */

/** 设置 store 里 'flashcards' 的当日计数（零迁移；未使用新 store）。 */
export interface FlashcardsDailyLog {
  date: string; // 'YYYY-MM-DD'（本地时区）
  newDone: number;
}

export function localDateKey(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export async function getFlashcardsDailyLog(): Promise<FlashcardsDailyLog> {
  try {
    const backend = await getBackend();
    const record = await backend.get<{ key: string; date?: unknown; newDone?: unknown }>(
      'settings',
      'flashcards',
    );
    const today = localDateKey();
    if (!record || record.date !== today) return { date: today, newDone: 0 };
    return {
      date: today,
      newDone: typeof record.newDone === 'number' && record.newDone > 0 ? Math.floor(record.newDone) : 0,
    };
  } catch (err) {
    console.warn('[flashcards] 读取每日计数失败', err);
    return { date: localDateKey(), newDone: 0 };
  }
}

export async function saveFlashcardsDailyLog(log: FlashcardsDailyLog): Promise<void> {
  try {
    const backend = await getBackend();
    await backend.put('settings', { key: 'flashcards', date: log.date, newDone: log.newDone });
    notifyDataChanged();
  } catch (err) {
    console.warn('[flashcards] 保存每日计数失败', err);
  }
}

/** 读取全部 vocab SRS 卡（kind === 'vocab' 或 id 前缀 v:）。 */
export async function getVocabSrsCards(): Promise<SrsCard[]> {
  const cards = await getSrsCards();
  return cards.filter((card) => card.kind === 'vocab' || card.id.startsWith('v:'));
}

/** 全部到期 vocab 卡（due <= now，按 due 升序）。 */
export async function getDueVocabCards(now: Date = new Date()): Promise<SrsCard[]> {
  const cards = await getVocabSrsCards();
  return cards
    .filter((card) => isDue(card, now))
    .sort((a, b) => Date.parse(a.due) - Date.parse(b.due));
}

/** vocab 卡的 itemId（去掉 v: 前缀，并对 term 做规范化）。 */
export function vocabIdOfCard(card: SrsCard): string {
  const raw = card.id.startsWith('v:') ? card.id.slice(2) : card.id;
  return raw.trim().replace(/[\s\u3000]+/g, ' ').toLowerCase();
}

/** 某天内已学过的 vocab 卡 term 集合（本地日期，用于今日已学 / 新卡计数互备）。 */
export function vocabTermsReviewedOn(cards: SrsCard[], dayKey: string): Set<string> {
  const out = new Set<string>();
  for (const card of cards) {
    if (!card.lastReviewedAt) continue;
    const d = new Date(card.lastReviewedAt);
    if (Number.isNaN(d.getTime())) continue;
    if (localDateKey(d) === dayKey) out.add(vocabIdOfCard(card));
  }
  return out;
}

/** 连续打卡天数：从今天（或昨天）往前数，有多少个连续日期出现过 vocab 复习。 */
export function computeVocabStreak(
  cards: SrsCard[],
  now: Date = new Date(),
): { streak: number; lastDay: string | null; activeDays: number } {
  const days = new Set<string>();
  for (const card of cards) {
    if (!card.lastReviewedAt) continue;
    const d = new Date(card.lastReviewedAt);
    if (Number.isNaN(d.getTime())) continue;
    days.add(localDateKey(d));
  }
  if (days.size === 0) return { streak: 0, lastDay: null, activeDays: 0 };

  // 从今天开始；如果今天还没学，则从昨天开始算（不打断昨天结束的 streak）
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let cursor = start;
  if (!days.has(localDateKey(cursor))) {
    cursor = new Date(cursor.getTime() - 24 * 60 * 60 * 1000);
    if (!days.has(localDateKey(cursor))) {
      const sorted = [...days].sort();
      return { streak: 0, lastDay: sorted[sorted.length - 1] ?? null, activeDays: days.size };
    }
  }
  let streak = 0;
  while (days.has(localDateKey(cursor))) {
    streak += 1;
    cursor = new Date(cursor.getTime() - 24 * 60 * 60 * 1000);
  }
  const sorted = [...days].sort();
  return { streak, lastDay: sorted[sorted.length - 1] ?? null, activeDays: days.size };
}

/** 今日已完成的 vocab 评价次数（按 lastReviewedAt 当天统计，含重复复习）。 */
export function vocabReviewsOn(cards: SrsCard[], dayKey: string): number {
  let count = 0;
  for (const card of cards) {
    if (!card.lastReviewedAt) continue;
    const d = new Date(card.lastReviewedAt);
    if (Number.isNaN(d.getTime())) continue;
    if (localDateKey(d) === dayKey) count += 1;
  }
  return count;
}
