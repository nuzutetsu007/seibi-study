/**
 * fuel-01：燃料供給装置の基礎（ガソリン）
 *
 * 低ポリゴン剖面シーン：燃料タンク（ガラス剖面 + 液面）→ 燃料ポンプ → 燃料フィルタ →
 * キャブレタ（ベンチュリ + フロート室 + スロットル・バルブ）＋ チャコール・キャニスタ。
 * 3D 内容只复述单元正文已有结论（不新增考点）。
 */
import * as THREE from 'three';
import {
  PALETTE,
  createFlow,
  createGauge,
  createGlowMaterial,
  createLamp,
  createMaterials,
  createPlate,
  defineScene,
  disposeMaterials,
  disposeObject,
  forEachMaterial,
  loadScultaModel,
  setPartId,
  type SceneDefinition,
  type SceneInstance,
  type SceneParams,
} from '../../kit';

/* ---------------- 油路（root 座標） ---------------- */

/** ポンプ吐出 → タンク出口 → フィルタ入口 */
const PATH_TANK_TO_FILTER: [number, number, number][] = [
  [-2.45, 1.08, 0],
  [-2.2, 1.05, 0],
  [-1.9, 0.92, 0],
  [-1.62, 0.62, 0],
  [-1.34, 0.47, 0],
  [-1.05, 0.5, 0],
  [-0.8, 0.64, 0],
  [-0.57, 0.72, 0],
];

/** フィルタ出口 → キャブレタ */
const PATH_FILTER_TO_CARB: [number, number, number][] = [
  [-0.03, 0.72, 0],
  [0.4, 0.78, 0],
  [0.85, 0.72, 0],
  [1.15, 0.7, 0],
  [1.3, 0.72, 0],
];

/** タンク上部 → チャコール・キャニスタ（蒸発燃料） */
const PATH_VAPOR: [number, number, number][] = [
  [-2.49, 1.4, -0.1],
  [-2.3, 1.5, -0.55],
  [-1.7, 1.48, -1.05],
  [-1.2, 1.2, -1.05],
  [-0.92, 0.78, -1.05],
  [-0.9, 0.64, -1.05],
];

/** キャニスタ → パージ・バルブ → 吸気系（キャブレタ上部） */
const PATH_PURGE: [number, number, number][] = [
  [-0.72, 0.3, -1.05],
  [-0.3, 0.5, -0.95],
  [0.4, 0.85, -0.7],
  [1.0, 1.2, -0.35],
  [1.42, 1.3, -0.15],
];

const CLAMP = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

const scene: SceneDefinition = defineScene({
  id: 'fuel-01',
  titleJa: '燃料供給装置の基礎（ガソリン）',
  titleZh: '燃油供给装置基础（汽油）',
  camera: { position: [3.6, 2.7, 5.6], target: [0, 0.95, 0], fov: 45 },
  presets: [
    { id: 'overview', label: '全体', position: [3.6, 2.7, 5.6], target: [0, 0.95, 0] },
    { id: 'tank', label: '燃料タンクとポンプ', position: [-3.4, 1.7, 2.6], target: [-1.9, 0.9, 0] },
    { id: 'filter', label: '燃料フィルタ', position: [-0.5, 2.0, 2.2], target: [-0.35, 0.95, 0] },
    { id: 'carb', label: 'キャブレタ', position: [2.9, 2.0, 2.7], target: [1.5, 1.0, 0] },
  ],
  params: [
    {
      key: 'pumpOn',
      kind: 'toggle',
      label: '燃料ポンプ',
      description: '燃料ポンプを動かす／止める。ポンプはタンクのガソリンに圧力をかけて送り出す。',
      defaultValue: true,
    },
    {
      key: 'fuelLevel',
      kind: 'slider',
      label: '燃料タンクの量',
      description: '燃料タンクの液位（0–100%）。下げると液面が下がり、送り出せる燃料が減る。',
      defaultValue: 65,
      min: 0,
      max: 100,
      step: 5,
      unit: '%',
    },
    {
      key: 'throttle',
      kind: 'slider',
      label: 'スロットル・バルブ開度',
      description: 'スロットル・バルブはアクセル・ペダルと連動し、シリンダへ送る混合気の量を調節する。',
      defaultValue: 30,
      min: 0,
      max: 100,
      step: 5,
      unit: '%',
    },
    {
      key: 'filterClog',
      kind: 'toggle',
      label: '燃料フィルタの目詰まり',
      description: 'フィルタが詰まると燃料が十分に送られず、始動しにくくなったり出力が下がったりする。',
      defaultValue: false,
    },
  ],
  hotspots: [
    {
      id: 'fuel-tank',
      labelJa: '燃料タンク',
      labelZh: '燃油箱',
      labelEn: 'fuel tank',
      description: 'ガソリンをためる容器。車体の後部下方に置かれる。中では蒸発燃料が発生する。',
      position: [-1.95, 1.25, 0],
      followPart: true,
    },
    {
      id: 'fuel-pump',
      labelJa: '燃料ポンプ',
      labelZh: '燃油泵',
      labelEn: 'fuel pump',
      description: '燃料タンクのガソリンに圧力をかけて送り出す。',
      position: [-2.45, 1.1, 0],
      followPart: true,
    },
    {
      id: 'fuel-filter',
      labelJa: '燃料フィルタ',
      labelZh: '燃油滤清器',
      labelEn: 'fuel filter',
      description: '燃料のごみや水分を取り除く。詰まると燃料が十分に送られず、始動しにくくなったり出力が下がったりする。',
      position: [-0.3, 0.95, 0],
      followPart: true,
    },
    {
      id: 'fuel-line',
      labelJa: '燃料配管',
      labelZh: '油管',
      labelEn: 'fuel line',
      description: '燃料タンク → 燃料ポンプ → 燃料フィルタ → キャブレタの順に燃料を導く。',
      position: [0.45, 0.86, 0],
    },
    {
      id: 'fuel-carburetor',
      labelJa: 'キャブレタ',
      labelZh: '化油器',
      labelEn: 'carburetor',
      description:
        '空気の通路を狭めたベンチュリで圧力を下げ、ジェットからガソリンを吸い出して霧状にし、空気と混ぜる。フロート室はフロートとニードル・バルブで液面を一定に保つ。スロットル・バルブは混合気の量を調節する。',
      position: [1.5, 1.36, 0],
      followPart: true,
    },
    {
      id: 'fuel-canister',
      labelJa: 'チャコール・キャニスタ',
      labelZh: '活性炭罐',
      labelEn: 'charcoal canister',
      description:
        'タンクで発生した蒸発燃料を配管で導き、中の活性炭に吸着させて回収する。運転中はパージ・バルブを開いて吸気系へ戻し、混合気の一部として燃やす。',
      position: [-0.9, 0.7, -1.05],
      followPart: true,
    },
  ],
  steps: [
    {
      id: 'step-overview',
      label: '全体を見る',
      captionZh:
        '先看整体：燃料タンク → 燃料ポンプ → 燃料フィルタ → キャブレタ。ポンプ加压送出，滤清器除去杂质和水分，最后与空气混合。',
      captionJa: '全体を見る：燃料タンク → 燃料ポンプ → 燃料フィルタ → キャブレタの順に確認する。',
      presetId: 'overview',
      params: { pumpOn: true, fuelLevel: 65, throttle: 30, filterClog: false },
      highlight: ['fuel-tank', 'fuel-pump', 'fuel-filter', 'fuel-carburetor'],
    },
    {
      id: 'step-level',
      label: 'タンクの液量',
      captionZh: '把油箱液位调低：液面下降，油泵送出的燃料变少，流量计读数下降。',
      captionJa: '燃料タンクの液位を下げると、送り出せる燃料が減り、流量が下がる。',
      presetId: 'tank',
      params: { pumpOn: true, fuelLevel: 15 },
      highlight: ['fuel-tank', 'fuel-pump'],
    },
    {
      id: 'step-clog',
      label: 'フィルタの目詰まり',
      captionZh: '让燃油滤清器堵塞：燃油送不出去，流量明显下降（正文：起动困难或输出下降）。',
      captionJa: '燃料フィルタが目詰まりすると、燃料が十分に送られず、流量が下がる。',
      presetId: 'filter',
      params: { pumpOn: true, fuelLevel: 65, filterClog: true },
      highlight: ['fuel-filter'],
    },
    {
      id: 'step-carb',
      label: 'ベンチュリとスロットル',
      captionZh:
        '开大节气门：混合气量增加。喉管处空气流速快、压力低，汽油从喷嘴被吸出并雾化；浮子室液面保持一定。',
      captionJa: 'スロットル・バルブを開くと混合気の量が増える。ベンチュリの狭い所は流速が速く圧力が低く、ジェットからガソリンが吸い出されて霧状になる。',
      presetId: 'carb',
      params: { pumpOn: true, throttle: 85, filterClog: false },
      highlight: ['fuel-carburetor', 'fuel-line'],
    },
  ],

  async build(ctx): Promise<SceneInstance> {
    const mats = createMaterials();

    /* ---------------- Sculta 模型：台/墙/タンク/ポンプ/フィルタ/配管/キャブレタ ---------------- */
    const model = await loadScultaModel('fuel-01', {
      mats,
      rootName: 'fuel-01-root',
      bindings: {
        tank_liquid: { pivot: [-1.95, 0.445, 0], noPartId: true },
        pump_rotor: { partId: 'fuel-pump', pivot: [-2.45, 0.74, 0] },
        throttle_plate: { partId: 'fuel-carburetor', pivot: [1.5, 1.1, 0] },
        fuel_canister: { partId: 'fuel-canister', pivot: [-0.9, 0.7, -1.05] },
      },
      hotspots: ctx.hotspots,
    });
    const root = model.root;

    const tankLiquid = model.find('tank_liquid');
    const pumpRotor = model.find('pump_rotor');
    const throttlePlate = model.find('throttle_plate');

    /* ---------------- パージ・バルブの LED（動的発光 → three.js） ---------------- */
    const purgeLed = createLamp({ color: 0x4ade80, radius: 0.035, intensity: 1.2, on: false });
    purgeLed.group.position.set(0.4, 0.96, -0.7);
    root.add(purgeLed.group);

    // 喉で霧化したガソリン（低圧部の発光球）
    const mistMat = createGlowMaterial(PALETTE.fuel, 1.2, { opacity: 0.35, transparent: true });
    const mist = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), mistMat);
    mist.name = 'atomized-fuel';
    mist.position.set(1.5, 0.93, 0);
    setPartId(mist, 'fuel-carburetor');
    root.add(mist);

    /* ---------------- 燃料の流れ / 蒸気の流れ ---------------- */
    const fuelFlow = createFlow({
      paths: [PATH_TANK_TO_FILTER, PATH_FILTER_TO_CARB],
      color: PALETTE.fuel,
      count: 14,
      size: 0.06,
      speed: 0.3,
      opacity: 0.95,
    });
    setPartId(fuelFlow.group, 'fuel-line');
    root.add(fuelFlow.group);

    const vaporFlow = createFlow({
      paths: [PATH_VAPOR, PATH_PURGE],
      color: 0xc9b27a,
      count: 8,
      size: 0.05,
      speed: 0.12,
      opacity: 0.8,
    });
    setPartId(vaporFlow.group, 'fuel-canister');
    root.add(vaporFlow.group);

    /* ---------------- 計器 / 説明板 / 警告灯 ---------------- */
    const gauge = createGauge({
      title: '燃料の流れ',
      unit: '%',
      min: 0,
      max: 100,
      value: 0,
      mode: 'bar',
      ranges: [
        { to: 25, color: '#ff4d4d' },
        { to: 60, color: '#f5a524' },
        { to: 100, color: '#58c4dc' },
      ],
      width: 0.95,
      position: [-1.5, 1.95, -1.52],
    });
    root.add(gauge.group);

    const plate = createPlate({
      title: '点検のポイント',
      lines: [
        'タンク → ポンプ → フィルタ → キャブレタ',
        'フィルタが詰まると燃料が送れない',
        'ベンチュリは流速が速く圧力が低い',
      ],
      width: 1.5,
      lamp: 'amber',
      position: [0.35, 1.95, -1.52],
    });
    root.add(plate.group);

    const warnLamp = createLamp({
      color: PALETTE.warning,
      radius: 0.075,
      on: false,
      position: [-2.25, 2.15, -1.52],
    });
    root.add(warnLamp.group);

    /* ---------------- フレーム更新 ---------------- */
    let rotorPhase = 0;
    let lastClog = -1;
    const TANK_LIQUID_MAX = 0.8 * 0.9; // タンク高さ × 0.9

    const update = (dt: number, elapsed: number, params: SceneParams): void => {
      const level = CLAMP(Number(params.fuelLevel ?? 65) / 100, 0, 1);
      const pumpOn = params.pumpOn !== false;
      const throttle = CLAMP(Number(params.throttle ?? 30) / 100, 0, 1);
      const clog = params.filterClog === true;

      // 液面（unit 高さの液体を底部 pivot で Y スケール）
      tankLiquid.visible = level > 0.002;
      tankLiquid.scale.set(1, Math.max(0.001, TANK_LIQUID_MAX * level), 1);

      // 流量（示意）：ポンプが押し出し、目詰まりで減る。スロットル開度で送る量が増える。
      const demand = 0.3 + throttle * 0.7;
      const supply = Math.min(1, level * 1.7) * (clog ? 0.35 : 1);
      const flow = pumpOn ? supply * demand : 0;

      // ポンプのインペラ回転
      rotorPhase += dt * (pumpOn ? 5 + flow * 18 : 0);
      pumpRotor.rotation.y = rotorPhase;

      // 燃料の流れ粒子
      fuelFlow.setVisible(pumpOn);
      if (pumpOn) fuelFlow.update(elapsed, 0.35 + flow * 1.4);

      // 蒸発燃料（パージ・バルブは運転中に開く）
      const purging = pumpOn && throttle > 0.05;
      vaporFlow.update(elapsed, purging ? 1 : 0.12);
      purgeLed.setOn(purging);

      // スロットル・バルブ（水平 → 垂直に開く）
      throttlePlate.rotation.z = -throttle * Math.PI * 0.42;

      // 霧化したガソリンの見え方
      mist.visible = flow > 0.01;
      const mistScale = 0.45 + throttle * 0.9 + flow * 0.4;
      mist.scale.set(mistScale, mistScale, mistScale);
      forEachMaterial(mist, (m) => {
        (m as THREE.MeshStandardMaterial).opacity = 0.1 + throttle * 0.5;
      });

      // 計器と警告灯
      gauge.update(flow * 100);
      warnLamp.setOn(level < 0.15 || (clog && pumpOn && throttle > 0.05));

      // 説明板（状態が変わったときだけ描き直す）
      const clogState = clog ? 1 : 0;
      if (clogState !== lastClog) {
        lastClog = clogState;
        if (clog) {
          plate.setText('点検のポイント', [
            '燃料フィルタが目詰まり',
            '燃料が十分に送られない',
            '始動しにくく、出力も下がる',
          ]);
          plate.setLamp('red');
        } else {
          plate.setText('点検のポイント', [
            'タンク → ポンプ → フィルタ → キャブレタ',
            'フィルタが詰まると燃料が送れない',
            'ベンチュリは流速が速く圧力が低い',
          ]);
          plate.setLamp('amber');
        }
      }
    };

    update(0, 0, {});

    return {
      root,
      update,
      dispose(): void {
        fuelFlow.dispose();
        vaporFlow.dispose();
        gauge.dispose();
        plate.dispose();
        mist.geometry.dispose();
        mistMat.dispose();
        disposeMaterials(mats);
        disposeObject(root);
      },
    };
  },
});

export default scene;
