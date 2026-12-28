/**
 * Cloudflare Worker 云同步（个人使用；手机 + 电脑共用一份学习进度）。
 *
 * 同步策略是「按记录合并」而不是整包覆盖：拉取远端 → 与本地逐条合并 →
 * 把合并结果写回本地（只 put，不碰 settings store）→ 远端与合并结果实质不同才 PUT。
 * 配置（服务器地址 / 令牌 / 是否启用）只保存在本机浏览器的 localStorage，
 * 令牌不会进入源码或构建产物。
 *
 * 自动触发：
 *  - 本地数据写入（db.ts 派发 'seibi-data-changed'）→ 防抖约 4 秒后同步
 *  - 页面隐藏时若有待推送立即同步；页面可见且距上次同步超过 60 秒则同步
 *  - 网络恢复（window 'online'）→ 同步
 */
import {
  applyMergedSync,
  DATA_CHANGED_EVENT,
  exportBackup,
  type BackupData,
  type FeynmanNote,
  type QuestionAttempt,
  type UnitProgress,
  type VocabEntry,
} from './db';
import type { SrsCard, SrsKind } from './srs';

export const DEFAULT_SYNC_URL = 'https://seibi-sync.nuzutetsu007.workers.dev';

const CONFIG_KEY = 'seibi-sync-config-v1';
const STATUS_KEY = 'seibi-sync-status-v1';
const SYNC_DEBOUNCE_MS = 4000;
const VISIBLE_RESYNC_MS = 60_000;
const REQUEST_TIMEOUT_MS = 20_000;
const MAX_BODY_BYTES = 1024 * 1024;

export interface SyncConfig {
  url: string;
  token: string;
  enabled: boolean;
}

export type SyncState = 'off' | 'syncing' | 'ok' | 'error';

export interface SyncStatus {
  state: SyncState;
  /** 上次成功同步时间（ISO）；从未同步或已断开时为 null */
  lastSyncAt: string | null;
  lastError: string | null;
}

/** 参与合并 / 比较的五类记录。 */
export interface SyncData {
  srs: SrsCard[];
  attempts: QuestionAttempt[];
  units: UnitProgress[];
  vocab: VocabEntry[];
  notes: FeynmanNote[];
}

/* ------------------------------------------------------------------ */
/* localStorage 安全读写                                               */
/* ------------------------------------------------------------------ */

function readLS(key: string): string | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeLS(key: string, value: string | null): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // 隐私模式 / 配额已满：忽略，使用内存态
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/* ------------------------------------------------------------------ */
/* 配置                                                                */
/* ------------------------------------------------------------------ */

let memoryConfig: SyncConfig | null = null;
let memoryLastSyncAt: string | null = null;
let configRevision = 0;

function normalizeUrl(raw: string | undefined): string {
  let url = typeof raw === 'string' ? raw.trim() : '';
  if (!url) return DEFAULT_SYNC_URL;
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  return url.replace(/\/+$/, '');
}

function defaultConfig(): SyncConfig {
  return { url: DEFAULT_SYNC_URL, token: '', enabled: false };
}

export function getSyncConfig(): SyncConfig {
  const raw = readLS(CONFIG_KEY);
  if (raw !== null) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (isRecord(parsed)) {
        const config: SyncConfig = {
          url: normalizeUrl(typeof parsed.url === 'string' ? parsed.url : DEFAULT_SYNC_URL),
          token: typeof parsed.token === 'string' ? parsed.token.trim() : '',
          enabled: parsed.enabled === true,
        };
        memoryConfig = config;
        return { ...config };
      }
    } catch {
      // 损坏的配置当作未配置
    }
  }
  return memoryConfig ? { ...memoryConfig } : defaultConfig();
}

export function saveSyncConfig(patch: Partial<SyncConfig>): SyncConfig {
  const current = getSyncConfig();
  const next: SyncConfig = {
    url: normalizeUrl(patch.url !== undefined ? patch.url : current.url),
    token: (patch.token !== undefined ? patch.token : current.token).trim(),
    enabled: patch.enabled !== undefined ? Boolean(patch.enabled) : current.enabled,
  };
  if (next.url !== current.url || next.token !== current.token || next.enabled !== current.enabled) {
    configRevision += 1;
  }
  memoryConfig = next;
  writeLS(CONFIG_KEY, JSON.stringify(next));
  if (!next.enabled || !next.token) {
    setStatus({ state: 'off', lastError: null });
  }
  return { ...next };
}

/* ------------------------------------------------------------------ */
/* 状态                                                                */
/* ------------------------------------------------------------------ */

type SyncListener = (status: SyncStatus) => void;
const listeners = new Set<SyncListener>();

function readPersistedLastSync(): string | null {
  const raw = readLS(STATUS_KEY);
  if (raw) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (isRecord(parsed)) {
        if (typeof parsed.lastSyncAt === 'string') {
          memoryLastSyncAt = parsed.lastSyncAt;
          return parsed.lastSyncAt;
        }
        if (parsed.lastSyncAt === null) {
          memoryLastSyncAt = null;
          return null;
        }
      }
    } catch {
      // 忽略损坏的状态记录
    }
  }
  return memoryLastSyncAt;
}

let status: SyncStatus = {
  state: 'off',
  lastSyncAt: readPersistedLastSync(),
  lastError: null,
};

/** 上次尝试同步的时间（毫秒）；用于避免出错后切回页面时过于频繁地重试。 */
let lastAttemptMs = 0;

function notifyListeners(): void {
  for (const listener of [...listeners]) {
    try {
      listener({ ...status });
    } catch (err) {
      console.warn('[sync] status listener failed', err);
    }
  }
}

function setStatus(patch: Partial<SyncStatus>): void {
  const next: SyncStatus = { ...status, ...patch };
  const changed =
    next.state !== status.state ||
    next.lastSyncAt !== status.lastSyncAt ||
    next.lastError !== status.lastError;
  status = next;
  if (patch.lastSyncAt !== undefined) {
    memoryLastSyncAt = next.lastSyncAt;
    writeLS(STATUS_KEY, JSON.stringify({ lastSyncAt: next.lastSyncAt }));
  }
  if (changed) notifyListeners();
}

export function getSyncStatus(): SyncStatus {
  return { ...status };
}

export function subscribeSyncStatus(callback: SyncListener): () => void {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

/* ------------------------------------------------------------------ */
/* 合并（按记录、时间戳为准）                                          */
/* ------------------------------------------------------------------ */

function toTime(value: unknown): number {
  if (typeof value !== 'string' || !value) return -Infinity;
  const t = Date.parse(value);
  return Number.isNaN(t) ? -Infinity : t;
}

function num(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function normalizeKind(raw: unknown, id: string): SrsKind {
  if (raw === 'question' || raw === 'check' || raw === 'vocab') return raw;
  if (id.startsWith('c:')) return 'check';
  if (id.startsWith('v:')) return 'vocab';
  return 'question';
}

function normalizeSrs(raw: unknown): SrsCard | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.id !== 'string' || !raw.id) return null;
  if (typeof raw.due !== 'string' || !raw.due) return null;
  const card: SrsCard = {
    id: raw.id,
    kind: normalizeKind(raw.kind, raw.id),
    reps: num(raw.reps, 0),
    interval: num(raw.interval, 0),
    ease: num(raw.ease, 2.3),
    lapses: num(raw.lapses, 0),
    due: raw.due,
  };
  if (raw.lastGrade === 0 || raw.lastGrade === 1 || raw.lastGrade === 2 || raw.lastGrade === 3) {
    card.lastGrade = raw.lastGrade;
  }
  if (typeof raw.lastReviewedAt === 'string' && raw.lastReviewedAt) {
    card.lastReviewedAt = raw.lastReviewedAt;
  }
  return card;
}

function normalizeAttempt(raw: unknown): QuestionAttempt | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.id !== 'string' || !raw.id) return null;
  if (typeof raw.questionId !== 'string' || !raw.questionId) return null;
  const mode: QuestionAttempt['mode'] =
    raw.mode === 'practice' || raw.mode === 'review' || raw.mode === 'wrong' ? raw.mode : 'practice';
  return {
    id: raw.id,
    questionId: raw.questionId,
    chosen: num(raw.chosen, 0),
    correct: raw.correct === true,
    at: typeof raw.at === 'string' ? raw.at : '',
    mode,
  };
}

function normalizeUnit(raw: unknown): UnitProgress | null {
  if (!isRecord(raw) || typeof raw.unitId !== 'string' || !raw.unitId) return null;
  const unit: UnitProgress = {
    unitId: raw.unitId,
    pretestDone: raw.pretestDone === true,
    checksDone: Array.isArray(raw.checksDone)
      ? [...new Set(raw.checksDone.filter((x): x is string => typeof x === 'string'))].sort()
      : [],
    readDone: raw.readDone === true,
    feynmanDone: raw.feynmanDone === true,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : '',
  };
  if (typeof raw.pretestAnswer === 'boolean') unit.pretestAnswer = raw.pretestAnswer;
  return unit;
}

function normalizeVocab(raw: unknown): VocabEntry | null {
  if (!isRecord(raw) || typeof raw.term !== 'string' || !raw.term) return null;
  const entry: VocabEntry = {
    term: raw.term,
    zh: typeof raw.zh === 'string' ? raw.zh : '',
    addedAt: typeof raw.addedAt === 'string' ? raw.addedAt : '',
  };
  if (typeof raw.kana === 'string') entry.kana = raw.kana;
  if (typeof raw.en === 'string') entry.en = raw.en;
  if (typeof raw.note === 'string') entry.note = raw.note;
  return entry;
}

function normalizeNote(raw: unknown): FeynmanNote | null {
  if (!isRecord(raw) || typeof raw.unitId !== 'string' || !raw.unitId) return null;
  return {
    unitId: raw.unitId,
    text: typeof raw.text === 'string' ? raw.text : '',
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : '',
  };
}

function normalizeList<T>(raw: unknown, normalize: (x: unknown) => T | null): T[] {
  if (!Array.isArray(raw)) return [];
  const out: T[] = [];
  for (const item of raw) {
    const normalized = normalize(item);
    if (normalized) out.push(normalized);
  }
  return out;
}

/** 把任意来源（本地备份 / 远端 JSON）规整成五类记录；完全不像备份对象时返回 null。 */
function normalizeData(raw: unknown): SyncData | null {
  if (!isRecord(raw)) return null;
  const hasAnyList = ['srs', 'attempts', 'units', 'vocab', 'notes'].some((key) => Array.isArray(raw[key]));
  if (!hasAnyList) return null;
  return {
    srs: normalizeList(raw.srs, normalizeSrs),
    attempts: normalizeList(raw.attempts, normalizeAttempt),
    units: normalizeList(raw.units, normalizeUnit),
    vocab: normalizeList(raw.vocab, normalizeVocab),
    notes: normalizeList(raw.notes, normalizeNote),
  };
}

function mapByKey<T>(list: T[], keyOf: (x: T) => string): Map<string, T> {
  const map = new Map<string, T>();
  for (const item of list) map.set(keyOf(item), item);
  return map;
}

function mergeListByKey<T>(
  localList: T[],
  remoteList: T[],
  keyOf: (x: T) => string,
  mergeItem: (local: T, remote: T) => T,
): T[] {
  const localMap = mapByKey(localList, keyOf);
  const remoteMap = mapByKey(remoteList, keyOf);
  const keys = [...new Set([...localMap.keys(), ...remoteMap.keys()])].sort();
  const out: T[] = [];
  for (const key of keys) {
    const local = localMap.get(key);
    const remote = remoteMap.get(key);
    if (local && remote) out.push(mergeItem(local, remote));
    else if (local) out.push(local);
    else if (remote) out.push(remote);
  }
  return out;
}

function mergeUnit(local: UnitProgress, remote: UnitProgress): UnitProgress {
  const remoteNewer = toTime(remote.updatedAt) > toTime(local.updatedAt);
  const newer = remoteNewer ? remote : local;
  const older = remoteNewer ? local : remote;
  const merged: UnitProgress = {
    unitId: local.unitId,
    pretestDone: local.pretestDone || remote.pretestDone,
    checksDone: [...new Set([...local.checksDone, ...remote.checksDone])].sort(),
    readDone: local.readDone || remote.readDone,
    feynmanDone: local.feynmanDone || remote.feynmanDone,
    updatedAt: remoteNewer ? remote.updatedAt : local.updatedAt,
  };
  // pretestAnswer 取 updatedAt 较新的一方；较新一方没有该字段时保留较旧一方的值
  const pretestAnswer = newer.pretestAnswer ?? older.pretestAnswer;
  if (pretestAnswer !== undefined) merged.pretestAnswer = pretestAnswer;
  return merged;
}

function mergeNote(local: FeynmanNote, remote: FeynmanNote): FeynmanNote {
  return toTime(remote.updatedAt) > toTime(local.updatedAt) ? remote : local;
}

function mergeSrs(local: SrsCard, remote: SrsCard): SrsCard {
  // 没有 lastReviewedAt 视为最旧
  return toTime(remote.lastReviewedAt) > toTime(local.lastReviewedAt) ? remote : local;
}

function mergeVocab(local: VocabEntry, remote: VocabEntry): VocabEntry {
  const lt = toTime(local.addedAt);
  const rt = toTime(remote.addedAt);
  if (lt === -Infinity) return rt === -Infinity ? local : remote;
  if (rt === -Infinity) return local;
  return rt < lt ? remote : local;
}

const EMPTY_SYNC_DATA: SyncData = { srs: [], attempts: [], units: [], vocab: [], notes: [] };

/** 按记录合并本地与远端数据（remote 为 null 视为空）。settings 不在其中。 */
export function mergeSyncData(localInput: SyncData, remoteInput: SyncData | null): SyncData {
  const local = normalizeData(localInput) ?? EMPTY_SYNC_DATA;
  const remote = remoteInput ? normalizeData(remoteInput) ?? EMPTY_SYNC_DATA : EMPTY_SYNC_DATA;
  return {
    srs: mergeListByKey(local.srs, remote.srs, (x) => x.id, mergeSrs),
    // 同 id 的答题记录内容应一致，平局保留本地
    attempts: mergeListByKey(local.attempts, remote.attempts, (x) => x.id, (localAttempt) => localAttempt),
    units: mergeListByKey(local.units, remote.units, (x) => x.unitId, mergeUnit),
    vocab: mergeListByKey(local.vocab, remote.vocab, (x) => x.term, mergeVocab),
    notes: mergeListByKey(local.notes, remote.notes, (x) => x.unitId, mergeNote),
  };
}

/* ------------------------------------------------------------------ */
/* 实质比较（忽略 exportedAt / updatedAt 顶层字段与数组顺序 / 对象键顺序） */
/* ------------------------------------------------------------------ */

function canonicalStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map(canonicalStringify).join(',')}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((key) => obj[key] !== undefined)
    .sort();
  return `{${keys.map((key) => `${JSON.stringify(key)}:${canonicalStringify(obj[key])}`).join(',')}}`;
}

function keyedRecord<T>(list: T[], keyOf: (x: T) => string): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const item of list) out[keyOf(item)] = item;
  return out;
}

/** 五类记录的内容指纹：按 key 归位后做规范化 JSON 比较；不含 exportedAt / settings。 */
function fingerprint(data: SyncData): string {
  return canonicalStringify({
    srs: keyedRecord(data.srs, (x) => x.id),
    attempts: keyedRecord(data.attempts, (x) => x.id),
    units: keyedRecord(data.units, (x) => x.unitId),
    vocab: keyedRecord(data.vocab, (x) => x.term),
    notes: keyedRecord(data.notes, (x) => x.unitId),
  });
}

/* ------------------------------------------------------------------ */
/* 网络                                                                */
/* ------------------------------------------------------------------ */

function describeSyncError(err: unknown): string {
  if (err && typeof err === 'object' && 'name' in err && (err as { name?: unknown }).name === 'AbortError') {
    return `请求超时（${Math.round(REQUEST_TIMEOUT_MS / 1000)} 秒）`;
  }
  if (err instanceof TypeError) {
    return `网络错误：${err.message || '无法连接服务器'}`;
  }
  if (err instanceof Error) return err.message || '未知错误';
  return String(err) || '未知错误';
}

async function errorDetail(res: Response): Promise<string> {
  try {
    const text = (await res.text()).trim();
    if (!text) return '';
    try {
      const parsed: unknown = JSON.parse(text);
      if (isRecord(parsed) && typeof parsed.error === 'string') return `：${parsed.error}`;
    } catch {
      // 非 JSON 响应体，按纯文本截断显示
    }
    return `：${text.slice(0, 120)}`;
  } catch {
    return '';
  }
}

async function request(
  config: SyncConfig,
  method: 'GET' | 'PUT',
  body?: string,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(`${config.url}/progress`, {
      method,
      headers: {
        Authorization: `Bearer ${config.token}`,
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body,
      signal: controller.signal,
      cache: 'no-store',
    });
  } finally {
    clearTimeout(timer);
  }
}

function httpMessage(action: string, status: number, detail: string): string {
  if (status === 401 || status === 403) {
    return `鉴权失败（HTTP ${status}）：令牌无效或已失效${detail}`;
  }
  return `${action}失败（HTTP ${status}）${detail}`;
}

async function pullRemote(config: SyncConfig): Promise<SyncData | null> {
  const res = await request(config, 'GET');
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(httpMessage('拉取', res.status, await errorDetail(res)));
  let raw: unknown;
  try {
    raw = await res.json();
  } catch {
    throw new Error('服务器返回的内容不是有效 JSON');
  }
  const data = normalizeData(raw);
  if (!data) throw new Error('服务器返回的数据格式无效');
  return data;
}

async function pushRemote(config: SyncConfig, payload: BackupData): Promise<void> {
  const body = JSON.stringify(payload);
  const bytes =
    typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(body).length : body.length;
  if (bytes > MAX_BODY_BYTES) {
    throw new Error(`数据约 ${Math.round(bytes / 1024)}KB，超过 1MB 上限，无法上传`);
  }
  const res = await request(config, 'PUT', body);
  if (!res.ok) throw new Error(httpMessage('上传', res.status, await errorDetail(res)));
  try {
    await res.json();
  } catch {
    // 响应体不是 JSON 也无妨，状态码已成功
  }
}

/* ------------------------------------------------------------------ */
/* 同步主流程                                                          */
/* ------------------------------------------------------------------ */

/** syncNow 自己写入本地时置 true，避免再次触发推送。 */
let applyingRemote = false;
let dirty = false;
let debounceTimer: number | null = null;

function clearDebounce(): void {
  if (debounceTimer !== null) {
    window.clearTimeout(debounceTimer);
    debounceTimer = null;
  }
}

async function runSync(): Promise<SyncStatus> {
  const config = getSyncConfig();
  if (!config.enabled || !config.token) {
    dirty = false;
    setStatus({ state: 'off', lastError: null });
    return getSyncStatus();
  }
  const revision = configRevision;
  dirty = false;
  lastAttemptMs = Date.now();
  setStatus({ state: 'syncing', lastError: null });

  try {
    // a) 本地快照
    const local = await exportBackup();
    const localData: SyncData = {
      srs: local.srs,
      attempts: local.attempts,
      units: local.units,
      vocab: local.vocab,
      notes: local.notes,
    };

    // b) 拉取远端（404 = 还没有数据）
    const remoteData = await pullRemote(config);

    // c) 按记录合并；settings 始终用本机的
    const merged = mergeSyncData(localData, remoteData);

    // d) 写回本地：逐条 put，不清空、不碰 settings；守卫避免再次触发推送
    applyingRemote = true;
    try {
      await applyMergedSync(merged);
    } finally {
      applyingRemote = false;
    }

    // 配置在同步途中被改（断开 / 换令牌）时不再写远端，也不覆盖状态
    if (revision !== configRevision) {
      if (!getSyncConfig().enabled) setStatus({ state: 'off', lastError: null });
      return getSyncStatus();
    }

    // e) 远端与合并结果实质不同才上传
    const remoteMatches = remoteData !== null && fingerprint(remoteData) === fingerprint(merged);
    if (!remoteMatches) {
      const payload: BackupData = {
        version: 1,
        exportedAt: new Date().toISOString(),
        settings: local.settings,
        srs: merged.srs,
        attempts: merged.attempts,
        units: merged.units,
        vocab: merged.vocab,
        notes: merged.notes,
      };
      await pushRemote(config, payload);
    }

    // f) 成功
    if (revision === configRevision) {
      setStatus({ state: 'ok', lastSyncAt: new Date().toISOString(), lastError: null });
    }
  } catch (err) {
    if (revision === configRevision) {
      dirty = true;
      setStatus({ state: 'error', lastError: describeSyncError(err) });
    }
  }
  return getSyncStatus();
}

/** 单飞行；同步进行中再次调用只会排队一次。返回本次（或排队那次）结束后的状态。 */
let currentRun: Promise<SyncStatus> | null = null;
let queuedResolvers: ((status: SyncStatus) => void)[] = [];

export function syncNow(): Promise<SyncStatus> {
  if (currentRun) {
    return new Promise<SyncStatus>((resolve) => {
      queuedResolvers.push(resolve);
    });
  }
  let resolveRun!: (status: SyncStatus) => void;
  const promise = new Promise<SyncStatus>((resolve) => {
    resolveRun = resolve;
  });
  currentRun = promise;

  void (async () => {
    let result: SyncStatus;
    try {
      result = await runSync();
    } catch (err) {
      result = { ...getSyncStatus(), state: 'error', lastError: describeSyncError(err) };
      setStatus({ state: 'error', lastError: result.lastError });
    }
    currentRun = null;
    const waiters = queuedResolvers;
    queuedResolvers = [];
    if (waiters.length > 0) {
      const next = syncNow();
      const settle = (s: SyncStatus) => {
        for (const resolve of waiters) resolve(s);
      };
      void next.then(settle, () => settle(getSyncStatus()));
    }
    resolveRun(result);
  })();

  return promise;
}

/* ------------------------------------------------------------------ */
/* 自动触发                                                            */
/* ------------------------------------------------------------------ */

/** 防抖调度一次同步（约 4 秒后）。未配置 / 未启用时直接忽略。 */
export function scheduleSync(): void {
  const config = getSyncConfig();
  if (!config.enabled || !config.token) return;
  dirty = true;
  if (debounceTimer !== null) window.clearTimeout(debounceTimer);
  debounceTimer = window.setTimeout(() => {
    debounceTimer = null;
    void syncNow();
  }, SYNC_DEBOUNCE_MS);
}

function handleDataChanged(): void {
  if (applyingRemote) return;
  scheduleSync();
}

function handleVisibilityChange(): void {
  const config = getSyncConfig();
  if (!config.enabled || !config.token) return;
  if (document.visibilityState === 'hidden') {
    const hasPendingPush = dirty || debounceTimer !== null;
    clearDebounce();
    if (hasPendingPush) void syncNow();
    return;
  }
  if (document.visibilityState === 'visible') {
    if (currentRun || status.state === 'syncing') return;
    const last = Math.max(toTime(status.lastSyncAt), lastAttemptMs);
    if (Date.now() - last > VISIBLE_RESYNC_MS) void syncNow();
  }
}

function handleOnline(): void {
  const config = getSyncConfig();
  if (!config.enabled || !config.token) return;
  clearDebounce();
  void syncNow();
}

let initialized = false;

/** App 启动时（storage init 之后）调用一次：注册自动同步监听，并在已启用时立刻同步。 */
export function initSync(): void {
  if (initialized) return;
  if (typeof window === 'undefined') return;
  initialized = true;
  window.addEventListener(DATA_CHANGED_EVENT, handleDataChanged);
  document.addEventListener('visibilitychange', handleVisibilityChange);
  window.addEventListener('online', handleOnline);
  const config = getSyncConfig();
  if (config.enabled && config.token) void syncNow();
}

/** 断开云同步：清除令牌并停用（服务器地址与远端数据保留）。 */
export function disconnectSync(): SyncConfig {
  clearDebounce();
  dirty = false;
  const config = getSyncConfig();
  const next = saveSyncConfig({ url: config.url, token: '', enabled: false });
  setStatus({ state: 'off', lastSyncAt: null, lastError: null });
  return next;
}
