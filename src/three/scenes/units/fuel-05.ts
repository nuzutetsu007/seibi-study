/**
 * fuel-05 エンジン性能と点火・燃焼
 *
 * 3D 只复述 ch02-fuel fuel-05 正文已有结论：
 *  - ガソリン・エンジンはスパーク・プラグの火花で点火し、上死点前に点火する（点火時期）
 *  - 点火が早すぎると圧力が急に高くなってノッキング、遅すぎると出力が下がり排気温度が上がる
 *  - ノッキングは残った混合気の一部が異常に早く燃える現象（早すぎる点火 / 高い圧縮比 / 低オクタン価）
 *  - 出力はトルクと回転数の積におよそ比例する
 *  - 直列4気筒の点火順序は 1-3-4-2 など
 */
import {
  PALETTE,
  createGauge,
  createGlowMaterial,
  createMaterials,
  createPlate,
  createTorusMesh,
  defineScene,
  disposeMaterials,
  disposeObject,
  lerp,
  loadScultaModel,
  type SceneDefinition,
  type SceneInstance,
  type SceneParams,
} from '../../kit';
import { clamp, clamp01, createFlash, num, type FlashHandle } from './fuel-b';

/** 直列4気筒の点火順序 1-3-4-2 → 各気筒（左から 1,2,3,4）の着火位相 */
const FIRE_OFFSET = [0, 0.75, 0.25, 0.5];
const KNOCK_COLOR = 0xff3b1f;

const scene: SceneDefinition = defineScene({
  id: 'fuel-05',
  titleJa: 'エンジン性能と点火・燃焼',
  titleZh: '发动机性能与点火燃烧',
  camera: { position: [3.9, 3.0, 5.3], target: [0.05, 1.05, -0.35], fov: 45 },
  presets: [
    { id: 'overview', label: '全体（直列4気筒）', position: [3.9, 3.0, 5.3], target: [0.05, 1.05, -0.35] },
    { id: 'chamber', label: '1番気筒の燃焼室', position: [0.95, 1.8, 1.35], target: [-0.65, 1.08, -0.35] },
    { id: 'instruments', label: '計器（点火時期・トルク・出力）', position: [0.7, 2.1, 1.7], target: [0.2, 1.68, -1.25] },
    { id: 'crank', label: 'クランクプーリと計器', position: [-2.2, 2.05, 2.3], target: [-0.4, 1.2, -0.6] },
  ],
  params: [
    {
      key: 'rpm',
      kind: 'slider',
      label: '回転数',
      description: '出力はトルクと回転数の積におよそ比例する。点火の周期も速くなる。',
      defaultValue: 2000,
      min: 800,
      max: 6000,
      step: 100,
      unit: 'rpm',
    },
    {
      key: 'ignitionTiming',
      kind: 'slider',
      label: '点火時期（進角）',
      description:
        'ピストンが上死点に来る前に点火する進んだ角度。早すぎると燃焼室内の圧力が急に高くなってノッキングが起きやすく、遅すぎると出力が下がり、排気温度が上がってエンジンを傷めることがある。',
      defaultValue: 10,
      min: 0,
      max: 30,
      step: 1,
      unit: '°',
    },
    {
      key: 'octane',
      kind: 'slider',
      label: 'オクタン価',
      description: '低オクタン価の燃料を使うとノッキングが起きやすくなる。',
      defaultValue: 98,
      min: 90,
      max: 100,
      step: 1,
    },
    {
      key: 'compressionRatio',
      kind: 'slider',
      label: '圧縮比',
      description:
        '（燃焼室容積＋排気量）÷ 燃焼室容積。高くすると熱効率が上がるが、高すぎるとノッキングが起きやすくなる。',
      defaultValue: 10,
      min: 8,
      max: 12,
      step: 0.5,
    },
  ],
  hotspots: [
    {
      id: 'f05-plug',
      labelJa: 'スパーク・プラグ',
      labelZh: '火花塞',
      description:
        'ガソリン・エンジンでは、スパーク・プラグの火花で混合気に点火する。熱価があり、高熱価のプラグは先端の熱を逃がしやすい（冷えやすい）ので高速・高負荷向き、低熱価は熱を逃がしにくい（熱くなりやすい）ので低速・低負荷向き。熱価が合わないと、過熱したり、くすぶってカーボンが付いたりする。',
      position: [-0.65, 1.48, -0.35],
    },
    {
      id: 'f05-chamber',
      labelJa: '燃焼室（圧縮比）',
      labelZh: '燃烧室（压缩比）',
      description:
        '圧縮比は（燃焼室容積＋排気量）÷ 燃焼室容積で表され、高くすると熱効率が上がるが、高すぎるとノッキングが起きやすくなる。ガソリン・エンジンの熱効率はおよそ 20〜30% 台。',
      position: [-0.65, 1.1, 0.06],
    },
    {
      id: 'f05-timing',
      labelJa: '点火時期',
      labelZh: '点火时刻',
      description:
        '燃焼が広がるには少し時間がかかるので、ピストンが上死点に来る前に点火するのが普通。この進んだ角度を点火時期といい、回転数や負荷に応じて ECU が調整する。点火が早すぎると圧力が急に高くなってノッキングが起きやすく、遅すぎると出力が下がり、排気温度が上がってエンジンを傷めることがある。',
      position: [0.55, 1.98, -1.25],
    },
    {
      id: 'f05-knock',
      labelJa: 'ノッキング',
      labelZh: '爆震（敲缸）',
      description:
        '火花で点火した後に残った混合気の一部が異常に早く燃えて、高い圧力の波が金属的な音を出してエンジンを振動させる現象。点火時期が早すぎる場合や、圧縮比が高い場合、低オクタン価の燃料を使った場合、カーボンが付着した場合などに起きやすくなる。',
      position: [-0.28, 0.95, -0.35],
    },
    {
      id: 'f05-order',
      labelJa: '点火順序（1-3-4-2）',
      labelZh: '点火顺序（1-3-4-2）',
      description:
        '多気筒エンジンでは、各気筒に順番に点火する点火順序が決まっている。たとえば直列4気筒では 1-3-4-2 などの順序があり、クランクシャフトやカムシャフトの配置に合わせて振動を少なくしている。点火順序はエンジンの形式により違うので、整備ではマークやタイミングを確認することが大切。',
      position: [1.85, 2.02, -1.25],
    },
    {
      id: 'f05-crank',
      labelJa: 'トルクと出力',
      labelZh: '扭矩与功率',
      description:
        'トルクは軸を回す力の大きさ（N·m など）、出力は単位時間あたりにする仕事の量（kW や PS など）。出力は、トルクと回転数の積におよそ比例する。回転数に関係なく性能を比べる指標として、平均有効圧力（正味平均有効圧力）が使われる。',
      position: [-1.09, 0.84, -0.2],
    },
  ],
  steps: [
    {
      id: 'f05-step-ignition',
      label: '火花で点火し燃焼が広がる',
      captionZh:
        '汽油机由火花塞火花点燃混合气。火焰传播需要一点时间，所以通常在活塞到达上止点之前点火（点火提前角）。',
      captionJa:
        'スパーク・プラグの火花で混合気に点火する。燃焼が広がるには少し時間がかかるので、ピストンが上死点に来る前に点火するのが普通。',
      presetId: 'chamber',
      params: { rpm: 2000, ignitionTiming: 10, octane: 98, compressionRatio: 10 },
      highlight: ['f05-plug', 'f05-chamber'],
    },
    {
      id: 'f05-step-order',
      label: '点火順序 1-3-4-2',
      captionZh:
        '直列四缸的点火顺序常见 1-3-4-2，配合曲轴、凸轮轴布置以减小振动；不同发动机形式点火顺序不同，维修时要确认标记和正时。',
      captionJa:
        '直列4気筒では 1-3-4-2 などの点火順序があり、クランクシャフトやカムシャフトの配置に合わせて振動を少なくしている。',
      presetId: 'overview',
      params: { rpm: 1000, ignitionTiming: 10, octane: 98, compressionRatio: 10 },
      highlight: ['f05-order'],
    },
    {
      id: 'f05-step-performance',
      label: 'トルクと出力',
      captionZh:
        '功率大致与扭矩和转速的乘积成正比（出力 ≈ トルク × 回転数）。把转速调高，出力表和トルク表随之变化。',
      captionJa: 'トルクは軸を回す力の大きさ、出力は単位時間あたりの仕事の量。出力はトルクと回転数の積におよそ比例する。',
      presetId: 'crank',
      params: { rpm: 3600, ignitionTiming: 10, octane: 98, compressionRatio: 10 },
      highlight: ['f05-crank'],
    },
    {
      id: 'f05-step-knock',
      label: '点火が早すぎる → ノッキング',
      captionZh:
        '点火过早使燃烧室压力急剧升高。火花点火后剩余混合气的一部分异常提前燃烧，产生高压压力波，发出金属敲击声并使发动机振动（爆震）。压缩比过高、使用低辛烷值燃料也容易发生。',
      captionJa:
        '点火が早すぎると燃焼室内の圧力が急に高くなってノッキングが起きやすくなる。残った混合気の一部が異常に早く燃えて、高い圧力の波が金属的な音を出してエンジンを振動させる。',
      presetId: 'chamber',
      params: { ignitionTiming: 26, compressionRatio: 11, octane: 92, rpm: 2000 },
      highlight: ['f05-knock'],
    },
    {
      id: 'f05-step-late',
      label: '点火が遅すぎると',
      captionZh: '点火过晚则输出下降、排气温度升高，可能损伤发动机。',
      captionJa: '遅すぎると出力が下がり、排気温度が上がってエンジンを傷めることがある。',
      presetId: 'instruments',
      params: { ignitionTiming: 0, compressionRatio: 10, octane: 98, rpm: 3000 },
      highlight: ['f05-timing', 'f05-crank'],
    },
    {
      id: 'f05-step-heat-range',
      label: 'スパーク・プラグの熱価',
      captionZh:
        '火花塞有热值：高热值火花塞容易散出尖端热量（较冷），适合高速大负荷；低热值不易散热（较热），适合低速低负荷。热值不匹配时可能过热或积碳发闷。',
      captionJa:
        '高熱価のプラグは先端の熱を逃がしやすい（冷えやすい）ので高速・高負荷向き、低熱価は熱を逃がしにくいので低速・低負荷向き。',
      presetId: 'chamber',
      params: { ignitionTiming: 10, compressionRatio: 10, octane: 98, rpm: 2000 },
      highlight: ['f05-plug'],
    },
  ],

  async build(ctx): Promise<SceneInstance> {
    const mats = createMaterials();

    /* ---------------- Sculta モデル：直列4気筒ブロック + スパーク・プラグ ---------------- */
    const ENGINE_X = 0.1;
    const ENGINE_Y = 0.42;
    const ENGINE_Z = -0.35;

    const model = await loadScultaModel('fuel-05', {
      mats,
      rootName: 'fuel-05-root',
      bindings: {
        f05_engine: { partId: 'f05-chamber', pivot: [ENGINE_X, ENGINE_Y, ENGINE_Z] },
        crank_pulley: { partId: 'f05-crank', pivot: [-1.09, 0.541, ENGINE_Z] },
        piston_0: { partId: 'f05-chamber', pivot: [-0.65, 0.83, ENGINE_Z] },
        piston_1: { partId: 'f05-chamber', pivot: [-0.15, 0.83, ENGINE_Z] },
        piston_2: { partId: 'f05-chamber', pivot: [0.35, 0.83, ENGINE_Z] },
        piston_3: { partId: 'f05-chamber', pivot: [0.85, 0.83, ENGINE_Z] },
      },
      hotspots: ctx.hotspots,
    });
    const root = model.root;

    const engineGroup = model.find('f05_engine');
    const pistons = [model.find('piston_0'), model.find('piston_1'), model.find('piston_2'), model.find('piston_3')];
    const CYL_X = [-0.65, -0.15, 0.35, 0.85];
    const CYL_BASE_Y = ENGINE_Y + 0.22; // 曲轴箱上面 = シリンダ基準高さ
    const CYL_HEIGHT = 0.5;
    const CYL_CLEARANCE = 0.09;
    const CYL_STROKE = 0.16;
    const PISTON_H = 0.12;
    const HEAD_TOP_Y = ENGINE_Y + 0.78; // 缸盖顶面
    const PLUG_TIP_Y = -0.128;

    /* ---------------- スパーク・フレーム（動的発光 → three.js） ---------------- */
    const sparks: FlashHandle[] = [];
    const flames: FlashHandle[] = [];
    for (let i = 0; i < CYL_X.length; i += 1) {
      const x = CYL_X[i];
      const spark = createFlash({
        color: PALETTE.spark,
        intensity: 2.4,
        radius: 0.062,
        opacity: 0.95,
        position: [x, HEAD_TOP_Y + PLUG_TIP_Y, ENGINE_Z],
        segments: 10,
        name: `f05-spark-${i}`,
      });
      root.add(spark.mesh);
      sparks.push(spark);

      const flame = createFlash({
        color: PALETTE.hot,
        radius: 0.2 * 0.62,
        intensity: 1.25,
        opacity: 0.9,
        name: `f05-flame-${i}`,
      });
      flame.mesh.position.set(x, CYL_BASE_Y + 0.3, ENGINE_Z);
      root.add(flame.mesh);
      flames.push(flame);
    }

    /* ---------------- ノッキングの圧力波リング ---------------- */
    const knockRingMat = createGlowMaterial(0xff4d4d, 1.5, { opacity: 0.85, transparent: true });
    const knockRing = createTorusMesh(0.31, 0.022, knockRingMat, {
      radialSegments: 8,
      tubularSegments: 28,
      rotation: [Math.PI / 2, 0, 0],
      position: [CYL_X[0], 1.09, ENGINE_Z],
      name: 'f05-knock-ring',
    });
    knockRing.visible = false;
    root.add(knockRing);

    /* ---------------- 計器 / 説明板 ---------------- */
    const torqueGauge = createGauge({
      title: 'トルク',
      unit: 'N·m',
      min: 0,
      max: 200,
      value: 140,
      mode: 'dial',
      ranges: [
        { to: 60, color: '#58c4dc' },
        { to: 160, color: '#4ade80' },
        { to: 200, color: '#f5a524' },
      ],
      width: 0.8,
      position: [-1.55, 1.62, -1.25],
    });
    root.add(torqueGauge.group);

    const powerGauge = createGauge({
      title: '出力',
      unit: 'kW',
      min: 0,
      max: 120,
      value: 50,
      mode: 'dial',
      ranges: [
        { to: 40, color: '#58c4dc' },
        { to: 90, color: '#4ade80' },
        { to: 120, color: '#f5a524' },
      ],
      width: 0.8,
      position: [-0.65, 1.62, -1.25],
    });
    root.add(powerGauge.group);

    const timingGauge = createGauge({
      title: '点火時期',
      unit: '°',
      min: 0,
      max: 30,
      value: 10,
      mode: 'dial',
      ranges: [
        { to: 15, color: '#4ade80' },
        { to: 22, color: '#f5a524' },
        { to: 30, color: '#ff4d4d' },
      ],
      width: 0.85,
      position: [0.55, 1.62, -1.25],
    });
    root.add(timingGauge.group);

    const plate = createPlate({
      title: '点火・燃焼',
      lines: ['点火順序：1 → 3 → 4 → 2（直列4気筒の例）', '点火時期は回転数や負荷に応じて ECU が調整する'],
      width: 1.5,
      lamp: 'green',
      position: [1.85, 1.66, -1.25],
    });
    root.add(plate.group);

    /* ---------------- 帧更新 ---------------- */
    let cycle = 0;
    let lastState = '';

    const update = (dt: number, elapsed: number, params: SceneParams): void => {
      const rpm = clamp(num(params, 'rpm', 2000), 0, 6000);
      const timing = clamp(num(params, 'ignitionTiming', 10), 0, 30);
      const octane = clamp(num(params, 'octane', 98), 90, 100);
      const cr = clamp(num(params, 'compressionRatio', 10), 8, 12);

      // ノッキングの起こりやすさ：点火時期が早すぎる / 圧縮比が高い / 低オクタン価
      const risk =
        clamp01((timing - 15) / 10) * 0.55 +
        clamp01((cr - 11) / 1.2) * 0.25 +
        clamp01((96 - octane) / 6) * 0.45;
      const knock = clamp01((risk - 0.32) / 0.45);

      const step = clamp(dt, 0, 0.1);
      cycle = (cycle + step * (0.28 + (rpm / 6000) * 0.9)) % 1;
      const advance = timing / 720; // 進角（1 cycle = 720°）

      // ノッキング振動（ブロックとピストンで同じ揺れを与える）
      const shakeX = knock * 0.006 * Math.sin(elapsed * 47);
      const shakeY = knock * 0.013 * Math.sin(elapsed * 58);

      for (let i = 0; i < pistons.length; i += 1) {
        let u = cycle - FIRE_OFFSET[i % FIRE_OFFSET.length];
        u -= Math.floor(u);
        // u = 0 が上死点（着火）→ 4 ストローク
        const strokeT = 0.5 + 0.5 * Math.cos(2 * Math.PI * u);
        const crownY = lerp(
          CYL_HEIGHT - CYL_CLEARANCE - CYL_STROKE,
          CYL_HEIGHT - CYL_CLEARANCE,
          clamp01(strokeT),
        );
        pistons[i].position.set(CYL_X[i] + shakeX, CYL_BASE_Y + crownY - PISTON_H / 2 + shakeY, ENGINE_Z);

        // 点火は上死点の advance 前に起きる → 点火からの経過
        let since = u + advance;
        since -= Math.floor(since);
        const sparkT = since < 0.05 ? 1 - since / 0.05 : 0;
        sparks[i].set(sparkT);

        // 燃焼の広がり（点火 → 膨張 → 消える）
        let flameT = 0;
        if (since < 0.3) {
          const grow = clamp01(since / 0.12);
          flameT = grow * (1 - clamp01((since - 0.12) / 0.18));
        }
        const flicker = 1 - knock * 0.55 * (0.5 + 0.5 * Math.sin(elapsed * 52 + i * 1.9));
        const burn = flameT * flicker;
        const flame = flames[i];
        flame.mesh.position.set(
          CYL_X[i] + (knock > 0.12 && flameT > 0.02 ? knock * 0.014 * Math.sin(elapsed * 62 + i * 2.1) : 0),
          CYL_BASE_Y + (crownY + CYL_HEIGHT) / 2,
          ENGINE_Z,
        );
        flame.set(burn);
        if (knock > 0.12 && flameT > 0.02) {
          flame.material.color.setHex(KNOCK_COLOR);
          flame.material.emissive.setHex(KNOCK_COLOR);
        } else {
          flame.material.color.setHex(PALETTE.hot);
          flame.material.emissive.setHex(PALETTE.hot);
        }
      }

      // ノッキングでエンジンが振動する
      engineGroup.position.set(ENGINE_X + shakeX, ENGINE_Y + shakeY, ENGINE_Z);
      engineGroup.rotation.z = knock * 0.008 * Math.sin(elapsed * 43);

      knockRing.visible = knock > 0.06;
      if (knockRing.visible) {
        knockRing.scale.setScalar(1 + 0.2 * knock * (0.5 + 0.5 * Math.sin(elapsed * 36)));
        knockRingMat.opacity = (0.35 + 0.55 * knock) * (0.55 + 0.45 * Math.abs(Math.sin(elapsed * 36)));
      }

      // トルク・出力（出力 ≈ トルク × 回転数）
      const tq = (rpm - 3600) / 2800;
      const baseTorque = Math.max(60, 165 * (1 - 0.42 * tq * tq));
      const crFactor = 0.92 + (cr - 8) * 0.04;
      const lateFactor = timing < 5 ? 0.6 + 0.08 * timing : 1;
      const torque = baseTorque * crFactor * lateFactor;
      const power = (torque * rpm * 2 * Math.PI) / 60 / 1000;
      torqueGauge.update(torque);
      powerGauge.update(power);
      timingGauge.update(timing);

      // 説明板
      let state = 'normal';
      if (knock > 0.12) state = 'knock';
      else if (timing < 5) state = 'late';
      if (state !== lastState) {
        lastState = state;
        if (state === 'knock') {
          plate.setText('ノッキング', [
            '火花で点火した後に残った混合気の一部が異常に早く燃えて',
            '高い圧力の波が金属的な音を出してエンジンを振動させる',
          ]);
          plate.setLamp('red');
        } else if (state === 'late') {
          plate.setText('点火が遅すぎると', [
            '出力が下がり、排気温度が上がって',
            'エンジンを傷めることがある',
          ]);
          plate.setLamp('amber');
        } else {
          plate.setText('点火・燃焼', [
            '点火順序：1 → 3 → 4 → 2（直列4気筒の例）',
            '点火時期は回転数や負荷に応じて ECU が調整する',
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
        for (const s of sparks) s.material.dispose();
        for (const f of flames) f.material.dispose();
        knockRingMat.dispose();
        torqueGauge.dispose();
        powerGauge.dispose();
        timingGauge.dispose();
        plate.dispose();
        disposeMaterials(mats);
        disposeObject(root);
      },
    };
  },
});

export default scene;
