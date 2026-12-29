/**
 * fuel-03 ジーゼル燃料噴射装置（共轨式柴油供给 / 喷射）
 *
 * 3D 只复述 ch02-fuel fuel-03 正文已有结论：
 *  軽油タンク → 燃料フィルタ（ごみ・水分を除去）→ 高圧ポンプ（噴射ポンプ）→ コモンレール（蓄圧管）
 *  → インジェクタ（噴射ノズル）→ シリンダ内へ霧状噴射 → 高圧縮空気で自然着火（圧縮着火）
 *  ECU がレール圧力とインジェクタを電子制御（噴射時期・噴射量・噴射圧力、多段噴射）。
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
import { bool, clamp, clamp01, createFlash, createSpray, num } from './fuel-b';

const scene: SceneDefinition = defineScene({
  id: 'fuel-03',
  titleJa: 'ジーゼル燃料噴射装置',
  titleZh: '柴油燃料喷射装置',
  camera: { position: [4.2, 3.0, 5.0], target: [0.1, 0.9, -0.2], fov: 45 },
  presets: [
    { id: 'overview', label: '全体（タンク→レール→ノズル）', position: [4.2, 3.0, 5.0], target: [0.1, 0.9, -0.2] },
    { id: 'rail', label: 'コモンレール付近', position: [1.7, 1.8, 2.3], target: [0.25, 1.1, -0.5] },
    { id: 'chamber', label: '燃焼室（圧縮着火）', position: [2.25, 1.8, 1.95], target: [1.55, 1.0, 0.1] },
  ],
  params: [
    {
      key: 'engineSpeed',
      kind: 'slider',
      label: 'エンジン回転数',
      description: 'プランジャと噴射の周期が変わる。噴射ポンプのガバナは回転数に応じて噴射量を調整する。',
      defaultValue: 1600,
      min: 600,
      max: 4000,
      step: 100,
      unit: 'rpm',
    },
    {
      key: 'injection',
      kind: 'slider',
      label: '噴射量',
      description: 'ECU がインジェクタへ指令する噴射量（0–100%）。噴霧の量とレール圧力の表示が変わる。',
      defaultValue: 60,
      min: 0,
      max: 100,
      step: 5,
      unit: '%',
    },
    {
      key: 'injectionTiming',
      kind: 'slider',
      label: '噴射時期',
      description:
        '0 = 適正。＋（早め）にすると燃焼室内の圧力が急に上がってディーゼル・ノック（ノッキング）という音が出やすくなる。－（遅れ）にすると出力が下がり、黒煙や燃費悪化の原因になる。',
      defaultValue: 0,
      min: -8,
      max: 8,
      step: 1,
    },
    {
      key: 'multiStage',
      kind: 'toggle',
      label: '多段噴射',
      description: '1回の燃焼で数回に分けて噴射する。排出ガスの削減、燃費向上、騒音低減に役立つ。',
      defaultValue: false,
    },
  ],
  hotspots: [
    {
      id: 'f03-supply',
      labelJa: '軽油タンク・燃料フィルタ',
      labelZh: '柴油箱・燃油滤清器',
      description:
        '燃料は軽油タンクから送られ、燃料フィルタでごみや水分を取り除いてから噴射ポンプに送られる。水分は噴射ポンプや噴射ノズルの錆や故障の原因になるので、フィルタの点検と水抜きが大切。',
      position: [-2.4, 1.0, -0.5],
    },
    {
      id: 'f03-pump',
      labelJa: '噴射ポンプ（高圧ポンプ）',
      labelZh: '喷油泵（高压泵）',
      description:
        'カムで動くプランジャで燃料を高圧にし、各気筒へ順番に送る。ガバナ（調速機）が付いていて、エンジンの回転数に応じて噴射量を調整し、アイドリングを安定させたり最高回転数を抑えたりする。コモンレール式では高圧ポンプが軽油を加圧してコモンレールへ送る。',
      position: [-0.72, 1.05, -0.72],
    },
    {
      id: 'f03-rail',
      labelJa: 'コモンレール（蓄圧管）',
      labelZh: '共轨（蓄压管）',
      description:
        '高圧ポンプで加圧した軽油をため、各気筒のインジェクタへ送る蓄圧管。ECU がレールの圧力やインジェクタを電子制御し、噴射時期・噴射量・噴射圧力を自由に変える。',
      position: [0.18, 1.46, -0.62],
    },
    {
      id: 'f03-pipe',
      labelJa: '高圧管',
      labelZh: '高压管',
      description: 'コモンレールの高圧燃料を各気筒のインジェクタへ送る配管。噴射ノズルは高圧の燃料をシリンダ内に細かい霧状にして噴射する。',
      position: [1.28, 1.52, -0.35],
    },
    {
      id: 'f03-nozzle',
      labelJa: '噴射ノズル（インジェクタ）',
      labelZh: '喷油嘴（喷油器）',
      description:
        '高圧の燃料をシリンダ内に細かい霧状にして噴射する。噴霧が細かく均一なほど、空気とよく混ざってきれいに燃える。ECU が噴射時期・噴射量・噴射圧力を制御する。',
      position: [1.62, 1.46, 0.12],
    },
    {
      id: 'f03-chamber',
      labelJa: '燃焼室（圧縮着火）',
      labelZh: '燃烧室（压燃着火）',
      description:
        'シリンダ内の空気を高く圧縮すると温度が非常に高くなるので、霧状に噴射した軽油に自然に火がつく（圧縮着火）。点火プラグは使わない。噴射が早すぎると圧力が急に上がってディーゼル・ノック、遅すぎると出力低下・黒煙・燃費悪化になる。',
      position: [1.62, 0.98, 0.46],
    },
  ],
  steps: [
    {
      id: 'f03-step-flow',
      label: '燃料の流れ',
      captionZh:
        '順序：軽油タンク → 燃料フィルタ（ごみ・水分を除去）→ 高圧ポンプ → コモンレール（蓄圧管）→ 各気筒のインジェクタ。',
      captionJa:
        '軽油タンク → 燃料フィルタ（ごみ・水分を除去）→ 噴射ポンプ（高圧ポンプ）→ コモンレール → インジェクタの順に流れる。',
      presetId: 'overview',
      params: { engineSpeed: 1600, injection: 60, injectionTiming: 0, multiStage: false },
      highlight: ['f03-supply', 'f03-pump', 'f03-rail', 'f03-pipe', 'f03-nozzle'],
    },
    {
      id: 'f03-step-rail',
      label: 'コモンレールと ECU',
      captionZh:
        '共轨式：高压泵加压后的柴油储存在共轨（蓄压管）中，再送往各缸喷油器。ECU 对轨压和喷油器进行电子控制，可自由改变喷油时刻、喷油量和喷油压力。',
      captionJa:
        '高圧ポンプで加圧した軽油をコモンレール（蓄圧管）にため、各気筒のインジェクタへ送る。ECU がレールの圧力やインジェクタを電子制御する。',
      presetId: 'rail',
      params: { injection: 90, injectionTiming: 0, multiStage: false },
      highlight: ['f03-rail'],
    },
    {
      id: 'f03-step-compression',
      label: '噴霧と圧縮着火',
      captionZh:
        '喷油嘴把高压燃料喷成细雾；气缸内空气被高度压缩后温度非常高，雾状的轻柴油自然着火（压燃着火），不使用火花塞。',
      captionJa:
        '噴射ノズルは高圧の燃料を細かい霧状にして噴射する。シリンダ内の空気を高く圧縮すると温度が非常に高くなり、自然に火がつく（圧縮着火）。',
      presetId: 'chamber',
      params: { injection: 80, injectionTiming: 0 },
      highlight: ['f03-nozzle', 'f03-chamber'],
    },
    {
      id: 'f03-step-multi',
      label: '多段噴射',
      captionZh: '多段喷射：一次燃烧中分多次喷射，有助于减少排放、改善油耗、降低噪声。',
      captionJa: '必要なら1回の燃焼で数回に分けて噴射する多段噴射もでき、排出ガスの削減、燃費向上、騒音低減に役立つ。',
      presetId: 'rail',
      params: { multiStage: true, injection: 70, injectionTiming: 0 },
      highlight: ['f03-rail', 'f03-nozzle'],
    },
    {
      id: 'f03-step-early',
      label: '噴射が早すぎると',
      captionZh: '喷油过早会使燃烧室内的压力急剧上升，容易发出柴油机敲击声（敲缸 / ディーゼル・ノック）。',
      captionJa:
        '噴射が早すぎると燃焼室内の圧力が急に上がってディーゼル・ノック（ノッキング）という音が出やすくなる。',
      presetId: 'chamber',
      params: { injectionTiming: 7, multiStage: false, injection: 70 },
      highlight: ['f03-chamber'],
    },
    {
      id: 'f03-step-late',
      label: '噴射が遅すぎると',
      captionZh: '喷油过晚则输出下降，并成为黑烟和油耗恶化的原因。',
      captionJa: '遅すぎると出力が下がり、黒煙や燃費悪化の原因になる。',
      presetId: 'chamber',
      params: { injectionTiming: -7, injection: 70 },
      highlight: ['f03-chamber'],
    },
  ],

  async build(ctx): Promise<SceneInstance> {
    const mats = createMaterials();

    /* ---------------- Sculta モデル：タンク / フィルタ / ポンプ / レール / ノズル / 燃焼室 ---------------- */
    const model = await loadScultaModel('fuel-03', {
      mats,
      rootName: 'fuel-03-root',
      bindings: {
        tank_liquid: { pivot: [-2.55, 0.025, -0.5], noPartId: true },
        plunger_a: { partId: 'f03-pump', pivot: [-0.86, 0.73, -0.72] },
        plunger_b: { partId: 'f03-pump', pivot: [-0.58, 0.73, -0.72] },
        pump_pulley: { partId: 'f03-pump', pivot: [-0.72, 0.34, -0.47] },
        f03_piston: { partId: 'f03-chamber', pivot: [1.62, 0.53, 0.12] },
      },
      hotspots: ctx.hotspots,
    });
    const root = model.root;

    const tankLiquid = model.find('tank_liquid');
    const plungerA = model.find('plunger_a');
    const plungerB = model.find('plunger_b');
    const pumpPulley = model.find('pump_pulley');
    const piston = model.find('f03_piston');

    /* タンク液面（固定 70%） */
    tankLiquid.scale.set(1, 0.62 * 0.9 * 0.7, 1);

    /* ---------------- 燃焼室の噴霧着火フレーム（動的発光 → three.js） ---------------- */
    const flame = createFlash({
      color: PALETTE.hot,
      radius: 0.24 * 0.62,
      intensity: 1.25,
      opacity: 0.9,
      name: 'f03-flame',
    });
    root.add(flame.mesh);

    /* ---------------- 管路の燃料の流れ粒子 ---------------- */
    const flows: FlowHandle[] = [];
    const addFlow = (
      paths: [number, number, number][][],
      color: number,
      count: number,
      size: number,
      partId: string,
    ): void => {
      const flow = createFlow({ paths, color, count, size, speed: 0.4 });
      setPartId(flow.group, partId);
      root.add(flow.group);
      flows.push(flow);
    };

    addFlow(
      [
        [
          [0.9, 1.14, -0.62],
          [1.26, 1.33, -0.42],
          [1.62, 1.37, 0.02],
          [1.62, 1.29, 0.12],
        ],
      ],
      0xf2d06a,
      10,
      0.05,
      'f03-pipe',
    );
    addFlow(
      [
        [
          [-2.16, 0.2, -0.5],
          [-1.96, 0.34, -0.5],
          [-1.78, 0.62, -0.5],
        ],
      ],
      0xf2d06a,
      6,
      0.05,
      'f03-supply',
    );
    addFlow(
      [
        [
          [-1.58, 0.24, -0.5],
          [-1.32, 0.3, -0.6],
          [-1.02, 0.36, -0.72],
        ],
      ],
      0xf2d06a,
      6,
      0.05,
      'f03-pump',
    );
    addFlow(
      [
        [
          [-0.92, 0.6, -0.72],
          [-0.96, 0.95, -0.68],
          [-0.68, 1.14, -0.62],
        ],
      ],
      0xf2d06a,
      8,
      0.055,
      'f03-pump',
    );

    /* ---------------- 噴射霧化粒子 + 遅れ噴射の黒煙 ---------------- */
    const spray = createSpray({
      origin: [1.62, 0.88, 0.12],
      direction: [0, -1, 0],
      spread: 0.46,
      length: 0.2,
      count: 16,
      size: 0.03,
      color: 0xf2e0a8,
      speed: 1.5,
      name: 'f03-spray',
    });
    setPartId(spray.points, 'f03-nozzle');
    root.add(spray.points);

    const smoke = createFlow({
      paths: [
        [
          [1.62, 0.96, 0.12],
          [1.74, 1.3, 0.1],
          [1.9, 1.64, 0.04],
        ],
      ],
      color: 0x4e565f,
      count: 10,
      size: 0.075,
      speed: 0.5,
    });
    smoke.setVisible(false);
    root.add(smoke.group);

    /* ---------------- 計器 / 説明板 ---------------- */
    const gauge = createGauge({
      title: 'レール圧力',
      unit: 'MPa',
      min: 0,
      max: 200,
      value: 120,
      mode: 'dial',
      ranges: [
        { to: 40, color: '#ff4d4d' },
        { to: 160, color: '#58c4dc' },
        { to: 200, color: '#f5a524' },
      ],
      width: 0.95,
      position: [-2.45, 1.5, -1.35],
    });
    root.add(gauge.group);

    const plate = createPlate({
      title: 'ジーゼル噴射装置',
      lines: [
        '軽油タンク → フィルタ → 高圧ポンプ → コモンレール',
        '空気を高く圧縮して高温にし、霧状の燃料が自然に着火',
      ],
      width: 1.7,
      lamp: 'green',
      position: [-0.55, 1.6, -1.45],
    });
    root.add(plate.group);

    /* ---------------- 帧更新 ---------------- */
    const CYL_Y = 0.34; // シリンダ・グループの基準高さ（root 座標）
    const CYL_HEIGHT = 0.56;
    const CYL_CLEARANCE = 0.1;
    const CYL_STROKE = 0.2;
    const PISTON_H = 0.14;
    const PLUNGER_BASE_Y = 0.73;
    let cyclePhase = 0; // 0..1 = 1 サイクル（720° = 2 回転）
    let lastState = '';

    const update = (dt: number, elapsed: number, params: SceneParams): void => {
      const rpm = clamp(num(params, 'engineSpeed', 1600), 0, 5000);
      const inj = clamp01(num(params, 'injection', 60) / 100);
      const timing = clamp(num(params, 'injectionTiming', 0), -8, 8);
      const multi = bool(params, 'multiStage', false);

      // 回転数に比例した循環速度（見やすいよう減速した示意）
      const cyclesPerSec = 0.22 + (rpm / 4000) * 0.52;
      cyclePhase = (cyclePhase + clamp(dt, 0, 0.1) * cyclesPerSec) % 1;
      const crankRev = cyclePhase * 2;

      // ピストン：上死点は cycle = 0 と 0.5
      const strokeT = 0.5 + 0.5 * Math.cos(4 * Math.PI * cyclePhase);
      const crownY = lerp(CYL_HEIGHT - CYL_CLEARANCE - CYL_STROKE, CYL_HEIGHT - CYL_CLEARANCE, clamp01(strokeT));
      piston.position.y = CYL_Y + crownY - PISTON_H / 2;
      const chamberY = CYL_Y + (crownY + CYL_HEIGHT) / 2;

      // プランジャ ＋ ポンププーリ
      plungerA.position.y = PLUNGER_BASE_Y + 0.025 * Math.sin(2 * Math.PI * crankRev);
      plungerB.position.y = PLUNGER_BASE_Y - 0.025 * Math.sin(2 * Math.PI * crankRev);
      pumpPulley.rotation.z = crankRev * Math.PI * 2;

      // 噴射時期：timing > 0 で早め、< 0 で遅れ
      const injStart = 0.5 - timing * 0.0024;
      let since = cyclePhase - injStart;
      since -= Math.floor(since);
      const injDur = 0.09;
      let sprayBase = 0;
      if (since < injDur && inj > 0.02) {
        const u = since / injDur;
        if (multi) sprayBase = u < 0.42 ? 1 : u < 0.56 ? 0 : 0.85;
        else sprayBase = 1;
      }
      const sprayIntensity = sprayBase * (inj > 0.02 ? 0.45 + 0.55 * inj : 0);
      spray.update(elapsed, sprayIntensity);

      // 圧縮着火（噴射の少しあとで着火）
      let bs = cyclePhase - (injStart + 0.04);
      bs -= Math.floor(bs);
      const burnDur = 0.18;
      const burn = bs < burnDur ? Math.pow(1 - bs / burnDur, 0.7) : 0;

      const early = timing > 4.5;
      const late = timing < -4.5;
      const knockLevel = clamp01((timing - 4.5) / 3.5);
      const flicker = 0.68 + 0.32 * Math.sin(elapsed * 46);
      const flameT =
        burn * (inj > 0.02 ? 1 : 0) * (late ? 0.45 : 1) * (early ? knockLevel * flicker + (1 - knockLevel) : 1);
      flame.set(flameT);
      flame.mesh.position.set(1.62 + knockLevel * 0.016 * Math.sin(elapsed * 52), chamberY, 0.12);

      smoke.setVisible(late);
      smoke.update(elapsed, 1);

      // レール圧力（ECU 制御の示意）＋ 燃料の流れ
      gauge.update(30 + inj * 170);
      const flowSpeed = 0.16 + (rpm / 4000) * 0.6 + inj * 0.25;
      for (let i = 0; i < flows.length; i += 1) flows[i].update(elapsed, flowSpeed);

      // 説明板（状態が変わったときだけ描き直す）
      let state = 'normal';
      if (inj <= 0.02) state = 'off';
      else if (early) state = 'early';
      else if (late) state = 'late';
      else if (multi) state = 'multi';
      if (state !== lastState) {
        lastState = state;
        if (state === 'early') {
          plate.setText('ディーゼル・ノック', [
            '噴射が早すぎると燃焼室内の圧力が急に上がり、',
            'ディーゼル・ノック（ノッキング）という音が出やすくなる',
          ]);
          plate.setLamp('red');
        } else if (state === 'late') {
          plate.setText('噴射が遅すぎると', ['出力が下がり、黒煙や燃費悪化の原因になる']);
          plate.setLamp('amber');
        } else if (state === 'multi') {
          plate.setText('多段噴射', [
            '1回の燃焼で数回に分けて噴射する',
            '排出ガスの削減、燃費向上、騒音低減に役立つ',
          ]);
          plate.setLamp('cyan');
        } else if (state === 'off') {
          plate.setText('噴射なし', ['ECU がインジェクタへ噴射を指令していない']);
          plate.setLamp('off');
        } else {
          plate.setText('ジーゼル噴射装置', [
            '軽油タンク → フィルタ → 高圧ポンプ → コモンレール',
            '空気を高く圧縮して高温にし、霧状の燃料が自然に着火',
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
        for (const flow of flows) flow.dispose();
        smoke.dispose();
        spray.dispose();
        flame.material.dispose();
        gauge.dispose();
        plate.dispose();
        disposeMaterials(mats);
        disposeObject(root);
      },
    };
  },
});

export default scene;
