/**
 * elec-a 共享 helper：指示灯亮度 / 数值工具 / 线路粒子路径。
 * 只服务于 elec-01 / elec-02 / elec-03 三个单元场景。
 * 配线本体（导线）已在 Sculta 模型（models/scenes/elec-01…03.sculta）中，这里只留动态效果与工具。
 */
import * as THREE from 'three';
import { forEachMaterial, type LampHandle } from '../../../kit';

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
