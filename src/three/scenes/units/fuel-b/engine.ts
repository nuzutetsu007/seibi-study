/**
 * fuel-b 共用发动机基础件（低多边形、程序化几何）：
 *  - createCylinder     单缸剖面（透明缸壁 + 活塞 + 燃烧发光球）
 *  - createEngineBlock  多缸机体（曲轴箱 + 若干单缸 + 曲轴皮带轮）
 *  - createSparkPlug    火花塞
 *  - createValve        气门（可升降）
 *  - createBladeWheel   叶轮（涡轮 / 压气机）
 *  - createPipeRun      管路（可带流动粒子，包装 kit.createPipe）
 *
 * 约定：每个 handle 的 `parts` 子树才是可点击 / 可高亮的实体；发光球等效果件不进 `parts`，
 * 这样场景里对 `parts` 调 setPartId 后，高亮克隆材质不会影响我们每帧改的材质引用。
 */
import * as THREE from 'three';
import {
  createBoxMesh,
  createCylinderMesh,
  createPipe,
  createTorusMesh,
  PALETTE,
  type FlowHandle,
  type MaterialSet,
  type Vec3Tuple,
} from '../../../kit';
import { createFlash, type FlashHandle } from './effects';
import { clamp01, lerp } from './util';

/* ------------------------------------------------------------------ */
/* 单缸剖面                                                             */
/* ------------------------------------------------------------------ */

export interface CylinderOptions {
  /** 缸径半径（默认 0.2） */
  bore?: number;
  /** 缸壁高度（默认 0.5） */
  height?: number;
  /** 活塞行程（默认 0.16） */
  stroke?: number;
  /** 活塞厚度（默认 0.12） */
  pistonHeight?: number;
  /** 上死点时活塞顶面到缸盖下面的间隙（默认 0.09） */
  clearance?: number;
  /** 是否带燃烧发光球（默认 true） */
  flame?: boolean;
  flameColor?: number;
  flameRadius?: number;
  /** 发光球相对燃烧室中心的偏移（默认 [0,0,0]） */
  flameOffset?: Vec3Tuple;
  name?: string;
}

export interface CylinderHandle {
  group: THREE.Group;
  /** 可点击 / 可高亮的实体子树（不含发光球） */
  parts: THREE.Group;
  piston: THREE.Mesh;
  flame: FlashHandle | null;
  bore: number;
  /** 缸盖下表面 y（= height） */
  headY: number;
  stroke: number;
  /** 当前活塞顶面 y */
  crownY: number;
  /** 燃烧室中心（预分配，setStroke 就地更新） */
  chamberCenter: THREE.Vector3;
  /** t：0 = 下死点，1 = 上死点 */
  setStroke(t: number): void;
  setFlame(t: number): void;
}

export function createCylinder(mats: MaterialSet, opts: CylinderOptions = {}): CylinderHandle {
  const bore = opts.bore ?? 0.2;
  const height = opts.height ?? 0.5;
  const stroke = opts.stroke ?? 0.16;
  const pistonHeight = opts.pistonHeight ?? 0.12;
  const clearance = opts.clearance ?? 0.09;
  const name = opts.name ?? 'cylinder';
  const flameOffset = opts.flameOffset ?? ([0, 0, 0] as Vec3Tuple);

  const group = new THREE.Group();
  group.name = name;
  const parts = new THREE.Group();
  parts.name = `${name}-parts`;
  group.add(parts);

  // 透明缸壁（剖面）
  parts.add(
    createCylinderMesh(bore * 1.16, bore * 1.16, height, mats.glass, {
      radialSegments: 18,
      openEnded: true,
      position: [0, height / 2, 0],
      name: `${name}-wall`,
    }),
  );
  // 缸盖 + 缸体底脚
  parts.add(
    createCylinderMesh(bore * 1.32, bore * 1.32, 0.06, mats.steelDark, {
      radialSegments: 20,
      position: [0, height + 0.03, 0],
      name: `${name}-head`,
    }),
  );
  parts.add(
    createCylinderMesh(bore * 1.3, bore * 1.3, 0.07, mats.castIron, {
      radialSegments: 20,
      position: [0, 0.035, 0],
      name: `${name}-foot`,
    }),
  );

  // 活塞 + 两道活塞环 + 连杆示意
  const piston = createCylinderMesh(bore * 0.95, bore * 0.95, pistonHeight, mats.aluminum, {
    radialSegments: 18,
    name: `${name}-piston`,
  });
  piston.add(
    createTorusMesh(bore * 0.955, 0.006, mats.steelDark, {
      radialSegments: 5,
      tubularSegments: 14,
      rotation: [Math.PI / 2, 0, 0],
      position: [0, pistonHeight * 0.24, 0],
      name: 'ring-a',
    }),
  );
  piston.add(
    createTorusMesh(bore * 0.955, 0.006, mats.steelDark, {
      radialSegments: 5,
      tubularSegments: 14,
      rotation: [Math.PI / 2, 0, 0],
      position: [0, -pistonHeight * 0.14, 0],
      name: 'ring-b',
    }),
  );
  piston.add(
    createBoxMesh([bore * 0.28, pistonHeight * 0.9, bore * 0.2], mats.steelDark, {
      position: [0, -pistonHeight * 0.95, 0],
      name: `${name}-rod`,
    }),
  );
  parts.add(piston);

  let flame: FlashHandle | null = null;
  if (opts.flame !== false) {
    flame = createFlash({
      color: opts.flameColor ?? PALETTE.hot,
      radius: opts.flameRadius ?? bore * 0.62,
      intensity: 1.25,
      opacity: 0.9,
      name: `${name}-flame`,
    });
    group.add(flame.mesh);
  }

  const chamberCenter = new THREE.Vector3(0, height - clearance, 0);
  let crownY = height - clearance;

  const handle: CylinderHandle = {
    group,
    parts,
    piston,
    flame,
    bore,
    headY: height,
    stroke,
    crownY,
    chamberCenter,
    setStroke(t: number): void {
      crownY = lerp(height - clearance - stroke, height - clearance, clamp01(t));
      piston.position.y = crownY - pistonHeight / 2;
      handle.crownY = crownY;
      chamberCenter.set(0, (crownY + height) / 2, 0);
      if (flame) {
        flame.mesh.position.set(flameOffset[0], chamberCenter.y + flameOffset[1], flameOffset[2]);
      }
    },
    setFlame(t: number): void {
      if (flame) flame.set(t);
    },
  };

  handle.setStroke(0);
  return handle;
}

/* ------------------------------------------------------------------ */
/* 多缸机体                                                             */
/* ------------------------------------------------------------------ */

export interface EngineBlockOptions {
  /** 缸数（默认 3） */
  cylinders?: number;
  bore?: number;
  height?: number;
  stroke?: number;
  /** 缸心距（默认 bore * 2.4） */
  spacing?: number;
  /** 曲轴箱高度（默认 0.22） */
  crankcaseHeight?: number;
  /** 每缸是否带燃烧发光球（默认 true） */
  flame?: boolean;
  flameColor?: number;
  /** 是否画曲轴皮带轮（默认 true） */
  pulley?: boolean;
  /** 皮带轮在 -X 还是 +X 端（默认 -1） */
  pulleySide?: -1 | 1;
  name?: string;
}

export interface EngineBlockHandle {
  group: THREE.Group;
  cylinders: CylinderHandle[];
  /** 曲轴箱本体（可单独打 partId） */
  crankcase: THREE.Mesh;
  /** 曲轴皮带轮（绕 X 轴自转） */
  crank: THREE.Group | null;
  width: number;
  depth: number;
  crankcaseHeight: number;
  /** 缸盖顶面 y（相对 group） */
  topY: number;
  /** 第 i 缸（左 → 右，0 起）中心 x（相对 group） */
  cylinderX(i: number): number;
  /**
   * 曲柄相位 0..1（1 = 完整一个循环）。
   * order[i] 为第 i 缸的相位偏移（0..n-1，默认 i）；活塞行程自动按相位计算。
   */
  setCrankPhase(phase: number, order?: number[]): void;
}

export function createEngineBlock(mats: MaterialSet, opts: EngineBlockOptions = {}): EngineBlockHandle {
  const count = Math.max(1, Math.round(opts.cylinders ?? 3));
  const bore = opts.bore ?? 0.2;
  const height = opts.height ?? 0.5;
  const stroke = opts.stroke ?? 0.16;
  const spacing = opts.spacing ?? bore * 2.4;
  const crankcaseHeight = opts.crankcaseHeight ?? 0.22;
  const name = opts.name ?? 'engine-block';

  const group = new THREE.Group();
  group.name = name;
  const width = spacing * (count - 1) + bore * 2.8;
  const depth = bore * 2.6;
  const crankcase = createBoxMesh([width, crankcaseHeight, depth], mats.castIron, {
    position: [0, crankcaseHeight / 2, 0],
    name: `${name}-crankcase`,
  });
  group.add(crankcase);

  const cylinders: CylinderHandle[] = [];
  for (let i = 0; i < count; i += 1) {
    const x = (i - (count - 1) / 2) * spacing;
    const cyl = createCylinder(mats, {
      bore,
      height,
      stroke,
      flame: opts.flame,
      flameColor: opts.flameColor,
      name: `${name}-cyl${i + 1}`,
    });
    cyl.group.position.set(x, crankcaseHeight, 0);
    group.add(cyl.group);
    cylinders.push(cyl);
  }

  let crank: THREE.Group | null = null;
  if (opts.pulley !== false) {
    const side = opts.pulleySide ?? -1;
    crank = new THREE.Group();
    crank.name = `${name}-crank`;
    crank.position.set(side * (width / 2 + 0.16), crankcaseHeight * 0.55, 0);
    crank.add(
      createCylinderMesh(0.16, 0.16, 0.08, mats.steelDark, {
        radialSegments: 18,
        rotation: [0, 0, Math.PI / 2],
        name: 'pulley',
      }),
    );
    crank.add(
      createCylinderMesh(0.065, 0.065, 0.1, mats.steel, {
        radialSegments: 12,
        rotation: [0, 0, Math.PI / 2],
        name: 'hub',
      }),
    );
    crank.add(
      createBoxMesh([0.07, 0.075, 0.075], mats.copper, {
        position: [0, 0.1, 0],
        name: 'marker',
      }),
    );
    group.add(crank);
  }

  return {
    group,
    cylinders,
    crankcase,
    crank,
    width,
    depth,
    crankcaseHeight,
    topY: crankcaseHeight + height + 0.06,
    cylinderX(i: number): number {
      return (i - (count - 1) / 2) * spacing;
    },
    setCrankPhase(phase: number, order?: number[]): void {
      const n = cylinders.length;
      for (let i = 0; i < n; i += 1) {
        const offsetSlots = order && order.length === n ? order[i] : i;
        const k = phase + offsetSlots / n;
        cylinders[i].setStroke(0.5 + 0.5 * Math.cos(2 * Math.PI * k));
      }
      if (crank) crank.rotation.x = phase * Math.PI * 2;
    },
  };
}

/* ------------------------------------------------------------------ */
/* 火花塞                                                               */
/* ------------------------------------------------------------------ */

export interface SparkPlugHandle {
  group: THREE.Group;
  /** 电极尖端局部坐标（group 原点 = 缸盖安装面） */
  tip: THREE.Vector3;
}

export function createSparkPlug(mats: MaterialSet): SparkPlugHandle {
  const group = new THREE.Group();
  group.name = 'spark-plug';
  // 螺入部（缸盖内）
  group.add(
    createCylinderMesh(0.03, 0.027, 0.08, mats.steel, {
      radialSegments: 12,
      position: [0, -0.04, 0],
      name: 'thread',
    }),
  );
  // 六角 + 陶磁绝縁体 + 端子
  group.add(
    createCylinderMesh(0.046, 0.046, 0.045, mats.steelDark, {
      radialSegments: 6,
      position: [0, 0.022, 0],
      name: 'hex',
    }),
  );
  group.add(
    createCylinderMesh(0.03, 0.038, 0.14, mats.chrome, {
      radialSegments: 12,
      position: [0, 0.12, 0],
      name: 'insulator',
    }),
  );
  group.add(
    createCylinderMesh(0.014, 0.014, 0.04, mats.steel, {
      radialSegments: 8,
      position: [0, 0.212, 0],
      name: 'terminal',
    }),
  );
  // 中心电极
  group.add(
    createCylinderMesh(0.009, 0.009, 0.045, mats.steelDark, {
      radialSegments: 6,
      position: [0, -0.101, 0],
      name: 'electrode',
    }),
  );
  return { group, tip: new THREE.Vector3(0, -0.128, 0) };
}

/* ------------------------------------------------------------------ */
/* 气门                                                                 */
/* ------------------------------------------------------------------ */

export interface ValveOptions {
  /** 气门杆长度（默认 0.2） */
  length?: number;
  /** 气门头半径（默认 0.07） */
  headRadius?: number;
  /** 最大升程（默认 0.055） */
  maxLift?: number;
}

export interface ValveHandle {
  group: THREE.Group;
  /** lift 0..1 → 气门开启（向缸内下沉） */
  setLift(lift: number): void;
}

export function createValve(mats: MaterialSet, opts: ValveOptions = {}): ValveHandle {
  const length = opts.length ?? 0.2;
  const headRadius = opts.headRadius ?? 0.07;
  const maxLift = opts.maxLift ?? 0.055;
  const group = new THREE.Group();
  group.name = 'valve';
  const sliding = new THREE.Group();
  sliding.name = 'valve-sliding';
  group.add(sliding);
  sliding.add(
    createCylinderMesh(headRadius, headRadius * 0.9, 0.022, mats.steel, {
      radialSegments: 14,
      position: [0, -0.012, 0],
      name: 'valve-head',
    }),
  );
  sliding.add(
    createCylinderMesh(0.017, 0.017, length, mats.steel, {
      radialSegments: 8,
      position: [0, length / 2, 0],
      name: 'valve-stem',
    }),
  );
  sliding.add(
    createCylinderMesh(0.045, 0.045, 0.02, mats.steelDark, {
      radialSegments: 10,
      position: [0, length + 0.01, 0],
      name: 'valve-seat',
    }),
  );
  return {
    group,
    setLift(lift: number): void {
      sliding.position.y = -clamp01(lift) * maxLift;
    },
  };
}

/* ------------------------------------------------------------------ */
/* 叶轮（涡轮 / 压气机）                                                */
/* ------------------------------------------------------------------ */

export interface BladeWheelOptions {
  radius?: number;
  blades?: number;
  /** 轮毂 / 叶片宽度（沿轴，默认 0.1） */
  depth?: number;
  material: THREE.Material;
  hubMaterial?: THREE.Material;
  name?: string;
}

/** 叶轮：轴线沿 Z，绕 Z 轴旋转 */
export function createBladeWheel(opts: BladeWheelOptions): THREE.Group {
  const r = opts.radius ?? 0.22;
  const blades = Math.max(4, Math.round(opts.blades ?? 9));
  const depth = opts.depth ?? 0.1;
  const group = new THREE.Group();
  group.name = opts.name ?? 'blade-wheel';
  group.add(
    createCylinderMesh(r * 0.32, r * 0.32, depth * 1.25, opts.hubMaterial ?? opts.material, {
      radialSegments: 14,
      rotation: [Math.PI / 2, 0, 0],
      name: 'hub',
    }),
  );
  for (let i = 0; i < blades; i += 1) {
    const a = (i / blades) * Math.PI * 2;
    const blade = createBoxMesh([r * 0.7, r * 0.16, depth * 0.6], opts.material, {
      name: `blade-${i}`,
    });
    blade.position.set(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, 0);
    blade.rotation.set(0.4, 0, a);
    group.add(blade);
  }
  return group;
}

/* ------------------------------------------------------------------ */
/* 管路（包装 kit.createPipe）                                          */
/* ------------------------------------------------------------------ */

export interface PipeRunOptions {
  points: Vec3Tuple[];
  radius?: number;
  material: THREE.Material;
  /** 沿管路加流动粒子（不传 → 无粒子） */
  flow?: { color: number; count?: number; size?: number; speed?: number; opacity?: number } | null;
  tubularSegments?: number;
  radialSegments?: number;
  name?: string;
}

export interface PipeRunHandle {
  group: THREE.Group;
  tube: THREE.Mesh;
  flow: FlowHandle | null;
}

export function createPipeRun(opts: PipeRunOptions): PipeRunHandle {
  return createPipe({
    points: opts.points,
    radius: opts.radius ?? 0.04,
    material: opts.material,
    flow: opts.flow ?? undefined,
    tubularSegments: opts.tubularSegments ?? 36,
    radialSegments: opts.radialSegments ?? 8,
    name: opts.name ?? 'pipe-run',
  });
}
