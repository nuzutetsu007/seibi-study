import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Diagram } from '../../components/Diagram';
import { Interactive } from '../../components/Interactive';
import '../../components/interactive.css';
import { RubyText } from '../../components/RubyText';
import {
  addVocab,
  getFeynmanNote,
  getUnitProgress,
  getVocab,
  gradeCard,
  patchUnitProgress,
  removeVocab,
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
  nextUnitId?: string;
  onBack: () => void;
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

/* ------------------------------------------------------------------ */
/* 顶部工具条                                                          */
/* ------------------------------------------------------------------ */

interface ToolbarProps {
  index: number;
  total: number;
  furigana: boolean;
  onToggleFurigana: () => void;
  onBack: () => void;
}

function ReaderToolbar({ index, total, furigana, onToggleFurigana, onBack }: ToolbarProps) {
  return (
    <div className="reading-toolbar">
      <button type="button" className="reading-tool-btn" onClick={onBack} aria-label="返回总览">
        <svg
          viewBox="0 0 24 24"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M15 6l-6 6 6 6" />
        </svg>
        <span>总览</span>
      </button>
      <span className="reading-toolbar-count mono">
        单元 {index + 1} / {total}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={furigana}
        className="reading-furi-btn"
        onClick={onToggleFurigana}
      >
        <span>振假名</span>
        <span className="reading-furi-track" aria-hidden="true">
          <span className="reading-furi-knob" />
        </span>
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 读前预判                                                            */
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
    <section className="card reading-pretest" aria-label="读前预判">
      <div className="reading-card-label">
        <span className="badge badge-amber">读前预判 · 先猜一下</span>
      </div>
      <p className="reading-stem-ja" lang="ja">
        <RubyText text={pretest.stemJa} ruby={furigana} />
      </p>
      <p className="reading-stem-zh muted">{pretest.stemZh}</p>

      <div className="reading-ox-row" role="group" aria-label="预判选择">
        <button
          type="button"
          className={`reading-ox-btn ${answered && choice === true ? 'reading-ox-btn--selected' : ''} ${
            answered && pretest.answer === true ? 'reading-ox-btn--correct' : ''
          }`}
          disabled={answered}
          aria-pressed={choice === true}
          onClick={() => onAnswer(true)}
        >
          <span aria-hidden="true">○</span>
          <span className="reading-ox-sub">正确</span>
        </button>
        <button
          type="button"
          className={`reading-ox-btn ${answered && choice === false ? 'reading-ox-btn--selected' : ''} ${
            answered && pretest.answer === false ? 'reading-ox-btn--correct' : ''
          }`}
          disabled={answered}
          aria-pressed={choice === false}
          onClick={() => onAnswer(false)}
        >
          <span aria-hidden="true">✕</span>
          <span className="reading-ox-sub">错误</span>
        </button>
      </div>

      {answered && (
        <div
          className={`reading-result ${correct ? 'reading-result--correct' : 'reading-result--wrong'}`}
          role="status"
        >
          <p className="reading-result-title">
            {correct ? '猜对了 ✓' : '猜错了 — 没关系，带着问题往下读'}
          </p>
          <p className="reading-result-detail">
            你选了 <strong>{oxLabel(choice ? 1 : 0)}</strong>
            <span className="reading-result-sep" aria-hidden="true">·</span>
            正确答案 <strong>{oxLabel(pretest.answer ? 1 : 0)}</strong>
          </p>
          <p className="reading-result-explain">{pretest.explanationZh}</p>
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
  vocabTerms: Set<string>;
  onToggleVocab: (item: VocabItem) => void;
}

function KeywordsSection({ keywords, vocabTerms, onToggleVocab }: KeywordsSectionProps) {
  const [activeTerm, setActiveTerm] = useState<string | null>(null);
  const active = useMemo(
    () => keywords.find((item) => item.term === activeTerm) ?? null,
    [keywords, activeTerm],
  );
  if (keywords.length === 0) return null;

  return (
    <section className="reading-keywords" aria-label="关键词">
      <h3 className="section-title">关键词</h3>
      <div className="reading-keyword-chips">
        {keywords.map((item) => {
          const open = activeTerm === item.term;
          const saved = vocabTerms.has(item.term);
          return (
            <button
              key={item.term}
              type="button"
              className={`chip chip-cyan reading-keyword-chip ${open ? 'reading-keyword-chip--open' : ''}`}
              aria-expanded={open}
              onClick={() => setActiveTerm(open ? null : item.term)}
            >
              <span>{item.term}</span>
              {saved && <span className="reading-keyword-saved" aria-label="已在生词本">★</span>}
            </button>
          );
        })}
      </div>

      {active && (
        <div className="card card-2 reading-keyword-detail" role="region" aria-label={`关键词：${active.term}`}>
          <div className="reading-keyword-detail-head">
            <div>
              <p className="reading-keyword-term">{active.term}</p>
              {active.kana && (
                <p className="reading-keyword-kana muted" lang="ja">
                  {active.kana}
                </p>
              )}
            </div>
            <button
              type="button"
              className={`btn reading-vocab-btn ${vocabTerms.has(active.term) ? '' : 'btn-primary'}`}
              onClick={() => onToggleVocab(active)}
            >
              {vocabTerms.has(active.term) ? '已加入（移除）' : '加入生词本'}
            </button>
          </div>
          <div className="reading-keyword-rows">
            <p>
              <span className="reading-kv-label">中文</span>
              <span>{active.zh}</span>
            </p>
            {active.en && (
              <p>
                <span className="reading-kv-label">英文</span>
                <span lang="en">{active.en}</span>
              </p>
            )}
            {active.note && (
              <p>
                <span className="reading-kv-label">说明</span>
                <span className="muted">{active.note}</span>
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* 读后自测                                                            */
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
  const isChoice = check.kind === 'choice' && Array.isArray(check.choices) && check.choices.length > 0;
  const answerText = isChoice
    ? `${String.fromCharCode(65 + check.answer)}. ${check.choices?.[check.answer]?.ja ?? ''}`
    : oxLabel(check.answer);

  return (
    <article className="card reading-check" aria-label={`${label}`}>
      <div className="reading-card-label reading-check-head">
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
              className={`reading-choice-btn ${answered && chosen === idx ? 'reading-choice-btn--selected' : ''} ${
                answered && idx === check.answer ? 'reading-choice-btn--correct' : ''
              }`}
              disabled={answered}
              aria-pressed={chosen === idx}
              onClick={() => onAnswer(idx)}
            >
              <span className="mono reading-choice-letter">{String.fromCharCode(65 + idx)}</span>
              <span className="reading-choice-text">
                <span lang="ja">{option.ja}</span>
                <span className="muted reading-choice-zh">{option.zh}</span>
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div className="reading-ox-row" role="group" aria-label="自测选择">
          <button
            type="button"
            className={`reading-ox-btn ${answered && chosen === 1 ? 'reading-ox-btn--selected' : ''} ${
              answered && check.answer === 1 ? 'reading-ox-btn--correct' : ''
            }`}
            disabled={answered}
            aria-pressed={chosen === 1}
            onClick={() => onAnswer(1)}
          >
            <span aria-hidden="true">○</span>
            <span className="reading-ox-sub">正确</span>
          </button>
          <button
            type="button"
            className={`reading-ox-btn ${answered && chosen === 0 ? 'reading-ox-btn--selected' : ''} ${
              answered && check.answer === 0 ? 'reading-ox-btn--correct' : ''
            }`}
            disabled={answered}
            aria-pressed={chosen === 0}
            onClick={() => onAnswer(0)}
          >
            <span aria-hidden="true">✕</span>
            <span className="reading-ox-sub">错误</span>
          </button>
        </div>
      )}

      {answered && (
        <div
          className={`reading-result ${correct ? 'reading-result--correct' : 'reading-result--wrong'}`}
          role="status"
        >
          <p className="reading-result-title">{correct ? '回答正确 ✓' : '回答错误'}</p>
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
            <p className="reading-check-vocab muted">
              词汇：
              {check.vocab.map((item, idx) => (
                <span key={item.term}>
                  {idx > 0 && '、'}
                  {item.term}
                  {item.kana ? `（${item.kana}）` : ''} {item.zh}
                </span>
              ))}
            </p>
          )}
          <div className="reading-result-actions">
            <button type="button" className="btn reading-retry-btn" onClick={onRetry}>
              再练一次
            </button>
          </div>
        </div>
      )}
    </article>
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
  nextUnitId,
  onBack,
  onOpenUnit,
}: UnitReaderProps) {
  const { settings, updateSettings } = useSettings();

  const [progress, setProgress] = useState<UnitProgress | null>(null);
  const [pretestChoice, setPretestChoice] = useState<boolean | null>(null);

  const [lang, setLang] = useState<BodyLang>('both');
  const [vocabTerms, setVocabTerms] = useState<Set<string>>(() => new Set());
  const [checkAttempts, setCheckAttempts] = useState<Record<string, number>>({});

  const [note, setNote] = useState('');
  const [noteLoaded, setNoteLoaded] = useState(false);
  const [noteSaved, setNoteSaved] = useState(false);
  const [keyPointsOpen, setKeyPointsOpen] = useState(false);

  const [completing, setCompleting] = useState(false);
  const timerRef = useRef<number | null>(null);

  const jaParas = useMemo(() => splitParagraphs(unit.bodyJa), [unit.bodyJa]);
  const zhParas = useMemo(() => splitParagraphs(unit.bodyZh), [unit.bodyZh]);

  // 进入单元时加载进度、笔记、生词本（各调用独立降级）
  useEffect(() => {
    let cancelled = false;

    getUnitProgress(unit.id)
      .then((value) => {
        if (cancelled) return;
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

    getVocab()
      .then((list) => {
        if (!cancelled) setVocabTerms(new Set(list.map((item) => item.term)));
      })
      .catch((err) => console.warn('[reading] 读取生词本失败', err));

    return () => {
      cancelled = true;
    };
  }, [unit.id]);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const patchProgress = useCallback(
    (patch: Partial<Omit<UnitProgress, 'unitId'>>) => {
      setProgress((prev) => ({ ...(prev ?? blankProgress(unit.id)), ...patch, unitId: unit.id }));
      patchUnitProgress(unit.id, patch).catch((err) =>
        console.warn('[reading] 保存单元进度失败', err),
      );
    },
    [unit.id],
  );

  const toggleFurigana = () => {
    updateSettings({ showFurigana: !settings.showFurigana }).catch((err) =>
      console.warn('[reading] 保存振假名设置失败', err),
    );
  };

  const answerPretest = (value: boolean) => {
    if (pretestChoice !== null) return;
    setPretestChoice(value);
    patchProgress({ pretestDone: true, pretestAnswer: value });
  };

  const toggleVocab = (item: VocabItem) => {
    const has = vocabTerms.has(item.term);
    setVocabTerms((prev) => {
      const next = new Set(prev);
      if (has) next.delete(item.term);
      else next.add(item.term);
      return next;
    });
    if (has) {
      removeVocab(item.term).catch((err) => console.warn('[reading] 移除生词失败', err));
    } else {
      addVocab(item).catch((err) => console.warn('[reading] 加入生词本失败', err));
    }
  };

  const answerCheck = (check: RecallCheck, chosen: number) => {
    if (checkAttempts[check.id] !== undefined) return;
    const correct = chosen === check.answer;
    setCheckAttempts((prev) => ({ ...prev, [check.id]: chosen }));
    gradeCard('check', check.id, correct ? 2 : 0).catch((err) =>
      console.warn('[reading] 更新自测复习卡失败', err),
    );
    if (correct) {
      const done = progress?.checksDone ?? [];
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
        .then(() => setNoteSaved(true))
        .catch((err) => console.warn('[reading] 保存费曼笔记失败', err));
      if (markFeynman && text.trim().length > 0) {
        patchProgress({ feynmanDone: true });
      }
    },
    [unit.id, patchProgress],
  );

  const toggleKeyPoints = () => {
    const next = !keyPointsOpen;
    setKeyPointsOpen(next);
    if (next) patchProgress({ feynmanDone: true });
  };

  const completeUnit = (goNext: boolean) => {
    if (completing) return;
    const feynmanDone = note.trim().length > 0 || keyPointsOpen || Boolean(progress?.feynmanDone);
    patchProgress({ readDone: true, feynmanDone });
    if (goNext && nextUnitId) {
      onOpenUnit(nextUnitId);
      return;
    }
    setCompleting(true);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      onBack();
    }, 420);
  };

  return (
    <div className="reading reading-unit-reader">
      <ReaderToolbar
        index={index}
        total={total}
        furigana={settings.showFurigana}
        onToggleFurigana={toggleFurigana}
        onBack={onBack}
      />

      <header className="reading-unit-header">
        <p className="reading-unit-chapter muted">
          <RubyText text={chapter.titleJa} ruby={settings.showFurigana} />
        </p>
        <h2 className="reading-unit-title-zh">{unit.titleZh}</h2>
        <p className="reading-unit-title-ja" lang="ja">
          <RubyText text={unit.titleJa} ruby={settings.showFurigana} />
        </p>
        <p className="reading-unit-header-meta muted">
          <span className="mono">{String(index + 1).padStart(2, '0')}</span>
          <span aria-hidden="true">·</span>
          <span>约 {unit.minutes} 分钟</span>
          {progress?.readDone && <span className="badge badge-green">已完成 ✓</span>}
        </p>
      </header>

      {unit.diagram && (
        <section className="card reading-diagram-card" aria-label="图示">
          <Diagram name={unit.diagram} />
          {(unit.diagramCaptionJa || unit.diagramCaptionZh) && (
            <figcaption className="reading-diagram-caption">
              {unit.diagramCaptionJa && (
                <span className="reading-diagram-caption-ja" lang="ja">
                  <RubyText text={unit.diagramCaptionJa} ruby={settings.showFurigana} />
                </span>
              )}
              {unit.diagramCaptionZh && (
                <span className="muted reading-diagram-caption-zh">{unit.diagramCaptionZh}</span>
              )}
            </figcaption>
          )}
        </section>
      )}

      {unit.interactive && (
        <Interactive unit={unit} spec={unit.interactive} ruby={settings.showFurigana} />
      )}

      <div className="reading-section-gap">
        <PretestCard
          unit={unit}
          furigana={settings.showFurigana}
          choice={pretestChoice}
          onAnswer={answerPretest}
        />
      </div>

      <section className="reading-body" aria-label="正文">
        <div className="reading-body-head">
          <h3 className="section-title reading-body-title">正文</h3>
          <div className="segmented reading-lang-seg" role="group" aria-label="正文语言">
            <button type="button" aria-pressed={lang === 'both'} onClick={() => setLang('both')}>
              对照
            </button>
            <button type="button" aria-pressed={lang === 'ja'} onClick={() => setLang('ja')}>
              日文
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
                  <RubyText text={para} ruby={settings.showFurigana} />
                </p>
                {lang === 'both' && zhParas[idx] && (
                  <p className="reading-para-zh muted" lang="zh">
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
          {lang === 'ja' && jaParas.length === 0 && (
            <p className="muted">正文准备中。</p>
          )}
          {lang === 'zh' && zhParas.length === 0 && (
            <p className="muted">译文准备中。</p>
          )}
        </div>
      </section>

      <KeywordsSection keywords={unit.keywords} vocabTerms={vocabTerms} onToggleVocab={toggleVocab} />

      {unit.checks.length > 0 && (
        <section className="reading-checks" aria-label="读后自测">
          <h3 className="section-title">读后自测</h3>
          {unit.checks.map((check, idx) => (
            <CheckCard
              key={check.id}
              check={check}
              label={`读后自测 ${idx + 1}/${unit.checks.length}`}
              furigana={settings.showFurigana}
              chosen={checkAttempts[check.id]}
              wasDoneBefore={(progress?.checksDone ?? []).includes(check.id)}
              onAnswer={(chosen) => answerCheck(check, chosen)}
              onRetry={() => retryCheck(check.id)}
            />
          ))}
        </section>
      )}

      <section className="reading-feynman" aria-label="费曼复述">
        <h3 className="section-title">费曼复述</h3>
        <div className="card reading-feynman-card">
          <p className="reading-feynman-prompt-zh">{unit.feynman.promptZh}</p>
          <p className="reading-feynman-prompt-ja muted" lang="ja">
            <RubyText text={unit.feynman.promptJa} ruby={settings.showFurigana} />
          </p>

          <textarea
            className="textarea reading-feynman-textarea"
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              setNoteSaved(false);
            }}
            onBlur={(e) => saveNote(e.target.value, true)}
            placeholder="用自己的话写下这个单元讲了什么…"
            aria-label="费曼复述笔记"
            rows={5}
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
            <ul className="reading-keypoints">
              {unit.feynman.keyPoints.map((point, idx) => (
                <li key={idx}>{point}</li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="reading-complete" aria-label="完成本单元">
        <button
          type="button"
          className="btn btn-primary btn-block reading-complete-btn"
          onClick={() => completeUnit(false)}
          disabled={completing}
        >
          {completing ? '已记录 ✓' : '完成并返回总览'}
        </button>
        {nextUnitId && (
          <button
            type="button"
            className="btn btn-block reading-next-btn"
            onClick={() => completeUnit(true)}
            disabled={completing}
          >
            下一单元 →
          </button>
        )}
      </section>
    </div>
  );
}
