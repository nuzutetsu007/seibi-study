/**
 * brake-04 ABS・駐車ブレーキ・制動補助装置
 * `mode` 切换三套子系统（其余槽位隐藏并沉出视口）：
 *   abs … 4 轮 + 車輪速センサ + 制御装置（ECU）+ 油圧ユニット（4 条带流动的制动管路）
 *   parking … ハンド・ブレーキ + ケーブル + 後輪制动器（鼓式剖面）
 *   booster / booster-off … 真空助力器剖面（踏板 + 吸気負圧配管 + 主缸）
 *
 * 静的形状は Sculta モデル（models/scenes/brake-04.sculta）から読み込む。3 つのサブシステムは
 * モデル内の abs_slot / parking_slot / booster_slot ノードに分かれており、three.js 側で
 * 表示切替（setSlot）と剛体アニメーション・流れ粒子・ランプ・ゲージ・説明板を扱う。
 */
import {
  createFlow,
  createGauge,
  createGlowMaterial,
  createLamp,
  createMaterials,
  createPlate,
  defineScene,
  disposeMaterials,
  disposeObject,
  loadScultaModel,
  PALETTE,
  type FlowHandle,
  type SceneDefinition,
  type SceneInstance,
  type SceneParams,
} from '../../kit';
import { frac, flag, setGlow, setSlot } from './brakes';

/* ---------------- アニメーション基準値（.sculta と同じ値） ---------------- */
const WHEEL_R = 0.26;
/** 4 輪の中心（three 座標） */
const ABS_WHEELS: [number, number, number][] = [
  [0.95, WHEEL_R, 0.68],
  [0.95, WHEEL_R, -0.68],
  [-0.95, WHEEL_R, 0.68],
  [-0.95, WHEEL_R, -0.68],
];
/** 駐車ブレーキの後輪ドラム（半径 0.22） */
const REAR_DRUMS: [number, number, number][] = [
  [-0.95, 0.26, 0.46],
  [-0.95, 0.26, -0.46],
];
const REAR_DRUM_R = 0.22;
const REAR_SHOE_L_X = -1.082;
const REAR_SHOE_R_X = -0.818;
const REAR_PISTON_A_X = -1.0204;
const REAR_PISTON_B_X = -0.8796;
const LEVER_Y = 0.62;

const PEDAL_CENTER: [number, number, number] = [-1.62, 0.95, 0];
const PEDAL_SWING = 0.34;
const PUSHROD_X = -1.4;
const DIAPHRAGM_X = -1.0;
const MASTER_PISTON_X = -0.05;
const MASTER_STROKE = 0.09;
const MASTER_FLUID_START = 0.005;
const MASTER_FLUID_END = 0.23;

/* ---------------- 配管・ケーブルの中心線（three 座標） ---------------- */
const ABS_LINE_PATHS: [number, number, number][][] = [
  [
    [0.55, 0.6, 0.12],
    [0.8, 0.5, 0.4],
    [0.95, 0.42, 0.58],
  ],
  [
    [0.55, 0.6, -0.12],
    [0.8, 0.5, -0.4],
    [0.95, 0.42, -0.58],
  ],
  [
    [0.18, 0.6, 0.12],
    [-0.25, 0.52, 0.45],
    [-0.72, 0.44, 0.6],
    [-0.95, 0.42, 0.66],
  ],
  [
    [0.18, 0.6, -0.12],
    [-0.25, 0.52, -0.45],
    [-0.72, 0.44, -0.6],
    [-0.95, 0.42, -0.66],
  ],
];
const CABLE_TRUNK_PATH: [number, number, number][] = [
  [0.7, 0.6, 0.06],
  [0.35, 0.46, 0.2],
  [-0.1, 0.4, 0.12],
  [-0.42, 0.38, 0],
];
const CABLE_BRANCH_PATHS: [number, number, number][][] = [0.68, -0.68].map((wz) => [
  [-0.46, 0.38, 0],
  [-0.7, 0.36, wz > 0 ? 0.3 : -0.3],
  [-0.9, 0.32, wz > 0 ? 0.42 : -0.42],
  [-0.95, 0.3, wz > 0 ? 0.46 : -0.46],
]);
const BOOSTER_LINE_PATH: [number, number, number][] = [
  [0.25, 1.1, 0],
  [0.5, 1.05, 0.2],
  [0.85, 0.6, 0.35],
  [1.15, 0.1, 0.4],
];
const VACUUM_PATH: [number, number, number][] = [
  [-0.95, 1.19, 0],
  [-1.15, 1.5, 0.18],
  [-1.55, 1.6, 0.3],
  [-1.95, 1.45, 0.32],
];

const scene: SceneDefinition = defineScene({
  id: 'brake-04',
  titleJa: 'ABS・駐車ブレーキ・制動補助装置',
  titleZh: 'ABS · 驻车制动 · 制动辅助装置',
  camera: { position: [0.5, 2.3, 4.9], target: [0, 0.65, 0], fov: 45 },
  presets: [
    { id: 'abs', label: 'ABS', position: [0.6, 2.5, 4.6], target: [0, 0.5, 0] },
    { id: 'parking', label: '駐車ブレーキ', position: [0.2, 2.0, 4.0], target: [0, 0.5, 0] },
    { id: 'booster', label: '倍力装置', position: [-0.3, 1.65, 3.3], target: [-0.55, 0.92, 0] },
  ],
  params: [
    {
      key: 'mode',
      kind: 'select',
      label: '装置を切り替える',
      description: 'ABS ／ 駐車ブレーキ ／ 倍力装置（吸気負圧あり・エンジン停止）を切り替える。',
      defaultValue: 'abs',
      options: [
        { value: 'abs', label: 'ABS' },
        { value: 'parking', label: '駐車ブレーキ' },
        { value: 'booster', label: '倍力装置（真空あり）' },
        { value: 'booster-off', label: '倍力装置（エンジン停止）' },
      ],
    },
    {
      key: 'slip',
      kind: 'slider',
      label: '車輪のスリップ',
      description: 'ABS 模式下模拟急制动时的车轮打滑（0–100%）。滑りやすい路面で车轮容易抱死。',
      defaultValue: 30,
      min: 0,
      max: 100,
      step: 10,
      unit: '%',
    },
    {
      key: 'surface',
      kind: 'select',
      label: '路面',
      description: 'ABS 不是在任何路面都一定缩短制动距离：碎石路或深雪中制动距离也可能变长。',
      defaultValue: 'dry',
      options: [
        { value: 'dry', label: '舗装路' },
        { value: 'gravel', label: '碎石路' },
        { value: 'snow', label: '深い雪' },
      ],
    },
    {
      key: 'abs',
      kind: 'toggle',
      label: 'ABS 作動',
      description: '关闭＝车轮抱死（ロック）：轮胎失去侧向力，打方向盘也无法转向。',
      defaultValue: true,
    },
    {
      key: 'parking',
      kind: 'slider',
      label: '駐車ブレーキ',
      description: '駐車ブレーキの引きしろ（0–100%）。引くとケーブルで後輪の制动器が効く。',
      defaultValue: 0,
      min: 0,
      max: 100,
      step: 10,
      unit: '%',
    },
    {
      key: 'pedal',
      kind: 'slider',
      label: 'ブレーキ・ペダル（倍力装置）',
      description: '倍力装置模式下的踏板踏力。真空ありなら小さい踏力でも強い制動力が得られる。',
      defaultValue: 0,
      min: 0,
      max: 100,
      step: 10,
      unit: '%',
    },
  ],
  hotspots: [
    {
      id: 'abs-ecu',
      labelJa: '制御装置（ECU）',
      labelZh: '控制装置（ECU）',
      description: '读取车轮转速传感器的信号，驱动液压单元精细调节制动液压。',
      position: [-0.38, 0.86, 0],
      followPart: true,
    },
    {
      id: 'abs-unit',
      labelJa: '油圧ユニット',
      labelZh: '液压单元',
      labelEn: 'hydraulic unit',
      description: '按控制装置的指令调节各车轮的制动压力，防止车轮抱死。',
      position: [0.38, 0.86, 0],
      followPart: true,
    },
    {
      id: 'wheel-speed-sensor',
      labelJa: '車輪速センサ',
      labelZh: '车轮转速传感器',
      labelEn: 'wheel speed sensor',
      description: '检测各车轮的转速。ABS 用它的信号判断车轮是否快要抱死。',
      position: [0.95, 0.62, 0.7],
      followPart: true,
    },
    {
      id: 'parking-lever',
      labelJa: '駐車ブレーキ',
      labelZh: '驻车制动（手刹）',
      labelEn: 'parking brake',
      description: '停车后固定车辆、防止其移动。有手柄式、踏板式和电动式等；在坡道停车时要确实拉紧后再下车。',
      position: [0.85, 0.85, 0],
      followPart: true,
    },
    {
      id: 'parking-cable',
      labelJa: 'ケーブル',
      labelZh: '驻车制动拉索',
      description: '把ハンド・ブレーキ的动量传到后轮制动器的拉索。行程（自由行程）过大时制动不良。',
      position: [0.1, 0.4, 0.45],
      followPart: true,
    },
    {
      id: 'rear-brake',
      labelJa: '後輪のブレーキ',
      labelZh: '后轮制动器',
      description: '驻车制动多作用于后轮。拉着驻车制动行驶会拖滞、过热、异常磨损。',
      position: [-0.95, 0.5, 0.5],
      followPart: true,
    },
    {
      id: 'brake-booster',
      labelJa: '倍力装置',
      labelZh: '助力装置（制动助力器）',
      labelEn: 'brake booster',
      description: '利用发动机的进气负压（真空）帮助踩踏板的力。发动机停止或真空泄漏时踏板变重。',
      position: [-0.95, 1.2, 0],
      followPart: true,
    },
    {
      id: 'vacuum-line',
      labelJa: '吸気負圧の配管',
      labelZh: '真空（进气负压）管路',
      description: '把发动机的吸気負圧（真空）送到倍力装置。真空泄漏时失去助力，踏板会变重。',
      position: [-0.95, 1.45, 0.25],
      followPart: true,
    },
    {
      id: 'booster-pedal',
      labelJa: 'ブレーキ・ペダル',
      labelZh: '制动踏板',
      labelEn: 'brake pedal',
      description: '踏力经过倍力装置被放大后才推动主缸活塞。',
      position: [-1.55, 0.75, 0],
      followPart: true,
    },
    {
      id: 'booster-master',
      labelJa: 'マスタ・シリンダ',
      labelZh: '主缸',
      labelEn: 'master cylinder',
      description: '被放大的力在这里挤压制动液，产生液压送往各车轮。',
      position: [0.05, 1.05, 0],
      followPart: true,
    },
  ],
  steps: [
    {
      id: 'step-abs',
      label: 'ABS の構成',
      captionZh: '车轮转速传感器检测各轮转速，控制装置（ECU）驱动液压单元调节各车轮的制动压力。',
      captionJa: '車輪速センサの信号を制御装置が読み、油圧ユニットで各車輪のブレーキ圧を調整する。',
      presetId: 'abs',
      params: { mode: 'abs', slip: 30, abs: true, surface: 'dry' },
      highlight: ['wheel-speed-sensor', 'abs-ecu', 'abs-unit'],
    },
    {
      id: 'step-abs-lock',
      label: '車輪がロックすると',
      captionZh: '关闭 ABS 并加大打滑：车轮抱死后轮胎无法产生侧向力，打方向盘也无法转向。ABS 让车轮不完全停转而继续制动，使转向操控更容易。',
      captionJa: '車輪がロックすると、タイヤは横の力を出せなくなり、ハンドルを切っても曲がれなくなる。',
      presetId: 'abs',
      params: { mode: 'abs', slip: 90, abs: false },
      highlight: ['abs-unit'],
    },
    {
      id: 'step-abs-surface',
      label: '滑りやすい路面',
      captionZh: 'ABS 并不是在任何路面都一定缩短制动距离；在碎石路或深雪中，制动距离也可能变长。ABS 工作时踏板会振动、发出声音，但这并非故障。',
      captionJa: 'ABS は制動距離を必ず短くする装置ではない。碎石路や深雪では長くなることがある。',
      presetId: 'abs',
      params: { mode: 'abs', slip: 70, abs: true, surface: 'snow' },
      highlight: ['wheel-speed-sensor'],
    },
    {
      id: 'step-parking',
      label: '駐車ブレーキ',
      captionZh: '拉紧ハンド・ブレーキ，经拉索使后轮制动器起作用。坡道停车要确实拉紧后再下车。',
      captionJa: '駐車ブレーキは停車した車が動かないように固定するためのブレーキ。',
      presetId: 'parking',
      params: { mode: 'parking', parking: 100 },
      highlight: ['parking-lever', 'parking-cable', 'rear-brake'],
    },
    {
      id: 'step-booster',
      label: '倍力装置（真空あり）',
      captionZh: '发动机的进气负压（真空）帮助踏力，使较小的踏力也能获得较强的制动力。',
      captionJa: 'エンジンの吸気負圧を利用して、少ない踏力でも強い制動力が得られる。',
      presetId: 'booster',
      params: { mode: 'booster', pedal: 60 },
      highlight: ['brake-booster', 'vacuum-line'],
    },
    {
      id: 'step-booster-off',
      label: 'エンジン停止・真空漏れ',
      captionZh: '发动机停止或真空泄漏时失去助力：同样的踏力下液压下降，踏板变重。',
      captionJa: 'エンジン停止中や真空漏れのときはペダルが重くなる。',
      presetId: 'booster',
      params: { mode: 'booster-off', pedal: 60 },
      highlight: ['brake-booster'],
    },
  ],


  async build(ctx): Promise<SceneInstance> {
    const mats = createMaterials();
    /** ブレーキ液（発光アンバー・半透明） */
    const fluidMat = createGlowMaterial(PALETTE.oil, 0.5, { opacity: 0.85, transparent: true });
    /** 摩擦発熱（暗い状態で作成し、update で emissive を上げる） */
    const heatMat = createGlowMaterial(PALETTE.hot, 0.05, { opacity: 0.4, transparent: true });

    /* ---------------- Sculta モデル：ABS / 駐車ブレーキ / 倍力装置 ---------------- */
    const model = await loadScultaModel('brake-04', {
      mats,
      rootName: 'brake-04-root',
      materials: { brakeFluid: fluidMat, heatGlow: heatMat },
      bindings: {
        /* --- ABS --- */
        abs_slot: { noPartId: true, pivot: [0, 0, 0] },
        wa: { noPartId: true, pivot: ABS_WHEELS[0] },
        wb: { noPartId: true, pivot: ABS_WHEELS[1] },
        wc: { noPartId: true, pivot: ABS_WHEELS[2] },
        wd: { noPartId: true, pivot: ABS_WHEELS[3] },
        abs_sensor_a: { partId: 'wheel-speed-sensor', pivot: [0.95, 0.54, 0.68] },
        abs_sensor_b: { partId: 'wheel-speed-sensor', pivot: [0.95, 0.54, -0.68] },
        abs_sensor_c: { partId: 'wheel-speed-sensor', pivot: [-0.95, 0.54, 0.68] },
        abs_sensor_d: { partId: 'wheel-speed-sensor', pivot: [-0.95, 0.54, -0.68] },
        abs_unit: { partId: 'abs-unit', pivot: [0.38, 0.66, 0] },
        abs_ecu: { partId: 'abs-ecu', pivot: [-0.42, 0.68, 0] },
        /* --- 駐車ブレーキ --- */
        parking_slot: { noPartId: true, pivot: [0, 0, 0] },
        parking_lever: { partId: 'parking-lever', pivot: [0.86, LEVER_Y, 0] },
        cable_trunk: { partId: 'parking-cable', pivot: [0.1, 0.42, 0.14] },
        da_spin: { partId: 'rear-brake', pivot: REAR_DRUMS[0] },
        db_spin: { partId: 'rear-brake', pivot: REAR_DRUMS[1] },
        da_heat: { noPartId: true, pivot: REAR_DRUMS[0] },
        db_heat: { noPartId: true, pivot: REAR_DRUMS[1] },
        da_shoe_left: { noPartId: true, pivot: [REAR_SHOE_L_X, 0.26, 0.475] },
        da_shoe_right: { noPartId: true, pivot: [REAR_SHOE_R_X, 0.26, 0.475] },
        db_shoe_left: { noPartId: true, pivot: [REAR_SHOE_L_X, 0.26, -0.445] },
        db_shoe_right: { noPartId: true, pivot: [REAR_SHOE_R_X, 0.26, -0.445] },
        da_pist_a: { noPartId: true, pivot: [REAR_PISTON_A_X, 0.4228, 0.47] },
        da_pist_b: { noPartId: true, pivot: [REAR_PISTON_B_X, 0.4228, 0.47] },
        db_pist_a: { noPartId: true, pivot: [REAR_PISTON_A_X, 0.4228, -0.45] },
        db_pist_b: { noPartId: true, pivot: [REAR_PISTON_B_X, 0.4228, -0.45] },
        /* --- 倍力装置 --- */
        booster_slot: { noPartId: true, pivot: [0, 0, 0] },
        pedal_frame: { partId: 'booster-pedal', pivot: PEDAL_CENTER },
        pedal_arm: { noPartId: true, pivot: PEDAL_CENTER },
        pushrod_pedal: { noPartId: true, pivot: [PUSHROD_X, 0.95, 0] },
        brake_booster: { partId: 'brake-booster', pivot: [-0.95, 0.95, 0] },
        booster_diaphragm: { noPartId: true, pivot: [DIAPHRAGM_X, 0.95, 0] },
        booster_master: { partId: 'booster-master', pivot: [0.05, 0.95, 0] },
        bm_piston: { noPartId: true, pivot: [MASTER_PISTON_X, 0.95, 0] },
        bm_fluid: { noPartId: true, pivot: [MASTER_FLUID_START, 0.95, 0] },
        vacuum_line: { partId: 'vacuum-line', pivot: [-1.3, 1.55, 0.28] },
      },
      hotspots: ctx.hotspots,
    });
    const root = model.root;

    /* ---------------- スロット（表示切替） ---------------- */
    const absSlot = model.find('abs_slot');
    const parkingSlot = model.find('parking_slot');
    const boosterSlot = model.find('booster_slot');

    /* ---------------- ABS の可動部 ---------------- */
    const absWheels = ['wa', 'wb', 'wc', 'wd'].map((name) => model.find(name));

    /* ---------------- 駐車ブレーキの可動部 ---------------- */
    const lever = model.find('parking_lever');
    const rearDrums = ['da', 'db'].map((prefix) => ({
      heat: model.find(`${prefix}_heat`),
      shoeLeft: model.find(`${prefix}_shoe_left`),
      shoeRight: model.find(`${prefix}_shoe_right`),
      pistonA: model.find(`${prefix}_pist_a`),
      pistonB: model.find(`${prefix}_pist_b`),
    }));

    /* ---------------- 倍力装置の可動部 ---------------- */
    const pedalArm = model.find('pedal_arm');
    const pushrod = model.find('pushrod_pedal');
    const diaphragm = model.find('booster_diaphragm');
    const masterPiston = model.find('bm_piston');
    const masterFluid = model.find('bm_fluid');

    /* ---------------- 流れ粒子（Points のみ three.js） ---------------- */
    const absLineFlows: FlowHandle[] = ABS_LINE_PATHS.map((points) => {
      const flow = createFlow({
        paths: [points],
        color: 0x4fb3e8,
        count: 6,
        size: 0.036,
        speed: 0.3,
        opacity: 0.9,
        name: 'abs-brake-line-flow',
      });
      absSlot.add(flow.group);
      return flow;
    });

    const cableTrunkFlow = createFlow({
      paths: [CABLE_TRUNK_PATH],
      color: 0xf5a524,
      count: 6,
      size: 0.035,
      speed: 0.3,
      opacity: 0.9,
      name: 'parking-cable-flow',
    });
    parkingSlot.add(cableTrunkFlow.group);

    const cableBranchFlows: FlowHandle[] = CABLE_BRANCH_PATHS.map((points) => {
      const flow = createFlow({
        paths: [points],
        color: 0xf5a524,
        count: 5,
        size: 0.03,
        speed: 0.3,
        opacity: 0.9,
        name: 'parking-cable-branch-flow',
      });
      parkingSlot.add(flow.group);
      return flow;
    });

    const boosterLineFlow = createFlow({
      paths: [BOOSTER_LINE_PATH],
      color: 0xf5a524,
      count: 8,
      size: 0.04,
      speed: 0.25,
      opacity: 0.9,
      name: 'booster-brake-line-flow',
    });
    boosterSlot.add(boosterLineFlow.group);
    boosterLineFlow.update(0, 0); // 初期配置のみ（このシーンでは駆動しない）

    const vacuumFlow = createFlow({
      paths: [VACUUM_PATH],
      color: 0x8ad8ff,
      count: 8,
      size: 0.04,
      speed: 0.3,
      opacity: 0.9,
      name: 'vacuum-line-flow',
    });
    boosterSlot.add(vacuumFlow.group);

    /* ---------------- ABS 警告ランプ（発光色が変わるので three.js） ---------------- */
    const absLamp = createLamp({ color: 0xff4d4d, radius: 0.06, on: false });
    absLamp.group.position.set(-0.42, 0.84, 0.14);
    absSlot.add(absLamp.group);

    /* ---------------- 仪表 + 说明板 ---------------- */
    // 每个槽位各一个表（放在槽位内，随槽位一起隐藏，标题语义也对得上）
    const gaugeAbs = createGauge({
      title: '車輪の回転',
      unit: '%',
      min: 0,
      max: 100,
      value: 100,
      mode: 'bar',
      ranges: [
        { to: 20, color: '#ff4d4d' },
        { to: 100, color: '#58c4dc' },
      ],
      width: 0.85,
      position: [1.35, 1.85, -1.3],
    });
    absSlot.add(gaugeAbs.group);

    const gaugeParking = createGauge({
      title: '駐車ブレーキの引きしろ',
      unit: '%',
      min: 0,
      max: 100,
      value: 0,
      mode: 'bar',
      ranges: [
        { to: 20, color: '#58c4dc' },
        { to: 100, color: '#f5a524' },
      ],
      width: 0.85,
      position: [1.35, 1.85, -1.3],
    });
    parkingSlot.add(gaugeParking.group);

    const gaugeBooster = createGauge({
      title: '油圧（助力後）',
      unit: '%',
      min: 0,
      max: 100,
      value: 0,
      mode: 'bar',
      ranges: [
        { to: 40, color: '#ff4d4d' },
        { to: 100, color: '#58c4dc' },
      ],
      width: 0.85,
      position: [1.35, 1.85, -1.3],
    });
    boosterSlot.add(gaugeBooster.group);

    const plate = createPlate({
      title: 'ABS',
      lines: ['車輪速センサが各車輪の回転を検知する'],
      width: 1.6,
      lamp: 'cyan',
      position: [-0.35, 1.95, -1.3],
    });
    root.add(plate.group);

    /* ---------------- 帧更新 ---------------- */
    let absAngle = 0;
    let plateSig = '';
    const update = (dt: number, elapsed: number, params: SceneParams): void => {
      const mode = String(params.mode ?? 'abs');
      const isAbs = mode === 'abs';
      const isParking = mode === 'parking';
      const boosterVac = mode === 'booster';
      const isBooster = boosterVac || mode === 'booster-off';

      setSlot(absSlot, isAbs);
      setSlot(parkingSlot, isParking);
      setSlot(boosterSlot, isBooster);

      let sig = mode;
      let absRatio = 0;
      let parkedAmount = 0;
      let pressured = 0;

      if (isAbs) {
        const slip = frac(params, 'slip', 30);
        const absOn = flag(params, 'abs', true);
        const surface = String(params.surface ?? 'dry');
        const locked = !absOn && slip > 0.45;

        // 車輪の回転：ABS 作動時は回転を保ち、抱死時は停止（示意）
        const ratio = locked ? 0 : absOn ? 1 - slip * 0.5 : 1 - slip * 0.9;
        absAngle += dt * 3 * Math.max(0, ratio);
        for (const wheel of absWheels) wheel.rotation.z = absAngle;
        absRatio = Math.max(0, ratio);

        // 液压脉动（ABS 作動时反复调节）
        const pulse = absOn ? 0.35 + 0.65 * Math.abs(Math.sin(elapsed * 9)) : 1;
        for (const flow of absLineFlows) {
          flow.update(elapsed, locked ? 0 : (0.2 + slip * 0.5) * pulse);
        }
        absLamp.setOn(locked);

        sig = `abs|${absOn}|${locked}|${surface}|${slip > 0.45 ? 's' : 'g'}`;
      }

      if (isParking) {
        const pull = frac(params, 'parking', 0);
        lever.rotation.z = -pull * 0.55;
        cableTrunkFlow.update(elapsed, 0.08 + pull * 0.6);
        for (const flow of cableBranchFlows) flow.update(elapsed, 0.08 + pull * 0.6);
        // ドラム側の制动蹄張り出し + ホイール・シリンダのピストン + 摩擦発熱
        const clamp = Math.min(1, pull * 1.1);
        const out = clamp * REAR_DRUM_R * 0.075;
        for (const drum of rearDrums) {
          drum.shoeLeft.position.x = REAR_SHOE_L_X - out;
          drum.shoeRight.position.x = REAR_SHOE_R_X + out;
          drum.pistonA.position.x = REAR_PISTON_A_X - out * 0.5;
          drum.pistonB.position.x = REAR_PISTON_B_X + out * 0.5;
          setGlow([drum.heat], 0.02 + pull * 0.6);
        }
        parkedAmount = pull;
        sig = `parking|${pull > 0.05 ? 'on' : 'off'}`;
      }

      if (isBooster) {
        const pedalAmount = frac(params, 'pedal', 0);
        const assist = boosterVac ? 1 : 0.4;
        // 踏板：アーム回転 + 推杆移動
        pedalArm.rotation.z = pedalAmount * PEDAL_SWING;
        pushrod.position.x = PUSHROD_X + pedalAmount * 0.05;
        // ダイヤフラム（真空ありのほうが大きく動く）
        diaphragm.position.x = DIAPHRAGM_X + pedalAmount * (boosterVac ? 0.1 : 0.045);
        // 主缸：ピストン移動 + 液柱の伸縮
        const stroke = pedalAmount * (boosterVac ? 1 : 0.55);
        const pistonX = MASTER_PISTON_X + stroke * MASTER_STROKE;
        masterPiston.position.x = pistonX;
        const fluidStart = pistonX + 0.055;
        masterFluid.position.x = fluidStart;
        masterFluid.scale.x = Math.max(0.02, MASTER_FLUID_END - fluidStart);
        vacuumFlow.update(elapsed, boosterVac ? 0.3 : 0);
        pressured = Math.min(1, pedalAmount * assist);
        sig = `booster|${boosterVac ? 'on' : 'off'}`;
      }

      gaugeAbs.update(absRatio * 100);
      gaugeParking.update(parkedAmount * 100);
      gaugeBooster.update(pressured * 100);

      if (sig !== plateSig) {
        plateSig = sig;
        if (mode === 'abs') {
          const surface = String(params.surface ?? 'dry');
          const slip = frac(params, 'slip', 30);
          const locked = !flag(params, 'abs', true) && slip > 0.45;
          if (locked) {
            plate.setLamp('red');
            plate.setText('車輪がロックすると', [
              'タイヤは横の力を出せなくなり、ハンドルを切っても曲がれない',
              'ABS は車輪の回転を完全には止めずにブレーキを効かせる',
              'ABS 作動時の踏板の振動や音は故障ではない',
            ]);
          } else if (surface !== 'dry') {
            plate.setLamp('amber');
            plate.setText('滑りやすい路面と ABS', [
              '碎石路や深雪では制動距離が長くなることもある',
              'ABS は制動距離を必ず短くする装置ではない',
              'ABS 作動時の踏板の振動や音は故障ではない',
            ]);
          } else if (slip > 0.45) {
            plate.setLamp('cyan');
            plate.setText('ABS 作動中', [
              '油圧ユニットが各車輪のブレーキ圧を細かく調整する',
              '車輪のロックを防ぎ、ハンドル操作をしやすくする',
              'ABS 作動時の踏板の振動や音は故障ではない',
            ]);
          } else {
            plate.setLamp('cyan');
            plate.setText('ABS', [
              '車輪速センサが各車輪の回転を検知する',
              '制御装置が油圧ユニットに指令を出す',
              'ABS は急ブレーキや滑りやすい路面で車輪のロックを防ぐ',
            ]);
          }
        } else if (mode === 'parking') {
          plate.setLamp('amber');
          plate.setText('駐車ブレーキ', [
            '停車した車が動かないように固定するためのブレーキ',
            'ハンド・ブレーキやペダル式、電動式のものがある',
            '引きずると過熱や異常摩耗の原因になる',
          ]);
        } else if (boosterVac) {
          plate.setLamp('cyan');
          plate.setText('倍力装置（真空あり）', [
            'エンジンの吸気負圧を利用して踏力を助ける',
            '少ない踏力でも強い制動力が得られる',
            '主缸のピストンが押されて油圧が生じる',
          ]);
        } else {
          plate.setLamp('red');
          plate.setText('倍力装置が働かないとき', [
            'エンジン停止中や真空漏れではペダルが重くなる',
            '同じ踏力では強い制動力が得られない',
            '真空配管の漏れを点検する',
          ]);
        }
      }
    };

    update(0, 0, {});

    return {
      root,
      update,
      dispose(): void {
        gaugeAbs.dispose();
        gaugeParking.dispose();
        gaugeBooster.dispose();
        plate.dispose();
        for (const flow of absLineFlows) flow.dispose();
        cableTrunkFlow.dispose();
        for (const flow of cableBranchFlows) flow.dispose();
        boosterLineFlow.dispose();
        vacuumFlow.dispose();
        disposeMaterials(mats);
        fluidMat.dispose();
        heatMat.dispose();
        disposeObject(root);
      },
    };
  },
});

export default scene;
