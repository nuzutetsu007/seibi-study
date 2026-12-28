/**
 * 共享运动学纯函数（无 three 依赖、可单测）。
 * 后续 5 个场景可自由使用；改动需保持签名向后兼容。
 */

export type StrokeKind = 'intake' | 'compression' | 'power' | 'exhaust';

/** 四行程的中日文标签（供 UI 直接显示） */
export const STROKE_LABELS: Record<StrokeKind, { ja: string; zh: string }> = {
  intake: { ja: '吸気', zh: '进气' },
  compression: { ja: '圧縮', zh: '压缩' },
  power: { ja: '膨張', zh: '膨胀（做功）' },
  exhaust: { ja: '排気', zh: '排气' },
};

/** 把曲轴角规整到 [0, 720)（4 サイクル = 曲轴 2 圈） */
export function normalizeCrankAngle(deg: number): number {
  const m = deg % 720;
  return m < 0 ? m + 720 : m;
}

/** 曲轴已转过的圈数（0–720° → 0–2 圈） */
export function crankTurns(deg: number): number {
  return normalizeCrankAngle(deg) / 360;
}

/**
 * 四行程判断（0–720°）：
 *   0–180 吸气 / 180–360 压缩 / 360–540 膨胀(做功) / 540–720 排气
 * 边界归属：0 属于吸气，180 属于压缩，360 属于膨胀，540 属于排气。
 */
export function strokeOf(crankAngleDeg: number): StrokeKind {
  const deg = normalizeCrankAngle(crankAngleDeg);
  if (deg < 180) return 'intake';
  if (deg < 360) return 'compression';
  if (deg < 540) return 'power';
  return 'exhaust';
}

/**
 * 曲柄滑块机构：活塞销到曲轴中心的距离（沿气缸轴线，单位同 crankRadius / rodLength）。
 * - crankAngleRad = 0（上死点 TDC）→ rodLength + crankRadius（最大）
 * - crankAngleRad = π（下死点 BDC）→ rodLength - crankRadius（最小）
 */
export function pistonOffset(crankAngleRad: number, crankRadius: number, rodLength: number): number {
  const s = Math.sin(crankAngleRad);
  const under = rodLength * rodLength - crankRadius * crankRadius * s * s;
  return crankRadius * Math.cos(crankAngleRad) + Math.sqrt(Math.max(0, under));
}

/** 上死点（TDC）位置 */
export function pistonTdc(crankRadius: number, rodLength: number): number {
  return pistonOffset(0, crankRadius, rodLength);
}

/** 下死点（BDC）位置 */
export function pistonBdc(crankRadius: number, rodLength: number): number {
  return pistonOffset(Math.PI, crankRadius, rodLength);
}

/**
 * 相对上死点的活塞位移（0 = 上死点，行程 = 下死点）。
 * 0° → 0；180° → 2 * crankRadius。
 */
export function pistonStrokeFromTdc(
  crankAngleRad: number,
  crankRadius: number,
  rodLength: number,
): number {
  return pistonTdc(crankRadius, rodLength) - pistonOffset(crankAngleRad, crankRadius, rodLength);
}

/** 气门开闭的简化示意：进气门仅吸気行程开、排气门仅排気行程开（不含气门重叠） */
export function valveStateOf(crankAngleDeg: number): { intake: boolean; exhaust: boolean } {
  const stroke = strokeOf(crankAngleDeg);
  return {
    intake: stroke === 'intake',
    exhaust: stroke === 'exhaust',
  };
}

/** 节温器开度（0..1）：低于 openAt 全关，高于 fullOpenAt 全开，中间线性 */
export function thermostatOpening(tempC: number, openAt = 80, fullOpenAt = 95): number {
  if (!Number.isFinite(tempC)) return 0;
  if (tempC <= openAt) return 0;
  if (tempC >= fullOpenAt) return 1;
  return (tempC - openAt) / (fullOpenAt - openAt);
}

/** 数值工具：线性插值 */
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** 数值工具：clamp */
export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

/** 数值工具：smoothstep（0..1） */
export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}
