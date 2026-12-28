import { useCallback, useEffect, useRef, useState } from 'react';
import GaragePage from './features/garage/GaragePage';
import ReadingPage, { type ReadingNavigation } from './features/reading/ReadingPage';
import QuizPage from './features/quiz/QuizPage';
import { SettingsSheet } from './components/SettingsSheet';
import { initStorage, type StorageInfo } from './lib/db';
import { initSync } from './lib/sync';
import { SettingsProvider } from './lib/settings';

type Tab = 'garage' | 'reading' | 'quiz';

function GarageIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 20V9.5L12 4l9 5.5V20" />
      <path d="M7 20v-5.5h10V20" />
      <path d="M9.5 17.2h5" />
    </svg>
  );
}

function BookIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" />
      <path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5" />
      <path d="M9 7.5h6" />
    </svg>
  );
}

function QuizIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="3" width="16" height="18" rx="3" />
      <path d="M8 8.5h8" />
      <path d="M8 12.5h5" />
      <path d="M8 16.5h3" />
      <circle cx="16.5" cy="16.5" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

function GearIcon() {
  return (
    <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.55-1 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34h.01a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87v.01a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.55 1z" />
    </svg>
  );
}

function AppInner() {
  const [tab, setTab] = useState<Tab>('garage');
  const [storage, setStorage] = useState<StorageInfo>({ backend: 'memory', persisted: false });
  const [sheetOpen, setSheetOpen] = useState(false);
  const [readingNav, setReadingNav] = useState<ReadingNavigation | null>(null);
  const readingNavNonce = useRef(0);

  const openReadingChapter = useCallback((chapterId: string) => {
    readingNavNonce.current += 1;
    setReadingNav({ nonce: readingNavNonce.current, kind: 'chapter', chapterId });
    setTab('reading');
  }, []);

  const openReadingUnit = useCallback((unitId: string) => {
    readingNavNonce.current += 1;
    setReadingNav({ nonce: readingNavNonce.current, kind: 'unit', unitId });
    setTab('reading');
  }, []);

  const consumeReadingNav = useCallback((nonce: number) => {
    setReadingNav((prev) => (prev && prev.nonce === nonce ? null : prev));
  }, []);

  useEffect(() => {
    let cancelled = false;
    initStorage()
      .then((info) => {
        if (!cancelled) setStorage(info);
        // 存储初始化完成后再启动云同步（未配置时为空操作；幂等）
        initSync();
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const tabs: { id: Tab; ja: string; zh: string; icon: React.ReactNode }[] = [
    { id: 'garage', ja: 'ガレージ', zh: '车库', icon: <GarageIcon /> },
    { id: 'reading', ja: '読書', zh: '阅读', icon: <BookIcon /> },
    { id: 'quiz', ja: '刷題', zh: '刷题', icon: <QuizIcon /> },
  ];

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-header-inner">
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M5 15.5a7.5 7.5 0 1 1 14 0" />
                <path d="M12 12.5l4-3.5" />
                <circle cx="12" cy="12.5" r="1.4" fill="currentColor" stroke="none" />
              </svg>
            </div>
            <div className="brand-text">
              <span className="brand-title">整備スタディ 3D</span>
              <span className="brand-sub" lang="ja">
                特定技能1号 · 自動車整備 · 3D 整備マニュアル
              </span>
            </div>
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-label="设置与备份"
            onClick={() => setSheetOpen(true)}
          >
            <GearIcon />
          </button>
        </div>
      </header>

      <main className="app-main">
        <section className="page" hidden={tab !== 'garage'} aria-label="车库">
          <GaragePage onOpenChapter={openReadingChapter} onOpenUnit={openReadingUnit} />
        </section>
        <section className="page" hidden={tab !== 'reading'} aria-label="阅读">
          <ReadingPage navigation={readingNav} onNavigationConsumed={consumeReadingNav} />
        </section>
        <section className="page" hidden={tab !== 'quiz'} aria-label="刷题">
          <QuizPage />
        </section>
      </main>

      <nav className="tabbar" aria-label="主导航">
        <div className="tabbar-inner" role="tablist">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className="tab-btn"
              onClick={() => setTab(item.id)}
            >
              {item.icon}
              <span lang="ja">{item.ja}</span>
              <span className="tab-btn-sub">{item.zh}</span>
            </button>
          ))}
        </div>
      </nav>

      <SettingsSheet open={sheetOpen} onClose={() => setSheetOpen(false)} storage={storage} />
    </div>
  );
}

export default function App() {
  return (
    <SettingsProvider>
      <AppInner />
    </SettingsProvider>
  );
}
