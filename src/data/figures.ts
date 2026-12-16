import figT103 from '../assets/figures/t1-03.jpg';
import figT104 from '../assets/figures/t1-04.jpg';
import figT110 from '../assets/figures/t1-10.jpg';
import figT111 from '../assets/figures/t1-11.jpg';
import figT112 from '../assets/figures/t1-12.jpg';
import figT116 from '../assets/figures/t1-16.jpg';
import figT119 from '../assets/figures/t1-19.jpg';
import figT120 from '../assets/figures/t1-20.jpg';
import figT125 from '../assets/figures/t1-25.jpg';
import figT231 from '../assets/figures/t2-31.jpg';

/**
 * 题目配图注册表：key = QuizQuestion.figure，value = Vite 导入后的图片 URL。
 * 由内容组在整理官方例題时填充。
 */
export const FIGURES: Record<string, string> = {
  't1-03': figT103,
  't1-04': figT104,
  't1-10': figT110,
  't1-11': figT111,
  't1-12': figT112,
  't1-16': figT116,
  't1-19': figT119,
  't1-20': figT120,
  't1-25': figT125,
  't2-31': figT231,
};

export function figureUrl(key?: string): string | undefined {
  if (!key) return undefined;
  return FIGURES[key];
}
