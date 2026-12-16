/**
 * 题目配图注册表：key = QuizQuestion.figure，value = Vite 导入后的图片 URL。
 * 由内容组在整理官方例題时填充。
 */
export const FIGURES: Record<string, string> = {};

export function figureUrl(key?: string): string | undefined {
  if (!key) return undefined;
  return FIGURES[key];
}
