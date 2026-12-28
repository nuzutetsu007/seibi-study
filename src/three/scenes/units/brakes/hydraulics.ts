/**
 * 液压制动基础零件（主缸剖面 / 轮缸 / 制动管路 / 放气螺钉 / 储液罐）。
 * 全部为低面数程序化几何；剖开部分用 mats.glass / mats.cutaway。
 */
import * as THREE from 'three';
import {
  createBoxMesh,
  createContainer,
  createCylinderMesh,
  createGlowMaterial,
  createPipe,
  PALETTE,
  type FlowHandle,
  type MaterialSet,
  type Vec3Tuple,
} from '../../../kit';

/* ------------------------------------------------------------------ */
/* 主缸剖面                                                            */
/* ------------------------------------------------------------------ */

export interface MasterCylinderOptions {
  /** 缸筒长度（沿 X） */
  length?: number;
  /** 缸筒半径 */
  radius?: number;
}

export interface MasterCylinderHandle {
  group: THREE.Group;
  piston: THREE.Mesh;
  /** 缸内制动液柱（随活塞位移改变长度） */
  fluid: THREE.Mesh;
  /** t = 0..1（活塞行程） */
  setStroke(t: number): void;
}

export function createMasterCylinder(
  mats: MaterialSet,
  opts: MasterCylinderOptions = {},
): MasterCylinderHandle {
  const length = opts.length ?? 0.52;
  const radius = opts.radius ?? 0.14;
  const half = length / 2;

  const group = new THREE.Group();
  group.name = 'master-cylinder';

  // 缸筒（半透明剖面）
  group.add(
    createCylinderMesh(radius, radius, length, mats.glass, {
      rotation: [0, 0, Math.PI / 2],
      radialSegments: 20,
      openEnded: true,
      name: 'bore',
    }),
  );
  // 前后端盖
  group.add(
    createCylinderMesh(radius * 1.1, radius * 1.1, 0.045, mats.castIron, {
      position: [half + 0.02, 0, 0],
      rotation: [0, 0, Math.PI / 2],
      radialSegments: 20,
      name: 'front-cap',
    }),
  );
  group.add(
    createCylinderMesh(radius * 1.1, radius * 1.1, 0.05, mats.castIron, {
      position: [-half - 0.02, 0, 0],
      rotation: [0, 0, Math.PI / 2],
      radialSegments: 20,
      name: 'rear-cap',
    }),
  );
  // 储液罐接口 + 出油口
  group.add(
    createBoxMesh([0.13, 0.1, 0.13], mats.steelDark, {
      position: [0, radius + 0.05, 0],
      name: 'reservoir-port',
    }),
  );
  group.add(
    createCylinderMesh(0.036, 0.036, 0.12, mats.steelDark, {
      position: [half - 0.05, radius + 0.04, 0],
      radialSegments: 10,
      name: 'outlet',
    }),
  );

  // 活塞
  const piston = createCylinderMesh(radius * 0.8, radius * 0.8, 0.1, mats.chrome, {
    position: [-half + 0.11, 0, 0],
    rotation: [0, 0, Math.PI / 2],
    radialSegments: 16,
    name: 'piston',
  });
  group.add(piston);

  // 缸内制动液（发光琥珀），几何沿 +Y 由 0 延伸到 1，再旋转到 +X
  const fluidMat = createGlowMaterial(PALETTE.oil, 0.5, { opacity: 0.85, transparent: true });
  const fluid = createCylinderMesh(radius * 0.86, radius * 0.86, 1, fluidMat, {
    rotation: [0, 0, -Math.PI / 2],
    radialSegments: 16,
    name: 'fluid',
  });
  fluid.geometry.translate(0, 0.5, 0);
  group.add(fluid);

  const pistonBaseX = -half + 0.11;
  const fluidEndX = half - 0.03;
  const setStroke = (t: number): void => {
    const v = Math.min(1, Math.max(0, Number.isFinite(t) ? t : 0));
    const px = pistonBaseX + v * 0.09;
    piston.position.x = px;
    const startX = px + 0.055;
    fluid.position.x = startX;
    fluid.scale.y = Math.max(0.02, fluidEndX - startX);
  };
  setStroke(0);

  return { group, piston, fluid, setStroke };
}

/* ------------------------------------------------------------------ */
/* 轮缸（沿 X 向两侧推出活塞）                                          */
/* ------------------------------------------------------------------ */

export interface WheelCylinderOptions {
  /** 活塞半径 */
  radius?: number;
  /** 缸体长度 */
  length?: number;
}

export interface WheelCylinderHandle {
  group: THREE.Group;
  /** t = 0..1（活塞推出量） */
  setExpand(t: number): void;
}

export function createWheelCylinder(
  mats: MaterialSet,
  opts: WheelCylinderOptions = {},
): WheelCylinderHandle {
  const r = opts.radius ?? 0.075;
  const length = opts.length ?? 0.22;
  const half = length / 2;

  const group = new THREE.Group();
  group.name = 'wheel-cylinder';
  group.add(
    createCylinderMesh(r * 1.5, r * 1.5, length, mats.steelDark, {
      rotation: [0, 0, Math.PI / 2],
      radialSegments: 16,
      name: 'body',
    }),
  );
  // 进出油口
  group.add(
    createCylinderMesh(r * 0.45, r * 0.45, 0.09, mats.steelDark, {
      position: [0, r * 1.7, 0],
      radialSegments: 10,
      name: 'port',
    }),
  );
  const pistonA = createCylinderMesh(r, r, 0.09, mats.chrome, {
    position: [-(half + 0.04), 0, 0],
    rotation: [0, 0, Math.PI / 2],
    radialSegments: 14,
    name: 'piston-a',
  });
  const pistonB = createCylinderMesh(r, r, 0.09, mats.chrome, {
    position: [half + 0.04, 0, 0],
    rotation: [0, 0, Math.PI / 2],
    radialSegments: 14,
    name: 'piston-b',
  });
  group.add(pistonA, pistonB);

  const setExpand = (t: number): void => {
    const v = Math.min(1, Math.max(0, Number.isFinite(t) ? t : 0));
    pistonA.position.x = -(half + 0.04) - v * 0.05;
    pistonB.position.x = half + 0.04 + v * 0.05;
  };
  setExpand(0);

  return { group, setExpand };
}

/* ------------------------------------------------------------------ */
/* 制动管路（带发光流动粒子）                                           */
/* ------------------------------------------------------------------ */

export interface BrakeLineOptions {
  points: Vec3Tuple[];
  radius?: number;
  color?: number;
  count?: number;
  size?: number;
  speed?: number;
  material?: THREE.Material;
  closed?: boolean;
  /** 管长度分段（默认 32；短管用 20–24 省面数） */
  segments?: number;
  name?: string;
}

export interface BrakeLineHandle {
  group: THREE.Group;
  tube: THREE.Mesh;
  flow: FlowHandle | null;
}

export function createBrakeLine(mats: MaterialSet, opts: BrakeLineOptions): BrakeLineHandle {
  const pipe = createPipe({
    points: opts.points,
    radius: opts.radius ?? 0.028,
    material: opts.material ?? mats.steelDark,
    closed: opts.closed ?? false,
    tubularSegments: opts.segments ?? 32,
    radialSegments: 6,
    name: opts.name ?? 'brake-line',
    flow: {
      color: opts.color ?? PALETTE.oil,
      count: opts.count ?? 12,
      size: opts.size ?? 0.05,
      speed: opts.speed ?? 0.22,
      opacity: 0.9,
    },
  });
  return { group: pipe.group, tube: pipe.tube, flow: pipe.flow };
}

/* ------------------------------------------------------------------ */
/* 放气螺钉（制动钳 / 轮缸上的エア抜きブリーダ）                         */
/* ------------------------------------------------------------------ */

export interface BleederHandle {
  group: THREE.Group;
  screw: THREE.Mesh;
  /** 放气软管（可选） */
  hose: THREE.Mesh | null;
}

export function createBleederScrew(
  mats: MaterialSet,
  opts: { hosePoints?: Vec3Tuple[]; hoseRadius?: number } = {},
): BleederHandle {
  const group = new THREE.Group();
  group.name = 'bleeder';
  // 六角螺母
  group.add(
    createCylinderMesh(0.042, 0.042, 0.032, mats.steelDark, {
      position: [0, 0.016, 0],
      radialSegments: 6,
      name: 'hex',
    }),
  );
  // 螺杆
  const screw = createCylinderMesh(0.016, 0.016, 0.1, mats.chrome, {
    position: [0, 0.072, 0],
    radialSegments: 10,
    name: 'screw',
  });
  group.add(screw);

  let hose: THREE.Mesh | null = null;
  if (opts.hosePoints && opts.hosePoints.length > 1) {
    hose = createPipe({
      points: opts.hosePoints,
      radius: opts.hoseRadius ?? 0.012,
      material: mats.rubber,
      tubularSegments: 20,
      radialSegments: 6,
      name: 'bleed-hose',
    }).tube;
    group.add(hose);
  }
  return { group, screw, hose };
}

/* ------------------------------------------------------------------ */
/* 储液罐（リザーバ・タンク）                                            */
/* ------------------------------------------------------------------ */

export interface ReservoirOptions {
  shape?: 'tank' | 'bottle';
  width?: number;
  depth?: number;
  height?: number;
  radius?: number;
  level?: number;
  name?: string;
}

export interface ReservoirHandle {
  group: THREE.Group;
  shell: THREE.Group;
  setLevel(level: number): void;
}

export function createReservoirTank(
  mats: MaterialSet,
  opts: ReservoirOptions = {},
): ReservoirHandle {
  const shape = opts.shape ?? 'tank';
  const container = createContainer({
    shape,
    width: opts.width ?? 0.34,
    depth: opts.depth ?? 0.22,
    height: opts.height ?? 0.24,
    radius: opts.radius ?? 0.16,
    shellMaterial: mats.glass,
    liquidColor: PALETTE.oil,
    level: opts.level ?? 0.7,
    name: opts.name ?? 'reservoir-tank',
  });
  return { group: container.group, shell: container.group, setLevel: container.setLevel };
}
