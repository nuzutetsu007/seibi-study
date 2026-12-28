/**
 * fuel-a 共享 EFI 零件（fuel-02 主体，部分与 fuel-01 风格一致）。
 * 材质由场景传入；几何 / 材质由场景统一 dispose。
 */
import * as THREE from 'three';
import {
  createBoxMesh,
  createCylinderMesh,
  createLed,
  createSphereMesh,
  type LampHandle,
  type Vec3Tuple,
} from '../../../kit';
import { setBulb } from './parts';

type Mat = THREE.Material;

/* ------------------------------------------------------------------ */
/* エア・クリーナ（吸気の入口）                                        */
/* ------------------------------------------------------------------ */

/** 原点 = 箱の中心。スノーケルは -X 向き。 */
export function createAirCleaner(opts: {
  body: Mat;
  lid: Mat;
  width?: number;
  height?: number;
  depth?: number;
}): THREE.Group {
  const w = opts.width ?? 0.62;
  const h = opts.height ?? 0.56;
  const d = opts.depth ?? 0.56;
  const group = new THREE.Group();
  group.name = 'air-cleaner';
  group.add(createBoxMesh([w, h, d], opts.body, { name: 'box' }));
  group.add(
    createBoxMesh([w + 0.04, 0.05, d + 0.04], opts.lid, {
      position: [0, h / 2 + 0.025, 0],
      name: 'lid',
    }),
  );
  group.add(
    createCylinderMesh(0.1, 0.12, 0.26, opts.lid, {
      position: [-w / 2 - 0.13, 0, 0],
      rotation: [0, 0, Math.PI / 2],
      radialSegments: 14,
      name: 'snorkel',
    }),
  );
  return group;
}

/* ------------------------------------------------------------------ */
/* エアフロ・メータ（吸入空気量を測る・内部フラップ回転）              */
/* ------------------------------------------------------------------ */

export interface AirFlowMeterHandle {
  group: THREE.Group;
  /** 計量フラップ（rotation.y で開く） */
  flap: THREE.Group;
  setOn(on: boolean): void;
  color: number;
}

/** 原点 = 中心。吸気ダクトは X 方向。 */
export function createAirFlowMeter(opts: {
  shell: Mat;
  metal: Mat;
  flap: Mat;
  color?: number;
}): AirFlowMeterHandle {
  const color = opts.color ?? 0x58c4dc;
  const group = new THREE.Group();
  group.name = 'air-flow-meter';
  group.add(
    createCylinderMesh(0.18, 0.18, 0.32, opts.shell, {
      rotation: [0, 0, Math.PI / 2],
      radialSegments: 18,
      name: 'duct',
    }),
  );
  for (const s of [-1, 1]) {
    group.add(
      createCylinderMesh(0.21, 0.21, 0.04, opts.metal, {
        position: [s * 0.16, 0, 0],
        rotation: [0, 0, Math.PI / 2],
        radialSegments: 18,
        name: 'flange',
      }),
    );
  }
  const flap = new THREE.Group();
  flap.name = 'flap';
  flap.add(createBoxMesh([0.02, 0.26, 0.26], opts.flap, { name: 'vane' }));
  flap.rotation.y = 0.25;
  group.add(flap);

  group.add(
    createBoxMesh([0.16, 0.12, 0.16], opts.metal, { position: [0, 0.25, 0], name: 'sensor-body' }),
  );
  const led = createLed({ color, radius: 0.035, position: [0, 0.34, 0], on: false });
  group.add(led.group);
  const bulb = led.group.children[0] as THREE.Mesh;

  return {
    group,
    flap,
    color,
    setOn: (on: boolean) => setBulb(bulb, color, on),
  };
}

/* ------------------------------------------------------------------ */
/* スロットル・ボディ（剖面バレル + 回転プレート）                      */
/* ------------------------------------------------------------------ */

export interface ThrottleBodyHandle {
  group: THREE.Group;
  /** スロットル・バルブ（rotation.y で開く） */
  plate: THREE.Group;
}

/** 原点 = 中心。ダクトは X 方向。 */
export function createThrottleBody(opts: {
  barrel: Mat;
  metal: Mat;
  plate: Mat;
  radius?: number;
  length?: number;
}): ThrottleBodyHandle {
  const r = opts.radius ?? 0.22;
  const len = opts.length ?? 0.3;
  const group = new THREE.Group();
  group.name = 'throttle-body';
  group.add(
    createCylinderMesh(r, r, len, opts.barrel, {
      rotation: [0, 0, Math.PI / 2],
      radialSegments: 20,
      name: 'barrel',
    }),
  );
  for (const s of [-1, 1]) {
    group.add(
      createCylinderMesh(r * 1.14, r * 1.14, 0.04, opts.metal, {
        position: [s * (len / 2 + 0.02), 0, 0],
        rotation: [0, 0, Math.PI / 2],
        radialSegments: 18,
        name: 'flange',
      }),
    );
  }
  const plate = new THREE.Group();
  plate.name = 'throttle-plate';
  plate.add(
    createCylinderMesh(0.018, 0.018, r * 2, opts.metal, { radialSegments: 8, name: 'shaft' }),
  );
  plate.add(createBoxMesh([0.022, r * 1.8, r * 1.8], opts.plate, { name: 'disc' }));
  group.add(plate);
  return { group, plate };
}

/* ------------------------------------------------------------------ */
/* インジェクタ（上端がレール側、下向きに噴射）                        */
/* ------------------------------------------------------------------ */

export interface InjectorHandle {
  group: THREE.Group;
  /** 噴射口のローカル Y（負値） */
  tipY: number;
}

/** 原点 = レールへの取り付け面。下（-Y）へ伸びる。 */
export function createInjector(opts: {
  body: Mat;
  metal: Mat;
  accent: Mat;
}): InjectorHandle {
  const group = new THREE.Group();
  group.name = 'injector';
  group.add(createBoxMesh([0.09, 0.07, 0.09], opts.accent, { position: [0, 0.02, 0], name: 'connector' }));
  group.add(
    createCylinderMesh(0.075, 0.075, 0.03, opts.metal, {
      position: [0, -0.03, 0],
      radialSegments: 14,
      name: 'collar',
    }),
  );
  group.add(
    createCylinderMesh(0.055, 0.055, 0.2, opts.body, {
      position: [0, -0.14, 0],
      radialSegments: 14,
      name: 'barrel',
    }),
  );
  group.add(
    createCylinderMesh(0.05, 0.02, 0.07, opts.metal, {
      position: [0, -0.275, 0],
      radialSegments: 14,
      name: 'nozzle',
    }),
  );
  group.add(
    createCylinderMesh(0.016, 0.016, 0.03, opts.metal, {
      position: [0, -0.32, 0],
      radialSegments: 8,
      name: 'tip',
    }),
  );
  return { group, tipY: -0.33 };
}

/* ------------------------------------------------------------------ */
/* フューエル・レール（分配管）                                        */
/* ------------------------------------------------------------------ */

/** 原点 = 中心。軸は X 方向。 */
export function createFuelRail(opts: { metal: Mat; length?: number; radius?: number }): THREE.Group {
  const len = opts.length ?? 0.9;
  const r = opts.radius ?? 0.065;
  const group = new THREE.Group();
  group.name = 'fuel-rail';
  group.add(
    createCylinderMesh(r, r, len, opts.metal, {
      rotation: [0, 0, Math.PI / 2],
      radialSegments: 14,
      name: 'rail',
    }),
  );
  for (const s of [-1, 1]) {
    group.add(
      createCylinderMesh(r * 0.55, r * 0.55, 0.08, opts.metal, {
        position: [s * (len / 2 + 0.04), 0, 0],
        rotation: [0, 0, Math.PI / 2],
        radialSegments: 10,
        name: 'end',
      }),
    );
  }
  return group;
}

/* ------------------------------------------------------------------ */
/* 圧力レギュレータ                                                    */
/* ------------------------------------------------------------------ */

/** 原点 = 中心。縦置きシリンダ。 */
export function createRegulator(opts: { body: Mat; cap: Mat }): THREE.Group {
  const group = new THREE.Group();
  group.name = 'pressure-regulator';
  group.add(
    createCylinderMesh(0.09, 0.09, 0.2, opts.body, {
      position: [0, 0.02, 0],
      radialSegments: 16,
      name: 'body',
    }),
  );
  group.add(
    createCylinderMesh(0.05, 0.05, 0.05, opts.cap, {
      position: [0, 0.145, 0],
      radialSegments: 12,
      name: 'cap',
    }),
  );
  group.add(
    createCylinderMesh(0.03, 0.03, 0.1, opts.cap, {
      position: [0, -0.13, 0],
      radialSegments: 10,
      name: 'stub',
    }),
  );
  return group;
}

/* ------------------------------------------------------------------ */
/* ECU（板金箱 + ヒートシンク + LED）                                  */
/* ------------------------------------------------------------------ */

export interface EcuHandle {
  group: THREE.Group;
  setLed(index: number, on: boolean): void;
  ledCount: number;
}

/** 原点 = 箱の中心。正面は +Z、背面に放熱フィン。 */
export function createEcuBox(opts: {
  body: Mat;
  trim: Mat;
  colors?: number[];
  width?: number;
  height?: number;
  depth?: number;
}): EcuHandle {
  const w = opts.width ?? 0.86;
  const h = opts.height ?? 0.56;
  const d = opts.depth ?? 0.14;
  const colors = opts.colors ?? [0x58c4dc, 0xf5a524, 0x4ade80];
  const group = new THREE.Group();
  group.name = 'ecu';
  group.add(createBoxMesh([w, h, d], opts.body, { name: 'case' }));

  for (let i = 0; i < 5; i++) {
    group.add(
      createBoxMesh([0.03, h * 0.78, 0.05], opts.trim, {
        position: [-w * 0.32 + (i * w * 0.64) / 4, 0, -d / 2 - 0.025],
        name: 'fin',
      }),
    );
  }
  group.add(
    createBoxMesh([w * 0.62, 0.07, 0.06], opts.trim, {
      position: [0, -h / 2 - 0.035, 0],
      name: 'connector',
    }),
  );

  const bulbs: THREE.Mesh[] = [];
  for (let i = 0; i < colors.length; i++) {
    const led = createLed({
      color: colors[i],
      radius: 0.04,
      position: [-w * 0.26 + i * 0.13, h * 0.24, d / 2 + 0.03],
      on: false,
    });
    group.add(led.group);
    bulbs.push(led.group.children[0] as THREE.Mesh);
  }
  group.add(
    createBoxMesh([0.05, 0.05, 0.02], opts.trim, {
      position: [w * 0.34, h * 0.24, d / 2 + 0.01],
      name: 'marker',
    }),
  );

  return {
    group,
    ledCount: colors.length,
    setLed: (index: number, on: boolean) => {
      const bulb = bulbs[index];
      if (bulb) setBulb(bulb, colors[index], on);
    },
  };
}

/* ------------------------------------------------------------------ */
/* センサ・ノード（小型ボディ + LED）                                  */
/* ------------------------------------------------------------------ */

export interface SensorNodeHandle {
  group: THREE.Group;
  setOn(on: boolean): void;
  color: number;
}

/** 原点 = ボディ底面の中心。 */
export function createSensorNode(opts: {
  body: Mat;
  color?: number;
  radius?: number;
  height?: number;
}): SensorNodeHandle {
  const color = opts.color ?? 0x58c4dc;
  const r = opts.radius ?? 0.06;
  const h = opts.height ?? 0.12;
  const group = new THREE.Group();
  group.name = 'sensor-node';
  group.add(
    createCylinderMesh(r, r, h, opts.body, {
      position: [0, h / 2, 0],
      radialSegments: 12,
      name: 'body',
    }),
  );
  group.add(
    createCylinderMesh(r * 0.75, r * 0.75, 0.03, opts.body, {
      position: [0, h + 0.015, 0],
      radialSegments: 12,
      name: 'cap',
    }),
  );
  const led = createLed({ color, radius: 0.035, position: [0, h + 0.075, 0], on: false });
  group.add(led.group);
  const bulb = led.group.children[0] as THREE.Mesh;
  return { group, color, setOn: (on: boolean) => setBulb(bulb, color, on) };
}

/* ------------------------------------------------------------------ */
/* 吸気バルブ（ステム + バルブヘッド）                                 */
/* ------------------------------------------------------------------ */

/** 原点 = バルブヘッドの中心。上へステムが伸びる。 */
export function createValve(opts: { metal: Mat; radius?: number }): THREE.Group {
  const r = opts.radius ?? 0.1;
  const group = new THREE.Group();
  group.name = 'intake-valve';
  group.add(
    createCylinderMesh(r, r * 0.86, 0.03, opts.metal, {
      radialSegments: 16,
      name: 'head',
    }),
  );
  group.add(
    createCylinderMesh(0.022, 0.022, 0.32, opts.metal, {
      position: [0, 0.175, 0],
      radialSegments: 8,
      name: 'stem',
    }),
  );
  return group;
}

/* ------------------------------------------------------------------ */
/* 三元触媒（軸は X 方向）                                            */
/* ------------------------------------------------------------------ */

/** 原点 = 中心。 */
export function createCatalyst(opts: {
  body: Mat;
  metal: Mat;
  radius?: number;
  length?: number;
}): THREE.Group {
  const r = opts.radius ?? 0.17;
  const len = opts.length ?? 0.55;
  const group = new THREE.Group();
  group.name = 'catalyst';
  group.add(
    createCylinderMesh(r, r, len, opts.body, {
      rotation: [0, 0, Math.PI / 2],
      radialSegments: 18,
      name: 'shell',
    }),
  );
  for (const s of [-1, 1]) {
    group.add(
      createCylinderMesh(r * 0.92, 0.09, 0.1, opts.metal, {
        position: [s * (len / 2 + 0.05), 0, 0],
        rotation: [0, 0, s > 0 ? -Math.PI / 2 : Math.PI / 2],
        radialSegments: 14,
        name: 'cone',
      }),
    );
    group.add(
      createCylinderMesh(r * 1.04, r * 1.04, 0.04, opts.metal, {
        position: [s * len * 0.28, 0, 0],
        rotation: [0, 0, Math.PI / 2],
        radialSegments: 18,
        name: 'band',
      }),
    );
  }
  return group;
}

/* ------------------------------------------------------------------ */
/* 噴射ミスト（半透明 cone、スケール・不透明度を scene が動かす）      */
/* ------------------------------------------------------------------ */

export function createSprayCone(opts: {
  material: Mat;
  length?: number;
  radius?: number;
}): THREE.Mesh {
  const len = opts.length ?? 0.32;
  const r = opts.radius ?? 0.12;
  return createCylinderMesh(0.02, r, len, opts.material, {
    radialSegments: 14,
    openEnded: true,
    name: 'spray-cone',
  });
}

/** 小さな発光球（燃焼・霧化の目印）。原点 = 中心。 */
export function createGlowBall(opts: {
  material: Mat;
  radius?: number;
  position?: Vec3Tuple;
}): THREE.Mesh {
  return createSphereMesh(opts.radius ?? 0.07, opts.material, {
    segments: 14,
    position: opts.position,
    name: 'glow-ball',
  });
}
