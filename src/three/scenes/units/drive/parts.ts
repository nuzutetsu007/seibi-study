/**
 * 第 3 章（動力伝達装置）4 个单元场景共享 helper：轴 / 杆 / 飞轮 / 离合器件 / 万向节 /
 * 中间支承轴承 / 同步器 / 换挡叉 / 底盘骨架 / CVT 带轮。
 *
 * 只做几何拼装（全部基于 kit/core 的 parts），不含任何考点或文案。
 * 约定：齿轮 / 飞轮 / 离合器件都在 XY 平面、轴线 = Z（方便 `rotation.z` 旋转）；
 *      需要别的轴向时用嵌套 Group 做轴向转换（不要直接改网格 Euler）。
 */
import * as THREE from 'three';
import {
  createBoxMesh,
  createCylinderMesh,
  createGear,
  createTorusMesh,
  type MaterialSet,
  type Vec3Tuple,
} from '../../../kit';

export type Axis = 'x' | 'y' | 'z';

/** 把「轴线 = +Y」的圆柱转到指定轴（rotation.x = +90° 时 +Y → +Z） */
export function axisRotation(axis: Axis): Vec3Tuple {
  if (axis === 'x') return [0, 0, Math.PI / 2];
  if (axis === 'z') return [Math.PI / 2, 0, 0];
  return [0, 0, 0];
}

/* ------------------------------------------------------------------ */
/* 轴 / 杆                                                             */
/* ------------------------------------------------------------------ */

export interface ShaftOptions {
  length: number;
  material: THREE.Material;
  radius?: number;
  axis?: Axis;
  segments?: number;
  name?: string;
}

/** 轴（Group：子件 'shaft-body'；整体 `group.rotation[axis] = angle` 即转动） */
export function createShaft(opts: ShaftOptions): THREE.Group {
  const radius = opts.radius ?? 0.05;
  const axis = opts.axis ?? 'x';
  const group = new THREE.Group();
  group.name = opts.name ?? 'shaft';
  group.add(
    createCylinderMesh(radius, radius, opts.length, opts.material, {
      rotation: axisRotation(axis),
      radialSegments: opts.segments ?? 14,
      name: 'shaft-body',
    }),
  );
  return group;
}

export interface RodOptions {
  radius?: number;
  segments?: number;
  name?: string;
}

export interface RodHandle {
  group: THREE.Group;
  body: THREE.Mesh;
}

/** 两点之间的圆杆（任意方向的传动轴 / 半轴 / 连杆）；`body.rotation.y` 可让杆自转 */
export function createRod(
  material: THREE.Material,
  from: Vec3Tuple,
  to: Vec3Tuple,
  opts: RodOptions = {},
): RodHandle {
  const a = new THREE.Vector3(from[0], from[1], from[2]);
  const b = new THREE.Vector3(to[0], to[1], to[2]);
  const dir = b.clone().sub(a);
  const length = Math.max(0.01, dir.length());
  const group = new THREE.Group();
  group.name = opts.name ?? 'rod';
  group.position.copy(a).addScaledVector(dir, 0.5);
  group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  const body = createCylinderMesh(opts.radius ?? 0.04, opts.radius ?? 0.04, length, material, {
    radialSegments: opts.segments ?? 12,
    name: 'rod-body',
  });
  group.add(body);
  return { group, body };
}

/* ------------------------------------------------------------------ */
/* 离合器件（轴线 = Z）                                                */
/* ------------------------------------------------------------------ */

export interface FlywheelOptions {
  radius?: number;
  thickness?: number;
  teeth?: number;
}

/** フライホイール（飞轮）：摩擦面 + 外周齿圈 + 轮毂 */
export function createFlywheel(mats: MaterialSet, opts: FlywheelOptions = {}): THREE.Group {
  const radius = opts.radius ?? 0.4;
  const thickness = opts.thickness ?? 0.1;
  const group = new THREE.Group();
  group.name = 'flywheel';
  group.add(
    createCylinderMesh(radius * 0.84, radius * 0.84, thickness * 0.6, mats.steel, {
      rotation: axisRotation('z'),
      radialSegments: 22,
      name: 'flywheel-face',
    }),
    createGear({
      teeth: opts.teeth ?? 30,
      outerRadius: radius,
      thickness,
      holeRadius: radius * 0.78,
      material: mats.steelDark,
      name: 'flywheel-ring',
    }),
    createCylinderMesh(radius * 0.3, radius * 0.3, thickness * 1.3, mats.castIron, {
      rotation: axisRotation('z'),
      radialSegments: 14,
      name: 'flywheel-hub',
    }),
  );
  return group;
}

export interface ClutchDiscOptions {
  radius?: number;
  thickness?: number;
  springs?: number;
}

/** クラッチ・ディスク（离合器片）：盘体 + 两面摩擦衬片（クラッチ・フェーシング）+ 扭转减振弹簧 */
export function createClutchDisc(mats: MaterialSet, opts: ClutchDiscOptions = {}): THREE.Group {
  const radius = opts.radius ?? 0.34;
  const thickness = opts.thickness ?? 0.04;
  const group = new THREE.Group();
  group.name = 'clutch-disc';
  // 盘体
  group.add(
    createCylinderMesh(radius * 0.82, radius * 0.82, thickness * 0.5, mats.steel, {
      rotation: axisRotation('z'),
      radialSegments: 22,
      name: 'disc-plate',
    }),
  );
  // 两面摩擦衬片
  for (const side of [-1, 1]) {
    group.add(
      createTorusMesh(radius * 0.78, thickness * 0.6, mats.copper, {
        radialSegments: 8,
        tubularSegments: 26,
        position: [0, 0, side * thickness * 0.72],
        name: 'clutch-facing',
      }),
    );
  }
  // 扭转减振弹簧（绕轮毂均布）
  const springCount = opts.springs ?? 6;
  for (let i = 0; i < springCount; i++) {
    const a = (i / springCount) * Math.PI * 2;
    group.add(
      createCylinderMesh(radius * 0.055, radius * 0.055, radius * 0.2, mats.chrome, {
        rotation: [0, 0, a],
        radialSegments: 8,
        position: [Math.cos(a) * radius * 0.44, Math.sin(a) * radius * 0.44, 0],
        name: 'torsion-spring',
      }),
    );
  }
  // 轮毂
  group.add(
    createCylinderMesh(radius * 0.17, radius * 0.17, thickness * 1.5, mats.steelDark, {
      rotation: axisRotation('z'),
      radialSegments: 14,
      name: 'disc-hub',
    }),
  );
  return group;
}

export interface PressurePlateOptions {
  radius?: number;
  thickness?: number;
}

/** プレッシャ・プレート（压盘）：盖（クラッチ・カバー）+ 压盘环 */
export function createPressurePlate(mats: MaterialSet, opts: PressurePlateOptions = {}): THREE.Group {
  const radius = opts.radius ?? 0.36;
  const thickness = opts.thickness ?? 0.08;
  const group = new THREE.Group();
  group.name = 'pressure-plate';
  group.add(
    createCylinderMesh(radius * 0.95, radius * 0.95, thickness * 1.5, mats.steelDark, {
      rotation: axisRotation('z'),
      radialSegments: 20,
      openEnded: true,
      name: 'cover',
    }),
    createCylinderMesh(radius * 0.8, radius * 0.8, thickness * 0.5, mats.castIron, {
      rotation: axisRotation('z'),
      radialSegments: 22,
      position: [0, 0, -thickness * 0.55],
      name: 'pressure-ring',
    }),
  );
  return group;
}

export interface DiaphragmOptions {
  radius?: number;
  fingers?: number;
}

/** ダイアフラム・スプリング（膜片弹簧）：锥形盘 + 向心的分离指 */
export function createDiaphragmSpring(mats: MaterialSet, opts: DiaphragmOptions = {}): THREE.Group {
  const radius = opts.radius ?? 0.34;
  const group = new THREE.Group();
  group.name = 'diaphragm-spring';
  group.add(
    createCylinderMesh(radius * 0.32, radius * 0.8, 0.022, mats.steel, {
      rotation: axisRotation('z'),
      radialSegments: 20,
      name: 'diaphragm-cone',
    }),
  );
  const fingers = opts.fingers ?? 12;
  for (let i = 0; i < fingers; i++) {
    const a = (i / fingers) * Math.PI * 2;
    group.add(
      createBoxMesh([radius * 0.3, 0.02, 0.012], mats.chrome, {
        position: [Math.cos(a) * radius * 0.2, Math.sin(a) * radius * 0.2, 0.02],
        rotation: [0, 0, a],
        name: 'finger',
      }),
    );
  }
  return group;
}

export interface ReleaseBearingOptions {
  radius?: number;
}

/** レリーズ・ベアリング（分离轴承）：推力轴承环 + 导向套筒 */
export function createReleaseBearing(
  mats: MaterialSet,
  opts: ReleaseBearingOptions = {},
): THREE.Group {
  const radius = opts.radius ?? 0.14;
  const group = new THREE.Group();
  group.name = 'release-bearing';
  group.add(
    createTorusMesh(radius, radius * 0.32, mats.chrome, {
      radialSegments: 10,
      tubularSegments: 24,
      name: 'bearing-ring',
    }),
    createCylinderMesh(radius * 0.55, radius * 0.55, 0.07, mats.steelDark, {
      rotation: axisRotation('z'),
      radialSegments: 14,
      name: 'bearing-inner',
    }),
    createCylinderMesh(radius * 0.34, radius * 0.34, 0.2, mats.steel, {
      rotation: axisRotation('z'),
      radialSegments: 12,
      position: [0, 0, 0.1],
      name: 'bearing-sleeve',
    }),
  );
  return group;
}

/* ------------------------------------------------------------------ */
/* 传动轴件（轴线 = Z）                                                */
/* ------------------------------------------------------------------ */

export interface UniversalJointOptions {
  radius?: number;
}

/** ユニバーサル・ジョイント（万向节）：两法兰 + 十字轴（转动 = `group.rotation.z`） */
export function createUniversalJoint(
  mats: MaterialSet,
  opts: UniversalJointOptions = {},
): THREE.Group {
  const radius = opts.radius ?? 0.1;
  const group = new THREE.Group();
  group.name = 'universal-joint';
  for (const side of [-1, 1]) {
    group.add(
      createCylinderMesh(radius, radius, 0.05, mats.steelDark, {
        rotation: axisRotation('z'),
        radialSegments: 16,
        position: [0, 0, side * 0.085],
        name: 'flange',
      }),
    );
  }
  group.add(
    createBoxMesh([radius * 1.5, radius * 0.42, 0.05], mats.chrome, { name: 'spider-y' }),
    createBoxMesh([radius * 0.42, radius * 1.5, 0.05], mats.chrome, { name: 'spider-x' }),
  );
  for (const [x, y] of [
    [radius * 0.68, 0],
    [-radius * 0.68, 0],
    [0, radius * 0.68],
    [0, -radius * 0.68],
  ] as [number, number][]) {
    group.add(
      createCylinderMesh(radius * 0.22, radius * 0.22, 0.1, mats.steel, {
        rotation: axisRotation('z'),
        radialSegments: 8,
        position: [x, y, 0],
        name: 'cap',
      }),
    );
  }
  return group;
}

export interface CenterBearingOptions {
  radius?: number;
}

/** センタ・ベアリング（中间支承轴承）：轴承环 + 托架 */
export function createCenterBearing(
  mats: MaterialSet,
  opts: CenterBearingOptions = {},
): THREE.Group {
  const radius = opts.radius ?? 0.1;
  const group = new THREE.Group();
  group.name = 'center-bearing';
  group.add(
    createTorusMesh(radius * 0.72, radius * 0.4, mats.steel, {
      radialSegments: 10,
      tubularSegments: 22,
      name: 'bearing',
    }),
    createCylinderMesh(radius * 0.5, radius * 0.5, 0.14, mats.steelDark, {
      rotation: axisRotation('z'),
      radialSegments: 14,
      name: 'bearing-hub',
    }),
    createBoxMesh([radius * 2.6, 0.05, 0.18], mats.steelDark, {
      position: [0, -radius * 0.95, 0],
      name: 'bracket-base',
    }),
  );
  for (const side of [-1, 1]) {
    group.add(
      createBoxMesh([0.05, radius * 1.1, 0.18], mats.steelDark, {
        position: [side * radius * 1.25, -radius * 0.45, 0],
        name: 'bracket-leg',
      }),
    );
  }
  return group;
}

/* ------------------------------------------------------------------ */
/* 变速器件（轴线 = Z）                                                */
/* ------------------------------------------------------------------ */

export interface SynchronizerOptions {
  radius?: number;
  width?: number;
}

/** シンクロメッシュ（同步器）：滑套 + 花键毂 + 两端同步环（黄铜） */
export function createSynchronizer(
  mats: MaterialSet,
  opts: SynchronizerOptions = {},
): THREE.Group {
  const radius = opts.radius ?? 0.12;
  const width = opts.width ?? 0.16;
  const group = new THREE.Group();
  group.name = 'synchronizer';
  group.add(
    createCylinderMesh(radius, radius, width, mats.steelDark, {
      rotation: axisRotation('z'),
      radialSegments: 18,
      openEnded: true,
      name: 'sleeve',
    }),
    createCylinderMesh(radius * 0.58, radius * 0.58, width * 1.4, mats.steel, {
      rotation: axisRotation('z'),
      radialSegments: 16,
      name: 'hub',
    }),
  );
  for (const side of [-1, 1]) {
    group.add(
      createCylinderMesh(radius * 0.5, radius * 0.72, 0.045, mats.copper, {
        rotation: axisRotation('z'),
        radialSegments: 16,
        position: [0, 0, side * (width * 0.5 + 0.03)],
        name: 'synchro-ring',
      }),
    );
  }
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
    group.add(
      createBoxMesh([0.05, 0.03, width * 0.6], mats.chrome, {
        position: [Math.cos(a) * radius, Math.sin(a) * radius, 0],
        rotation: [0, 0, a],
        name: 'key',
      }),
    );
  }
  return group;
}

export interface ShiftForkOptions {
  halfWidth?: number;
  drop?: number;
  stem?: number;
}

/** シフト・フォーク（换挡叉）：叉脚朝下（−Y），沿 Z 方向拨动滑套 */
export function createShiftFork(mats: MaterialSet, opts: ShiftForkOptions = {}): THREE.Group {
  const halfWidth = opts.halfWidth ?? 0.16;
  const drop = opts.drop ?? 0.16;
  const stem = opts.stem ?? 0.22;
  const group = new THREE.Group();
  group.name = 'shift-fork';
  group.add(
    createBoxMesh([halfWidth * 2 + 0.06, 0.05, 0.07], mats.steel, { name: 'fork-base' }),
    createBoxMesh([0.05, stem, 0.05], mats.steel, {
      position: [0, stem * 0.5, 0],
      name: 'fork-stem',
    }),
  );
  for (const side of [-1, 1]) {
    group.add(
      createBoxMesh([0.045, drop, 0.06], mats.steel, {
        position: [side * halfWidth, -drop * 0.5, 0],
        name: 'fork-prong',
      }),
    );
  }
  return group;
}

/* ------------------------------------------------------------------ */
/* CVT 带轮                                                            */
/* ------------------------------------------------------------------ */

export interface CvtPulleyOptions {
  /** 大端半径（沟幅最窄时的皮带作用半径附近） */
  baseRadius?: number;
  /** 小端半径 */
  innerRadius?: number;
  /** 锥盘轴向厚度 */
  depth?: number;
  minGap?: number;
  maxGap?: number;
  /** 皮带（钢带）宽度，决定皮带在各沟幅下的作用半径 */
  beltWidth?: number;
  material?: THREE.Material;
  name?: string;
}

export interface CvtPulleyHandle {
  group: THREE.Group;
  /** t = 0（沟幅最窄 → 皮带半径大）.. 1（沟幅最宽 → 皮带半径小）；返回皮带作用半径 */
  setGap(t: number): number;
}

/**
 * CVT 锥形带轮（轴线 = Z）：两片锥盘相对移动改变沟幅，返回皮带作用半径。
 * 皮带作用半径按几何自洽关系 r = innerRadius + (beltWidth − 2·沟幅/2) / (2·dz/dr) 计算。
 */
export function createCvtPulley(
  mats: MaterialSet,
  opts: CvtPulleyOptions = {},
): CvtPulleyHandle {
  const baseRadius = opts.baseRadius ?? 0.36;
  const innerRadius = opts.innerRadius ?? 0.03;
  const depth = opts.depth ?? 0.12;
  const minGap = opts.minGap ?? 0.02;
  const maxGap = opts.maxGap ?? 0.12;
  const beltWidth = opts.beltWidth ?? 0.234;
  const material = opts.material ?? mats.steel;
  const slope = depth / (baseRadius - innerRadius); // dz/dr

  const group = new THREE.Group();
  group.name = opts.name ?? 'cvt-pulley';
  // 左锥盘：小端朝 +Z（面向中间）
  const flangeL = createCylinderMesh(innerRadius, baseRadius, depth, material, {
    rotation: axisRotation('z'),
    radialSegments: 24,
    name: 'flange-l',
  });
  // 右锥盘：小端朝 −Z
  const flangeR = createCylinderMesh(baseRadius, innerRadius, depth, material, {
    rotation: axisRotation('z'),
    radialSegments: 24,
    name: 'flange-r',
  });
  const hub = createCylinderMesh(0.055, 0.055, depth * 2 + maxGap + 0.24, mats.steelDark, {
    rotation: axisRotation('z'),
    radialSegments: 12,
    name: 'pulley-hub',
  });
  group.add(flangeL, flangeR, hub);

  const setGap = (t: number): number => {
    const clamped = Math.min(1, Math.max(0, t));
    const gap = minGap + clamped * (maxGap - minGap);
    flangeL.position.z = -(gap * 0.5 + depth * 0.5);
    flangeR.position.z = gap * 0.5 + depth * 0.5;
    const radius = innerRadius + (beltWidth - gap) / (2 * slope);
    return Math.min(baseRadius * 0.97, Math.max(innerRadius * 1.3, radius));
  };
  setGap(0.5);
  return { group, setGap };
}

/* ------------------------------------------------------------------ */
/* 底盘骨架（俯视：车长沿 Z、车宽沿 X）                                 */
/* ------------------------------------------------------------------ */

export interface ChassisOptions {
  length?: number;
  width?: number;
  crossmembers?: number;
}

/** 车架骨架（两根纵梁 + 横梁） */
export function createChassis(mats: MaterialSet, opts: ChassisOptions = {}): THREE.Group {
  const length = opts.length ?? 3.4;
  const width = opts.width ?? 1.5;
  const group = new THREE.Group();
  group.name = 'chassis';
  for (const side of [-1, 1]) {
    group.add(
      createBoxMesh([0.07, 0.06, length], mats.plastic, {
        position: [side * width * 0.5, 0.03, 0],
        name: 'side-rail',
      }),
    );
  }
  const count = opts.crossmembers ?? 3;
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : i / (count - 1) - 0.5;
    group.add(
      createBoxMesh([width, 0.05, 0.07], mats.plastic, {
        position: [0, 0.03, t * length * 0.8],
        name: 'crossmember',
      }),
    );
  }
  return group;
}
