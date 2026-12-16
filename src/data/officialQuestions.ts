import type { QuizQuestion } from '../types';
import raw from './officialQuestions.json';

/**
 * 官方例題题库（JASPA 特定技能1号 30 题 ○× + 2号 40 题 4択）。
 * 由内容组（step 2）写入 officialQuestions.json；这里只做类型收口。
 */
export const OFFICIAL_QUESTIONS: QuizQuestion[] = raw as unknown as QuizQuestion[];

export const QUESTION_BY_ID: Record<string, QuizQuestion> = Object.fromEntries(
  OFFICIAL_QUESTIONS.map((question) => [question.id, question]),
);

export function getQuestionById(id: string): QuizQuestion | undefined {
  return QUESTION_BY_ID[id];
}
