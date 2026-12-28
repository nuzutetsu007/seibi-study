/**
 * drive-03 オートマチック・トランスミッションとCVT（自动变速器与 CVT）
 *
 * `type` 切换 AT / CVT 两套机构（同一区域，交替显示；对应的热点标签随模式跟随）：
 *   AT ：トルク・コンバータ（ポンプ / タービン / ステータ + ロックアップ・クラッチ）+ 遊星歯車機構
 *        （サンギヤ / プラネタリ・キャリア / リングギヤ）+ クラッチ + バルブ・ボディ（ATF 油路）
 *   CVT：プライマリ・プーリ + セカンダリ・プーリ + ベルト。`ratio` 改变两轮沟幅（皮带作用半径）。
 * 所有结论都来自单元正文。
 */
import * as THREE from 'three';
import {
  createBoxMesh,
  createCylinderMesh,
  createFlow,
  createGauge,
  createGear,
  createMaterials,
  createPipe,
  createPlate,
  createPlatform,
  defineScene,
  disposeMaterials,
  disposeObject,
  setPartId,
  type SceneDefinition,
  type SceneInstance,
  type SceneParams,
} from '../../kit';
import { axisRotation, createCvtPulley, createShaft } from './drive/parts';

/* 机构所在的轴线高度；AT / CVT 都在 XY 平面内（轴线 = Z） */
const AXIS_Y = 1.1;
/* CVT 两轮中心到中间的距离与皮带宽度 */
const PULLEY_L = 0.8;
const BELT_WIDTH = 0.234;

const AT_ONLY = ['torque-converter', 'stator', 'lockup', 'planetary-gear', 'atf'];
const CVT_ONLY = ['pulley', 'cvt-belt'];
/** 各热点在不同模式下的锚点；被隐藏的模式把锚点移到视口外（标签自动隐藏） */
const ANCHORS: Record<string, Record<string, [number, number, number]>> = {
  at: {
    'torque-converter': [-1.15, 1.52, 0],
    stator: [-1.2, 0.72, 0],
    lockup: [-0.55, 1.24, 0.22],
    'planetary-gear': [0.32, 1.62, 0],
    atf: [0.32, 0.62, 0],
    pulley: [0, 400, 0],
    'cvt-belt': [0, 400, 0],
  },
  cvt: {
    'torque-converter': [0, 400, 0],
    stator: [0, 400, 0],
    lockup: [0, 400, 0],
    'planetary-gear': [0, 400, 0],
    atf: [0, 400, 0],
    pulley: [-0.8, 1.62, 0],
    'cvt-belt': [0, 1.5, 0],
  },
};

const scene: SceneDefinition = defineScene({
  id: 'drive-03',
  titleJa: 'オートマチック・トランスミッションとCVT',
  titleZh: '自动变速器与 CVT',
  camera: { position: [3.4, 2.6, 4.8], target: [0, 1.0, 0], fov: 45 },
  presets: [
    { id: 'overview', label: '全体', position: [3.4, 2.6, 4.8], target: [0, 1.0, 0] },
    { id: 'converter', label: 'トルク・コンバータ', position: [-0.2, 1.7, 2.4], target: [-0.8, 1.1, 0] },
    { id: 'planetary', label: '遊星歯車機構', position: [1.1, 1.8, 2.5], target: [0.32, 1.05, 0] },
    { id: 'cvt', label: 'CVT プーリとベルト', position: [0.2, 1.9, 4.2], target: [0, 1.05, 0] },
  ],
  params: [
    {
      key: 'type',
      kind: 'select',
      label: '変速機の種類',
      description: '切换 AT（トルク・コンバータ + 遊星歯車機構）与 CVT（ベルト式無段変速機）。',
      defaultValue: 'at',
      options: [
        { value: 'at', label: 'AT（オートマチック）' },
        { value: 'cvt', label: 'CVT（無段変速機）' },
      ],
    },
    {
      key: 'ratio',
      kind: 'slider',
      label: 'CVT 変速比',
      description: 'CVT 时改变主、从动带轮的槽宽：左端 = 主动半径小（减速比大），右端 = 主动半径大（输出转速高）。',
      defaultValue: 25,
      min: 0,
      max: 100,
      step: 5,
      unit: '%',
    },
    {
      key: 'rpm',
      kind: 'slider',
      label: 'エンジン回転数',
      description: '输入转速，决定泵轮、涡轮、齿轮与带轮的转动快慢。',
      defaultValue: 2000,
      min: 1000,
      max: 4000,
      step: 100,
      unit: 'rpm',
    },
  ],
  hotspots: [
    {
      id: 'torque-converter',
      labelJa: 'トルク・コンバータ',
      labelZh: '液力变矩器',
      labelEn: 'torque converter',
      description:
        'AT 在发动机与变速机构之间装有液力变矩器，通过 ATF 油传递动力，由泵轮（インペラ）、涡轮（ランナ）、导轮（ステータ）三部分组成。',
      position: [-1.15, 1.52, 0],
      followPart: true,
    },
    {
      id: 'stator',
      labelJa: 'ステータ',
      labelZh: '导轮',
      labelEn: 'stator',
      description: '与泵轮、涡轮合称 3 大要素。导轮在低速时起增大扭矩的作用。',
      position: [-1.2, 0.72, 0],
      followPart: true,
    },
    {
      id: 'lockup',
      labelJa: 'ロックアップ（クラッチ）',
      labelZh: '锁止离合器',
      labelEn: 'lock-up clutch',
      description: '高速行驶时，锁止离合器工作，消除液体的滑差，改善燃油经济性。',
      position: [-0.55, 1.24, 0.22],
      followPart: true,
    },
    {
      id: 'planetary-gear',
      labelJa: '遊星歯車機構',
      labelZh: '行星齿轮机构',
      labelEn: 'planetary gear',
      description:
        '变速机构内部有行星齿轮机构。通过离合器和制动器把太阳轮、齿圈、行星架这些部件固定或连接，从而改变变速比。',
      position: [0.32, 1.62, 0],
      followPart: true,
    },
    {
      id: 'atf',
      labelJa: 'ATF',
      labelZh: '自动变速器油',
      labelEn: 'automatic transmission fluid',
      description:
        'ATF 用于产生油压以控制换挡，并起到润滑和冷却作用。ECU 读取车速、油门开度、发动机转速等信号，通过电磁阀精细控制油压。',
      position: [0.32, 0.62, 0],
      followPart: true,
    },
    {
      id: 'pulley',
      labelJa: 'プーリ',
      labelZh: '带轮',
      labelEn: 'pulley',
      description:
        'CVT 以皮带式最为典型。通过改变输入侧主动带轮和输出侧从动带轮的槽宽，连续改变皮带或链条所处的半径。',
      position: [-0.8, 1.62, 0],
      followPart: true,
    },
    {
      id: 'cvt-belt',
      labelJa: 'ベルト',
      labelZh: '皮带（钢带）',
      labelEn: 'belt',
      description: '皮带或链条挂在主、从动带轮上：槽宽连续变化使作用半径连续变化，因此可以实现没有档位的平顺变速。',
      position: [0, 1.5, 0],
      followPart: true,
    },
  ],
  steps: [
    {
      id: 'step-at-overview',
      label: 'AT の全体',
      captionZh:
        'AT 在发动机与变速机构之间装有液力变矩器：通过 ATF 油传递动力，由泵轮、涡轮、导轮三部分组成；后面是行星齿轮机构。',
      captionJa: 'ATではエンジンと変速機の間にトルク・コンバータがあり、ATFを介して動力を伝える。',
      presetId: 'overview',
      params: { type: 'at', rpm: 2000 },
      highlight: ['torque-converter', 'planetary-gear'],
    },
    {
      id: 'step-stator',
      label: 'ステータと低速時のトルク',
      captionZh: '导轮在低速时起增大扭矩的作用。ATF 在泵轮、涡轮、导轮之间流动，传递并放大扭矩。',
      captionJa: 'ステータが低速時にトルクを大きくする。',
      presetId: 'converter',
      params: { type: 'at', rpm: 1400 },
      highlight: ['stator', 'torque-converter'],
    },
    {
      id: 'step-planetary',
      label: '遊星歯車機構',
      captionZh:
        '变速机构内部有行星齿轮机构：通过离合器和制动器把太阳轮、齿圈、行星架固定或连接，从而改变变速比。',
      captionJa: 'サンギヤ・リングギヤ・プラネタリ・キャリヤをクラッチやブレーキで固定・連結して変速比を変える。',
      presetId: 'planetary',
      params: { type: 'at', rpm: 2000 },
      highlight: ['planetary-gear'],
    },
    {
      id: 'step-lockup',
      label: 'ロックアップと ATF',
      captionZh:
        '高速行驶时锁止离合器工作，消除液体滑差、改善燃油经济性。ATF 负责油压控制、润滑和冷却；日常要检查 ATF 的油量和状态。',
      captionJa: '高速時はロックアップ・クラッチで流体の滑りをなくし、燃費を良くする。',
      presetId: 'converter',
      params: { type: 'at', rpm: 3800 },
      highlight: ['lockup', 'atf'],
    },
    {
      id: 'step-cvt-low',
      label: 'CVT：低速側',
      captionZh:
        '切换到 CVT：改变输入侧主动带轮和输出侧从动带轮的槽宽。主动轮槽宽、从动轮槽窄时，皮带在主动轮上的作用半径小，输出转速低。',
      captionJa: 'ベルト式CVTはプーリの溝幅を変えて、ベルトがかかる半径を連続的に変える。',
      presetId: 'cvt',
      params: { type: 'cvt', ratio: 0, rpm: 2000 },
      highlight: ['pulley', 'cvt-belt'],
    },
    {
      id: 'step-cvt-high',
      label: 'CVT：高速側',
      captionZh:
        '加大变段比：主动带轮槽宽变窄（皮带半径变大）、从动带轮槽宽变宽（半径变小），输出转速升高。槽宽连续变化，所以没有档位、变速平顺。',
      captionJa: '溝幅を連続的に変えるので、段のない滑らかな変速ができる。',
      presetId: 'cvt',
      params: { type: 'cvt', ratio: 100, rpm: 2000 },
      highlight: ['pulley', 'cvt-belt'],
    },
  ],

  build(): SceneInstance {
    const mats = createMaterials();
    const root = new THREE.Group();
    root.name = 'drive-03-root';

    root.add(createPlatform({ width: 4.6, depth: 3.2 }));

    /* 热点锚点代理：先加入 root，保证 followPart 取到的是它们（随模式移动） */
    const anchors = new Map<string, THREE.Object3D>();
    for (const id of [...AT_ONLY, ...CVT_ONLY]) {
      const anchor = new THREE.Object3D();
      anchor.name = `anchor-${id}`;
      setPartId(anchor, id);
      root.add(anchor);
      anchors.set(id, anchor);
    }

    /* ================= AT ================= */
    const atGroup = new THREE.Group();
    atGroup.name = 'at-group';
    root.add(atGroup);

    /* --- トルク・コンバータ（ポンプ / タービン / ステータ / ロックアップ） --- */
    const tc = new THREE.Group();
    tc.name = 'torque-converter';
    tc.position.set(-0.85, AXIS_Y, 0);
    setPartId(tc, 'torque-converter');
    atGroup.add(tc);
    tc.add(
      createCylinderMesh(0.37, 0.37, 0.36, mats.cutaway, {
        rotation: axisRotation('z'),
        radialSegments: 22,
        openEnded: true,
        name: 'tc-housing',
      }),
    );

    // ポンプ（インペラ）：发动机带动，搅动 ATF
    const pump = new THREE.Group();
    pump.name = 'pump';
    pump.position.set(0, 0, -0.12);
    pump.add(
      createCylinderMesh(0.26, 0.26, 0.07, mats.steel, {
        rotation: axisRotation('z'),
        radialSegments: 20,
        name: 'pump-disc',
      }),
    );
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      pump.add(
        createBoxMesh([0.16, 0.05, 0.09], mats.steelDark, {
          position: [Math.cos(a) * 0.16, Math.sin(a) * 0.16, 0],
          rotation: [0, 0, a],
          name: 'impeller-vane',
        }),
      );
    }
    tc.add(pump);

    // タービン（ランナ）：被 ATF 油流推动，输出动力
    const turbine = new THREE.Group();
    turbine.name = 'turbine';
    turbine.position.set(0, 0, 0.12);
    turbine.add(
      createCylinderMesh(0.24, 0.24, 0.07, mats.aluminum, {
        rotation: axisRotation('z'),
        radialSegments: 20,
        name: 'turbine-disc',
      }),
    );
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      turbine.add(
        createBoxMesh([0.14, 0.05, 0.09], mats.steel, {
          position: [Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0],
          rotation: [0, 0, a],
          name: 'runner-vane',
        }),
      );
    }
    tc.add(turbine);

    // ステータ：低速時にトルクを大きくする
    const stator = new THREE.Group();
    stator.name = 'stator';
    stator.add(
      createCylinderMesh(0.13, 0.13, 0.11, mats.copper, {
        rotation: axisRotation('z'),
        radialSegments: 18,
        name: 'stator-hub',
      }),
    );
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      stator.add(
        createBoxMesh([0.13, 0.05, 0.1], mats.chrome, {
          position: [Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0],
          rotation: [0, 0, a],
          name: 'stator-vane',
        }),
      );
    }
    setPartId(stator, 'stator');
    tc.add(stator);

    // ロックアップ・クラッチ：高速時に流体の滑りをなくす
    const lockup = createCylinderMesh(0.2, 0.2, 0.03, mats.copper, {
      rotation: axisRotation('z'),
      radialSegments: 18,
      position: [-0.85, AXIS_Y, 0.2],
      name: 'lockup-clutch',
    });
    setPartId(lockup, 'lockup');
    atGroup.add(lockup);

    /* --- 遊星歯車機構 --- */
    const planetary = new THREE.Group();
    planetary.name = 'planetary-gear';
    planetary.position.set(0.32, AXIS_Y, 0);
    setPartId(planetary, 'planetary-gear');
    atGroup.add(planetary);

    const sunGear = createGear({
      teeth: 10,
      outerRadius: 0.12,
      thickness: 0.1,
      material: mats.copper,
      name: 'sun-gear',
    });
    planetary.add(sunGear);

    // リングギヤ：齿圈（制动器固定）
    const ringGear = createGear({
      teeth: 32,
      outerRadius: 0.44,
      thickness: 0.1,
      toothDepth: 0.04,
      holeRadius: 0.36,
      material: mats.steelDark,
      name: 'ring-gear',
    });
    planetary.add(ringGear);

    const carrier = new THREE.Group();
    carrier.name = 'carrier';
    planetary.add(carrier);
    const planets: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
      const px = Math.cos(a) * 0.23;
      const py = Math.sin(a) * 0.23;
      carrier.add(
        createBoxMesh([0.23, 0.045, 0.045], mats.steel, {
          position: [Math.cos(a) * 0.115, Math.sin(a) * 0.115, -0.06],
          rotation: [0, 0, a],
          name: 'carrier-arm',
        }),
      );
      const planet = createGear({
        teeth: 10,
        outerRadius: 0.11,
        thickness: 0.1,
        material: mats.steel,
        name: 'planet-gear',
      });
      planet.position.set(px, py, 0.02);
      carrier.add(planet);
      planets.push(planet);
    }
    // 行星架输出轴（示意）
    carrier.add(
      createShaft({
        length: 0.5,
        radius: 0.06,
        axis: 'z',
        material: mats.steelDark,
        name: 'output-shaft',
      }),
    );

    // クラッチ・パック（サンギヤ / キャリヤ / リングギヤを固定・連結する）
    for (let i = 0; i < 5; i++) {
      atGroup.add(
        createCylinderMesh(0.22, 0.22, 0.022, i % 2 === 0 ? mats.steel : mats.copper, {
          rotation: axisRotation('z'),
          radialSegments: 18,
          position: [0.95, AXIS_Y, -0.07 + i * 0.035],
          name: 'clutch-plate',
        }),
      );
    }

    // バルブ・ボディ（油圧で変速を制御）+ ATF 油路
    const valveBody = new THREE.Group();
    valveBody.name = 'valve-body';
    valveBody.position.set(0.32, 0.42, 0);
    setPartId(valveBody, 'atf');
    atGroup.add(valveBody);
    valveBody.add(
      createBoxMesh([0.62, 0.2, 0.3], mats.aluminum, { name: 'valve-block' }),
      createBoxMesh([0.62, 0.03, 0.32], mats.steelDark, {
        position: [0, 0.115, 0],
        name: 'valve-cover',
      }),
    );
    for (let i = 0; i < 3; i++) {
      valveBody.add(
        createCylinderMesh(0.04, 0.04, 0.1, mats.copper, {
          rotation: axisRotation('y'),
          radialSegments: 10,
          position: [-0.2 + i * 0.2, 0.14, 0],
          name: 'solenoid-valve',
        }),
      );
    }

    const atfPipe = createPipe({
      points: [
        [0.05, 0.55, 0],
        [-0.25, 0.62, 0],
        [-0.6, 0.78, 0],
        [-0.82, 0.9, 0],
      ],
      radius: 0.03,
      material: mats.copper,
      tubularSegments: 28,
      radialSegments: 8,
      flow: { color: 0xf5a524, count: 12, size: 0.05, speed: 0.4 },
      name: 'atf-line',
    });
    atGroup.add(atfPipe.group);

    // 動力の流れ（トルク・コンバータ → 遊星歯車 → 出力）
    const atFlow = createFlow({
      paths: [
        [
          [-0.85, 1.5, 0],
          [-0.35, 1.68, 0],
          [0.1, 1.56, 0],
          [0.32, 1.44, 0],
        ],
        [
          [0.62, 1.36, 0],
          [0.95, 1.3, 0],
          [1.08, 1.12, 0],
        ],
      ],
      color: 0xf5a524,
      count: 14,
      size: 0.055,
      speed: 0.3,
    });
    atGroup.add(atFlow.group);

    /* ================= CVT ================= */
    const cvtGroup = new THREE.Group();
    cvtGroup.name = 'cvt-group';
    cvtGroup.visible = false;
    root.add(cvtGroup);

    const primary = createCvtPulley(mats, {
      baseRadius: 0.36,
      innerRadius: 0.03,
      depth: 0.12,
      minGap: 0.02,
      maxGap: 0.12,
      beltWidth: BELT_WIDTH,
      name: 'primary-pulley',
    });
    primary.group.position.set(-PULLEY_L, AXIS_Y, 0);
    setPartId(primary.group, 'pulley');
    cvtGroup.add(primary.group);

    const secondary = createCvtPulley(mats, {
      baseRadius: 0.36,
      innerRadius: 0.03,
      depth: 0.12,
      minGap: 0.02,
      maxGap: 0.12,
      beltWidth: BELT_WIDTH,
      material: mats.aluminum,
      name: 'secondary-pulley',
    });
    secondary.group.position.set(PULLEY_L, AXIS_Y, 0);
    setPartId(secondary.group, 'pulley');
    cvtGroup.add(secondary.group);

    // ベルト（上・下の 2 本の直線部 + 両プーリでの巻き付きはプーリ側で見せる）
    const beltTop = createBoxMesh([1, 0.026, BELT_WIDTH], mats.darkMetal, {
      name: 'belt-top',
    });
    const beltBottom = createBoxMesh([1, 0.026, BELT_WIDTH], mats.darkMetal, {
      name: 'belt-bottom',
    });
    setPartId(beltTop, 'cvt-belt');
    setPartId(beltBottom, 'cvt-belt');
    cvtGroup.add(beltTop, beltBottom);
    // ベルトのコマ（鋼帯らしく見せる）
    for (const bar of [beltTop, beltBottom]) {
      for (let i = -3; i <= 3; i++) {
        bar.add(
          createBoxMesh([0.03, 0.035, BELT_WIDTH * 0.9], mats.steel, {
            position: [i * 0.14, 0, 0],
            name: 'belt-link',
          }),
        );
      }
    }

    /* ---------------- 仪表 / 说明板 ---------------- */
    const rpmGauge = createGauge({
      title: 'エンジン回転数',
      unit: 'rpm',
      min: 0,
      max: 4000,
      value: 2000,
      mode: 'dial',
      ranges: [
        { to: 2000, color: '#58c4dc' },
        { to: 3000, color: '#f5a524' },
        { to: 4000, color: '#ff4d4d' },
      ],
      width: 0.9,
      position: [-1.6, 1.8, -0.7],
    });
    root.add(rpmGauge.group);

    const outGauge = createGauge({
      title: '出力回転数',
      unit: 'rpm',
      min: 0,
      max: 7000,
      value: 500,
      mode: 'bar',
      color: '#f5a524',
      width: 0.9,
      position: [-1.6, 1.15, -0.7],
    });
    root.add(outGauge.group);

    const plate = createPlate({
      title: 'AT：トルク・コンバータ',
      lines: [
        'ATF を介して動力を伝える',
        'ポンプ・タービン・ステータの3要素',
        '低速時はステータがトルクを大きくする',
        '高速時はロックアップ・クラッチで滑りをなくす',
      ],
      width: 1.3,
      lamp: 'cyan',
      position: [1.45, 1.75, -0.7],
    });
    root.add(plate.group);

    /* ---------------- 帧更新 ---------------- */
    let pumpPhase = 0;
    let turbinePhase = 0;
    let carrierPhase = 0;
    let planetPhase = 0;
    let primaryPhase = 0;
    let secondaryPhase = 0;
    let lastMode = '';
    let lastKey = '';

    const update = (dt: number, elapsed: number, params: SceneParams): void => {
      const mode = String(params.type ?? 'at') === 'cvt' ? 'cvt' : 'at';
      const rpm = Math.min(4000, Math.max(1000, Number(params.rpm ?? 2000)));
      const ratioPct = Math.min(100, Math.max(0, Number(params.ratio ?? 25))) / 100;
      const omegaIn = rpm * 0.0007;

      if (mode !== lastMode) {
        lastMode = mode;
        atGroup.visible = mode === 'at';
        cvtGroup.visible = mode === 'cvt';
        // 标签锚点：另一模式的零件在场景里不存在，把锚点移到视口外
        const table = ANCHORS[mode];
        for (const [id, pos] of Object.entries(table)) {
          const anchor = anchors.get(id);
          if (anchor) anchor.position.set(pos[0], pos[1], pos[2]);
        }
      }

      rpmGauge.update(rpm);

      if (mode === 'at') {
        pumpPhase += dt * omegaIn;
        turbinePhase += dt * omegaIn * 0.92;
        const omegaCarrier = omegaIn * 0.92 * 0.26;
        carrierPhase += dt * omegaCarrier;
        // 行星轮自转（绝对）：ωp = −ω_carrier ·（太阳轮半径 + 行星轮半径）/ 行星轮半径
        planetPhase += dt * (-omegaCarrier * (0.23 / 0.11));
        pump.rotation.z = pumpPhase;
        turbine.rotation.z = turbinePhase;
        lockup.rotation.z = turbinePhase;
        sunGear.rotation.z = turbinePhase;
        carrier.rotation.z = carrierPhase;
        for (const planet of planets) planet.rotation.z = planetPhase - carrierPhase;
        atfPipe.flow?.update(elapsed, 0.5 + (rpm / 4000) * 0.8);
        atFlow.update(elapsed, 0.6);
        outGauge.update(Math.min(7000, rpm * 0.24));
      } else {
        // CVT：ratio 左端 = 主动轮槽宽（皮带半径小），右端 = 主动轮槽窄（半径大）
        const r1 = primary.setGap(1 - ratioPct);
        const r2 = secondary.setGap(ratioPct);
        primaryPhase += dt * omegaIn;
        secondaryPhase += dt * omegaIn * (r1 / r2);
        primary.group.rotation.z = primaryPhase;
        secondary.group.rotation.z = secondaryPhase;

        // 皮带直线段：两圆的外公切线
        const theta = Math.asin(
          Math.max(-0.9, Math.min(0.9, (r2 - r1) / (2 * PULLEY_L))),
        );
        const cosT = Math.cos(theta);
        const offset = (r1 + r2) / (2 * cosT);
        const length = (2 * PULLEY_L) / cosT;
        const beltY = AXIS_Y;
        beltTop.position.set(0, beltY + offset, 0);
        beltTop.rotation.z = theta;
        beltTop.scale.x = length;
        beltBottom.position.set(0, beltY - offset, 0);
        beltBottom.rotation.z = -theta;
        beltBottom.scale.x = length;
        outGauge.update(Math.min(7000, rpm * (r1 / r2)));
      }

      const key = mode;
      if (key !== lastKey) {
        lastKey = key;
        if (mode === 'at') {
          plate.setText('AT：トルク・コンバータ', [
            'ATF を介して動力を伝える',
            'ポンプ・タービン・ステータの3要素',
            '低速時はステータがトルクを大きくする',
            '高速時はロックアップ・クラッチで滑りをなくす',
          ]);
          plate.setLamp('cyan');
        } else {
          plate.setText('CVT：ベルト式無段変速機', [
            '主・従動プーリの溝幅を変える',
            'ベルトがかかる半径が連続的に変わる',
            '段のない滑らかな変速ができる',
          ]);
          plate.setLamp('green');
        }
      }
    };

    update(0, 0, { type: 'at', ratio: 25, rpm: 2000 });

    return {
      root,
      update,
      dispose(): void {
        atfPipe.flow?.dispose();
        atFlow.dispose();
        rpmGauge.dispose();
        outGauge.dispose();
        plate.dispose();
        disposeMaterials(mats);
        disposeObject(root);
      },
    };
  },
});

export default scene;
