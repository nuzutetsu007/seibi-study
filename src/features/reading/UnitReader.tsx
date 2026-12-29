import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RubyText } from '../../components/RubyText';
import { getSceneDefinition } from '../../three/scenes/registry';
import { ThreeViewport } from '../../three/ThreeViewport';
import {
  getFeynmanNote,
  getUnitProgress,
  gradeCard,
  patchUnitProgress,
  saveFeynmanNote,
  type UnitProgress,
} from '../../lib/db';
import { useSettings } from '../../lib/settings';
import type { ReadingChapter, ReadingUnit, RecallCheck, VocabItem } from '../../types';

type BodyLang = 'both' | 'ja' | 'zh';

interface UnitReaderProps {
  chapter: ReadingChapter;
  unit: ReadingUnit;
  index: number;
  total: number;
  prevUnitId?: string;
  nextUnitId?: string;
  onBackChapter: () => void;
  onBackOverview: () => void;
  onOpenUnit: (unitId: string) => void;
}

function blankProgress(unitId: string): UnitProgress {
  return {
    unitId,
    pretestDone: false,
    checksDone: [],
    readDone: false,
    feynmanDone: false,
    updatedAt: '',
  };
}

function splitParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((para) => para.trim())
    .filter((para) => para.length > 0);
}

function oxLabel(value: number): string {
  return value === 1 ? '○' : '✕';
}

function ProgressBar({ value, label }: { value: number; label: string }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      className="bar"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
    >
      <span style={{ width: `${pct}%` }} />
    </div>
  );
}

/** 词条：开启振假名时用 ruby 标注；关闭时仍以括号保留读音。 */
function VocabTerm({
  item,
  furigana,
  className,
}: {
  item: Pick<VocabItem, 'term' | 'kana'>;
  furigana: boolean;
  className?: string;
}) {
  if (item.kana && furigana) {
    return (
      <span className={className} lang="ja">
        <ruby>
          {item.term}
          <rt>{item.kana}</rt>
        </ruby>
      </span>
    );
  }
  return (
    <span className={className} lang="ja">
      {item.term}
      {item.kana && <span className="reading-kana-inline">（{item.kana}）</span>}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* 顶部工具条                                                          */
/* ------------------------------------------------------------------ */

interface ReaderToolbarProps {
  index: number;
  total: number;
  furigana: boolean;
  hasPrev: boolean;
  hasNext: boolean;
  onToggleFurigana: () => void;
  onBackChapter: () => void;
  onBackOverview: () => void;
  onPrev: () => void;
  onNext: () => void;
}

function ReaderToolbar({
  index,
  total,
  furigana,
  hasPrev,
  hasNext,
  onToggleFurigana,
  onBackChapter,
  onBackOverview,
  onPrev,
  onNext,
}: ReaderToolbarProps) {
  return (
    <div className="reading-toolbar" role="toolbar" aria-label="阅读工具">
      <div className="reading-toolbar-group">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onBackChapter}>
          <span aria-hidden="true">←</span> 章节目录
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onBackOverview}>
          总览
        </button>
      </div>

      <span className="reading-toolbar-count mono" aria-label={`第 ${index + 1} / ${total} 单元`}>
        {String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
      </span>

      <div className="reading-toolbar-group">
        <div className="reading-furi-control">
          <span className="reading-furi-label">振假名</span>
          <button
            type="button"
            role="switch"
            aria-checked={furigana}
            aria-label="振假名（ルビ）显示"
            className="switch"
            onClick={onToggleFurigana}
          />
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={onPrev}
          disabled={!hasPrev}
          aria-label="上一单元"
        >
          <span aria-hidden="true">←</span> 上一单元
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={onNext}
          disabled={!hasNext}
          aria-label="下一单元"
        >
          下一单元 <span aria-hidden="true">→</span>
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 読前予測                                                            */
/* ------------------------------------------------------------------ */

interface PretestCardProps {
  unit: ReadingUnit;
  furigana: boolean;
  choice: boolean | null;
  onAnswer: (value: boolean) => void;
}

function PretestCard({ unit, furigana, choice, onAnswer }: PretestCardProps) {
  const { pretest } = unit;
  const answered = choice !== null;
  const correct = answered && choice === pretest.answer;

  return (
    <section className="card reading-pretest" aria-label="読前予測">
      <div className="reading-card-head">
        <span className="badge badge-amber">読前予測 · 先猜一下</span>
        {answered && (
          <span className="badge badge-green">{correct ? '予測的中 ✓' : '已记录'}</span>
        )}
      </div>
      <p className="reading-stem-ja" lang="ja">
        <RubyText text={pretest.stemJa} ruby={furigana} />
      </p>
      <p className="reading-stem-zh muted">{pretest.stemZh}</p>

      <div className="reading-ox-row" role="group" aria-label="预测 ○ 或 ✕">
        <button
          type="button"
          className={`reading-ox-btn${
            answered && pretest.answer === true
              ? ' is-correct'
              : answered && choice === true
                ? ' is-wrong'
                : ''
          }`}
          disabled={answered}
          aria-pressed={choice === true}
          onClick={() => onAnswer(true)}
        >
          <span className="reading-ox-glyph" aria-hidden="true">
            ○
          </span>
          <span className="reading-ox-sub">正しい</span>
        </button>
        <button
          type="button"
          className={`reading-ox-btn${
            answered && pretest.answer === false
              ? ' is-correct'
              : answered && choice === false
                ? ' is-wrong'
                : ''
          }`}
          disabled={answered}
          aria-pressed={choice === false}
          onClick={() => onAnswer(false)}
        >
          <span className="reading-ox-glyph" aria-hidden="true">
            ✕
          </span>
          <span className="reading-ox-sub">誤り</span>
        </button>
      </div>

      {answered && (
        <div
          className={`reading-result ${correct ? 'is-correct' : 'is-wrong'}`}
          role="status"
        >
          <p className="reading-result-title">
            {correct ? '予測的中 ✓' : '予測不同'}
          </p>
          <p className="reading-result-detail">
            你的預測 <strong>{choice ? '○' : '✕'}</strong> · 正解{' '}
            <strong>{pretest.answer ? '○' : '✕'}</strong>
          </p>
          <p className="reading-result-explain">{pretest.explanationZh}</p>
          <p className="reading-result-note muted">读前预判不要求答对，读完正文后回来验证即可。</p>
        </div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 关键词                                                              */
/* ------------------------------------------------------------------ */

interface KeywordsSectionProps {
  keywords: VocabItem[];
  furigana: boolean;
}

function KeywordsSection({ keywords, furigana }: KeywordsSectionProps) {
  if (keywords.length === 0) return null;
  return (
    <section className="reading-keywords" aria-label="关键词">
      <h3 className="section-title">关键词 · キーワード</h3>
      <div className="reading-keyword-grid">
        {keywords.map((item) => (
          <details className="card card-2 reading-keyword-card" key={item.term}>
            <summary className="reading-keyword-summary">
              <VocabTerm item={item} furigana={furigana} className="reading-keyword-term" />
              <span className="reading-keyword-zh muted">{item.zh}</span>
              <span className="reading-keyword-caret" aria-hidden="true">
                ▾
              </span>
            </summary>
            <div className="reading-keyword-detail">
              {item.kana && (
                <p>
                  <span className="reading-kv-label">読み</span>
                  <span lang="ja">{item.kana}</span>
                </p>
              )}
              <p>
                <span className="reading-kv-label">中文</span>
                <span>{item.zh}</span>
              </p>
              {item.en && (
                <p>
                  <span className="reading-kv-label">英文</span>
                  <span lang="en">{item.en}</span>
                </p>
              )}
              {item.note && (
                <p>
                  <span className="reading-kv-label">说明</span>
                  <span className="muted">{item.note}</span>
                </p>
              )}
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 読後チェック                                                        */
/* ------------------------------------------------------------------ */

interface CheckCardProps {
  check: RecallCheck;
  label: string;
  furigana: boolean;
  chosen: number | undefined;
  wasDoneBefore: boolean;
  onAnswer: (chosen: number) => void;
  onRetry: () => void;
}

function CheckCard({
  check,
  label,
  furigana,
  chosen,
  wasDoneBefore,
  onAnswer,
  onRetry,
}: CheckCardProps) {
  const answered = chosen !== undefined;
  const correct = answered && chosen === check.answer;
  const isChoice =
    check.kind === 'choice' && Array.isArray(check.choices) && check.choices.length > 0;
  const answerText = isChoice
    ? `${String.fromCharCode(65 + check.answer)}. ${check.choices?.[check.answer]?.ja ?? ''}`
    : oxLabel(check.answer);

  const optionClass = (value: number): string => {
    if (!answered) return '';
    if (value === check.answer) return ' is-correct';
    if (chosen === value) return ' is-wrong';
    return '';
  };

  return (
    <article className="card reading-check" aria-label={label}>
      <div className="reading-card-head">
        <span className="badge badge-cyan">{label}</span>
        {wasDoneBefore && !answered && <span className="badge badge-green">已答对 ✓</span>}
      </div>
      <p className="reading-stem-ja" lang="ja">
        <RubyText text={check.stemJa} ruby={furigana} />
      </p>
      <p className="reading-stem-zh muted">{check.stemZh}</p>

      {isChoice && check.choices ? (
        <div className="reading-choice-list" role="group" aria-label="选择答案">
          {check.choices.map((option, idx) => (
            <button
              key={idx}
              type="button"
              className={`reading-choice-btn${optionClass(idx)}`}
              disabled={answered}
              aria-pressed={chosen === idx}
              onClick={() => onAnswer(idx)}
            >
              <span className="mono reading-choice-letter">{String.fromCharCode(65 + idx)}</span>
              <span className="reading-choice-text">
                <span lang="ja">{option.ja}</span>
                {option.zh && <span className="muted reading-choice-zh">{option.zh}</span>}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div className="reading-ox-row" role="group" aria-label="自测选择">
          <button
            type="button"
            className={`reading-ox-btn${optionClass(1)}`}
            disabled={answered}
            aria-pressed={chosen === 1}
            onClick={() => onAnswer(1)}
          >
            <span className="reading-ox-glyph" aria-hidden="true">
              ○
            </span>
            <span className="reading-ox-sub">正しい</span>
          </button>
          <button
            type="button"
            className={`reading-ox-btn${optionClass(0)}`}
            disabled={answered}
            aria-pressed={chosen === 0}
            onClick={() => onAnswer(0)}
          >
            <span className="reading-ox-glyph" aria-hidden="true">
              ✕
            </span>
            <span className="reading-ox-sub">誤り</span>
          </button>
        </div>
      )}

      {answered && (
        <div className={`reading-result ${correct ? 'is-correct' : 'is-wrong'}`} role="status">
          <p className="reading-result-title">{correct ? '回答正确 ✓' : '回答错误 ✕'}</p>
          <p className="reading-result-detail">
            正确答案 <strong>{answerText}</strong>
          </p>
          <p className="reading-result-explain">{check.explanationZh}</p>
          {check.explanationJa && (
            <p className="reading-result-explain-ja" lang="ja">
              <RubyText text={check.explanationJa} ruby={furigana} />
            </p>
          )}
          {check.vocab && check.vocab.length > 0 && (
            <div className="reading-check-vocab">
              <p className="reading-vocab-head">関連語彙</p>
              <ul className="reading-vocab-list">
                {check.vocab.map((item) => (
                  <li key={item.term} className="reading-vocab-item">
                    <VocabTerm item={item} furigana={furigana} className="reading-vocab-term" />
                    <span className="reading-vocab-zh">{item.zh}</span>
                    {item.en && (
                      <span className="reading-vocab-en muted" lang="en">
                        {item.en}
                      </span>
                    )}
                    {item.note && <span className="reading-vocab-note muted">{item.note}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="reading-result-actions">
            <button type="button" className="btn btn-sm reading-retry-btn" onClick={onRetry}>
              再练一次
            </button>
            <span className="reading-srs-hint muted">已加入 SRS 复习队列</span>
          </div>
        </div>
      )}
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* 3D 制作中占位面板                                                    */
/* ------------------------------------------------------------------ */

function BlueprintWatermark() {
  return (
    <svg
      className="reading-blueprint-svg"
      viewBox="0 0 360 260"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="78" y="34" width="204" height="64" rx="10" />
      <path d="M78 66h204" strokeDasharray="5 6" />
      <circle cx="116" cy="66" r="10" />
      <circle cx="180" cy="66" r="10" />
      <circle cx="244" cy="66" r="10" />
      <path d="M116 76v34M180 76v34M244 76v34" />
      <circle cx="116" cy="140" r="22" />
      <circle cx="180" cy="140" r="22" />
      <circle cx="244" cy="140" r="22" />
      <circle cx="116" cy="140" r="7" />
      <circle cx="180" cy="140" r="7" />
      <circle cx="244" cy="140" r="7" />
      <path d="M116 162v28h64v-28M244 162v28h-64" />
      <rect x="66" y="190" width="228" height="28" rx="14" />
      <path d="M66 204h228" strokeDasharray="5 6" />
      <path d="M30 34v190M24 34h12M24 224h12M30 128h48" strokeDasharray="4 5" />
      <path d="M300 66h34M294 66h12M294 140h12M334 66v74" strokeDasharray="4 5" />
      <path d="M318 66l8-5v10z" fill="currentColor" stroke="none" />
      <path d="M318 140l8-5v10z" fill="currentColor" stroke="none" />
      <circle cx="318" cy="66" r="3" fill="currentColor" stroke="none" />
      <circle cx="318" cy="140" r="3" fill="currentColor" stroke="none" />
    </svg>
  );
}

function PlaceholderStage({ chapter, unit }: { chapter: ReadingChapter; unit: ReadingUnit }) {
  return (
    <div
      className="reading-placeholder-panel"
      role="img"
      aria-label={`${unit.titleZh} 的 3D 场景制作中，可继续文本阅读`}
    >
      <div className="reading-blueprint-watermark">
        <BlueprintWatermark />
      </div>

      <div className="reading-placeholder-top">
        <span className="badge badge-amber">3D 制作中</span>
        <span className="badge">テキスト読書可</span>
      </div>

      <div className="reading-placeholder-body">
        <p className="reading-placeholder-kicker mono">
          DRAWING · CH.{String(chapter.order).padStart(2, '0')} / {unit.id.toUpperCase()}
        </p>
        <h2 className="reading-placeholder-title" lang="ja">
          3D モデル製作中
        </h2>
        <p className="reading-placeholder-desc" lang="ja">
          この章の 3D 教材は現在製作中です。本文・読後チェック・Feynman
          はそのまま学習できます。
        </p>
        <p className="reading-placeholder-desc-zh muted">
          本章暂无 3D 场景。右侧的正文、读前预判、读后自测与费曼复述均可正常使用，进度与 SRS
          也会照常记录。
        </p>
      </div>

      <dl className="reading-placeholder-meta">
        <div>
          <dt>図面番号</dt>
          <dd className="mono">{unit.id.toUpperCase()}</dd>
        </div>
        <div>
          <dt>状態</dt>
          <dd>製作中 / テキスト読書可</dd>
        </div>
        <div>
          <dt>モード</dt>
          <dd>Text Reading</dd>
        </div>
      </dl>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 主组件                                                              */
/* ------------------------------------------------------------------ */

export default function UnitReader({
  chapter,
  unit,
  index,
  total,
  prevUnitId,
  nextUnitId,
  onBackChapter,
  onBackOverview,
  onOpenUnit,
}: UnitReaderProps) {
  const { settings, updateSettings } = useSettings();
  const furigana = settings.showFurigana;

  const [progress, setProgress] = useState<UnitProgress | null>(null);
  const [pretestChoice, setPretestChoice] = useState<boolean | null>(null);
  const [lang, setLang] = useState<BodyLang>('both');
  const [checkAttempts, setCheckAttempts] = useState<Record<string, number>>({});
  const [note, setNote] = useState('');
  const [noteLoaded, setNoteLoaded] = useState(false);
  const [noteSaved, setNoteSaved] = useState(false);
  const [keyPointsOpen, setKeyPointsOpen] = useState(false);

  const progressRef = useRef<UnitProgress | null>(null);
  const progressTouchedRef = useRef(false);
  const aliveRef = useRef(true);
  const writeQueueRef = useRef<Promise<unknown>>(Promise.resolve());

  const jaParas = useMemo(() => splitParagraphs(unit.bodyJa), [unit.bodyJa]);
  const zhParas = useMemo(() => splitParagraphs(unit.bodyZh), [unit.bodyZh]);
  const sceneDef = useMemo(() => getSceneDefinition(unit.id), [unit.id]);

  /* 生命周期 */
  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  /* 进入单元时加载进度与笔记（各调用独立降级） */
  useEffect(() => {
    let cancelled = false;

    getUnitProgress(unit.id)
      .then((value) => {
        if (cancelled) return;
        // 用户已在加载返回前操作过进度时，以本地乐观状态为准
        if (progressTouchedRef.current) return;
        progressRef.current = value;
        setProgress(value);
        if (value.pretestDone && typeof value.pretestAnswer === 'boolean') {
          setPretestChoice(value.pretestAnswer);
        }
      })
      .catch((err) => console.warn('[reading] 读取单元进度失败', err));

    getFeynmanNote(unit.id)
      .then((text) => {
        if (cancelled) return;
        setNote(text);
        setNoteLoaded(true);
      })
      .catch((err) => {
        console.warn('[reading] 读取费曼笔记失败', err);
        if (!cancelled) setNoteLoaded(true);
      });

    return () => {
      cancelled = true;
    };
  }, [unit.id]);

  const patchProgress = useCallback(
    (patch: Partial<Omit<UnitProgress, 'unitId'>>) => {
      const base = progressRef.current ?? blankProgress(unit.id);
      const next: UnitProgress = {
        ...base,
        ...patch,
        unitId: unit.id,
        updatedAt: new Date().toISOString(),
      };
      progressTouchedRef.current = true;
      progressRef.current = next;
      setProgress(next);
      // 串行写入，避免快速连续操作导致 IndexedDB 读改写竞争
      writeQueueRef.current = writeQueueRef.current
        .catch(() => undefined)
        .then(() => patchUnitProgress(unit.id, patch))
        .catch((err) => console.warn('[reading] 保存单元进度失败', err));
    },
    [unit.id],
  );

  /* 预判 + 全部 checks 答对 + Feynman 完成时自动标记读完 */
  useEffect(() => {
    if (!progress || progress.readDone) return;
    const checksAllDone = unit.checks.every((check) => progress.checksDone.includes(check.id));
    if (progress.pretestDone && checksAllDone && progress.feynmanDone) {
      patchProgress({ readDone: true });
    }
  }, [progress, unit.checks, patchProgress]);

  const toggleFurigana = () => {
    updateSettings({ showFurigana: !furigana }).catch((err) =>
      console.warn('[reading] 保存振假名设置失败', err),
    );
  };

  const answerPretest = (value: boolean) => {
    if (pretestChoice !== null) return;
    setPretestChoice(value);
    patchProgress({ pretestDone: true, pretestAnswer: value });
  };

  const answerCheck = (check: RecallCheck, chosen: number) => {
    if (checkAttempts[check.id] !== undefined) return;
    const correct = chosen === check.answer;
    setCheckAttempts((prev) => ({ ...prev, [check.id]: chosen }));
    // 首次作答即进入 SRS 队列：卡片 id = 'c:' + check.id，与旧版备份格式一致
    gradeCard('check', check.id, correct ? 2 : 0).catch((err) =>
      console.warn('[reading] 更新自测复习卡失败', err),
    );
    if (correct) {
      const done = progressRef.current?.checksDone ?? [];
      if (!done.includes(check.id)) {
        patchProgress({ checksDone: [...done, check.id] });
      }
    }
  };

  const retryCheck = (checkId: string) => {
    setCheckAttempts((prev) => {
      const next = { ...prev };
      delete next[checkId];
      return next;
    });
  };

  const saveNote = useCallback(
    (text: string, markFeynman: boolean) => {
      saveFeynmanNote(unit.id, text)
        .then(() => {
          if (aliveRef.current) setNoteSaved(true);
        })
        .catch((err) => console.warn('[reading] 保存费曼笔记失败', err));
      if (markFeynman && text.trim().length > 0) {
        patchProgress({ feynmanDone: true });
      }
    },
    [unit.id, patchProgress],
  );

  const toggleKeyPoints = () => {
    setKeyPointsOpen((prev) => !prev);
  };

  const markReadDone = (): boolean => {
    const current = progressRef.current;
    const feynmanDone = Boolean(current?.feynmanDone) || note.trim().length > 0 || keyPointsOpen;
    patchProgress(feynmanDone ? { readDone: true, feynmanDone: true } : { readDone: true });
    return feynmanDone;
  };

  const completeUnit = () => {
    markReadDone();
  };

  const goNext = () => {
    if (!nextUnitId) return;
    markReadDone();
    onOpenUnit(nextUnitId);
  };

  const pretestDone = Boolean(progress?.pretestDone);
  const checksDoneCount = (progress?.checksDone ?? []).filter((id) =>
    unit.checks.some((check) => check.id === id),
  ).length;
  const checksAllDone = unit.checks.length > 0 && checksDoneCount >= unit.checks.length;
  const feynmanDone = Boolean(progress?.feynmanDone);
  const readDone = Boolean(progress?.readDone);
  const stepsDone = [pretestDone, checksAllDone, feynmanDone, readDone].filter(Boolean).length;
  const unitPct = (stepsDone / 4) * 100;

  return (
    <div className="reading reading-unit-reader">
      <div className="reading-unit-layout">
        {/* 左：3D 视口 / 文本模式占位 */}
        <div className="reading-stage-col">
          <div className="reading-stage-sticky">
            {sceneDef ? (
              <>
                <div className="reading-stage-meta">
                  <span className="badge badge-cyan">3D 対応</span>
                  <span className="reading-stage-hint muted">
                    拖拽旋转 · 双指/滚轮缩放 · 点击零件查看说明
                  </span>
                </div>
                <ThreeViewport definition={sceneDef} className="reading-tv-pane" />
              </>
            ) : (
              <PlaceholderStage chapter={chapter} unit={unit} />
            )}
          </div>
        </div>

        {/* 右：课程内容 */}
        <div className="reading-content-col">
          <ReaderToolbar
            index={index}
            total={total}
            furigana={furigana}
            hasPrev={Boolean(prevUnitId)}
            hasNext={Boolean(nextUnitId)}
            onToggleFurigana={toggleFurigana}
            onBackChapter={onBackChapter}
            onBackOverview={onBackOverview}
            onPrev={() => prevUnitId && onOpenUnit(prevUnitId)}
            onNext={() => nextUnitId && onOpenUnit(nextUnitId)}
          />

          <header className="card reading-unit-header">
            <div className="reading-unit-header-top">
              <p className="reading-unit-chapter muted" lang="ja">
                <RubyText text={chapter.titleJa} ruby={furigana} />
              </p>
              <span className="reading-unit-counter mono">
                UNIT {String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
              </span>
            </div>
            <h2 className="reading-unit-title-ja" lang="ja">
              <RubyText text={unit.titleJa} ruby={furigana} />
            </h2>
            <p className="reading-unit-title-zh">{unit.titleZh}</p>
            <div className="reading-unit-meta muted">
              <span>目安 {unit.minutes} 分</span>
              <span aria-hidden="true">·</span>
              <span>単元進捗 {stepsDone} / 4</span>
              {readDone && <span className="badge badge-green">已完成 ✓</span>}
            </div>
            <div className="reading-unit-progress">
              <ProgressBar value={unitPct} label="本单元学习进度" />
            </div>
          </header>

          <div className="reading-section-gap">
            <PretestCard
              unit={unit}
              furigana={furigana}
              choice={pretestChoice}
              onAnswer={answerPretest}
            />
          </div>

          <section className="reading-body" aria-label="正文">
            <div className="reading-body-head">
              <h3 className="section-title reading-body-title">本文 · 正文</h3>
              <div className="segmented" role="group" aria-label="正文语言">
                <button
                  type="button"
                  aria-pressed={lang === 'both'}
                  onClick={() => setLang('both')}
                >
                  対訳
                </button>
                <button type="button" aria-pressed={lang === 'ja'} onClick={() => setLang('ja')}>
                  日本語
                </button>
                <button type="button" aria-pressed={lang === 'zh'} onClick={() => setLang('zh')}>
                  中文
                </button>
              </div>
            </div>

            <div className="card reading-body-card">
              {lang !== 'zh' &&
                jaParas.map((para, idx) => (
                  <div className="reading-para-block" key={`ja-${idx}`}>
                    <p className="reading-para-ja" lang="ja">
                      <RubyText text={para} ruby={furigana} />
                    </p>
                    {lang === 'both' && zhParas[idx] && (
                      <p className="reading-para-zh" lang="zh">
                        {zhParas[idx]}
                      </p>
                    )}
                  </div>
                ))}
              {lang === 'zh' &&
                zhParas.map((para, idx) => (
                  <p className="reading-para-zh reading-para-zh--solo" lang="zh" key={`zh-${idx}`}>
                    {para}
                  </p>
                ))}
              {lang !== 'zh' && jaParas.length === 0 && <p className="muted">正文准备中。</p>}
              {lang === 'zh' && zhParas.length === 0 && <p className="muted">译文准备中。</p>}
            </div>
          </section>

          <KeywordsSection keywords={unit.keywords} furigana={furigana} />

          {unit.checks.length > 0 && (
            <section className="reading-checks" aria-label="読後チェック">
              <h3 className="section-title">読後チェック · 读后自测</h3>
              <p className="reading-checks-lead muted">
                每题作答后立即揭示解析，并自动加入 SRS 复习队列（答对计入单元进度）。
              </p>
              {unit.checks.map((check, idx) => (
                <CheckCard
                  key={check.id}
                  check={check}
                  label={`読後チェック ${idx + 1}/${unit.checks.length}`}
                  furigana={furigana}
                  chosen={checkAttempts[check.id]}
                  wasDoneBefore={(progress?.checksDone ?? []).includes(check.id)}
                  onAnswer={(value) => answerCheck(check, value)}
                  onRetry={() => retryCheck(check.id)}
                />
              ))}
            </section>
          )}

          <section className="reading-feynman" aria-label="Feynman 复述">
            <h3 className="section-title">Feynman · 复述</h3>
            <div className="card reading-feynman-card">
              <p className="reading-feynman-prompt-zh">{unit.feynman.promptZh}</p>
              <p className="reading-feynman-prompt-ja" lang="ja">
                <RubyText text={unit.feynman.promptJa} ruby={furigana} />
              </p>

              <textarea
                className="textarea reading-feynman-textarea"
                value={note}
                onChange={(event) => {
                  setNote(event.target.value);
                  setNoteSaved(false);
                }}
                onBlur={(event) => saveNote(event.target.value, true)}
                placeholder="用自己的话写下这个单元讲了什么…"
                aria-label="费曼复述笔记"
                rows={6}
              />

              <div className="reading-feynman-actions">
                <button
                  type="button"
                  className="btn"
                  onClick={() => saveNote(note, true)}
                  disabled={!noteLoaded && note.length === 0}
                >
                  保存笔记
                </button>
                <button
                  type="button"
                  className="btn"
                  aria-expanded={keyPointsOpen}
                  aria-controls="reading-keypoints"
                  onClick={toggleKeyPoints}
                >
                  {keyPointsOpen ? '收起要点' : '看要点'}
                </button>
                {noteSaved && (
                  <span className="reading-saved-hint green" role="status">
                    已保存 ✓
                  </span>
                )}
              </div>

              {keyPointsOpen && unit.feynman.keyPoints.length > 0 && (
                <ul className="reading-keypoints" id="reading-keypoints">
                  {unit.feynman.keyPoints.map((point, idx) => (
                    <li key={idx}>{point}</li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <section className="card reading-complete" aria-label="完成本单元">
            <div className="reading-complete-head">
              <h3 className="reading-complete-title">学習チェック</h3>
              {readDone && <span className="badge badge-green">読了 ✓</span>}
            </div>
            <ul className="reading-complete-steps">
              <li className={pretestDone ? 'is-done' : ''}>
                <span aria-hidden="true">{pretestDone ? '✓' : '○'}</span> 読前予測
              </li>
              <li className={checksAllDone ? 'is-done' : ''}>
                <span aria-hidden="true">{checksAllDone ? '✓' : '○'}</span> 読後チェック{' '}
                {checksDoneCount}/{unit.checks.length}
              </li>
              <li className={feynmanDone ? 'is-done' : ''}>
                <span aria-hidden="true">{feynmanDone ? '✓' : '○'}</span> Feynman 復述
              </li>
              <li className={readDone ? 'is-done' : ''}>
                <span aria-hidden="true">{readDone ? '✓' : '○'}</span> 読了
              </li>
            </ul>

            <div className="reading-complete-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={completeUnit}
                disabled={readDone}
              >
                {readDone ? '已记录 ✓' : '读完了'}
              </button>
              {nextUnitId ? (
                <button type="button" className="btn" onClick={goNext}>
                  下一单元 <span aria-hidden="true">→</span>
                </button>
              ) : (
                <button type="button" className="btn" onClick={onBackChapter}>
                  返回章节目录
                </button>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
