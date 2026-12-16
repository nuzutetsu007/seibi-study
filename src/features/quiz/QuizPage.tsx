import { useCallback, useState } from 'react';
import './quiz.css';
import HomeView from './HomeView';
import SessionView from './SessionView';
import VocabListView from './VocabListView';
import WrongListView from './WrongListView';
import {
  buildSessionQueue,
  type PracticeFilter,
  type PracticeOrder,
  type QuizItem,
  type SessionConfig,
} from './quizData';

type View = 'home' | 'session' | 'wrong' | 'vocab';

interface ActiveSession {
  config: SessionConfig;
  queue: QuizItem[];
  nonce: number;
}

export default function QuizPage() {
  const [view, setView] = useState<View>('home');
  const [session, setSession] = useState<ActiveSession | null>(null);

  const startSession = useCallback(async (config: SessionConfig) => {
    try {
      const queue = await buildSessionQueue(config);
      if (queue.length === 0) {
        // 没有可做的题（例如复习已全部完成）：回首页刷新状态
        setSession(null);
        setView('home');
        return;
      }
      setSession((prev) => ({
        config,
        queue,
        nonce: (prev?.nonce ?? 0) + 1,
      }));
      setView('session');
    } catch (err) {
      console.warn('[quiz] 创建答题会话失败', err);
      setSession(null);
      setView('home');
    }
  }, []);

  const handleExit = useCallback(() => {
    setSession(null);
    setView('home');
  }, []);

  const handleRestart = useCallback(() => {
    if (session) void startSession(session.config);
  }, [session, startSession]);

  const handleStartPractice = useCallback(
    (filter: PracticeFilter, order: PracticeOrder) => {
      void startSession({ mode: 'practice', filter, order });
    },
    [startSession],
  );

  const handleStartReview = useCallback(() => {
    void startSession({ mode: 'review' });
  }, [startSession]);

  const handleStartWrong = useCallback(
    (ids: string[]) => {
      void startSession({ mode: 'wrong', ids, order: 'seq' });
    },
    [startSession],
  );

  if (view === 'session' && session) {
    return (
      <SessionView
        key={session.nonce}
        config={session.config}
        queue={session.queue}
        onExit={handleExit}
        onRestart={handleRestart}
      />
    );
  }

  if (view === 'wrong') {
    return <WrongListView onBack={() => setView('home')} onStart={handleStartWrong} />;
  }

  if (view === 'vocab') {
    return <VocabListView onBack={() => setView('home')} />;
  }

  return (
    <HomeView
      onStartPractice={handleStartPractice}
      onStartReview={handleStartReview}
      onOpenWrong={() => setView('wrong')}
      onOpenVocab={() => setView('vocab')}
    />
  );
}
