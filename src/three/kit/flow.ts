/**
 * 沿曲线循环流动的发光粒子（可多条路径）。纯程序化、低面数、无贴图。
 *
 *   const flow = createFlow({ paths: [[[-1, 0, 0], [0, 0.4, 0], [1, 0, 0]]], color: 0x4fb3e8 });
 *   root.add(flow.group);
 *   // update(dt, elapsed, params) 里：
 *   flow.update(elapsed, speed); // speed = 倍率，0 表示静止
 *   // dispose()：flow.dispose()（或交给 disposeObject(root) 也会释放 geometry/material）
 */
import * as THREE from 'three';
import { createCurve, type Vec3Tuple } from '../core/parts';

export type FlowPath = (Vec3Tuple | THREE.Vector3)[] | THREE.CatmullRomCurve3;

export interface FlowOptions {
  /** 一条或多条路径（点列或现成 CatmullRomCurve3） */
  paths: FlowPath[];
  /** 粒子颜色（默认 0x58c4dc） */
  color?: number;
  /** 每条路径的粒子数（默认 16） */
  count?: number;
  /** 粒子大小（默认 0.055） */
  size?: number;
  /** 不透明度（默认 0.95） */
  opacity?: number;
  /** 每秒走完整条路径多少圈（默认 0.22） */
  speed?: number;
  /** 路径是否闭合（默认 false） */
  closed?: boolean;
  /** 是否同时画一条发光管（默认 false） */
  tube?: boolean;
  tubeRadius?: number;
  /** 自定义管材质（不传则自动创建半透明发光材质） */
  tubeMaterial?: THREE.Material;
  /** 采样表长度（默认 120；越大越贴合曲线，越费内存） */
  samples?: number;
  name?: string;
}

export interface FlowHandle {
  group: THREE.Group;
  points: THREE.Points[];
  material: THREE.PointsMaterial;
  tube: THREE.Mesh | null;
  /** 推进流动：phase 一般传 elapsed（秒）；speed 为倍率（0 = 静止） */
  update(phase: number, speed?: number): void;
  setVisible(visible: boolean): void;
  setColor(color: number | string): void;
  setOpacity(opacity: number): void;
  dispose(): void;
}

interface FlowTrack {
  table: Float32Array; // 采样点（(samples+1) * 3）
  samples: number;
  points: THREE.Points;
  positions: THREE.BufferAttribute;
}

export function createFlow(options: FlowOptions): FlowHandle {
  const paths = options.paths ?? [];
  const color = options.color ?? 0x58c4dc;
  const count = Math.max(1, Math.round(options.count ?? 16));
  const size = options.size ?? 0.055;
  const samples = Math.max(8, Math.round(options.samples ?? 120));
  const speed = options.speed ?? 0.22;
  const opacity = options.opacity ?? 0.95;

  const group = new THREE.Group();
  group.name = options.name ?? 'flow';

  const material = new THREE.PointsMaterial({
    color,
    size,
    sizeAttenuation: true,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const tracks: FlowTrack[] = [];

  for (const path of paths) {
    const curve =
      path instanceof THREE.CatmullRomCurve3
        ? path
        : createCurve(path, options.closed ?? false, 0.5);
    const pts = curve.getSpacedPoints(samples);
    const table = new Float32Array((samples + 1) * 3);
    for (let i = 0; i <= samples; i++) {
      const p = pts[Math.min(i, pts.length - 1)];
      table[i * 3] = p.x;
      table[i * 3 + 1] = p.y;
      table[i * 3 + 2] = p.z;
    }
    const positions = new Float32Array(count * 3);
    const geometry = new THREE.BufferGeometry();
    const attr = new THREE.BufferAttribute(positions, 3);
    attr.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', attr);
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    points.renderOrder = 2;
    group.add(points);
    tracks.push({ table, samples, points, positions: attr });
  }

  let tube: THREE.Mesh | null = null;
  if (options.tube && paths.length > 0) {
    const curve =
      paths[0] instanceof THREE.CatmullRomCurve3
        ? paths[0]
        : createCurve(paths[0], options.closed ?? false, 0.5);
    const tubeMaterial =
      options.tubeMaterial ??
      new THREE.MeshStandardMaterial({
        color,
        emissive: new THREE.Color(color),
        emissiveIntensity: 0.7,
        metalness: 0.1,
        roughness: 0.35,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
      });
    const geometry = new THREE.TubeGeometry(
      curve,
      Math.max(16, Math.min(96, samples)),
      options.tubeRadius ?? 0.05,
      8,
      options.closed ?? false,
    );
    tube = new THREE.Mesh(geometry, tubeMaterial);
    tube.renderOrder = 1;
    group.add(tube);
  }

  let lastPhase = NaN;
  let lastSpeed = NaN;

  const write = (phase: number, mult: number): void => {
    const offset = phase * speed * mult;
    for (const track of tracks) {
      const { table, samples: n, positions } = track;
      for (let i = 0; i < count; i++) {
        let u = (offset + i / count) % 1;
        if (u < 0) u += 1;
        const f = u * n;
        const i0 = Math.floor(f) % n;
        const i1 = (i0 + 1) % n;
        const t = f - Math.floor(f);
        const a = i0 * 3;
        const b = i1 * 3;
        positions.setXYZ(
          i,
          table[a] + (table[b] - table[a]) * t,
          table[a + 1] + (table[b + 1] - table[a + 1]) * t,
          table[a + 2] + (table[b + 2] - table[a + 2]) * t,
        );
      }
      positions.needsUpdate = true;
    }
  };

  return {
    group,
    points: tracks.map((t) => t.points),
    material,
    tube,
    update(phase: number, mult = 1) {
      // 静止且已写过同一相位时跳过（省 CPU）
      if (phase === lastPhase && mult === lastSpeed) return;
      lastPhase = phase;
      lastSpeed = mult;
      write(phase, mult);
    },
    setVisible(visible: boolean) {
      group.visible = visible;
    },
    setColor(value: number | string) {
      material.color.set(value as THREE.ColorRepresentation);
    },
    setOpacity(value: number) {
      material.opacity = value;
    },
    dispose() {
      for (const track of tracks) track.points.geometry.dispose();
      material.dispose();
      if (tube) {
        tube.geometry.dispose();
        (tube.material as THREE.Material).dispose();
      }
    },
  };
}
