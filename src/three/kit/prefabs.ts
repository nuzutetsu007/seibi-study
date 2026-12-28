/**
 * 通用低多边形预制件（纯程序化；每个函数返回 THREE.Group / Mesh，材质可传可不传）。
 *
 * - 不传材质时自动创建默认 MeshStandardMaterial（随 disposeObject(root) 一起释放）。
 * - 复杂件用 Group 返回，关键子件带 name（如 'rotor' / 'shaft' / 'gearA'），便于动画里
 *   `group.getObjectByName('rotor')!.rotation.x = …`。
 * - 需要点击 / 高亮时由场景自己 `setPartId(group, 'xxx')` 或给子件打 partId。
 */
import * as THREE from 'three';
import {
  createBoxMesh,
  createCylinderMesh,
  createCurve,
  createGearMesh,
  createSphereMesh,
  createSpringMesh,
  createTorusMesh,
  createTubeMesh,
  type MeshOpts,
  type Vec3Tuple,
} from '../core/parts';
import { PALETTE, createGlowMaterial } from '../core/materials';
import { createFlow, type FlowHandle, type FlowPath } from './flow';

function mat(
  material: THREE.Material | undefined,
  color: number,
  metalness = 0.7,
  roughness = 0.45,
): THREE.Material {
  return material ?? new THREE.MeshStandardMaterial({ color, metalness, roughness });
}

/* ------------------------------------------------------------------ */
/* 齿轮 / 轮 / 弹簧 / 管路 / 容器                                       */
/* ------------------------------------------------------------------ */

export interface GearOptions {
  teeth?: number;
  outerRadius?: number;
  thickness?: number;
  toothDepth?: number;
  holeRadius?: number;
  material?: THREE.Material;
  name?: string;
}

/** 单个齿轮（齿面在 XY 平面，轴向 Z） */
export function createGear(opts: GearOptions = {}): THREE.Mesh {
  const teeth = Math.max(6, Math.round(opts.teeth ?? 16));
  const outerRadius = opts.outerRadius ?? 0.5;
  const thickness = opts.thickness ?? 0.12;
  const toothDepth = opts.toothDepth ?? outerRadius * 0.16;
  const holeRadius = opts.holeRadius ?? outerRadius * 0.16;
  return createGearMesh(
    teeth,
    outerRadius,
    toothDepth,
    thickness,
    mat(opts.material, PALETTE.steel, 0.85, 0.35),
    { holeRadius, name: opts.name ?? 'gear' },
  );
}

export interface GearPairOptions extends GearOptions {
  teethA?: number;
  teethB?: number;
  radiusA?: number;
  materialA?: THREE.Material;
  materialB?: THREE.Material;
  /** 轴向：'z'（默认，齿轮在 XY 平面）/ 'x' / 'y' */
  axis?: 'x' | 'y' | 'z';
}

/**
 * 啮合齿轮副：子件 name = 'gearA' / 'gearB'（自转轴为各自局部 Z）。
 * 转向相反：gearB.rotation.z = -gearA.rotation.z * (teethA / teethB)。
 */
export function createGearPair(opts: GearPairOptions = {}): THREE.Group {
  const teethA = Math.max(6, Math.round(opts.teethA ?? opts.teeth ?? 14));
  const teethB = Math.max(6, Math.round(opts.teethB ?? Math.max(teethA + 4, Math.round(teethA * 1.5))));
  const radiusA = opts.radiusA ?? 0.4;
  const moduleSize = (2 * radiusA) / teethA;
  const radiusB = (moduleSize * teethB) / 2;
  const thickness = opts.thickness ?? 0.12;
  const gearA = createGear({
    teeth: teethA,
    outerRadius: radiusA,
    thickness,
    holeRadius: opts.holeRadius ?? radiusA * 0.16,
    material: opts.materialA ?? opts.material,
    name: 'gearA',
  });
  const gearB = createGear({
    teeth: teethB,
    outerRadius: radiusB,
    thickness,
    holeRadius: opts.holeRadius ?? radiusB * 0.14,
    material: opts.materialB ?? opts.material,
    name: 'gearB',
  });
  gearA.position.set(-radiusA, 0, 0);
  gearB.position.set(radiusB, 0, 0);
  gearB.rotation.z = Math.PI / teethB; // 让齿错开啮合
  const group = new THREE.Group();
  group.name = opts.name ?? 'gear-pair';
  group.add(gearA, gearB);
  if (opts.axis === 'y') group.rotation.x = -Math.PI / 2;
  else if (opts.axis === 'x') group.rotation.y = Math.PI / 2;
  return group;
}

export interface WheelOptions {
  radius?: number;
  width?: number;
  tireMaterial?: THREE.Material;
  rimMaterial?: THREE.Material;
  hubMaterial?: THREE.Material;
  /** 是否画轮辋（默认 true） */
  rim?: boolean;
  /** 轴向：'z'（默认）/ 'x' */
  axis?: 'z' | 'x';
  name?: string;
}

/** 车轮 / 轮胎（带轮辋）：子件 'tire' / 'rim' / 'hub'；默认轴向 Z */
export function createWheel(opts: WheelOptions = {}): THREE.Group {
  const radius = opts.radius ?? 0.36;
  const width = opts.width ?? 0.24;
  const tireMat = mat(opts.tireMaterial, PALETTE.rubber, 0, 0.95);
  const rimMat = mat(opts.rimMaterial, PALETTE.aluminum, 0.9, 0.28);
  const hubMat = mat(opts.hubMaterial, PALETTE.steelDark, 0.85, 0.4);
  const group = new THREE.Group();
  group.name = opts.name ?? 'wheel';
  const spin: Vec3Tuple = [Math.PI / 2, 0, 0]; // cylinder 轴向 Y → Z
  group.add(
    createCylinderMesh(radius, radius, width, tireMat, {
      rotation: spin,
      radialSegments: 24,
      name: 'tire',
    }),
  );
  if (opts.rim !== false) {
    const rimR = radius * 0.62;
    group.add(
      createCylinderMesh(rimR, rimR, width * 0.84, rimMat, {
        rotation: spin,
        radialSegments: 20,
        name: 'rim',
      }),
    );
    group.add(
      createCylinderMesh(rimR * 1.02, rimR * 1.02, width * 0.9, hubMat, {
        rotation: spin,
        radialSegments: 18,
        openEnded: true,
        name: 'rim-lip',
      }),
    );
    const lugMat = hubMat;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const lx = Math.cos(a) * rimR * 0.42;
      const ly = Math.sin(a) * rimR * 0.42;
      for (const side of [-1, 1]) {
        group.add(
          createSphereMesh(radius * 0.035, lugMat, {
            position: [lx, ly, side * width * 0.42],
            segments: 6,
            name: 'lug',
          }),
        );
      }
    }
  }
  group.add(
    createCylinderMesh(radius * 0.2, radius * 0.2, width * 1.02, hubMat, {
      rotation: spin,
      radialSegments: 14,
      name: 'hub',
    }),
  );
  if (opts.axis === 'x') group.rotation.y = Math.PI / 2;
  return group;
}

export interface SpringOptions {
  radius?: number;
  length?: number;
  turns?: number;
  wireRadius?: number;
  segmentsPerTurn?: number;
  material?: THREE.Material;
  name?: string;
}

/** 螺旋弹簧（轴线 Y，中心在原点） */
export function createSpring(opts: SpringOptions = {}): THREE.Mesh {
  const radius = opts.radius ?? 0.14;
  const length = opts.length ?? 0.5;
  const turns = opts.turns ?? 7;
  const wireRadius = opts.wireRadius ?? radius * 0.16;
  return createSpringMesh(radius, length, turns, wireRadius, mat(opts.material, PALETTE.chrome, 0.9, 0.3), {
    segmentsPerTurn: opts.segmentsPerTurn ?? 14,
    name: opts.name ?? 'spring',
  });
}

export interface FlowDecor {
  color?: number;
  count?: number;
  size?: number;
  speed?: number;
  opacity?: number;
}

export interface PipeOptions {
  /** 点列或现成曲线 */
  points: FlowPath;
  radius?: number;
  material?: THREE.Material;
  closed?: boolean;
  tubularSegments?: number;
  radialSegments?: number;
  /** true 或参数对象：沿管路加流动粒子（用 pipe.flow.update(elapsed, speed) 驱动） */
  flow?: boolean | FlowDecor;
  name?: string;
}

export interface PipeHandle {
  group: THREE.Group;
  tube: THREE.Mesh;
  flow: FlowHandle | null;
}

/** 管路（可选带流动粒子）。用法：root.add(pipe.group); pipe.flow?.update(elapsed, speed) */
export function createPipe(opts: PipeOptions): PipeHandle {
  const closed = opts.closed ?? false;
  const curve =
    opts.points instanceof THREE.CatmullRomCurve3 ? opts.points : createCurve(opts.points, closed, 0.5);
  const group = new THREE.Group();
  group.name = opts.name ?? 'pipe';
  const tube = createTubeMesh(curve, opts.radius ?? 0.06, mat(opts.material, PALETTE.steelDark, 0.75, 0.4), {
    closed,
    tubularSegments: opts.tubularSegments ?? 48,
    radialSegments: opts.radialSegments ?? 8,
    name: 'tube',
  });
  group.add(tube);
  let flow: FlowHandle | null = null;
  if (opts.flow) {
    const decor: FlowDecor = typeof opts.flow === 'object' ? opts.flow : {};
    flow = createFlow({
      paths: [curve],
      closed,
      color: decor.color ?? PALETTE.coolant,
      count: decor.count ?? 14,
      size: decor.size ?? 0.07,
      speed: decor.speed ?? 0.25,
      opacity: decor.opacity ?? 0.9,
    });
    group.add(flow.group);
  }
  return { group, tube, flow };
}

export type ContainerShape = 'drum' | 'bottle' | 'tank';

export interface ContainerOptions {
  shape?: ContainerShape;
  radius?: number;
  height?: number;
  width?: number;
  depth?: number;
  shellMaterial?: THREE.Material;
  liquidColor?: number;
  liquidMaterial?: THREE.Material;
  /** 液位 0..1（默认 0.6） */
  level?: number;
  name?: string;
}

export interface ContainerHandle {
  group: THREE.Group;
  liquid: THREE.Mesh | null;
  /** 0..1 液位 */
  setLevel(level: number): void;
}

/** 容器：油桶 ('drum') / 液体瓶 ('bottle') / 水箱 ('tank')，底面在 y = 0 */
export function createContainer(opts: ContainerOptions = {}): ContainerHandle {
  const shape = opts.shape ?? 'drum';
  const radius = opts.radius ?? 0.32;
  const height = opts.height ?? 0.9;
  const shellMat = mat(opts.shellMaterial, PALETTE.steelDark, 0.7, 0.45);
  const liquidMat =
    opts.liquidMaterial ??
    createGlowMaterial(opts.liquidColor ?? PALETTE.oil, 0.45, { opacity: 0.8, transparent: true });
  const group = new THREE.Group();
  group.name = opts.name ?? `container-${shape}`;

  let liquidGeo: THREE.BufferGeometry;
  let bottomY = 0.025;
  let maxLevelHeight: number;

  if (shape === 'tank') {
    const w = opts.width ?? 0.9;
    const d = opts.depth ?? 0.5;
    group.add(createBoxMesh([w, height, d], shellMat, { position: [0, height / 2, 0], name: 'shell' }));
    liquidGeo = new THREE.BoxGeometry(w * 0.92, 1, d * 0.92);
    liquidGeo.translate(0, 0.5, 0);
    maxLevelHeight = height * 0.9;
  } else if (shape === 'bottle') {
    const bodyH = height * 0.74;
    group.add(
      createCylinderMesh(radius, radius, bodyH, shellMat, {
        position: [0, bodyH / 2, 0],
        radialSegments: 20,
        name: 'shell',
      }),
    );
    group.add(
      createCylinderMesh(radius * 0.38, radius, height * 0.14, shellMat, {
        position: [0, bodyH + height * 0.07, 0],
        radialSegments: 20,
        name: 'shoulder',
      }),
    );
    group.add(
      createCylinderMesh(radius * 0.38, radius * 0.38, height * 0.12, shellMat, {
        position: [0, bodyH + height * 0.2, 0],
        radialSegments: 16,
        name: 'neck',
      }),
    );
    liquidGeo = new THREE.CylinderGeometry(radius * 0.92, radius * 0.92, 1, 20);
    liquidGeo.translate(0, 0.5, 0);
    bottomY = 0.02;
    maxLevelHeight = bodyH * 0.94;
  } else {
    group.add(
      createCylinderMesh(radius, radius, height, shellMat, {
        position: [0, height / 2, 0],
        radialSegments: 24,
        name: 'shell',
      }),
    );
    group.add(
      createTorusMesh(radius * 1.004, radius * 0.022, shellMat, {
        position: [0, height * 0.3, 0],
        rotation: [Math.PI / 2, 0, 0],
        name: 'rib-a',
      }),
    );
    group.add(
      createTorusMesh(radius * 1.004, radius * 0.022, shellMat, {
        position: [0, height * 0.7, 0],
        rotation: [Math.PI / 2, 0, 0],
        name: 'rib-b',
      }),
    );
    liquidGeo = new THREE.CylinderGeometry(radius * 0.94, radius * 0.94, 1, 20);
    liquidGeo.translate(0, 0.5, 0);
    maxLevelHeight = height * 0.94;
  }

  const liquid = new THREE.Mesh(liquidGeo, liquidMat);
  liquid.name = 'liquid';
  liquid.position.y = bottomY;
  group.add(liquid);

  const setLevel = (level: number): void => {
    const t = Math.min(1, Math.max(0, Number.isFinite(level) ? level : 0));
    liquid.visible = t > 0.002;
    liquid.scale.set(1, Math.max(0.001, maxLevelHeight * t), 1);
  };
  setLevel(opts.level ?? 0.6);

  return { group, liquid, setLevel };
}

/* ------------------------------------------------------------------ */
/* 制动 / 电气 / 工具 / 环境                                            */
/* ------------------------------------------------------------------ */

export interface BrakeDiscOptions {
  radius?: number;
  thickness?: number;
  discMaterial?: THREE.Material;
  caliperMaterial?: THREE.Material;
  name?: string;
}

/** 制动盘（盘式）：子件 'rotor' / 'hat' / 'caliper'，轴向 Z */
export function createBrakeDisc(opts: BrakeDiscOptions = {}): THREE.Group {
  const radius = opts.radius ?? 0.3;
  const thickness = opts.thickness ?? 0.045;
  const discMat = mat(opts.discMaterial, PALETTE.aluminum, 0.9, 0.3);
  const caliperMat = mat(opts.caliperMaterial, 0xb8863a, 0.5, 0.55);
  const group = new THREE.Group();
  group.name = opts.name ?? 'brake-disc';
  group.add(
    createCylinderMesh(radius, radius, thickness, discMat, {
      rotation: [Math.PI / 2, 0, 0],
      radialSegments: 24,
      name: 'rotor',
    }),
  );
  group.add(
    createCylinderMesh(radius * 0.42, radius * 0.42, thickness * 2.2, discMat, {
      rotation: [Math.PI / 2, 0, 0],
      radialSegments: 16,
      name: 'hat',
    }),
  );
  group.add(
    createBoxMesh([radius * 0.46, radius * 0.6, thickness * 1.9], caliperMat, {
      position: [radius * 0.76, radius * 0.5, 0],
      rotation: [0, 0, -Math.PI / 4],
      name: 'caliper',
    }),
  );
  return group;
}

export interface BrakeDrumOptions {
  radius?: number;
  depth?: number;
  material?: THREE.Material;
  shoeMaterial?: THREE.Material;
  name?: string;
}

/** 制动鼓（鼓式）：子件 'drum' / 'backplate' / 'shoeA' / 'shoeB'，轴向 Z */
export function createBrakeDrum(opts: BrakeDrumOptions = {}): THREE.Group {
  const radius = opts.radius ?? 0.32;
  const depth = opts.depth ?? 0.2;
  const drumMat = mat(opts.material, PALETTE.castIron, 0.5, 0.75);
  const shoeMat = mat(opts.shoeMaterial, PALETTE.steelDark, 0.6, 0.55);
  const group = new THREE.Group();
  group.name = opts.name ?? 'brake-drum';
  group.add(
    createCylinderMesh(radius, radius * 1.02, depth, drumMat, {
      rotation: [Math.PI / 2, 0, 0],
      radialSegments: 24,
      openEnded: true,
      name: 'drum',
    }),
  );
  group.add(
    createCylinderMesh(radius, radius, 0.03, drumMat, {
      position: [0, 0, -depth / 2],
      rotation: [Math.PI / 2, 0, 0],
      radialSegments: 24,
      name: 'backplate',
    }),
  );
  for (const sx of [-1, 1]) {
    group.add(
      createBoxMesh([radius * 0.32, radius * 1.1, depth * 0.62], shoeMat, {
        position: [sx * radius * 0.62, 0, 0.02],
        name: sx < 0 ? 'shoeA' : 'shoeB',
      }),
    );
  }
  return group;
}

export interface BatteryOptions {
  width?: number;
  height?: number;
  depth?: number;
  material?: THREE.Material;
  terminalMaterial?: THREE.Material;
  name?: string;
}

/** 蓄电池（底面 y = 0）：子件 'body' / 'cap' / 'terminal-neg' / 'terminal-pos' */
export function createBattery(opts: BatteryOptions = {}): THREE.Group {
  const w = opts.width ?? 0.5;
  const h = opts.height ?? 0.36;
  const d = opts.depth ?? 0.3;
  const bodyMat = mat(opts.material, PALETTE.plastic, 0.2, 0.6);
  const termMat = mat(opts.terminalMaterial, PALETTE.copper, 0.9, 0.3);
  const group = new THREE.Group();
  group.name = opts.name ?? 'battery';
  group.add(createBoxMesh([w, h, d], bodyMat, { position: [0, h / 2, 0], name: 'body' }));
  group.add(createBoxMesh([w * 0.96, h * 0.12, d * 0.96], bodyMat, { position: [0, h * 0.98, 0], name: 'cap' }));
  group.add(
    createCylinderMesh(0.035, 0.035, 0.08, termMat, {
      position: [-w * 0.3, h + 0.04, 0],
      radialSegments: 12,
      name: 'terminal-neg',
    }),
  );
  group.add(
    createCylinderMesh(0.035, 0.035, 0.08, termMat, {
      position: [w * 0.3, h + 0.04, 0],
      radialSegments: 12,
      name: 'terminal-pos',
    }),
  );
  return group;
}

export interface MotorOptions {
  radius?: number;
  length?: number;
  material?: THREE.Material;
  shaftMaterial?: THREE.Material;
  /** 是否加散热筋（默认 true） */
  fins?: boolean;
  name?: string;
}

/** 电机（轴线 X，中心在原点）：子件 'body' / 'shaft'（自转用 shaft.rotation.x 或整组 rotation.x） */
export function createMotor(opts: MotorOptions = {}): THREE.Group {
  const radius = opts.radius ?? 0.22;
  const length = opts.length ?? 0.5;
  const bodyMat = mat(opts.material, PALETTE.darkMetal, 0.6, 0.55);
  const shaftMat = mat(opts.shaftMaterial, PALETTE.chrome, 0.95, 0.2);
  const group = new THREE.Group();
  group.name = opts.name ?? 'motor';
  const alongX: Vec3Tuple = [0, 0, Math.PI / 2];
  group.add(
    createCylinderMesh(radius, radius, length, bodyMat, {
      rotation: alongX,
      radialSegments: 20,
      name: 'body',
    }),
  );
  group.add(
    createCylinderMesh(radius * 0.16, radius * 0.16, length * 1.5, shaftMat, {
      rotation: alongX,
      radialSegments: 12,
      name: 'shaft',
    }),
  );
  if (opts.fins !== false) {
    for (let i = 0; i < 5; i++) {
      const x = -length * 0.36 + (i / 4) * length * 0.72;
      group.add(
        createTorusMesh(radius * 1.04, radius * 0.05, bodyMat, {
          position: [x, 0, 0],
          rotation: [0, Math.PI / 2, 0],
          tubularSegments: 20,
          radialSegments: 6,
          name: 'fin',
        }),
      );
    }
  }
  return group;
}

export interface LampOptions {
  color?: number;
  radius?: number;
  on?: boolean;
  intensity?: number;
  position?: Vec3Tuple;
  name?: string;
}

export interface LampHandle {
  group: THREE.Group;
  material: THREE.MeshStandardMaterial;
  setOn(on: boolean): void;
}

/** 指示灯 / 灯泡（可开关）。注意：被高亮的网格会被引擎克隆材质，改色请用 forEachMaterial(group 内网格) */
export function createLamp(opts: LampOptions = {}): LampHandle {
  const color = opts.color ?? PALETTE.warning;
  const radius = opts.radius ?? 0.09;
  const intensity = opts.intensity ?? 1.6;
  const material = new THREE.MeshStandardMaterial({
    color,
    emissive: new THREE.Color(color),
    emissiveIntensity: opts.on === false ? 0.08 : intensity,
    metalness: 0.1,
    roughness: 0.25,
  });
  const group = new THREE.Group();
  group.name = opts.name ?? 'lamp';
  if (opts.position) group.position.set(...opts.position);
  const bulb = createSphereMesh(radius, material, { segments: 14, name: 'bulb' });
  group.add(bulb);
  return {
    group,
    material,
    setOn(on: boolean) {
      material.emissiveIntensity = on ? intensity : 0.08;
      material.color.setHex(on ? color : 0x333a44);
    },
  };
}

/** 小型 LED（默认青色、小半径） */
export function createLed(opts: LampOptions = {}): LampHandle {
  return createLamp({ radius: 0.035, intensity: 1.2, color: PALETTE.coolant, ...opts });
}

export interface WrenchOptions {
  length?: number;
  material?: THREE.Material;
  name?: string;
}

/** 扳手（开口 + 梅花端，沿 X 轴） */
export function createWrench(opts: WrenchOptions = {}): THREE.Group {
  const len = opts.length ?? 0.5;
  const m = mat(opts.material, PALETTE.chrome, 0.9, 0.25);
  const group = new THREE.Group();
  group.name = opts.name ?? 'wrench';
  group.add(createBoxMesh([len * 0.84, len * 0.1, len * 0.05], m, { position: [-len * 0.04, 0, 0], name: 'handle' }));
  group.add(createBoxMesh([len * 0.16, len * 0.24, len * 0.06], m, { position: [len * 0.4, 0, 0], name: 'head' }));
  for (const sy of [-1, 1]) {
    group.add(
      createBoxMesh([len * 0.1, len * 0.06, len * 0.07], m, {
        position: [len * 0.5, sy * len * 0.09, 0],
        name: 'jaw',
      }),
    );
  }
  group.add(
    createTorusMesh(len * 0.11, len * 0.035, m, {
      position: [-len * 0.48, 0, 0],
      tubularSegments: 18,
      radialSegments: 8,
      name: 'ring',
    }),
  );
  return group;
}

export interface ScrewdriverOptions {
  length?: number;
  shaftMaterial?: THREE.Material;
  handleMaterial?: THREE.Material;
  name?: string;
}

/** 螺丝刀（沿 X 轴：手柄在 -X，刀头在 +X） */
export function createScrewdriver(opts: ScrewdriverOptions = {}): THREE.Group {
  const len = opts.length ?? 0.45;
  const shaftMat = mat(opts.shaftMaterial, PALETTE.chrome, 0.9, 0.25);
  const handleMat = mat(opts.handleMaterial, 0x2f6f8f, 0.1, 0.6);
  const alongX: Vec3Tuple = [0, 0, Math.PI / 2];
  const group = new THREE.Group();
  group.name = opts.name ?? 'screwdriver';
  group.add(
    createCylinderMesh(len * 0.11, len * 0.09, len * 0.42, handleMat, {
      position: [-len * 0.29, 0, 0],
      rotation: alongX,
      radialSegments: 14,
      name: 'handle',
    }),
  );
  group.add(
    createCylinderMesh(len * 0.022, len * 0.022, len * 0.55, shaftMat, {
      position: [len * 0.2, 0, 0],
      rotation: alongX,
      radialSegments: 10,
      name: 'shaft',
    }),
  );
  group.add(
    createBoxMesh([len * 0.07, len * 0.05, len * 0.014], shaftMat, {
      position: [len * 0.51, 0, 0],
      name: 'tip',
    }),
  );
  return group;
}

export interface MicrometerOptions {
  size?: number;
  frameMaterial?: THREE.Material;
  accentMaterial?: THREE.Material;
  name?: string;
}

/** 千分尺（简化示意：C 形尺架 + 测砧 + 测微螺杆 + 微分筒） */
export function createMicrometer(opts: MicrometerOptions = {}): THREE.Group {
  const s = opts.size ?? 0.42;
  const frameMat = mat(opts.frameMaterial, PALETTE.steelDark, 0.75, 0.4);
  const accentMat = mat(opts.accentMaterial, PALETTE.chrome, 0.95, 0.2);
  const alongX: Vec3Tuple = [0, 0, Math.PI / 2];
  const group = new THREE.Group();
  group.name = opts.name ?? 'micrometer';
  group.add(
    createTorusMesh(s * 0.3, s * 0.055, frameMat, {
      rotation: [0, 0, Math.PI * 0.5],
      arc: Math.PI * 1.35,
      tubularSegments: 20,
      radialSegments: 8,
      name: 'frame',
    }),
  );
  group.add(
    createCylinderMesh(s * 0.05, s * 0.05, s * 0.14, accentMat, {
      position: [s * 0.26, s * 0.16, 0],
      rotation: alongX,
      radialSegments: 12,
      name: 'anvil',
    }),
  );
  group.add(
    createCylinderMesh(s * 0.045, s * 0.045, s * 0.34, accentMat, {
      position: [s * 0.28, -s * 0.16, 0],
      rotation: alongX,
      radialSegments: 12,
      name: 'spindle',
    }),
  );
  group.add(
    createCylinderMesh(s * 0.14, s * 0.14, s * 0.24, frameMat, {
      position: [s * 0.5, -s * 0.16, 0],
      rotation: alongX,
      radialSegments: 16,
      name: 'thimble',
    }),
  );
  return group;
}

export interface BenchOptions {
  width?: number;
  depth?: number;
  height?: number;
  topMaterial?: THREE.Material;
  legMaterial?: THREE.Material;
  name?: string;
}

/** 车间工作台（台面在 y = height） */
export function createBench(opts: BenchOptions = {}): THREE.Group {
  const width = opts.width ?? 2.4;
  const depth = opts.depth ?? 0.9;
  const height = opts.height ?? 0.85;
  const topMat = mat(opts.topMaterial, PALETTE.bench, 0.4, 0.6);
  const legMat = mat(opts.legMaterial, PALETTE.darkMetal, 0.6, 0.55);
  const group = new THREE.Group();
  group.name = opts.name ?? 'bench';
  group.add(createBoxMesh([width, 0.08, depth], topMat, { position: [0, height, 0], name: 'top' }));
  const legH = Math.max(0.1, height - 0.04);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      group.add(
        createBoxMesh([0.08, legH, 0.08], legMat, {
          position: [sx * (width / 2 - 0.08), legH / 2, sz * (depth / 2 - 0.08)],
          name: 'leg',
        }),
      );
    }
  }
  group.add(
    createBoxMesh([width - 0.2, 0.05, depth - 0.2], legMat, {
      position: [0, height * 0.42, 0],
      name: 'shelf',
    }),
  );
  return group;
}

export interface PlatformOptions {
  width?: number;
  depth?: number;
  thickness?: number;
  material?: THREE.Material;
  /** 是否画网格（默认 true） */
  grid?: boolean;
  name?: string;
}

/** 车间地台（上表面在 y = 0，物体可直接放在 y = 0） */
export function createPlatform(opts: PlatformOptions = {}): THREE.Group {
  const width = opts.width ?? 6;
  const depth = opts.depth ?? 4;
  const thickness = opts.thickness ?? 0.12;
  const floorMat = mat(opts.material, PALETTE.floor, 0.25, 0.85);
  const group = new THREE.Group();
  group.name = opts.name ?? 'platform';
  group.add(
    createBoxMesh([width, thickness, depth], floorMat, {
      position: [0, -thickness / 2, 0],
      name: 'floor',
    }),
  );
  if (opts.grid !== false) {
    const size = Math.min(width, depth);
    const grid = new THREE.GridHelper(size, Math.max(2, Math.round(size)), 0x2b3a4a, 0x1b2735);
    grid.position.y = 0.004;
    grid.name = 'grid';
    group.add(grid);
  }
  return group;
}

export interface BackWallOptions {
  width?: number;
  height?: number;
  thickness?: number;
  material?: THREE.Material;
  position?: Vec3Tuple;
  name?: string;
}

/** 背景墙（默认立在 z = -2.4，底边在 y = 0） */
export function createBackWall(opts: BackWallOptions = {}): THREE.Mesh {
  const width = opts.width ?? 8;
  const height = opts.height ?? 3.2;
  const thickness = opts.thickness ?? 0.12;
  const wallMat = mat(opts.material, 0x1a222d, 0.1, 0.9);
  const meshOpts: MeshOpts = {
    position: opts.position ?? [0, height / 2, -2.4],
    name: opts.name ?? 'back-wall',
  };
  return createBoxMesh([width, height, thickness], wallMat, meshOpts);
}
