/**
 * fuel-04 吸排気・過給・排ガス浄化
 *
 * 3D 只复述 ch02-fuel fuel-04 正文已有结论：
 *  吸気：エア・クリーナ → ターボチャージャ（コンプレッサ）→ インタークーラ → インテークマニホルド → シリンダ
 *  排気：エキゾーストマニホルド → タービン（同軸）→ 排気管 → 三元触媒 → DPF → テールパイプ
 *  EGR は排気の一部を吸気系へ戻して燃焼温度を下げ、NOx の発生を抑える。
 */
import {
  PALETTE,
  createFlow,
  createGauge,
  createMaterials,
  createPlate,
  defineScene,
  disposeMaterials,
  disposeObject,
  lerp,
  loadScultaModel,
  setPartId,
  type FlowHandle,
  type SceneDefinition,
  type SceneInstance,
  type SceneParams,
} from '../../kit';
import { bool, clamp, clamp01, createFlash, num } from './fuel-b';

const INTAKE_COLOR = 0x8ad8ff; // 吸気（青系）
const EXHAUST_COLOR = 0xff8a4d; // 排気（暖色）
const CLEAN_COLOR = 0x7a828c; // 浄化後（灰色）

const scene: SceneDefinition = defineScene({
  id: 'fuel-04',
  titleJa: '吸排気・過給・排ガス浄化',
  titleZh: '进排气 · 增压 · 尾气净化',
  camera: { position: [4.9, 3.3, 5.9], target: [0, 0.95, -0.45], fov: 45 },
  presets: [
    { id: 'overview', label: '全体', position: [4.9, 3.3, 5.9], target: [0, 0.95, -0.45] },
    { id: 'turbo', label: 'ターボチャージャ', position: [0.55, 1.8, 1.95], target: [-0.9, 1.1, -0.7] },
    { id: 'intake', label: '吸気系（エア・クリーナ〜インタークーラ）', position: [-2.3, 2.2, 2.5], target: [-1.4, 1.0, -0.4] },
    { id: 'exhaust', label: '排気系（触媒・DPF）', position: [0.35, 2.7, 1.2], target: [0.5, 0.55, -1.2] },
  ],
  params: [
    {
      key: 'rpm',
      kind: 'slider',
      label: 'エンジン回転数',
      description: '回転数が上がると吸排気の流れとタービンの回転が速くなる。',
      defaultValue: 1800,
      min: 800,
      max: 4000,
      step: 100,
      unit: 'rpm',
    },
    {
      key: 'load',
      kind: 'slider',
      label: '負荷（アクセル）',
      description: '負荷が高いと排気のエネルギーが増え、タービン（＝同軸のコンプレッサ）が速く回って過給圧が上がる。',
      defaultValue: 55,
      min: 0,
      max: 100,
      step: 5,
      unit: '%',
    },
    {
      key: 'egr',
      kind: 'toggle',
      label: 'EGR 作動',
      description: 'EGR（排気ガス再循環）：排気ガスの一部を吸気系に戻し、燃焼温度を下げて NOx の発生を抑える。',
      defaultValue: false,
    },
    {
      key: 'clogged',
      kind: 'toggle',
      label: 'エア・クリーナ目詰まり',
      description:
        '目詰まりすると吸入できる空気の量が減り、出力が下がり、燃費が悪化する。ジーゼル・エンジンでは黒煙が出やすくもなる。',
      defaultValue: false,
    },
  ],
  hotspots: [
    {
      id: 'f04-air-cleaner',
      labelJa: 'エア・クリーナ',
      labelZh: '空气滤清器',
      description:
        'エンジンが吸い込む空気は、まずエア・クリーナを通って、ごみやほこり、砂などを取り除かれる。目詰まりすると吸入できる空気の量が減り、出力が下がり、燃費が悪化する。ジーゼル・エンジンでは黒煙が出やすくもなる。定期的な点検と清掃、または交換が必要。',
      position: [-2.7, 1.05, -0.45],
    },
    {
      id: 'f04-turbo',
      labelJa: 'ターボチャージャ',
      labelZh: '涡轮增压器',
      description:
        '排気ガスのエネルギーでタービンを回し、同じ軸でつながったコンプレッサで吸入空気を圧縮する。排気ガスのエネルギーを再利用できるのが特長だが、アクセルを踏んでから力が出るまでに少し遅れるターボラグがある。スーパーチャージャはエンジンの回転を利用してコンプレッサを回す。',
      position: [-0.9, 1.55, -0.75],
    },
    {
      id: 'f04-intercooler',
      labelJa: 'インタークーラ',
      labelZh: '中冷器',
      description: '圧縮すると空気の温度が上がり、密度が下がるので、インタークーラで冷やしてからエンジンに送る。',
      position: [-0.9, 1.42, 0.62],
    },
    {
      id: 'f04-engine',
      labelJa: 'シリンダ（吸気・排気）',
      labelZh: '气缸（进气·排气）',
      description:
        '吸気はシリンダに送られ、燃焼後の排気は排気マニホルドからタービンへ出る。排気ガスには CO・HC・NOx・CO2・粒子状物質（PM）などが含まれる。クランクケース内に漏れたブローバイ・ガスは PCV などで吸気系に戻して再燃焼させ、オイルの汚れや大気汚染を防ぐ。',
      position: [1.55, 1.35, -0.35],
    },
    {
      id: 'f04-catalyst',
      labelJa: '三元触媒',
      labelZh: '三元催化器',
      description:
        'ガソリン車の三元触媒は、理論空燃比の近くで CO・HC を酸化し、NOx を還元して、同時に浄化する。触媒は暖まるとよく働く。',
      position: [0.05, 0.92, -1.2],
    },
    {
      id: 'f04-dpf',
      labelJa: 'DPF（微粒子捕集フィルタ）',
      labelZh: 'DPF（柴油微粒捕集滤清器）',
      description:
        'ジーゼル車では排気中の PM を捕集する DPF を使う。溜まった PM は高温で燃やして除去する再生が必要。ジーゼル車では尿素水溶液を使って NOx を分解する SCR が使われることもある。',
      position: [1.25, 0.92, -1.2],
    },
    {
      id: 'f04-egr',
      labelJa: 'EGR（排気ガス再循環）',
      labelZh: 'EGR（废气再循环）',
      description: '排気ガスの一部を吸気系に戻す EGR により、燃焼温度を下げて NOx の発生を抑える。',
      position: [0.3, 1.62, -0.55],
    },
  ],
  steps: [
    {
      id: 'f04-step-intake',
      label: '吸気の流れ',
      captionZh:
        '吸入空气先经过空气滤清器除去灰尘、泥沙等杂质，经压气机压缩、中冷器冷却后送入气缸。',
      captionJa:
        '吸い込む空気はまずエア・クリーナを通り、コンプレッサで圧縮され、インタークーラで冷やされてからシリンダへ入る。',
      presetId: 'intake',
      params: { rpm: 1800, load: 55, egr: false, clogged: false },
      highlight: ['f04-air-cleaner', 'f04-intercooler', 'f04-engine'],
    },
    {
      id: 'f04-step-turbo',
      label: 'ターボとインタークーラ',
      captionZh:
        '涡轮增压器利用排气能量推动涡轮旋转，带动同轴压气机压缩进气；空气被压缩后温度升高、密度下降，所以要用中冷器冷却后再送入发动机。从踩下油门到动力出来有短暂延迟（涡轮迟滞）。',
      captionJa:
        '排気ガスのエネルギーでタービンを回し、同じ軸でつながったコンプレッサで吸入空気を圧縮する。圧縮すると空気の温度が上がり密度が下がるので、インタークーラで冷やしてからエンジンに送る。',
      presetId: 'turbo',
      params: { rpm: 2800, load: 90, egr: false, clogged: false },
      highlight: ['f04-turbo', 'f04-intercooler'],
    },
    {
      id: 'f04-step-clog',
      label: 'エア・クリーナの目詰まり',
      captionZh:
        '滤清器堵塞时可吸入的空气量减少，输出下降、油耗恶化；柴油机还更容易冒黑烟。需要定期检查、清洁或更换。',
      captionJa:
        'エア・クリーナが目詰まりすると、吸入できる空気の量が減り、出力が下がり、燃費が悪化する。ジーゼル・エンジンでは黒煙が出やすくもなる。',
      presetId: 'intake',
      params: { clogged: true, egr: false },
      highlight: ['f04-air-cleaner'],
    },
    {
      id: 'f04-step-aftertreatment',
      label: '三元触媒と DPF',
      captionZh:
        '汽油车的三元催化器在理论空燃比附近把 CO、HC 氧化并把 NOx 还原，同时净化这些成分；柴油车用 DPF 捕集 PM，积存的 PM 需要在高温下烧掉（再生）。',
      captionJa:
        'ガソリン車の三元触媒は理論空燃比の近くで CO・HC を酸化し、NOx を還元して同時に浄化する。ジーゼル車では PM を捕集する DPF を使い、溜まった PM は高温で燃やして除去する再生が必要。',
      presetId: 'exhaust',
      params: { clogged: false, egr: false, rpm: 1800, load: 60 },
      highlight: ['f04-catalyst', 'f04-dpf'],
    },
    {
      id: 'f04-step-egr',
      label: 'EGR の働き',
      captionZh: 'EGR 把一部分废气送回进气系统，降低燃烧温度从而抑制 NOx 生成。',
      captionJa: '排気ガスの一部を吸気系に戻す EGR により、燃焼温度を下げて NOx の発生を抑える。',
      presetId: 'overview',
      params: { egr: true, clogged: false, rpm: 1800, load: 45 },
      highlight: ['f04-egr'],
    },
  ],

  async build(ctx): Promise<SceneInstance> {
    const mats = createMaterials();

    /* ---------------- Sculta モデル：吸気系 / ターボ / エンジン / 排気 / EGR ---------------- */
    const model = await loadScultaModel('fuel-04', {
      mats,
      rootName: 'fuel-04-root',
      bindings: {
        comp_wheel: { partId: 'f04-turbo', pivot: [-1.17, 1.05, -0.75] },
        turb_wheel: { partId: 'f04-turbo', pivot: [-0.63, 1.05, -0.75] },
        crank_pulley: { partId: 'f04-engine', pivot: [0.59, 0.321, -0.35] },
        piston_0: { partId: 'f04-engine', pivot: [1.03, 0.61, -0.35] },
        piston_1: { partId: 'f04-engine', pivot: [1.55, 0.61, -0.35] },
        piston_2: { partId: 'f04-engine', pivot: [2.07, 0.61, -0.35] },
        iv0: { partId: 'f04-engine', pivot: [1.03, 0.92, -0.27] },
        ev0: { partId: 'f04-engine', pivot: [1.03, 0.92, -0.43] },
        iv1: { partId: 'f04-engine', pivot: [1.55, 0.92, -0.27] },
        ev1: { partId: 'f04-engine', pivot: [1.55, 0.92, -0.43] },
        iv2: { partId: 'f04-engine', pivot: [2.07, 0.92, -0.27] },
        ev2: { partId: 'f04-engine', pivot: [2.07, 0.92, -0.43] },
      },
      hotspots: ctx.hotspots,
    });
    const root = model.root;

    const compWheel = model.find('comp_wheel');
    const turbineWheel = model.find('turb_wheel');
    const crankPulley = model.find('crank_pulley');
    const pistons = [model.find('piston_0'), model.find('piston_1'), model.find('piston_2')];
    const intakeValves = [model.find('iv0'), model.find('iv1'), model.find('iv2')];
    const exhaustValves = [model.find('ev0'), model.find('ev1'), model.find('ev2')];
    const CYL_X = [1.03, 1.55, 2.07];

    /* ---------------- 燃焼フレーム（動的発光 → three.js） ---------------- */
    const flames = CYL_X.map((x, i) => {
      const flame = createFlash({
        color: PALETTE.hot,
        radius: 0.2 * 0.62,
        intensity: 1.25,
        opacity: 0.9,
        name: `f04-flame-${i}`,
      });
      flame.mesh.position.set(x, 1.06, -0.35);
      root.add(flame.mesh);
      return flame;
    });

    /* ---------------- 吸気 / 排気 / 浄化後の流れ粒子 ---------------- */
    const intakeFlows: FlowHandle[] = [];
    const exhaustFlows: FlowHandle[] = [];
    const cleanFlows: FlowHandle[] = [];
    const addFlow = (
      paths: [number, number, number][][],
      color: number,
      count: number,
      size: number,
      partId: string,
      bucket: FlowHandle[],
    ): FlowHandle => {
      const flow = createFlow({ paths, color, count, size, speed: 0.4 });
      setPartId(flow.group, partId);
      root.add(flow.group);
      bucket.push(flow);
      return flow;
    };

    addFlow(
      [
        [
          [-3.08, 0.48, -0.45],
          [-2.75, 0.9, -0.52],
          [-2.0, 1.12, -0.7],
          [-1.25, 1.07, -0.75],
        ],
      ],
      INTAKE_COLOR,
      10,
      0.06,
      'f04-air-cleaner',
      intakeFlows,
    );
    addFlow(
      [
        [
          [-1.17, 1.28, -0.75],
          [-1.28, 1.46, -0.35],
          [-1.42, 1.42, 0.25],
          [-1.42, 1.32, 0.6],
        ],
      ],
      INTAKE_COLOR,
      8,
      0.055,
      'f04-turbo',
      intakeFlows,
    );
    addFlow(
      [
        [
          [-0.38, 1.3, 0.62],
          [-0.1, 1.32, 0.35],
          [0.42, 1.22, 0.05],
          [0.72, 1.1, -0.1],
        ],
      ],
      INTAKE_COLOR,
      8,
      0.055,
      'f04-intercooler',
      intakeFlows,
    );
    addFlow(
      [
        [
          [0.72, 1.08, -0.12],
          [1.05, 1.06, -0.07],
          [1.55, 1.05, -0.06],
          [2.05, 1.06, -0.07],
          [2.35, 1.08, -0.12],
        ],
      ],
      INTAKE_COLOR,
      10,
      0.06,
      'f04-engine',
      intakeFlows,
    );
    for (let i = 0; i < CYL_X.length; i += 1) {
      const x = CYL_X[i];
      addFlow(
        [
          [
            [x, 1.04, -0.09],
            [x, 1.01, -0.18],
            [x, 0.99, -0.26],
          ],
        ],
        INTAKE_COLOR,
        5,
        0.05,
        'f04-engine',
        intakeFlows,
      );
    }

    addFlow(
      [
        [
          [2.3, 0.86, -0.72],
          [2.05, 0.84, -0.78],
          [1.55, 0.84, -0.8],
          [1.05, 0.84, -0.8],
          [0.6, 0.86, -0.8],
          [0.1, 0.93, -0.8],
          [-0.35, 1.0, -0.78],
          [-0.56, 1.05, -0.76],
        ],
      ],
      EXHAUST_COLOR,
      12,
      0.06,
      'f04-engine',
      exhaustFlows,
    );
    for (let i = 0; i < CYL_X.length; i += 1) {
      const x = CYL_X[i];
      addFlow(
        [
          [
            [x, 0.95, -0.55],
            [x, 0.88, -0.68],
            [x, 0.86, -0.78],
          ],
        ],
        EXHAUST_COLOR,
        6,
        0.05,
        'f04-engine',
        exhaustFlows,
      );
    }
    addFlow(
      [
        [
          [-0.63, 0.82, -0.78],
          [-0.7, 0.58, -0.92],
          [-0.8, 0.5, -1.1],
          [-0.6, 0.52, -1.2],
          [-0.34, 0.52, -1.2],
        ],
      ],
      EXHAUST_COLOR,
      10,
      0.06,
      'f04-turbo',
      exhaustFlows,
    );
    const egrFlow = addFlow(
      [
        [
          [0.58, 0.88, -0.8],
          [0.24, 1.1, -0.86],
          [0.3, 1.38, -0.5],
          [0.56, 1.32, -0.12],
          [0.86, 1.14, -0.05],
        ],
      ],
      EXHAUST_COLOR,
      8,
      0.055,
      'f04-egr',
      exhaustFlows,
    );
    egrFlow.setVisible(false);

    addFlow(
      [
        [
          [0.42, 0.52, -1.2],
          [0.6, 0.52, -1.2],
          [0.79, 0.52, -1.2],
        ],
      ],
      CLEAN_COLOR,
      6,
      0.055,
      'f04-catalyst',
      cleanFlows,
    );
    addFlow(
      [
        [
          [1.7, 0.52, -1.2],
          [2.2, 0.5, -1.2],
          [2.8, 0.46, -1.2],
        ],
      ],
      CLEAN_COLOR,
      8,
      0.055,
      'f04-dpf',
      cleanFlows,
    );

    /* ---------------- 計器 / 説明板 ---------------- */
    const gauge = createGauge({
      title: '過給圧',
      unit: 'kPa',
      min: 0,
      max: 200,
      value: 90,
      mode: 'dial',
      ranges: [
        { to: 40, color: '#58c4dc' },
        { to: 150, color: '#4ade80' },
        { to: 200, color: '#f5a524' },
      ],
      width: 0.9,
      position: [-2.5, 1.72, -1.55],
    });
    root.add(gauge.group);

    const plate = createPlate({
      title: '吸排気・過給・排ガス浄化',
      lines: ['吸気：エア・クリーナ → ターボ → インタークーラ → シリンダ', '排気：タービン → 三元触媒 → DPF'],
      width: 1.75,
      lamp: 'green',
      position: [-1.05, 1.78, -1.55],
    });
    root.add(plate.group);

    /* ---------------- 帧更新 ---------------- */
    const ENGINE_Y = 0.42; // シリンダ基準高さ（root 座標）
    const CYL_HEIGHT = 0.5;
    const CYL_CLEARANCE = 0.09;
    const CYL_STROKE = 0.16;
    const PISTON_H = 0.12;
    const VALVE_Y = 0.92;
    const VALVE_MAX_LIFT = 0.05;

    let crankPhase = 0;
    let turboPhase = 0;
    let lastState = '';

    const update = (dt: number, elapsed: number, params: SceneParams): void => {
      const rpm = clamp(num(params, 'rpm', 1800), 0, 5000);
      const load = clamp01(num(params, 'load', 55) / 100);
      const egrOn = bool(params, 'egr', false);
      const clogged = bool(params, 'clogged', false);

      const clogFactor = clogged ? 0.22 : 1;
      const turboDrive = clamp01((rpm / 4000) * 0.45 + load * 0.8);
      const airDrive = (0.3 + load * 0.7) * clogFactor;

      const step = clamp(dt, 0, 0.1);

      // タービンとコンプレッサは同じ軸 → 同じ角度で回る
      turboPhase = (turboPhase + step * (3 + turboDrive * 30)) % (Math.PI * 2);
      compWheel.rotation.x = turboPhase;
      turbineWheel.rotation.x = turboPhase;

      // クランク：3 気筒を 1/3 ずつ位相をずらす（吸気→圧縮→燃焼→排気）
      crankPhase = (crankPhase + step * (0.3 + (rpm / 4000) * 1.1)) % 1;
      const n = pistons.length;
      for (let i = 0; i < n; i += 1) {
        const u = (crankPhase + i / n) % 1;
        const strokeT = 0.5 + 0.5 * Math.cos(2 * Math.PI * u);
        const crownY = lerp(
          CYL_HEIGHT - CYL_CLEARANCE - CYL_STROKE,
          CYL_HEIGHT - CYL_CLEARANCE,
          clamp01(strokeT),
        );
        pistons[i].position.y = ENGINE_Y + crownY - PISTON_H / 2;
        const chamberY = ENGINE_Y + (crownY + CYL_HEIGHT) / 2;
        const intakeLift = u > 0.5 && u < 0.75 ? Math.sin((Math.PI * (u - 0.5)) / 0.25) : 0;
        const exhaustLift = u > 0.25 && u < 0.5 ? Math.sin((Math.PI * (u - 0.25)) / 0.25) : 0;
        intakeValves[i].position.y = VALVE_Y - intakeLift * VALVE_MAX_LIFT;
        exhaustValves[i].position.y = VALVE_Y - exhaustLift * VALVE_MAX_LIFT;
        const burn = u < 0.2 ? Math.pow(1 - u / 0.2, 0.7) : 0;
        flames[i].mesh.position.set(CYL_X[i], chamberY, -0.35);
        flames[i].set(burn * (clogged ? 0.55 : 1));
      }
      crankPulley.rotation.x = crankPhase * Math.PI * 2;

      // 吸気（青）/ 排気（暖色）/ 浄化後（灰）の流れ
      const intakeSpeed = 0.1 + airDrive * 1.1;
      for (let i = 0; i < intakeFlows.length; i += 1) intakeFlows[i].update(elapsed, intakeSpeed);
      const exhaustSpeed = 0.1 + turboDrive * 1.0;
      for (let i = 0; i < exhaustFlows.length; i += 1) exhaustFlows[i].update(elapsed, exhaustSpeed);
      for (let i = 0; i < cleanFlows.length; i += 1) cleanFlows[i].update(elapsed, 0.2 + turboDrive * 0.8);

      egrFlow.setVisible(egrOn);
      if (egrOn) egrFlow.update(elapsed, 0.5);

      gauge.update(Math.max(0, 10 + turboDrive * 165 - (clogged ? 25 : 0)));

      // 説明板
      let state = 'normal';
      if (clogged) state = 'clogged';
      else if (egrOn) state = 'egr';
      if (state !== lastState) {
        lastState = state;
        if (state === 'clogged') {
          plate.setText('エア・クリーナの目詰まり', [
            '吸入できる空気の量が減り、出力が下がり、燃費が悪化する',
            'ジーゼル・エンジンでは黒煙が出やすくもなる',
          ]);
          plate.setLamp('amber');
        } else if (state === 'egr') {
          plate.setText('EGR（排気ガス再循環）', [
            '排気ガスの一部を吸気系に戻す',
            '燃焼温度を下げて NOx の発生を抑える',
          ]);
          plate.setLamp('cyan');
        } else {
          plate.setText('吸排気・過給・排ガス浄化', [
            '吸気：エア・クリーナ → ターボ → インタークーラ → シリンダ',
            '排気：タービン → 三元触媒 → DPF',
          ]);
          plate.setLamp('green');
        }
      }
    };

    update(0, 0, {});

    return {
      root,
      update,
      dispose(): void {
        for (const f of intakeFlows) f.dispose();
        for (const f of exhaustFlows) f.dispose();
        for (const f of cleanFlows) f.dispose();
        for (const flame of flames) flame.material.dispose();
        gauge.dispose();
        plate.dispose();
        disposeMaterials(mats);
        disposeObject(root);
      },
    };
  },
});

export default scene;
