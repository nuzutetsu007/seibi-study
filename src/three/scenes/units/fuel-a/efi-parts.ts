/**
 * fuel-a 共享动态效果件（fuel-02）。
 *
 * 静的な形状はすべて Sculta モデル（models/scenes/fuel-02.sculta）側に移した。
 * ここに残るのは「スケール / 不透明度を毎フレーム更新する」噴射ミスト cone のみ。
 * 材質は场景から渡し、几何 / 材质は场景の dispose で解放する。
 */
import * as THREE from 'three';
import { createCylinderMesh } from '../../../kit';

/**
 * 噴射ミスト（半透明の円錐、openEnded の見た目を保つため極細の先端を持つ）。
 * 原点 = 噴射口。シーンが scale / opacity を毎フレーム更新する。
 */
export function createSprayCone(opts: {
  material: THREE.Material;
  length?: number;
  radius?: number;
}): THREE.Mesh {
  const len = opts.length ?? 0.32;
  const r = opts.radius ?? 0.12;
  return createCylinderMesh(0.02, r, len, opts.material, {
    radialSegments: 14,
    openEnded: true,
    name: 'spray-cone',
  });
}
