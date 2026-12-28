/**
 * garage シーン本体のビルド（低ポリゴンの整備工場ジオラマ）。
 *
 * 構成：
 *   ・床（発光の縁取り）+ 奥の壁 + 左の袖壁 + 吊り下げ作業灯
 *   ・中央：整備台（ペデスタル）の上でゆっくり回るエンジン剖面（分解スライダー対応）
 *   ・左：作業台 + 工具壁（レンチ / ドライバー / ハンマー）
 *   ・右：四柱リフトに載ったクルマ
 *   ・手前：第 1〜8 章の 8 つの発光地標（数字プレート付き。第 1 章だけアンバー）
 *
 * すべて手続き生成（外部モデル / 画像なし）。動きは update() の引数だけで決まる。
 */
import * as THREE from 'three';
import {
  createGlowMaterial,
  createMaterials,
  disposeMaterials,
  forEachMaterial,
} from '../../core/materials';
import {
  createBoxMesh,
  createCylinderMesh,
  createSphereMesh,
  createTorusMesh,
  createTubeMesh,
  disposeObject,
  setPartId,
} from '../../core/parts';
import { clamp, pistonOffset } from '../../core/kinematics';
import type { SceneInstance, SceneParams } from '../../core/types';
import { createNumberPlateTexture } from './plates';

/* ------------------------------------------------------------------ */
/* 寸法定数                                                            */
/* ------------------------------------------------------------------ */

const STATION_COUNT = 8;
const STATION_Z = 3.0;
const STATION_SPACING = 1.4;
const STATION_X0 = -4.2;

const PEDESTAL = { x: 0, z: 0.2, radius: 1.36, top: 0.64 };
const ENGINE_BASE_Y = 0.9;

const CYL_X4 = [-0.6, -0.2, 0.2, 0.6];
const CYL_PHASE_DEG = [0, 540, 180, 360];
const CRANK_Y4 = 0.28;
const CRANK_R4 = 0.11;
const ROD_L4 = 0.4;

const AMBER = 0xf5a524;
const CYAN = 0x58c4dc;

/* ------------------------------------------------------------------ */
/* helper                                                              */
/* ------------------------------------------------------------------ */

function stdMat(
  color: number,
  opts: THREE.MeshStandardMaterialParameters = {},
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, metalness: 0.6, roughness: 0.5, ...opts });
}

interface ExplodePart {
  object: THREE.Object3D;
  origin: THREE.Vector3;
  dir: THREE.Vector3;
  distance: number;
}

interface StationSlot {
  cap: THREE.Mesh;
  plate: THREE.Mesh;
  beam: THREE.Mesh;
  index: number;
}

/* ------------------------------------------------------------------ */
/* ビルド                                                              */
/* ------------------------------------------------------------------ */

export function buildGarageScene(): SceneInstance {
  const mats = createMaterials();
  const root = new THREE.Group();
  root.name = 'garage-root';

  const textures: THREE.Texture[] = [];
  const explodeParts: ExplodePart[] = [];

  /* ================================================================ */
  /* 1. 建屋：床・壁・照明                                            */
  /* ================================================================ */

  const floorMat = mats.floor;
  const wallMat = stdMat(0x161d27, { metalness: 0.12, roughness: 0.92 });
  const darkSteel = stdMat(0x242d39, { metalness: 0.55, roughness: 0.55 });
  const midSteel = stdMat(0x37424f, { metalness: 0.7, roughness: 0.42 });
  const cyanGlow = createGlowMaterial(CYAN, 0.8);
  const lampMat = createGlowMaterial(0xfff2d8, 1.5);
  const amberGlow = createGlowMaterial(AMBER, 1.3);

  // 床（厚みのあるジオラマ台座）
  root.add(createBoxMesh([13, 0.3, 8.6], floorMat, { position: [0, -0.15, 0] }));
  // 床の縁取り（発光ライン）
  root.add(createBoxMesh([12.9, 0.05, 0.09], cyanGlow, { position: [0, 0.01, 4.26] }));
  root.add(createBoxMesh([12.9, 0.05, 0.09], cyanGlow, { position: [0, 0.01, -4.22] }));
  root.add(createBoxMesh([0.09, 0.05, 8.5], cyanGlow, { position: [-6.46, 0.01, 0] }));
  root.add(createBoxMesh([0.09, 0.05, 8.5], cyanGlow, { position: [6.46, 0.01, 0] }));

  // 奥の壁 + 袖壁
  root.add(createBoxMesh([13, 3.8, 0.26], wallMat, { position: [0, 1.9, -4.0] }));
  root.add(createBoxMesh([0.26, 3.8, 8.6], wallMat, { position: [-6.4, 1.9, 0] }));
  // 壁の巾木と発光モール
  root.add(createBoxMesh([12.8, 0.12, 0.1], darkSteel, { position: [0, 3.62, -3.85] }));
  root.add(createBoxMesh([12.6, 0.06, 0.06], cyanGlow, { position: [0, 3.52, -3.82] }));
  root.add(createBoxMesh([12.8, 0.5, 0.08], darkSteel, { position: [0, 0.25, -3.86] }));

  // 吊り下げ作業灯（2 本）
  const lightBars: THREE.Mesh[] = [];
  for (const lx of [-3.2, 3.2]) {
    const bar = createBoxMesh([4.0, 0.09, 0.22], lampMat, { position: [lx, 3.32, 0.6] });
    lightBars.push(bar);
    root.add(bar);
    for (const dx of [-1.6, 1.6]) {
      root.add(
        createCylinderMesh(0.012, 0.012, 0.5, mats.darkMetal, {
          position: [lx + dx, 3.58, 0.6],
          radialSegments: 6,
        }),
      );
    }
  }
  // 常設の作業灯（workLight で強さを変える）
  const workLightObj = new THREE.PointLight(0xfff1d6, 1.7, 18, 1.2);
  workLightObj.position.set(0, 3.1, 1.2);
  root.add(workLightObj);

  /* ================================================================ */
  /* 2. 中央：整備台 + エンジン剖面（ヒーロー）                        */
  /* ================================================================ */

  const workbench = new THREE.Group();
  workbench.name = 'workbench';
  root.add(workbench);
  workbench.add(
    createCylinderMesh(PEDESTAL.radius, PEDESTAL.radius + 0.06, 0.56, darkSteel, {
      position: [PEDESTAL.x, 0.28, PEDESTAL.z],
      radialSegments: 32,
    }),
  );
  const pedestalTop = createCylinderMesh(PEDESTAL.radius + 0.08, PEDESTAL.radius + 0.08, 0.08, midSteel, {
    position: [PEDESTAL.x, 0.6, PEDESTAL.z],
    radialSegments: 32,
  });
  workbench.add(pedestalTop);
  const pedestalRing = createTorusMesh(PEDESTAL.radius - 0.18, 0.035, amberGlow, {
    position: [PEDESTAL.x, PEDESTAL.top + 0.03, PEDESTAL.z],
    rotation: [Math.PI / 2, 0, 0],
    radialSegments: 8,
    tubularSegments: 40,
  });
  workbench.add(pedestalRing);
  // 整備台の上に載せるエンジン・スタンド
  workbench.add(
    createBoxMesh([1.7, 0.26, 1.0], darkSteel, { position: [PEDESTAL.x, PEDESTAL.top + 0.13, PEDESTAL.z] }),
  );
  setPartId(pedestalTop, 'workbench');

  /* ---------------------------- エンジン ---------------------------- */

  const engineRoot = new THREE.Group();
  engineRoot.name = 'engine';
  engineRoot.position.set(PEDESTAL.x, ENGINE_BASE_Y, PEDESTAL.z);
  engineRoot.scale.setScalar(1.15);
  root.add(engineRoot);

  const engineGroup = new THREE.Group();
  engineRoot.add(engineGroup);

  // シリンダ・ブロック（剖面）
  // 半透明の剖面シェルは partId を付けない（ハイライトで塗り潰さず、中の部品を拾えるように）
  const block = createBoxMesh([1.8, 1.0, 0.8], mats.cutaway, { position: [0, 0.5, 0] });
  engineGroup.add(block);
  const rearPlate = createBoxMesh([1.8, 1.0, 0.06], mats.castIron, { position: [0, 0.5, -0.37] });
  engineGroup.add(rearPlate);
  for (const dx of [-0.92, 0.92]) {
    const rib = createBoxMesh([0.07, 1.0, 0.8], mats.castIron, { position: [dx, 0.5, 0] });
    engineGroup.add(rib);
  }
  const gasket = createBoxMesh([1.84, 0.04, 0.82], mats.steel, { position: [0, 1.01, 0] });
  setPartId(gasket, 'engine');
  engineGroup.add(gasket);

  // シリンダ・ヘッド + ヘッド・カバー（分解で上に持ち上がる）
  const headGroup = new THREE.Group();
  engineGroup.add(headGroup);
  const head = createBoxMesh([1.9, 0.22, 0.7], mats.cutaway, { position: [0, 1.11, 0] });
  headGroup.add(head);
  const valveCover = createBoxMesh([1.78, 0.14, 0.62], stdMat(0x2a3340, { metalness: 0.6, roughness: 0.5 }), {
    position: [0, 1.29, 0],
  });
  setPartId(valveCover, 'engine');
  headGroup.add(valveCover);
  const coverStripe = createBoxMesh([1.2, 0.03, 0.1], amberGlow, { position: [0, 1.37, 0] });
  setPartId(coverStripe, 'engine');
  headGroup.add(coverStripe);

  // ピストン + コンロッド
  const pistons: THREE.Group[] = [];
  const rods: THREE.Mesh[] = [];
  for (let i = 0; i < CYL_X4.length; i++) {
    const piston = new THREE.Group();
    piston.position.set(CYL_X4[i], CRANK_Y4 + 0.4, 0);
    const body = createCylinderMesh(0.11, 0.11, 0.18, mats.aluminum, { radialSegments: 18 });
    setPartId(body, 'engine');
    piston.add(body);
    const ring = createTorusMesh(0.112, 0.011, mats.darkMetal, {
      position: [0, 0.06, 0],
      rotation: [Math.PI / 2, 0, 0],
      radialSegments: 6,
      tubularSegments: 18,
    });
    setPartId(ring, 'engine');
    piston.add(ring);
    engineGroup.add(piston);
    pistons.push(piston);
    // ピストンは毎フレーム位置を書き換えるので explodeParts ではなく pistonLift で扱う

    const rod = createBoxMesh([0.05, 1, 0.08], mats.steelDark, { position: [CYL_X4[i], 0.3, 0] });
    setPartId(rod, 'engine');
    engineGroup.add(rod);
    rods.push(rod);
  }

  // クランクシャフト（グループ原点 = クランク軸）
  const crankGroup = new THREE.Group();
  crankGroup.position.set(0, CRANK_Y4, 0);
  engineGroup.add(crankGroup);
  const crankShaft = createCylinderMesh(0.045, 0.045, 1.9, mats.steelDark, {
    rotation: [0, 0, Math.PI / 2],
    radialSegments: 12,
  });
  setPartId(crankShaft, 'engine');
  crankGroup.add(crankShaft);
  for (let i = 0; i < CYL_X4.length; i++) {
    const sign = CYL_PHASE_DEG[i] % 360 === 0 ? 1 : -1;
    const pin = createCylinderMesh(0.04, 0.04, 0.16, mats.steelDark, {
      position: [CYL_X4[i], sign * CRANK_R4, 0],
      rotation: [0, 0, Math.PI / 2],
      radialSegments: 10,
    });
    setPartId(pin, 'engine');
    crankGroup.add(pin);
    for (const dx of [-0.09, 0.09]) {
      const web = createBoxMesh([0.045, 0.26, 0.12], mats.steelDark, {
        position: [CYL_X4[i] + dx, sign * CRANK_R4 * 0.5, 0],
      });
      setPartId(web, 'engine');
      crankGroup.add(web);
    }
  }
  const flywheel = createCylinderMesh(0.2, 0.2, 0.07, mats.steelDark, {
    position: [1.0, 0, 0],
    rotation: [0, 0, Math.PI / 2],
    radialSegments: 20,
  });
  setPartId(flywheel, 'engine');
  crankGroup.add(flywheel);
  const flyMark = createBoxMesh([0.07, 0.04, 0.1], amberGlow, { position: [1.01, 0.15, 0] });
  setPartId(flyMark, 'engine');
  crankGroup.add(flyMark);
  explodeParts.push({
    object: crankGroup,
    origin: crankGroup.position.clone(),
    dir: new THREE.Vector3(0, 0, 1),
    distance: 0.55,
  });

  // インテーク / エキゾースト・マニホールド
  const manifoldIn = new THREE.Group();
  engineGroup.add(manifoldIn);
  const plenum = createCylinderMesh(0.07, 0.07, 1.7, mats.aluminum, {
    position: [0, 1.34, -0.44],
    rotation: [0, 0, Math.PI / 2],
    radialSegments: 14,
  });
  setPartId(plenum, 'engine');
  manifoldIn.add(plenum);
  for (const x of CYL_X4) {
    const runner = createTubeMesh(
      [
        [x, 1.32, -0.44],
        [x, 1.24, -0.4],
        [x, 1.16, -0.31],
      ],
      0.04,
      mats.aluminum,
      { tubularSegments: 10, radialSegments: 8 },
    );
    setPartId(runner, 'engine');
    manifoldIn.add(runner);
  }
  explodeParts.push({
    object: manifoldIn,
    origin: manifoldIn.position.clone(),
    dir: new THREE.Vector3(0, 0, -1),
    distance: 0.42,
  });

  const manifoldEx = new THREE.Group();
  engineGroup.add(manifoldEx);
  const collector = createCylinderMesh(0.075, 0.075, 1.7, mats.castIron, {
    position: [0, 1.22, 0.46],
    rotation: [0, 0, Math.PI / 2],
    radialSegments: 14,
  });
  setPartId(collector, 'engine');
  manifoldEx.add(collector);
  for (const x of CYL_X4) {
    const runner = createTubeMesh(
      [
        [x, 1.16, 0.31],
        [x, 1.19, 0.4],
        [x, 1.22, 0.46],
      ],
      0.045,
      mats.castIron,
      { tubularSegments: 10, radialSegments: 8 },
    );
    setPartId(runner, 'engine');
    manifoldEx.add(runner);
  }
  explodeParts.push({
    object: manifoldEx,
    origin: manifoldEx.position.clone(),
    dir: new THREE.Vector3(0, 0, 1),
    distance: 0.42,
  });
  explodeParts.push({
    object: headGroup,
    origin: headGroup.position.clone(),
    dir: new THREE.Vector3(0, 1, 0),
    distance: 0.5,
  });

  /* ================================================================ */
  /* 3. 左：作業台 + 工具壁                                           */
  /* ================================================================ */

  const bench = new THREE.Group();
  bench.name = 'bench';
  root.add(bench);
  bench.add(createBoxMesh([2.8, 0.12, 1.1], midSteel, { position: [-3.9, 0.92, -3.2] }));
  for (const bx of [-5.1, -2.7]) {
    for (const bz of [-3.65, -2.75]) {
      bench.add(createBoxMesh([0.1, 0.86, 0.1], darkSteel, { position: [bx, 0.43, bz] }));
    }
  }
  // 下段のラック
  bench.add(createBoxMesh([2.5, 0.06, 0.9], darkSteel, { position: [-3.9, 0.3, -3.2] }));
  // 工具箱
  const toolboxMat = stdMat(0xb0472a, { metalness: 0.5, roughness: 0.5 });
  bench.add(createBoxMesh([0.92, 0.44, 0.5], toolboxMat, { position: [-4.6, 1.2, -3.3] }));
  for (const dy of [-0.12, 0, 0.12]) {
    bench.add(createBoxMesh([0.86, 0.02, 0.02], mats.chrome, { position: [-4.6, 1.2 + dy, -3.04] }));
  }
  // 作業台の小さなランプ
  bench.add(
    createCylinderMesh(0.03, 0.03, 0.5, mats.darkMetal, { position: [-3.05, 1.22, -3.35], radialSegments: 8 }),
  );
  bench.add(createSphereMesh(0.1, lampMat, { position: [-3.05, 1.46, -3.28], segments: 10 }));

  // 工具壁（ペグボード + レンチ / ドライバー / ハンマー）
  const toolWall = new THREE.Group();
  toolWall.name = 'tool-wall';
  root.add(toolWall);
  // アンカー（ラベル位置）：板の中央に置く空のグループ。
  // 板そのものには partId を付けない（ステップのハイライトで板ごと塗り潰さないため）。
  const toolWallAnchor = new THREE.Group();
  toolWallAnchor.position.set(-3.0, 2.35, -3.84);
  setPartId(toolWallAnchor, 'tool-wall');
  toolWall.add(toolWallAnchor);
  const pegboard = createBoxMesh([4.2, 1.8, 0.1], stdMat(0x1c2632, { metalness: 0.3, roughness: 0.8 }), {
    position: [-3.0, 2.35, -3.84],
  });
  toolWall.add(pegboard);
  // 棚板 2 段
  for (const sy of [1.62, 3.14]) {
    const shelf = createBoxMesh([4.2, 0.07, 0.26], midSteel, { position: [-3.0, sy, -3.72] });
    setPartId(shelf, 'tool-wall');
    toolWall.add(shelf);
  }
  const toolSteel = stdMat(0xc2cad3, { metalness: 0.9, roughness: 0.25 });
  // レンチ 3 本
  const wrenchSpecs: { x: number; len: number }[] = [
    { x: -4.65, len: 0.6 },
    { x: -4.32, len: 0.5 },
    { x: -4.02, len: 0.42 },
  ];
  for (const spec of wrenchSpecs) {
    const handle = createBoxMesh([0.075, spec.len, 0.035], toolSteel, {
      position: [spec.x, 2.35, -3.78],
    });
    setPartId(handle, 'tool-wall');
    toolWall.add(handle);
    const jaw = createTorusMesh(0.075, 0.028, toolSteel, {
      position: [spec.x, 2.35 + spec.len / 2 + 0.05, -3.78],
      radialSegments: 8,
      tubularSegments: 16,
    });
    setPartId(jaw, 'tool-wall');
    toolWall.add(jaw);
  }
  // ドライバー 2 本
  for (const dx of [-3.55, -3.3]) {
    const handle = createBoxMesh([0.1, 0.24, 0.07], toolboxMat, { position: [dx, 2.55, -3.78] });
    setPartId(handle, 'tool-wall');
    toolWall.add(handle);
    const shaft = createBoxMesh([0.03, 0.34, 0.03], toolSteel, { position: [dx, 2.25, -3.78] });
    setPartId(shaft, 'tool-wall');
    toolWall.add(shaft);
  }
  // ハンマー
  const hammerHandle = createBoxMesh([0.07, 0.62, 0.05], stdMat(0x6d4a2a, { metalness: 0.2, roughness: 0.8 }), {
    position: [-2.85, 2.3, -3.78],
  });
  setPartId(hammerHandle, 'tool-wall');
  toolWall.add(hammerHandle);
  const hammerHead = createBoxMesh([0.26, 0.11, 0.09], toolSteel, { position: [-2.85, 2.62, -3.78] });
  setPartId(hammerHead, 'tool-wall');
  toolWall.add(hammerHead);
  // 棚のオイル缶
  for (const ox of [-4.5, -4.1]) {
    const can = createCylinderMesh(0.11, 0.11, 0.26, mats.oil, {
      position: [ox, 1.79, -3.72],
      radialSegments: 14,
    });
    setPartId(can, 'tool-wall');
    toolWall.add(can);
  }

  /* ================================================================ */
  /* 4. 右：四柱リフト + クルマ                                       */
  /* ================================================================ */

  const lift = new THREE.Group();
  lift.name = 'lift';
  root.add(lift);

  const platform = createBoxMesh([3.5, 0.14, 1.7], midSteel, { position: [3.9, 1.5, 0] });
  setPartId(platform, 'lift');
  lift.add(platform);
  for (const px of [2.7, 5.1]) {
    for (const pz of [-0.95, 0.95]) {
      const post = createBoxMesh([0.26, 3.1, 0.26], darkSteel, { position: [px, 1.55, pz] });
      setPartId(post, 'lift');
      lift.add(post);
      const foot = createBoxMesh([0.5, 0.08, 0.5], midSteel, { position: [px, 0.04, pz] });
      setPartId(foot, 'lift');
      lift.add(foot);
    }
  }
  for (const pz of [-0.95, 0.95]) {
    const beam = createBoxMesh([2.7, 0.16, 0.2], midSteel, { position: [3.9, 3.07, pz] });
    setPartId(beam, 'lift');
    lift.add(beam);
  }

  // クルマ（ローポリのシルエット）
  const carBodyMat = stdMat(0x3d5064, { metalness: 0.7, roughness: 0.35 });
  const carBody = createBoxMesh([2.9, 0.46, 1.44], carBodyMat, { position: [3.9, 2.0, 0] });
  setPartId(carBody, 'lift');
  lift.add(carBody);
  const cabin = createBoxMesh([1.5, 0.42, 1.3], carBodyMat, { position: [3.95, 2.44, 0] });
  setPartId(cabin, 'lift');
  lift.add(cabin);
  const glass = createBoxMesh([1.52, 0.26, 1.32], mats.glass, { position: [3.95, 2.46, 0] });
  setPartId(glass, 'lift');
  lift.add(glass);
  const wheelMat = mats.rubber;
  for (const wx of [2.95, 4.85]) {
    for (const wz of [-0.74, 0.74]) {
      const wheel = createCylinderMesh(0.28, 0.28, 0.2, wheelMat, {
        position: [wx, 1.85, wz],
        rotation: [Math.PI / 2, 0, 0],
        radialSegments: 18,
      });
      setPartId(wheel, 'lift');
      lift.add(wheel);
    }
  }
  const headlightMat = createGlowMaterial(0xffe9b0, 1.2);
  const tailMat = createGlowMaterial(0xff4d4d, 1.0);
  for (const hz of [-0.48, 0.48]) {
    const headlight = createBoxMesh([0.05, 0.1, 0.22], headlightMat, { position: [5.33, 2.06, hz] });
    setPartId(headlight, 'lift');
    lift.add(headlight);
    const tail = createBoxMesh([0.05, 0.09, 0.2], tailMat, { position: [2.47, 2.06, hz] });
    setPartId(tail, 'lift');
    lift.add(tail);
  }

  /* ================================================================ */
  /* 5. 手前：第 1〜8 章の発光地標                                    */
  /* ================================================================ */

  const stationRow = new THREE.Group();
  stationRow.name = 'stations';
  root.add(stationRow);

  const rail = createBoxMesh([11.0, 0.05, 0.16], darkSteel, { position: [0.7, 0.03, STATION_Z] });
  setPartId(rail, 'stations');
  stationRow.add(rail);

  const beamMat = createGlowMaterial(AMBER, 1.6);
  const stations: StationSlot[] = [];
  for (let i = 0; i < STATION_COUNT; i++) {
    const x = STATION_X0 + i * STATION_SPACING;
    const index = i + 1;
    const ready = index === 1;

    const base = createCylinderMesh(0.2, 0.24, 0.08, darkSteel, { position: [x, 0.04, STATION_Z], radialSegments: 18 });
    setPartId(base, 'stations');
    stationRow.add(base);
    const post = createCylinderMesh(0.09, 0.11, 0.4, midSteel, { position: [x, 0.28, STATION_Z], radialSegments: 16 });
    setPartId(post, 'stations');
    stationRow.add(post);

    // 発光キャップ（章ごとに独立したマテリアル）
    const capMat = new THREE.MeshStandardMaterial({
      color: ready ? AMBER : 0x2f5f74,
      metalness: 0.2,
      roughness: 0.35,
      emissive: new THREE.Color(ready ? AMBER : CYAN),
      emissiveIntensity: ready ? 0.6 : 0.1,
    });
    const cap = createSphereMesh(0.1, capMat, { position: [x, 0.52, STATION_Z], segments: 12 });
    setPartId(cap, 'stations');
    stationRow.add(cap);

    // 数字プレート
    const plateTexture = createNumberPlateTexture(String(index), ready ? '#f5a524' : '#58c4dc');
    if (plateTexture) textures.push(plateTexture);
    const plateMat = new THREE.MeshBasicMaterial({
      map: plateTexture,
      transparent: true,
      color: 0xffffff,
      toneMapped: false,
    });
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), plateMat);
    plate.position.set(x, 0.28, STATION_Z + 0.13);
    setPartId(plate, 'stations');
    stationRow.add(plate);

    // 選択中の工位に立つ光のビーム
    const beam = createCylinderMesh(0.05, 0.09, 2.4, beamMat, {
      position: [x, 1.7, STATION_Z],
      radialSegments: 10,
      openEnded: true,
    });
    beam.visible = false;
    stationRow.add(beam);

    stations.push({ cap, plate, beam, index });
  }

  // タイヤの山（ちょっとした小道具）
  for (let i = 0; i < 2; i++) {
    root.add(
      createTorusMesh(0.34, 0.12, mats.rubber, {
        position: [-1.9, 0.15 + i * 0.26, 1.75],
        rotation: [Math.PI / 2, 0, 0],
        radialSegments: 10,
        tubularSegments: 22,
      }),
    );
  }

  /* ================================================================ */
  /* 6. アニメーション状態                                            */
  /* ================================================================ */

  let crankAngle = 0;
  /** 分解時にピストン + コンロッドを上へ持ち上げる量（update で毎フレーム更新） */
  let pistonLift = 0;
  const rodUp = new THREE.Vector3(0, 1, 0);
  const rodDir = new THREE.Vector3();
  const rodMid = new THREE.Vector3();

  const updateRunning = (angleRad: number): void => {
    for (let i = 0; i < CYL_X4.length; i++) {
      const theta = angleRad + (CYL_PHASE_DEG[i] * Math.PI) / 180;
      const pinY = CRANK_Y4 + pistonOffset(theta, CRANK_R4, ROD_L4) + pistonLift;
      pistons[i].position.y = pinY;

      const crankPinY = CRANK_Y4 + CRANK_R4 * Math.cos(theta);
      const crankPinZ = CRANK_R4 * Math.sin(theta);
      rodDir.set(0, crankPinY - pinY, crankPinZ);
      const length = rodDir.length() || 0.001;
      rodMid.set(CYL_X4[i], (pinY + crankPinY) / 2, crankPinZ / 2);
      rods[i].position.copy(rodMid);
      rods[i].quaternion.setFromUnitVectors(rodUp, rodDir.divideScalar(length));
      rods[i].scale.set(1, length, 1);
    }
  };
  updateRunning(0);

  return {
    root,

    update(dt: number, elapsed: number, params: SceneParams) {
      const speed = clamp(Number(params.engineSpeed ?? 600) || 0, 0, 3000);
      const lightOn = params.workLight !== false;
      const explode = clamp(Number(params.explode ?? 0) || 0, 0, 100) / 100;
      const stationIndex = clamp(Math.round(Number(params.station ?? 1) || 1), 1, STATION_COUNT);

      /* ---------------- ターンテーブル（ゆっくり回す） ---------------- */
      engineRoot.rotation.y = elapsed * 0.12;

      /* ---------------- 分解 ---------------- */
      const eased = explode * explode * (3 - 2 * explode);
      pistonLift = 0.18 * eased;
      for (const part of explodeParts) {
        part.object.position.copy(part.origin).addScaledVector(part.dir, part.distance * eased);
      }

      /* ---------------- クランク / ピストン ---------------- */
      // 実回転数は速すぎるので、見た目は 1/50 に落とす（0 rpm なら停止）
      crankAngle += dt * (speed / 60) * Math.PI * 2 * 0.02;
      const wrap = Math.PI * 200;
      if (crankAngle > wrap) crankAngle -= wrap;
      crankGroup.rotation.x = crankAngle;
      updateRunning(crankAngle);

      /* ---------------- 作業灯 ---------------- */
      workLightObj.intensity = lightOn ? 1.7 : 0.12;
      for (const bar of lightBars) {
        forEachMaterial(bar, (material) => {
          const std = material as THREE.MeshStandardMaterial;
          if (std.emissive) std.emissiveIntensity = lightOn ? 1.5 : 0.04;
          std.color.setHex(lightOn ? 0xfff2d8 : 0x3c434d);
        });
      }

      /* ---------------- 章の工位（選択で発光 / ビーム） ---------------- */
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 3.2);
      for (const slot of stations) {
        const selected = slot.index === stationIndex;
        const ready = slot.index === 1;
        const accent = ready ? AMBER : CYAN;
        forEachMaterial(slot.cap, (material) => {
          const std = material as THREE.MeshStandardMaterial;
          std.color.setHex(selected ? accent : ready ? 0x8a6414 : 0x2f5f74);
          if (std.emissive) {
            std.emissive.setHex(accent);
            std.emissiveIntensity = selected ? 1.1 + 0.6 * pulse : ready ? 0.5 : 0.1;
          }
        });
        forEachMaterial(slot.plate, (material) => {
          const basic = material as THREE.MeshBasicMaterial;
          basic.color.setHex(selected ? 0xffffff : 0x93a1b1);
        });
        slot.beam.visible = selected;
      }
    },

    dispose() {
      for (const texture of textures) texture.dispose();
      disposeObject(root);
      disposeMaterials(mats);
    },
  };
}
