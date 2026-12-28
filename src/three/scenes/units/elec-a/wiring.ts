/**
 * elec-a 共享 helper：接线 / 导线 / 指示灯亮度 / 数值工具。
 * 只服务于 elec-01 / elec-02 / elec-03 三个单元场景。
 */
import * as THREE from 'three';
import { createTubeMesh, forEachMaterial, type LampHandle, type Vec3Tuple } from '../../../kit';

export interface WireOptions {
  closed?: boolean;
  radius?: number;
  tubularSegments?: number;
  tension?: number;
}

/** 用 TubeGeometry 画一根导线（CatmullRom 圆滑拐角）。 */
export function createWire(
  points: Vec3Tuple[],
  material: THREE.Material,
  opts: WireOptions = {},
): THREE.Mesh {
  return createTubeMesh(points, opts.radius ?? 0.02, material, {
    closed: opts.closed ?? false,
    tubularSegments: opts.tubularSegments ?? 36,
    radialSegments: 6,
    tension: opts.tension ?? 0.2,
    name: 'wire',
  });
}

/** 把一个点集补成闭合回路（首尾相接 + 回到起点），用于 createFlow({ closed: true }) 的路径。 */
export function closeLoop(points: Vec3Tuple[]): Vec3Tuple[] {
  if (points.length === 0) return points;
  const first = points[0];
  const last = points[points.length - 1];
  if (first[0] === last[0] && first[1] === last[1] && first[2] === last[2]) return points;
  return [...points, first];
}

/**
 * 设置指示灯 / LED 的亮度（0..1）。
 * 引擎首次高亮会克隆材质，所以每次都用 forEachMaterial 改“当前生效”的材质。
 */
export function setLampLevel(
  handle: LampHandle,
  level: number,
  color: number,
  maxIntensity = 1.8,
): void {
  const bulb = findFirstMesh(handle.group);
  if (!bulb) return;
  const on = level > 0.02;
  const l = Math.min(1, Math.max(0, level));
  forEachMaterial(bulb, (m) => {
    const sm = m as THREE.MeshStandardMaterial;
    if ('emissiveIntensity' in sm) sm.emissiveIntensity = on ? 0.1 + l * maxIntensity : 0.06;
    if (sm.color && 'emissiveIntensity' in sm) sm.color.setHex(on ? color : 0x333a44);
  });
}

/** 取 group 内先序第一个 Mesh（createLamp / createLed 的 bulb）。 */
export function findFirstMesh(group: THREE.Object3D): THREE.Mesh | null {
  let found: THREE.Mesh | null = null;
  group.traverse((obj) => {
    if (!found && (obj as THREE.Mesh).isMesh) found = obj as THREE.Mesh;
  });
  return found;
}

/** 帧率无关的指数趋近（用于开关拨杆 / 钥匙旋转的平滑）。 */
export function approach(current: number, target: number, dt: number, speed = 12): number {
  const k = 1 - Math.exp(-Math.max(0, dt) * speed);
  return current + (target - current) * k;
}

/** 限制到 [min, max]。 */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
