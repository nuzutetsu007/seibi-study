/**
 * chassis-03 ホイールとタイヤ（车轮与轮胎）
 *
 * 3D 内容：低多边形轮胎 / 轮辋 / 胎面花纹块 / 剖面结构（空气・カーカス・ビード）/
 * 偏摩耗标记 / ホイール・バランス块は Sculta モデル（models/scenes/chassis-03.sculta）。
 * three.js 側はその回転・表示切替と、空気圧ゲージ・说明板（CanvasTexture）だけを持つ。
 * 文案只复述单元正文（轮胎构造 / 气压点检 / 偏摩耗 / 螺母星形紧固 / ホイール・バランス）。
 */
import {
  createGauge,
  createMaterials,
  createPlate,
  defineScene,
  disposeMaterials,
  disposeObject,
  loadScultaModel,
  type SceneDefinition,
  type SceneInstance,
  type SceneParams,
} from '../../kit';

/** 车轮中心（地面 y = 0） */
const WHEEL_CX = -0.45;
const WHEEL_R = 0.6;
const WHEEL_W = 0.34;
const WHEEL_CY = WHEEL_R;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

const scene: SceneDefinition = defineScene({
  id: 'chassis-03',
  titleJa: 'ホイールとタイヤ',
  titleZh: '车轮与轮胎',
  camera: { position: [1.9, 1.35, 2.6], target: [-0.2, 0.66, 0], fov: 42 },
  presets: [
    { id: 'overview', label: '全体', position: [1.9, 1.35, 2.6], target: [-0.2, 0.66, 0] },
    { id: 'cutaway', label: '断面を見る', position: [1.45, 1.05, 2.05], target: [-0.3, 0.62, 0] },
    { id: 'hub', label: 'ホイール中心', position: [0.3, 0.86, 1.5], target: [-0.45, 0.62, 0.15] },
    { id: 'gauge', label: '空気圧ゲージ', position: [-0.55, 1.15, 2.0], target: [-0.85, 0.95, -0.25] },
  ],
  params: [
    {
      key: 'rotation',
      kind: 'slider',
      label: '回転（走行速度）',
      description: 'タイヤの回転速度。走行中にタイヤが回るようすを確認する。',
      defaultValue: 30,
      min: 0,
      max: 80,
      step: 5,
      unit: 'km/h',
    },
    {
      key: 'pressure',
      kind: 'slider',
      label: '空気圧',
      description: '空気圧（0–100%）。不足すると偏摩耗・燃費悪化・パンクの原因になる。',
      defaultValue: 65,
      min: 0,
      max: 100,
      step: 5,
      unit: '%',
    },
    {
      key: 'cutaway',
      kind: 'toggle',
      label: '断面表示',
      description: 'タイヤの断面（空気・カーカス・ビード）を表示する。',
      defaultValue: false,
    },
    {
      key: 'wear',
      kind: 'toggle',
      label: '偏摩耗',
      description: '片側だけが早く摩耗する偏摩耗を表示する。',
      defaultValue: false,
    },
  ],
  hotspots: [
    {
      id: 'tire',
      labelJa: 'タイヤ',
      labelZh: '轮胎',
      labelEn: 'tire',
      description:
        'タイヤは中側の空気で車体の重さを支え、路面と直接ふれて駆動・制動・操舵の力を伝え、小さな衝撃を吸収する。',
      position: [WHEEL_CX, WHEEL_CY + 0.62, 0.12],
    },
    {
      id: 'tread',
      labelJa: 'トレッド',
      labelZh: '胎面',
      labelEn: 'tread',
      description: '路面にふれる部分。溝があり、雨水を排除して滑りを防ぐ。',
      position: [WHEEL_CX - 0.46, WHEEL_CY + 0.44, 0.14],
    },
    {
      id: 'sidewall',
      labelJa: 'サイドウォール',
      labelZh: '胎侧',
      labelEn: 'sidewall',
      description: 'タイヤの側面。タイヤの種類やサイズが書かれている。',
      position: [WHEEL_CX + 0.34, WHEEL_CY - 0.36, 0.2],
    },
    {
      id: 'carcass',
      labelJa: 'カーカス',
      labelZh: '胎体',
      labelEn: 'carcass',
      description: 'タイヤの骨格になる部分。断面表示で内側に見える。',
      position: [WHEEL_CX, WHEEL_CY - 0.48, 0.2],
    },
    {
      id: 'bead',
      labelJa: 'ビード',
      labelZh: '胎圈',
      labelEn: 'bead',
      description: 'タイヤをホイールに固定する部分。',
      position: [WHEEL_CX + 0.4, WHEEL_CY - 0.16, 0.24],
    },
    {
      id: 'wheel',
      labelJa: 'ホイール',
      labelZh: '轮辋',
      labelEn: 'wheel',
      description: 'タイヤを取り付ける輪。タイヤはビードでホイールに固定される。',
      position: [WHEEL_CX, WHEEL_CY + 0.06, 0.24],
    },
    {
      id: 'wheel-nut',
      labelJa: 'ホイール・ナット',
      labelZh: '车轮螺母',
      labelEn: 'wheel nut',
      description:
        '対角・星形の順番で、規定のトルクで何回かに分けて均等に締める。1→2→3→4→5の順は誤り。',
      position: [WHEEL_CX + 0.14, WHEEL_CY + 0.16, 0.26],
    },
    {
      id: 'balance-weight',
      labelJa: 'バランス・ウェイト',
      labelZh: '平衡块',
      labelEn: 'balance weight',
      description: 'ホイール・バランスは高速走行時の振動を防ぐために取る。バランスの異常は偏摩耗の原因になる。',
      position: [WHEEL_CX - 0.28, WHEEL_CY - 0.34, 0.3],
    },
  ],
  steps: [
    {
      id: 'step-overview',
      label: '全体を見る',
      captionZh: '轮胎靠内部空气支撑车身，胎面接触路面传递力；先看轮胎整体转动起来的样子。',
      captionJa: 'タイヤは空気で車体を支え、トレッドで路面に力を伝える。',
      presetId: 'overview',
      params: { rotation: 30, pressure: 65, cutaway: false, wear: false },
      highlight: ['tire'],
    },
    {
      id: 'step-structure',
      label: 'タイヤの構造',
      captionZh: '断面：胎面（沟槽排水）、胎侧（种类与尺寸）、胎体（骨架）、胎圈（固定到轮辋）。',
      captionJa: 'トレッド・サイドウォール・カーカス・ビードの4つを断面で確認する。',
      presetId: 'cutaway',
      params: { rotation: 0, cutaway: true, wear: false },
      highlight: ['tread', 'carcass', 'bead'],
    },
    {
      id: 'step-pressure',
      label: '空気圧を点検',
      captionZh: '气压应在冷态（行驶前）按指定值检查；行驶后胎温升高、气压上升，高温时不要检查。',
      captionJa: '空気圧は冷間時（走行前）に指定値を点検する。高温時は点検しない。',
      presetId: 'gauge',
      params: { rotation: 0, pressure: 25, cutaway: false, wear: false },
      highlight: ['tire'],
    },
    {
      id: 'step-wear',
      label: '偏摩耗とローテーション',
      captionZh: '气压不足会使胎面局部偏磨；把轮胎前后左右换位（rotation）可使磨损均匀。',
      captionJa: '偏摩耗は空気圧不足・アライメント・ホイール・バランスの異常が原因。ローテーションで均等に。',
      presetId: 'overview',
      params: { rotation: 0, pressure: 60, wear: true },
      highlight: ['tread'],
    },
    {
      id: 'step-nuts',
      label: 'ナットとバランス',
      captionZh: '车轮螺母按对角、星形顺序分几次均匀拧紧；车轮动平衡防止高速行驶时的振动。',
      captionJa: 'ホイール・ナットは対角・星形の順で均等に。バランスは高速時の振動を防ぐ。',
      presetId: 'hub',
      params: { cutaway: false, wear: false },
      highlight: ['wheel-nut', 'balance-weight'],
    },
  ],

  async build(ctx): Promise<SceneInstance> {
    const mats = createMaterials();

    /* ---------------- Sculta モデル（工位 + 車輪） ---------------- */
    const model = await loadScultaModel('chassis-03', {
      mats,
      rootName: 'chassis-03-root',
      bindings: {
        wheel_spin: { noPartId: true, pivot: [WHEEL_CX, WHEEL_CY, 0] },
        wheel_tire: { partId: 'tire' },
        wheel_tread: { partId: 'tread' },
        wheel_sidewall: { partId: 'sidewall' },
        wheel_rim: { partId: 'wheel' },
        wheel_nuts: { partId: 'wheel-nut' },
        wheel_balance: { partId: 'balance-weight' },
        wheel_cutaway: { noPartId: true },
        wheel_carcass: { partId: 'carcass' },
        wheel_bead: { partId: 'bead' },
        wheel_wear: { partId: 'tread' },
      },
      hotspots: ctx.hotspots,
    });
    const root = model.root;

    /* ---------------- 車輪のハンドル（回転 / 断面 / 偏摩耗） ---------------- */
    const spin = model.find('wheel_spin');
    const tire = model.find('wheel_tire');
    const tread = model.find('wheel_tread');
    const sidewall = model.find('wheel_sidewall');
    const cutawayGroup = model.find('wheel_cutaway');
    const wearPatch = model.find('wheel_wear');

    let cutawayOn = false;
    let wearOn = false;
    const applyVisibility = (): void => {
      cutawayGroup.visible = cutawayOn;
      tire.visible = !cutawayOn;
      tread.visible = !cutawayOn;
      sidewall.visible = !cutawayOn;
      wearPatch.visible = wearOn && !cutawayOn;
    };
    const setCutaway = (on: boolean): void => {
      if (on === cutawayOn) return;
      cutawayOn = on;
      applyVisibility();
    };
    const setWear = (on: boolean): void => {
      if (on === wearOn) return;
      wearOn = on;
      applyVisibility();
    };
    // 初期状態（断面オフ・偏摩耗オフ）を必ず当てる
    applyVisibility();

    /* ---------------- 空気圧ゲージ ---------------- */
    const gauge = createGauge({
      title: '空気圧',
      unit: '%',
      min: 0,
      max: 100,
      value: 65,
      mode: 'bar',
      ranges: [
        { to: 35, color: '#ff4d4d' },
        { to: 85, color: '#4ade80' },
        { to: 100, color: '#f5a524' },
      ],
      width: 0.62,
      height: 1.0,
      position: [-1.85, 1.35, -0.45],
    });
    root.add(gauge.group);

    /* ---------------- 说明板 ---------------- */
    const plate = createPlate({
      title: 'タイヤの構造',
      lines: [
        'トレッド：溝で雨水を排除',
        'サイドウォール：種類・サイズ表示',
        'カーカス：骨格',
        'ビード：ホイールに固定',
      ],
      width: 1.45,
      lamp: 'green',
      position: [1.45, 1.28, -0.5],
    });
    root.add(plate.group);

    /* ---------------- 帧更新 ---------------- */
    let phase = 0;
    let lastLamp = 'green';
    const update = (_dt: number, _elapsed: number, params: SceneParams): void => {
      const speed = clamp(Number(params.rotation ?? 30), 0, 80);
      const pressure = clamp(Number(params.pressure ?? 65), 0, 100);
      const cutaway = Boolean(params.cutaway);
      const wear = Boolean(params.wear) || pressure < 35;

      setCutaway(cutaway);
      setWear(wear);

      // 回転：走行速度から角速度を求める（見やすさのため表示は減速）
      if (_dt > 0 && speed > 0) {
        phase -= _dt * ((speed / 3.6) / WHEEL_R) * 0.3;
        spin.rotation.z = phase;
      }

      gauge.update(pressure);
      const lamp = pressure < 35 ? 'red' : pressure > 85 ? 'amber' : 'green';
      if (lamp !== lastLamp) {
        plate.setLamp(lamp as 'red' | 'amber' | 'green');
        lastLamp = lamp;
      }
    };
    update(0, 0, {});

    return {
      root,
      update,
      dispose(): void {
        gauge.dispose();
        plate.dispose();
        disposeMaterials(mats);
        disposeObject(root);
      },
    };
  },
});

export default scene;
