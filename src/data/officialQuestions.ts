import type { QuizQuestion } from '../types';

type QuestionModule = { default: QuizQuestion[] };

/**
 * 题库由一个文件一个来源的 JSON 组成（src/data/questions/*.json）：
 *  - official-1.json：JASPA 官方例題 1号 ○× 30 题
 *  - official-2.json：JASPA 官方例題 2号 4択 40 题
 *  - jica-*.json：JICA 3級 过去问 4択（按回次 / 科目拆分）
 *
 * 拆文件的原因：内容 subagent 只需读取自己负责的来源片段，
 * 不需要把整个题库读进上下文，新增一套题只要新增一个 JSON 文件即可自动入库。
 */
const modules = import.meta.glob<QuestionModule>('./questions/*.json', { eager: true });

function isQuestionArray(value: unknown): value is QuizQuestion[] {
  return Array.isArray(value);
}

export const QUESTION_SETS = Object.entries(modules)
  .map(([path, mod]) => ({
    file: path.replace('./questions/', ''),
    questions: isQuestionArray(mod.default) ? mod.default : [],
  }))
  .sort((a, b) => a.file.localeCompare(b.file));

/** 全题库（官方例題 + 过去问）。保留旧导出名，避免 UI 大改。 */
export const OFFICIAL_QUESTIONS: QuizQuestion[] = QUESTION_SETS.flatMap((set) => set.questions);

export const QUESTION_BY_ID: Record<string, QuizQuestion> = Object.fromEntries(
  OFFICIAL_QUESTIONS.map((question) => [question.id, question]),
);

export function getQuestionById(id: string): QuizQuestion | undefined {
  return QUESTION_BY_ID[id];
}
