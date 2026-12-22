import { useEffect, useState } from 'react';
import { RubyText } from './RubyText';
import { INTERACTIVE } from './interactives';
import { getUnitProgress, gradeCard, patchUnitProgress } from '../lib/db';
import type { InteractiveSpec, ReadingUnit, RecallCheck } from '../types';

interface InteractiveProps {
  unit: ReadingUnit;
  spec: InteractiveSpec;
  /** 是否显示振假名（默认 true） */
  ruby?: boolean;
}

function oxLabel(value: number): string {
  return value === 1 ? '○' : '✕';
}

function kindLabel(kind: InteractiveSpec['kind']): string {
  if (kind === 'canvas') return '动画演示';
  if (kind === 'state') return '状态推演';
  return '互动练习';
}

/**
 * 交互图示外层容器：
 * - 按 spec.key 查 INTERACTIVE 注册表，缺失时给低调占位（不打断页面）；
 * - 标题 / 类型徽章 / captionJa / captionZh（RubyText 可选）；
 * - 交互组件本体；
 * - 交互异步校验：取 unit.checks 里 spec.checkId 或 checks[0]，答题后
 *   gradeCard('check', ...) 联动 SRS，答对时 patchUnitProgress 记录 checksDone
 *   （与 UnitReader.answerCheck 保持一致）。
 * 样式见 src/components/interactive.css（.interactive- 前缀）。
 */
export function Interactive({ unit, spec, ruby = true }: InteractiveProps) {
  const Component = INTERACTIVE[spec.key];

  const check: RecallCheck | undefined = spec.checkId
    ? unit.checks.find((c) => c.id === spec.checkId)
    : unit.checks[0];

  const [chosen, setChosen] = useState<number | undefined>(undefined);
  const [wasDoneBefore, setWasDoneBefore] = useState(false);

  // 切换单元时重置本地答题状态，并读取该题是否已答对（用于角标）；失败静默降级
  const checkId = check?.id;
  useEffect(() => {
    setChosen(undefined);
    setWasDoneBefore(false);
    if (!checkId) return;
    let cancelled = false;
    getUnitProgress(unit.id)
      .then((value) => {
        if (!cancelled && value?.checksDone?.includes(checkId)) setWasDoneBefore(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [unit.id, checkId]);

  if (!Component) {
    return (
      <section className="card reading-interactive-card" aria-label="交互图示">
        <div className="interactive-missing" role="img" aria-label={`交互: ${spec.key}`}>
          交互 {spec.key}
        </div>
      </section>
    );
  }

  const answered = chosen !== undefined;
  const correct = answered && chosen === check?.answer;
  const isChoice = check?.kind === 'choice' && Array.isArray(check.choices) && check.choices.length > 0;
  const answerText = check
    ? isChoice
      ? `${String.fromCharCode(65 + check.answer)}. ${check.choices?.[check.answer]?.ja ?? ''}`
      : oxLabel(check.answer)
    : '';

  const answerCheck = (value: number) => {
    if (!check || chosen !== undefined) return;
    const ok = value === check.answer;
    setChosen(value);
    gradeCard('check', check.id, ok ? 2 : 0).catch((err) =>
      console.warn('[interactive] 更新自测复习卡失败', err),
    );
    if (ok) {
      // 与 UnitReader.answerCheck 一致：答对才记录 checksDone；先读最新进度避免覆盖
      getUnitProgress(unit.id)
        .then((latest) => {
          const done = latest?.checksDone ?? [];
          if (!done.includes(check.id)) {
            return patchUnitProgress(unit.id, { checksDone: [...done, check.id] });
          }
          return undefined;
        })
        .catch((err) => console.warn('[interactive] 保存单元进度失败', err));
    }
  };

  return (
    <section
      className="card reading-interactive-card"
      aria-label="交互图示"
      data-interactive-kind={spec.kind}
    >
      <div className="reading-card-label interactive-head">
        <span className="badge badge-cyan">交互图示</span>
        <span className="interactive-kind muted">{kindLabel(spec.kind)}</span>
      </div>

      <div className="interactive-body">
        <Component
          unit={unit}
          check={check}
          ruby={ruby}
          onComplete={(ok) => {
            // 交互本体完成后：若校验题尚未作答，则按 ok 代为作答并联动 SRS/进度
            if (check && chosen === undefined) {
              answerCheck(ok ? check.answer : check.answer === 1 ? 0 : 1);
            }
          }}
        />
      </div>

      {(spec.captionJa || spec.captionZh) && (
        <div className="interactive-caption">
          {spec.captionJa && (
            <p className="interactive-caption-ja" lang="ja">
              <RubyText text={spec.captionJa} ruby={ruby} />
            </p>
          )}
          {spec.captionZh && <p className="muted interactive-caption-zh">{spec.captionZh}</p>}
        </div>
      )}

      {check && (
        <div className="interactive-check" aria-label="交互校验">
          <div className="interactive-check-head">
            <span className="badge badge-amber">交互校验</span>
            {wasDoneBefore && !answered && <span className="badge badge-green">已答对 ✓</span>}
          </div>
          <p className="reading-stem-ja" lang="ja">
            <RubyText text={check.stemJa} ruby={ruby} />
          </p>
          <p className="reading-stem-zh muted">{check.stemZh}</p>

          {isChoice && check.choices ? (
            <div className="reading-choice-list" role="group" aria-label="选择答案">
              {check.choices.map((option, idx) => (
                <button
                  key={idx}
                  type="button"
                  className={`reading-choice-btn ${
                    answered && chosen === idx ? 'reading-choice-btn--selected' : ''
                  } ${answered && idx === check.answer ? 'reading-choice-btn--correct' : ''}`}
                  disabled={answered}
                  aria-pressed={chosen === idx}
                  onClick={() => answerCheck(idx)}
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
            <div className="reading-ox-row" role="group" aria-label="校验选择">
              <button
                type="button"
                className={`reading-ox-btn ${answered && chosen === 1 ? 'reading-ox-btn--selected' : ''} ${
                  answered && check.answer === 1 ? 'reading-ox-btn--correct' : ''
                }`}
                disabled={answered}
                aria-pressed={chosen === 1}
                onClick={() => answerCheck(1)}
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
                onClick={() => answerCheck(0)}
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
                  <RubyText text={check.explanationJa} ruby={ruby} />
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
