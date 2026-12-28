import { useEffect, useState } from 'react';
import { RubyText } from '../../components/RubyText';
import { addAttempt, getSrsCard, gradeCard } from '../../lib/db';
import { GRADE_META, previewInterval, type Grade, type SrsCard } from '../../lib/srs';
import { useSettings } from '../../lib/settings';
import QuestionCard from './QuestionCard';
import VocabChips from './VocabChips';
import {
  formatAnswerValue,
  modeLabelOf,
  sourceBadgeOf,
  type QuizItem,
  type SessionConfig,
} from './quizData';

interface SessionViewProps {
  config: SessionConfig;
  queue: QuizItem[];
  onExit: () => void;
  onRestart: () => void;
}

export default function SessionView({ config, queue, onExit, onRestart }: SessionViewProps) {
  const { settings } = useSettings();
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [results, setResults] = useState<boolean[]>([]);
  const [finished, setFinished] = useState(false);

  // 复习模式：当前题已有的 SRS 卡（用于显示评价后的间隔）与评价状态
  const [card, setCard] = useState<SrsCard | undefined>(undefined);
  const [cardLoading, setCardLoading] = useState(false);
  const [graded, setGraded] = useState(false);
  const [chosenGrade, setChosenGrade] = useState<Grade | null>(null);
  const [grading, setGrading] = useState(false);

  const [notice, setNotice] = useState<string | null>(null);

  const total = queue.length;
  const item: QuizItem | undefined = queue[index];
  const isReview = config.mode === 'review';
  const isLast = index + 1 >= total;
  const answered = selected !== null;
  const correct = item && selected !== null ? selected === item.answer : false;
  const currentKey = item?.key;

  // 滚动回顶部（切题 / 进入结果页）
  useEffect(() => {
    try {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      // 忽略不支持 smooth 的环境
    }
  }, [index, finished]);

  // 复习模式：加载当前题现有的 SRS 卡
  useEffect(() => {
    const current = item;
    if (!isReview || !current || finished) {
      setCard(undefined);
      setCardLoading(false);
      return;
    }
    let cancelled = false;
    setCard(undefined);
    setCardLoading(true);
    getSrsCard(current.srsKind, current.id)
      .then((existing) => {
        if (!cancelled) setCard(existing);
      })
      .catch((err) => {
        console.warn('[quiz] 读取复习卡片失败', err);
        if (!cancelled) setCard(undefined);
      })
      .finally(() => {
        if (!cancelled) setCardLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReview, currentKey, finished]);

  async function handleAnswer(choice: number) {
    if (!item || selected !== null || finished) return;
    const isCorrect = choice === item.answer;
    setSelected(choice);
    setResults((prev) => [...prev, isCorrect]);
    setGraded(false);
    setChosenGrade(null);
    setNotice(null);

    // 答题记录：check 题不记 attempts
    if (item.srsKind === 'question') {
      try {
        await addAttempt({
          questionId: item.id,
          chosen: choice,
          correct: isCorrect,
          mode: config.mode,
        });
      } catch (err) {
        console.warn('[quiz] 保存答题记录失败', err);
        setNotice('答题记录保存失败（仍可继续作答）');
      }
    }

    // 练习 / 错题模式立即更新 SRS；复习模式等用户点评价按钮再更新
    if (!isReview) {
      try {
        if (!isCorrect) {
          await gradeCard(item.srsKind, item.id, 0);
        } else {
          const existing = await getSrsCard(item.srsKind, item.id);
          // 已有卡片不重置长间隔；只有第一次答对才建卡
          if (!existing) await gradeCard(item.srsKind, item.id, 2);
        }
      } catch (err) {
        console.warn('[quiz] 更新复习卡片失败', err);
        setNotice('复习卡片更新失败（不影响继续作答）');
      }
    }
  }

  async function handleGrade(grade: Grade) {
    if (!item || !isReview || selected === null || graded || grading || cardLoading) return;
    setGrading(true);
    setChosenGrade(grade);
    setNotice(null);
    try {
      await gradeCard(item.srsKind, item.id, grade);
    } catch (err) {
      console.warn('[quiz] 保存复习评价失败', err);
      setNotice('评价保存失败，但可以继续下一题');
    } finally {
      setGraded(true);
      setGrading(false);
    }
  }

  function handleNext() {
    if (selected === null) return;
    if (isReview && !graded) return;
    if (isLast) {
      setFinished(true);
      return;
    }
    setSelected(null);
    setGraded(false);
    setChosenGrade(null);
    setNotice(null);
    setIndex((i) => i + 1);
  }

  if (finished) {
    const correctCount = results.filter(Boolean).length;
    const totalCount = results.length;
    const pct = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
    const wrongItems = queue.filter((_, i) => results[i] === false);
    return (
      <div className="quiz-page">
        <div className="card quiz-result">
          <span className="chip chip-amber quiz-result-mode">{modeLabelOf(config.mode)}完成</span>
          <h1 className="quiz-result-title">本次结果</h1>
          <div className="quiz-result-score">
            <span className="quiz-result-num mono amber">{correctCount}</span>
            <span className="quiz-result-slash">/</span>
            <span className="quiz-result-den mono">{totalCount}</span>
          </div>
          <div className="quiz-result-pct mono">{pct}%</div>
          <div
            className="bar quiz-result-bar"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
            aria-label="正确率"
          >
            <span style={{ width: `${pct}%` }} />
          </div>
          <p className="muted quiz-result-text">
            本次答对 {correctCount} / {totalCount} 题 · 正确率 {pct}%
            {wrongItems.length > 0 && ` · 答错 ${wrongItems.length} 题`}
          </p>

          {wrongItems.length > 0 && (
            <section className="quiz-result-review" aria-label="答错回顾">
              <h2 className="quiz-explain-title">答错回顾</h2>
              <ul className="quiz-result-list">
                {wrongItems.map((wrong) => {
                  const wrongBadge = sourceBadgeOf(wrong);
                  return (
                    <li key={wrong.key} className="quiz-result-row">
                      <span className="quiz-result-row-top">
                        <span className={wrongBadge.className}>{wrongBadge.label}</span>
                        <span className="mono amber quiz-result-row-ans">
                          正解 {formatAnswerValue(wrong, wrong.answer)}
                        </span>
                      </span>
                      <span className="quiz-result-row-stem" lang="ja">
                        <RubyText text={wrong.stemJa} ruby={settings.showFurigana} />
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <div className="quiz-result-actions">
            <button
              type="button"
              className="btn btn-primary btn-block quiz-start-btn"
              onClick={onRestart}
            >
              再来一轮
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-block quiz-start-btn"
              onClick={onExit}
            >
              返回首页
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!item) {
    return (
      <div className="quiz-page">
        <div className="card quiz-empty">
          <p className="quiz-empty-title">没有可作答的题目</p>
          <p className="muted">返回首页刷新后再试。</p>
          <button type="button" className="btn btn-primary" onClick={onExit}>
            返回首页
          </button>
        </div>
      </div>
    );
  }

  const progressPct = total > 0 ? ((index + 1) / total) * 100 : 0;

  return (
    <div className="quiz-page quiz-page-session">
      <div className="quiz-session-top">
        <button
          type="button"
          className="btn btn-ghost btn-sm quiz-back-btn"
          onClick={onExit}
          aria-label="退出并返回首页"
        >
          ← 退出
        </button>
        <span className="chip chip-amber quiz-mode-chip">{modeLabelOf(config.mode)}</span>
        <span
          className="mono quiz-progress-text"
          aria-label={`第 ${index + 1} 题，共 ${total} 题`}
        >
          {index + 1} / {total}
        </span>
      </div>
      <div
        className="bar quiz-progress-bar"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={index + 1}
        aria-label="答题进度"
      >
        <span style={{ width: `${progressPct}%` }} />
      </div>

      <QuestionCard
        key={item.key}
        item={item}
        ruby={settings.showFurigana}
        selected={selected}
        onSelect={(value) => void handleAnswer(value)}
      />

      {answered && (
        <div className="quiz-after">
          <div className="quiz-verdict" role="status" aria-live="polite">
            <span className={`chip ${correct ? 'chip-green' : 'chip-red'}`}>
              {correct
                ? '正解！'
                : `不正解 · 正解は ${formatAnswerValue(item, item.answer)}`}
            </span>
            {!correct && selected !== null && (
              <span className="quiz-verdict-mine muted">
                你选了 {formatAnswerValue(item, selected)}
              </span>
            )}
          </div>

          <section className="card quiz-explain" aria-label="解析">
            <h2 className="quiz-explain-title">中文解析</h2>
            <p className="quiz-explain-zh">{item.explanationZh}</p>
            {item.explanationJa && (
              <>
                <div className="divider" />
                <h2 className="quiz-explain-title">日本語</h2>
                <p className="quiz-explain-ja" lang="ja">
                  <RubyText text={item.explanationJa} ruby={settings.showFurigana} />
                </p>
              </>
            )}
          </section>

          <VocabChips key={`vocab-${item.key}`} vocab={item.vocab} />

          {isReview && (
            <section className="card quiz-grade-card" aria-label="掌握程度评价">
              <div className="quiz-grade-head">
                <h2 className="quiz-explain-title">掌握程度</h2>
                <span className="muted quiz-grade-sub">评价后进入下一题</span>
              </div>
              <div className="quiz-grade-grid" role="group" aria-label="选择掌握程度">
                {GRADE_META.map((meta) => {
                  const preview = previewInterval(card, meta.grade);
                  const picked = chosenGrade === meta.grade;
                  return (
                    <button
                      key={meta.grade}
                      type="button"
                      className={`quiz-grade-btn quiz-grade-${meta.grade}${picked ? ' is-picked' : ''}`}
                      disabled={grading || graded || cardLoading}
                      aria-pressed={picked}
                      onClick={() => void handleGrade(meta.grade)}
                    >
                      <span className="quiz-grade-label">{meta.label}</span>
                      <span className="quiz-grade-interval mono">
                        {cardLoading ? '…' : preview.label}
                      </span>
                    </button>
                  );
                })}
              </div>
              {graded ? (
                <p className="green quiz-grade-note">已记录评价</p>
              ) : (
                <p className="muted quiz-grade-note">
                  {cardLoading ? '加载复习间隔…' : '选一个评价后才能继续'}
                </p>
              )}
            </section>
          )}

          {notice && (
            <p className="red quiz-notice" role="status">
              {notice}
            </p>
          )}

          {!isReview ? (
            <button
              type="button"
              className="btn btn-primary btn-block quiz-next-btn"
              onClick={handleNext}
            >
              {isLast ? '查看结果' : '下一题'}
            </button>
          ) : (
            <div className="quiz-next-wrap">
              <button
                type="button"
                className="btn btn-primary btn-block quiz-next-btn"
                disabled={!graded}
                onClick={handleNext}
              >
                {isLast ? '完成' : '下一题'}
              </button>
              {!graded && <p className="muted quiz-wait-hint">请先评价本题的掌握程度</p>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
