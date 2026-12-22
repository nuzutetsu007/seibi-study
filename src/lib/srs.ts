/**
 * 间隔重复调度（SM-2 精简版）。
 * 题目（kind: 'question'）和阅读单元自测（kind: 'check'）共用同一套卡片。
 */

export type SrsKind = 'question' | 'check' | 'vocab';

/** 卡片 id 前缀：q: 题目 / c: 阅读自测 / v: 单词闪卡 */
const KIND_PREFIX: Record<SrsKind, string> = {
  question: 'q',
  check: 'c',
  vocab: 'v',
};

/** 0 忘记 / 1 模糊 / 2 记得 / 3 秒答 */
export type Grade = 0 | 1 | 2 | 3;

export interface SrsCard {
  /** 'q:<questionId>' 或 'c:<checkId>' */
  id: string;
  kind: SrsKind;
  reps: number;
  /** 当前间隔（天）；0 表示还在 10 分钟 relearning 阶段 */
  interval: number;
  ease: number;
  lapses: number;
  /** ISO 时间字符串 */
  due: string;
  lastGrade?: Grade;
  lastReviewedAt?: string;
}

export const GRADE_META: { grade: Grade; label: string; sub: string }[] = [
  { grade: 0, label: '忘记', sub: '10 分钟后' },
  { grade: 1, label: '模糊', sub: '明天' },
  { grade: 2, label: '记得', sub: '按曲线' },
  { grade: 3, label: '秒答', sub: '拉长间隔' },
];

const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_MS = 60 * 1000;

export function cardId(kind: SrsKind, itemId: string): string {
  return `${KIND_PREFIX[kind]}:${itemId}`;
}

function clampEase(value: number): number {
  return Math.min(2.8, Math.max(1.3, Math.round(value * 100) / 100));
}

function addDays(now: Date, days: number): string {
  return new Date(now.getTime() + days * DAY_MS).toISOString();
}

function nextInterval(card: Pick<SrsCard, 'reps' | 'interval' | 'ease'>, grade: Grade): number {
  const { reps, interval, ease } = card;
  switch (grade) {
    case 0:
      return 0;
    case 1:
      return reps === 0 ? 1 : Math.max(1, Math.round(interval * 1.2));
    case 2:
      if (reps === 0) return 1;
      if (reps === 1) return 3;
      return Math.max(1, Math.round(interval * ease));
    case 3:
      if (reps === 0) return 2;
      return Math.max(2, Math.round(interval * ease * 1.3));
  }
}

export function scheduleCard(
  existing: SrsCard | undefined,
  kind: SrsKind,
  itemId: string,
  grade: Grade,
  now: Date = new Date(),
): SrsCard {
  const base: Pick<SrsCard, 'reps' | 'interval' | 'ease' | 'lapses'> = existing
    ? {
        reps: existing.reps,
        interval: existing.interval,
        ease: existing.ease,
        lapses: existing.lapses,
      }
    : { reps: 0, interval: 0, ease: 2.3, lapses: 0 };

  if (grade === 0) {
    return {
      id: cardId(kind, itemId),
      kind,
      reps: 0,
      interval: 0,
      ease: clampEase(base.ease - 0.2),
      lapses: base.lapses + 1,
      due: new Date(now.getTime() + 10 * MIN_MS).toISOString(),
      lastGrade: grade,
      lastReviewedAt: now.toISOString(),
    };
  }

  const interval = nextInterval(base, grade);
  let ease = base.ease;
  if (grade === 1) ease -= 0.15;
  if (grade === 3) ease += 0.1;

  return {
    id: cardId(kind, itemId),
    kind,
    reps: base.reps + 1,
    interval,
    ease: clampEase(ease),
    lapses: base.lapses,
    due: addDays(now, interval),
    lastGrade: grade,
    lastReviewedAt: now.toISOString(),
  };
}

/** 给复习按钮显示“按了之后多久再来”。 */
export function previewInterval(
  existing: SrsCard | undefined,
  grade: Grade,
): { days: number; label: string } {
  if (grade === 0) return { days: 0, label: '10 分钟' };
  const reps = existing?.reps ?? 0;
  const interval = existing?.interval ?? 0;
  const ease = existing?.ease ?? 2.3;
  const days = nextInterval({ reps, interval, ease }, grade);
  return { days, label: days === 1 ? '1 天' : `${days} 天` };
}

export function isDue(card: SrsCard, now: Date = new Date()): boolean {
  return Date.parse(card.due) <= now.getTime();
}

export function describeDue(dueIso: string, now: Date = new Date()): string {
  const diff = Date.parse(dueIso) - now.getTime();
  if (diff <= 0) return '现在';
  const mins = Math.round(diff / MIN_MS);
  if (mins < 60) return `${Math.max(1, mins)} 分钟后`;
  const hours = Math.round(diff / (60 * MIN_MS));
  if (hours < 24) return `${hours} 小时后`;
  return `${Math.round(diff / DAY_MS)} 天后`;
}
