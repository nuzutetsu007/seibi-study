/**
 * fuel-04 吸排気・過給・排ガス浄化
 *
 * 3D 只复述 ch02-fuel fuel-04 正文已有结论：
 *  吸気：エア・クリーナ → ターボチャージャ（コンプレッサ）→ インタークーラ → インテークマニホルド → シリンダ
 *  排気：エキゾーストマニホルド → タービン（同軸）→ 排気管 → 三元触媒 → DPF → テールパイプ
 *  EGR は排気の一部を吸気系へ戻して燃焼温度を下げ、NOx の発生を抑える。
 */
import * as THREE from 'three';
import {
  createBoxMesh,
  createCylinderMesh,
  createGauge,
  createMaterials,
  createPlate,
  createPlatform,
  createTorusMesh,
  defineScene,
  disposeMaterials,
  disposeObject,
  setPartId,
  type FlowHandle,
  type SceneDefinition,
  type SceneInstance,
  type SceneParams,
} from '../../kit';
import {
  bool,
  clamp,
  clamp01,
  createBladeWheel,
  createEngineBlock,
  createPipeRun,
  createValve,
  num,
  type ValveHandle,
} from './fuel-b';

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

  build(): SceneInstance {
    const mats = createMaterials();
    const root = new THREE.Group();
    root.name = 'fuel-04-root';

    root.add(createPlatform({ width: 7.2, depth: 3.8 }));

    const intakeFlows: FlowHandle[] = [];
    const exhaustFlows: FlowHandle[] = [];
    const cleanFlows: FlowHandle[] = [];

    /* ---------------- エア・クリーナ ---------------- */
    const airCleaner = new THREE.Group();
    airCleaner.name = 'f04-air-cleaner';
    airCleaner.position.set(-2.7, 0, -0.45);
    airCleaner.add(
      createCylinderMesh(0.27, 0.3, 0.2, mats.steelDark, {
        radialSegments: 16,
        position: [0, 0.1, 0],
        name: 'cleaner-pedestal',
      }),
    );
    airCleaner.add(
      createCylinderMesh(0.25, 0.25, 0.5, mats.glass, {
        radialSegments: 18,
        position: [0, 0.47, 0],
        name: 'cleaner-shell',
      }),
    );
    airCleaner.add(
      createCylinderMesh(0.2, 0.2, 0.42, mats.aluminum, {
        radialSegments: 12,
        position: [0, 0.47, 0],
        name: 'cleaner-element',
      }),
    );
    airCleaner.add(
      createCylinderMesh(0.27, 0.27, 0.07, mats.steelDark, {
        radialSegments: 18,
        position: [0, 0.75, 0],
        name: 'cleaner-cap',
      }),
    );
    airCleaner.add(
      createCylinderMesh(0.055, 0.055, 0.07, mats.copper, {
        radialSegments: 10,
        position: [0, 0.82, 0],
        name: 'cleaner-nut',
      }),
    );
    airCleaner.add(
      createCylinderMesh(0.1, 0.1, 0.16, mats.steelDark, {
        radialSegments: 14,
        rotation: [0, 0, Math.PI / 2],
        position: [-0.32, 0.47, 0],
        name: 'cleaner-horn',
      }),
    );
    setPartId(airCleaner, 'f04-air-cleaner');
    root.add(airCleaner);

    /* ---------------- ターボチャージャ（コンプレッサ＋タービン同軸） ---------------- */
    const turbo = new THREE.Group();
    turbo.name = 'f04-turbo';
    turbo.position.set(-0.9, 1.05, -0.75);
    turbo.add(
      createCylinderMesh(0.028, 0.028, 0.76, mats.chrome, {
        radialSegments: 10,
        rotation: [0, 0, Math.PI / 2],
        name: 'turbo-shaft',
      }),
    );
    turbo.add(
      createCylinderMesh(0.25, 0.25, 0.3, mats.glass, {
        radialSegments: 18,
        openEnded: true,
        rotation: [0, 0, Math.PI / 2],
        position: [-0.27, 0, 0],
        name: 'compressor-housing',
      }),
    );
    turbo.add(
      createCylinderMesh(0.25, 0.25, 0.3, mats.cutaway, {
        radialSegments: 18,
        openEnded: true,
        rotation: [0, 0, Math.PI / 2],
        position: [0.27, 0, 0],
        name: 'turbine-housing',
      }),
    );
    turbo.add(
      createCylinderMesh(0.25, 0.25, 0.02, mats.steelDark, {
        radialSegments: 18,
        rotation: [0, 0, Math.PI / 2],
        position: [-0.1, 0, 0],
        name: 'compressor-plate',
      }),
    );
    turbo.add(
      createCylinderMesh(0.25, 0.25, 0.02, mats.steelDark, {
        radialSegments: 18,
        rotation: [0, 0, Math.PI / 2],
        position: [0.1, 0, 0],
        name: 'turbine-plate',
      }),
    );
    turbo.add(
      createBoxMesh([0.24, 0.32, 0.34], mats.steelDark, { position: [0, 0, 0], name: 'center-housing' }),
    );
    turbo.add(
      createBoxMesh([0.16, 0.12, 0.16], mats.copper, { position: [0.3, 0.26, 0], name: 'wastegate' }),
    );
    const compWheel = createBladeWheel({
      radius: 0.19,
      blades: 9,
      depth: 0.09,
      material: mats.aluminum,
      hubMaterial: mats.steelDark,
      name: 'compressor-wheel',
    });
    compWheel.position.set(-0.27, 0, 0);
    compWheel.rotation.set(0, Math.PI / 2, 0);
    turbo.add(compWheel);
    const turbineWheel = createBladeWheel({
      radius: 0.21,
      blades: 11,
      depth: 0.1,
      material: mats.steel,
      hubMaterial: mats.steelDark,
      name: 'turbine-wheel',
    });
    turbineWheel.position.set(0.27, 0, 0);
    turbineWheel.rotation.set(0, Math.PI / 2, 0);
    turbo.add(turbineWheel);
    setPartId(turbo, 'f04-turbo');
    root.add(turbo);

    /* ---------------- インタークーラ ---------------- */
    const intercooler = new THREE.Group();
    intercooler.name = 'f04-intercooler';
    intercooler.position.set(-0.9, 0.95, 0.62);
    intercooler.add(
      createBoxMesh([0.86, 0.52, 0.14], mats.aluminum, { position: [0, 0.05, 0], name: 'ic-core' }),
    );
    for (let i = 0; i < 5; i += 1) {
      intercooler.add(
        createBoxMesh([0.84, 0.02, 0.17], mats.steelDark, {
          position: [0, -0.15 + i * 0.1, 0],
          name: `ic-fin-${i}`,
        }),
      );
    }
    intercooler.add(
      createCylinderMesh(0.095, 0.095, 0.62, mats.steelDark, {
        radialSegments: 14,
        position: [-0.52, 0.08, 0],
        name: 'ic-tank-l',
      }),
    );
    intercooler.add(
      createCylinderMesh(0.095, 0.095, 0.62, mats.steelDark, {
        radialSegments: 14,
        position: [0.52, 0.08, 0],
        name: 'ic-tank-r',
      }),
    );
    intercooler.add(
      createBoxMesh([0.07, 0.66, 0.07], mats.steelDark, { position: [-0.42, -0.59, 0], name: 'ic-leg-l' }),
    );
    intercooler.add(
      createBoxMesh([0.07, 0.66, 0.07], mats.steelDark, { position: [0.42, -0.59, 0], name: 'ic-leg-r' }),
    );
    setPartId(intercooler, 'f04-intercooler');
    root.add(intercooler);

    /* ---------------- エンジン（3 気筒・気門つき） ---------------- */
    const block = createEngineBlock(mats, {
      cylinders: 3,
      bore: 0.2,
      height: 0.5,
      stroke: 0.16,
      spacing: 0.52,
      crankcaseHeight: 0.22,
      name: 'f04-engine',
    });
    block.group.position.set(1.55, 0.2, -0.35);
    root.add(block.group);
    const engineStand = createBoxMesh([1.72, 0.2, 0.52], mats.steelDark, {
      position: [1.55, 0.1, -0.35],
      name: 'f04-engine-stand',
    });
    setPartId(engineStand, 'f04-engine');
    root.add(engineStand);
    setPartId(block.crankcase, 'f04-engine');
    if (block.crank) setPartId(block.crank, 'f04-engine');

    const intakeValves: ValveHandle[] = [];
    const exhaustValves: ValveHandle[] = [];
    for (let i = 0; i < block.cylinders.length; i += 1) {
      const x = block.cylinderX(i);
      setPartId(block.cylinders[i].parts, 'f04-engine');
      const iv = createValve(mats, { length: 0.2, headRadius: 0.06, maxLift: 0.05 });
      iv.group.position.set(x, 0.72, 0.08);
      setPartId(iv.group, 'f04-engine');
      block.group.add(iv.group);
      intakeValves.push(iv);
      const ev = createValve(mats, { length: 0.2, headRadius: 0.058, maxLift: 0.05 });
      ev.group.position.set(x, 0.72, -0.08);
      setPartId(ev.group, 'f04-engine');
      block.group.add(ev.group);
      exhaustValves.push(ev);
    }

    /* ---------------- 吸気マニホルド / 排気マニホルド ---------------- */
    const intakeManifold = createPipeRun({
      points: [
        [0.72, 1.08, -0.12],
        [1.05, 1.06, -0.07],
        [1.55, 1.05, -0.06],
        [2.05, 1.06, -0.07],
        [2.35, 1.08, -0.12],
      ],
      radius: 0.058,
      material: mats.aluminum,
      flow: { color: INTAKE_COLOR, count: 10, size: 0.06, speed: 0.4 },
      name: 'f04-intake-manifold',
    });
    setPartId(intakeManifold.group, 'f04-engine');
    root.add(intakeManifold.group);
    if (intakeManifold.flow) intakeFlows.push(intakeManifold.flow);

    const exhaustManifold = createPipeRun({
      points: [
        [2.3, 0.86, -0.72],
        [2.05, 0.84, -0.78],
        [1.55, 0.84, -0.8],
        [1.05, 0.84, -0.8],
        [0.6, 0.86, -0.8],
        [0.1, 0.93, -0.8],
        [-0.35, 1.0, -0.78],
        [-0.56, 1.05, -0.76],
      ],
      radius: 0.055,
      material: mats.castIron,
      flow: { color: EXHAUST_COLOR, count: 12, size: 0.06, speed: 0.45 },
      name: 'f04-exhaust-manifold',
    });
    setPartId(exhaustManifold.group, 'f04-engine');
    root.add(exhaustManifold.group);
    if (exhaustManifold.flow) exhaustFlows.push(exhaustManifold.flow);

    for (let i = 0; i < block.cylinders.length; i += 1) {
      const x = 1.55 + block.cylinderX(i);
      const branchIn = createPipeRun({
        points: [
          [x, 1.04, -0.09],
          [x, 1.01, -0.18],
          [x, 0.99, -0.26],
        ],
        radius: 0.04,
        material: mats.aluminum,
        flow: { color: INTAKE_COLOR, count: 5, size: 0.05, speed: 0.5 },
        tubularSegments: 16,
        name: `f04-intake-branch-${i}`,
      });
      setPartId(branchIn.group, 'f04-engine');
      root.add(branchIn.group);
      if (branchIn.flow) intakeFlows.push(branchIn.flow);

      const branchOut = createPipeRun({
        points: [
          [x, 0.95, -0.55],
          [x, 0.88, -0.68],
          [x, 0.86, -0.78],
        ],
        radius: 0.04,
        material: mats.castIron,
        flow: { color: EXHAUST_COLOR, count: 6, size: 0.05, speed: 0.55 },
        tubularSegments: 16,
        name: `f04-exhaust-branch-${i}`,
      });
      setPartId(branchOut.group, 'f04-engine');
      root.add(branchOut.group);
      if (branchOut.flow) exhaustFlows.push(branchOut.flow);
    }

    /* ---------------- 吸気配管：エア・クリーナ → コンプレッサ → インタークーラ → マニホルド ---------------- */
    const airInPipe = createPipeRun({
      points: [
        [-3.08, 0.48, -0.45],
        [-2.75, 0.9, -0.52],
        [-2.0, 1.12, -0.7],
        [-1.25, 1.07, -0.75],
      ],
      radius: 0.055,
      material: mats.steelDark,
      flow: { color: INTAKE_COLOR, count: 10, size: 0.06, speed: 0.4 },
      name: 'f04-air-in-pipe',
    });
    setPartId(airInPipe.group, 'f04-air-cleaner');
    root.add(airInPipe.group);
    if (airInPipe.flow) intakeFlows.push(airInPipe.flow);

    const chargePipe = createPipeRun({
      points: [
        [-1.17, 1.28, -0.75],
        [-1.28, 1.46, -0.35],
        [-1.42, 1.42, 0.25],
        [-1.42, 1.32, 0.6],
      ],
      radius: 0.05,
      material: mats.steel,
      flow: { color: INTAKE_COLOR, count: 8, size: 0.055, speed: 0.5 },
      name: 'f04-charge-pipe',
    });
    setPartId(chargePipe.group, 'f04-turbo');
    root.add(chargePipe.group);
    if (chargePipe.flow) intakeFlows.push(chargePipe.flow);

    const cooledPipe = createPipeRun({
      points: [
        [-0.38, 1.3, 0.62],
        [-0.1, 1.32, 0.35],
        [0.42, 1.22, 0.05],
        [0.72, 1.1, -0.1],
      ],
      radius: 0.055,
      material: mats.steel,
      flow: { color: INTAKE_COLOR, count: 8, size: 0.055, speed: 0.5 },
      name: 'f04-cooled-pipe',
    });
    setPartId(cooledPipe.group, 'f04-intercooler');
    root.add(cooledPipe.group);
    if (cooledPipe.flow) intakeFlows.push(cooledPipe.flow);

    /* ---------------- 排気管：タービン → 三元触媒 → DPF → テールパイプ ---------------- */
    const downPipe = createPipeRun({
      points: [
        [-0.63, 0.82, -0.78],
        [-0.7, 0.58, -0.92],
        [-0.8, 0.5, -1.1],
        [-0.6, 0.52, -1.2],
        [-0.34, 0.52, -1.2],
      ],
      radius: 0.05,
      material: mats.steel,
      flow: { color: EXHAUST_COLOR, count: 10, size: 0.06, speed: 0.5 },
      name: 'f04-down-pipe',
    });
    setPartId(downPipe.group, 'f04-turbo');
    root.add(downPipe.group);
    if (downPipe.flow) exhaustFlows.push(downPipe.flow);

    // 三元触媒
    const catalyst = new THREE.Group();
    catalyst.name = 'f04-catalyst';
    catalyst.position.set(0.05, 0.52, -1.2);
    catalyst.add(
      createCylinderMesh(0.16, 0.16, 0.46, mats.steel, {
        radialSegments: 16,
        rotation: [0, 0, Math.PI / 2],
        name: 'catalyst-body',
      }),
    );
    catalyst.add(
      createCylinderMesh(0.16, 0.075, 0.14, mats.steelDark, {
        radialSegments: 16,
        rotation: [0, 0, -Math.PI / 2],
        position: [-0.3, 0, 0],
        name: 'catalyst-inlet',
      }),
    );
    catalyst.add(
      createCylinderMesh(0.075, 0.16, 0.14, mats.steelDark, {
        radialSegments: 16,
        rotation: [0, 0, Math.PI / 2],
        position: [0.3, 0, 0],
        name: 'catalyst-outlet',
      }),
    );
    catalyst.add(
      createTorusMesh(0.165, 0.014, mats.copper, {
        radialSegments: 6,
        tubularSegments: 18,
        rotation: [0, Math.PI / 2, 0],
        position: [-0.14, 0, 0],
        name: 'catalyst-band-a',
      }),
    );
    catalyst.add(
      createTorusMesh(0.165, 0.014, mats.copper, {
        radialSegments: 6,
        tubularSegments: 18,
        rotation: [0, Math.PI / 2, 0],
        position: [0.14, 0, 0],
        name: 'catalyst-band-b',
      }),
    );
    setPartId(catalyst, 'f04-catalyst');
    root.add(catalyst);

    // DPF（微粒子捕集フィルタ）
    const dpf = new THREE.Group();
    dpf.name = 'f04-dpf';
    dpf.position.set(1.25, 0.52, -1.2);
    dpf.add(
      createCylinderMesh(0.18, 0.18, 0.6, mats.castIron, {
        radialSegments: 16,
        rotation: [0, 0, Math.PI / 2],
        name: 'dpf-body',
      }),
    );
    dpf.add(
      createCylinderMesh(0.18, 0.075, 0.15, mats.steelDark, {
        radialSegments: 16,
        rotation: [0, 0, -Math.PI / 2],
        position: [-0.37, 0, 0],
        name: 'dpf-inlet',
      }),
    );
    dpf.add(
      createCylinderMesh(0.075, 0.18, 0.15, mats.steelDark, {
        radialSegments: 16,
        rotation: [0, 0, Math.PI / 2],
        position: [0.37, 0, 0],
        name: 'dpf-outlet',
      }),
    );
    dpf.add(
      createTorusMesh(0.185, 0.015, mats.copper, {
        radialSegments: 6,
        tubularSegments: 18,
        rotation: [0, Math.PI / 2, 0],
        position: [-0.18, 0, 0],
        name: 'dpf-band-a',
      }),
    );
    dpf.add(
      createTorusMesh(0.185, 0.015, mats.copper, {
        radialSegments: 6,
        tubularSegments: 18,
        rotation: [0, Math.PI / 2, 0],
        position: [0.18, 0, 0],
        name: 'dpf-band-b',
      }),
    );
    setPartId(dpf, 'f04-dpf');
    root.add(dpf);

    const midPipe = createPipeRun({
      points: [
        [0.42, 0.52, -1.2],
        [0.6, 0.52, -1.2],
        [0.79, 0.52, -1.2],
      ],
      radius: 0.05,
      material: mats.steel,
      flow: { color: CLEAN_COLOR, count: 6, size: 0.055, speed: 0.5 },
      tubularSegments: 16,
      name: 'f04-mid-pipe',
    });
    setPartId(midPipe.group, 'f04-catalyst');
    root.add(midPipe.group);
    if (midPipe.flow) cleanFlows.push(midPipe.flow);

    const tailPipe = createPipeRun({
      points: [
        [1.7, 0.52, -1.2],
        [2.2, 0.5, -1.2],
        [2.8, 0.46, -1.2],
      ],
      radius: 0.052,
      material: mats.steel,
      flow: { color: CLEAN_COLOR, count: 8, size: 0.055, speed: 0.55 },
      name: 'f04-tail-pipe',
    });
    setPartId(tailPipe.group, 'f04-dpf');
    root.add(tailPipe.group);
    if (tailPipe.flow) cleanFlows.push(tailPipe.flow);

    /* ---------------- EGR（排気 → 吸気） ---------------- */
    const egrPipe = createPipeRun({
      points: [
        [0.58, 0.88, -0.8],
        [0.24, 1.1, -0.86],
        [0.3, 1.38, -0.5],
        [0.56, 1.32, -0.12],
        [0.86, 1.14, -0.05],
      ],
      radius: 0.035,
      material: mats.steelDark,
      flow: { color: EXHAUST_COLOR, count: 8, size: 0.055, speed: 0.5 },
      name: 'f04-egr-pipe',
    });
    setPartId(egrPipe.group, 'f04-egr');
    root.add(egrPipe.group);
    const egrValve = createBoxMesh([0.15, 0.17, 0.15], mats.copper, {
      position: [0.3, 1.44, -0.5],
      name: 'f04-egr-valve',
    });
    setPartId(egrValve, 'f04-egr');
    root.add(egrValve);
    if (egrPipe.flow) {
      egrPipe.flow.setVisible(false);
      exhaustFlows.push(egrPipe.flow);
    }
    const egrFlow = egrPipe.flow;

    /* ---------------- PCV（ブローバイ・ガスの戻し） ---------------- */
    const pcvPipe = createPipeRun({
      points: [
        [1.55, 0.44, -0.35],
        [1.32, 0.72, -0.28],
        [1.12, 0.98, -0.1],
      ],
      radius: 0.02,
      material: mats.rubber,
      tubularSegments: 20,
      name: 'f04-pcv-pipe',
    });
    setPartId(pcvPipe.group, 'f04-engine');
    root.add(pcvPipe.group);
    const pcvValve = createBoxMesh([0.06, 0.08, 0.06], mats.copper, {
      position: [1.26, 0.78, -0.24],
      name: 'f04-pcv-valve',
    });
    setPartId(pcvValve, 'f04-engine');
    root.add(pcvValve);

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
      compWheel.rotation.z = turboPhase;
      turbineWheel.rotation.z = turboPhase;

      // クランク：3 気筒を 1/3 ずつ位相をずらす（吸気→圧縮→燃焼→排気）
      crankPhase = (crankPhase + step * (0.3 + (rpm / 4000) * 1.1)) % 1;
      const n = block.cylinders.length;
      for (let i = 0; i < n; i += 1) {
        const u = (crankPhase + i / n) % 1;
        const cyl = block.cylinders[i];
        cyl.setStroke(0.5 + 0.5 * Math.cos(2 * Math.PI * u));
        const intakeLift = u > 0.5 && u < 0.75 ? Math.sin((Math.PI * (u - 0.5)) / 0.25) : 0;
        const exhaustLift = u > 0.25 && u < 0.5 ? Math.sin((Math.PI * (u - 0.25)) / 0.25) : 0;
        intakeValves[i].setLift(intakeLift);
        exhaustValves[i].setLift(exhaustLift);
        const burn = u < 0.2 ? Math.pow(1 - u / 0.2, 0.7) : 0;
        cyl.setFlame(burn * (clogged ? 0.55 : 1));
      }

      // 吸気（青）/ 排気（暖色）/ 浄化後（灰）の流れ
      const intakeSpeed = 0.1 + airDrive * 1.1;
      for (let i = 0; i < intakeFlows.length; i += 1) intakeFlows[i].update(elapsed, intakeSpeed);
      const exhaustSpeed = 0.1 + turboDrive * 1.0;
      for (let i = 0; i < exhaustFlows.length; i += 1) exhaustFlows[i].update(elapsed, exhaustSpeed);
      for (let i = 0; i < cleanFlows.length; i += 1) cleanFlows[i].update(elapsed, 0.2 + turboDrive * 0.8);

      if (egrFlow) egrFlow.setVisible(egrOn);
      if (egrFlow && egrOn) egrFlow.update(elapsed, 0.5);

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
        gauge.dispose();
        plate.dispose();
        disposeMaterials(mats);
        disposeObject(root);
      },
    };
  },
});

export default scene;
