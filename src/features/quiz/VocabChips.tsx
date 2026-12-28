import { useMemo, useState } from 'react';
import type { VocabItem } from '../../types';

interface VocabChipsProps {
  vocab: VocabItem[];
}

/**
 * 解析下方的生词 chip：点击展开详情（只读展示）。
 * 3D 版不做生词本 / 闪卡，因此这里不读写任何存储，仅展示题目自带的生词数据。
 */
export function VocabChips({ vocab }: VocabChipsProps) {
  const [openTerm, setOpenTerm] = useState<string | null>(null);

  const openItem = useMemo(
    () => vocab.find((v) => v.term === openTerm) ?? null,
    [vocab, openTerm],
  );

  if (vocab.length === 0) return null;

  const handleToggleOpen = (term: string) => {
    setOpenTerm((prev) => (prev === term ? null : term));
  };

  return (
    <section className="card quiz-vocab" aria-label="生词">
      <div className="quiz-vocab-head-row">
        <h2 className="quiz-vocab-title">生词 · 点击查看</h2>
        <span className="quiz-vocab-note-hint">仅展示</span>
      </div>
      <div className="quiz-vocab-chips">
        {vocab.map((v) => {
          const isOpen = openTerm === v.term;
          return (
            <button
              key={v.term}
              type="button"
              className="chip chip-cyan quiz-vocab-chip"
              aria-expanded={isOpen}
              onClick={() => handleToggleOpen(v.term)}
            >
              <span lang="ja">{v.term}</span>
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
        </div>
      )}
    </section>
  );
}

export default VocabChips;
