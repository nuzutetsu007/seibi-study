/**
 * elec-b 共享 helper：电路零件（灯具 / 保险丝 / 继电器 / 开关 / 线束 / 接地 / 双绞线）。
 *
 * 只给 elec-04 / elec-05 两个单元场景使用；纯程序化、无外部资源、无新依赖。
 * 所有材质由调用方传入（或用 createGlowMaterial 自建并挂在网格上，disposeObject 会一并释放）。
 */
import * as THREE from 'three';
import {
  createBoxMesh,
  createCurve,
  createCylinderMesh,
  createGlowMaterial,
  createTorusMesh,
  createTubeMesh,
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

/* ------------------------------------------------------------------ */
/* 保险丝                                                               */
/* ------------------------------------------------------------------ */

export interface FuseOptions {
  /** 保险丝长度（沿 Y 轴） */
  length?: number;
  radius?: number;
  glassMaterial?: THREE.Material;
  capMaterial?: THREE.Material;
  filamentColor?: number;
  position?: Vec3Tuple;
  rotation?: Vec3Tuple;
  name?: string;
}

export interface FuseHandle {
  group: THREE.Group;
  /** true = 溶断（灯丝断开、变暗） */
  setBlown(blown: boolean): void;
  blown(): boolean;
}

/** 管状保险丝（玻璃管 + 两端铜帽 + 可溶断的灯丝） */
export function createFuse(opts: FuseOptions = {}): FuseHandle {
  const length = opts.length ?? 0.22;
  const radius = opts.radius ?? 0.032;
  const glassMat =
    opts.glassMaterial ??
    new THREE.MeshStandardMaterial({
      color: 0xbfd9e6,
      metalness: 0.1,
      roughness: 0.1,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
    });
  const capMat = opts.capMaterial ?? new THREE.MeshStandardMaterial({ color: 0xc07a3a, metalness: 0.9, roughness: 0.3 });
  const filamentColor = opts.filamentColor ?? 0xffb84d;
  const filamentMat = createGlowMaterial(filamentColor, 1.4);

  const group = new THREE.Group();
  group.name = opts.name ?? 'fuse';
  if (opts.position) group.position.set(...opts.position);
  if (opts.rotation) group.rotation.set(...opts.rotation);

  group.add(
    createCylinderMesh(radius, radius, length * 0.82, glassMat, { radialSegments: 12, name: 'glass' }),
  );
  for (const sy of [-1, 1]) {
    group.add(
      createCylinderMesh(radius * 1.08, radius * 1.08, length * 0.16, capMat, {
        position: [0, (sy * length * 0.86) / 2, 0],
        radialSegments: 12,
        name: sy < 0 ? 'cap-bottom' : 'cap-top',
      }),
    );
  }
  const filament = createCylinderMesh(radius * 0.22, radius * 0.22, length * 0.6, filamentMat, {
    radialSegments: 6,
    name: 'filament',
  });
  group.add(filament);
  const filamentMeshes: THREE.Mesh[] = [filament];

  let isBlown = false;
  const apply = (blown: boolean): void => {
    filament.scale.setScalar(1);
    filament.position.set(0, 0, 0);
    if (blown) {
      // 灯丝断开：缩短并下垂到管底一侧
      filament.scale.set(1, 0.42, 1);
      filament.position.set(radius * 0.45, -length * 0.16, 0);
    }
    for (const mesh of filamentMeshes) {
      forEachMaterial(mesh, (m) => {
        const std = m as THREE.MeshStandardMaterial;
        if ('emissiveIntensity' in std) std.emissiveIntensity = blown ? 0.15 : 1.4;
        if (std.color) std.color.setHex(blown ? 0x4a2b2b : filamentColor);
      });
    }
  };
  apply(false);

  return {
    group,
    blown: () => isBlown,
    setBlown(blown: boolean): void {
      if (blown === isBlown) return;
      isBlown = blown;
      apply(blown);
    },
  };
}

/* ------------------------------------------------------------------ */
/* 继电器（线圈 + 触点 + 衔铁）                                          */
/* ------------------------------------------------------------------ */

export interface RelayOptions {
  coilMaterial?: THREE.Material;
  metalMaterial?: THREE.Material;
  coverMaterial?: THREE.Material;
  position?: Vec3Tuple;
  name?: string;
}

export interface RelayHandle {
  group: THREE.Group;
  /** dt 用于内部缓动；on = 线圈通电（触点闭合） */
  update(dt: number, on: boolean): void;
}

/** 继电器剖面：线圈（铜）→ 衔铁吸合 → 触点闭合（有小火花） */
export function createRelay(opts: RelayOptions = {}): RelayHandle {
  const metal = opts.metalMaterial ?? new THREE.MeshStandardMaterial({ color: 0x9aa6b2, metalness: 0.85, roughness: 0.35 });
  const copper = opts.coilMaterial ?? new THREE.MeshStandardMaterial({ color: 0xc07a3a, metalness: 0.9, roughness: 0.35 });
  const cover =
    opts.coverMaterial ??
    new THREE.MeshStandardMaterial({
      color: 0x8fd4e8,
      metalness: 0.1,
      roughness: 0.1,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    });

  const group = new THREE.Group();
  group.name = opts.name ?? 'relay';
  if (opts.position) group.position.set(...opts.position);

  // 底座 + 透明罩
  group.add(createBoxMesh([0.42, 0.04, 0.3], metal, { position: [0, -0.14, 0], name: 'base' }));
  group.add(createBoxMesh([0.4, 0.3, 0.28], cover, { position: [0, 0.01, 0], name: 'cover' }));

  // 线圈（轴线 Z）+ 铁芯
  const coilMat = createGlowMaterial(0xc07a3a, 0.15);
  const coil = createCylinderMesh(0.075, 0.075, 0.2, coilMat, {
    rotation: [Math.PI / 2, 0, 0],
    position: [-0.1, -0.02, 0],
    radialSegments: 16,
    name: 'coil',
  });
  group.add(coil);
  group.add(
    createCylinderMesh(0.03, 0.03, 0.24, metal, {
      rotation: [Math.PI / 2, 0, 0],
      position: [-0.1, -0.02, 0],
      radialSegments: 10,
      name: 'core',
    }),
  );

  // 触点对 + 衔铁（绕铰点转动）
  group.add(createBoxMesh([0.06, 0.05, 0.09], metal, { position: [0.14, -0.09, 0.06], name: 'contact-fixed' }));
  const armature = new THREE.Group();
  armature.name = 'armature';
  armature.position.set(0.15, 0.1, -0.06);
  armature.add(createBoxMesh([0.05, 0.22, 0.12], metal, { position: [0, -0.11, 0.03], name: 'armature-plate' }));
  group.add(armature);

  // 闭合火花
  const sparkMat = createGlowMaterial(0xffe28a, 2.4);
  const spark = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), sparkMat);
  spark.name = 'spark';
  spark.position.set(0.15, -0.07, 0.02);
  group.add(spark);

  let state = 0;
  return {
    group,
    update(dt: number, on: boolean): void {
      const target = on ? 1 : 0;
      state += (target - state) * Math.min(1, dt * 12);
      if (Math.abs(target - state) < 0.001) state = target;
      armature.rotation.z = -state * 0.26; // 线圈通电 → 衔铁被吸下
      unionUpdate(coil, state);
      const sparkLevel = state > 0.75 && target > 0 ? 0.5 + 0.5 * Math.sin(state * 40) : 0;
      spark.scale.setScalar(sparkLevel > 0.05 ? 0.6 + sparkLevel * 0.6 : 0.001);
      spark.visible = sparkLevel > 0.05;
    },
  };
}

function unionUpdate(mesh: THREE.Mesh, level: number): void {
  forEachMaterial(mesh, (m) => {
    const std = m as THREE.MeshStandardMaterial;
    if ('emissiveIntensity' in std) std.emissiveIntensity = 0.1 + level * 1.5;
  });
}

/* ------------------------------------------------------------------ */
/* 跷板开关（ライトスイッチ / ハザード / ワイパ）                        */
/* ------------------------------------------------------------------ */

export interface RockerOptions {
  width?: number;
  height?: number;
  /** 按下的行程（绕 X 轴转角，弧度） */
  travel?: number;
  /** 开关体材质 */
  bodyMaterial?: THREE.Material;
  /** 按下时亮起的指示色（0 = 不亮） */
  lightColor?: number;
  position?: Vec3Tuple;
  name?: string;
}

export interface RockerHandle {
  group: THREE.Group;
  setOn(on: boolean): void;
}

/** 跷板开关：按下的同时点亮指示色 */
export function createRocker(opts: RockerOptions = {}): RockerHandle {
  const w = opts.width ?? 0.11;
  const h = opts.height ?? 0.16;
  const travel = opts.travel ?? 0.3;
  const body = opts.bodyMaterial ?? new THREE.MeshStandardMaterial({ color: 0x2a3038, metalness: 0.15, roughness: 0.7 });
  const lightColor = opts.lightColor ?? 0x58c4dc;

  const group = new THREE.Group();
  group.name = opts.name ?? 'rocker';
  if (opts.position) group.position.set(...opts.position);

  group.add(createBoxMesh([w * 1.4, h * 1.25, 0.03], body, { position: [0, 0, -0.02], name: 'bezel' }));

  const rocker = new THREE.Group();
  rocker.name = 'rocker-paddle';
  const glow = createGlowMaterial(lightColor, 0.05);
  rocker.add(createBoxMesh([w, h, 0.05], body, { name: 'paddle' }));
  rocker.add(createBoxMesh([w * 0.62, h * 0.2, 0.012], glow, { position: [0, h * 0.28, 0.032], name: 'mark' }));
  group.add(rocker);

  const glowMeshes: THREE.Mesh[] = [rocker.getObjectByName('mark') as THREE.Mesh].filter(Boolean);
  let isOn = false;
  return {
    group,
    setOn(on: boolean): void {
      if (on === isOn) return;
      isOn = on;
      rocker.rotation.x = on ? travel : 0;
      for (const mesh of glowMeshes) {
        forEachMaterial(mesh, (m) => {
          const std = m as THREE.MeshStandardMaterial;
          if ('emissiveIntensity' in std) std.emissiveIntensity = on ? 1.8 : 0.05;
          if (std.color) std.color.setHex(on ? lightColor : 0x3a4048);
        });
      }
    },
  };
}

/* ------------------------------------------------------------------ */
/* 配线 / 双绞线 / 接地                                                 */
/* ------------------------------------------------------------------ */

export interface WireOptions {
  points: Vec3Tuple[];
  radius?: number;
  material: THREE.Material;
  tubularSegments?: number;
  name?: string;
}

/** 单根配线（沿点列的管） */
export function createWire(opts: WireOptions): THREE.Mesh {
  return createTubeMesh(opts.points, opts.radius ?? 0.018, opts.material, {
    tubularSegments: opts.tubularSegments ?? 48,
    radialSegments: 6,
    name: opts.name ?? 'wire',
  });
}

export interface TwistedPairOptions {
  points: Vec3Tuple[];
  /** 绞距（圈/米），默认 28 */
  turnsPerMeter?: number;
  /** 两线间距（中心距），默认 0.05 */
  spread?: number;
  radius?: number;
  materialA: THREE.Material;
  materialB: THREE.Material;
  tubularSegments?: number;
  name?: string;
}

/** CAN 双绞线（通信线）：两根导线互相缠绕（CAN-H / CAN-L） */
export function createTwistedPair(opts: TwistedPairOptions): THREE.Group {
  const group = new THREE.Group();
  group.name = opts.name ?? 'twisted-pair';
  const curve = createCurve(opts.points, false, 0.5);
  const length = curve.getLength();
  const turns = Math.max(4, Math.round(length * (opts.turnsPerMeter ?? 28)));
  const segs = Math.min(96, turns * 4);
  const spread = (opts.spread ?? 0.05) / 2;
  const up = new THREE.Vector3(0, 1, 0);
  const fallback = new THREE.Vector3(1, 0, 0);
  const tangent = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const binormal = new THREE.Vector3();
  const center = new THREE.Vector3();
  const a: Vec3Tuple[] = [];
  const b: Vec3Tuple[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    curve.getPointAt(u, center);
    curve.getTangentAt(u, tangent);
    const ref = Math.abs(tangent.y) > 0.95 ? fallback : up;
    normal.crossVectors(tangent, ref).normalize();
    binormal.crossVectors(tangent, normal).normalize();
    const ang = u * turns * Math.PI * 2;
    const c = Math.cos(ang) * spread;
    const s = Math.sin(ang) * spread;
    a.push([
      center.x + normal.x * c + binormal.x * s,
      center.y + normal.y * c + binormal.y * s,
      center.z + normal.z * c + binormal.z * s,
    ]);
    b.push([
      center.x - normal.x * c - binormal.x * s,
      center.y - normal.y * c - binormal.y * s,
      center.z - normal.z * c - binormal.z * s,
    ]);
  }

  group.add(
    createTubeMesh(a, opts.radius ?? 0.012, opts.materialA, {
      tubularSegments: opts.tubularSegments ?? 64,
      radialSegments: 6,
      name: 'can-high',
    }),
  );
  group.add(
    createTubeMesh(b, opts.radius ?? 0.012, opts.materialB, {
      tubularSegments: opts.tubularSegments ?? 64,
      radialSegments: 6,
      name: 'can-low',
    }),
  );
  return group;
}

/** 接地（ボデーアース）符号：一根引线 + 递减的三条横杠 */
export function createGroundLug(material: THREE.Material, position?: Vec3Tuple): THREE.Group {
  const group = new THREE.Group();
  group.name = 'ground-lug';
  if (position) group.position.set(...position);
  group.add(createBoxMesh([0.02, 0.12, 0.02], material, { position: [0, 0.06, 0], name: 'lead' }));
  const bars: [number, number][] = [
    [0.2, 0.0],
    [0.13, -0.035],
    [0.07, -0.07],
  ];
  for (const [w, y] of bars) {
    group.add(createBoxMesh([w, 0.016, 0.03], material, { position: [0, y, 0], name: 'bar' }));
  }
  return group;
}
