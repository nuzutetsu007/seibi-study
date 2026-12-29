/**
 * chassis-b 共享 helper：動的リンク（圆杆）の伸縮。
 *
 * 車輪側のリンク（タイロッド）は毎フレーム両端が動くため、
 * 「ローカル Y 方向の単位円柱」を Sculta で作り、ここで位置 / 向き / 長さを当てる。
 * update() から繰り返し呼ばれるので、モジュール級の作業用ベクトルを再利用する。
 */
import * as THREE from 'three';
import type { Vec3Tuple } from '../../../kit';

const _from = new THREE.Vector3();
const _to = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

/** 圆杆（長さ 1・軸 Y の円柱）の両端を from / to に合わせる */
export function setRod(mesh: THREE.Object3D, from: Vec3Tuple, to: Vec3Tuple): void {
  _from.set(from[0], from[1], from[2]);
  _to.set(to[0], to[1], to[2]);
  _dir.subVectors(_to, _from);
  const len = _dir.length() || 0.0001;
  _mid.addVectors(_from, _to).multiplyScalar(0.5);
  mesh.position.copy(_mid);
  mesh.scale.set(1, len, 1);
  _dir.divideScalar(len);
  mesh.quaternion.setFromUnitVectors(_up, _dir);
}
