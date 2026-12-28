/**
 * mat-04 / mat-05 共享道具（材料样品架、涂装层剖面、车间安全道具）。
 *
 * - 全部程序化低多边形，无外部资源。
 * - 材质由调用方传入的 `mats`（createMaterials() 的实例，场景自己持有，不要模块级单例）；
 *   需要单独颜色的部件在 helper 内部创建材质并挂到网格上，由 disposeObject(root) 递归释放。
 * - helper 不创建 CanvasTexture / rAF / 定时器；动画（风扇等）由场景 update 驱动。
 */
import * as THREE from 'three';
import {
  createBoxMesh,
  createCylinderMesh,
  createContainer,
  createSphereMesh,
  createTorusMesh,
  createWheel,
  forEachMaterial,
  type MaterialSet,
} from '../../../kit';

function plainMat(color: number, metalness = 0.2, roughness = 0.6): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness });
}

/* ------------------------------------------------------------------ */
/* mat-04：材料样品                                                      */
/* ------------------------------------------------------------------ */

export type SpecimenKind =
  | 'steel'
  | 'castIron'
  | 'aluminum'
  | 'copper'
  | 'rubber'
  | 'plastic'
  | 'glass';

/** 单个材料样品（group 原点 = 样品底面中心，可直接放在层架上） */
export function createSpecimen(kind: SpecimenKind, mats: MaterialSet): THREE.Group {
  const g = new THREE.Group();
  g.name = `specimen-${kind}`;
  // 台座（平面 y=0 为样品底面）
  g.add(createBoxMesh([0.32, 0.022, 0.26], mats.steelDark, { position: [0, 0.011, 0], name: 'base' }));
  const top = 0.022;

  switch (kind) {
    case 'steel': {
      g.add(createBoxMesh([0.24, 0.05, 0.19], mats.steel, { position: [0, top + 0.025, 0], name: 'plate' }));
      g.add(
        createBoxMesh([0.24, 0.1, 0.025], mats.steel, { position: [0, top + 0.05, -0.085], name: 'flange' }),
      );
      break;
    }
    case 'castIron': {
      g.add(createBoxMesh([0.2, 0.12, 0.17], mats.castIron, { position: [0, top + 0.06, 0], name: 'block' }));
      g.add(
        createCylinderMesh(0.05, 0.05, 0.05, mats.castIron, {
          position: [0, top + 0.145, 0],
          radialSegments: 16,
          name: 'boss',
        }),
      );
      break;
    }
    case 'aluminum': {
      g.add(
        createCylinderMesh(0.1, 0.1, 0.055, mats.aluminum, {
          position: [0, top + 0.028, 0],
          radialSegments: 20,
          name: 'disc',
        }),
      );
      g.add(
        createCylinderMesh(0.035, 0.035, 0.085, mats.aluminum, {
          position: [0, top + 0.06, 0],
          radialSegments: 14,
          name: 'hub',
        }),
      );
      break;
    }
    case 'copper': {
      // 電線のコイル（輪）＋ 銅の角材
      g.add(
        createTorusMesh(0.085, 0.02, mats.copper, {
          position: [0, top + 0.02, -0.03],
          rotation: [Math.PI / 2, 0, 0],
          radialSegments: 10,
          tubularSegments: 20,
          name: 'wire',
        }),
      );
      g.add(createBoxMesh([0.16, 0.03, 0.055], mats.copper, { position: [0, top + 0.015, 0.08], name: 'bar' }));
      break;
    }
    case 'rubber': {
      // ブッシュ（輪）＋ ホース
      g.add(
        createTorusMesh(0.08, 0.035, mats.rubber, {
          position: [0, top + 0.035, -0.04],
          rotation: [Math.PI / 2, 0, 0],
          radialSegments: 10,
          tubularSegments: 20,
          name: 'bushing',
        }),
      );
      g.add(
        createCylinderMesh(0.03, 0.03, 0.15, mats.rubber, {
          position: [0, top + 0.03, 0.075],
          rotation: [0, 0, Math.PI / 2],
          radialSegments: 12,
          name: 'hose',
        }),
      );
      break;
    }
    case 'plastic': {
      g.add(createBoxMesh([0.22, 0.09, 0.15], mats.plastic, { position: [0, top + 0.045, 0], name: 'body' }));
      g.add(
        createCylinderMesh(0.028, 0.028, 0.1, mats.plastic, {
          position: [0, top + 0.14, 0],
          radialSegments: 12,
          name: 'runner',
        }),
      );
      break;
    }
    case 'glass': {
      // 合わせガラス：2 枚のガラス＋中間膜
      g.add(
        createBoxMesh([0.24, 0.17, 0.008], mats.glass, {
          position: [0, top + 0.085, 0.007],
          name: 'pane-a',
        }),
      );
      g.add(
        createBoxMesh([0.24, 0.17, 0.008], mats.glass, {
          position: [0, top + 0.085, -0.007],
          name: 'pane-b',
        }),
      );
      g.add(
        createBoxMesh([0.24, 0.17, 0.006], mats.cutaway, { position: [0, top + 0.085, 0], name: 'film' }),
      );
      break;
    }
    default:
      break;
  }
  return g;
}

/** 材料样品架的几何参数（层架面 = shelfYs 对应的高度） */
export const SAMPLE_RACK = {
  width: 2.7,
  depth: 0.5,
  shelfYs: [0.62, 1.16],
} as const;

/** 材料样品架（层架顶面在 y = shelfYs，未打 partId，由场景给样品打 id） */
export function createSampleRack(mats: MaterialSet): THREE.Group {
  const { width, depth, shelfYs } = SAMPLE_RACK;
  const g = new THREE.Group();
  g.name = 'sample-rack';
  const frame = mats.steelDark;
  const backH = 1.5;

  g.add(createBoxMesh([width, backH, 0.04], frame, { position: [0, backH / 2, -depth / 2 + 0.02], name: 'back' }));
  for (const sx of [-1, 1]) {
    g.add(
      createBoxMesh([0.05, backH, depth], frame, {
        position: [sx * (width / 2 - 0.025), backH / 2, 0],
        name: 'side',
      }),
    );
  }
  for (const sy of shelfYs) {
    g.add(createBoxMesh([width - 0.1, 0.035, depth - 0.04], mats.bench, { position: [0, sy - 0.0175, 0], name: 'shelf' }));
  }
  g.add(createBoxMesh([width, 0.06, depth], frame, { position: [0, 0.03, 0], name: 'plinth' }));
  return g;
}

/* ------------------------------------------------------------------ */
/* mat-04：車体パネルの塗装層（下塗り・中塗り・上塗り）                    */
/* ------------------------------------------------------------------ */

export type PaintLayerKey = 'primer' | 'mid' | 'top';

export interface PaintPanelHandle {
  group: THREE.Group;
  /** 各層（group 原点 = 層の上端中央 → followPart のラベルが上に来る） */
  layers: Record<'steel' | PaintLayerKey, THREE.Group>;
  /** 0 = 密着した板、1 = 層を前へ分離して断面を見せる */
  setSpread(t: number): void;
  setFocus(layer: 'all' | PaintLayerKey): void;
}

const PANEL_W = 0.9;
const PANEL_H = 0.55;
const PANEL_BASE = 0.04; // 台座の上面
const PANEL_TOP = PANEL_BASE + PANEL_H;

function makeLayer(
  name: string,
  thickness: number,
  material: THREE.MeshStandardMaterial,
  startZ: number,
): { group: THREE.Group; mesh: THREE.Mesh; startZ: number } {
  const group = new THREE.Group();
  group.name = `layer-${name}`;
  group.position.set(0, PANEL_TOP, startZ);
  const mesh = createBoxMesh([PANEL_W, PANEL_H, thickness], material, {
    position: [0, -PANEL_H / 2, 0],
    name: `layer-${name}-mesh`,
  });
  group.add(mesh);
  return { group, mesh, startZ };
}

/** 車体鋼板＋塗膜三層（下塗り・中塗り・上塗り）の剖面模型。group 原点 = 台座底面。 */
export function createPaintPanel(): PaintPanelHandle {
  const group = new THREE.Group();
  group.name = 'paint-panel';

  // 台座（鋼板と層を支える）
  group.add(createBoxMesh([PANEL_W + 0.16, PANEL_BASE, 0.34], plainMat(0x5c6672, 0.6, 0.55), {
    position: [0, PANEL_BASE / 2, 0.02],
    name: 'stand',
  }));

  const steel = makeLayer('steel', 0.03, plainMat(0x9aa6b2, 0.85, 0.35), 0);
  const primer = makeLayer('primer', 0.012, plainMat(0x6f8fa8, 0.1, 0.75), 0.03);
  const mid = makeLayer('mid', 0.016, plainMat(0xbfc8d2, 0.1, 0.65), 0.055);
  const top = makeLayer('top', 0.012, plainMat(0x2f6fd0, 0.25, 0.3), 0.08);
  group.add(steel.group, primer.group, mid.group, top.group);

  const coated = [primer, mid, top];
  const all: { key: 'steel' | PaintLayerKey; mesh: THREE.Mesh }[] = [
    { key: 'steel', mesh: steel.mesh },
    { key: 'primer', mesh: primer.mesh },
    { key: 'mid', mesh: mid.mesh },
    { key: 'top', mesh: top.mesh },
  ];

  const setSpread = (t: number): void => {
    const s = Math.min(1, Math.max(0, t));
    steel.group.position.z = steel.startZ;
    for (let i = 0; i < coated.length; i++) {
      // 前の層ほど大きく前へ離す
      coated[i].group.position.z = coated[i].startZ + (0.1 + 0.08 * i) * s + 0.14 * i * s;
    }
  };

  const setFocus = (layer: 'all' | PaintLayerKey): void => {
    for (const item of all) {
      const on = layer !== 'all' && item.key === layer;
      forEachMaterial(item.mesh, (m) => {
        const sm = m as THREE.MeshStandardMaterial;
        if (sm.emissive) {
          sm.emissive.setHex(on ? 0x58c4dc : 0x000000);
          sm.emissiveIntensity = on ? 0.4 : 0;
        }
      });
      item.mesh.scale.set(on ? 1.06 : 1, on ? 1.06 : 1, 1);
    }
  };

  setSpread(0.12);

  return {
    group,
    layers: {
      steel: steel.group,
      primer: primer.group,
      mid: mid.group,
      top: top.group,
    },
    setSpread,
    setFocus,
  };
}

/** 塗料缶・うすめ液（有機溶剤を含む） */
export function createPaintCans(mats: MaterialSet): THREE.Group {
  const g = new THREE.Group();
  g.name = 'paint-cans';
  const canMat = plainMat(0xc9ced6, 0.75, 0.4);
  g.add(createCylinderMesh(0.085, 0.085, 0.17, canMat, { position: [0, 0.085, 0], radialSegments: 18, name: 'can' }));
  g.add(
    createCylinderMesh(0.089, 0.089, 0.03, plainMat(0x2f6fd0, 0.3, 0.5), {
      position: [0, 0.12, 0],
      radialSegments: 18,
      name: 'can-band',
    }),
  );
  g.add(
    createCylinderMesh(0.072, 0.072, 0.012, mats.steelDark, {
      position: [0, 0.176, 0],
      radialSegments: 16,
      name: 'lid',
    }),
  );
  g.add(
    createCylinderMesh(0.06, 0.06, 0.12, canMat, {
      position: [0.2, 0.06, 0.05],
      radialSegments: 16,
      name: 'thinner-can',
    }),
  );
  g.add(
    createCylinderMesh(0.04, 0.04, 0.03, plainMat(0xf5a524, 0.4, 0.4), {
      position: [0.2, 0.135, 0.05],
      radialSegments: 12,
      name: 'thinner-cap',
    }),
  );
  return g;
}

/* ------------------------------------------------------------------ */
/* mat-05：整備工場の安全衛生道具                                        */
/* ------------------------------------------------------------------ */

/** 保護具ステーション（保護メガネ・手袋・保護マスク・耳栓・作業着・安全靴）。原点 = ボード中央。 */
export function createPpeStation(mats: MaterialSet): THREE.Group {
  const g = new THREE.Group();
  g.name = 'ppe-station';
  g.add(createBoxMesh([1.25, 0.98, 0.04], mats.bench, { position: [0, 0, 0], name: 'board' }));
  // ボードの枠
  g.add(createBoxMesh([1.3, 0.05, 0.06], mats.steelDark, { position: [0, 0.5, 0.01], name: 'rail-top' }));
  g.add(createBoxMesh([1.3, 0.05, 0.06], mats.steelDark, { position: [0, -0.5, 0.01], name: 'rail-bottom' }));

  const front = 0.06;
  // 保護メガネ（レンズ＋ストラップ）
  g.add(
    createTorusMesh(0.115, 0.012, mats.rubber, { position: [-0.38, 0.26, front], name: 'goggle-strap' }),
  );
  for (const sx of [-1, 1]) {
    g.add(
      createCylinderMesh(0.062, 0.062, 0.022, mats.glass, {
        position: [-0.38 + sx * 0.07, 0.26, front],
        rotation: [Math.PI / 2, 0, 0],
        radialSegments: 16,
        name: 'goggle-lens',
      }),
    );
  }
  // 手袋（左右）
  const gloveMat = plainMat(0xc9a06a, 0.05, 0.85);
  for (const sx of [-1, 1]) {
    const gx = 0.06 + sx * 0.09;
    g.add(createBoxMesh([0.11, 0.15, 0.03], gloveMat, { position: [gx, 0.26, front], name: 'glove' }));
    g.add(createBoxMesh([0.04, 0.06, 0.03], gloveMat, { position: [gx + sx * 0.07, 0.3, front], name: 'glove-thumb' }));
  }
  // 保護マスク
  const maskMat = plainMat(0xe8eef4, 0.05, 0.8);
  g.add(createSphereMesh(0.075, maskMat, { position: [0.42, 0.26, front], name: 'mask' }));
  g.add(createBoxMesh([0.05, 0.03, 0.02], mats.steelDark, { position: [0.42, 0.2, front + 0.02], name: 'mask-valve' }));
  for (const sx of [-1, 1]) {
    g.add(createBoxMesh([0.1, 0.012, 0.012], mats.rubber, { position: [0.42 + sx * 0.11, 0.28, front - 0.01], name: 'mask-strap' }));
  }
  // 耳栓（左右）
  const plugMat = plainMat(0xf5a524, 0.1, 0.6);
  for (const sx of [-1, 1]) {
    g.add(
      createCylinderMesh(0.024, 0.018, 0.1, plugMat, {
        position: [-0.38 + sx * 0.05, -0.08, front],
        radialSegments: 10,
        name: 'earplug',
      }),
    );
  }
  // 作業着（上着）
  const jacketMat = plainMat(0x3b5f8f, 0.05, 0.8);
  g.add(createBoxMesh([0.22, 0.28, 0.05], jacketMat, { position: [0.05, -0.16, front], name: 'jacket' }));
  for (const sx of [-1, 1]) {
    g.add(
      createBoxMesh([0.07, 0.18, 0.05], jacketMat, {
        position: [0.05 + sx * 0.145, -0.12, front],
        rotation: [0, 0, sx * 0.22],
        name: 'jacket-sleeve',
      }),
    );
  }
  // 安全靴
  const bootMat = plainMat(0x2c3138, 0.15, 0.7);
  for (const sx of [-1, 1]) {
    g.add(createBoxMesh([0.1, 0.1, 0.16], bootMat, { position: [0.42 + sx * 0.07, -0.3, front], name: 'boot' }));
  }
  return g;
}

/** 消火器 */
export function createFireExtinguisher(mats: MaterialSet): THREE.Group {
  const g = new THREE.Group();
  g.name = 'fire-extinguisher';
  const red = plainMat(0xc4322c, 0.35, 0.45);
  g.add(createCylinderMesh(0.09, 0.09, 0.02, mats.steelDark, { position: [0, 0.01, 0], radialSegments: 16, name: 'foot' }));
  g.add(createCylinderMesh(0.075, 0.075, 0.34, red, { position: [0, 0.19, 0], radialSegments: 18, name: 'body' }));
  g.add(createCylinderMesh(0.05, 0.075, 0.06, red, { position: [0, 0.39, 0], radialSegments: 18, name: 'shoulder' }));
  g.add(createCylinderMesh(0.022, 0.022, 0.07, mats.steelDark, { position: [0, 0.44, 0], radialSegments: 10, name: 'valve' }));
  g.add(createBoxMesh([0.14, 0.025, 0.04], mats.steelDark, { position: [0.045, 0.48, 0], name: 'lever' }));
  g.add(
    createCylinderMesh(0.014, 0.014, 0.22, mats.rubber, {
      position: [0.095, 0.33, 0],
      rotation: [0, 0, 0.35],
      radialSegments: 8,
      name: 'hose',
    }),
  );
  return g;
}

/** フロアジャッキ（千斤顶）。原点 = 床面、サドル高さ ≈ 0.53。 */
export function createJack(mats: MaterialSet): THREE.Group {
  const g = new THREE.Group();
  g.name = 'jack';
  const body = plainMat(0xb8352f, 0.4, 0.5);
  g.add(createBoxMesh([0.46, 0.06, 0.24], body, { position: [0, 0.05, 0], name: 'base' }));
  for (const sz of [-1, 1]) {
    g.add(
      createCylinderMesh(0.05, 0.05, 0.045, mats.rubber, {
        position: [0.15, 0.05, sz * 0.11],
        rotation: [Math.PI / 2, 0, 0],
        radialSegments: 14,
        name: 'wheel',
      }),
    );
    g.add(
      createCylinderMesh(0.035, 0.035, 0.04, mats.rubber, {
        position: [-0.19, 0.035, sz * 0.1],
        rotation: [Math.PI / 2, 0, 0],
        radialSegments: 12,
        name: 'caster',
      }),
    );
  }
  // 起升臂
  g.add(
    createBoxMesh([0.54, 0.05, 0.1], mats.steelDark, {
      position: [0.08, 0.3, 0],
      rotation: [0, 0, 0.62],
      name: 'arm',
    }),
  );
  // サドル
  g.add(createCylinderMesh(0.07, 0.07, 0.03, mats.steelDark, { position: [0.33, 0.53, 0], radialSegments: 16, name: 'saddle' }));
  // 手柄
  g.add(
    createCylinderMesh(0.018, 0.018, 0.5, mats.rubber, {
      position: [-0.34, 0.3, 0],
      rotation: [0, 0, -0.5],
      radialSegments: 8,
      name: 'handle',
    }),
  );
  return g;
}

/** ジャッキスタンド（支架）。原点 = 床面、顶托高度 ≈ height。 */
export function createJackStand(mats: MaterialSet, height = 0.6): THREE.Group {
  const g = new THREE.Group();
  g.name = 'jack-stand';
  const mat = plainMat(0xd9a02b, 0.4, 0.5);
  g.add(createBoxMesh([0.24, 0.04, 0.24], mat, { position: [0, 0.02, 0], name: 'base' }));
  g.add(
    createCylinderMesh(0.035, 0.045, height - 0.1, mat, {
      position: [0, 0.04 + (height - 0.1) / 2, 0],
      radialSegments: 14,
      name: 'post',
    }),
  );
  g.add(createBoxMesh([0.17, 0.04, 0.13], mat, { position: [0, height - 0.03, 0], name: 'saddle' }));
  g.add(
    createCylinderMesh(0.014, 0.014, 0.11, mats.steelDark, {
      position: [0, height * 0.62, 0],
      rotation: [Math.PI / 2, 0, 0],
      radialSegments: 8,
      name: 'pin',
    }),
  );
  return g;
}

/** 車止め（挡块） */
export function createWheelChock(mats: MaterialSet): THREE.Group {
  const g = new THREE.Group();
  g.name = 'wheel-chock';
  const mat = plainMat(0xd9a02b, 0.3, 0.65);
  g.add(createBoxMesh([0.22, 0.09, 0.16], mat, { position: [0, 0.045, 0], name: 'body' }));
  g.add(
    createBoxMesh([0.12, 0.06, 0.16], mat, {
      position: [0.15, 0.03, 0],
      rotation: [0, 0, -0.3],
      name: 'toe',
    }),
  );
  return g;
}

export interface VentHoodHandle {
  group: THREE.Group;
  /** ファン（update で rotation.y を回す） */
  fan: THREE.Group;
}

/** 局所排気装置（フード＋ダクト＋ファン）。原点 = フード下端中央。 */
export function createVentHood(mats: MaterialSet): VentHoodHandle {
  const group = new THREE.Group();
  group.name = 'vent-hood';
  // フード（下向きコーン）
  group.add(
    createCylinderMesh(0.16, 0.62, 0.36, mats.steelDark, {
      position: [0, 0.18, 0],
      radialSegments: 20,
      openEnded: true,
      name: 'hood',
    }),
  );
  // ダクト
  group.add(
    createCylinderMesh(0.15, 0.15, 0.7, mats.steelDark, {
      position: [0, 0.71, 0],
      radialSegments: 16,
      name: 'duct',
    }),
  );
  // ファン
  const fan = new THREE.Group();
  fan.name = 'fan';
  fan.position.set(0, 0.42, 0);
  fan.add(createCylinderMesh(0.05, 0.05, 0.06, mats.steel, { radialSegments: 12, name: 'fan-hub' }));
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    fan.add(
      createBoxMesh([0.2, 0.015, 0.075], mats.aluminum, {
        position: [Math.cos(a) * 0.11, 0, Math.sin(a) * 0.11],
        rotation: [0.35, -a, 0],
        name: 'fan-blade',
      }),
    );
  }
  group.add(fan);
  return { group, fan };
}

/** 廃油・廃液の分別回収ステーション（ドラム 2 本＋電解液ボトル＋漏れ受けトレー） */
export interface WasteStationHandle {
  group: THREE.Group;
  drums: { setLevel(level: number): void }[];
}

export function createWasteStation(mats: MaterialSet): WasteStationHandle {
  const group = new THREE.Group();
  group.name = 'waste-station';
  group.add(createBoxMesh([1.5, 0.05, 0.72], mats.steelDark, { position: [0, 0.025, 0], name: 'tray' }));

  const oil = createContainer({
    shape: 'drum',
    radius: 0.17,
    height: 0.46,
    shellMaterial: mats.steelDark,
    liquidColor: 0xf5a524,
    level: 0.7,
    name: 'waste-oil',
  });
  oil.group.position.set(-0.46, 0.05, 0);
  const liquid = createContainer({
    shape: 'drum',
    radius: 0.17,
    height: 0.46,
    shellMaterial: mats.steelDark,
    liquidColor: 0x4fb3e8,
    level: 0.55,
    name: 'waste-liquid',
  });
  liquid.group.position.set(0, 0.05, 0);
  const electrolyte = createContainer({
    shape: 'bottle',
    radius: 0.1,
    height: 0.34,
    shellMaterial: mats.plastic,
    liquidColor: 0xd64545,
    level: 0.5,
    name: 'waste-electrolyte',
  });
  electrolyte.group.position.set(0.44, 0.05, 0);

  group.add(oil.group, liquid.group, electrolyte.group);
  return { group, drums: [oil, liquid, electrolyte] };
}

/** 冷媒回収機（エアコンの冷媒を専用回収機で回収する） */
export function createRefrigerantRecovery(mats: MaterialSet): THREE.Group {
  const g = new THREE.Group();
  g.name = 'refrigerant-recovery';
  g.add(createBoxMesh([0.52, 0.36, 0.36], mats.steelDark, { position: [0, 0.24, 0], name: 'body' }));
  // 回収タンク
  const tankMat = plainMat(0x3a86b8, 0.5, 0.35);
  g.add(createCylinderMesh(0.1, 0.1, 0.28, tankMat, { position: [-0.14, 0.56, 0], radialSegments: 16, name: 'tank' }));
  g.add(createSphereMesh(0.1, tankMat, { position: [-0.14, 0.7, 0], segments: 14, name: 'tank-cap' }));
  // ホース
  g.add(
    createCylinderMesh(0.016, 0.016, 0.5, mats.rubber, {
      position: [0.24, 0.4, 0.02],
      rotation: [0, 0, 0.25],
      radialSegments: 8,
      name: 'hose',
    }),
  );
  // キャスター
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      g.add(
        createCylinderMesh(0.05, 0.05, 0.04, mats.rubber, {
          position: [sx * 0.2, 0.05, sz * 0.15],
          rotation: [Math.PI / 2, 0, 0],
          radialSegments: 12,
          name: 'caster',
        }),
      );
    }
  }
  return g;
}

/** 油汚れ（床の油だまり）。原点 = 床面、scenario で visible を切り替える。 */
export function createSpill(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'oil-spill';
  const oil = new THREE.MeshStandardMaterial({ color: 0x1c1712, metalness: 0.35, roughness: 0.12 });
  g.add(createCylinderMesh(0.42, 0.45, 0.01, oil, { position: [0, 0.006, 0], radialSegments: 20, name: 'puddle' }));
  g.add(
    createCylinderMesh(0.14, 0.16, 0.008, oil, {
      position: [0.46, 0.005, 0.16],
      radialSegments: 14,
      name: 'puddle-small',
    }),
  );
  g.add(
    createCylinderMesh(0.08, 0.09, 0.008, oil, {
      position: [-0.36, 0.005, -0.24],
      radialSegments: 12,
      name: 'puddle-drip',
    }),
  );
  return g;
}

/** 簡易な乗用車（座標原点 = 車体中心の床面、車長は X 方向） */
export function createSimpleCar(mats: MaterialSet): THREE.Group {
  const g = new THREE.Group();
  g.name = 'car';
  g.add(createBoxMesh([2.8, 0.42, 1.4], mats.steel, { position: [0, 0.62, 0], name: 'body-lower' }));
  g.add(createBoxMesh([1.5, 0.42, 1.3], mats.steel, { position: [-0.15, 1.04, 0], name: 'cabin' }));
  g.add(createBoxMesh([1.36, 0.28, 1.32], mats.glass, { position: [-0.15, 1.08, 0], name: 'windows' }));
  for (const sx of [-1, 1]) {
    g.add(createBoxMesh([0.08, 0.2, 1.44], mats.plastic, { position: [sx * 1.42, 0.6, 0], name: 'bumper' }));
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const wheel = createWheel({
        radius: 0.3,
        width: 0.2,
        tireMaterial: mats.rubber,
        rimMaterial: mats.aluminum,
        hubMaterial: mats.steelDark,
        name: 'wheel',
      });
      wheel.position.set(sx * 0.95, 0.3, sz * 0.72);
      g.add(wheel);
    }
  }
  return g;
}
