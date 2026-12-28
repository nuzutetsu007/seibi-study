/**
 * fuel-02：電子制御燃料噴射（EFI）
 *
 * 低ポリゴン剖面シーン：燃料タンク → 燃料フィルタ → フューエル・レール（+ 圧力レギュレータ）
 * → インジェクタ（噴射ミスト）→ 吸気ポート / 吸気バルブ / シリンダ。
 * エアフロ・メータ、スロットル・ポジション、水温、クランク角、O2 センサの LED 信号線と、
 * ECU → インジェクタの制御線、三元触媒、O2 センサによるフィードバックを示す。
 * 3D 内容只复述单元正文已有结论。
 */
import * as THREE from 'three';
import {
  PALETTE,
  createBackWall,
  createBoxMesh,
  createCylinderMesh,
  createFlow,
  createGauge,
  createGlowMaterial,
  createMaterials,
  createPipe,
  createPlatform,
  createPlate,
  defineScene,
  disposeMaterials,
  disposeObject,
  forEachMaterial,
  setPartId,
  type SceneDefinition,
  type SceneInstance,
  type SceneParams,
} from '../../kit';
import { createFuelTank, createInlineFilter } from './fuel-a/parts';
import {
  createAirCleaner,
  createAirFlowMeter,
  createCatalyst,
  createEcuBox,
  createFuelRail,
  createInjector,
  createRegulator,
  createSensorNode,
  createSprayCone,
  createThrottleBody,
  createValve,
} from './fuel-a/efi-parts';

/* ---------------- 燃料供給（タンク → フィルタ → レール） ---------------- */

const FUEL_PATH: [number, number, number][] = [
  [-2.2, 0.2, 1.15],
  [-1.95, 0.32, 1.15],
  [-1.5, 0.35, 1.15],
  [-1.27, 0.35, 1.15],
  [-1.05, 0.5, 1.0],
  [-0.85, 0.85, 0.7],
  [-0.6, 1.3, 0.3],
  [-0.35, 1.58, 0.08],
  [-0.22, 1.66, 0],
];

/** センサ → ECU の信号線（エアフロ / スロットル位置 / 水温 / クランク角） */
const SIGNAL_PATHS: [number, number, number][][] = [
  [
    [-1.87, 1.42, 0],
    [-1.6, 1.8, -0.5],
    [-0.4, 2.0, -1.3],
    [0.9, 1.5, -1.58],
    [1.5, 1.2, -1.6],
  ],
  [
    [-0.7, 1.52, 0.14],
    [-0.5, 1.62, -0.4],
    [0.6, 1.45, -1.35],
    [1.35, 1.26, -1.6],
    [1.5, 1.2, -1.6],
  ],
  [
    [0.68, 1.49, 0.22],
    [0.95, 1.6, -0.4],
    [1.35, 1.4, -1.2],
    [1.5, 1.22, -1.6],
  ],
  [
    [0.52, 0.4, 0.44],
    [0.95, 0.65, -0.3],
    [1.35, 1.05, -1.3],
    [1.5, 1.2, -1.6],
  ],
];

/** O2 センサ → ECU（フィードバック信号、発光チューブ付き） */
const FEEDBACK_PATH: [number, number, number][] = [
  [1.2, 0.8, 0],
  [1.42, 0.95, -0.8],
  [1.55, 1.12, -1.5],
  [1.5, 1.2, -1.6],
];

/** ECU → インジェクタ（制御線） */
const CONTROL_PATHS: [number, number, number][][] = [
  [
    [1.5, 1.15, -1.58],
    [1.05, 1.55, -1.0],
    [0.62, 1.72, -0.45],
    [0.55, 1.66, -0.05],
  ],
  [
    [1.5, 1.15, -1.58],
    [0.95, 1.75, -1.0],
    [0.2, 1.82, -0.45],
    [0.05, 1.68, -0.05],
  ],
];

/** インジェクタ噴射ミストの流れ（2 本 × 2 方向） */
const SPRAY_PATHS: [number, number, number][][] = [
  [
    [0.05, 1.26, 0],
    [0.02, 1.12, 0.03],
    [-0.02, 0.97, 0.06],
  ],
  [
    [0.05, 1.26, 0],
    [0.08, 1.12, -0.03],
    [0.12, 0.97, -0.06],
  ],
  [
    [0.55, 1.26, 0],
    [0.52, 1.12, 0.03],
    [0.48, 0.97, 0.06],
  ],
  [
    [0.55, 1.26, 0],
    [0.58, 1.12, -0.03],
    [0.62, 0.97, -0.06],
  ],
];

const CLAMP = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** 説明板の文言（单元正文已有结论） */
function plateLines(mode: string, feedback: boolean): string[] {
  const mix =
    mode === 'rich'
      ? '冷間始動時や高出力時は濃い混合気'
      : mode === 'lean'
        ? '軽負荷時は薄い混合気で燃費を改善'
        : '理論空燃比 約14.7:1（質量比）';
  const fb = feedback
    ? 'O2センサの信号で噴射量を補正'
    : 'フィードバックを行わない開ループ制御';
  const cat = '三元触媒は理論空燃比の近くで効率よく浄化';
  return [mix, fb, cat];
}

const scene: SceneDefinition = defineScene({
  id: 'fuel-02',
  titleJa: '電子制御燃料噴射（EFI）',
  titleZh: '电子控制燃油喷射（EFI）',
  camera: { position: [3.8, 2.8, 6.4], target: [0, 1.0, 0.1], fov: 45 },
  presets: [
    { id: 'overview', label: '全体', position: [3.8, 2.8, 6.4], target: [0, 1.0, 0.1] },
    { id: 'intake', label: '吸気とスロットル', position: [-3.4, 2.2, 3.4], target: [-1.6, 1.1, 0.3] },
    { id: 'injector', label: 'レールとインジェクタ', position: [1.4, 2.6, 2.6], target: [0.3, 1.45, 0] },
    { id: 'exhaust', label: 'O2センサと三元触媒', position: [3.2, 1.8, 3.2], target: [1.5, 0.9, -0.4] },
  ],
  params: [
    {
      key: 'throttle',
      kind: 'slider',
      label: 'スロットル開度',
      description: 'スロットル・バルブの開度。開くと吸入空気量が増え、ECU はそれに応じて噴射量を増やす。',
      defaultValue: 35,
      min: 0,
      max: 100,
      step: 5,
      unit: '%',
    },
    {
      key: 'afrMode',
      kind: 'select',
      label: '混合気（空燃比）',
      description:
        '理論空燃比は約14.7:1（質量比）。実際のエンジンは運転状態によって濃い／薄い混合気を使い分ける。',
      defaultValue: 'stoich',
      options: [
        { value: 'lean', label: '薄い（リーン）' },
        { value: 'stoich', label: '理論空燃比（14.7:1）' },
        { value: 'rich', label: '濃い（リッチ）' },
      ],
    },
    {
      key: 'feedbackOn',
      kind: 'toggle',
      label: 'O2センサ・フィードバック',
      description:
        'O2センサの信号で噴射量を補正するフィードバック制御。冷間始動などセンサが十分に温まっていないときは開ループ制御になる。',
      defaultValue: true,
    },
  ],
  hotspots: [
    {
      id: 'efi-ecu',
      labelJa: 'エンジン制御ユニット',
      labelZh: 'ECU（发动机控制单元）',
      labelEn: 'ECU',
      description:
        '各種センサの情報から噴射量と噴射時期を決めるコンピュータ。O2センサの信号で噴射量を補正（フィードバック制御）し、センサや配線の故障時はフェイルセーフ制御に切り替える。',
      position: [1.5, 1.8, -1.6],
      followPart: true,
    },
    {
      id: 'efi-airflow',
      labelJa: 'エアフロ・メータ',
      labelZh: '空气流量计',
      labelEn: 'air flow meter',
      description: '吸気の流れの量を直接測るセンサ。ECU は吸入空気量をもとに噴射量を計算する。',
      position: [-1.87, 1.4, 0],
      followPart: true,
    },
    {
      id: 'efi-throttle',
      labelJa: 'スロットル・バルブ',
      labelZh: '节气门',
      labelEn: 'throttle valve',
      description: '開度をスロットル・ポジション・センサが測り、ECU に伝える。開度が大きいほど多くの空気が吸い込まれる。',
      position: [-0.7, 1.1, 0],
      followPart: true,
    },
    {
      id: 'efi-injector',
      labelJa: 'インジェクタ',
      labelZh: '喷油器',
      labelEn: 'injector',
      description: '電磁弁式の噴射弁。フューエル・レールから送られたガソリンを吸気ポートへ噴射する。',
      position: [0.05, 1.62, 0],
      followPart: true,
    },
    {
      id: 'efi-rail',
      labelJa: 'フューエル・レール',
      labelZh: '燃油导轨（分配管）',
      labelEn: 'fuel rail',
      description: '燃料フィルタを通ったガソリンを各気筒のインジェクタへ分配する。',
      position: [0.3, 1.68, 0],
      followPart: true,
    },
    {
      id: 'efi-regulator',
      labelJa: '圧力レギュレータ',
      labelZh: '压力调节器',
      labelEn: 'pressure regulator',
      description: 'フューエル・レールに付いており、インジェクタの噴射圧力をほぼ一定に保つ。',
      position: [0.86, 1.58, 0],
      followPart: true,
    },
    {
      id: 'efi-o2',
      labelJa: 'O2センサ',
      labelZh: '氧传感器',
      labelEn: 'O2 sensor',
      description: '排気が理論空燃比より濃いか薄いかを知らせる信号を出し、ECU はその信号を見て噴射量を補正する（フィードバック制御）。',
      position: [1.2, 0.72, 0],
      followPart: true,
    },
    {
      id: 'efi-catalyst',
      labelJa: '三元触媒',
      labelZh: '三元催化器',
      labelEn: 'three-way catalyst',
      description: '排ガスを浄化する装置。理論空燃比の近くで最も効率よく働く。',
      position: [1.66, 0.62, 0],
      followPart: true,
    },
  ],
  steps: [
    {
      id: 'step-overview',
      label: '全体を見る',
      captionZh:
        '先看整体：油箱→滤清器→燃油导轨（带压力调节器）→各缸喷油器。ECU 根据各种传感器信息决定喷油量和喷油时刻。',
      captionJa: '全体を見る：燃料タンク → フィルタ → フューエル・レール → インジェクタ。ECU がセンサ情報から噴射量と噴射時期を決める。',
      presetId: 'overview',
      params: { throttle: 35, afrMode: 'stoich', feedbackOn: true },
      highlight: ['efi-rail', 'efi-injector', 'efi-ecu'],
    },
    {
      id: 'step-throttle',
      label: 'スロットルを開く',
      captionZh:
        '开大节气门：空气流量计测得吸入空气量增加，ECU 主要根据吸入空气量增加喷油量（观察喷雾、信号粒子与 ECU 指示灯）。',
      captionJa: 'スロットルを開くと吸入空気量が増え、エアフロ・メータがそれを測り、ECU が噴射量を増やす。',
      presetId: 'intake',
      params: { throttle: 75, afrMode: 'stoich', feedbackOn: true },
      highlight: ['efi-throttle', 'efi-airflow'],
    },
    {
      id: 'step-lean',
      label: '薄い混合気とフィードバック',
      captionZh:
        '把混合气变稀：O2 传感器告知排气比理论空燃比稀，ECU 修正喷油量使其接近理论空燃比（约 14.7:1）；三元催化器在理论空燃比附近净化效率最高。',
      captionJa: '薄い混合気にすると、O2センサが理論空燃比より薄いことを知らせ、ECU が噴射量を補正する。三元触媒は理論空燃比の近くで効率よく浄化できる。',
      presetId: 'exhaust',
      params: { throttle: 35, afrMode: 'lean', feedbackOn: true },
      highlight: ['efi-o2', 'efi-catalyst', 'efi-ecu'],
    },
    {
      id: 'step-rich',
      label: '濃い混合気と噴射圧',
      captionZh:
        '大负荷时使用较浓的混合气；燃油导轨上的压力调节器使喷油器的喷油压力基本保持一定。',
      captionJa: '高出力時は濃い混合気にする。圧力レギュレータがインジェクタの噴射圧力をほぼ一定に保つ。',
      presetId: 'injector',
      params: { throttle: 65, afrMode: 'rich', feedbackOn: true },
      highlight: ['efi-regulator', 'efi-injector'],
    },
    {
      id: 'step-openloop',
      label: '開ループ制御',
      captionZh:
        '关闭 O2 传感器反馈：冷起动等传感器尚未充分升温时，采用不进行反馈的开环控制。',
      captionJa: '冷間始動などセンサが十分に温まっていないときは、フィードバックを行わない開ループ制御になる。',
      presetId: 'overview',
      params: { throttle: 35, afrMode: 'stoich', feedbackOn: false },
      highlight: ['efi-ecu'],
    },
  ],

  build(ctx): SceneInstance {
    void ctx;
    const mats = createMaterials();
    const root = new THREE.Group();
    root.name = 'fuel-02-root';

    root.add(createPlatform({ width: 6.2, depth: 3.6 }));
    root.add(createBackWall({ width: 6.4, height: 2.9, position: [0, 1.45, -1.82] }));

    /* ---------------- 吸気系：エア・クリーナ → エアフロ・メータ → スロットル ---------------- */
    const cleaner = createAirCleaner({ body: mats.plastic, lid: mats.steelDark });
    cleaner.position.set(-2.4, 1.05, 0);
    root.add(cleaner);
    root.add(createBoxMesh([0.3, 0.79, 0.3], mats.steelDark, { position: [-2.4, 0.395, 0], name: 'cleaner-stand' }));

    const meter = createAirFlowMeter({ shell: mats.glass, metal: mats.steel, flap: mats.aluminum });
    meter.group.position.set(-1.87, 1.05, 0);
    setPartId(meter.group, 'efi-airflow');
    root.add(meter.group);

    root.add(
      createCylinderMesh(0.14, 0.14, 0.8, mats.steelDark, {
        position: [-1.29, 1.05, 0],
        rotation: [0, 0, Math.PI / 2],
        radialSegments: 16,
        name: 'intake-duct',
      }),
    );

    const tb = createThrottleBody({ barrel: mats.cutaway, metal: mats.steel, plate: mats.chrome });
    const throttleWrap = new THREE.Group();
    throttleWrap.name = 'throttle-wrap';
    throttleWrap.position.set(-0.7, 1.05, 0);
    throttleWrap.add(tb.group);
    const tps = createSensorNode({ body: mats.steel, color: 0x58c4dc, radius: 0.06, height: 0.12 });
    tps.group.position.set(0, 0.24, 0.14);
    throttleWrap.add(tps.group);
    setPartId(throttleWrap, 'efi-throttle');
    root.add(throttleWrap);

    root.add(
      createCylinderMesh(0.15, 0.15, 0.32, mats.aluminum, {
        position: [-0.355, 1.05, 0],
        rotation: [0, 0, Math.PI / 2],
        radialSegments: 16,
        name: 'intake-manifold',
      }),
    );

    /* ---------------- シリンダ・ヘッド（ガラス剖面）+ クランクケース ---------------- */
    root.add(createBoxMesh([1.0, 1.1, 0.72], mats.glass, { position: [0.3, 0.72, 0], name: 'cylinder-head' }));
    root.add(createBoxMesh([1.04, 0.17, 0.76], mats.steelDark, { position: [0.3, 0.085, 0], name: 'crankcase' }));

    // 吸気バルブ（クランク角に合わせて開閉）
    const valveA = createValve({ metal: mats.chrome });
    valveA.position.set(0.05, 0.95, 0);
    root.add(valveA);
    const valveB = createValve({ metal: mats.chrome });
    valveB.position.set(0.55, 0.95, 0);
    root.add(valveB);

    // クランク角センサ用の回転ホイール
    const crankWheel = new THREE.Group();
    crankWheel.name = 'crank-wheel';
    crankWheel.position.set(0.3, 0.12, 0.44);
    crankWheel.add(
      createCylinderMesh(0.15, 0.15, 0.05, mats.steel, {
        rotation: [Math.PI / 2, 0, 0],
        radialSegments: 18,
        name: 'disc',
      }),
    );
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      crankWheel.add(
        createBoxMesh([0.05, 0.05, 0.05], mats.steelDark, {
          position: [Math.cos(a) * 0.16, Math.sin(a) * 0.16, 0],
          name: 'tooth',
        }),
      );
    }
    root.add(crankWheel);

    const crankSensor = createSensorNode({ body: mats.steelDark, color: 0x58c4dc, radius: 0.05, height: 0.12 });
    crankSensor.group.position.set(0.56, 0.14, 0.44);
    root.add(crankSensor.group);

    const tempSensor = createSensorNode({ body: mats.steelDark, color: 0x58c4dc, radius: 0.05, height: 0.12 });
    tempSensor.group.position.set(0.68, 1.27, 0.22);
    root.add(tempSensor.group);

    /* ---------------- フューエル・レール + インジェクタ ---------------- */
    const rail = createFuelRail({ metal: mats.steel, length: 0.9, radius: 0.065 });
    rail.position.set(0.3, 1.66, 0);
    setPartId(rail, 'efi-rail');
    root.add(rail);

    const regulator = createRegulator({ body: mats.chrome, cap: mats.steelDark });
    regulator.position.set(0.86, 1.56, 0);
    setPartId(regulator, 'efi-regulator');
    root.add(regulator);

    const injectorA = createInjector({ body: mats.steel, metal: mats.chrome, accent: mats.plastic });
    injectorA.group.position.set(0.05, 1.6, 0);
    setPartId(injectorA.group, 'efi-injector');
    root.add(injectorA.group);
    const injectorB = createInjector({ body: mats.steel, metal: mats.chrome, accent: mats.plastic });
    injectorB.group.position.set(0.55, 1.6, 0);
    setPartId(injectorB.group, 'efi-injector');
    root.add(injectorB.group);

    const sprayMat = createGlowMaterial(PALETTE.fuel, 1.1, { opacity: 0.25, transparent: true });
    const sprayA = createSprayCone({ material: sprayMat, length: 0.32, radius: 0.12 });
    sprayA.position.set(0.05, 1.11, 0);
    setPartId(sprayA, 'efi-injector');
    root.add(sprayA);
    const sprayB = createSprayCone({ material: sprayMat, length: 0.32, radius: 0.12 });
    sprayB.position.set(0.55, 1.11, 0);
    setPartId(sprayB, 'efi-injector');
    root.add(sprayB);

    /* ---------------- 排気：エキゾースト・パイプ → O2 センサ → 三元触媒 ---------------- */
    root.add(
      createCylinderMesh(0.1, 0.1, 0.52, mats.steelDark, {
        position: [1.05, 0.45, 0],
        rotation: [0, 0, Math.PI / 2],
        radialSegments: 14,
        name: 'exhaust-pipe',
      }),
    );
    root.add(createBoxMesh([0.1, 0.35, 0.1], mats.steelDark, { position: [1.05, 0.175, 0], name: 'pipe-stand' }));

    const o2 = createSensorNode({ body: mats.steelDark, color: 0x58c4dc, radius: 0.055, height: 0.14 });
    o2.group.position.set(1.2, 0.55, 0);
    setPartId(o2.group, 'efi-o2');
    root.add(o2.group);

    const catalyst = createCatalyst({ body: mats.castIron, metal: mats.steelDark, radius: 0.17, length: 0.55 });
    catalyst.position.set(1.66, 0.45, 0);
    setPartId(catalyst, 'efi-catalyst');
    root.add(catalyst);
    root.add(createBoxMesh([0.14, 0.28, 0.14], mats.steelDark, { position: [1.66, 0.14, 0], name: 'cat-stand' }));
    root.add(
      createCylinderMesh(0.08, 0.08, 0.5, mats.steelDark, {
        position: [2.28, 0.45, 0],
        rotation: [0, 0, Math.PI / 2],
        radialSegments: 12,
        name: 'tail-pipe',
      }),
    );

    /* ---------------- 燃料タンク → フィルタ → レール ---------------- */
    const tank = createFuelTank({
      width: 0.7,
      height: 0.45,
      depth: 0.45,
      shell: mats.glass,
      frame: mats.steelDark,
      liquid: mats.fuel,
      level: 0.7,
    });
    tank.group.position.set(-2.4, 0.02, 1.15);
    root.add(tank.group);

    const filter = createInlineFilter({
      shell: mats.glass,
      metal: mats.steel,
      element: mats.aluminum,
      radius: 0.11,
      length: 0.36,
    });
    filter.group.position.set(-1.5, 0.35, 1.15);
    root.add(filter.group);
    root.add(createBoxMesh([0.1, 0.24, 0.1], mats.steelDark, { position: [-1.5, 0.12, 1.15], name: 'filter-stand' }));

    const fuelPipe = createPipe({
      points: FUEL_PATH,
      radius: 0.032,
      material: mats.steelDark,
      tubularSegments: 48,
      radialSegments: 6,
      name: 'fuel-line',
    });
    root.add(fuelPipe.group);

    /* ---------------- ECU ---------------- */
    const ecu = createEcuBox({ body: mats.darkMetal, trim: mats.aluminum, colors: [0x58c4dc, 0xf5a524, 0x4ade80] });
    ecu.group.position.set(1.5, 1.5, -1.66);
    setPartId(ecu.group, 'efi-ecu');
    root.add(ecu.group);

    /* ---------------- 信号・制御・燃料・噴射の粒子 ---------------- */
    const signalFlow = createFlow({
      paths: SIGNAL_PATHS,
      color: 0x58c4dc,
      count: 6,
      size: 0.05,
      speed: 0.16,
    });
    root.add(signalFlow.group);

    const feedbackFlow = createFlow({
      paths: [FEEDBACK_PATH],
      color: 0x58c4dc,
      count: 6,
      size: 0.055,
      speed: 0.2,
      tube: true,
      tubeRadius: 0.014,
    });
    root.add(feedbackFlow.group);

    const controlFlow = createFlow({
      paths: CONTROL_PATHS,
      color: 0xf5a524,
      count: 6,
      size: 0.055,
      speed: 0.22,
    });
    root.add(controlFlow.group);

    const fuelFlow = createFlow({
      paths: [FUEL_PATH],
      color: PALETTE.fuel,
      count: 12,
      size: 0.055,
      speed: 0.22,
    });
    root.add(fuelFlow.group);

    const sprayFlow = createFlow({
      paths: SPRAY_PATHS,
      color: PALETTE.fuel,
      count: 6,
      size: 0.045,
      speed: 0.2,
    });
    root.add(sprayFlow.group);

    /* ---------------- 計器 / 説明板 ---------------- */
    const gauge = createGauge({
      title: '噴射量',
      unit: '%',
      min: 0,
      max: 100,
      value: 0,
      mode: 'bar',
      ranges: [
        { to: 30, color: '#58c4dc' },
        { to: 70, color: '#f5a524' },
        { to: 100, color: '#4ade80' },
      ],
      width: 0.95,
      position: [-2.15, 2.05, -1.71],
    });
    root.add(gauge.group);

    const plate = createPlate({
      title: 'EFI の制御',
      lines: plateLines('stoich', true),
      width: 1.7,
      lamp: 'green',
      position: [-0.45, 2.05, -1.71],
    });
    root.add(plate.group);

    /* ---------------- フレーム更新 ---------------- */
    let crankPhase = 0;
    let lastKey = '';

    const update = (dt: number, elapsed: number, params: SceneParams): void => {
      const throttle = CLAMP(Number(params.throttle ?? 35) / 100, 0, 1);
      const mode = String(params.afrMode ?? 'stoich');
      const feedback = params.feedbackOn !== false;

      const fuelFactor = mode === 'rich' ? 1.25 : mode === 'lean' ? 0.8 : 1;
      const air = 0.2 + throttle * 0.8;
      const injection = CLAMP(air * fuelFactor, 0, 1.3);
      const deviation = mode === 'stoich' ? 0 : mode === 'lean' ? -1 : 1;
      const correcting = feedback && deviation !== 0;

      // スロットル・バルブとエアフロのフラップ
      tb.plate.rotation.y = throttle * Math.PI * 0.42;
      meter.flap.rotation.y = 0.2 + air * 0.85;

      // クランク角（回転数に相当）と吸気バルブの開閉
      crankPhase += dt * (4 + throttle * 14);
      crankWheel.rotation.z = crankPhase;
      const lift = 0.03 + 0.04 * (0.5 + 0.5 * Math.sin(crankPhase * 2));
      valveA.position.y = 0.95 - lift;
      valveB.position.y = 0.95 - lift;

      // 噴射ミスト（噴射量に応じて大きさと濃さが変わる）
      const sxz = 0.55 + injection * 0.65;
      const sy = 0.7 + injection * 0.45;
      sprayA.scale.set(sxz, sy, sxz);
      sprayB.scale.set(sxz, sy, sxz);
      const mistOpacity = 0.1 + injection * 0.3;
      forEachMaterial(sprayA, (m) => {
        (m as THREE.MeshStandardMaterial).opacity = mistOpacity;
      });
      forEachMaterial(sprayB, (m) => {
        (m as THREE.MeshStandardMaterial).opacity = mistOpacity;
      });

      // 粒子
      fuelFlow.update(elapsed, 0.3 + injection * 0.5);
      sprayFlow.update(elapsed, 0.25 + injection * 0.7);
      signalFlow.update(elapsed, 0.5 + throttle * 1.2);
      controlFlow.update(elapsed, 0.4 + injection * 0.8);
      feedbackFlow.setVisible(feedback);
      if (feedback) feedbackFlow.update(elapsed, 1);

      // センサ LED（周期的に点滅）
      meter.setOn(Math.sin(elapsed * 6) > 0);
      tps.setOn(Math.sin(elapsed * 6 + 1.2) > 0);
      tempSensor.setOn(Math.sin(elapsed * 6 + 2.4) > 0);
      crankSensor.setOn(Math.sin(crankPhase * 3) > 0);
      o2.setOn(feedback && Math.sin(elapsed * 8) > -0.3);

      // ECU の LED：電源 / 噴射パルス / フィードバック補正
      ecu.setLed(0, true);
      ecu.setLed(1, Math.sin(elapsed * (4 + injection * 10)) > 0);
      ecu.setLed(2, correcting && Math.sin(elapsed * 5) > -0.2);

      gauge.update(CLAMP(injection / 1.25, 0, 1) * 100);

      // 説明板（状態が変わったときだけ描き直す）
      const key = `${mode}/${feedback ? 1 : 0}`;
      if (key !== lastKey) {
        lastKey = key;
        plate.setText('EFI の制御', plateLines(mode, feedback));
        plate.setLamp(correcting ? 'cyan' : mode === 'stoich' ? 'green' : 'amber');
      }
    };

    update(0, 0, {});

    return {
      root,
      update,
      dispose(): void {
        signalFlow.dispose();
        feedbackFlow.dispose();
        controlFlow.dispose();
        fuelFlow.dispose();
        sprayFlow.dispose();
        gauge.dispose();
        plate.dispose();
        disposeMaterials(mats);
        disposeObject(root);
      },
    };
  },
});

export default scene;
