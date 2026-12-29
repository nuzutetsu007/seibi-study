/**
 * drive-04 ディファレンシャルと駆動方式（差速器与驱动方式）
 *
 * 两套机构：
 *   1) 车桥总成（轴线 = X）：ファイナル・ギヤ（ドライブ・ピニオン + リング・ギヤ）→ デファレンシャル
 *      （リング・ギヤ / キャリヤ / プラネット・ギヤ / サイド・ギヤ）→ ドライブ・シャフト → 等速ジョイント → 左右の車輪。
 *      `turn` 转弯：内轮慢、外轮快（ω左 + ω右 = 2ωキャリヤ）；`lsd` 打开时限制左右转速差。
 *   2) 地板上的俯视示意：`layout` 选择 FF / FR / RR / 4WD，高亮被驱动的车轮与动力路径。
 * 所有结论都来自单元正文。
 */
import * as THREE from 'three';
import {
  createFlow,
  createGauge,
  createMaterials,
  createPlate,
  defineScene,
  disposeMaterials,
  disposeObject,
  loadScultaModel,
  type FlowHandle,
  type SceneDefinition,
  type SceneInstance,
  type SceneParams,
  type ScultaPartBinding,
} from '../../kit';

const AXLE_Y = 0.45;
const RING_R = 0.36;
const PINION_R = 0.11;
const WHEEL_X = 1.78;

type LayoutKey = 'FF' | 'FR' | 'RR' | '4WD';

/** 各驱动方式：哪些车轮被驱动、是否需要传动轴传动后桥、发动机位置 */
const LAYOUTS: Record<
  LayoutKey,
  { fl: boolean; fr: boolean; rl: boolean; rr: boolean; prop: boolean; rearEngine: boolean }
> = {
  FF: { fl: true, fr: true, rl: false, rr: false, prop: false, rearEngine: false },
  FR: { fl: false, fr: false, rl: true, rr: true, prop: true, rearEngine: false },
  RR: { fl: false, fr: false, rl: true, rr: true, prop: false, rearEngine: true },
  '4WD': { fl: true, fr: true, rl: true, rr: true, prop: true, rearEngine: false },
};

const LAYOUT_TEXT: Record<LayoutKey, { title: string; lines: string[] }> = {
  FF: {
    title: 'FF：前部エンジン前輪駆動',
    lines: [
      'エンジンとトランスミッションを車体の前に横置き',
      'デファレンシャルと変速機をまとめたトランスアクスル',
      'ドライブ・シャフトで前輪へ動力を伝える',
    ],
  },
  FR: {
    title: 'FR：前部エンジン後輪駆動',
    lines: ['プロペラ・シャフトで後輪側へ動力を送る', '後輪側のデファレンシャルから左右の車輪へ'],
  },
  RR: {
    title: 'RR：後部エンジン後輪駆動',
    lines: ['エンジンが後部にある後輪駆動', '駆動方式には FF・FR・RR・4WD がある'],
  },
  '4WD': {
    title: '4WD：四輪駆動',
    lines: [
      'トランスファが前後の車軸に動力を分ける',
      'プロペラ・シャフトで後輪側へも動力を送る',
      'デフ・オイルの量と漏れを点検する',
    ],
  },
};

const scene: SceneDefinition = defineScene({
  id: 'drive-04',
  titleJa: 'ディファレンシャルと駆動方式',
  titleZh: '差速器与驱动方式',
  camera: { position: [5.0, 4.4, 7.4], target: [0, 0.5, 1.9], fov: 45 },
  presets: [
    { id: 'overview', label: '全体', position: [5.0, 4.4, 7.4], target: [0, 0.5, 1.9] },
    { id: 'diff', label: 'デファレンシャル', position: [3.6, 1.7, 2.4], target: [0, 0.5, 0] },
    { id: 'layout', label: '駆動方式の俯瞰', position: [2.2, 4.8, 4.6], target: [0, 0.1, 3.0] },
  ],
  params: [
    {
      key: 'turn',
      kind: 'slider',
      label: 'ハンドル（旋回）',
      description:
        '转弯量：左端 = 左旋回（左輪が内側で遅く、右輪が速い）、右端 = 右旋回。直進（0）では左右が同じ速さで回る。',
      defaultValue: 0,
      min: -100,
      max: 100,
      step: 5,
      unit: '%',
    },
    {
      key: 'layout',
      kind: 'select',
      label: '駆動方式',
      description: '切换 FF / FR / RR / 4WD：高亮被驱动的车轮与动力路径。',
      defaultValue: 'FF',
      options: [
        { value: 'FF', label: 'FF（前部エンジン前輪駆動）' },
        { value: 'FR', label: 'FR（前部エンジン後輪駆動）' },
        { value: 'RR', label: 'RR（後部エンジン後輪駆動）' },
        { value: '4WD', label: '4WD（四輪駆動）' },
      ],
    },
    {
      key: 'lsd',
      kind: 'toggle',
      label: 'LSD（差動制限装置）',
      description: '打开 LSD：限制左右车轮的转速差，即使一侧车轮容易打滑也能把驱动力传递出去。',
      defaultValue: false,
    },
  ],
  hotspots: [
    {
      id: 'final-gear',
      labelJa: 'ファイナル・ギヤ',
      labelZh: '主减速器',
      labelEn: 'final gear',
      description: '把发动机动力传到车轮的最后一部分。由主动小齿轮（ドライブ・ピニオン）和齿圈（リング・ギヤ）组成，起减速增扭的作用。',
      position: [0, 1.5, 0],
      followPart: true,
    },
    {
      id: 'diff-gear',
      labelJa: 'デファレンシャル・ギヤ',
      labelZh: '差速器齿轮',
      labelEn: 'differential gear',
      description:
        '差速器在转弯时吸收左右车轮的转速差：直行时左右同速转动，转弯时内侧车轮慢、外侧车轮快，从而防止轮胎打滑、顺畅转弯。',
      position: [0, 0.06, 0],
    },
    {
      id: 'drive-shaft',
      labelJa: 'ドライブ・シャフト',
      labelZh: '半轴（驱动轴）',
      labelEn: 'drive shaft',
      description: '差速器到车轮之间用半轴传递动力。独立悬架的车辆使用等速万向节来适应车轮上下跳动和转向造成的角度变化。',
      position: [-0.8, AXLE_Y, 0],
      followPart: true,
    },
    {
      id: 'cv-joint',
      labelJa: '等速ジョイント',
      labelZh: '等速万向节',
      labelEn: 'constant velocity joint',
      description: '独立悬架的车辆中，半轴使用等速万向节，以适应车轮的上下跳动和转向造成的角度变化。',
      position: [-1.45, AXLE_Y, 0],
      followPart: true,
    },
    {
      id: 'lsd',
      labelJa: 'LSD',
      labelZh: '限滑差速器',
      labelEn: 'limited slip differential',
      description:
        'LSD（差動制限装置）在一侧车轮容易打滑时，也能限制左右转速差并把驱动力传递出去；在湿滑路面或运动驾驶时有用。',
      position: [0.34, 0.8, 0.1],
    },
    {
      id: 'diff-oil',
      labelJa: 'デフ・オイル',
      labelZh: '差速器油',
      labelEn: 'differential oil',
      description: '差速器里装有差速器油，因此要检查油量和有无泄漏。',
      position: [0.24, 0.84, 0.14],
      followPart: true,
    },
    {
      id: 'drive-layout',
      labelJa: '駆動方式（FF・FR・RR・4WD）',
      labelZh: '驱动方式',
      description:
        '驱动方式有 FF（前置发动机前轮驱动）、FR（前置发动机后轮驱动）、RR（后置发动机后轮驱动）、4WD（四轮驱动）。FR 车和四驱车用传动轴把动力送往后方车桥。',
      position: [0, 0.52, 3.0],
    },
  ],
  steps: [
    {
      id: 'step-overview',
      label: '全体を見る',
      captionZh:
        '把发动机动力传到车轮的最后一部分是主减速器和差速器：主减速器（主动小齿轮 + 齿圈）减速增扭，差速器把动力分给左右车轮。',
      captionJa: 'エンジンの動力を車輪に伝える最後の部分がファイナル・ギヤとデファレンシャルである。',
      presetId: 'diff',
      params: { turn: 0, layout: 'FF', lsd: false },
      highlight: ['final-gear', 'diff-gear', 'drive-shaft'],
    },
    {
      id: 'step-straight',
      label: '直進：左右同速',
      captionZh: '直行时左右车轮同速转动：行星小齿轮（プラネット・ギヤ）不自转，左右的车轮与半轴以相同转速旋转。',
      captionJa: '直進のときは左右の車輪が同じ速さで回る。',
      presetId: 'diff',
      params: { turn: 0, lsd: false },
      highlight: ['diff-gear'],
    },
    {
      id: 'step-turn',
      label: 'カーブ：回転差を吸収',
      captionZh:
        '转弯时内侧车轮转得慢、外侧车轮转得快。差速器吸收左右转速差，防止轮胎打滑，使车辆顺畅转弯；左右转速的平均始终等于齿圈（差速器壳）的转速。',
      captionJa: 'カーブでは内側の車輪が遅く、外側の車輪が速く回る。',
      presetId: 'diff',
      params: { turn: 80, lsd: false },
      highlight: ['diff-gear', 'drive-shaft'],
    },
    {
      id: 'step-lsd',
      label: 'LSD で回転差を制限',
      captionZh: '打开 LSD：限制左右车轮的转速差。即使一侧车轮容易打滑，也能把驱动力传递出去；在湿滑路面或运动驾驶时有用。',
      captionJa: 'LSDは左右の回転差を制限し、駆動力を伝える。',
      presetId: 'diff',
      params: { turn: 80, lsd: true },
      highlight: ['lsd'],
    },
    {
      id: 'step-ff',
      label: 'FF：前輪駆動',
      captionZh: 'FF：发动机和变速器横向布置在车体前部，使用把差速器和变速机构合为一体的变速驱动桥，经半轴把动力传给前轮。',
      captionJa: 'FFは前部に横置きしたエンジンで前輪を駆動する。',
      presetId: 'layout',
      params: { layout: 'FF', turn: 0 },
      highlight: ['drive-layout'],
    },
    {
      id: 'step-fr',
      label: 'FR：後輪駆動',
      captionZh: 'FR：FR 车用传动轴把动力送往后方车桥，再由后轮侧的差速器分给左右车轮。',
      captionJa: 'FR車はプロペラ・シャフトで後輪側へ動力を送る。',
      presetId: 'layout',
      params: { layout: 'FR', turn: 0 },
      highlight: ['drive-layout'],
    },
    {
      id: 'step-4wd',
      label: '4WD と RR',
      captionZh:
        '4WD 是四轮驱动，用分动器把动力分配给前后车桥；RR 是后置发动机后轮驱动。驱动方式共有 FF、FR、RR、4WD 四种。',
      captionJa: '4WDは四輪駆動、RRは後部エンジンの後輪駆動である。',
      presetId: 'layout',
      params: { layout: '4WD', turn: 0 },
      highlight: ['drive-layout'],
    },
    {
      id: 'step-check',
      label: '等速ジョイントと点検',
      captionZh:
        '独立悬架的车辆使用等速万向节，以适应车轮上下跳动和转向造成的角度变化；差速器里装有差速器油，要检查油量和有无泄漏。',
      captionJa: '等速ジョイントとデフ・オイルの点検。',
      presetId: 'diff',
      params: { turn: 50, lsd: false },
      highlight: ['cv-joint', 'diff-oil'],
    },
  ],

  async build(ctx): Promise<SceneInstance> {
    const mats = createMaterials();
    const root = new THREE.Group();
    root.name = 'drive-04-root';

    const PINION_Y = AXLE_Y + RING_R + PINION_R - 0.04;
    const FRONT_Z = 2.05;
    const REAR_Z = 3.95;
    const WHEEL_X2 = 0.72;
    const ENGINE_Z = 1.72;
    const ENGINE_Z_REAR = 4.28;

    /* ---------------- Sculta 模型：车桥总成 + 駆動方式俯瞰図 ---------------- */
    const bindings: Record<string, string | ScultaPartBinding> = {
      pinion: { partId: 'final-gear', pivot: [0, PINION_Y, 0] },
      ring_gear: { noPartId: true, pivot: [0, AXLE_Y, 0] },
      carrier: { noPartId: true, pivot: [0, AXLE_Y, 0] },
      planet_0: { noPartId: true, pivot: [0, AXLE_Y - 0.22, 0] },
      planet_1: { noPartId: true, pivot: [0, AXLE_Y + 0.22, 0] },
      side_gear_l: { partId: 'diff-gear', pivot: [-0.1, AXLE_Y, 0] },
      side_gear_r: { partId: 'diff-gear', pivot: [0.1, AXLE_Y, 0] },
      drive_shaft_l: { partId: 'drive-shaft', pivot: [-0.8, AXLE_Y, 0] },
      drive_shaft_r: { partId: 'drive-shaft', pivot: [0.8, AXLE_Y, 0] },
      cv_joint_l: { partId: 'cv-joint', pivot: [-1.48, AXLE_Y, 0] },
      cv_joint_r: { partId: 'cv-joint', pivot: [1.48, AXLE_Y, 0] },
      wheel_l: { partId: 'wheel', pivot: [-WHEEL_X, AXLE_Y, 0] },
      wheel_r: { partId: 'wheel', pivot: [WHEEL_X, AXLE_Y, 0] },
      oil_plug: 'diff-oil',
      engine_block: { noPartId: true, pivot: [0, 0.2, ENGINE_Z] },
      driven_mark_fl: { noPartId: true, pivot: [-WHEEL_X2, 0.28, FRONT_Z] },
      driven_mark_fr: { noPartId: true, pivot: [WHEEL_X2, 0.28, FRONT_Z] },
      driven_mark_rl: { noPartId: true, pivot: [-WHEEL_X2, 0.28, REAR_Z] },
      driven_mark_rr: { noPartId: true, pivot: [WHEEL_X2, 0.28, REAR_Z] },
      prop_shaft_plan: { noPartId: true, pivot: [0, 0.18, 3.0] },
    };
    const model = await loadScultaModel('drive-04', {
      mats,
      rootName: 'drive-04-model',
      bindings,
      hotspots: ctx.hotspots,
    });
    root.add(model.root);

    const pinion = model.find('pinion');
    const ringGroup = model.find('ring_gear');
    const carrier = model.find('carrier');
    const planetGears = [model.find('planet_0'), model.find('planet_1')];
    const sideGears = [model.find('side_gear_l'), model.find('side_gear_r')];
    const shafts = [model.find('drive_shaft_l'), model.find('drive_shaft_r')];
    const cvJoints = [model.find('cv_joint_l'), model.find('cv_joint_r')];
    const wheels = [model.find('wheel_l'), model.find('wheel_r')];
    const engineBlock = model.find('engine_block');
    const propShaft = model.find('prop_shaft_plan');

    /* ---------------- 駆動方式の俯瞰図：駆動輪マーク + 動力経路の流れ ---------------- */
    interface WheelMark {
      front: boolean;
      side: number;
      mesh: THREE.Object3D;
    }
    const wheelMarks: WheelMark[] = [
      { front: true, side: -1, mesh: model.find('driven_mark_fl') },
      { front: true, side: 1, mesh: model.find('driven_mark_fr') },
      { front: false, side: -1, mesh: model.find('driven_mark_rl') },
      { front: false, side: 1, mesh: model.find('driven_mark_rr') },
    ];

    // 後橋伝達軸（FR / 4WD 時显示）—— 形状は Sculta モデル（prop_shaft_plan）
    // 动力路径流动
    const PATH_FRONT_L: [number, number, number][] = [
      [0, 0.32, 1.9],
      [-0.4, 0.32, 2.0],
      [-WHEEL_X2, 0.32, FRONT_Z],
    ];
    const PATH_FRONT_R: [number, number, number][] = [
      [0, 0.32, 1.9],
      [0.4, 0.32, 2.0],
      [WHEEL_X2, 0.32, FRONT_Z],
    ];
    const PATH_PROP: [number, number, number][] = [
      [0, 0.32, 2.2],
      [0, 0.32, 2.8],
      [0, 0.32, 3.4],
      [0, 0.32, REAR_Z],
    ];
    const PATH_REAR_L: [number, number, number][] = [
      [0, 0.32, REAR_Z],
      [-0.4, 0.32, REAR_Z],
      [-WHEEL_X2, 0.32, REAR_Z],
    ];
    const PATH_REAR_R: [number, number, number][] = [
      [0, 0.32, REAR_Z],
      [0.4, 0.32, REAR_Z],
      [WHEEL_X2, 0.32, REAR_Z],
    ];
    const PATH_RR_L: [number, number, number][] = [
      [0, 0.32, 4.25],
      [-0.4, 0.32, 4.1],
      [-WHEEL_X2, 0.32, REAR_Z],
    ];
    const PATH_RR_R: [number, number, number][] = [
      [0, 0.32, 4.25],
      [0.4, 0.32, 4.1],
      [WHEEL_X2, 0.32, REAR_Z],
    ];

    const makeFlow = (paths: [number, number, number][][]): FlowHandle => {
      const flow = createFlow({
        paths,
        color: 0xf5a524,
        count: 12,
        size: 0.065,
        speed: 0.32,
      });
      root.add(flow.group);
      return flow;
    };
    const flows: Record<LayoutKey, FlowHandle> = {
      FF: makeFlow([PATH_FRONT_L, PATH_FRONT_R]),
      FR: makeFlow([PATH_PROP, PATH_REAR_L, PATH_REAR_R]),
      RR: makeFlow([PATH_RR_L, PATH_RR_R]),
      '4WD': makeFlow([PATH_FRONT_L, PATH_FRONT_R, PATH_PROP, PATH_REAR_L, PATH_REAR_R]),
    };

    /* ---------------- 仪表 / 说明板 ---------------- */
    const gaugeL = createGauge({
      title: '左の車輪',
      unit: '%',
      min: 0,
      max: 180,
      value: 100,
      mode: 'bar',
      color: '#58c4dc',
      width: 0.85,
      position: [-1.55, 1.35, 0.5],
    });
    root.add(gaugeL.group);
    const gaugeR = createGauge({
      title: '右の車輪',
      unit: '%',
      min: 0,
      max: 180,
      value: 100,
      mode: 'bar',
      color: '#f5a524',
      width: 0.85,
      position: [1.55, 1.35, 0.5],
    });
    root.add(gaugeR.group);

    const plateDiff = createPlate({
      title: 'デファレンシャル：直進',
      lines: ['左右の車輪が同じ速さで回る', 'カーブでは内側が遅く、外側が速い', '（左右の平均は常にリング・ギヤの回転数）'],
      width: 1.25,
      lamp: 'cyan',
      position: [0, 1.6, 0.35],
    });
    root.add(plateDiff.group);

    const plateLayout = createPlate({
      title: LAYOUT_TEXT.FF.title,
      lines: LAYOUT_TEXT.FF.lines,
      width: 1.6,
      lamp: 'green',
      position: [1.75, 0.04, 3.0],
      rotation: [-Math.PI / 2, 0, 0],
    });
    root.add(plateLayout.group);

    /* ---------------- 帧更新 ---------------- */
    let phasePinion = 0;
    let phaseCarrier = 0;
    let phaseLeft = 0;
    let phaseRight = 0;
    let phasePlanet = 0;
    let lastLayout = '';
    let lastDiffKey = '';

    const update = (dt: number, elapsed: number, params: SceneParams): void => {
      const turn = Math.min(100, Math.max(-100, Number(params.turn ?? 0))) / 100;
      const lsd = params.lsd === true;
      const layoutRaw = String(params.layout ?? 'FF');
      const layout: LayoutKey = layoutRaw in LAYOUTS ? (layoutRaw as LayoutKey) : 'FF';

      // 差速器关系：ω左 + ω右 = 2·ωキャリヤ。LSD 限制左右差
      const k = (lsd ? 0.18 : 0.75) * turn;
      const omegaCarrier = 1.5;
      // turn < 0（左旋回）→ 左輪が内側で遅い／turn > 0（右旋回）→ 右輪が内側で遅い
      const omegaLeft = omegaCarrier * (1 + k);
      const omegaRight = omegaCarrier * (1 - k);

      phaseCarrier += dt * omegaCarrier;
      phaseLeft += dt * omegaLeft;
      phaseRight += dt * omegaRight;
      phasePlanet += dt * ((omegaLeft - omegaRight) / 2);
      phasePinion += dt * omegaCarrier * (RING_R / PINION_R);

      // 车桥总成的转轴 = 世界 X（ピニオンは世界 Y）
      pinion.rotation.y = -phasePinion;
      ringGroup.rotation.x = phaseCarrier;
      carrier.rotation.x = phaseCarrier;
      // プラネット・ギヤはキャリヤに連れ回される（絶対角 = キャリヤ + 相対）
      for (const planet of planetGears) planet.rotation.x = phaseCarrier + phasePlanet;
      sideGears[0].rotation.x = phaseLeft;
      sideGears[1].rotation.x = phaseRight;
      shafts[0].rotation.x = phaseLeft;
      shafts[1].rotation.x = phaseRight;
      cvJoints[0].rotation.x = phaseLeft;
      cvJoints[1].rotation.x = phaseRight;
      wheels[0].rotation.x = phaseLeft;
      wheels[1].rotation.x = phaseRight;

      gaugeL.update(100 + 100 * k);
      gaugeR.update(100 - 100 * k);

      // 差速器说明板（转弯方向 / LSD 变化时更新）
      const diffKey = `${Math.sign(Math.round(turn * 4))}-${lsd}`;
      if (diffKey !== lastDiffKey) {
        lastDiffKey = diffKey;
        if (lsd) {
          plateDiff.setText('LSD：回転差を制限', [
            '左右の回転差を制限し、駆動力を伝える',
            '滑りやすい路面やスポーツ走行で役立つ',
            '（左右の平均は常にリング・ギヤの回転数）',
          ]);
          plateDiff.setLamp('amber');
        } else if (turn > 0.02) {
          plateDiff.setText('デファレンシャル：右旋回', [
            '内側（右）の車輪が遅く、外側（左）が速い',
            '回転差を吸収してタイヤの滑りを防ぐ',
            '（左右の平均は常にリング・ギヤの回転数）',
          ]);
          plateDiff.setLamp('green');
        } else if (turn < -0.02) {
          plateDiff.setText('デファレンシャル：左旋回', [
            '内側（左）の車輪が遅く、外側（右）が速い',
            '回転差を吸収してタイヤの滑りを防ぐ',
            '（左右の平均は常にリング・ギヤの回転数）',
          ]);
          plateDiff.setLamp('green');
        } else {
          plateDiff.setText('デファレンシャル：直進', [
            '左右の車輪が同じ速さで回る',
            'カーブでは内側が遅く、外側が速い',
            '（左右の平均は常にリング・ギヤの回転数）',
          ]);
          plateDiff.setLamp('cyan');
        }
      }

      // 駆動方式の表示切替
      if (layout !== lastLayout) {
        lastLayout = layout;
        const flags = LAYOUTS[layout];
        engineBlock.position.z = flags.rearEngine ? ENGINE_Z_REAR : ENGINE_Z;
        propShaft.visible = flags.prop;
        for (const mark of wheelMarks) {
          mark.mesh.visible = mark.front ? (mark.side < 0 ? flags.fl : flags.fr) : mark.side < 0 ? flags.rl : flags.rr;
        }
        (Object.keys(flows) as LayoutKey[]).forEach((key) => {
          flows[key].group.visible = key === layout;
        });
        const text = LAYOUT_TEXT[layout];
        plateLayout.setText(text.title, text.lines);
        plateLayout.setLamp(layout === '4WD' ? 'amber' : 'green');
      }
      const activeFlow = flows[layout];
      if (activeFlow.group.visible) activeFlow.update(elapsed, 1);
    };

    update(0, 0, { turn: 0, layout: 'FF', lsd: false });

    return {
      root,
      update,
      dispose(): void {
        (Object.keys(flows) as LayoutKey[]).forEach((key) => flows[key].dispose());
        gaugeL.dispose();
        gaugeR.dispose();
        plateDiff.dispose();
        plateLayout.dispose();
        disposeMaterials(mats);
        disposeObject(root);
      },
    };
  },
});

export default scene;
