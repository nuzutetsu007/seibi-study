/**
 * 闪卡词库：汇总阅读章节 keywords + 刷题 JSON 的 vocab，按 term 去重合并。
 *
 * - term 作为唯一键（SRS 卡片 id = `v:<term>`）。
 * - 同一 term 出现在多处时：保留首次出现的 zh/kana/en/note，缺失字段用后续来源补齐；
 *   sources 记录所有出处，sourceLabel 优先用阅读章节（更稳定）。
 * - 通过 import.meta.glob 自动收录新章节模块 / 新题库文件，无需改本文件。
 */
import type { ReadingChapter, ReadingUnit, VocabItem } from '../types';
import { OFFICIAL_QUESTIONS } from './officialQuestions';
import { ALL_UNITS, CHAPTERS } from './chapters';

export interface VocabSource {
  /** 'unit:engine-01' | 'question:jica-r3-1-gas#no=1' */
  key: string;
  /** 人类可读来源，如 '第一章 エンジン 基礎 / 1.2 四行程サイクル' 或 'JICA 令和3年1回 ガソリン Q1' */
  label: string;
}

export interface VocabCard extends VocabItem {
  /** 规范化后的唯一键（trim 后的小写 / 窄化空格） */
  term: string;
  /** 首次出现时的 term 原样（用于显示） */
  displayTerm: string;
  /** 去重后的全部出处 */
  sources: VocabSource[];
  /** 主出处（第一个） */
  sourceLabel: string;
}

/** 规范化 term：去首尾空白、全角/半角空格统一、大小写不敏感。 */
export function normalizeTerm(term: string): string {
  return term.trim().replace(/[\s\u3000]+/g, ' ').toLowerCase();
}

/** 中文数字 → 阿拉伯数字，仅用于章节序号显示。 */
function chapterNo(order: number): string {
  const digits = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
  if (order >= 0 && order <= 10) return digits[order];
  if (order < 20) return `十${digits[order - 10]}`;
  return String(order);
}

function unitLabel(chapter: ReadingChapter, unit: ReadingUnit): string {
  const titleZh = unit.titleZh ? ` ${unit.titleZh}` : '';
  return `第${chapterNo(chapter.order)}章 ${chapter.titleZh} · ${unit.titleJa}${titleZh}`;
}

const UNIT_CHAPTER = new Map<string, ReadingChapter>();
for (const chapter of CHAPTERS) {
  for (const unit of chapter.units) UNIT_CHAPTER.set(unit.id, chapter);
}

function questionLabel(q: (typeof OFFICIAL_QUESTIONS)[number]): string {
  if (q.sourceLabel) return `${q.sourceLabel} Q${q.no ?? q.id}`;
  const sourceName =
    q.source === 'tokutei-1' ? '1号 ○×' : q.source === 'tokutei-2' ? '2号 4択' : 'JICA 過去問';
  return `${sourceName} Q${q.no ?? q.id}`;
}

interface Accumulator {
  displayTerm: string;
  first: VocabItem;
  sources: VocabSource[];
  sourceSet: Set<string>;
}

const acc = new Map<string, Accumulator>();

function addVocabItem(item: VocabItem | undefined, label: string, sourceKey: string): void {
  if (!item || typeof item.term !== 'string') return;
  const key = normalizeTerm(item.term);
  if (!key) return;
  const clean: VocabItem = {
    term: item.term.trim(),
    kana: item.kana?.trim() || undefined,
    zh: item.zh?.trim() ?? '',
    en: item.en?.trim() || undefined,
    note: item.note?.trim() || undefined,
  };
  let entry = acc.get(key);
  if (!entry) {
    entry = { displayTerm: clean.term, first: clean, sources: [], sourceSet: new Set() };
    acc.set(key, entry);
  } else {
    // 补齐缺失字段（不覆盖已有的更详细字段）
    if (!entry.first.kana && clean.kana) entry.first.kana = clean.kana;
    if (!entry.first.en && clean.en) entry.first.en = clean.en;
    if (!entry.first.note && clean.note) entry.first.note = clean.note;
    if (!entry.first.zh && clean.zh) entry.first.zh = clean.zh;
    // 更长的 term 写法（例如 'ラジエータ・ホース' vs 'ラジエータ'）不合并，由 normalize 保证一致
  }
  if (!entry.sourceSet.has(sourceKey)) {
    entry.sourceSet.add(sourceKey);
    entry.sources.push({ key: sourceKey, label });
  }
}

// 1) 阅读章节 keywords
for (const unit of ALL_UNITS) {
  const chapter = UNIT_CHAPTER.get(unit.id);
  const label = chapter ? unitLabel(chapter, unit) : unit.titleZh;
  for (const kw of unit.keywords ?? []) {
    addVocabItem(kw, label, `unit:${unit.id}`);
  }
}

// 2) 刷题 vocab
for (const q of OFFICIAL_QUESTIONS) {
  const label = questionLabel(q);
  for (const v of q.vocab ?? []) {
    addVocabItem(v, label, `question:${q.id}`);
  }
}

/** 全部去重后的词库（稳定顺序：阅读章节顺序 + 题目顺序中的首次出现）。 */
export const ALL_VOCAB: VocabCard[] = [...acc.entries()].map(([key, entry]) => {
  const card: VocabCard = {
    term: key,
    displayTerm: entry.displayTerm,
    kana: entry.first.kana,
    zh: entry.first.zh,
    en: entry.first.en,
    note: entry.first.note,
    sourceLabel: entry.sources[0]?.label ?? '',
    sources: entry.sources,
  };
  return card;
});

export const VOCAB_BY_TERM: Record<string, VocabCard> = Object.fromEntries(
  ALL_VOCAB.map((v) => [v.term, v]),
);

/** 词库统计（首页用）。 */
export interface VocabLibraryStats {
  total: number;
  fromChapters: number;
  fromQuestions: number;
  withKana: number;
  withEn: number;
}

export const VOCAB_STATS: VocabLibraryStats = (() => {
  let fromChapters = 0;
  let fromQuestions = 0;
  let withKana = 0;
  let withEn = 0;
  for (const v of ALL_VOCAB) {
    if (v.sources.some((s) => s.key.startsWith('unit:'))) fromChapters += 1;
    if (v.sources.some((s) => s.key.startsWith('question:'))) fromQuestions += 1;
    if (v.kana) withKana += 1;
    if (v.en) withEn += 1;
  }
  return { total: ALL_VOCAB.length, fromChapters, fromQuestions, withKana, withEn };
})();

/** 按 term 查词卡；也接受未规范化输入。 */
export function findVocabCard(term: string): VocabCard | undefined {
  return VOCAB_BY_TERM[normalizeTerm(term)];
}
