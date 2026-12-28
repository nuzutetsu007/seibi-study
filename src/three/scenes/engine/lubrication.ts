/**
 * engine-03 潤滑装置（オイル）の役割と経路
 *
 * 低多边形のエンジン断面 + オイル経路の粒子アニメーション：
 *   オイル・パン → 吸い上げ（集油ストレーナ）→ オイル・ポンプ（加圧）→ オイル・フィルタ（ろ過）
 *   → オイル・クーラ → 主油道 → クランクシャフト軸受 / シリンダ壁・ピストン / カムシャフト・バルブ機構
 *   → 重力でオイル・パンへ戻る。
 *
 * 交互：rpm（流量・油圧計）/ oilTemp（粘度 → 流れやすさ・色）/ lowOil（油面↓・油圧↓・油圧警告灯点灯）/
 *       autoFlow。参数与结论均来自正文（engine-03）。
 */
import * as THREE from 'three';
import { PALETTE, createGlowMaterial, createMaterials, disposeMaterials } from '../../core/materials';
import { normalizeCrankAngle, pistonOffset, valveStateOf } from '../../core/kinematics';
import {
  createBoxMesh,
  createCurve,
  createCylinderMesh,
  createGearMesh,
  createParticlePoints,
  createSpringMesh,
  createTorusMesh,
  createTubeMesh,
  disposeObject,
  setPartId,
  type Vec3Tuple,
} from '../../core/parts';
import type { SceneBuildContext, SceneDefinition, SceneInstance } from '../../core/types';
import { layoutLabels, type DeclutterLabel, type ScreenRect } from './lubrication/declutter';
import {
  createPressureGauge,
  createRolePlaque,
  createViscosityPanel,
  createWarningLamp,
} from './lubrication/panel';

/* ----------------------------- 布局常量 ----------------------------- */
const CRANK_Y = 1.04;
const CRANK_RADIUS = 0.13;
const ROD_LENGTH = 0.5;
const CYL_X = [-1.05, -0.35, 0.35, 1.05];
/** 4 気筒の位相（1・4 同じ、2・3 同じ） */
const THROW_PHASE = [0, Math.PI, Math.PI, 0];
/** ピストン・シリンダの中心面 */
const BORE_Z = 0;

const UP = new THREE.Vector3(0, 1, 0);
/** 寒いときのオイル（粘度が高い）= 暗い琥珀 / 熱いとき = 明るい琥珀 */
const COLD_OIL = new THREE.Color(0xb0691a);
const HOT_OIL = new THREE.Color(0xffc65a);

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/** ホットスポットの投影アンカー（先頭に置いた単なる Object3D。当たり判定には入らない） */
function addAnchor(root: THREE.Object3D, partId: string, pos: Vec3Tuple): void {
  const anchor = new THREE.Object3D();
  anchor.name = `anchor:${partId}`;
  anchor.userData.partId = partId;
  anchor.position.set(pos[0], pos[1], pos[2]);
  root.add(anchor);
}

interface Flow {
  curve: THREE.CatmullRomCurve3;
  points: THREE.Points;
  material: THREE.PointsMaterial;
  attr: THREE.BufferAttribute;
  count: number;
  speed: number;
  size: number;
  phase: number;
  /** 支路（低油量時に細る） */
  branch: boolean;
}

export const lubricationScene: SceneDefinition = {
  id: 'engine-03',
  titleJa: '潤滑装置（オイル）の役割と経路',
  titleZh: '润滑装置（机油）的作用与路径',
  camera: { position: [3.7, 2.6, 4.5], target: [0.0, 1.3, 0.15], fov: 42 },
  presets: [
    { id: 'overview', label: '全景', position: [3.7, 2.6, 4.5], target: [0.0, 1.3, 0.15] },
    { id: 'lower-end', label: '下部（パン・ポンプ・フィルタ）', position: [2.7, 1.6, 3.9], target: [0.55, 1.05, 0.25] },
    { id: 'top-end', label: '上部（カムシャフト・バルブ）', position: [1.1, 3.1, 3.2], target: [0.05, 2.0, 0.05] },
    { id: 'flow', label: '油路に沿って', position: [-3.2, 1.5, 3.9], target: [0.5, 1.1, 0.1] },
  ],
  params: [
    {
      key: 'rpm',
      kind: 'slider',
      label: 'エンジン回転数',
      description: '回転が高いほどオイル・ポンプの流量と油圧が上がる',
      defaultValue: 1200,
      min: 500,
      max: 5000,
      step: 50,
      unit: 'rpm',
    },
    {
      key: 'oilTemp',
      kind: 'slider',
      label: 'オイル温度',
      description: '寒いときは粘度が高く流れにくい／熱いときは粘度が低く流れやすい',
      defaultValue: 60,
      min: 20,
      max: 100,
      step: 1,
      unit: '℃',
    },
    {
      key: 'lowOil',
      kind: 'toggle',
      label: 'オイル量不足',
      description: '油面が下がり、油圧が下がって油圧警告灯が点灯する',
      defaultValue: false,
    },
    {
      key: 'autoFlow',
      kind: 'toggle',
      label: '油流アニメーション',
      description: 'オフにすると粒子を止めて経路を観察できる',
      defaultValue: true,
    },
  ],
  hotspots: [
    {
      id: 'oil-pan',
      labelJa: 'オイル・パン',
      labelZh: '油底壳',
      labelEn: 'oil pan',
      description:
        'エンジン下部にあってオイルをためておく部分。潤滑部を回ったオイルは重力でここへ戻り、オイル・ポンプに吸い上げられる。',
      position: [0.15, 0.2, 0.6],
      followPart: true,
    },
    {
      id: 'oil-pump',
      labelJa: 'オイル・ポンプ',
      labelZh: '机油泵',
      labelEn: 'oil pump',
      description:
        'オイル・パンにたまったオイルを吸い上げ、圧力をかけて各潤滑部へ送る。エンジンの回転などによって動く。',
      position: [-1.15, 0.55, 0.5],
      followPart: true,
    },
    {
      id: 'oil-filter',
      labelJa: 'オイル・フィルタ',
      labelZh: '机油滤清器',
      labelEn: 'oil filter',
      description:
        'オイル・ポンプの後にあり、オイルの中の金属粉や汚れを取る（ろ過する）部品。オイルを冷やすのはオイル・クーラの役割。',
      position: [1.95, 1.7, 0.5],
      followPart: true,
    },
    {
      id: 'oil-cooler',
      labelJa: 'オイル・クーラ',
      labelZh: '机油冷却器',
      labelEn: 'oil cooler',
      description: 'オイルの温度が上がりすぎるのを防ぐため、オイルを冷やす部品。',
      position: [2.05, 0.7, 0.55],
      followPart: true,
    },
    {
      id: 'oil-gallery',
      labelJa: '主油道',
      labelZh: '主油道（压力油路）',
      labelEn: 'oil gallery',
      description:
        'オイル・フィルタでろ過されたオイルが通る主管路。ここからクランクシャフト軸受・シリンダ壁・カムシャフトなど各潤滑部へ枝分かれする。',
      position: [0.1, 0.66, 0.46],
      followPart: true,
    },
    {
      id: 'crankshaft-bearing',
      labelJa: 'クランクシャフト軸受',
      labelZh: '曲轴轴承',
      labelEn: 'crankshaft bearing',
      description: '主油道からオイルが送られ、クランクシャフトの回転を支える軸受を潤滑する。',
      position: [1.0, 1.2, 0.45],
      followPart: true,
    },
    {
      id: 'camshaft',
      labelJa: 'カムシャフト',
      labelZh: '凸轮轴（与气门机构）',
      labelEn: 'camshaft',
      description:
        'カムシャフトの軸受やバルブ機構もオイルで潤滑される。上の主油道からオイルが降り注ぎ、潤滑したオイルは重力でオイル・パンへ戻る。',
      position: [0.1, 2.36, -0.08],
      followPart: true,
    },
    {
      id: 'oil-warning-lamp',
      labelJa: '油圧警告灯',
      labelZh: '油压警告灯',
      labelEn: 'oil pressure warning lamp',
      description:
        '運転中にオイルの圧力が下がりすぎると点灯し、運転者に知らせる（オイル量不足のときに点灯する）。',
      position: [2.74, 1.9, 0.32],
      followPart: true,
    },
    {
      id: 'viscosity',
      labelJa: '粘度',
      labelZh: '粘度',
      labelEn: 'viscosity',
      description:
        'オイルの硬さ・流れにくさを粘度という。粘度は温度によって変わり、寒いときは高く（硬く）、熱いときは低く（柔らかく）なる。',
      position: [-2.67, 1.45, 0.57],
      followPart: true,
    },
    {
      id: 'oil-roles',
      labelJa: 'オイルの 5つの働き',
      labelZh: '机油的五大作用',
      labelEn: 'five roles of engine oil',
      description:
        'オイルの役割は摩擦を減らす「潤滑」だけではない。部品の熱を運んで冷やす「冷却」、ピストン・リングとシリンダ壁のすき間をふさぐ「密封」、汚れを洗い流す「洗浄」、金属の腐食を防ぐ「防錆」もある。',
      position: [-2.01, 1.5, 0.34],
      followPart: true,
    },
  ],
  steps: [
    {
      id: 'suction',
      label: '吸い上げ',
      captionZh:
        '发动机下部的油底壳中积存的机油，被机油泵吸起。机油泵由发动机的旋转等带动。',
      captionJa:
        'エンジン下部のオイル・パンにたまったオイルを、オイル・ポンプが吸《す》い上《あ》げる。オイル・ポンプはエンジンの回転などによって動く。',
      presetId: 'lower-end',
      params: { rpm: 900, oilTemp: 50, lowOil: false, autoFlow: true },
      highlight: ['oil-pan', 'oil-pump'],
    },
    {
      id: 'pressurize',
      label: '加圧',
      captionZh: '机油泵吸起机油后加压，送往各润滑部位。转速越高，流量和油压越大。',
      captionJa:
        'オイル・ポンプはオイル・パンを吸い上げ、圧力《あつりょく》をかけて各潤滑部《かくじゅんかつぶ》へ送る。回転が高いほど流量と油圧が上がる。',
      presetId: 'lower-end',
      params: { rpm: 2500, oilTemp: 60, lowOil: false },
      highlight: ['oil-pump', 'oil-gallery'],
    },
    {
      id: 'filtration',
      label: 'ろ過',
      captionZh: '机油泵后面装有机油滤清器，用来除去机油中的金属粉末和污物。',
      captionJa:
        'オイル・ポンプの後にはオイル・フィルタがあり、オイルの中の金属粉や汚れを取る。',
      presetId: 'lower-end',
      params: { rpm: 2200, oilTemp: 70, lowOil: false },
      highlight: ['oil-filter'],
    },
    {
      id: 'cooler',
      label: 'オイル・クーラ',
      captionZh: '为防止机油温度升得过高，用机油冷却器（オイル・クーラ）冷却机油。',
      captionJa:
        'オイルの温度が上がりすぎるのを防ぐため、オイル・クーラでオイルを冷やす。',
      presetId: 'lower-end',
      params: { rpm: 3200, oilTemp: 95, lowOil: false },
      highlight: ['oil-cooler'],
    },
    {
      id: 'lubricate',
      label: '各潤滑部',
      captionZh:
        '机油经主油道送往曲轴、凸轮轴的轴承、活塞、气缸壁、气门机构等润滑部位进行润滑。',
      captionJa:
        '主油道《しゅゆどう》から、クランクシャフトやカムシャフトの軸受《じくうけ》、ピストン、シリンダ壁《かべ》、バルブ機構《きこう》などを潤滑する。',
      presetId: 'top-end',
      params: { rpm: 3500, oilTemp: 75, lowOil: false },
      highlight: ['oil-gallery', 'crankshaft-bearing', 'camshaft'],
    },
    {
      id: 'return',
      label: '重力で回油',
      captionZh: '润滑过各润滑部位的机油，靠重力回到油底壳，形成循环。',
      captionJa:
        '潤滑部を潤滑したオイルは、重力《じゅうりょく》でオイル・パンに戻《もど》る。',
      presetId: 'overview',
      params: { rpm: 1500, oilTemp: 65, lowOil: false },
      highlight: ['oil-pan', 'oil-gallery'],
    },
    {
      id: 'roles',
      label: '5つの働き',
      captionZh:
        '机油的作用不只是「润滑」：还有带走部件热量进行冷却的「冷却」、填塞活塞环与气缸壁间隙的「密封」、冲洗污物的「清洗」、防止金属腐蚀的「防锈」。',
      captionJa:
        'オイルの役割は「潤滑《じゅんかつ》」だけではない。「冷却《れいきゃく》」「密封《みっぷう》」「洗浄《せんじょう》」「防錆《ぼうせい》」の働きもある。',
      presetId: 'overview',
      params: { rpm: 1500, oilTemp: 65, lowOil: false },
      highlight: ['oil-roles'],
    },
    {
      id: 'viscosity-warning',
      label: '粘度と油圧警告灯',
      captionZh:
        '机油的软硬、流动难易程度称为粘度，寒冷时变高（变硬），炎热时变低（变软）。运转中机油压力下降过多时，油压警告灯会点亮。',
      captionJa:
        '粘度《ねんど》は寒いとき高く（硬く）なり、熱いとき低く（柔らかく）なる。運転中にオイルの圧力が下がりすぎると、油圧警告灯《ゆあつけいこくとう》が点灯する。',
      presetId: 'overview',
      params: { rpm: 900, oilTemp: 95, lowOil: true, autoFlow: true },
      highlight: ['viscosity', 'oil-warning-lamp', 'oil-pan'],
    },
  ],

  build(ctx: SceneBuildContext): SceneInstance {
    const mats = createMaterials();
    const root = new THREE.Group();
    root.name = 'engine-03-root';
    const textures: THREE.Texture[] = [];

    /* ----------------------- ホットスポット用アンカー（标签避让） ----------------------- */
    // 先于零件加入 root：引擎 followPart 取第一个同 partId 对象，会同这些锚点投影标签；
    // 每帧由 layoutLabels() 在屏幕空间避让后回写位置（「粘度」与「働き」也不再重叠）。
    const LABEL_BASES: { id: string; label: string; base: [number, number, number] }[] = [
      { id: 'oil-pan', label: 'オイル・パン', base: [0.15, 0.2, 0.6] },
      { id: 'oil-pump', label: 'オイル・ポンプ', base: [-1.15, 0.55, 0.5] },
      { id: 'oil-filter', label: 'オイル・フィルタ', base: [1.95, 1.7, 0.5] },
      { id: 'oil-cooler', label: 'オイル・クーラ', base: [2.05, 0.7, 0.55] },
      { id: 'oil-gallery', label: '主油道', base: [0.1, 0.66, 0.46] },
      { id: 'crankshaft-bearing', label: 'クランクシャフト軸受', base: [1.0, 1.2, 0.45] },
      { id: 'camshaft', label: 'カムシャフト', base: [0.1, 2.36, -0.08] },
      { id: 'oil-warning-lamp', label: '油圧警告灯', base: [2.34, 1.95, 0.45] },
      { id: 'viscosity', label: '粘度', base: [-2.72, 2.02, 0.42] },
      { id: 'oil-roles', label: 'オイルの 5つの働き', base: [-2.02, 1.3, 0.42] },
    ];
    const labelAnchors: DeclutterLabel[] = LABEL_BASES.map((def) => {
      const anchor = new THREE.Object3D();
      anchor.name = `label-anchor:${def.id}`;
      anchor.userData.partId = def.id;
      anchor.position.set(def.base[0], def.base[1], def.base[2]);
      root.add(anchor);
      return { id: def.id, label: def.label, anchor, base: new THREE.Vector3(def.base[0], def.base[1], def.base[2]) };
    });
    const labelObstacles: ScreenRect[] = [];

    /* ----------------------------- オイル・パン ----------------------------- */
    const pan = new THREE.Group();
    pan.name = 'oil-pan';
    // 底板・左右壁・奥壁・手前は切り欠き（低い壁だけ）
    pan.add(createBoxMesh([3.1, 0.08, 1.12], mats.steelDark, { position: [0, 0.04, 0] }));
    pan.add(createBoxMesh([0.09, 0.58, 1.12], mats.steelDark, { position: [-1.505, 0.33, 0] }));
    pan.add(createBoxMesh([0.09, 0.58, 1.12], mats.steelDark, { position: [1.505, 0.33, 0] }));
    pan.add(createBoxMesh([3.1, 0.58, 0.09], mats.steelDark, { position: [0, 0.33, -0.515] }));
    pan.add(createBoxMesh([3.1, 0.26, 0.09], mats.steelDark, { position: [0, 0.17, 0.515] }));
    // ドレン・プラグ
    pan.add(
      createCylinderMesh(0.075, 0.075, 0.09, mats.chrome, {
        position: [1.15, 0.06, 0.52],
        rotation: [Math.PI / 2, 0, 0],
        radialSegments: 16,
      }),
    );
    // 油面（scale.y で油量を表現）
    const oilGeo = new THREE.BoxGeometry(2.9, 1, 0.92);
    oilGeo.translate(0, 0.5, 0);
    const oilSurface = new THREE.Mesh(oilGeo, mats.oil);
    oilSurface.name = 'oil-surface';
    oilSurface.position.set(0, 0.09, 0.0);
    oilSurface.scale.y = 0.36;
    pan.add(oilSurface);
    setPartId(pan, 'oil-pan');
    root.add(pan);

    /* --------------------- オイル・ポンプ（吸い上げ〜加圧） --------------------- */
    const pump = new THREE.Group();
    pump.name = 'oil-pump';
    const PUMP_X = -1.0;
    const PUMP_Y = 0.78;
    const PUMP_Z = 0.34;
    // 集油ストレーナ（吸い込み口の網）
    pump.add(
      createCylinderMesh(0.16, 0.16, 0.05, mats.steel, {
        position: [PUMP_X, 0.21, 0.12],
        radialSegments: 20,
      }),
    );
    pump.add(
      createTubeMesh(
        createCurve(
          [
            [PUMP_X, 0.24, 0.12],
            [PUMP_X + 0.04, 0.4, 0.06],
            [PUMP_X, 0.58, 0.02],
            [PUMP_X, 0.72, 0.02],
          ],
          false,
          0.5,
        ),
        0.05,
        mats.steelDark,
        { tubularSegments: 24, radialSegments: 8 },
      ),
    );
    // ポンプハウジング（前面は開いており、ガラス窓越しにローターが見える）
    pump.add(
      createCylinderMesh(0.3, 0.3, 0.2, mats.steelDark, {
        position: [PUMP_X, PUMP_Y, PUMP_Z - 0.02],
        rotation: [Math.PI / 2, 0, 0],
        radialSegments: 28,
        openEnded: true,
      }),
    );
    // 奥の皿（ローターが映える暗い背景）
    pump.add(
      createCylinderMesh(0.29, 0.29, 0.025, mats.darkMetal, {
        position: [PUMP_X, PUMP_Y, PUMP_Z - 0.12],
        rotation: [Math.PI / 2, 0, 0],
        radialSegments: 28,
      }),
    );
    const pumpWindow = new THREE.Mesh(new THREE.CircleGeometry(0.27, 30), mats.glass);
    pumpWindow.position.set(PUMP_X, PUMP_Y, PUMP_Z + 0.085);
    pump.add(pumpWindow);
    pump.add(
      createTorusMesh(0.28, 0.03, mats.chrome, { position: [PUMP_X, PUMP_Y, PUMP_Z + 0.08] }),
    );
    // アウターローター / インナーローター（回転で加圧）
    const outerRotor = createGearMesh(9, 0.235, 0.045, 0.05, mats.aluminum, {
      position: [PUMP_X, PUMP_Y, PUMP_Z + 0.055],
      holeRadius: 0.12,
    });
    outerRotor.name = 'pump-rotor-outer';
    const innerRotor = createGearMesh(7, 0.14, 0.04, 0.055, mats.chrome, {
      position: [PUMP_X + 0.035, PUMP_Y + 0.025, PUMP_Z + 0.065],
      holeRadius: 0.05,
    });
    innerRotor.name = 'pump-rotor-inner';
    pump.add(outerRotor, innerRotor);
    // 駆動ギア（クランク側から回転を伝える）
    const pumpGear = createGearMesh(8, 0.12, 0.035, 0.06, mats.steelDark, {
      position: [PUMP_X, PUMP_Y, 0.17],
    });
    pump.add(pumpGear);
    setPartId(pump, 'oil-pump');
    root.add(pump);

    /* ----------------------------- オイル・フィルタ ----------------------------- */
    const cutShellMat = createGlowMaterial(PALETTE.aluminum, 0.12, { opacity: 0.2, transparent: true });
    const filterPaperMat = createGlowMaterial(0xd8b25a, 0.35);
    const filter = new THREE.Group();
    filter.name = 'oil-filter';
    const FLT_X = 1.82;
    // ブラケット（ブロック側面から）
    filter.add(createBoxMesh([0.22, 0.07, 0.2], mats.steelDark, { position: [1.7, 1.52, 0.26] }));
    // ベースプレート
    filter.add(
      createCylinderMesh(0.22, 0.22, 0.1, mats.steelDark, {
        position: [FLT_X, 1.22, 0.32],
        radialSegments: 24,
      }),
    );
    // カートリッジ外殻（半透明 → ろ紙が見える）
    filter.add(
      createCylinderMesh(0.2, 0.2, 0.62, cutShellMat, {
        position: [FLT_X, 1.57, 0.32],
        radialSegments: 24,
      }),
    );
    filter.add(
      createTorusMesh(0.2, 0.022, mats.chrome, { position: [FLT_X, 1.87, 0.32] }),
    );
    filter.add(
      createTorusMesh(0.2, 0.022, mats.chrome, { position: [FLT_X, 1.27, 0.32] }),
    );
    // ろ紙エレメント（ひだ付き）＋中心チューブ
    filter.add(
      createCylinderMesh(0.135, 0.135, 0.44, filterPaperMat, {
        position: [FLT_X, 1.55, 0.32],
        radialSegments: 14,
      }),
    );
    filter.add(
      createCylinderMesh(0.04, 0.04, 0.46, mats.steelDark, {
        position: [FLT_X, 1.55, 0.32],
        radialSegments: 12,
      }),
    );
    filter.add(
      createCylinderMesh(0.15, 0.15, 0.035, mats.steelDark, {
        position: [FLT_X, 1.77, 0.32],
        radialSegments: 18,
      }),
    );
    filter.add(
      createCylinderMesh(0.15, 0.15, 0.035, mats.steelDark, {
        position: [FLT_X, 1.33, 0.32],
        radialSegments: 18,
      }),
    );
    setPartId(filter, 'oil-filter');
    root.add(filter);

    /* ----------------------------- オイル・クーラ ----------------------------- */
    const cooler = new THREE.Group();
    cooler.name = 'oil-cooler';
    const CLR_X = 1.82;
    const CLR_Y = 0.88;
    const CLR_Z = 0.42;
    cooler.add(createBoxMesh([0.4, 0.32, 0.2], mats.aluminum, { position: [CLR_X, CLR_Y, CLR_Z] }));
    for (let i = 0; i < 7; i++) {
      cooler.add(
        createBoxMesh([0.022, 0.4, 0.26], mats.steel, {
          position: [CLR_X - 0.18 + i * 0.06, CLR_Y, CLR_Z],
        }),
      );
    }
    cooler.add(createBoxMesh([0.045, 0.42, 0.28], mats.steelDark, { position: [CLR_X - 0.215, CLR_Y, CLR_Z] }));
    cooler.add(createBoxMesh([0.045, 0.42, 0.28], mats.steelDark, { position: [CLR_X + 0.215, CLR_Y, CLR_Z] }));
    cooler.add(createBoxMesh([0.12, 0.12, 0.16], mats.steelDark, { position: [1.62, 0.88, 0.34] }));
    setPartId(cooler, 'oil-cooler');
    root.add(cooler);

    /* ------------------------- ブロック / ヘッド断面 ------------------------- */
    const shell = new THREE.Group();
    shell.name = 'engine-shell';
    // ブロック奥壁・側壁（手前は切り欠き）
    shell.add(createBoxMesh([3.18, 1.36, 0.1], mats.steelDark, { position: [0, 1.3, -0.57] }));
    shell.add(createBoxMesh([0.1, 1.36, 1.02], mats.steelDark, { position: [-1.6, 1.3, -0.05] }));
    shell.add(createBoxMesh([0.1, 1.36, 1.02], mats.steelDark, { position: [1.6, 1.3, -0.05] }));
    // ヘッド奥壁・側壁・上縁
    shell.add(createBoxMesh([3.18, 0.48, 0.1], mats.steelDark, { position: [0, 2.2, -0.57] }));
    shell.add(createBoxMesh([0.1, 0.48, 1.02], mats.steelDark, { position: [-1.6, 2.2, -0.05] }));
    shell.add(createBoxMesh([0.1, 0.48, 1.02], mats.steelDark, { position: [1.6, 2.2, -0.05] }));
    shell.add(createBoxMesh([3.18, 0.08, 0.3], mats.steelDark, { position: [0, 2.46, -0.41] }));
    // ブロックとヘッドの境目（目印の細い縁）
    shell.add(createBoxMesh([0.28, 0.06, 0.9], mats.castIron, { position: [-1.46, 1.95, -0.03] }));
    shell.add(createBoxMesh([0.28, 0.06, 0.9], mats.castIron, { position: [1.46, 1.95, -0.03] }));
    root.add(shell);

    /* ----------------------------- クランクシャフト ----------------------------- */
    const crankAssembly = new THREE.Group();
    crankAssembly.name = 'crankshaft';
    crankAssembly.position.set(0, CRANK_Y, 0);
    // 回転する側
    const crankGroup = new THREE.Group();
    crankGroup.name = 'crank-rotating';
    crankGroup.add(
      createCylinderMesh(0.055, 0.055, 3.08, mats.steelDark, {
        rotation: [0, 0, Math.PI / 2],
        radialSegments: 16,
      }),
    );
    for (let i = 0; i < CYL_X.length; i++) {
      const throwGroup = new THREE.Group();
      throwGroup.position.set(CYL_X[i], 0, 0);
      throwGroup.rotation.x = THROW_PHASE[i];
      // ウェブ（クランクアーム）×2
      throwGroup.add(createBoxMesh([0.075, 0.34, 0.17], mats.steelDark, { position: [-0.1, -0.02, 0] }));
      throwGroup.add(createBoxMesh([0.075, 0.34, 0.17], mats.steelDark, { position: [0.1, -0.02, 0] }));
      // クランクピン
      throwGroup.add(
        createCylinderMesh(0.052, 0.052, 0.2, mats.chrome, {
          position: [0, CRANK_RADIUS, 0],
          rotation: [0, 0, Math.PI / 2],
          radialSegments: 16,
        }),
      );
      crankGroup.add(throwGroup);
    }
    crankAssembly.add(crankGroup);
    // 主軸受（静止、クランクを下から支える）
    for (const x of [-1.4, -0.7, 0, 0.7, 1.4]) {
      crankAssembly.add(createBoxMesh([0.17, 0.2, 0.34], mats.castIron, { position: [x, -0.11, 0] }));
    }
    // クランク前側の駆動ギア（ポンプへ回転を伝える）
    const driveGear = createGearMesh(10, 0.15, 0.04, 0.06, mats.steelDark, {
      position: [PUMP_X, 0.0, 0.17],
    });
    crankAssembly.add(driveGear);
    setPartId(crankAssembly, 'crankshaft-bearing');
    root.add(crankAssembly);

    /* --------------------- シリンダ壁・ピストン・コンロッド --------------------- */
    const pistons: THREE.Mesh[] = [];
    const rods: THREE.Mesh[] = [];
    /** [吸気, 排気] */
    const valves: THREE.Group[][] = [];
    // シリンダライナ（半透明の開放円筒 → 中のピストンが見える）
    const linerMat = createGlowMaterial(PALETTE.steel, 0.12, { opacity: 0.22, transparent: true });
    for (let i = 0; i < CYL_X.length; i++) {
      const liner = createCylinderMesh(0.24, 0.24, 0.64, linerMat, {
        position: [CYL_X[i], 1.58, BORE_Z],
        radialSegments: 20,
        openEnded: true,
      });
      setPartId(liner, 'piston-wall');
      root.add(liner);
    }
    const rodGeo = new THREE.BoxGeometry(0.05, ROD_LENGTH, 0.045);
    rodGeo.translate(0, ROD_LENGTH / 2, 0);
    for (let i = 0; i < CYL_X.length; i++) {
      const piston = createCylinderMesh(0.212, 0.212, 0.26, mats.aluminum, {
        position: [CYL_X[i], 1.55, BORE_Z],
        radialSegments: 20,
      });
      piston.name = `piston-${i}`;
      // ピストン・リング（2 本）
      piston.add(createTorusMesh(0.212, 0.012, mats.steelDark, { position: [0, 0.07, 0], rotation: [Math.PI / 2, 0, 0] }));
      piston.add(createTorusMesh(0.212, 0.012, mats.steelDark, { position: [0, 0.03, 0], rotation: [Math.PI / 2, 0, 0] }));
      setPartId(piston, 'piston-wall');
      root.add(piston);
      pistons.push(piston);

      const rod = new THREE.Mesh(rodGeo, mats.steel);
      rod.name = `connecting-rod-${i}`;
      rod.position.set(CYL_X[i], CRANK_Y, 0);
      setPartId(rod, 'piston-wall');
      root.add(rod);
      rods.push(rod);
    }

    /* --------------------- カムシャフト・バルブ機構 --------------------- */
    const valvetrain = new THREE.Group();
    valvetrain.name = 'camshaft';
    const camGroup = new THREE.Group();
    camGroup.name = 'camshaft-group';
    camGroup.position.set(0, 2.16, -0.12);
    camGroup.add(
      createCylinderMesh(0.055, 0.055, 3.0, mats.chrome, {
        rotation: [0, 0, Math.PI / 2],
        radialSegments: 16,
      }),
    );
    for (let i = 0; i < CYL_X.length; i++) {
      for (const dx of [-0.12, 0.12]) {
        camGroup.add(
          createCylinderMesh(0.085, 0.085, 0.055, mats.chrome, {
            position: [CYL_X[i] + dx, 0, 0],
            rotation: [0, 0, Math.PI / 2],
            radialSegments: 14,
          }),
        );
      }
    }
    valvetrain.add(camGroup);
    for (let i = 0; i < CYL_X.length; i++) {
      const pair: THREE.Group[] = [];
      for (const dx of [-0.12, 0.12]) {
        // バルブ 1 セット（ステム・バルブヘッド・スプリング・タペット）
        const valve = new THREE.Group();
        valve.position.set(CYL_X[i] + dx, 0, 0.1);
        valve.add(
          createCylinderMesh(0.02, 0.02, 0.42, mats.chrome, { position: [0, 2.1, 0], radialSegments: 10 }),
        );
        valve.add(
          createCylinderMesh(0.07, 0.07, 0.028, mats.chrome, { position: [0, 1.895, 0], radialSegments: 16 }),
        );
        valve.add(
          createSpringMesh(0.052, 0.15, 5, 0.011, mats.chrome, { position: [0, 2.23, 0] }),
        );
        valve.add(
          createCylinderMesh(0.05, 0.05, 0.045, mats.steelDark, { position: [0, 2.335, 0], radialSegments: 12 }),
        );
        valvetrain.add(valve);
        pair.push(valve);
      }
      valves.push(pair);
    }
    setPartId(valvetrain, 'camshaft');
    root.add(valvetrain);

    /* --------------------- 主油道（加圧ライン）・各ブランチ --------------------- */
    const gallery = new THREE.Group();
    gallery.name = 'oil-gallery';
    const oilPipeMat = mats.oil;
    // ポンプ → フィルタ
    gallery.add(
      createTubeMesh(
        createCurve(
          [
            [PUMP_X + 0.26, 0.98, 0.36],
            [-0.2, 1.04, 0.42],
            [0.6, 1.08, 0.42],
            [1.3, 1.1, 0.4],
            [FLT_X, 1.18, 0.34],
          ],
          false,
          0.4,
        ),
        0.042,
        oilPipeMat,
        { tubularSegments: 48, radialSegments: 8 },
      ),
    );
    // フィルタ → クーラ
    gallery.add(
      createTubeMesh(
        createCurve(
          [
            [FLT_X, 1.18, 0.32],
            [FLT_X + 0.07, 1.08, 0.37],
            [CLR_X, 0.99, 0.38],
          ],
          false,
          0.4,
        ),
        0.038,
        oilPipeMat,
        { tubularSegments: 16, radialSegments: 8 },
      ),
    );
    // クーラ → 主油道
    gallery.add(
      createTubeMesh(
        createCurve(
          [
            [CLR_X, 0.74, 0.36],
            [1.5, 0.82, 0.3],
            [1.45, 0.86, 0.24],
          ],
          false,
          0.4,
        ),
        0.04,
        oilPipeMat,
        { tubularSegments: 16, radialSegments: 8 },
      ),
    );
    // 主油道（左右）
    gallery.add(
      createTubeMesh(
        createCurve(
          [
            [1.45, 0.86, 0.23],
            [0, 0.86, 0.22],
            [-1.45, 0.86, 0.23],
          ],
          false,
          0.3,
        ),
        0.05,
        oilPipeMat,
        { tubularSegments: 36, radialSegments: 8 },
      ),
    );
    // 主軸受への枝
    for (const x of [-1.4, -0.7, 0, 0.7, 1.4]) {
      gallery.add(
        createTubeMesh(
          createCurve(
            [
              [x, 0.86, 0.22],
              [x, 0.95, 0.14],
              [x, 1.0, 0.05],
            ],
            false,
            0.4,
          ),
          0.03,
          oilPipeMat,
          { tubularSegments: 12, radialSegments: 6 },
        ),
      );
    }
    // 左右ライザー（ヘッドへ）
    for (const s of [-1, 1]) {
      gallery.add(
        createTubeMesh(
          createCurve(
            [
              [s * 1.45, 0.86, 0.23],
              [s * 1.5, 1.3, 0.16],
              [s * 1.46, 1.9, 0.1],
              [s * 1.42, 2.12, 0.06],
            ],
            false,
            0.4,
          ),
          0.04,
          oilPipeMat,
          { tubularSegments: 28, radialSegments: 8 },
        ),
      );
    }
    // ヘッド内の油道
    gallery.add(
      createTubeMesh(
        createCurve(
          [
            [-1.42, 2.12, 0.06],
            [-0.7, 2.24, 0.02],
            [0, 2.26, 0.02],
            [0.7, 2.24, 0.02],
            [1.42, 2.12, 0.06],
          ],
          false,
          0.35,
        ),
        0.035,
        oilPipeMat,
        { tubularSegments: 32, radialSegments: 8 },
      ),
    );
    // カム・バルブ機構への噴射ノズル
    for (let i = 0; i < CYL_X.length; i++) {
      gallery.add(
        createTubeMesh(
          createCurve(
            [
              [CYL_X[i], 2.25, 0.03],
              [CYL_X[i], 2.2, 0.08],
              [CYL_X[i], 2.12, 0.12],
            ],
            false,
            0.4,
          ),
          0.018,
          oilPipeMat,
          { tubularSegments: 10, radialSegments: 6 },
        ),
      );
    }
    setPartId(gallery, 'oil-gallery');
    root.add(gallery);

    // 重力還油通路（ヘッド两端 → パン）
    const returns = new THREE.Group();
    returns.name = 'oil-return';
    for (const s of [-1, 1]) {
      returns.add(
        createTubeMesh(
          createCurve(
            [
              [s * 1.36, 2.02, 0.04],
              [s * 1.28, 1.5, 0.26],
              [s * 1.18, 1.0, 0.34],
              [s * 1.02, 0.66, 0.32],
              [s * 0.94, 0.42, 0.2],
            ],
            false,
            0.45,
          ),
          0.042,
          oilPipeMat,
          { tubularSegments: 28, radialSegments: 8 },
        ),
      );
    }
    root.add(returns);

    /* ----------------------------- 計器パネル（右） ----------------------------- */
    const gaugePanel = new THREE.Group();
    gaugePanel.name = 'oil-gauge-panel';
    gaugePanel.position.set(2.45, 1.88, 0.42);
    gaugePanel.rotation.y = 0.34;
    gaugePanel.add(createBoxMesh([1.12, 0.68, 0.06], mats.plastic, { position: [0, 0, -0.055] }));
    const gauge = createPressureGauge(mats, 0.27);
    gauge.group.position.set(-0.28, 0.0, 0.0);
    gaugePanel.add(gauge.group);
    textures.push(...gauge.textures);
    const lamp = createWarningLamp(mats, 0.14);
    lamp.group.position.set(0.31, 0.02, 0.0);
    setPartId(lamp.group, 'oil-warning-lamp');
    gaugePanel.add(lamp.group);
    textures.push(...lamp.textures);
    root.add(gaugePanel);
    root.add(
      createBoxMesh([0.95, 0.05, 0.05], mats.steelDark, { position: [1.92, 1.76, 0.36], rotation: [0, 0.34, 0] }),
    );

    /* ----------------------------- 計器パネル（左：粘度・働き） ----------------------------- */
    const infoPanel = new THREE.Group();
    infoPanel.name = 'oil-info-panel';
    infoPanel.position.set(-2.3, 1.45, 0.42);
    infoPanel.rotation.y = 0.34;
    infoPanel.add(createBoxMesh([1.3, 1.5, 0.06], mats.plastic, { position: [0, 0, -0.055] }));
    const viscosityPanel = createViscosityPanel(mats, 0.8);
    viscosityPanel.group.position.set(-0.4, 0.0, 0.02);
    setPartId(viscosityPanel.group, 'viscosity');
    infoPanel.add(viscosityPanel.group);
    textures.push(...viscosityPanel.textures);
    const plaque = createRolePlaque(mats, 0.62, 0.68);
    plaque.group.position.set(0.3, 0.05, 0.02);
    setPartId(plaque.group, 'oil-roles');
    infoPanel.add(plaque.group);
    textures.push(...plaque.textures);
    root.add(infoPanel);
    root.add(
      createBoxMesh([0.42, 0.05, 0.05], mats.steelDark, { position: [-1.76, 1.15, 0.33], rotation: [0, 0.34, 0] }),
    );

    /* ----------------------------- 油流パーティクル ----------------------------- */
    const flows: Flow[] = [];
    const flowPoint = new THREE.Vector3();

    const addFlow = (
      pts: Vec3Tuple[],
      count: number,
      speed: number,
      size: number,
      branch: boolean,
      phase = 0,
    ): Flow => {
      const curve = createCurve(pts, true, 0.4);
      const points = createParticlePoints(count, PALETTE.oil, size, { opacity: 0.92, transparent: true });
      points.name = 'oil-flow';
      root.add(points);
      const flow: Flow = {
        curve,
        points,
        material: points.material as THREE.PointsMaterial,
        attr: points.geometry.getAttribute('position') as THREE.BufferAttribute,
        count,
        speed,
        size,
        phase,
        branch,
      };
      flows.push(flow);
      return flow;
    };

    // 主油路（1 周で：吸い上げ → 加圧 → ろ過 → クーラ → 主油道 → ヘッド → 重力還油）
    addFlow(
      [
        [0.0, 0.3, 0.06],
        [-0.85, 0.24, 0.12],
        [PUMP_X, 0.24, 0.12],
        [PUMP_X, 0.56, 0.05],
        [PUMP_X, PUMP_Y, PUMP_Z + 0.02],
        [PUMP_X + 0.26, 0.98, 0.36],
        [0.3, 1.05, 0.42],
        [1.3, 1.1, 0.4],
        [FLT_X, 1.18, 0.34],
        [FLT_X, 1.5, 0.32],
        [FLT_X, 1.8, 0.32],
        [FLT_X, 1.2, 0.33],
        [FLT_X, 0.98, 0.37],
        [CLR_X, 0.78, 0.38],
        [1.5, 0.82, 0.3],
        [1.45, 0.86, 0.24],
        [0.0, 0.86, 0.22],
        [-1.45, 0.86, 0.23],
        [-1.5, 1.3, 0.16],
        [-1.46, 1.9, 0.1],
        [-1.42, 2.12, 0.06],
        [-0.7, 2.24, 0.03],
        [0.0, 2.26, 0.02],
        [0.7, 2.24, 0.03],
        [1.42, 2.12, 0.06],
        [1.36, 2.02, 0.05],
        [1.28, 1.5, 0.26],
        [1.18, 1.0, 0.34],
        [1.02, 0.66, 0.32],
        [0.9, 0.42, 0.2],
        [0.45, 0.3, 0.1],
      ],
      34,
      1.0,
      0.1,
      false,
    );

    // 主軸受への枝（クランクシャフト軸受を潤滑 → 重力でパンへ）
    for (const x of [-1.4, -0.7, 0, 0.7, 1.4]) {
      addFlow(
        [
          [x, 0.86, 0.22],
          [x, 0.95, 0.14],
          [x, 1.02, 0.04],
          [x, 1.12, 0.06],
          [x, 0.92, 0.18],
          [x, 0.62, 0.24],
          [x, 0.32, 0.18],
          [x, 0.56, 0.27],
        ],
        3,
        1.5,
        0.075,
        true,
      );
    }
    // シリンダ壁・ピストンへの枝
    for (const x of CYL_X) {
      addFlow(
        [
          [x, 0.86, 0.22],
          [x, 1.22, 0.16],
          [x, 1.58, 0.2],
          [x, 1.78, 0.2],
          [x, 1.58, 0.28],
          [x, 1.12, 0.3],
          [x, 0.58, 0.26],
          [x, 0.32, 0.18],
          [x, 0.6, 0.25],
        ],
        4,
        1.3,
        0.075,
        true,
      );
    }

    /* ----------------------------- 每帧更新素材 ----------------------------- */
    const oilColor = new THREE.Color();
    const rodDir = new THREE.Vector3();
    let crankAngle = 0;

    return {
      root,
      update(dt: number, elapsed: number, params) {
        const rpm = Number(params.rpm ?? 1200);
        const oilTemp = Number(params.oilTemp ?? 60);
        const lowOil = params.lowOil === true;
        const autoFlow = params.autoFlow !== false;

        const rpmNorm = clamp01((rpm - 500) / 4500);
        const tempNorm = clamp01((oilTemp - 20) / 80);
        const viscosity01 = 1 - 0.85 * tempNorm;

        // 油圧（回転 ↑ で上昇 / 油温 ↑ でやや低下 / 油量不足で大きく低下）
        const pressure = clamp01((0.36 + 0.64 * rpmNorm) * (1 - 0.22 * tempNorm) * (lowOil ? 0.28 : 1));
        gauge.setValue(pressure);
        const warn = lowOil || pressure < 0.16;
        const pulse = 0.5 + 0.5 * Math.sin(elapsed * 7.5);
        lamp.setState(warn, pulse);

        // 粘度計と油面
        viscosityPanel.setViscosity(viscosity01);
        oilSurface.scale.y = lowOil ? 0.14 : 0.36;

        // 目に見えるエンジン回転（ポンプローター・カム・ピストン・バルブ）
        crankAngle += dt * (0.6 + (rpm / 5000) * 5.0);
        crankGroup.rotation.x = crankAngle;
        camGroup.rotation.x = crankAngle * 0.5;
        driveGear.rotation.z = crankAngle;
        pumpGear.rotation.z = -crankAngle * 1.25;
        outerRotor.rotation.z = crankAngle * 4;
        innerRotor.rotation.z = crankAngle * 4;

        for (let i = 0; i < CYL_X.length; i++) {
          const ang = crankAngle + THROW_PHASE[i];
          const pinY = CRANK_Y + CRANK_RADIUS * Math.cos(ang);
          const pinZ = CRANK_RADIUS * Math.sin(ang);
          const pistonY = CRANK_Y + pistonOffset(ang, CRANK_RADIUS, ROD_LENGTH);
          pistons[i].position.y = pistonY;
          const rod = rods[i];
          rod.position.set(CYL_X[i], pinY, pinZ);
          rodDir.set(0, pistonY - pinY, BORE_Z - pinZ).normalize();
          rod.quaternion.setFromUnitVectors(UP, rodDir);
          const state = valveStateOf(normalizeCrankAngle((ang * 180) / Math.PI));
          valves[i][0].position.y = state.intake ? -0.05 : 0;
          valves[i][1].position.y = state.exhaust ? -0.05 : 0;
        }

        // 油流：速度 = rpm（流量）× 油温（粘度が低いほど流れやすい）× 油量
        const flowSpeed = autoFlow
          ? Math.min(
              0.6,
              (0.1 + 0.5 * rpmNorm) * (0.42 + 0.72 * tempNorm) * (lowOil ? 0.35 : 1),
            )
          : 0;
        oilColor.copy(COLD_OIL).lerp(HOT_OIL, tempNorm);

        for (const flow of flows) {
          const dimmed = flow.branch && lowOil;
          const gate = dimmed ? 0.15 : 1;
          flow.material.opacity = dimmed ? 0.25 : 0.92;
          flow.material.size = flow.size * (0.85 + 0.55 * viscosity01);
          flow.material.color.copy(oilColor);
          if (flowSpeed > 0) {
            flow.phase = (flow.phase + dt * flowSpeed * flow.speed * gate) % 1;
          }
          for (let i = 0; i < flow.count; i++) {
            const t = (flow.phase + i / flow.count) % 1;
            flow.curve.getPointAt(t, flowPoint);
            flow.attr.setXYZ(i, flowPoint.x, flowPoint.y, flowPoint.z);
          }
          flow.attr.needsUpdate = true;
        }

        /* ---------------- 标签避让（避开标题 / 工具条，消除互相重叠与裁切） ---------------- */
        const el = ctx.renderer.domElement;
        const cssW = el.clientWidth > 1 ? el.clientWidth : 640;
        const cssH = el.clientHeight > 1 ? el.clientHeight : 400;
        labelObstacles.length = 0;
        labelObstacles.push(
          { x1: 0, y1: 0, x2: Math.min(cssW * 0.55, 280), y2: 58 },
          { x1: Math.max(0, cssW - 250), y1: 0, x2: cssW, y2: 56 },
        );
        layoutLabels(labelAnchors, ctx.camera, ctx.renderer, labelObstacles);
      },
      dispose() {
        for (const tex of textures) tex.dispose();
        disposeObject(root);
        disposeMaterials(mats);
      },
    };
  },
};

export default lubricationScene;
