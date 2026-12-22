/**
 * 交互式图示注册住处（Node 校验脚本也读取这里，保持 registry 与 validate 同一来源）。
 *
 * 约定：maps/<name>.tsx 里 `export default` 一个对象，
 * 其 key 集合必须与这里列出的完全一致；新增交互时同时改两处。
 * （src/components/interactives/index.tsx 在运行时用 import.meta.glob 汇总，
 * 这里用显式清单是因为 scripts/validate-content.ts 是 Node 脚本，不能使用 import.meta.glob。）
 */
export const INTERACTIVE_KEYS = [
  'sample-demo',
  'fuel-efi-afr',
  'drive-gear-ratio',
  'drive-differential',
  'chassis-suspension',
  'brake-hydraulic',
  'inspect-caliper',
  'inspect-check',
  'mat-safety',
  'elec-rectifier',
  'elec-firing-order',
  'elec-battery-starter',
  'engine-four-stroke',
  'engine-lubrication',
  'engine-cooling',
] as const;

export type InteractiveKey = (typeof INTERACTIVE_KEYS)[number];
