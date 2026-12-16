import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { OFFICIAL_QUESTIONS } from '../../data';
import {
  getDueCards,
  getQuestionStats,
  getSrsCards,
  getVocab,
  getWrongQuestionIds,
  type QuestionStat,
} from '../../lib/db';
import { describeDue } from '../../lib/srs';
import {
  resolveCardToItem,
  type PracticeFilter,
  type PracticeOrder,
} from './quizData';

interface HomeViewProps {
  onStartPractice: (filter: PracticeFilter, order: PracticeOrder) => void;
  onStartReview: () => void;
  onOpenWrong: () => void;
  onOpenVocab: () => void;
}

interface HomeStats {
  practiced: number;
  accuracy: number | null;
  dueCount: number;
  nextDue: string | null;
  wrongCount: number;
  vocabCount: number;
}

const EMPTY_STATS: HomeStats = {
  practiced: 0,
  accuracy: null,
  dueCount: 0,
  nextDue: null,
  wrongCount: 0,
  vocabCount: 0,
};

export default function HomeView({
  onStartPractice,
  onStartReview,
  onOpenWrong,
  onOpenVocab,
}: HomeViewProps) {
  const [filter, setFilter] = useState<PracticeFilter>('all');
  const [order, setOrder] = useState<PracticeOrder>('seq');
  const [stats, setStats] = useState<HomeStats>(EMPTY_STATS);
  const rootRef = useRef<HTMLDivElement>(null);

  const totalQuestions = OFFICIAL_QUESTIONS.length;
  const counts = useMemo(() => {
    let ox = 0;
    let choice = 0;
    for (const q of OFFICIAL_QUESTIONS) {
      if (q.kind === 'ox') ox += 1;
      else if (q.kind === 'choice') choice += 1;
    }
    return { all: OFFICIAL_QUESTIONS.length, ox, choice };
  }, []);

  const filteredCount =
    filter === 'all' ? counts.all : filter === 'ox' ? counts.ox : counts.choice;

  const loadStats = useCallback(async () => {
    let qstats: Record<string, QuestionStat> = {};
    let dueCards: Awaited<ReturnType<typeof getDueCards>> = [];
    let allCards: Awaited<ReturnType<typeof getSrsCards>> = [];
    let wrongIds: string[] = [];
    let vocabCount = 0;

    try {
      qstats = await getQuestionStats();
    } catch (err) {
      console.warn('[quiz] 读取答题统计失败', err);
    }
    try {
      dueCards = await getDueCards();
    } catch (err) {
      console.warn('[quiz] 读取到期复习失败', err);
    }
    try {
      allCards = await getSrsCards();
    } catch (err) {
      console.warn('[quiz] 读取复习卡片失败', err);
    }
    try {
      wrongIds = await getWrongQuestionIds();
    } catch (err) {
      console.warn('[quiz] 读取错题失败', err);
    }
    try {
      vocabCount = (await getVocab()).length;
    } catch (err) {
      console.warn('[quiz] 读取生词本失败', err);
    }

    const officialIds = new Set(OFFICIAL_QUESTIONS.map((q) => q.id));
    let practiced = 0;
    let attemptsTotal = 0;
    let attemptsCorrect = 0;
    for (const [id, stat] of Object.entries(qstats)) {
      if (!officialIds.has(id)) continue;
      if (stat.total > 0) practiced += 1;
      attemptsTotal += stat.total;
      attemptsCorrect += stat.correct;
    }

    const dueItems = new Set<string>();
    for (const card of dueCards) {
      const item = resolveCardToItem(card);
      if (item) dueItems.add(item.key);
    }

    let nextDue: string | null = null;
    if (dueItems.size === 0) {
      const now = Date.now();
      for (const card of allCards) {
        const dueMs = Date.parse(card.due);
        if (!Number.isFinite(dueMs) || dueMs <= now) continue;
        if (!resolveCardToItem(card)) continue;
        if (nextDue === null || dueMs < Date.parse(nextDue)) nextDue = card.due;
      }
    }

    setStats({
      practiced,
      accuracy: attemptsTotal > 0 ? Math.round((attemptsCorrect / attemptsTotal) * 100) : null,
      dueCount: dueItems.size,
      nextDue,
      wrongCount: wrongIds.filter((id) => officialIds.has(id)).length,
      vocabCount,
    });
  }, []);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  // 切回刷题 Tab（hidden 移除）时刷新统计
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) void loadStats();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [loadStats]);

  const filterOptions: { value: PracticeFilter; label: string; count: number }[] = [
    { value: 'all', label: '全部', count: counts.all },
    { value: 'ox', label: '1号 ○×', count: counts.ox },
    { value: 'choice', label: '2号 4択', count: counts.choice },
  ];

  const canStart = filteredCount > 0;

  return (
    <div className="quiz-page" ref={rootRef}>
      <header className="quiz-head">
        <h1 className="quiz-title">刷题</h1>
        <p className="quiz-subtitle muted">答完即出双语解析，错题和生词自动归档。</p>
      </header>

      <section className="card quiz-stats" aria-label="学习统计">
        <div className="quiz-stats-main">
          <div className="quiz-stat">
            <span className="quiz-stat-label">已练题数</span>
            <span className="quiz-stat-value mono">
              {stats.practiced}
              <span className="quiz-stat-den">/{totalQuestions}</span>
            </span>
          </div>
          <div className="quiz-stat">
            <span className="quiz-stat-label">正确率</span>
            <span className="quiz-stat-value mono">
              {stats.accuracy === null ? '—' : `${stats.accuracy}%`}
            </span>
          </div>
        </div>
        <div className="quiz-stats-sub">
          <div className="quiz-stat-sub">
            <span className="quiz-stat-sub-value mono amber">{stats.dueCount}</span>
            <span className="quiz-stat-sub-label">今日待复习</span>
          </div>
          <div className="quiz-stat-sub">
            <span className="quiz-stat-sub-value mono red">{stats.wrongCount}</span>
            <span className="quiz-stat-sub-label">错题</span>
          </div>
          <div className="quiz-stat-sub">
            <span className="quiz-stat-sub-value mono cyan">{stats.vocabCount}</span>
            <span className="quiz-stat-sub-label">生词</span>
          </div>
        </div>
      </section>

      <section className="card quiz-entry" aria-label="练习">
        <div className="quiz-entry-head">
          <h2 className="quiz-entry-title">练习</h2>
          <span className="chip chip-amber quiz-entry-chip">{filteredCount} 题</span>
        </div>
        <p className="quiz-entry-desc muted">按题型筛选官方例題，答完立即看中文与日文解析。</p>

        {totalQuestions === 0 && (
          <div className="quiz-empty-banner" role="status">
            <span className="chip chip-amber">题库准备中</span>
            <span className="muted">官方例題正在录入，稍后即可开始练习。</span>
          </div>
        )}

        <div className="quiz-field">
          <span className="quiz-field-label">题型</span>
          <div
            className="segmented quiz-segmented-wide"
            role="group"
            aria-label="题型筛选"
          >
            {filterOptions.map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-pressed={filter === opt.value}
                disabled={opt.count === 0 && opt.value !== 'all'}
                onClick={() => setFilter(opt.value)}
              >
                {opt.label}
                <span className="mono quiz-seg-count">{opt.count}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="quiz-field">
          <span className="quiz-field-label">出题顺序</span>
          <div className="segmented quiz-order-segmented" role="group" aria-label="出题顺序">
            <button
              type="button"
              aria-pressed={order === 'seq'}
              onClick={() => setOrder('seq')}
            >
              顺序
            </button>
            <button
              type="button"
              aria-pressed={order === 'random'}
              onClick={() => setOrder('random')}
            >
              随机
            </button>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-primary btn-block quiz-start-btn"
          disabled={!canStart}
          onClick={() => onStartPractice(filter, order)}
        >
          {canStart ? `开始练习（${filteredCount}）` : '题库准备中'}
        </button>
      </section>

      <section className="card quiz-entry" aria-label="今日复习">
        <div className="quiz-entry-head">
          <h2 className="quiz-entry-title">今日复习</h2>
          <span className={`chip quiz-entry-chip ${stats.dueCount > 0 ? 'chip-amber' : ''}`}>
            {stats.dueCount > 0 ? `待复习 ${stats.dueCount}` : '已完成'}
          </span>
        </div>
        <p className="quiz-entry-desc muted">
          {stats.dueCount > 0
            ? '按间隔重复曲线安排到期的题目与阅读自测。'
            : '今日复习已完成，明天再来巩固吧。'}
        </p>
        {stats.dueCount === 0 && stats.nextDue && (
          <p className="quiz-next-due">下次复习：{describeDue(stats.nextDue)}</p>
        )}
        <button
          type="button"
          className={`btn btn-block quiz-start-btn ${stats.dueCount > 0 ? 'btn-primary' : ''}`}
          disabled={stats.dueCount === 0}
          onClick={onStartReview}
        >
          {stats.dueCount > 0 ? `开始复习（${stats.dueCount}）` : '今日复习已完成'}
        </button>
      </section>

      <button type="button" className="card quiz-link-card" onClick={onOpenWrong}>
        <span className="quiz-link-main">
          <span className="quiz-entry-head">
            <span className="quiz-entry-title">错题本</span>
            <span className={`chip quiz-entry-chip ${stats.wrongCount > 0 ? 'chip-red' : ''}`}>
              {stats.wrongCount} 题
            </span>
          </span>
          <span className="quiz-entry-desc muted">最近一次答错的题；重做答对后自动移出。</span>
        </span>
        <span className="quiz-link-chevron" aria-hidden="true">
          ›
        </span>
      </button>

      <button type="button" className="card quiz-link-card" onClick={onOpenVocab}>
        <span className="quiz-link-main">
          <span className="quiz-entry-head">
            <span className="quiz-entry-title">生词本</span>
            <span className={`chip quiz-entry-chip ${stats.vocabCount > 0 ? 'chip-cyan' : ''}`}>
              {stats.vocabCount} 词
            </span>
          </span>
          <span className="quiz-entry-desc muted">解析里点开的生词，可在这里集中查看。</span>
        </span>
        <span className="quiz-link-chevron" aria-hidden="true">
          ›
        </span>
      </button>
    </div>
  );
}
