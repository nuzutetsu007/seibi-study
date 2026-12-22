import type { ComponentType } from 'react';
import type { InteractiveProps } from './types';
import { INTERACTIVE_KEYS } from './keys';

export type { InteractiveProps } from './types';
export { INTERACTIVE_KEYS } from './keys';

type InteractiveMap = Record<string, ComponentType<InteractiveProps>>;

/**
 * 新章节的交互组件放在 src/components/interactives/maps/*.tsx，
 * 每个文件 `export default` 一个 { [interactiveKey]: Component } 映射。
 * 多个内容 subagent 并行时互不冲突；汇总由这里自动完成。
 */
const mapModules = import.meta.glob<{ default: InteractiveMap }>('./maps/*.tsx', { eager: true });

const collected: InteractiveMap = Object.assign(
  {},
  ...Object.values(mapModules).map((mod) => mod.default ?? {}),
);

// 运行时自检（仅开发环境报错，不打断页面）：keys.ts 清单与实际注册的 key 不一致时提示。
if (import.meta.env.DEV) {
  const listed = new Set<string>(INTERACTIVE_KEYS);
  const registered = new Set(Object.keys(collected));
  const extra = [...registered].filter((k) => !listed.has(k));
  const missing = [...listed].filter((k) => !registered.has(k));
  if (extra.length || missing.length) {
    console.error(
      '[interactives] keys.ts 与 maps/*.tsx 注册不一致',
      { 未在keys_ts声明: extra, 声明但未注册: missing },
    );
  }
}

/** 交互式图示注册表：key = ReadingUnit.interactive.key，value = 交互组件。 */
export const INTERACTIVE: InteractiveMap = collected;
