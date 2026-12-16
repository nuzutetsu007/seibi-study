import { useEffect, useMemo, useState } from 'react';
import { getVocab, removeVocab, type VocabEntry } from '../../lib/db';

interface VocabListViewProps {
  onBack: () => void;
}

export default function VocabListView({ onBack }: VocabListViewProps) {
  const [list, setList] = useState<VocabEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState('');
  const [removing, setRemoving] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getVocab()
      .then((items) => {
        if (!cancelled) setList(items);
      })
      .catch((err) => {
        console.warn('[quiz] 读取生词本失败', err);
        if (!cancelled) setError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((item) => {
      const haystack = [item.term, item.kana ?? '', item.zh, item.en ?? '', item.note ?? '']
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [list, query]);

  async function handleRemove(term: string) {
    if (removing) return;
    setRemoving(term);
    setError(false);
    try {
      await removeVocab(term);
      setList((prev) => prev.filter((item) => item.term !== term));
    } catch (err) {
      console.warn('[quiz] 移出生词失败', err);
      setError(true);
    } finally {
      setRemoving(null);
    }
  }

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
        <h1 className="quiz-title quiz-title-sm">生词本</h1>
        <span className="chip quiz-subhead-count">{list.length} 词</span>
      </div>

      <div className="quiz-search">
        <input
          type="search"
          className="input"
          placeholder="搜索 日文 / 假名 / 中文 / 英文"
          aria-label="搜索生词"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>

      {error && (
        <p className="red quiz-notice" role="status">
          操作失败，请稍后重试。
        </p>
      )}

      {loading ? (
        <div className="card quiz-empty">
          <p className="muted">加载中…</p>
        </div>
      ) : list.length === 0 ? (
        <div className="card quiz-empty">
          <p className="quiz-empty-title">还没有生词</p>
          <p className="muted">在阅读或刷题解析里点生词即可加入。</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="card quiz-empty">
          <p className="quiz-empty-title">没有匹配的生词</p>
          <p className="muted">换个关键词试试。</p>
        </div>
      ) : (
        <ul className="quiz-vocab-list">
          {filtered.map((item) => (
            <li key={item.term} className="card quiz-vocab-row">
              <div className="quiz-vocab-row-head">
                <div className="quiz-vocab-row-main">
                  <span className="quiz-vocab-term" lang="ja">
                    {item.term}
                  </span>
                  {item.kana && <span className="quiz-vocab-kana muted">{item.kana}</span>}
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm quiz-remove-btn"
                  disabled={removing === item.term}
                  onClick={() => void handleRemove(item.term)}
                >
                  {removing === item.term ? '移除中…' : '移除'}
                </button>
              </div>
              <div className="quiz-vocab-row-zh">{item.zh}</div>
              {item.en && <div className="quiz-vocab-row-en muted">EN: {item.en}</div>}
              {item.note && <div className="quiz-vocab-row-note muted">{item.note}</div>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
