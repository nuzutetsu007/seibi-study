/**
 * fuel-a 共享低多边形零件（fuel-01 / fuel-02 复用）。
 *
 * - 所有 helper 只使用传入的材质（由场景自己 `createMaterials()` 创建），不建立模块级单例。
 * - 几何 / 材质都由场景 `disposeObject(root)` + `disposeMaterials(mats)` 统一释放。
 * - 每个 helper 返回 `group`（坐标系见各函数注释），partId 由场景 `setPartId()` 打上。
 */
import * as THREE from 'three';
import {
  createBoxMesh,
  createContainer,
  createCylinderMesh,
  createLed,
  forEachMaterial,
  type LampHandle,
  type Vec3Tuple,
} from '../../../kit';

type Mat = THREE.Material;

/** 指示灯 bulb 的开关（用当前生效材质，避免高亮克隆后失效） */
export function setBulb(bulb: THREE.Mesh, color: number, on: boolean): void {
  forEachMaterial(bulb, (m) => {
    const sm = m as THREE.MeshStandardMaterial;
    if (sm.emissive) sm.emissiveIntensity = on ? 1.5 : 0.1;
    sm.color.setHex(on ? color : 0x333a44);
  });
}

/* ------------------------------------------------------------------ */
/* 燃料タンク（ガラス剖面 + 液面可変）                                 */
/* ------------------------------------------------------------------ */

export interface FuelTankHandle {
  group: THREE.Group;
  /** 0..1 液位 */
  setLevel(level: number): void;
}

/** 原点 = タンク底面の中心。幅は X、奥行きは Z。 */
export function createFuelTank(opts: {
  width?: number;
  height?: number;
  depth?: number;
  shell: Mat;
  frame: Mat;
  liquid: Mat;
  level?: number;
}): FuelTankHandle {
  const w = opts.width ?? 1.6;
  const h = opts.height ?? 0.8;
  const d = opts.depth ?? 1.0;
  const group = new THREE.Group();
  group.name = 'fuel-tank';

  const body = createContainer({
    shape: 'tank',
    width: w,
    height: h,
    depth: d,
    shellMaterial: opts.shell,
    liquidMaterial: opts.liquid,
    level: opts.level ?? 0.6,
    name: 'tank-body',
  });
  group.add(body.group);

  // 補強バンド（剖面の輪郭）
  for (const sx of [-0.3, 0.3]) {
    group.add(
      createBoxMesh([0.05, h + 0.03, d + 0.03], opts.frame, {
        position: [sx * w, h / 2, 0],
        name: 'strap',
      }),
    );
  }
  // 上ぶた枠 / 給油口 / 底部アウトレット（+X 向き）
  group.add(
    createBoxMesh([w + 0.06, 0.05, d + 0.06], opts.frame, {
      position: [0, h + 0.02, 0],
      name: 'rim',
    }),
  );
  group.add(
    createCylinderMesh(0.06, 0.06, 0.1, opts.frame, {
      position: [-w * 0.34, h + 0.08, 0],
      radialSegments: 12,
      name: 'filler-neck',
    }),
  );
  group.add(
    createCylinderMesh(0.045, 0.045, 0.12, opts.frame, {
      position: [w * 0.38, 0.05, 0],
      rotation: [0, 0, Math.PI / 2],
      radialSegments: 10,
      name: 'outlet',
    }),
  );
  return { group, setLevel: (level: number) => body.setLevel(level) };
}

/* ------------------------------------------------------------------ */
/* 燃料ポンプ（ケーシング剖面 + 回転インペラ）                         */
/* ------------------------------------------------------------------ */

export interface FuelPumpHandle {
  group: THREE.Group;
  /** 回転させるインペラ（rotation.y） */
  rotor: THREE.Group;
}

/** 原点 = ストレーナ底面の中心。上向きに伸び、上端から横向きに吐出口。 */
export function createFuelPump(opts: {
  shell: Mat;
  metal: Mat;
  rotor: Mat;
  radius?: number;
  height?: number;
}): FuelPumpHandle {
  const r = opts.radius ?? 0.1;
  const h = opts.height ?? 0.5;
  const group = new THREE.Group();
  group.name = 'fuel-pump';

  group.add(
    createBoxMesh([r * 2.4, 0.05, r * 2.4], opts.metal, { position: [0, 0.025, 0], name: 'strainer' }),
  );
  group.add(
    createCylinderMesh(r, r, h, opts.shell, {
      position: [0, h / 2, 0],
      radialSegments: 18,
      openEnded: true,
      name: 'casing',
    }),
  );
  group.add(
    createCylinderMesh(r * 1.06, r * 1.06, 0.045, opts.metal, {
      position: [0, 0.07, 0],
      radialSegments: 18,
      name: 'end-lower',
    }),
  );
  group.add(
    createCylinderMesh(r * 1.06, r * 1.06, 0.045, opts.metal, {
      position: [0, h - 0.03, 0],
      radialSegments: 18,
      name: 'end-upper',
    }),
  );
  group.add(
    createCylinderMesh(r * 0.42, r * 0.42, 0.16, opts.metal, {
      position: [0, h + 0.05, 0],
      radialSegments: 12,
      name: 'outlet',
    }),
  );

  const rotor = new THREE.Group();
  rotor.name = 'rotor';
  rotor.position.set(0, h * 0.56, 0);
  rotor.add(
    createCylinderMesh(r * 0.28, r * 0.28, 0.07, opts.rotor, {
      radialSegments: 12,
      name: 'hub',
    }),
  );
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const blade = createBoxMesh([r * 0.8, 0.05, 0.018], opts.rotor, {
      position: [Math.cos(a) * r * 0.42, 0, Math.sin(a) * r * 0.42],
      rotation: [0, -a, 0],
      name: 'blade',
    });
    rotor.add(blade);
  }
  group.add(rotor);

  return { group, rotor };
}

/* ------------------------------------------------------------------ */
/* インライン燃料フィルタ（軸は X 方向）                               */
/* ------------------------------------------------------------------ */

export interface InlineFilterHandle {
  group: THREE.Group;
  /** 両端ニップルの間隔（配管をつなぐときの目安） */
  halfLength: number;
}

/** 原点 = 中心。円筒の軸は X 方向。 */
export function createInlineFilter(opts: {
  shell: Mat;
  metal: Mat;
  element: Mat;
  radius?: number;
  length?: number;
}): InlineFilterHandle {
  const r = opts.radius ?? 0.13;
  const len = opts.length ?? 0.44;
  const group = new THREE.Group();
  group.name = 'fuel-filter';

  group.add(
    createCylinderMesh(r, r, len, opts.shell, {
      rotation: [0, 0, Math.PI / 2],
      radialSegments: 18,
      name: 'canister',
    }),
  );
  group.add(
    createCylinderMesh(r * 0.6, r * 0.6, len * 0.62, opts.element, {
      rotation: [0, 0, Math.PI / 2],
      radialSegments: 14,
      name: 'element',
    }),
  );
  for (const s of [-1, 1]) {
    group.add(
      createCylinderMesh(r * 1.06, r * 1.06, 0.05, opts.metal, {
        position: [(s * len) / 2, 0, 0],
        rotation: [0, 0, Math.PI / 2],
        radialSegments: 18,
        name: 'cap',
      }),
    );
    group.add(
      createCylinderMesh(0.05, 0.05, 0.1, opts.metal, {
        position: [s * (len / 2 + 0.05), 0, 0],
        rotation: [0, 0, Math.PI / 2],
        radialSegments: 10,
        name: 'nipple',
      }),
    );
  }
  return { group, halfLength: len / 2 + 0.1 };
}

/* ------------------------------------------------------------------ */
/* チャコール・キャニスタ（活性炭罐）                                  */
/* ------------------------------------------------------------------ */

/** 原点 = 底面の中心。 */
export function createCanister(opts: {
  body: Mat;
  band: Mat;
  radius?: number;
  height?: number;
}): THREE.Group {
  const r = opts.radius ?? 0.2;
  const h = opts.height ?? 0.5;
  const group = new THREE.Group();
  group.name = 'canister';
  group.add(
    createCylinderMesh(r, r, h, opts.body, {
      position: [0, h / 2, 0],
      radialSegments: 18,
      name: 'shell',
    }),
  );
  for (const y of [h * 0.28, h * 0.72]) {
    group.add(
      createCylinderMesh(r * 1.04, r * 1.04, 0.04, opts.band, {
        position: [0, y, 0],
        radialSegments: 18,
        name: 'band',
      }),
    );
  }
  group.add(
    createCylinderMesh(r * 0.28, r * 0.28, 0.1, opts.band, {
      position: [0, h + 0.05, 0],
      radialSegments: 10,
      name: 'port',
    }),
  );
  return group;
}

/* ------------------------------------------------------------------ */
/* キャブレタ（ベンチュリ + フロート室 + スロットル・バルブ）          */
/* ------------------------------------------------------------------ */

export interface CarburetorHandle {
  group: THREE.Group;
  /** スロットル・バルブ（rotation.z で開閉） */
  plate: THREE.Group;
  /** 喉の低圧部（霧化の見せ場） */
  throat: Vec3Tuple;
}

/** 原点 = バレル底面の中心。上へ吸気が流れる（下から上）。 */
export function createCarburetor(opts: {
  barrel: Mat;
  metal: Mat;
  jet: Mat;
  fuel: Mat;
  float: Mat;
  chamber: Mat;
}): CarburetorHandle {
  const group = new THREE.Group();
  group.name = 'carburetor';

  group.add(
    createCylinderMesh(0.24, 0.24, 0.05, opts.metal, {
      position: [0, 0.025, 0],
      radialSegments: 16,
      name: 'flange-lower',
    }),
  );
  group.add(
    createCylinderMesh(0.13, 0.23, 0.3, opts.barrel, {
      position: [0, 0.18, 0],
      radialSegments: 20,
      name: 'venturi-lower',
    }),
  );
  group.add(
    createCylinderMesh(0.13, 0.13, 0.12, opts.barrel, {
      position: [0, 0.39, 0],
      radialSegments: 20,
      name: 'throat',
    }),
  );
  group.add(
    createCylinderMesh(0.23, 0.13, 0.3, opts.barrel, {
      position: [0, 0.6, 0],
      radialSegments: 20,
      name: 'venturi-upper',
    }),
  );
  group.add(
    createCylinderMesh(0.24, 0.24, 0.05, opts.metal, {
      position: [0, 0.775, 0],
      radialSegments: 16,
      name: 'flange-upper',
    }),
  );

  // ジェット（喉の細い所へ差し込む真鍮ノズル）
  group.add(
    createCylinderMesh(0.02, 0.02, 0.13, opts.jet, {
      position: [-0.085, 0.39, 0],
      rotation: [0, 0, Math.PI / 2],
      radialSegments: 10,
      name: 'jet',
    }),
  );

  // スロットル・バルブ（horizontal → vertical に回転して開く）
  const plate = new THREE.Group();
  plate.name = 'throttle-valve';
  plate.position.set(0, 0.56, 0);
  plate.add(
    createCylinderMesh(0.018, 0.018, 0.3, opts.metal, {
      rotation: [0, 0, Math.PI / 2],
      radialSegments: 8,
      name: 'shaft',
    }),
  );
  plate.add(createBoxMesh([0.2, 0.02, 0.2], opts.metal, { name: 'disc' }));
  group.add(plate);

  // フロート室（フロートとニードル・バルブで液面を一定に保つ）
  const chamber = new THREE.Group();
  chamber.name = 'float-chamber';
  chamber.position.set(0.36, 0, 0);
  chamber.add(
    createBoxMesh([0.34, 0.32, 0.3], opts.chamber, { position: [0, 0.2, 0], name: 'shell' }),
  );
  chamber.add(
    createBoxMesh([0.3, 0.14, 0.26], opts.fuel, { position: [0, 0.11, 0], name: 'liquid' }),
  );
  chamber.add(
    createBoxMesh([0.22, 0.04, 0.2], opts.float, { position: [0, 0.21, 0], name: 'float' }),
  );
  chamber.add(
    createCylinderMesh(0.016, 0.016, 0.1, opts.jet, {
      position: [0.08, 0.32, 0],
      radialSegments: 8,
      name: 'needle',
    }),
  );
  group.add(chamber);

  return { group, plate, throat: [0, 0.39, 0] };
}

/* ------------------------------------------------------------------ */
/* カーボン・キャニスタ〜吸気へ戻すパージ・バルブ                      */
/* ------------------------------------------------------------------ */

export interface PurgeValveHandle {
  group: THREE.Group;
  led: LampHandle;
  bulb: THREE.Mesh;
  color: number;
  setOn(on: boolean): void;
}

/** 原点 = バルブ中心。 */
export function createPurgeValve(opts: { body: Mat; color?: number }): PurgeValveHandle {
  const color = opts.color ?? 0x4ade80;
  const group = new THREE.Group();
  group.name = 'purge-valve';
  group.add(createBoxMesh([0.16, 0.14, 0.14], opts.body, { name: 'body' }));
  const led = createLed({ color, radius: 0.035, position: [0, 0.11, 0], on: false });
  group.add(led.group);
  const bulb = led.group.getObjectByName('bulb') as THREE.Mesh | undefined;
  const setOn = (on: boolean): void => {
    if (bulb) setBulb(bulb, color, on);
    else led.setOn(on);
  };
  return { group, led, bulb: bulb ?? (led.group.children[0] as THREE.Mesh), color, setOn };
}
