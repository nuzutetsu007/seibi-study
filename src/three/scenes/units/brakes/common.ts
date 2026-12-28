/**
 * 制动章节（brake-01..04）共享小工具：参数读取 / 槽位显隐 / 发热发光。
 * 只做“读 params + 改已经创建好的对象”，不在 update 里新建任何 THREE 对象。
 */
import * as THREE from 'three';
import { forEachMaterial, setPartId, type SceneParams, type Vec3Tuple } from '../../../kit';

/** 读取数值参数（带默认值 + 有限性检查） */
export function num(params: SceneParams, key: string, fallback: number): number {
  const raw = params[key];
  const n = typeof raw === 'number' ? raw : Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

/** 0..1 夹紧 */
export function clamp01(v: number): number {
  return Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));
}

/** 百分比参数（0–100）→ 0..1 */
export function frac(params: SceneParams, key: string, fallback = 50): number {
  return clamp01(num(params, key, fallback) / 100);
}

/** 读取开关参数 */
export function flag(params: SceneParams, key: string, fallback: boolean): boolean {
  const raw = params[key];
  if (typeof raw === 'boolean') return raw;
  if (typeof raw === 'string') return raw === 'true' || raw === 'on' || raw === '1';
  if (typeof raw === 'number') return raw !== 0;
  return fallback;
}

/**
 * 可切换子系统槽位：active 时留在原位，否则隐藏并整体沉到视野下方。
 * 下沉是为了让 `followPart` 的热点锚点一起离开视口，标签不会停在空处。
 */
export function setSlot(slot: THREE.Object3D, active: boolean): void {
  if (slot.userData.slotBaseY === undefined) slot.userData.slotBaseY = slot.position.y;
  const base = Number(slot.userData.slotBaseY);
  slot.visible = active;
  slot.position.y = active ? base : base - 80;
}

/**
 * 给“原点不在零件上”的对象（管路等）套一个定位锚点再 setPartId，
 * 这样 followPart 标签落在 anchor 处，而不是 root 原点。
 */
export function withAnchor(obj: THREE.Object3D, anchor: Vec3Tuple, partId: string): THREE.Group {
  const wrap = new THREE.Group();
  wrap.name = `anchor-${partId}`;
  wrap.position.set(anchor[0], anchor[1], anchor[2]);
  obj.position.set(
    obj.position.x - anchor[0],
    obj.position.y - anchor[1],
    obj.position.z - anchor[2],
  );
  wrap.add(obj);
  setPartId(wrap, partId);
  return wrap;
}

/** 写入自发光强度（只对专用 glow 材质的网格使用，避免改到共享材质） */
export function setGlow(meshes: THREE.Mesh[], value: number): void {
  const intensity = Math.min(4, Math.max(0, Number.isFinite(value) ? value : 0));
  for (const mesh of meshes) {
    forEachMaterial(mesh, (m) => {
      const sm = m as THREE.MeshStandardMaterial;
      if (typeof sm.emissiveIntensity === 'number') sm.emissiveIntensity = intensity;
    });
  }
}
