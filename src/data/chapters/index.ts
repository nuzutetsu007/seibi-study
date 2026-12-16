import type { ReadingChapter, ReadingUnit, RecallCheck } from '../../types';
import { engineChapter } from './engine';

/** 阅读章节列表（按 order 排序）。后续新增章节在这里注册。 */
export const CHAPTERS: ReadingChapter[] = [engineChapter].sort((a, b) => a.order - b.order);

export const ALL_UNITS: ReadingUnit[] = CHAPTERS.flatMap((chapter) => chapter.units);

export const UNIT_BY_ID: Record<string, ReadingUnit> = Object.fromEntries(
  ALL_UNITS.map((unit) => [unit.id, unit]),
);

export const ALL_CHECKS: RecallCheck[] = ALL_UNITS.flatMap((unit) => unit.checks);

export const CHECK_BY_ID: Record<string, RecallCheck> = Object.fromEntries(
  ALL_CHECKS.map((check) => [check.id, check]),
);

/** 通过 check id 找它所属的阅读单元。 */
export function findUnitByCheckId(checkId: string): ReadingUnit | undefined {
  return ALL_UNITS.find((unit) => unit.checks.some((check) => check.id === checkId));
}
