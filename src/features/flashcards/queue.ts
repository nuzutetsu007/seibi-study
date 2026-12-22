/**
 * 单词闪卡队列逻辑（纯函数 + 少量 db 读写）。
 *
 * 每日队列 = 到期复习卡（due <= now，按 due 升序）
 *          + 新词（无 SRS 卡），最多 (dailyNewCards - 今日已学新词数)；dailyNewCards = 0 表示不限。
 * 今日已学新词数 = settings 'flashcards' 当日计数 ∪ srs v: 卡 lastReviewedAt 当日（互备，取较大者）。
 */
import { ALL_VOCAB, VOCAB_BY_TERM, normalizeTerm, type VocabCard } from '../../data/vocab';
import {
  getFlashcardsDailyLog,
  getSettings,
  getVocabSrsCards,
  localDateKey,
  saveFlashcardsDailyLog,
  vocabIdOfCard,
  vocabReviewsOn,
  vocabTermsReviewedOn,
  type FlashcardsDailyLog,
} from '../../lib/db';
import { isDue, type SrsCard } from '../../lib/srs';

export interface FlashcardItem {
  term: string;
  vocab: VocabCard;
  card?: SrsCard;
}

export interface QueueOptions {
  now?: Date;
  /** 覆盖设置里的每日新词上限（测试/预览用） */
  dailyNewCards?: number;
}

export interface QueueSummary {
  dueCards: SrsCard[];
  newTerms: VocabCard[];
  /** 今日已学新词总数（settings 计数 与 当日 lastReviewedAt 取大） */
  newDoneToday: number;
  /** 今日已完成的评价次数（含复习） */
  reviewsToday: number;
  /** 每日新词上限（0 = 不限） */
  limit: number;
  /** 新词剩余额度；limit=0 时为 Infinity */
  newRemaining: number;
  /** 已学过（有 v: 卡）的词数 */
  learnedTotal: number;
  /** v: 卡总数 */
  cardTotal: number;
}

/** 只保留词库里存在的 v: 卡（避免旧词/脏数据进队列），返回 term 列表与卡。 */
function vocabCardsOf(term: string, cards: SrsCard[]): SrsCard | undefined {
  const key = normalizeTerm(term);
  return cards.find((c) => vocabIdOfCard(c) === key);
}

/** 今日已学新词数：settings 计数与 srs 当日首次学习数（cards 数）取大值。 */
export function computeNewDoneToday(
  log: FlashcardsDailyLog,
  vocabCards: SrsCard[],
  dayKey: string,
): { newDone: number; reviews: number } {
  const reviewedTerms = vocabTermsReviewedOn(vocabCards, dayKey);
  // 当日评价过的所有卡（含重复复习次数，仅供参考）
  const reviews = vocabReviewsOn(vocabCards, dayKey);
  // srs 卡 lastReviewedAt 只能记录最后一次评价；当日被评价的卡数作为新词下界。
  const learnedToday = reviewedTerms.size;
  const newDone = Math.max(log.date === dayKey ? log.newDone : 0, learnedToday);
  return { newDone, reviews };
}

export async function buildFlashcardQueue(options: QueueOptions = {}): Promise<{
  summary: QueueSummary;
  queue: FlashcardItem[];
}> {
  const now = options.now ?? new Date();
  const dayKey = localDateKey(now);

  let cards: SrsCard[] = [];
  let settingsDaily = 20;
  let log: FlashcardsDailyLog = { date: dayKey, newDone: 0 };
  try {
    cards = await getVocabSrsCards();
  } catch (err) {
    console.warn('[flashcards] 读取 SRS 卡失败', err);
  }
  try {
    const settings = await getSettings();
    settingsDaily = typeof settings.dailyNewCards === 'number' ? settings.dailyNewCards : 20;
  } catch (err) {
    console.warn('[flashcards] 读取设置失败', err);
  }
  try {
    log = await getFlashcardsDailyLog();
  } catch (err) {
    console.warn('[flashcards] 读取每日计数失败', err);
  }

  const limit = options.dailyNewCards ?? settingsDaily;
  const { newDone, reviews } = computeNewDoneToday(log, cards, dayKey);

  // 卡映射：term -> SrsCard（同一 term 只保留一张，due 最早的优先 irrelevant）
  const cardByTerm = new Map<string, SrsCard>();
  for (const card of cards) {
    const key = vocabIdOfCard(card);
    if (!VOCAB_BY_TERM[key]) continue;
    const prev = cardByTerm.get(key);
    if (!prev || Date.parse(card.due) < Date.parse(prev.due)) cardByTerm.set(key, card);
  }

  // 到期复习（due <= now，按 due 升序）
  const dueTerms = [...cardByTerm.entries()]
    .filter(([, card]) => isDue(card, now))
    .sort((a, b) => Date.parse(a[1].due) - Date.parse(b[1].due));

  const dueCards = dueTerms.map(([, card]) => card);
  const queue: FlashcardItem[] = [];
  const seen = new Set<string>();
  for (const [key, card] of dueTerms) {
    const vocab = VOCAB_BY_TERM[key];
    if (!vocab || seen.has(key)) continue;
    seen.add(key);
    queue.push({ term: key, vocab, card });
  }

  // 新词：不在 cardByTerm 里的词，按词库顺序
  const newVocab = ALL_VOCAB.filter((v) => !cardByTerm.has(v.term));
  const remaining = limit === 0 ? Infinity : Math.max(0, limit - newDone);
  const newTerms = newVocab.slice(0, remaining === Infinity ? newVocab.length : remaining);
  for (const vocab of newTerms) {
    if (seen.has(vocab.term)) continue;
    seen.add(vocab.term);
    queue.push({ term: vocab.term, vocab });
  }

  const learnedTotal = [...cardByTerm.keys()].length;
  const summary: QueueSummary = {
    dueCards,
    newTerms,
    newDoneToday: newDone,
    reviewsToday: reviews,
    limit,
    newRemaining: remaining === Infinity ? Infinity : Math.max(0, remaining - newTerms.length),
    learnedTotal,
    cardTotal: cardByTerm.size,
  };

  return { summary, queue };
}

/** 首页概览（不构建完整队列时也能用；等价于 buildFlashcardQueue 的 summary）。 */
export async function getFlashcardOverview(now: Date = new Date()): Promise<QueueSummary> {
  const { summary } = await buildFlashcardQueue({ now });
  return summary;
}

/** 评价后更新当日新词计数：仅当这张卡在评价前没有 lastReviewedAt 当天记录时累加。 */
export async function noteNewWordLearned(
  term: string,
  before: SrsCard | undefined,
  now: Date = new Date(),
): Promise<void> {
  const dayKey = localDateKey(now);
  const alreadyToday =
    before?.lastReviewedAt && localDateKey(new Date(before.lastReviewedAt)) === dayKey;
  if (alreadyToday) return;
  try {
    const log = await getFlashcardsDailyLog();
    const base = log.date === dayKey ? log.newDone : 0;
    await saveFlashcardsDailyLog({ date: dayKey, newDone: base + 1 });
  } catch (err) {
    console.warn('[flashcards] 更新每日计数失败', err);
  }
}

export { vocabCardsOf };
