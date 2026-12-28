/**
 * 场景注册表（稳定契约）：
 *   'engine-01'…'engine-05' → src/three/scenes/engine/*.ts
 *   'garage'                → src/three/scenes/garage.ts
 *
 * 第 2–8 章单元场景「自动注册」：
 *   新建 `src/three/scenes/units/<unitId>.ts`（如 `fuel-01.ts`、`drive-02.ts`、`mat-05.ts`），
 *   `export default <SceneDefinition>`，且 `definition.id === <unitId>`（= 单元 id）。
 *   本文件用 import.meta.glob 自动收集 ./units/*.ts 并合并进 SCENE_REGISTRY，
 *   所以新增场景 **不需要改本文件**（避免多人并行编辑冲突）。
 *   文件不存在 / units 目录为空也不影响编译构建（目录里只有 README.md）。
 *   重复 id、default 缺失、id 与文件名不一致：console.error 并跳过该文件（不会崩）。
 */
import type { SceneDefinition } from '../core/types';
import { fourStrokeScene } from './engine/fourStroke';
import { structureScene } from './engine/structure';
import { lubricationScene } from './engine/lubrication';
import { coolingScene } from './engine/cooling';
import { intakeExhaustScene } from './engine/intakeExhaust';
import { garageScene } from './garage';

export type { SceneDefinition } from '../core/types';

export const SCENE_REGISTRY: Record<string, SceneDefinition> = {
  'engine-01': fourStrokeScene,
  'engine-02': structureScene,
  'engine-03': lubricationScene,
  'engine-04': coolingScene,
  'engine-05': intakeExhaustScene,
  garage: garageScene,
};

/* ------------------------------------------------------------------ */
/* 单元场景自动注册（src/three/scenes/units/<unitId>.ts）              */
/* ------------------------------------------------------------------ */

const unitModules = import.meta.glob<{ default?: SceneDefinition }>('./units/*.ts', {
  eager: true,
});

function unitIdOf(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1).replace(/\.ts$/, '');
}

/** 自动扫描到的单元场景 id（按文件名排序；便于调试 / validate 输出） */
export const UNIT_SCENE_IDS: string[] = [];

const scanned: [string, SceneDefinition][] = [];
for (const path of Object.keys(unitModules).sort()) {
  const unitId = unitIdOf(path);
  const mod = unitModules[path];
  const def = mod?.default;
  if (!def || typeof def !== 'object' || typeof def.id !== 'string' || !def.id) {
    console.error(
      `[scenes] ${path} 缺少 default 导出的 SceneDefinition（需要 \`export default defineScene(...)\` 或 \`export default {...} satisfies SceneDefinition\`），已跳过。`,
    );
    continue;
  }
  if (def.id !== unitId) {
    console.error(
      `[scenes] ${path} 的 definition.id（${def.id}）必须等于文件名（${unitId}），已跳过。`,
    );
    continue;
  }
  if (def.id in SCENE_REGISTRY || scanned.some(([id]) => id === def.id)) {
    console.error(`[scenes] ${path} 的场景 id（${def.id}）重复，已跳过。`);
    continue;
  }
  scanned.push([def.id, def]);
}

for (const [id, def] of scanned) {
  SCENE_REGISTRY[id] = def;
  UNIT_SCENE_IDS.push(id);
}
if (UNIT_SCENE_IDS.length > 0) {
  // 仅开发环境提示一次（生产构建保持安静）
  if (import.meta.env?.DEV) {
    console.info(`[scenes] 自动注册单元场景 ${UNIT_SCENE_IDS.length} 个：${UNIT_SCENE_IDS.join(', ')}`);
  }
}

/** 全部已注册场景 id（顺序固定：先内置，再自动扫描到的单元场景） */
export const SCENE_IDS: string[] = Object.keys(SCENE_REGISTRY);

/** 按 id 取场景定义；未注册返回 undefined */
export function getSceneDefinition(id: string): SceneDefinition | undefined {
  return SCENE_REGISTRY[id];
}

/** 该 id 是否有 3D 场景 */
export function hasScene(id: string): boolean {
  return id in SCENE_REGISTRY;
}
