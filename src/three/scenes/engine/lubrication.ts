/**
 * engine-03 潤滑装置（オイル）の役割と経路
 *
 * 静的形状（断面エンジン・パン・ポンプ・フィルタ・クーラ・油路）は Sculta モデル
 * （models/scenes/engine-03.sculta）から読み込む。three.js 側はオイル経路の粒子・
 * 回転アニメーション・計器パネル（CanvasTexture）・油面のスケールを担当する。
 *
 * 交互：rpm（流量・油圧計）/ oilTemp（粘度 → 流れやすさ・色）/ lowOil（油面↓・油圧↓・油圧警告灯点灯）/
 *       autoFlow。参数与结论均来自正文（engine-03）。
 */
import * as THREE from 'three';
import {
  PALETTE,
  createGlowMaterial,
  createMaterials,
  disposeMaterials,
} from '../../core/materials';
import { normalizeCrankAngle, pistonOffset, valveStateOf } from '../../core/kinematics';
import {
  createCurve,
  createParticlePoints,
  disposeObject,
  setPartId,
  type Vec3Tuple,
} from '../../core/parts';
import { loadScultaModel } from '../../kit';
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

  async build(ctx: SceneBuildContext): Promise<SceneInstance> {
    const mats = createMaterials();
    const root = new THREE.Group();
    root.name = 'engine-03-root';
    const textures: THREE.Texture[] = [];
    const extraMaterials: THREE.Material[] = [];

    /* ----------------------- ホットスポット用アンカー（标签避让） ----------------------- */
    // 先于模型加入 root：引擎 followPart 取第一个同 partId 对象，会同这些锚点投影标签；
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

    /* --------------------- 半透明パーツ用の専用材質（Sculta の材質名に割り当て） --------------------- */
    const cutShellMat = createGlowMaterial(PALETTE.aluminum, 0.12, { opacity: 0.2, transparent: true });
    const filterPaperMat = createGlowMaterial(0xd8b25a, 0.35);
    const linerMat = createGlowMaterial(PALETTE.steel, 0.12, { opacity: 0.22, transparent: true });
    extraMaterials.push(cutShellMat, filterPaperMat, linerMat);

    /* ------------------------------ Sculta モデル ------------------------------ */
    const PUMP_X = -1.0;
    const PUMP_Y = 0.78;
    const model = await loadScultaModel('engine-03', {
      mats,
      rootName: 'engine-03-model',
      materials: {
        filter_shell: cutShellMat,
        filter_paper: filterPaperMat,
        liner_shell: linerMat,
      },
      bindings: {
        oil_pan: 'oil-pan',
        pan_oil: { partId: 'oil-pan', pivot: [0, 0.09, 0] },
        oil_pump: 'oil-pump',
        pump_gear: { pivot: [PUMP_X, PUMP_Y, 0.17], noPartId: true },
        pump_rotor_outer: { pivot: [PUMP_X, PUMP_Y, 0.395], noPartId: true },
        pump_rotor_inner: { pivot: [PUMP_X + 0.035, PUMP_Y + 0.025, 0.405], noPartId: true },
        oil_filter: 'oil-filter',
        oil_cooler: 'oil-cooler',
        crankshaft: 'crankshaft-bearing',
        crank_rotating: { pivot: [0, CRANK_Y, 0], noPartId: true },
        crank_drive_gear: { pivot: [PUMP_X, CRANK_Y, 0.17], noPartId: true },
        camshaft: 'camshaft',
        camshaft_group: { pivot: [0, 2.16, -0.12], noPartId: true },
        oil_gallery: 'oil-gallery',
        cylinder_liners: 'piston-wall',
        piston_0: { partId: 'piston-wall', pivot: [CYL_X[0], 1.55, BORE_Z] },
        piston_1: { partId: 'piston-wall', pivot: [CYL_X[1], 1.55, BORE_Z] },
        piston_2: { partId: 'piston-wall', pivot: [CYL_X[2], 1.55, BORE_Z] },
        piston_3: { partId: 'piston-wall', pivot: [CYL_X[3], 1.55, BORE_Z] },
        rod_0: { partId: 'piston-wall', pivot: [CYL_X[0], CRANK_Y, 0] },
        rod_1: { partId: 'piston-wall', pivot: [CYL_X[1], CRANK_Y, 0] },
        rod_2: { partId: 'piston-wall', pivot: [CYL_X[2], CRANK_Y, 0] },
        rod_3: { partId: 'piston-wall', pivot: [CYL_X[3], CRANK_Y, 0] },
        // バルブ（吸気 -0.12 / 排気 +0.12）
        valve_0_0: { pivot: [CYL_X[0] - 0.12, 0, 0.1], noPartId: true },
        valve_0_1: { pivot: [CYL_X[0] + 0.12, 0, 0.1], noPartId: true },
        valve_1_0: { pivot: [CYL_X[1] - 0.12, 0, 0.1], noPartId: true },
        valve_1_1: { pivot: [CYL_X[1] + 0.12, 0, 0.1], noPartId: true },
        valve_2_0: { pivot: [CYL_X[2] - 0.12, 0, 0.1], noPartId: true },
        valve_2_1: { pivot: [CYL_X[2] + 0.12, 0, 0.1], noPartId: true },
        valve_3_0: { pivot: [CYL_X[3] - 0.12, 0, 0.1], noPartId: true },
        valve_3_1: { pivot: [CYL_X[3] + 0.12, 0, 0.1], noPartId: true },
      },
      // 「油圧警告灯」「粘度」「働き」は three.js 側の CanvasTexture パネルが partId を持つ
      hotspots: ctx.hotspots?.filter(
        (h) => h.id !== 'oil-warning-lamp' && h.id !== 'viscosity' && h.id !== 'oil-roles',
      ),
    });
    root.add(model.root);

    /* ----------------------------- アニメーション対象ノード ----------------------------- */
    const oilSurface = model.find('pan_oil');
    const crankGroup = model.find('crank_rotating');
    const camGroup = model.find('camshaft_group');
    const driveGear = model.find('crank_drive_gear');
    const pumpGear = model.find('pump_gear');
    const outerRotor = model.find('pump_rotor_outer');
    const innerRotor = model.find('pump_rotor_inner');
    const pistons = [0, 1, 2, 3].map((i) => model.find(`piston_${i}`));
    const rods = [0, 1, 2, 3].map((i) => model.find(`rod_${i}`));
    const valves: THREE.Object3D[][] = [0, 1, 2, 3].map((i) => [
      model.find(`valve_${i}_0`),
      model.find(`valve_${i}_1`),
    ]);

    /* ----------------------------- 計器パネル（右） ----------------------------- */
    const gaugePanel = new THREE.Group();
    gaugePanel.name = 'oil-gauge-panel';
    gaugePanel.position.set(2.45, 1.88, 0.42);
    gaugePanel.rotation.y = 0.34;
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

    /* ----------------------------- 計器パネル（左：粘度・働き） ----------------------------- */
    const infoPanel = new THREE.Group();
    infoPanel.name = 'oil-info-panel';
    infoPanel.position.set(-2.3, 1.45, 0.42);
    infoPanel.rotation.y = 0.34;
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

    /* ----------------------------- 油流パーティクル（動的エフェクト） ----------------------------- */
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
        [PUMP_X, PUMP_Y, 0.36],
        [PUMP_X + 0.26, 0.98, 0.36],
        [0.3, 1.05, 0.42],
        [1.3, 1.1, 0.4],
        [1.82, 1.18, 0.34],
        [1.82, 1.5, 0.32],
        [1.82, 1.8, 0.32],
        [1.82, 1.2, 0.33],
        [1.82, 0.98, 0.37],
        [1.82, 0.78, 0.38],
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
          pistons[i].position.set(CYL_X[i], pistonY, BORE_Z);
          const rod = rods[i];
          rod.position.set(CYL_X[i], pinY, pinZ);
          rodDir.set(0, pistonY - pinY, BORE_Z - pinZ).normalize();
          rod.quaternion.setFromUnitVectors(UP, rodDir);
          const state = valveStateOf(normalizeCrankAngle((ang * 180) / Math.PI));
          valves[i][0].position.set(CYL_X[i] - 0.12, state.intake ? -0.05 : 0, 0.1);
          valves[i][1].position.set(CYL_X[i] + 0.12, state.exhaust ? -0.05 : 0, 0.1);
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
        disposeMaterials(extraMaterials);
      },
    };
  },
};

export default lubricationScene;
