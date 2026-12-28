/**
 * 设置面板：振假名开关、字号、存储状态、进度备份导出 / 导入。
 * 复用 src/lib/db.ts 的导出 / 导入 / 自检函数（备份格式与旧版完全兼容）。
 * 不含闪卡 / 生词本设置。
 */
import { useEffect, useRef, useState } from 'react';
import {
  exportBackup,
  importBackup,
  resetAll,
  runStorageSelfTest,
  type StorageInfo,
} from '../lib/db';
import {
  DEFAULT_SYNC_URL,
  disconnectSync,
  getSyncConfig,
  getSyncStatus,
  saveSyncConfig,
  subscribeSyncStatus,
  syncNow,
  type SyncConfig,
  type SyncStatus,
} from '../lib/sync';
import { useSettings } from '../lib/settings';

interface SettingsSheetProps {
  open: boolean;
  onClose: () => void;
  storage: StorageInfo;
}

const BACKEND_LABEL: Record<StorageInfo['backend'], string> = {
  indexeddb: 'IndexedDB（推荐）',
  localstorage: 'localStorage（降级）',
  memory: '内存（关闭即丢，请导出备份）',
};

function todayStamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
}

/** 相对时间：刚刚 / x 分钟前 / x 小时前 / x 天前 / 日期。 */
function formatRelativeTime(iso: string | null, now: number = Date.now()): string {
  if (!iso) return '从未';
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return '未知时间';
  const diff = now - t;
  if (diff < 60_000) return '刚刚';
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} 天前`;
  return new Date(t).toLocaleDateString();
}

export function SettingsSheet({ open, onClose, storage }: SettingsSheetProps) {
  const { settings, updateSettings } = useSettings();
  const [message, setMessage] = useState('');
  const [importText, setImportText] = useState('');
  const [showPaste, setShowPaste] = useState(false);
  const [selfTest, setSelfTest] = useState<string>('');
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() => getSyncStatus());
  const [syncConfig, setSyncConfig] = useState<SyncConfig>(() => getSyncConfig());
  const [syncUrl, setSyncUrl] = useState(() => getSyncConfig().url);
  const [syncToken, setSyncToken] = useState(() => getSyncConfig().token);
  const [syncEnabledDraft, setSyncEnabledDraft] = useState(() => getSyncConfig().enabled);
  const [syncBusy, setSyncBusy] = useState(false);
  const [, setClockTick] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const toastTimer = useRef<number | null>(null);

  useEffect(() => {
    if (!open) {
      setShowPaste(false);
      setImportText('');
      setSelfTest('');
      return;
    }
    // 打开面板时从本机配置重新载入云同步表单
    const config = getSyncConfig();
    setSyncConfig(config);
    setSyncUrl(config.url);
    setSyncToken(config.token);
    setSyncEnabledDraft(config.enabled);
    setSyncStatus(getSyncStatus());
  }, [open]);

  useEffect(() => subscribeSyncStatus(setSyncStatus), []);

  // 面板打开时每 30 秒刷新一次「x 分钟前」的显示
  useEffect(() => {
    if (!open) return undefined;
    const timer = window.setInterval(() => setClockTick((n) => n + 1), 30_000);
    return () => window.clearInterval(timer);
  }, [open]);

  useEffect(() => {
    return () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    };
  }, []);

  const toast = (text: string) => {
    setMessage(text);
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setMessage(''), 2800);
  };

  if (!open) return null;

  const handleExport = async () => {
    try {
      const data = await exportBackup();
      const json = JSON.stringify(data, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `seibi-backup-${todayStamp()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      toast(`已导出备份（${data.attempts.length} 条答题记录）`);
    } catch (err) {
      toast(`导出失败：${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleCopy = async () => {
    try {
      const data = await exportBackup();
      const json = JSON.stringify(data);
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(json);
      } else {
        throw new Error('clipboard unavailable');
      }
      toast('备份 JSON 已复制到剪贴板');
    } catch {
      toast('无法访问剪贴板，请用「导出备份」或粘贴框导出');
    }
  };

  const applyImport = async (text: string) => {
    try {
      const parsed: unknown = JSON.parse(text);
      if (!window.confirm('导入会覆盖当前设备上的全部学习进度，确定继续吗？')) return;
      await importBackup(parsed);
      toast('导入成功，正在刷新…');
      window.setTimeout(() => window.location.reload(), 500);
    } catch (err) {
      toast(`导入失败：${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    await applyImport(text);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleSelfTest = async () => {
    const result = await runStorageSelfTest();
    setSelfTest(
      result.ok
        ? `自检通过 · 当前后端：${result.backend}${result.persisted ? ' · 已持久化' : ' · 未持久化（建议导出备份）'}`
        : `自检失败 · 当前后端：${result.backend}。请勿依赖本地存储，及时导出备份。`,
    );
  };

  const handleReset = async () => {
    if (!window.confirm('确定清空全部进度、笔记和设置吗？此操作不可撤销。')) return;
    await resetAll();
    window.location.reload();
  };

  /* ---------------------------- 云同步 ---------------------------- */

  const trimmedTokenDraft = syncToken.trim();
  const effectiveSyncEnabled = syncEnabledDraft && trimmedTokenDraft !== '';
  const syncConfigured = syncConfig.enabled && syncConfig.token !== '';
  const syncRunning = syncBusy || syncStatus.state === 'syncing';

  let syncStatusText = '未配置';
  let syncStatusTone: 'muted' | 'ok' | 'error' = 'muted';
  if (syncConfigured) {
    if (syncStatus.state === 'error') {
      syncStatusText = `出错：${syncStatus.lastError ?? '未知错误'}`;
      syncStatusTone = 'error';
    } else if (syncRunning) {
      syncStatusText = '同步中…';
    } else if (syncStatus.lastSyncAt) {
      syncStatusText = `已同步 · 上次：${formatRelativeTime(syncStatus.lastSyncAt)}`;
      syncStatusTone = 'ok';
    } else {
      syncStatusText = '尚未同步';
    }
  }

  const syncBadge = !syncConfigured
    ? { label: '未启用', cls: '' }
    : syncStatus.state === 'error'
      ? { label: '出错', cls: 'badge-amber' }
      : syncStatus.state === 'ok'
        ? { label: '已连接', cls: 'badge-green' }
        : syncStatus.state === 'syncing'
          ? { label: '同步中', cls: 'badge-cyan' }
          : { label: '待同步', cls: '' };

  const handleSaveSync = async () => {
    if (syncRunning) return;
    const saved = saveSyncConfig({
      url: syncUrl.trim() || DEFAULT_SYNC_URL,
      token: trimmedTokenDraft,
      enabled: effectiveSyncEnabled,
    });
    setSyncConfig(saved);
    setSyncUrl(saved.url);
    setSyncToken(saved.token);
    setSyncEnabledDraft(saved.enabled);
    if (!saved.enabled) {
      toast('已保存云同步配置（未启用）');
      return;
    }
    setSyncBusy(true);
    try {
      const result = await syncNow();
      if (result.state === 'ok') toast('云同步成功');
      else if (result.state === 'error') toast(`同步失败：${result.lastError ?? '未知错误'}`);
      else toast('云同步未启用');
    } finally {
      setSyncBusy(false);
    }
  };

  const handleSyncNow = async () => {
    if (syncRunning) return;
    setSyncBusy(true);
    try {
      const result = await syncNow();
      if (result.state === 'ok') toast('云同步成功');
      else if (result.state === 'error') toast(`同步失败：${result.lastError ?? '未知错误'}`);
      else toast('云同步未启用（请先填写令牌并开启）');
    } finally {
      setSyncBusy(false);
    }
  };

  const handleDisconnectSync = () => {
    const saved = disconnectSync();
    setSyncConfig(saved);
    setSyncUrl(saved.url);
    setSyncToken('');
    setSyncEnabledDraft(false);
    toast('已断开云同步（已清除本机令牌）');
  };

  return (
    <>
      <div
        className="sheet-backdrop"
        role="presentation"
        onClick={(event) => {
          if (event.target === event.currentTarget) onClose();
        }}
      >
        <div className="sheet" role="dialog" aria-modal="true" aria-label="设置">
          <div className="sheet-handle" />
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 8,
            }}
          >
            <h2 style={{ fontSize: 'var(--fs-md)', fontWeight: 700 }}>设置</h2>
            <button type="button" className="icon-btn" aria-label="关闭设置" onClick={onClose}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>

          <div className="section-title" style={{ marginTop: 8 }}>
            显示
          </div>
          <div className="card">
            <div className="setting-row">
              <div>
                <div className="setting-label">振假名</div>
                <div className="setting-desc">日文汉字上方显示假名读音（《かんじ》）</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.showFurigana}
                aria-label="振假名开关"
                className="switch"
                onClick={() => void updateSettings({ showFurigana: !settings.showFurigana })}
              />
            </div>
            <div className="setting-row">
              <div>
                <div className="setting-label">字号</div>
                <div className="setting-desc">整本阅读与刷题文字大小</div>
              </div>
              <div className="segmented" role="group" aria-label="字号">
                <button
                  type="button"
                  aria-pressed={settings.fontSize === 'md'}
                  onClick={() => void updateSettings({ fontSize: 'md' })}
                >
                  标准
                </button>
                <button
                  type="button"
                  aria-pressed={settings.fontSize === 'lg'}
                  onClick={() => void updateSettings({ fontSize: 'lg' })}
                >
                  大
                </button>
              </div>
            </div>
          </div>

          <div className="section-title">离线与备份</div>
          <div className="card">
            <div className="setting-row">
              <div>
                <div className="setting-label">存储后端</div>
                <div className="setting-desc">
                  {BACKEND_LABEL[storage.backend]} · {storage.persisted ? '已持久化' : '未持久化'}
                </div>
              </div>
              <span className={`badge ${storage.backend === 'indexeddb' ? 'badge-green' : 'badge-amber'}`}>
                {storage.backend}
              </span>
            </div>
            <div className="setting-row" style={{ flexWrap: 'wrap', gap: 8 }}>
              <div style={{ flex: '1 1 140px' }}>
                <div className="setting-label">备份进度</div>
                <div className="setting-desc">
                  进度重要时请定期导出 JSON 备份；旧版（seibi-study）的备份文件可直接导入。
                </div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => void handleExport()}>
                  导出备份
                </button>
                <button type="button" className="btn btn-sm" onClick={() => void handleCopy()}>
                  复制 JSON
                </button>
                <button type="button" className="btn btn-sm" onClick={() => fileRef.current?.click()}>
                  导入文件
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowPaste((v) => !v)}>
                  {showPaste ? '收起粘贴框' : '粘贴导入'}
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => void handleSelfTest()}>
                  存储自检
                </button>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                hidden
                onChange={(event) => void handleFile(event.target.files?.[0])}
              />
            </div>
            {selfTest && (
              <p
                className="setting-desc"
                style={{ color: selfTest.startsWith('自检通过') ? 'var(--green)' : 'var(--red)', marginTop: 4 }}
              >
                {selfTest}
              </p>
            )}
            {showPaste && (
              <div style={{ marginTop: 10 }}>
                <textarea
                  className="textarea"
                  placeholder="把备份 JSON 粘贴到这里，然后点击「从文本导入」"
                  value={importText}
                  onChange={(event) => setImportText(event.target.value)}
                  aria-label="备份 JSON"
                />
                <button
                  type="button"
                  className="btn btn-primary btn-sm btn-block"
                  style={{ marginTop: 8 }}
                  disabled={!importText.trim()}
                  onClick={() => void applyImport(importText)}
                >
                  从文本导入
                </button>
              </div>
            )}
            <div className="divider" />
            <div className="setting-row">
              <div>
                <div className="setting-label red">清空全部数据</div>
                <div className="setting-desc">删除本机上的进度、SRS 队列和笔记</div>
              </div>
              <button type="button" className="btn btn-danger btn-sm" onClick={() => void handleReset()}>
                清空
              </button>
            </div>
          </div>

          <div className="section-title">云同步（Cloudflare）</div>
          <div className="card">
            <div className="setting-row">
              <div>
                <div className="setting-label">同步状态</div>
                <div
                  className="setting-desc"
                  role="status"
                  style={{
                    color:
                      syncStatusTone === 'error'
                        ? 'var(--red)'
                        : syncStatusTone === 'ok'
                          ? 'var(--green)'
                          : undefined,
                    wordBreak: 'break-word',
                  }}
                >
                  {syncStatusText}
                </div>
              </div>
              <span className={`badge ${syncBadge.cls}`}>{syncBadge.label}</span>
            </div>
            <div className="setting-row sync-fields-row">
              <div className="sync-form">
                <label className="sync-field">
                  <span className="sync-field-label">服务器地址</span>
                  <input
                    type="url"
                    className="input"
                    value={syncUrl}
                    placeholder={DEFAULT_SYNC_URL}
                    autoComplete="off"
                    spellCheck={false}
                    onChange={(event) => setSyncUrl(event.target.value)}
                    aria-label="云同步服务器地址"
                  />
                </label>
                <label className="sync-field">
                  <span className="sync-field-label">令牌</span>
                  <input
                    type="password"
                    className="input"
                    value={syncToken}
                    placeholder="粘贴 SYNC_TOKEN（只保存在本机浏览器）"
                    autoComplete="off"
                    spellCheck={false}
                    onChange={(event) => setSyncToken(event.target.value)}
                    aria-label="云同步令牌"
                  />
                </label>
              </div>
            </div>
            <div className="setting-row">
              <div>
                <div className="setting-label">启用云同步</div>
                <div className="setting-desc">需先填写令牌；点击「保存并同步」后生效</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={effectiveSyncEnabled}
                aria-label="启用云同步开关"
                className="switch"
                disabled={trimmedTokenDraft === ''}
                onClick={() => setSyncEnabledDraft(!effectiveSyncEnabled)}
              />
            </div>
            <div className="sync-actions">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={syncRunning}
                onClick={() => void handleSaveSync()}
              >
                保存并同步
              </button>
              <button
                type="button"
                className="btn btn-sm"
                disabled={!syncConfigured || syncRunning}
                onClick={() => void handleSyncNow()}
              >
                立即同步
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={!syncConfig.enabled && !syncConfig.token}
                onClick={handleDisconnectSync}
              >
                断开
              </button>
            </div>
            <p className="setting-desc" style={{ marginTop: 10 }}>
              令牌只保存在本机浏览器，不会进入源码；设置→云同步，每台设备填一次。
            </p>
          </div>

          <p className="setting-desc" style={{ marginTop: 14, textAlign: 'center' }}>
            整備スタディ 3D v0.1 · 本地优先 · 可选 Cloudflare 云同步
            <br />
            资料来源：JASPA 特定技能 自動車整備 官方例題 / JICA 3級 過去問
          </p>
        </div>
      </div>
      {message && (
        <div className="toast" role="status">
          {message}
        </div>
      )}
    </>
  );
}

export default SettingsSheet;
