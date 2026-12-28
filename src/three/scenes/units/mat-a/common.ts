/**
 * mat-01 / mat-02 / mat-03 共用的「流体容器 + 工位 + 读数板」helper。
 *
 * 只做低多边形、可点击（setPartId）/ 可高亮的通用件，不含任何考点逻辑；
 * 具体结论全部写在各单元场景的 hotspot.description / step.captionZh 里。
 */
import * as THREE from 'three';
import {
  createBench,
  createBoxMesh,
  createContainer,
  createGlowMaterial,
  createPlate,
  createPlatform,
  createTorusMesh,
  forEachMaterial,
  type ContainerShape,
  type PlateHandle,
  type PlateLamp,
  type Vec3Tuple,
} from '../../../kit';

/** 0..1 限幅（非数字按 0 处理） */
export function clamp01(value: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

/* ------------------------------------------------------------------ */
/* 液体容器                                                            */
/* ------------------------------------------------------------------ */

export interface FluidContainerOptions {
  shape?: ContainerShape;
  radius?: number;
  height?: number;
  width?: number;
  depth?: number;
  /** 外壳材质（传 mats.glass 时可透视看到液面） */
  shellMaterial: THREE.Material;
  /** 液体颜色 0xRRGGBB */
  color: number;
  level?: number;
  name?: string;
  /** 同色标记环 / 色带（默认 true） */
  band?: boolean;
}

export interface FluidContainerHandle {
  group: THREE.Group;
  liquid: THREE.Mesh | null;
  setLevel(level: number): void;
  fade(level: number): void;
  /** 改液体颜色（高亮克隆材质后依然生效） */
  setColor(color: number): void;
}

/** 容器（底面在 y = 0）+ 自发光液体 + 同色标记环 */
export function createFluidContainer(options: FluidContainerOptions): FluidContainerHandle {
  const liquidMaterial = createGlowMaterial(options.color, 0.55, { opacity: 0.86, transparent: true });
  const container = createContainer({
    shape: options.shape,
    radius: options.radius,
    height: options.height,
    width: options.width,
    depth: options.depth,
    shellMaterial: options.shellMaterial,
    liquidMaterial,
    level: options.level ?? 0.6,
    name: options.name,
  });

  const shape = options.shape ?? 'drum';
  const height = options.height ?? 0.9;
  let band: THREE.Mesh | null = null;
  if (options.band !== false) {
    if (shape === 'tank') {
      const w = options.width ?? 0.9;
      const d = options.depth ?? 0.5;
      band = createBoxMesh([w * 1.02, height * 0.13, d * 1.02], liquidMaterial, {
        position: [0, height * 0.82, 0],
        name: 'fluid-band',
      });
    } else {
      const radius = options.radius ?? 0.32;
      const bandY = shape === 'bottle' ? height * 0.4 : height * 0.5;
      band = createTorusMesh(radius * 1.01, 0.02, liquidMaterial, {
        position: [0, bandY, 0],
        rotation: [Math.PI / 2, 0, 0],
        radialSegments: 8,
        tubularSegments: 24,
        name: 'fluid-band',
      });
    }
    container.group.add(band);
  }

  const setColor = (color: number): void => {
    const targets: (THREE.Mesh | null)[] = [container.liquid, band];
    for (const mesh of targets) {
      if (!mesh) continue;
      forEachMaterial(mesh, (material) => {
        const std = material as THREE.MeshStandardMaterial;
        if (std.color) std.color.setHex(color);
        if (std.emissive) std.emissive.setHex(color);
      });
    }
  };

  return {
    group: container.group,
    liquid: container.liquid,
    setLevel(level: number): void {
      container.setLevel(level);
    },
    fade(level: number): void {
      // 空容器时连标记环一起淡出，视觉上更直观
      if (band) band.visible = clamp01(level) > 0.02;
    },
    setColor,
  };
}

/* ------------------------------------------------------------------ */
/* 工位：地面平台 + 工作台                                             */
/* ------------------------------------------------------------------ */

export interface WorkStationOptions {
  platformWidth?: number;
  platformDepth?: number;
  benchWidth?: number;
  benchDepth?: number;
  benchHeight?: number;
  benchX?: number;
  benchZ?: number;
}

export interface WorkStationHandle {
  group: THREE.Group;
  /** 台面高度（物件放到台面上的 y） */
  benchTop: number;
  benchX: number;
  benchZ: number;
  benchWidth: number;
  benchDepth: number;
}

export function createWorkStation(options: WorkStationOptions = {}): WorkStationHandle {
  const benchWidth = options.benchWidth ?? 3.2;
  const benchDepth = options.benchDepth ?? 0.85;
  const benchHeight = options.benchHeight ?? 0.85;
  const benchX = options.benchX ?? 0;
  const benchZ = options.benchZ ?? -1.0;
  const group = new THREE.Group();
  group.name = 'work-station';
  group.add(
    createPlatform({
      width: options.platformWidth ?? 6.0,
      depth: options.platformDepth ?? 3.6,
      grid: true,
    }),
  );
  const bench = createBench({ width: benchWidth, depth: benchDepth, height: benchHeight });
  bench.position.set(benchX, 0, benchZ);
  group.add(bench);
  return { group, benchTop: benchHeight, benchX, benchZ, benchWidth, benchDepth };
}

/** 台面上的点（dx / dz 为相对台面中心的偏移） */
export function benchPoint(station: WorkStationHandle, dx: number, dz: number): Vec3Tuple {
  return [station.benchX + dx, station.benchTop, station.benchZ + dz];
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
  /** 是否加一根从板底垂到地面的立柱（需给 postMaterial） */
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
