/**
 * inspect-b 共享 helper：数值平滑 + 工位聚焦环（仅保留动态效果件）。
 *
 * 说明：车间地面 / 各仪器工位 / 举升机 / 作業者 等静态几何已迁移到
 * `models/scenes/inspect-0N.sculta`（Sculta GLB），本文件只留 three.js 侧的动态效果。
 */
import * as THREE from 'three';
import { createGlowMaterial, createTorusMesh } from '../../../kit';

/** 数值平滑趋近（用于仪表读数 / 动作） */
export function approach(current: number, target: number, k: number): number {
  return current + (target - current) * k;
}

/** 工位聚焦环（发光圆环，贴近地面；随所选仪器移动并脉动） */
export function createFocusRing(color = 0xf5a524): THREE.Mesh {
  const mat = createGlowMaterial(color, 1.5, { opacity: 0.9, transparent: true });
  const ring = createTorusMesh(0.66, 0.028, mat, {
    rotation: [Math.PI / 2, 0, 0],
    radialSegments: 8,
    tubularSegments: 36,
  });
  ring.name = 'focus-ring';
  ring.position.y = 0.035;
  return ring;
}
