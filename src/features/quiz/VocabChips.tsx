import { useCallback, useEffect, useMemo, useState } from 'react';
import { addVocab, getVocab, removeVocab } from '../../lib/db';
import type { VocabItem } from '../../types';

interface VocabChipsProps {
  vocab: VocabItem[];
}

/**
 * 解析下方的生词 chip：点击展开详情，可加入 / 移出生词本。
 * 每个题目卡片各自挂载，挂载时与展开时刷新已保存集合。
 */
export function VocabChips({ vocab }: VocabChipsProps) {
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const [openTerm, setOpenTerm] = useState<string | null>(null);
  const [pendingTerm, setPendingTerm] = useState<string | null>(null);
  const [error, setError] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const list = await getVocab();
      setSaved(new Set(list.map((v) => v.term)));
    } catch (err) {
      console.warn('[quiz] 读取生词本失败', err);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const openItem = useMemo(
    () => vocab.find((v) => v.term === openTerm) ?? null,
    [vocab, openTerm],
  );

  if (vocab.length === 0) return null;

  const handleToggleOpen = (term: string) => {
    const next = openTerm === term ? null : term;
    setOpenTerm(next);
    setError(false);
    if (next) void refresh();
  };

  const handleToggleSave = async (item: VocabItem) => {
    if (pendingTerm) return;
    setPendingTerm(item.term);
    setError(false);
    const isSaved = saved.has(item.term);
    try {
      if (isSaved) {
        await removeVocab(item.term);
      } else {
        await addVocab(item);
      }
      setSaved((prev) => {
        const next = new Set(prev);
        if (isSaved) next.delete(item.term);
        else next.add(item.term);
        return next;
      });
    } catch (err) {
      console.warn('[quiz] 更新生词本失败', err);
      setError(true);
    } finally {
      setPendingTerm(null);
    }
  };

  const openIsSaved = openItem ? saved.has(openItem.term) : false;

  return (
    <section className="quiz-vocab" aria-label="生词">
      <h2 className="quiz-vocab-title">生词 · 点击查看</h2>
      <div className="quiz-vocab-chips">
        {vocab.map((v) => {
          const isOpen = openTerm === v.term;
          const isSaved = saved.has(v.term);
          return (
            <button
              key={v.term}
              type="button"
              className="chip chip-cyan quiz-vocab-chip"
              aria-expanded={isOpen}
              onClick={() => handleToggleOpen(v.term)}
            >
              <span lang="ja">{v.term}</span>
              {isSaved && (
                <span className="quiz-vocab-chip-mark" aria-label="已加入生词本">
                  ✓
                </span>
              )}
            </button>
          );
        })}
      </div>

      {openItem && (
        <div className="quiz-vocab-detail">
          <div className="quiz-vocab-head">
            <span className="quiz-vocab-term" lang="ja">
              {openItem.term}
            </span>
            {openItem.kana && <span className="quiz-vocab-kana muted">{openItem.kana}</span>}
          </div>
          <div className="quiz-vocab-zh">{openItem.zh}</div>
          {openItem.en && <div className="quiz-vocab-en muted">EN: {openItem.en}</div>}
          {openItem.note && <div className="quiz-vocab-note muted">{openItem.note}</div>}
          <button
            type="button"
            className={`btn btn-sm quiz-vocab-save ${openIsSaved ? 'btn-ghost' : 'btn-primary'}`}
            disabled={pendingTerm === openItem.term}
            onClick={() => void handleToggleSave(openItem)}
          >
            {openIsSaved ? '已加入（移除）' : '加入生词本'}
          </button>
          {error && (
            <p className="red quiz-vocab-error" role="status">
              保存失败，请重试
            </p>
          )}
        </div>
      )}
    </section>
  );
}

export default VocabChips;
