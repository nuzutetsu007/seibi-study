/**
 * elec-a 共享 helper：皮带粒子路径 / 火花效果（动态部分）。
 *
 * 皮带轮・ロータ・ステータ・整流器・キースイッチ・ピニオン・リングギヤ等の
 * 刚性几何已迁到 Sculta 模型（models/scenes/elec-02.sculta / elec-03.sculta），
 * 这里只保留随参数动画的粒子路径与火花。
 */
import * as THREE from 'three';
import { createBoxMesh, createGlowMaterial, type Vec3Tuple } from '../../../kit';

/* ------------------------------------------------------------------ */
/* 皮带路径（两皮带轮外切公切线 + 两段圆弧，X-Y 平面，固定 z）           */
/* ------------------------------------------------------------------ */

export function twoPulleyBeltPath(
  c1: [number, number],
  r1: number,
  c2: [number, number],
  r2: number,
  z: number,
  samples = 48,
): Vec3Tuple[] {
  const dx = c2[0] - c1[0];
  const dy = c2[1] - c1[1];
  const dist = Math.hypot(dx, dy) || 1;
  const phi = Math.atan2(dy, dx);
  const theta = Math.asin(Math.min(0.85, Math.max(-0.85, (r1 - r2) / dist)));
  const halfArc = Math.PI / 2 - theta;
  const rot = (vx: number, vy: number): [number, number] => [
    vx * Math.cos(phi) - vy * Math.sin(phi),
    vx * Math.sin(phi) + vy * Math.cos(phi),
  ];
  const nT = rot(Math.sin(theta), Math.cos(theta));
  const nB = rot(Math.sin(theta), -Math.cos(theta));
  const p1T: [number, number] = [c1[0] + r1 * nT[0], c1[1] + r1 * nT[1]];
  const p2T: [number, number] = [c2[0] + r2 * nT[0], c2[1] + r2 * nT[1]];
  const p1B: [number, number] = [c1[0] + r1 * nB[0], c1[1] + r1 * nB[1]];
  const p2B: [number, number] = [c2[0] + r2 * nB[0], c2[1] + r2 * nB[1]];

  const pts: Vec3Tuple[] = [];
  const push = (x: number, y: number): void => {
    pts.push([x, y, z]);
  };
  // 上公切线
  for (let i = 0; i < 4; i++) {
    const t = i / 4;
    push(p1T[0] + (p2T[0] - p1T[0]) * t, p1T[1] + (p2T[1] - p1T[1]) * t);
  }
  // 绕轮 2 外侧（经过 +中心线方向）
  const a2T = phi + halfArc;
  const a2B = phi - halfArc;
  const arc2 = Math.max(6, Math.round(samples / 2));
  for (let i = 0; i < arc2; i++) {
    const a = a2T + (a2B - a2T) * (i / arc2);
    push(c2[0] + r2 * Math.cos(a), c2[1] + r2 * Math.sin(a));
  }
  // 下公切线
  for (let i = 0; i < 4; i++) {
    const t = i / 4;
    push(p2B[0] + (p1B[0] - p2B[0]) * t, p2B[1] + (p1B[1] - p2B[1]) * t);
  }
  // 绕轮 1 外侧（经过 -中心线方向）
  const a1B = phi - halfArc;
  const a1T = phi + halfArc + Math.PI * 2;
  const arc1 = Math.max(6, Math.round(samples / 2));
  for (let i = 0; i < arc1; i++) {
    const a = a1B + (a1T - a1B) * (i / arc1);
    push(c1[0] + r1 * Math.cos(a), c1[1] + r1 * Math.sin(a));
  }
  return pts;
}

/* ------------------------------------------------------------------ */
/* 火花塞（轴线 Y，绝缘体在上，电极在 -Y 端）                            */
/* ------------------------------------------------------------------ */

export interface SparkEffectHandle {
  group: THREE.Group;
  spark: THREE.Mesh;
  aura: THREE.Mesh;
  /** 火花位置（组内局部坐标） */
  gap: Vec3Tuple;
}

/**
 * スパーク・プラグの火花＋光晕（只有动态效果）。
 * 火花塞本体（絶縁体 / 六角 / 電極）は Sculta モデル elec-03.glb 側にあり、
 * ここでは火花の明滅（scale）だけを担当する。
 */
export function createSparkEffect(
  sparkColor = 0xffe28a,
  position: Vec3Tuple = [0, 0, 0],
): SparkEffectHandle {
  const group = new THREE.Group();
  group.name = 'spark-effect';
  group.position.set(position[0], position[1], position[2]);
  const gap: Vec3Tuple = [0, 0, 0];
  const sparkMat = createGlowMaterial(sparkColor, 2.6);
  const spark = createBoxMesh([0.026, 0.02, 0.026], sparkMat, {
    position: gap,
    name: 'spark',
  });
  const auraMat = createGlowMaterial(sparkColor, 1.6, { opacity: 0.42, transparent: true });
  const aura = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), auraMat);
  aura.position.set(gap[0], gap[1], gap[2]);
  aura.name = 'spark-aura';
  group.add(spark);
  group.add(aura);
  return { group, spark, aura, gap };
}
