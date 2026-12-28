/**
 * 分解（explode）辅助：记录部件初始位置 + 分解向量，按 t ∈ [0,1] 做 smoothstep 插值。
 *
 *   const explode = createExplode();
 *   explode.add(headGroup, [0, 1.2, 0]);            // 位置（初始位置自动记录）
 *   explode.add(bolt, [0.4, 0.2, 0], { rotation: [0, 0, 1.2], scale: 1.2 });
 *   // update() 里：
 *   explode.apply(params.explode as number);          // 0..1
 *
 * 也支持构造时一次传入 items。
 */
import * as THREE from 'three';
import type { Vec3Tuple } from '../core/parts';
import { smoothstep } from '../core/kinematics';

export interface ExplodeAddOptions {
  /** 分解到位时的额外旋转（弧度，相对于初始朝向） */
  rotation?: Vec3Tuple;
  /** 分解到位时的缩放倍率（1 = 不变；标量，乘到初始缩放上） */
  scale?: number;
}

export interface ExplodeItem extends ExplodeAddOptions {
  object: THREE.Object3D;
  offset: Vec3Tuple | THREE.Vector3;
}

export interface ExplodeHandle {
  items: number;
  /** 记录部件当前（初始）变换并注册分解向量；返回 handle 便于链式调用 */
  add(object: THREE.Object3D, offset: Vec3Tuple | THREE.Vector3, opts?: ExplodeAddOptions): ExplodeHandle;
  /** t: 0 = 原位，1 = 完全分解（内部 smoothstep + clamp） */
  apply(t: number): void;
  /** 当前 t（调试用） */
  readonly t: number;
}

interface Entry {
  object: THREE.Object3D;
  basePos: THREE.Vector3;
  baseRot: THREE.Euler;
  baseScale: THREE.Vector3;
  offset: THREE.Vector3;
  rot: THREE.Vector3;
  scale: number;
}

function toVec3(v: Vec3Tuple | THREE.Vector3): THREE.Vector3 {
  return v instanceof THREE.Vector3 ? v.clone() : new THREE.Vector3(v[0], v[1], v[2]);
}

export function createExplode(initial: ExplodeItem[] = []): ExplodeHandle {
  const entries: Entry[] = [];
  let currentT = 0;

  const handle: ExplodeHandle = {
    get items() {
      return entries.length;
    },
    get t() {
      return currentT;
    },
    add(object, offset, opts) {
      entries.push({
        object,
        basePos: object.position.clone(),
        baseRot: object.rotation.clone(),
        baseScale: object.scale.clone(),
        offset: toVec3(offset),
        rot: opts?.rotation ? new THREE.Vector3(...opts.rotation) : new THREE.Vector3(),
        scale: opts?.scale ?? 1,
      });
      return handle;
    },
    apply(t: number) {
      const clamped = Number.isFinite(t) ? Math.min(1, Math.max(0, t)) : 0;
      const e = smoothstep(0, 1, clamped);
      currentT = clamped;
      for (const entry of entries) {
        const { object, basePos, baseRot, baseScale, offset, rot, scale } = entry;
        object.position.set(
          basePos.x + offset.x * e,
          basePos.y + offset.y * e,
          basePos.z + offset.z * e,
        );
        object.rotation.set(
          baseRot.x + rot.x * e,
          baseRot.y + rot.y * e,
          baseRot.z + rot.z * e,
        );
        const s = 1 + (scale - 1) * e;
        object.scale.set(baseScale.x * s, baseScale.y * s, baseScale.z * s);
      }
    },
  };

  for (const item of initial) handle.add(item.object, item.offset, item);
  handle.apply(0);
  return handle;
}
