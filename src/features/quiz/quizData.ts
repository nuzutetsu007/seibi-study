import {
  CHECK_BY_ID,
  OFFICIAL_QUESTIONS,
  QUESTION_BY_ID,
  findUnitByCheckId,
} from '../../data';
import { getDueCards } from '../../lib/db';
import type { SrsCard, SrsKind } from '../../lib/srs';
import type {
  ChoiceOption,
  QuestionKind,
  QuestionSource,
  QuizQuestion,
  RecallCheck,
  VocabItem,
} from '../../types';

export type SessionMode = 'practice' | 'review' | 'wrong';
export type PracticeFilter = 'all' | 'ox' | 'choice';
export type PracticeOrder = 'seq' | 'random';

export type SessionConfig =
  | { mode: 'practice'; filter: PracticeFilter; order: PracticeOrder }
  | { mode: 'review' }
  | { mode: 'wrong'; ids: string[]; order: PracticeOrder };

/** 刷题 session 内部统一题目格式（官方题 / 阅读 recall check 都转成它）。 */
export interface QuizItem {
  /** 唯一 key：'q:<id>' 或 'c:<id>' */
  key: string;
  srsKind: SrsKind;
  id: string;
  kind: QuestionKind;
  source: QuestionSource | null;
  /** 出处标签（如 'JICA 令和3年1回 ガソリン'）；没有就省略 */
  sourceLabel?: string;
  no: number | null;
  topicJa: string;
  topicZh: string;
  /** 只保留日文原文（刷题界面按考试要求不显示题干 / 选项的中文翻译） */
  stemJa: string;
  figure?: string;
  choices: ChoiceOption[];
  answer: number;
  explanationJa?: string;
  explanationZh: string;
  vocab: VocabItem[];
}

/** 选项只保留日文原文，丢弃可选的中文翻译（不进入渲染数据）。 */
function asChoices(value: ChoiceOption[] | undefined): ChoiceOption[] {
  if (!Array.isArray(value)) return [];
  return value.map((choice) => ({ ja: typeof choice?.ja === 'string' ? choice.ja : '' }));
}

function asVocab(value: VocabItem[] | undefined): VocabItem[] {
  return Array.isArray(value) ? value : [];
}

export function fromQuestion(q: QuizQuestion): QuizItem {
  return {
    key: `q:${q.id}`,
    srsKind: 'question',
    id: q.id,
    kind: q.kind,
    source: q.source,
    sourceLabel: q.sourceLabel || undefined,
    no: typeof q.no === 'number' ? q.no : null,
    topicJa: q.topicJa ?? '',
    topicZh: q.topicZh ?? '',
    stemJa: q.stemJa ?? '',
    figure: q.figure,
    choices: asChoices(q.choices),
    answer: q.answer,
    explanationJa: q.explanationJa,
    explanationZh: q.explanationZh ?? '',
    vocab: asVocab(q.vocab),
  };
}

export function fromCheck(c: RecallCheck): QuizItem {
  const unit = findUnitByCheckId(c.id);
  return {
    key: `c:${c.id}`,
    srsKind: 'check',
    id: c.id,
    kind: c.kind,
    source: null,
    no: null,
    topicJa: unit?.titleJa ?? '',
    topicZh: unit?.titleZh ?? '',
    stemJa: c.stemJa ?? '',
    choices: asChoices(c.choices),
    answer: c.answer,
    explanationJa: c.explanationJa,
    explanationZh: c.explanationZh ?? '',
    vocab: asVocab(c.vocab),
  };
}

/** SRS 卡片（id 形如 q:t1-01 / c:engine-01-c1）→ 对应的题目；数据里找不到就返回 undefined。 */
export function resolveCardToItem(card: SrsCard): QuizItem | undefined {
  if (card.id.startsWith('q:')) {
    const q = QUESTION_BY_ID[card.id.slice(2)];
    return q ? fromQuestion(q) : undefined;
  }
  if (card.id.startsWith('c:')) {
    const c = CHECK_BY_ID[card.id.slice(2)];
    return c ? fromCheck(c) : undefined;
  }
  if (card.kind === 'question') {
    const q = QUESTION_BY_ID[card.id];
    return q ? fromQuestion(q) : undefined;
  }
  const c = CHECK_BY_ID[card.id];
  return c ? fromCheck(c) : undefined;
}

/** Fisher-Yates 洗牌（不改原数组）。 */
export function shuffle<T>(items: T[]): T[] {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export async function buildSessionQueue(config: SessionConfig): Promise<QuizItem[]> {
  if (config.mode === 'practice') {
    const filtered = OFFICIAL_QUESTIONS.filter(
      (q) => config.filter === 'all' || q.kind === config.filter,
    );
    const items = filtered.map(fromQuestion);
    return config.order === 'random' ? shuffle(items) : items;
  }

  if (config.mode === 'review') {
    let cards: SrsCard[] = [];
    try {
      cards = await getDueCards();
    } catch (err) {
      console.warn('[quiz] 读取到期卡片失败', err);
      return [];
    }
    const items: QuizItem[] = [];
    const seen = new Set<string>();
    for (const card of cards) {
      // 复习队列只收题目 (q:) 与阅读自测 (c:)，单词闪卡 (v:) 不进入刷题
      if (card.kind === 'vocab' || card.id.startsWith('v:')) continue;
      if (card.kind !== 'question' && card.kind !== 'check') continue;
      if (seen.has(card.id)) continue;
      const item = resolveCardToItem(card);
      if (!item) continue;
      seen.add(card.id);
      items.push(item);
    }
    return items;
  }

  const items = config.ids
    .map((id) => QUESTION_BY_ID[id])
    .filter((q): q is QuizQuestion => Boolean(q))
    .map(fromQuestion);
  return config.order === 'random' ? shuffle(items) : items;
}

/** 答案的显示文本：ox → ○/✕，choice → (1)…(4)。 */
export function formatAnswerValue(item: Pick<QuizItem, 'kind'>, value: number): string {
  if (item.kind === 'ox') return value === 1 ? '○' : '✕';
  return `(${value + 1})`;
}

export function sourceBadgeOf(
  item: Pick<QuizItem, 'source' | 'kind' | 'srsKind'>,
): {
  label: string;
  className: string;
} {
  if (item.srsKind === 'check') {
    return { label: item.kind === 'ox' ? '読後チェック ○×' : '読後チェック 4択', className: 'badge' };
  }
  if (item.source === 'tokutei-1') return { label: '1号 ○×', className: 'badge badge-amber' };
  if (item.source === 'tokutei-2') return { label: '2号 4択', className: 'badge badge-cyan' };
  if (item.source === 'jica-3kyu') return { label: '過去問 4択', className: 'badge badge-cyan' };
  if (item.kind === 'ox') return { label: '○×', className: 'badge badge-amber' };
  return { label: '4択', className: 'badge badge-cyan' };
}

/** 去掉 `漢字《かんじ》` 的振假名标记，用于列表里的纯文本摘要。 */
export function plainJa(text: string): string {
  return text.replace(/《([^》]+)》/g, '');
}

export function modeLabelOf(mode: SessionMode): string {
  if (mode === 'review') return '复习';
  if (mode === 'wrong') return '错题重做';
  return '练习';
}
