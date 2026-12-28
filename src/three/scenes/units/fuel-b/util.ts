/**
 * fuel-b 共用小工具（fuel-03 / fuel-04 / fuel-05）：参数读取 + 数值插值。
 * 纯函数，无状态、无几何。update() 里调用不会新建对象。
 */
import type { SceneParams } from '../../../core/types';

/** 夹到 [lo, hi] */
export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** 夹到 0..1（非数字 → 0） */
export function clamp01(v: number): number {
  return Number.isFinite(v) ? clamp(v, 0, 1) : 0;
}

/** 线性插值 */
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** 读取数值参数（缺失 / 非数字时回退到默认值） */
export function num(params: SceneParams, key: string, fallback: number): number {
  const raw = params[key];
  const v = typeof raw === 'number' ? raw : Number(raw);
  return Number.isFinite(v) ? v : fallback;
}

/** 读取开关参数 */
export function bool(params: SceneParams, key: string, fallback: boolean): boolean {
  const raw = params[key];
  if (typeof raw === 'boolean') return raw;
  if (typeof raw === 'string') return raw === 'true' || raw === 'on' || raw === '1';
  if (typeof raw === 'number') return raw !== 0;
  return fallback;
}

/** 读取字符串参数 */
export function str(params: SceneParams, key: string, fallback: string): string {
  const raw = params[key];
  return typeof raw === 'string' && raw.length > 0 ? raw : fallback;
}

/** 把角度（度）换成弧度 */
export function deg2rad(deg: number): number {
  return (deg * Math.PI) / 180;
}
