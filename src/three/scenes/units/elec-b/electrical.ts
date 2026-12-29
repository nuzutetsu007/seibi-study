/**
 * elec-b 共享 helper：动态发光的灯具 / 指示 LED（elec-04 / elec-05 使用）。
 *
 * 灯具与 LED 的亮度每帧变化，因此灯罩网格保留在 three.js 侧；
 * 灯体 / 边框 / 配线 / 保险丝玻璃管 / 继电器 / 开关 / CAN 双绞线等静态几何
 * 已迁到 Sculta 模型（models/scenes/elec-04.sculta … elec-05.sculta）。
 */
import * as THREE from 'three';
import {
  createBoxMesh,
  createCylinderMesh,
  createGlowMaterial,
  createTorusMesh,
  forEachMaterial,
  type Vec3Tuple,
} from '../../../kit';

/* ------------------------------------------------------------------ */
/* 灯具（前照灯 / 尾灯 / 制动灯 / 转向灯 / 示宽灯）                      */
/* ------------------------------------------------------------------ */

export type LampUnitShape = 'round' | 'rect';

export interface LampUnitOptions {
  /** 点灯颜色（hex） */
  color?: number;
  /** 圆灯半径 / 方灯参考尺寸 */
  radius?: number;
  /** 方灯尺寸 [宽, 高] */
  size?: [number, number];
  /** 全亮时的自发光强度 */
  intensity?: number;
  shape?: LampUnitShape;
  /** 灯罩边框 / 底座的材质（不传则不画边框） */
  housingMaterial?: THREE.Material;
  position?: Vec3Tuple;
  rotation?: Vec3Tuple;
  name?: string;
}

export interface LampUnitHandle {
  group: THREE.Group;
  /** 0 = 消灯 … 1 = 全点灯（>1 允许，用于制动灯等更亮） */
  setLevel(level: number): void;
  /** 最近一次传入的亮度（0..1.2） */
  level(): number;
}

/**
 * 单个灯具（灯罩 + 可选的灯圈/底座）。亮度变化通过 forEachMaterial 写入，
 * 引擎高亮克隆材质后依然生效。
 */
export function createLampUnit(opts: LampUnitOptions = {}): LampUnitHandle {
  const color = opts.color ?? 0xfff0c0;
  const radius = opts.radius ?? 0.12;
  const shape = opts.shape ?? 'round';
  const intensity = opts.intensity ?? 2.2;

  const group = new THREE.Group();
  group.name = opts.name ?? 'lamp-unit';
  if (opts.position) group.position.set(...opts.position);
  if (opts.rotation) group.rotation.set(...opts.rotation);

  const lensMat = createGlowMaterial(color, 0.05);
  const lens =
    shape === 'rect'
      ? createBoxMesh([opts.size?.[0] ?? radius * 1.8, opts.size?.[1] ?? radius * 1.2, 0.05], lensMat, {
          name: 'lens',
        })
      : createCylinderMesh(radius, radius, 0.06, lensMat, {
          rotation: [Math.PI / 2, 0, 0],
          radialSegments: 18,
          name: 'lens',
        });
  group.add(lens);

  if (opts.housingMaterial) {
    if (shape === 'rect') {
      group.add(
        createBoxMesh(
          [(opts.size?.[0] ?? radius * 1.8) * 1.16, (opts.size?.[1] ?? radius * 1.2) * 1.24, 0.03],
          opts.housingMaterial,
          { position: [0, 0, -0.035], name: 'lens-frame' },
        ),
      );
    } else {
      group.add(
        createTorusMesh(radius * 1.02, radius * 0.16, opts.housingMaterial, {
          position: [0, 0, 0.01],
          tubularSegments: 20,
          radialSegments: 6,
          name: 'lens-bezel',
        }),
      );
    }
  }

  const lensMeshes: THREE.Mesh[] = [lens];
  let last = -999;

  return {
    group,
    level: () => Math.max(0, last),
    setLevel(level: number): void {
      const v = Math.max(0, Math.min(1.2, level));
      const changed = Math.abs(v - last) >= 0.008;
      if (changed) last = v;
      const emissive = 0.04 + v * intensity;
      const hex = v < 0.04 ? 0x363c46 : color;
      for (const mesh of lensMeshes) {
        forEachMaterial(mesh, (m) => {
          const std = m as THREE.MeshStandardMaterial;
          if (!('emissiveIntensity' in std)) return;
          // エンジンが高亮のために emissive を差し替えている間は触らない（灯色＝高亮色の衝突時のみ普通に更新）
          if (std.emissive && std.emissive.getHex() !== color) return;
          std.emissiveIntensity = emissive;
          if (changed && std.color) std.color.setHex(hex);
        });
      }
    },
  };
}

/* ------------------------------------------------------------------ */
/* 小指示灯（LED）                                                      */
/* ------------------------------------------------------------------ */

export interface IndicatorOptions {
  color?: number;
  radius?: number;
  intensity?: number;
  position?: Vec3Tuple;
  name?: string;
}

export interface IndicatorHandle {
  group: THREE.Group;
  setLevel(level: number): void;
}

/** 小 LED 指示灯（与 createLampUnit 同样的高亮安全写入方式） */
export function createIndicator(opts: IndicatorOptions = {}): IndicatorHandle {
  const lamp = createLampUnit({
    color: opts.color ?? 0x58c4dc,
    radius: opts.radius ?? 0.032,
    intensity: opts.intensity ?? 1.6,
    position: opts.position,
    name: opts.name ?? 'indicator',
  });
  return { group: lamp.group, setLevel: (level: number) => lamp.setLevel(level) };
}
