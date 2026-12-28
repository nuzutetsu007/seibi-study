/**
 * 点検・整備（inspect-a 三场景）共享的低多边形车间基础：地台 / 后墙 / 举升机 / 整车外壳。
 * 只做「看得清、可点击」的示意，不追求复杂机构；所有部件材质来自场景的 createMaterials()。
 */
import * as THREE from 'three';
import {
  createBackWall,
  createBoxMesh,
  createCylinderMesh,
  createLamp,
  createPlatform,
  createWheel,
  type LampHandle,
  type MaterialSet,
} from '../../../kit';

export interface WorkshopOptions {
  width?: number;
  depth?: number;
  wallHeight?: number;
}

/** 整备车间地基：地台 + 后墙（墙位于 z = -depth/2 + 0.3） */
export function createWorkshop(mats: MaterialSet, opts: WorkshopOptions = {}): THREE.Group {
  const width = opts.width ?? 9;
  const depth = opts.depth ?? 7;
  const wallHeight = opts.wallHeight ?? 3;
  const group = new THREE.Group();
  group.name = 'workshop';
  group.add(createPlatform({ width, depth, material: mats.floor }));
  const wallZ = -depth / 2 + 0.3;
  group.add(
    createBackWall({
      width,
      height: wallHeight,
      material: mats.plastic,
      position: [0, wallHeight / 2, wallZ],
      name: 'workshop-wall',
    }),
  );
  // 墙脚踢脚板（给低多边形加一条水平线，方便读空间）
  group.add(
    createBoxMesh([width - 0.6, 0.12, 0.08], mats.steelDark, {
      position: [0, 0.06, wallZ + 0.1],
      name: 'skirt',
    }),
  );
  return group;
}

/** 后墙所在的 z 坐标（方便把说明板贴到墙上） */
export function workshopWallZ(opts: WorkshopOptions = {}): number {
  return -(opts.depth ?? 7) / 2 + 0.3;
}

/* ------------------------------------------------------------------ */
/* 整车外壳（低多边形，长轴沿 X，车头在 +X）                             */
/* ------------------------------------------------------------------ */

export interface CarShellOptions {
  bodyColor?: number;
  /** 车头灯是否默认点亮 */
  lightsOn?: boolean;
}

export interface CarShellHandle {
  group: THREE.Group;
  wheels: THREE.Group[];
  /** 前左轮（点检轮胎用） */
  frontLeftWheel: THREE.Group;
  /** 车头灯 group（设置 partId 后可 followPart 标注） */
  headlight: THREE.Group;
  setLights(on: boolean): void;
}

/** 低多边形车：车身 + 车窗 + 保险杠 + 4 个车轮 + 前后灯 */
export function createCarShell(mats: MaterialSet, opts: CarShellOptions = {}): CarShellHandle {
  const group = new THREE.Group();
  group.name = 'car-shell';

  const bodyMat = new THREE.MeshStandardMaterial({
    color: opts.bodyColor ?? 0x2f6f8f,
    metalness: 0.45,
    roughness: 0.5,
  });

  // 车身主体 / 车窗带 / 车顶
  group.add(createBoxMesh([3, 0.5, 1.46], bodyMat, { position: [0, 0.62, 0], name: 'body-lower' }));
  group.add(createBoxMesh([1.5, 0.36, 1.34], mats.glass, { position: [-0.1, 1.06, 0], name: 'glass' }));
  group.add(createBoxMesh([1.42, 0.1, 1.3], bodyMat, { position: [-0.1, 1.28, 0], name: 'roof' }));
  // 前后保险杠
  group.add(createBoxMesh([0.16, 0.24, 1.4], mats.darkMetal, { position: [1.52, 0.5, 0], name: 'bumper-f' }));
  group.add(createBoxMesh([0.16, 0.24, 1.4], mats.darkMetal, { position: [-1.52, 0.5, 0], name: 'bumper-r' }));

  // 车轮
  const wheels: THREE.Group[] = [];
  const wheelPos: [number, number, number][] = [
    [0.95, 0.32, 0.72],
    [0.95, 0.32, -0.72],
    [-0.95, 0.32, 0.72],
    [-0.95, 0.32, -0.72],
  ];
  for (const [x, y, z] of wheelPos) {
    const wheel = createWheel({
      radius: 0.32,
      width: 0.22,
      tireMaterial: mats.rubber,
      rimMaterial: mats.aluminum,
      hubMaterial: mats.steelDark,
    });
    wheel.position.set(x, y, z);
    group.add(wheel);
    wheels.push(wheel);
  }

  // 前灯（暖白）+ 尾灯（红）
  const headlight = createLamp({ color: 0xfff0c0, radius: 0.085, on: opts.lightsOn ?? false });
  headlight.group.position.set(1.56, 0.72, 0.48);
  group.add(headlight.group);
  const headlightR = createLamp({ color: 0xfff0c0, radius: 0.085, on: opts.lightsOn ?? false });
  headlightR.group.position.set(1.56, 0.72, -0.48);
  group.add(headlightR.group);
  const tailL = createLamp({ color: 0xff4d4d, radius: 0.06, on: false });
  tailL.group.position.set(-1.58, 0.72, 0.5);
  group.add(tailL.group);
  const tailR = createLamp({ color: 0xff4d4d, radius: 0.06, on: false });
  tailR.group.position.set(-1.58, 0.72, -0.5);
  group.add(tailR.group);

  const lamps: LampHandle[] = [headlight, headlightR, tailL, tailR];
  const setLights = (on: boolean): void => {
    for (const l of lamps) l.setOn(on);
  };

  return { group, wheels, frontLeftWheel: wheels[0], headlight: headlight.group, setLights };
}

/* ------------------------------------------------------------------ */
/* 双立柱举升机                                                         */
/* ------------------------------------------------------------------ */

export interface LiftOptions {
  postHeight?: number;
  /** 两立柱在 Z 方向的距离（一半） */
  spread?: number;
}

export interface LiftHandle {
  group: THREE.Group;
  /** 托臂高度：0 = 收起，1 = 升到最高（约 0.9 m） */
  setLift(t: number): void;
  /** 当前托臂顶部高度（供车辆同步升降用） */
  liftHeight(): number;
}

const LIFT_TRAVEL = 0.9;

export function createLift(mats: MaterialSet, opts: LiftOptions = {}): LiftHandle {
  const postH = opts.postHeight ?? 2.5;
  const spread = opts.spread ?? 1.12;
  const group = new THREE.Group();
  group.name = 'two-post-lift';

  for (const sz of [-1, 1]) {
    group.add(
      createBoxMesh([0.24, postH, 0.2], mats.steelDark, {
        position: [0, postH / 2, sz * spread],
        name: 'lift-post',
      }),
    );
    group.add(
      createBoxMesh([0.5, 0.12, 0.5], mats.darkMetal, {
        position: [0, 0.06, sz * spread],
        name: 'lift-post-base',
      }),
    );
  }
  group.add(
    createBoxMesh([0.3, 0.16, spread * 2 + 0.2], mats.steelDark, {
      position: [0, postH, 0],
      name: 'lift-top-beam',
    }),
  );

  // 滑台 + 4 条托臂（随升降移动）
  const carriage = new THREE.Group();
  carriage.name = 'lift-carriage';
  carriage.add(createBoxMesh([0.34, 0.24, spread * 2 - 0.12], mats.steel, { name: 'lift-crossbar' }));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      carriage.add(
        createBoxMesh([1.0, 0.1, 0.16], mats.steel, {
          position: [sx * 0.55, 0.16, sz * 0.5],
          name: 'lift-arm',
        }),
      );
    }
  }
  group.add(carriage);

  const setLift = (t: number): void => {
    const clamped = Math.min(1, Math.max(0, t));
    carriage.position.y = 0.12 + clamped * LIFT_TRAVEL;
  };
  setLift(0);

  return {
    group,
    setLift,
    liftHeight: (): number => carriage.position.y - 0.12,
  };
}

/** 举升最大行程（车辆同步升降的系数参考） */
export const liftTravel = LIFT_TRAVEL;

/** 小工具：三角示意牌 / 支撑块等静态障碍物（车间角落的点缀） */
export function createWorkshopProps(mats: MaterialSet): THREE.Group {
  const group = new THREE.Group();
  group.name = 'workshop-props';
  // 靠墙的零件架 / 油桶
  group.add(
    createCylinderMesh(0.24, 0.24, 0.7, mats.steelDark, {
      position: [-4.0, 0.35, -1.6],
      radialSegments: 16,
      name: 'drum-props',
    }),
  );
  group.add(createBoxMesh([0.9, 0.06, 0.5], mats.bench, { position: [3.9, 0.9, -1.9], name: 'shelf-top' }));
  for (const sx of [-1, 1]) {
    group.add(
      createBoxMesh([0.07, 0.9, 0.07], mats.darkMetal, {
        position: [3.9 + sx * 0.36, 0.45, -1.9],
        name: 'shelf-leg',
      }),
    );
  }
  return group;
}
