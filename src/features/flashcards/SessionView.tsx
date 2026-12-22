import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { gradeCard, getSrsCard } from '../../lib/db';
import { GRADE_META, previewInterval, type Grade, type SrsCard } from '../../lib/srs';
import { RubyText } from '../../components/RubyText';
import type { FlashcardItem } from './queue';

export interface FlashcardRoundResult {
  total: number;
  graded: number;
  counts: Record<Grade, number>;
  /** 本轮评价为忘记的单词 */
  forgot: string[];
}

interface SessionViewProps {
  queue: FlashcardItem[];
  onExit: () => void;
  onFinished: (result: FlashcardRoundResult) => void;
}

function emptyCounts(): Record<Grade, number> {
  return { 0: 0, 1: 0, 2: 0, 3: 0 };
}

/**
 * 闪卡会话：正面只显示日文词，点击 / 空格翻面显示读音、中文释义、英文、备注与来源；
 * 翻面后四档评价（忘记/模糊/记得/秒答），按钮上显示评价后的间隔预览。
 */
export default function SessionView({ queue, onExit, onFinished }: SessionViewProps) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [card, setCard] = useState<SrsCard | undefined>(undefined);
  const [cardLoading, setCardLoading] = useState(true);
  const [grading, setGrading] = useState(false);
  const [picked, setPicked] = useState<Grade | null>(null);
  const [counts, setCounts] = useState<Record<Grade, number>>(emptyCounts);
  const [forgot, setForgot] = useState<string[]>([]);
  const [done, setDone] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const finishedRef = useRef(false);
  // 本轮动态队列：忘记的词会被追回到队尾（最多追回 2 次，避免无限循环）
  const [items, setItems] = useState<FlashcardItem[]>(queue);
  const requeueCount = useRef<Map<string, number>>(new Map());

  const item = items[index];
  const total = items.length;

  // 加载当前词的现有 SRS 卡（用于间隔预览）
  useEffect(() => {
    if (!item || done) return;
    let cancelled = false;
    setCardLoading(true);
    setCard(undefined);
    setFlipped(false);
    setPicked(null);
    getSrsCard('vocab', item.term)
      .then((value) => {
        if (!cancelled) setCard(value);
      })
      .catch((err) => {
        console.warn('[flashcards] 读取卡片失败', err);
      })
      .finally(() => {
        if (!cancelled) setCardLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [item, done]);

  const finish = useCallback(
    (finalCounts: Record<Grade, number>, finalForgot: string[]) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      setDone(true);
      onFinished({
        total,
        graded: Object.values(finalCounts).reduce((a, b) => a + b, 0),
        counts: finalCounts,
        forgot: finalForgot,
      });
    },
    [total, onFinished],
  );

  const handleGrade = useCallback(
    async (grade: Grade) => {
      if (!item || !flipped || grading || picked !== null || done) return;
      setGrading(true);
      setPicked(grade);
      try {
        await gradeCard('vocab', item.term, grade);
        const nextCounts = { ...counts, [grade]: counts[grade] + 1 };
        const nextForgot =
          grade === 0 && !forgot.includes(item.vocab.term) ? [...forgot, item.vocab.term] : forgot;
        setCounts(nextCounts);
        setForgot(nextForgot);
        // 忘记 → 本轮队尾再出现一次（最多 2 次），巩固记忆
        let nextItems = items;
        if (grade === 0) {
          const tries = requeueCount.current.get(item.term) ?? 0;
          if (tries < 2) {
            requeueCount.current.set(item.term, tries + 1);
            nextItems = [...items, { ...item, card: undefined }];
            setItems(nextItems);
          }
        }
        if (index + 1 >= nextItems.length) {
          finish(nextCounts, nextForgot);
        } else {
          setIndex(index + 1);
        }
      } catch (err) {
        console.warn('[flashcards] 评价失败', err);
        setPicked(null);
      } finally {
        setGrading(false);
      }
    },
    [item, flipped, grading, picked, done, counts, forgot, index, finish, items, total],
  );

  const flip = useCallback(() => {
    if (!item || done) return;
    setFlipped((v) => !v);
  }, [item, done]);

  // 键盘：空格 / Enter 翻面，1-4 评价，Esc 退出
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        onExit();
        return;
      }
      if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        flip();
        return;
      }
      if (event.key >= '1' && event.key <= '4') {
        event.preventDefault();
        if (flipped) void handleGrade((Number(event.key) - 1) as Grade);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [flip, handleGrade, flipped, onExit]);

  // 翻面/切词后滚动回顶部，保证下一张卡正面可见
  useEffect(() => {
    rootRef.current?.scrollIntoView({ block: 'start', behavior: 'auto' });
  }, [index, done]);

  const previews = useMemo(
    () => GRADE_META.map((meta) => ({ meta, preview: previewInterval(card, meta.grade) })),
    [card],
  );

  const progress = total === 0 ? 0 : Math.min(100, Math.round((index / total) * 100));

  if (done) {
    return (
      <div className="fc-page" ref={rootRef}>
        <button type="button" className="btn btn-ghost btn-sm fc-back" onClick={onExit}>
          ← 返回
        </button>
        <section className="card fc-done-card" aria-label="本轮完成">
          <div className="fc-done-emoji" aria-hidden="true">✓</div>
          <h2 className="fc-title-sm">本轮完成！</h2>
          <p className="muted fc-entry-desc">
            共评价 {Object.values(counts).reduce((a, b) => a + b, 0)} 词（{total} 张卡片）。
          </p>
          <div className="fc-result-grid">
            {GRADE_META.map((meta) => (
              <div key={meta.grade} className="fc-result-cell">
                <div className={`fc-result-label fc-grade-${meta.grade}`}>{meta.label}</div>
                <div className="fc-result-value">{counts[meta.grade]}</div>
              </div>
            ))}
          </div>
          {forgot.length > 0 && (
            <div className="fc-forgot">
              <div className="fc-stat-label">需要再看一眼（忘记）</div>
              <div className="fc-forgot-list">
                {forgot.map((term) => (
                  <span key={term} className="fc-forgot-chip">
                    {term}
                  </span>
                ))}
              </div>
            </div>
          )}
          <p className="fc-stat-label muted" style={{ textAlign: 'center' }}>
            想起的间隔已安排好；忘记的词 10 分钟后会再次出现在复习里。
          </p>
          <button type="button" className="btn btn-primary btn-block fc-start-btn" onClick={onExit}>
            返回单词首页
          </button>
        </section>
      </div>
    );
  }

  if (!item) {
    return (
      <div className="fc-page" ref={rootRef}>
        <button type="button" className="btn btn-ghost btn-sm fc-back" onClick={onExit}>
          ← 返回
        </button>
        <section className="card fc-done-card">
          <h2 className="fc-title-sm">今日已完成</h2>
          <p className="muted fc-entry-desc">没有待背的单词了。</p>
          <button type="button" className="btn btn-primary btn-block" onClick={onExit}>
            返回单词首页
          </button>
        </section>
      </div>
    );
  }

  const vocab = item.vocab;

  return (
    <div className="fc-page fc-session" ref={rootRef}>
      <div className="fc-session-top">
        <button type="button" className="btn btn-ghost btn-sm fc-back" onClick={onExit}>
          ← 退出
        </button>
        <div className="fc-progress-text mono">
          {index + 1} / {total}
        </div>
      </div>
      <div
        className="fc-progress"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={index}
        aria-label="本轮进度"
      >
        <div className="fc-progress-bar" style={{ width: `${progress}%` }} />
      </div>

      <section
        className={`card fc-card ${flipped ? 'is-flipped' : ''}`}
        role="button"
        tabIndex={0}
        aria-label={flipped ? '单词背面' : '单词正面，点击翻面'}
        onClick={flip}
        onKeyDown={(event) => {
          if (event.key === ' ' || event.key === 'Enter') {
            event.preventDefault();
            flip();
          }
        }}
      >
        <div className="fc-card-tag">
          <span className="badge badge-cyan fc-chip">
            {item.card ? '复习' : '新词'}
          </span>
          {item.card && (
            <span className="fc-stat-label muted">
              {item.card.reps > 0 ? `第 ${item.card.reps + 1} 次 · 间隔 ${item.card.interval} 天` : '再次学习'}
            </span>
          )}
        </div>

        <div className="fc-front" lang="ja">
          {vocab.displayTerm}
        </div>

        {!flipped ? (
          <div className="fc-flip-hint">
            <span className="fc-hint-btn">点击或按空格翻面</span>
          </div>
        ) : (
          <div className="fc-card-back">
            <div className="fc-divider" />
            {vocab.kana && (
              <div className="fc-kana" lang="ja">
                {vocab.kana}
              </div>
            )}
            <div className="fc-zh">{vocab.zh || '（无中文释义）'}</div>
            {vocab.en && (
              <div className="fc-en">
                <span className="fc-field-label">EN</span>
                {vocab.en}
              </div>
            )}
            {vocab.note && (
              <div className="fc-note">
                <span className="fc-field-label">备注</span>
                <RubyText text={vocab.note} />
              </div>
            )}
            <div className="fc-source">
              <span className="fc-field-label">来源</span>
              <span className="fc-source-label">{vocab.sourceLabel || '词库'}</span>
              {vocab.sources.length > 1 && (
                <details className="fc-source-more">
                  <summary>另有 {vocab.sources.length - 1} 处出处</summary>
                  <ul>
                    {vocab.sources.slice(1).map((src) => (
                      <li key={src.key}>{src.label}</li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          </div>
        )}
      </section>

      {flipped ? (
        <section className="card fc-grade-card" aria-label="掌握程度评价">
          <div className="fc-grade-head">
            <span className="fc-entry-title">掌握程度</span>
            <span className="muted fc-grade-sub">评价后进入下一张</span>
          </div>
          <div className="fc-grade-grid" role="group" aria-label="选择掌握程度">
            {previews.map(({ meta, preview }) => {
              const isPicked = picked === meta.grade;
              return (
                <button
                  key={meta.grade}
                  type="button"
                  className={`fc-grade-btn fc-grade-${meta.grade}${isPicked ? ' is-picked' : ''}`}
                  disabled={grading || picked !== null || cardLoading}
                  onClick={(event) => {
                    event.stopPropagation();
                    void handleGrade(meta.grade);
                  }}
                >
                  <span className="fc-grade-label">
                    <span className="fc-grade-key mono">{meta.grade + 1}</span>
                    {meta.label}
                  </span>
                  <span className="fc-grade-interval mono">{preview.label}</span>
                </button>
              );
            })}
          </div>
          <p className="fc-grade-note muted">空格翻面 · 数字键 1-4 评价 · Esc 退出</p>
        </section>
      ) : (
        <p className="fc-grade-note muted fc-front-note">想不起来也没关系，翻面后按真实感受评价。</p>
      )}
    </div>
  );
}
