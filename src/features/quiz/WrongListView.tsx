import { useEffect, useState } from 'react';
import { getQuestionById } from '../../data';
import { getQuestionStats, getWrongQuestionIds, type QuestionStat } from '../../lib/db';
import type { QuizQuestion } from '../../types';
import { formatAnswerValue, plainJa, sourceBadgeOf } from './quizData';

interface WrongListViewProps {
  onBack: () => void;
  onStart: (ids: string[]) => void;
}

interface WrongRow {
  question: QuizQuestion;
  stat: QuestionStat | undefined;
}

export default function WrongListView({ onBack, onStart }: WrongListViewProps) {
  const [rows, setRows] = useState<WrongRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [ids, stats] = await Promise.all([getWrongQuestionIds(), getQuestionStats()]);
        if (cancelled) return;
        const next: WrongRow[] = [];
        for (const id of ids) {
          const question = getQuestionById(id);
          if (!question) continue;
          next.push({ question, stat: stats[id] });
        }
        setRows(next);
        setError(false);
      } catch (err) {
        console.warn('[quiz] 读取错题本失败', err);
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const ids = rows.map((row) => row.question.id);

  return (
    <div className="quiz-page">
      <div className="quiz-subhead">
        <button
          type="button"
          className="btn btn-ghost btn-sm quiz-back-btn"
          onClick={onBack}
          aria-label="返回刷题首页"
        >
          ← 返回
        </button>
        <h1 className="quiz-title quiz-title-sm">错题本</h1>
        <span className="chip quiz-subhead-count">{rows.length} 题</span>
      </div>
      <p className="quiz-subtitle muted">最近一次作答错误的题。重做答对后会从列表中自动移出。</p>

      {rows.length > 0 && (
        <button
          type="button"
          className="btn btn-primary btn-block quiz-redo-btn"
          onClick={() => onStart(ids)}
        >
          全部重做（{rows.length}）
        </button>
      )}

      {error && (
        <p className="red quiz-notice" role="status">
          错题本读取失败，请稍后重试。
        </p>
      )}

      {loading ? (
        <div className="card quiz-empty">
          <p className="muted">加载中…</p>
        </div>
      ) : rows.length === 0 ? (
        <div className="card quiz-empty">
          <p className="quiz-empty-title">还没有错题，去练习吧</p>
          <p className="muted">答错的题会自动收进这里，重做答对后消失。</p>
          <button type="button" className="btn btn-primary" onClick={onBack}>
            去练习
          </button>
        </div>
      ) : (
        <ul className="quiz-list">
          {rows.map(({ question, stat }) => {
            const badge = sourceBadgeOf({
              source: question.source,
              kind: question.kind,
              srsKind: 'question',
            });
            return (
              <li key={question.id}>
                <button
                  type="button"
                  className="card quiz-row-card"
                  onClick={() => onStart([question.id])}
                >
                  <span className="quiz-row-top">
                    <span className={badge.className}>{badge.label}</span>
                    <span className="mono faint quiz-row-id">{question.id}</span>
                    {stat && (
                      <span className="chip chip-red quiz-row-last">
                        上次选 {formatAnswerValue(question, stat.lastChosen)}
                      </span>
                    )}
                  </span>
                  <span className="quiz-row-topic muted">
                    {question.sourceLabel ? `${question.sourceLabel} · ` : ''}
                    {question.topicZh}
                  </span>
                  <span className="quiz-row-stem" lang="ja">
                    {plainJa(question.stemJa)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
