/**
 * 共享 3D kit 汇总导出（第 2–8 章单元场景统一从 `<...>/three/kit` import）。
 *
 *   import {
 *     createMaterials, createBoxMesh, setPartId, disposeObject,
 *     createFlow, createGauge, createPlate, createExplode,
 *     createGearPair, createWheel, createPipe, createContainer, createPlatform,
 *     defineScene, type SceneDefinition, type SceneInstance,
 *   } from '../../kit';
 *
 * 所有模块纯程序化、离线、无外部资源；不引入任何新依赖（只用 three + core）。
 */
import type { SceneDefinition } from '../core/types';

/** 场景定义的身份函数（只为了拿到 SceneDefinition 类型推断 / 供 `export default defineScene(...)`） */
export function defineScene(definition: SceneDefinition): SceneDefinition {
  return definition;
}

export * from '../core/types';
export * from '../core/materials';
export * from '../core/parts';
export * from '../core/kinematics';

export * from './flow';
export * from './gauge';
export * from './plate';
export * from './explode';
export * from './prefabs';

export * from './sculta';
