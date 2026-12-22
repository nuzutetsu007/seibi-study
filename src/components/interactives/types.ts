import type { ReadingUnit, RecallCheck } from '../../types';

/**
 * 交互式图示组件契约。
 *
 * - 组件只负责「交互本体」（Canvas / 状态机 / 小游戏），校验题由外层 Interactive.tsx 负责；
 * - 完成交互本体后调用 onComplete(checkCorrect) 可触发外层校验题，或由外层直接答题；
 * - ruby 为振假名开关，组件内部文本如需振假名请用 <RubyText />；
 * - 无障碍：组件内按钮/滑块自行保证可聚焦、可键盘操作，并尊重 prefers-reduced-motion，
 *   外层不会给交互区设置 tabIndex，也不抢焦点。
 */
export interface InteractiveProps {
  /** 所属阅读单元（组件可按需读取 unit.keywords 等上下文） */
  unit: ReadingUnit;
  /** 外层选中的校验题（spec.checkId 对应或 checks[0]）；无则 undefined */
  check?: RecallCheck;
  /** 是否显示振假名 */
  ruby: boolean;
  /** 交互完成回调；参数表示关联校验题是否已答对（无校验题时传 false） */
  onComplete?: (checkCorrect: boolean) => void;
}
