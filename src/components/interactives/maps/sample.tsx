import type { ComponentType } from 'react';
import type { InteractiveProps } from '../types';

/**
 * 示例 / 占位交互组件：只验证类型契约与注册表链路，不承载教学内容。
 * 真实交互由各章节 subagent 在 maps/<chapter>.tsx 中实现并以自己的 key 注册。
 */
function SampleDemoInteractive({ unit, check, ruby, onComplete }: InteractiveProps) {
  return (
    <div className="interactive-demo" role="group" aria-label="交互图示示例">
      <p className="interactive-demo-text">
        {unit.titleZh}
        <span className="muted"> · 交互图示示例（{unit.id}）</span>
      </p>
      <p className="interactive-demo-meta muted">
        <span>振假名：{ruby ? '开' : '关'}</span>
        <span aria-hidden="true"> · </span>
        <span>校验题：{check ? check.id : '无'}</span>
      </p>
      <button
        type="button"
        className="btn interactive-demo-btn"
        onClick={() => onComplete?.(false)}
      >
        演示：完成交互
      </button>
    </div>
  );
}

export default {
  'sample-demo': SampleDemoInteractive,
} satisfies Record<string, ComponentType<InteractiveProps>>;
