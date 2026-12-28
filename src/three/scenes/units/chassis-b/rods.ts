/**
 * chassis-b 共享 helper：连杆 / 引导线 / 车架（chassis-03 / 04 / 05 共用）。
 *
 * - 只做几何，不含任何文案或考点。
 * - update() 里反复调用的 setRod() 复用模块级临时向量，不新建 Vector3。
 */
import * as THREE from 'three';
import {
  createBoxMesh,
  createCylinderMesh,
  setPartId,
  type MaterialSet,
  type Vec3Tuple,
} from '../../../kit';

const _from = new THREE.Vector3();
const _to = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

/** 圆杆：初始长度 1（沿 Y），由 setRod 设置位置 / 朝向 / 长度 */
export function createRod(
  from: Vec3Tuple,
  to: Vec3Tuple,
  radius: number,
  material: THREE.Material,
  name = 'rod',
): THREE.Mesh {
  const mesh = createCylinderMesh(radius, radius, 1, material, {
    radialSegments: 8,
    name,
  });
  setRod(mesh, from, to);
  return mesh;
}

/** 就地更新圆杆的两端（不新建对象） */
export function setRod(mesh: THREE.Mesh, from: Vec3Tuple, to: Vec3Tuple): void {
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

/** 竖直参考线（长度 len，中心在原点，可旋转成角度线） */
export function createGuideLine(
  len: number,
  radius: number,
  material: THREE.Material,
  name = 'guide-line',
): THREE.Mesh {
  return createCylinderMesh(radius, radius, len, material, {
    radialSegments: 6,
    name,
  });
}

export interface ChassisFrameOptions {
  /** 车长方向（X）范围 */
  length?: number;
  /** 车宽方向（Z）纵梁间距 */
  width?: number;
  /** 纵梁高度（Y） */
  height?: number;
  railThickness?: number;
  crossMembers?: number;
  mats: MaterialSet;
  partId?: string;
  name?: string;
}

/** 梯形车架：两根纵梁 + 若干横梁（车头朝 +X，车宽沿 Z） */
export function createChassisFrame(opts: ChassisFrameOptions): THREE.Group {
  const length = opts.length ?? 2.4;
  const width = opts.width ?? 0.9;
  const height = opts.height ?? 0.6;
  const t = opts.railThickness ?? 0.08;
  const cross = Math.max(0, Math.round(opts.crossMembers ?? 3));
  const group = new THREE.Group();
  group.name = opts.name ?? 'chassis-frame';
  for (const s of [-1, 1]) {
    group.add(
      createBoxMesh([length, t, t], opts.mats.steelDark, {
        position: [0, height, (s * width) / 2],
        name: 'rail',
      }),
    );
  }
  for (let i = 0; i < cross; i++) {
    const x = cross === 1 ? 0 : -length / 2 + (length * i) / (cross - 1);
    group.add(
      createBoxMesh([t * 0.8, t * 0.8, width], opts.mats.steelDark, {
        position: [x, height, 0],
        name: 'cross-member',
      }),
    );
  }
  if (opts.partId) setPartId(group, opts.partId);
  return group;
}
