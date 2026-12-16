import type { ReadingChapter, ReadingUnit, RecallCheck } from '../../types';
import { engineChapter } from './engine';

type ChapterModule = { default: ReadingChapter };

/**
 * 新章节放在 src/data/chapters/modules/*.ts，每个文件 `export default` 一个 ReadingChapter。
 * 这样多个内容 subagent 并行写章节时互不冲突，也不需要改这个汇总文件。
 */
const chapterModules = import.meta.glob<ChapterModule>('./modules/*.ts', { eager: true });

const extraChapters = Object.values(chapterModules)
  .map((mod) => mod.default)
  .filter((chapter): chapter is ReadingChapter => Boolean(chapter && chapter.id));

/** 阅读章节列表（按 order 排序）。 */
export const CHAPTERS: ReadingChapter[] = [engineChapter, ...extraChapters].sort(
  (a, b) => a.order - b.order,
);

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
