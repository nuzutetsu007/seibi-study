/**
 * mat-01 / mat-02 / mat-03 共用的「限幅 + 读数板（CanvasTexture）」helper。
 *
 * 静态几何体（工位 / 容器 / 储罐 / 加油机）已迁到 Sculta 模型
 * （models/scenes/mat-0x.sculta）；这里只保留真正的动态效果：
 * CanvasTexture 说明板（可换文本 / 灯色）与 0..1 数量限幅。
 * 具体结论全部写在各单元场景的 hotspot.description / step.captionZh 里。
 */
import * as THREE from 'three';
import { createBoxMesh, createPlate, type PlateHandle, type PlateLamp, type Vec3Tuple } from '../../../kit';

/** 0..1 限幅（非数字按 0 处理） */
export function clamp01(value: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

/* ------------------------------------------------------------------ */
/* 读数板（CanvasTexture 说明板，可换文本 / 灯色，可选立柱）            */
/* ------------------------------------------------------------------ */

export interface ReadoutOptions {
  title: string;
  lines?: string[];
  width?: number;
  height?: number;
  lamp?: PlateLamp;
  /** 板中心位置（root 局部坐标） */
  position: Vec3Tuple;
  /** 是否加一根从板底垂到地面的立柱（需给 postMaterial；几何在 Sculta 中时传 false） */
  post?: boolean;
  postMaterial?: THREE.Material;
  groundY?: number;
  accent?: string;
  titleColor?: string;
  background?: string;
  border?: string;
  align?: 'left' | 'center';
  canvasWidth?: number;
  canvasHeight?: number;
  titleSize?: number;
  fontSize?: number;
}

export interface ReadoutHandle {
  group: THREE.Group;
  setText(title: string, lines?: string[]): void;
  setLamp(lamp: PlateLamp): void;
  dispose(): void;
}

const PLATE_ASPECT = 160 / 384;

export function createReadoutBoard(options: ReadoutOptions): ReadoutHandle {
  const group = new THREE.Group();
  group.name = 'readout';
  group.position.set(options.position[0], options.position[1], options.position[2]);

  const plate: PlateHandle = createPlate({
    title: options.title,
    lines: options.lines,
    width: options.width ?? 1.2,
    height: options.height,
    lamp: options.lamp ?? 'off',
    accent: options.accent,
    titleColor: options.titleColor,
    background: options.background,
    border: options.border,
    align: options.align,
    canvasWidth: options.canvasWidth,
    canvasHeight: options.canvasHeight,
    titleSize: options.titleSize,
    fontSize: options.fontSize,
  });
  group.add(plate.group);

  if (options.post && options.postMaterial) {
    const plateHeight = options.height ?? (options.width ?? 1.2) * PLATE_ASPECT;
    const top = -plateHeight / 2;
    const ground = options.groundY ?? 0;
    const length = options.position[1] + top - ground;
    if (length > 0.06) {
      const post = createBoxMesh([0.045, length, 0.045], options.postMaterial, {
        position: [0, top - length / 2, 0],
        name: 'readout-post',
      });
      group.add(post);
    }
  }

  return {
    group,
    setText(title: string, lines?: string[]): void {
      plate.setText(title, lines);
    },
    setLamp(lamp: PlateLamp): void {
      plate.setLamp(lamp);
    },
    dispose(): void {
      plate.dispose();
    },
  };
}
