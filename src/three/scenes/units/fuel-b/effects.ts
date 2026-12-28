/**
 * fuel-b 共用效果件：
 *  - createSpray：喷油嘴 / 喷射雾化粒子（预分配数组，update 不新建对象）
 *  - createFlash：燃烧 / 火花发光球（scale + opacity 由 0..1 驱动）
 */
import * as THREE from 'three';
import { createGlowMaterial, createParticlePoints, createSphereMesh, PALETTE, type Vec3Tuple } from '../../../kit';
import { clamp01, lerp } from './util';

/* ------------------------------------------------------------------ */
/* 喷雾粒子                                                             */
/* ------------------------------------------------------------------ */

export interface SprayOptions {
  /** 起点（可在 update 里改 spray.origin） */
  origin?: Vec3Tuple;
  /** 喷射方向（会被归一化，默认向下） */
  direction?: Vec3Tuple;
  /** 锥角（弧度，默认 0.42） */
  spread?: number;
  /** 强度 1 时的射程（默认 0.26） */
  length?: number;
  /** 液滴数（默认 16，≤ 24） */
  count?: number;
  /** 粒子尺寸（默认 0.032） */
  size?: number;
  /** 粒子颜色（默认轻油色 0xf2e0a8） */
  color?: number;
  /** 每秒循环次数倍率（默认 1.1） */
  speed?: number;
  opacity?: number;
  name?: string;
}

export interface SprayHandle {
  points: THREE.Points;
  /** 起点（可每帧就地改写，跟随喷油嘴） */
  origin: THREE.Vector3;
  /** elapsed：秒；intensity 0..1 → 射程 + 可见性（0 → 隐藏） */
  update(elapsed: number, intensity: number): void;
  setVisible(visible: boolean): void;
  dispose(): void;
}

/** 线性同余伪随机（固定种子，保证每次构建形态一致） */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createSpray(options: SprayOptions = {}): SprayHandle {
  const count = Math.max(1, Math.min(24, Math.round(options.count ?? 16)));
  const length = options.length ?? 0.26;
  const spread = options.spread ?? 0.42;
  const speed = options.speed ?? 1.1;
  const origin = new THREE.Vector3(...(options.origin ?? [0, 0, 0]));
  const dir = new THREE.Vector3(...(options.direction ?? [0, -1, 0])).normalize();

  // 正交基（用于把方向散成圆锥）
  const up = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const basisU = new THREE.Vector3().crossVectors(dir, up).normalize();
  const basisV = new THREE.Vector3().crossVectors(dir, basisU).normalize();

  const rnd = seeded(0x9e3779b9);
  const dx = new Float32Array(count);
  const dy = new Float32Array(count);
  const dz = new Float32Array(count);
  const phase = new Float32Array(count);
  const rate = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const tilt = spread * Math.sqrt(rnd());
    const a = rnd() * Math.PI * 2;
    const st = Math.sin(tilt);
    dx[i] = dir.x * Math.cos(tilt) + (basisU.x * Math.cos(a) + basisV.x * Math.sin(a)) * st;
    dy[i] = dir.y * Math.cos(tilt) + (basisU.y * Math.cos(a) + basisV.y * Math.sin(a)) * st;
    dz[i] = dir.z * Math.cos(tilt) + (basisU.z * Math.cos(a) + basisV.z * Math.sin(a)) * st;
    phase[i] = rnd();
    rate[i] = 0.8 + rnd() * 0.45;
  }

  const points = createParticlePoints(count, options.color ?? 0xf2e0a8, options.size ?? 0.032, {
    opacity: options.opacity ?? 0.95,
    transparent: true,
  });
  points.name = options.name ?? 'spray';
  const attr = points.geometry.getAttribute('position') as THREE.BufferAttribute;
  const positions = attr.array as Float32Array;

  let visible = true;
  let lastIntensity = -1;
  let lastElapsed = -1;

  const write = (elapsed: number, intensity: number): void => {
    for (let i = 0; i < count; i += 1) {
      const t = (phase[i] + elapsed * speed * rate[i]) % 1;
      const d = t * length * intensity;
      const o = i * 3;
      positions[o] = origin.x + dx[i] * d;
      positions[o + 1] = origin.y + dy[i] * d;
      positions[o + 2] = origin.z + dz[i] * d;
    }
    attr.needsUpdate = true;
  };

  write(0, 0);

  return {
    points,
    origin,
    update(elapsed: number, intensity: number): void {
      const k = clamp01(intensity);
      const active = visible && k > 0.02;
      points.visible = active;
      if (!active) {
        lastIntensity = k;
        return;
      }
      // 只在强度或时间推进时重写坐标（dt = 0 的静止帧不重复计算）
      if (k === lastIntensity && elapsed === lastElapsed) return;
      lastIntensity = k;
      lastElapsed = elapsed;
      write(elapsed, k);
    },
    setVisible(v: boolean): void {
      visible = v;
      if (!v) points.visible = false;
    },
    dispose(): void {
      points.geometry.dispose();
      (points.material as THREE.Material).dispose();
    },
  };
}

/* ------------------------------------------------------------------ */
/* 发光球（燃烧 / 火花）                                                */
/* ------------------------------------------------------------------ */

export interface FlashOptions {
  color?: number;
  /** 自发光强度（默认 1.3） */
  intensity?: number;
  /** 半径（scale = 1 时，默认 0.1） */
  radius?: number;
  /** 最大不透明度（默认 0.85） */
  opacity?: number;
  position?: Vec3Tuple;
  segments?: number;
  name?: string;
}

export interface FlashHandle {
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  /** t 0..1：0 → 隐藏；越大越亮越大 */
  set(t: number): void;
}

export function createFlash(options: FlashOptions = {}): FlashHandle {
  const maxOpacity = options.opacity ?? 0.85;
  const material = createGlowMaterial(options.color ?? PALETTE.hot, options.intensity ?? 1.3, {
    opacity: maxOpacity,
    transparent: true,
  });
  const mesh = createSphereMesh(options.radius ?? 0.1, material, {
    segments: options.segments ?? 12,
    position: options.position,
    name: options.name ?? 'flash',
  });
  mesh.visible = false;
  return {
    mesh,
    material,
    set(t: number): void {
      const k = clamp01(t);
      mesh.visible = k > 0.015;
      if (!mesh.visible) return;
      mesh.scale.setScalar(lerp(0.28, 1, k));
      material.opacity = maxOpacity * lerp(0.35, 1, k);
    },
  };
}
