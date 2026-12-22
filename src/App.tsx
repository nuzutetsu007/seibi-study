import { useEffect, useState } from 'react';
import ReadingPage from './features/reading/ReadingPage';
import QuizPage from './features/quiz/QuizPage';
import FlashcardsPage from './features/flashcards/FlashcardsPage';
import { SettingsSheet } from './components/SettingsSheet';
import { initStorage, type StorageInfo } from './lib/db';
import { SettingsProvider } from './lib/settings';

type Tab = 'reading' | 'quiz' | 'flashcards';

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

function FlashcardsIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="5" y="7" width="14" height="12" rx="2.5" transform="rotate(-5 12 13)" />
      <path d="M8 4.5h8.5a2 2 0 0 1 2 1.8" opacity="0.65" />
      <path d="M9 11h6" />
      <path d="M9 14.5h4" />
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
  const [tab, setTab] = useState<Tab>('reading');
  const [storage, setStorage] = useState<StorageInfo>({ backend: 'memory', persisted: false });
  const [sheetOpen, setSheetOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    initStorage()
      .then((info) => {
        if (!cancelled) setStorage(info);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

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
              <span className="brand-title">整備スタディ</span>
              <span className="brand-sub">特定技能1号 · 自動車整備 · 学科</span>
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
        <section className="page" hidden={tab !== 'reading'} aria-label="阅读">
          <ReadingPage />
        </section>
        <section className="page" hidden={tab !== 'quiz'} aria-label="刷题">
          <QuizPage />
        </section>
        <section className="page" hidden={tab !== 'flashcards'} aria-label="单词">
          <FlashcardsPage />
        </section>
      </main>

      <nav className="tabbar" aria-label="主导航">
        <div className="tabbar-inner" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'reading'}
            className="tab-btn"
            onClick={() => setTab('reading')}
          >
            <BookIcon />
            <span>阅读</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'quiz'}
            className="tab-btn"
            onClick={() => setTab('quiz')}
          >
            <QuizIcon />
            <span>刷题</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'flashcards'}
            className="tab-btn"
            onClick={() => setTab('flashcards')}
          >
            <FlashcardsIcon />
            <span>单词</span>
          </button>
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
