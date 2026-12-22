import { useCallback, useEffect, useState } from 'react';
import './flashcards.css';
import { getVocabSrsCards, computeVocabStreak, getFlashcardsDailyLog, localDateKey } from '../../lib/db';
import HomeView from './HomeView';
import SessionView from './SessionView';
import { buildFlashcardQueue, type FlashcardItem, type QueueSummary } from './queue';

type View = 'home' | 'session';

const EMPTY_SUMMARY: QueueSummary = {
  dueCards: [],
  newTerms: [],
  newDoneToday: 0,
  reviewsToday: 0,
  limit: 20,
  newRemaining: 20,
  learnedTotal: 0,
  cardTotal: 0,
};

export default function FlashcardsPage() {
  const [view, setView] = useState<View>('home');
  const [summary, setSummary] = useState<QueueSummary>(EMPTY_SUMMARY);
  const [streak, setStreak] = useState(0);
  const [activeDays, setActiveDays] = useState(0);
  const [loading, setLoading] = useState(true);
  const [queue, setQueue] = useState<FlashcardItem[]>([]);
  const [sessionNonce, setSessionNonce] = useState(0);

  const loadStats = useCallback(async () => {
    setLoading(true);
    try {
      const [{ summary: nextSummary }, cards, log] = await Promise.all([
        buildFlashcardQueue(),
        getVocabSrsCards().catch(() => []),
        getFlashcardsDailyLog().catch(() => ({ date: localDateKey(), newDone: 0 })),
      ]);
      // buildFlashcardQueue 已合并 settings 计数；这里再用 log 兜底
      const merged = {
        ...nextSummary,
        newDoneToday: Math.max(nextSummary.newDoneToday, log.date === localDateKey() ? log.newDone : 0),
      };
      setSummary(merged);
      const s = computeVocabStreak(cards);
      setStreak(s.streak);
      setActiveDays(s.activeDays);
    } catch (err) {
      console.warn('[flashcards] 读取闪卡状态失败', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  const handleStart = useCallback(async () => {
    try {
      const { queue: nextQueue } = await buildFlashcardQueue();
      if (nextQueue.length === 0) {
        await loadStats();
        return;
      }
      setQueue(nextQueue);
      setSessionNonce((n) => n + 1);
      setView('session');
    } catch (err) {
      console.warn('[flashcards] 创建背词队列失败', err);
    }
  }, [loadStats]);

  const handleExit = useCallback(() => {
    setView('home');
    setQueue([]);
    void loadStats();
  }, [loadStats]);

  if (view === 'session' && queue.length > 0) {
    return (
      <SessionView
        key={sessionNonce}
        queue={queue}
        onExit={handleExit}
        onFinished={() => undefined}
      />
    );
  }

  return (
    <HomeView
      summary={summary}
      streak={streak}
      activeDays={activeDays}
      loading={loading}
      onStart={() => void handleStart()}
      onRefresh={() => void loadStats()}
    />
  );
}
