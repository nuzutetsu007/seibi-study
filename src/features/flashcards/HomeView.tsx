import { useState } from 'react';
import { DAILY_NEW_CARDS_OPTIONS } from '../../lib/db';
import { useSettings } from '../../lib/settings';
import { VOCAB_STATS } from '../../data/vocab';
import type { QueueSummary } from './queue';

interface HomeViewProps {
  summary: QueueSummary;
  streak: number;
  activeDays: number;
  loading: boolean;
  onStart: () => void;
  onRefresh: () => void;
  onEditSettings?: () => void;
}

function computedTodayParts(summary: QueueSummary): {
  due: number;
  newCount: number;
  focus: number;
  total: number;
} {
  const due = summary.dueCards.length;
  const newCount = summary.newTerms.length;
  return { due, newCount, focus: due + newCount, total: summary.cardTotal };
}

export default function HomeView({
  summary,
  streak,
  activeDays,
  loading,
  onStart,
  onRefresh,
}: HomeViewProps) {
  const { settings, updateSettings } = useSettings();
  const [pending, setPending] = useState(false);
  const parts = computedTodayParts(summary);

  const dailyLimit = summary.limit;
  const limitLabel = dailyLimit === 0 ? '不限' : `${dailyLimit} 词/天`;
  const newQuota =
    summary.limit === 0 ? null : Math.max(0, summary.limit - summary.newDoneToday);

  const changeLimit = async (value: number) => {
    if (pending || value === dailyLimit) return;
    setPending(true);
    try {
      await updateSettings({ dailyNewCards: value });
      onRefresh();
    } finally {
      setPending(false);
    }
  };

  const disabled = loading || parts.focus === 0;
  const allDone = !loading && parts.focus === 0;

  return (
    <div className="fc-page">
      <div className="fc-head">
        <h1 className="fc-title">单词</h1>
        <p className="fc-subtitle muted">
          每天背一点整備术语 · 词库共 {VOCAB_STATS.total} 词（{VOCAB_STATS.fromChapters} 来自章节 ·{' '}
          {VOCAB_STATS.fromQuestions} 来自题目）
        </p>
      </div>

      <section className="card fc-stats" aria-label="今日单词统计">
        <div className="fc-stats-main">
          <div className="fc-stat">
            <div className="fc-stat-label">今日待背</div>
            <div className="fc-stat-value">
              {loading ? '—' : parts.focus}
              <span className="fc-stat-den">词</span>
            </div>
          </div>
          <div className="fc-stat">
            <div className="fc-stat-label">连续打卡</div>
            <div className="fc-stat-value">
              {streak}
              <span className="fc-stat-den">天</span>
            </div>
          </div>
        </div>
        <div className="fc-stats-sub">
          <div className="fc-stat-sub">
            <div className="fc-stat-sub-value">{parts.due}</div>
            <div className="fc-stat-sub-label">待复习</div>
          </div>
          <div className="fc-stat-sub">
            <div className="fc-stat-sub-value">{summary.newDoneToday}</div>
            <div className="fc-stat-sub-label">今日已学</div>
          </div>
          <div className="fc-stat-sub">
            <div className="fc-stat-sub-value">{parts.newCount}</div>
            <div className="fc-stat-sub-label">今日新词</div>
          </div>
        </div>
      </section>

      <section className="card fc-limit-card" aria-label="每日新词上限">
        <div className="fc-limit-head">
          <div>
            <div className="fc-entry-title">每日新词上限</div>
            <div className="fc-stat-label muted">
              当前 {limitLabel}
              {newQuota === null ? '' : ` · 还剩 ${newQuota} 个新词额度`}
            </div>
          </div>
          <span className="badge badge-amber fc-chip">{summary.learnedTotal} / {VOCAB_STATS.total} 已学</span>
        </div>
        <div className="segmented fc-segmented" role="group" aria-label="每日新词上限">
          {DAILY_NEW_CARDS_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              aria-pressed={dailyLimit === opt.value}
              disabled={pending}
              onClick={() => void changeLimit(opt.value)}
              style={{ flex: '1 1 0', minWidth: 0, padding: '8px 4px', fontSize: 'var(--fs-sm)' }}
            >
              {opt.label}
            </button>
          ))}
        </div>
        {settings.dailyNewCards !== undefined && settings.dailyNewCards !== dailyLimit && (
          <p className="fc-stat-label muted" style={{ marginTop: 6 }}>
            （设置中的上限为 {settings.dailyNewCards === 0 ? '不限' : settings.dailyNewCards}）
          </p>
        )}
      </section>

      <section className="card fc-entry" aria-label="开始背单词">
        <div className="fc-entry-head">
          <div className="fc-entry-title">今天的队列</div>
          {allDone ? (
            <span className="badge badge-green fc-chip">今日已完成</span>
          ) : (
            <span className="badge badge-cyan fc-chip">
              {parts.due > 0 ? `${parts.due} 复习` : ''}
              {parts.due > 0 && parts.newCount > 0 ? ' + ' : ''}
              {parts.newCount > 0 ? `${parts.newCount} 新词` : ''}
            </span>
          )}
        </div>
        {allDone ? (
          <p className="fc-entry-desc muted">
            今天的新词和到期复习都清零了。明天再来，或者调整每日新词上限多学一点。
          </p>
        ) : (
          <p className="fc-entry-desc muted">
            先复习到期卡片，再按词库顺序背今日新词。点击卡片或按空格翻面看假名、释义和来源。
          </p>
        )}
        <button
          type="button"
          className="btn btn-primary btn-block fc-start-btn"
          disabled={disabled}
          onClick={onStart}
        >
          {allDone ? '今日已完成' : `开始背单词（${parts.focus}）`}
        </button>
      </section>

      <section className="card fc-info" aria-label="词库信息">
        <div className="fc-info-row">
          <span className="fc-stat-label muted">词库总数</span>
          <span className="mono">{VOCAB_STATS.total} 词</span>
        </div>
        <div className="fc-info-row">
          <span className="fc-stat-label muted">已建立卡片</span>
          <span className="mono">{summary.cardTotal} 张</span>
        </div>
        <div className="fc-info-row">
          <span className="fc-stat-label muted">累计学习天数</span>
          <span className="mono">{activeDays} 天</span>
        </div>
      </section>
    </div>
  );
}
