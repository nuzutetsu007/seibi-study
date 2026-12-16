import { figureUrl } from '../../data';
import { RubyText } from '../../components/RubyText';
import type { QuizItem } from './quizData';
import { sourceBadgeOf } from './quizData';

interface QuestionCardProps {
  item: QuizItem;
  ruby: boolean;
  /** 已选答案；null 表示尚未作答 */
  selected: number | null;
  onSelect: (value: number) => void;
}

const OX_OPTIONS: { value: number; label: string; aria: string }[] = [
  { value: 1, label: '○', aria: '○ 正确' },
  { value: 0, label: '✕', aria: '✕ 错误' },
];

function oxStateClass(selected: number | null, value: number, answer: number): string {
  if (selected === null) return '';
  if (value === answer) return 'is-correct';
  if (value === selected) return 'is-wrong';
  return 'is-dim';
}

function choiceStateClass(selected: number | null, index: number, answer: number): string {
  if (selected === null) return '';
  if (index === answer) return 'is-correct';
  if (index === selected) return 'is-wrong';
  return 'is-dim';
}

export function QuestionCard({ item, ruby, selected, onSelect }: QuestionCardProps) {
  const answered = selected !== null;
  const badge = sourceBadgeOf(item);
  const fig = figureUrl(item.figure);
  const hasChoices = item.kind === 'choice' && item.choices.length > 0;

  return (
    <article className="card quiz-qcard">
      <div className="quiz-qmeta">
        <span className={badge.className}>{badge.label}</span>
        {item.no !== null && <span className="mono quiz-qno">No.{item.no}</span>}
        {item.topicZh && <span className="quiz-topic">{item.topicZh}</span>}
      </div>

      {fig && (
        <figure className="quiz-figure">
          <img src={fig} alt="図" loading="lazy" />
        </figure>
      )}

      <h1 className="quiz-stem" lang="ja">
        <RubyText text={item.stemJa} ruby={ruby} />
      </h1>
      {item.stemZh && <p className="quiz-stem-zh muted">{item.stemZh}</p>}

      {item.kind === 'ox' && (
        <div className="quiz-ox-row" role="group" aria-label="○× 作答">
          {OX_OPTIONS.map((opt) => {
            const state = oxStateClass(selected, opt.value, item.answer);
            return (
              <button
                key={opt.value}
                type="button"
                className={`quiz-ox-btn${state ? ` ${state}` : ''}`}
                disabled={answered}
                aria-pressed={selected === opt.value}
                aria-label={opt.aria}
                onClick={() => onSelect(opt.value)}
              >
                <span className="quiz-ox-symbol" aria-hidden="true">
                  {opt.label}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {item.kind === 'choice' && hasChoices && (
        <div className="quiz-choices" role="group" aria-label="选择答案">
          {item.choices.map((choice, i) => {
            const state = choiceStateClass(selected, i, item.answer);
            return (
              <button
                key={i}
                type="button"
                className={`quiz-choice${state ? ` ${state}` : ''}`}
                disabled={answered}
                aria-pressed={selected === i}
                onClick={() => onSelect(i)}
              >
                <span className="quiz-choice-num mono" aria-hidden="true">
                  ({i + 1})
                </span>
                <span className="quiz-choice-body">
                  <span className="quiz-choice-ja" lang="ja">
                    <RubyText text={choice.ja} ruby={ruby} />
                  </span>
                  {choice.zh && <span className="quiz-choice-zh muted">{choice.zh}</span>}
                  {answered && i === item.answer && (
                    <span className="quiz-choice-mark green">正解</span>
                  )}
                  {answered && selected === i && i !== item.answer && (
                    <span className="quiz-choice-mark red">你的选择</span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {item.kind === 'choice' && !hasChoices && (
        <p className="muted quiz-choices-missing">选项数据缺失。</p>
      )}
    </article>
  );
}

export default QuestionCard;
