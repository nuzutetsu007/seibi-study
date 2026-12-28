/**
 * chassis-a 共享低多边形基础件（车体 / 轮 / 标签锚点）。
 *
 * 本文件在 `units/chassis-a/` 子目录里，不会被 `registry.ts` 的 `import.meta.glob('./units/*.ts')`
 * 或 `scripts/validate-content.ts` 当成单元场景（它们只看 `units/` 直属的 *.ts）。
 *
 * 约定：
 *  - 只用 three + kit 里的程序化几何，不引入依赖、不加载外部资源。
 *  - 每个函数只搭几何，材质由调用方（场景自己的 `createMaterials()`）传入，便于场景统一 dispose。
 *  - 不写标签避让（ThreeViewport 自动处理）；锚点用 `createAnchorGroup` 提供的空 Object3D。
 */
import * as THREE from 'three';
import {
  createBoxMesh,
  createCylinderMesh,
  createSphereMesh,
  createSpring,
  createTubeMesh,
  createWheel,
  type Vec3Tuple,
} from '../../../kit';

export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/* ------------------------------------------------------------------ */
/* 标签锚点                                                            */
/* ------------------------------------------------------------------ */

/** followPart 用的标签锚点：空 Object3D（没有网格，不参与拾取 / 高亮） */
export function createAnchor(partId: string, position: Vec3Tuple): THREE.Object3D {
  const anchor = new THREE.Object3D();
  anchor.name = `anchor-${partId}`;
  anchor.position.set(position[0], position[1], position[2]);
  anchor.userData.partId = partId;
  return anchor;
}

/**
 * 锚点容器：请把返回的 Group **最先** add 进装配组，
 * 这样 `partAnchors.get(id)[0]` 是锚点而不是网格（标签锚点位置可控）。
 */
export function createAnchorGroup(entries: [string, Vec3Tuple][]): THREE.Group {
  const group = new THREE.Group();
  group.name = 'anchors';
  for (const [id, pos] of entries) group.add(createAnchor(id, pos));
  return group;
}

/* ------------------------------------------------------------------ */
/* 车体 / 车架                                                         */
/* ------------------------------------------------------------------ */

export interface LadderFrameOptions {
  /** 车架全长（X 方向） */
  length?: number;
  /** 左右纵梁中心距（Z 方向） */
  width?: number;
  material: THREE.Material;
  crossMaterial?: THREE.Material;
  crossCount?: number;
}

export interface LadderFrameHandle {
  group: THREE.Group;
  /** 左右の長い梁（サイドメンバ） */
  sideMembers: THREE.Mesh[];
  /** それを横につなぐ梁（クロスメンバ） */
  crossMembers: THREE.Mesh[];
}

/**
 * はしご型フレーム：左右のサイドメンバ + クロスメンバ。
 * 原点はフレーム中心、y = 0 がフレーム下面。
 */
export function createLadderFrame(opts: LadderFrameOptions): LadderFrameHandle {
  const length = opts.length ?? 2.34;
  const width = opts.width ?? 0.66;
  const crossCount = Math.max(2, opts.crossCount ?? 4);
  const crossMat = opts.crossMaterial ?? opts.material;
  const group = new THREE.Group();
  group.name = 'ladder-frame';

  const sideMembers: THREE.Mesh[] = [];
  for (const sz of [-1, 1]) {
    const member = createBoxMesh([length, 0.12, 0.07], opts.material, {
      position: [0, 0.06, sz * (width / 2)],
      name: 'side-member',
    });
    sideMembers.push(member);
    group.add(member);
  }

  const crossMembers: THREE.Mesh[] = [];
  for (let i = 0; i < crossCount; i++) {
    const t = crossCount === 1 ? 0.5 : i / (crossCount - 1);
    const x = lerp(-(length / 2 - 0.24), length / 2 - 0.24, t);
    const member = createBoxMesh([0.10, 0.10, width], crossMat, {
      position: [x, 0.06, 0],
      name: 'cross-member',
    });
    crossMembers.push(member);
    group.add(member);
  }

  return { group, sideMembers, crossMembers };
}

export interface TruckBodyOptions {
  /** ボデー幅（Z 方向） */
  width?: number;
  material: THREE.Material;
  /** 荷台のあおり等の色違い材 */
  trimMaterial?: THREE.Material;
  glassMaterial?: THREE.Material;
}

export interface TruckBodyHandle {
  group: THREE.Group;
  cab: THREE.Mesh;
  bed: THREE.Mesh;
  /** 分解（createExplode）に登録すると楽な子オブジェクト一覧 */
  parts: THREE.Object3D[];
}

/**
 * フレームの上に載せる商用車のボデー（キャブ + 荷台）。
 * 原点はボデー下面（= フレーム上面）、X が車長方向。
 */
export function createTruckBody(opts: TruckBodyOptions): TruckBodyHandle {
  const width = opts.width ?? 0.86;
  const trim = opts.trimMaterial ?? opts.material;
  const group = new THREE.Group();
  group.name = 'truck-body';
  const parts: THREE.Object3D[] = [];

  const cab = createBoxMesh([0.80, 0.62, width], opts.material, {
    position: [-0.62, 0.31, 0],
    name: 'cab',
  });
  const bed = createBoxMesh([1.26, 0.10, width], opts.material, {
    position: [0.52, 0.05, 0],
    name: 'bed',
  });
  group.add(cab, bed);
  parts.push(cab, bed);

  // 荷台のあおり（左右 + 後部）
  for (const sz of [-1, 1]) {
    const board = createBoxMesh([1.26, 0.20, 0.04], trim, {
      position: [0.52, 0.20, sz * (width / 2)],
      name: 'bed-board',
    });
    group.add(board);
    parts.push(board);
  }
  const tail = createBoxMesh([0.04, 0.20, width], trim, {
    position: [1.15, 0.20, 0],
    name: 'bed-tail',
  });
  group.add(tail);
  parts.push(tail);

  if (opts.glassMaterial) {
    const windshield = createBoxMesh([0.03, 0.26, width * 0.76], opts.glassMaterial, {
      position: [-1.02, 0.40, 0],
      name: 'windshield',
    });
    group.add(windshield);
    parts.push(windshield);
    for (const sz of [-1, 1]) {
      const sideWindow = createBoxMesh([0.34, 0.24, 0.02], opts.glassMaterial, {
        position: [-0.66, 0.40, sz * (width / 2 + 0.005)],
        name: 'side-window',
      });
      group.add(sideWindow);
      parts.push(sideWindow);
    }
  }

  return { group, cab, bed, parts };
}

export interface MonocoqueShellOptions {
  material: THREE.Material;
  /** ピラー・バンパなど色違い材（省略時は material） */
  trimMaterial?: THREE.Material;
  cabinLength?: number;
  frontLength?: number;
  rearLength?: number;
  width?: number;
}

export interface MonocoqueShellHandle {
  group: THREE.Group;
  /** 前方の潰れる部分（原点がキャビン側の付け根。scale.x で潰す） */
  front: THREE.Group;
  /** 後方の潰れる部分（同上） */
  rear: THREE.Group;
  roof: THREE.Mesh;
  sidePanels: THREE.Group[];
  floor: THREE.Mesh;
  parts: THREE.Object3D[];
}

/**
 * モノコック・ボデー：別のフレームを持たず、ボデー自体が骨格の役割をする。
 * 原点はボデー中心・地面 y = 0。床面（フロア）で骨格をつなぎ、前後の部分は個別に潰せる。
 */
export function createMonocoqueShell(opts: MonocoqueShellOptions): MonocoqueShellHandle {
  const width = opts.width ?? 0.82;
  const cabinLength = opts.cabinLength ?? 1.24;
  const frontLength = opts.frontLength ?? 0.66;
  const rearLength = opts.rearLength ?? 0.54;
  const half = cabinLength / 2;
  const group = new THREE.Group();
  group.name = 'monocoque-shell';
  const parts: THREE.Object3D[] = [];

  // フロア（床板）: 骨格の底
  const floor = createBoxMesh([cabinLength, 0.09, width], opts.material, {
    position: [0, 0.30, 0],
    name: 'floor',
  });
  group.add(floor);
  parts.push(floor);

  // サイド・ボデー（ロア / アッパのレール + ピラー）左右
  const sidePanels: THREE.Group[] = [];
  for (const sz of [-1, 1]) {
    const side = new THREE.Group();
    side.name = 'side-body';
    side.position.set(0, 0, sz * (width / 2));
    const lowerRail = createBoxMesh([cabinLength, 0.24, 0.05], opts.material, {
      position: [0, 0.46, 0],
      name: 'side-lower-rail',
    });
    const upperRail = createBoxMesh([cabinLength, 0.10, 0.05], opts.material, {
      position: [0, 0.71, 0],
      name: 'side-upper-rail',
    });
    side.add(lowerRail, upperRail);
    const pillarMat = opts.trimMaterial ?? opts.material;
    for (const px of [-0.55, 0, 0.55]) {
      const pillar = createBoxMesh([0.07, 0.42, 0.06], pillarMat, {
        position: [px, 0.55, 0],
        name: 'pillar',
      });
      side.add(pillar);
    }
    sidePanels.push(side);
    group.add(side);
    parts.push(side);
  }

  // ルーフ
  const roof = createBoxMesh([cabinLength * 0.94, 0.07, width], opts.material, {
    position: [0, 0.795, 0],
    name: 'roof',
  });
  group.add(roof);
  parts.push(roof);

  // フロント・ボデー（エンジンルーム）＝ 衝突で潰れる部分
  const front = new THREE.Group();
  front.name = 'front-body';
  front.position.set(-half, 0, 0);
  const engineRoom = createBoxMesh([frontLength, 0.36, width * 0.92], opts.material, {
    position: [-frontLength / 2, 0.44, 0],
    name: 'front-body-panel',
  });
  const frontBumper = createBoxMesh([0.10, 0.14, width], opts.trimMaterial ?? opts.material, {
    position: [-(frontLength + 0.05), 0.40, 0],
    name: 'front-bumper',
  });
  front.add(engineRoom, frontBumper);
  group.add(front);
  parts.push(front);

  // リア・ボデー（トランク）＝ 衝突で潰れる部分
  const rear = new THREE.Group();
  rear.name = 'rear-body';
  rear.position.set(half, 0, 0);
  const trunk = createBoxMesh([rearLength, 0.34, width * 0.92], opts.material, {
    position: [rearLength / 2, 0.43, 0],
    name: 'rear-body-panel',
  });
  const rearBumper = createBoxMesh([0.10, 0.14, width], opts.trimMaterial ?? opts.material, {
    position: [rearLength + 0.05, 0.40, 0],
    name: 'rear-bumper',
  });
  rear.add(trunk, rearBumper);
  group.add(rear);
  parts.push(rear);

  return { group, front, rear, roof, sidePanels, floor, parts };
}

/** 前後の潰れ具合（k: 0 = 無傷, 1 = 最大）を当てる */
export function applyCrush(shell: MonocoqueShellHandle, k: number): void {
  const t = clamp(k, 0, 1);
  const sx = 1 - 0.55 * t;
  const sy = 1 - 0.16 * t;
  const sz = 1 - 0.05 * t;
  shell.front.scale.set(sx, sy, sz);
  shell.rear.scale.set(sx * 0.85 + 0.15, sy, sz);
}

/* ------------------------------------------------------------------ */
/* 车轮                                                                */
/* ------------------------------------------------------------------ */

export interface WheelSetOptions {
  radius?: number;
  width?: number;
  xFront: number;
  xRear: number;
  /** 半トレッド（z = ±halfTrack） */
  halfTrack?: number;
  tireMaterial?: THREE.Material;
  rimMaterial?: THREE.Material;
  hubMaterial?: THREE.Material;
}

export interface WheelSetHandle {
  group: THREE.Group;
  wheels: THREE.Group[];
}

/** 4 輪（フロント / リヤ × 左右）。タイヤは地面 y = 0 に接する（中心 y = radius）。 */
export function createWheelSet(opts: WheelSetOptions): WheelSetHandle {
  const radius = opts.radius ?? 0.30;
  const width = opts.width ?? 0.18;
  const halfTrack = opts.halfTrack ?? 0.43;
  const group = new THREE.Group();
  group.name = 'wheels';
  const wheels: THREE.Group[] = [];
  for (const x of [opts.xFront, opts.xRear]) {
    for (const sz of [-1, 1]) {
      const wheel = createWheel({
        radius,
        width,
        tireMaterial: opts.tireMaterial,
        rimMaterial: opts.rimMaterial,
        hubMaterial: opts.hubMaterial,
        axis: 'z',
        name: 'wheel',
      });
      wheel.position.set(x, radius, sz * halfTrack);
      group.add(wheel);
      wheels.push(wheel);
    }
  }
  return { group, wheels };
}

/* ------------------------------------------------------------------ */
/* 悬架基础件                                                          */
/* ------------------------------------------------------------------ */

export interface CoilOverOptions {
  springMaterial: THREE.Material;
  damperMaterial: THREE.Material;
  /** コイル・スプリング半径 */
  radius?: number;
  turns?: number;
  /** 上端（ボデー側取付点）の高さ（ローカル Y） */
  topY: number;
  /** 無負荷時のばね長 */
  restLength: number;
}

export interface CoilOverHandle {
  group: THREE.Group;
  /** コイル・スプリング（= ばね） */
  spring: THREE.Mesh;
  /** ショック・アブソーバのシリンダ（上端固定） */
  tube: THREE.Mesh;
  /** ピストン・ロッド（下端が車輪側と一緒に上下する） */
  rod: THREE.Mesh;
  /** 上端を固定したまま下端を bottomY に合わせる（ばねが縮む / 伸びる） */
  setSpan(bottomY: number): void;
}

/**
 * ストラット式の「ばね + ショック・アブソーバ」一体ユニット（軸は Y、上端固定）。
 * ばねとショック・アブソーバは別の部品（別メッシュ）として作る。
 */
export function createCoilOver(opts: CoilOverOptions): CoilOverHandle {
  const radius = opts.radius ?? 0.10;
  const turns = opts.turns ?? 6;
  const restLength = opts.restLength;
  const topY = opts.topY;
  const group = new THREE.Group();
  group.name = 'coil-over';

  const spring = createSpring({
    radius,
    length: restLength,
    turns,
    wireRadius: radius * 0.17,
    segmentsPerTurn: 16,
    material: opts.springMaterial,
    name: 'coil-spring',
  });
  const tubeLen = Math.min(0.30, restLength * 0.6);
  const tube = createCylinderMesh(0.042, 0.042, tubeLen, opts.damperMaterial, {
    radialSegments: 12,
    name: 'damper-tube',
  });
  tube.position.y = topY - tubeLen / 2;
  const rod = createCylinderMesh(0.026, 0.026, 1, opts.damperMaterial, {
    radialSegments: 10,
    name: 'damper-rod',
  });
  group.add(spring, tube, rod);

  const rodTop = topY - 0.10;
  const setSpan = (bottomY: number): void => {
    const bottom = clamp(bottomY, topY - restLength * 1.35, topY - restLength * 0.5);
    const len = topY - bottom;
    spring.scale.y = len / restLength;
    spring.position.y = (topY + bottom) / 2;
    rod.scale.y = Math.max(0.02, rodTop - bottom);
    rod.position.y = (rodTop + bottom) / 2;
  };
  setSpan(topY - restLength);
  return { group, spring, tube, rod, setSpan };
}

/* -------------------------- ストラット式 1 コーナー -------------------------- */

/** ロア・アームの内側ピボット（高さ / z オフセット） */
export const STRUT_PIVOT_Y = 0.28;
export const STRUT_PIVOT_Z = 0.16;
/** ピボットから車輪中心までのアーム長（z 方向の水平距離） */
export const STRUT_ARM_DZ = 0.44;
/** ばね受けの位置（ピボットからの z 距離）と高さオフセット */
export const STRUT_SEAT_Z = 0.34;
export const STRUT_SEAT_DY = 0.16;
/** ばね上端（ボデー側）の高さ */
export const STRUT_TOP_Y = 0.98;
/** 無負荷時の車輪中心高さ */
export const WHEEL_REST_Y = 0.30;

export interface StrutCornerOptions {
  /** +1 / -1：z 方向のどちら側か */
  side: 1 | -1;
  wheelRadius?: number;
  wheelWidth?: number;
  springMaterial: THREE.Material;
  damperMaterial: THREE.Material;
  armMaterial: THREE.Material;
  mountMaterial?: THREE.Material;
  tireMaterial?: THREE.Material;
  rimMaterial?: THREE.Material;
}

export interface StrutCornerHandle {
  group: THREE.Group;
  /** ロア・アーム（ピボットで回転する） */
  arm: THREE.Group;
  wheel: THREE.Group;
  coilOver: CoilOverHandle;
  mount: THREE.Mesh;
  /** delta: 車輪中心の上下移動量（+ = 圧縮 / バンプ、− = 伸び / リバウンド） */
  setTravel(delta: number): void;
}

/**
 * ストラット式（独立懸架）の 1 コーナー：ホイール + ロア・アーム + コイル・スプリング +
 * ショック・アブソーバ + アッパ・マウント。左右で別々に動かせる。
 */
export function createStrutCorner(opts: StrutCornerOptions): StrutCornerHandle {
  const side = opts.side;
  const wheelRadius = opts.wheelRadius ?? WHEEL_REST_Y;
  const wheelWidth = opts.wheelWidth ?? 0.18;
  const group = new THREE.Group();
  group.name = `strut-corner-${side > 0 ? 'right' : 'left'}`;

  // ロア・アーム（ピボット基点）
  const arm = new THREE.Group();
  arm.name = 'lower-arm';
  arm.position.set(0, STRUT_PIVOT_Y, side * STRUT_PIVOT_Z);
  const armDz = side * STRUT_ARM_DZ;
  const armBeam = createBoxMesh([0.09, 0.05, STRUT_ARM_DZ], opts.armMaterial, {
    position: [0, 0, armDz / 2],
    name: 'lower-arm-beam',
  });
  const knuckle = createBoxMesh([0.10, 0.24, 0.07], opts.armMaterial, {
    position: [0, 0.02, armDz * 0.98],
    name: 'knuckle',
  });
  arm.add(armBeam, knuckle);
  group.add(arm);

  // ホイール（位置は setTravel で毎フレーム更新）
  const wheel = createWheel({
    radius: wheelRadius,
    width: wheelWidth,
    tireMaterial: opts.tireMaterial,
    rimMaterial: opts.rimMaterial,
    axis: 'z',
    name: 'wheel',
  });
  wheel.position.set(0, WHEEL_REST_Y, side * (STRUT_PIVOT_Z + STRUT_ARM_DZ));
  group.add(wheel);

  // アッパ・マウント（ボデー側取付点）
  const mount = createBoxMesh([0.20, 0.05, 0.24], opts.mountMaterial ?? opts.armMaterial, {
    position: [0, STRUT_TOP_Y - 0.02, side * (STRUT_PIVOT_Z + STRUT_SEAT_Z)],
    name: 'upper-mount',
  });
  group.add(mount);

  // ばね + ショック・アブソーバ（上端はアッパ・マウントで固定）
  const restAlpha = Math.asin(clamp(-(WHEEL_REST_Y - STRUT_PIVOT_Y) / armDz, -1, 1));
  const restSeatY =
    STRUT_PIVOT_Y - side * STRUT_SEAT_Z * Math.sin(restAlpha) + STRUT_SEAT_DY;
  const restLength = STRUT_TOP_Y - restSeatY;
  const coilOver = createCoilOver({
    springMaterial: opts.springMaterial,
    damperMaterial: opts.damperMaterial,
    topY: STRUT_TOP_Y,
    restLength,
  });
  coilOver.group.position.z = side * (STRUT_PIVOT_Z + STRUT_SEAT_Z);
  group.add(coilOver.group);

  const setTravel = (delta: number): void => {
    const dy = WHEEL_REST_Y + delta - STRUT_PIVOT_Y;
    const alpha = Math.asin(clamp(-dy / armDz, -1, 1));
    arm.rotation.x = alpha;
    const yw = STRUT_PIVOT_Y - armDz * Math.sin(alpha);
    const zw = side * STRUT_PIVOT_Z + armDz * Math.cos(alpha);
    wheel.position.set(0, yw, zw);
    const seatY = STRUT_PIVOT_Y - side * STRUT_SEAT_Z * Math.sin(alpha) + STRUT_SEAT_DY;
    coilOver.setSpan(seatY);
  };
  setTravel(0);

  return { group, arm, wheel, coilOver, mount, setTravel };
}

/* ----------------------- リーフ・スプリング（板ばね） ----------------------- */

export interface LeafSpringOptions {
  material: THREE.Material;
  /** メインリーフの長さ（X 方向） */
  length?: number;
  /** 重ねる板の枚数 */
  layers?: number;
  /** 板の幅（Z 方向） */
  width?: number;
}

/**
 * リーフ・スプリング（板ばね）の低ポリ表現：弧状の板を重ねる。
 * 原点は板束の中心、X が車長方向、中央が低く両端が高い弧。
 */
export function createLeafSpring(opts: LeafSpringOptions): THREE.Group {
  const length = opts.length ?? 0.72;
  const layers = Math.max(1, opts.layers ?? 3);
  const width = opts.width ?? 0.10;
  const group = new THREE.Group();
  group.name = 'leaf-spring';

  for (let i = 0; i < layers; i++) {
    const leafLen = length * (1 - i * 0.17);
    const arch = 0.10 * (1 - i * 0.12);
    const half = leafLen / 2;
    const cy = -i * 0.045;
    const pts: Vec3Tuple[] = [
      [-half, arch + cy, 0],
      [-half * 0.5, arch * 0.35 + cy, 0],
      [0, cy, 0],
      [half * 0.5, arch * 0.35 + cy, 0],
      [half, arch + cy, 0],
    ];
    const leaf = createTubeMesh(pts, 0.024, opts.material, {
      tubularSegments: 18,
      radialSegments: 8,
      name: `leaf-${i}`,
    });
    leaf.scale.z = width / 0.048;
    group.add(leaf);
  }
  return group;
}

export interface LeafAxleOptions {
  axleMaterial: THREE.Material;
  springMaterial: THREE.Material;
  wheelRadius?: number;
  wheelWidth?: number;
  halfTrack?: number;
  tireMaterial?: THREE.Material;
  rimMaterial?: THREE.Material;
}

export interface LeafAxleHandle {
  group: THREE.Group;
  wheels: THREE.Group[];
  axleBeam: THREE.Mesh;
  diff: THREE.Mesh;
  leafPacks: THREE.Group[];
  /** delta: 車軸と左右の車輪が一緒に上下する（車軸懸架） */
  setTravel(delta: number): void;
}

/**
 * 車軸懸架のリヤ・アクスル：左右の車輪 + 車軸 + デフ + リーフ・スプリング。
 * 車軸でつながっているので、左右の車輪は必ず一緒に動く。
 */
export function createLeafAxle(opts: LeafAxleOptions): LeafAxleHandle {
  const wheelRadius = opts.wheelRadius ?? WHEEL_REST_Y;
  const wheelWidth = opts.wheelWidth ?? 0.18;
  const halfTrack = opts.halfTrack ?? 0.60;
  const group = new THREE.Group();
  group.name = 'leaf-axle';

  const wheels: THREE.Group[] = [];
  for (const sz of [-1, 1]) {
    const wheel = createWheel({
      radius: wheelRadius,
      width: wheelWidth,
      tireMaterial: opts.tireMaterial,
      rimMaterial: opts.rimMaterial,
      axis: 'z',
      name: 'wheel',
    });
    wheel.position.set(0, wheelRadius, sz * halfTrack);
    group.add(wheel);
    wheels.push(wheel);
  }

  const axleBeam = createCylinderMesh(0.055, 0.055, halfTrack * 1.7, opts.axleMaterial, {
    rotation: [Math.PI / 2, 0, 0],
    radialSegments: 12,
    position: [0, wheelRadius, 0],
    name: 'axle-beam',
  });
  const diff = createSphereMesh(0.115, opts.axleMaterial, {
    segments: 10,
    position: [0, wheelRadius, 0],
    name: 'differential',
  });
  group.add(axleBeam, diff);

  const leafPacks: THREE.Group[] = [];
  const packY = wheelRadius + 0.10;
  for (const sz of [-1, 1]) {
    const pack = createLeafSpring({ material: opts.springMaterial, length: 0.72, layers: 3 });
    pack.position.set(0, packY, sz * 0.34);
    group.add(pack);
    leafPacks.push(pack);
  }

  const setTravel = (delta: number): void => {
    group.position.y = delta;
    const flex = clamp(1 - delta * 2.6, 0.55, 1.45);
    for (const pack of leafPacks) pack.scale.y = flex;
  };
  setTravel(0);

  return { group, wheels, axleBeam, diff, leafPacks, setTravel };
}
