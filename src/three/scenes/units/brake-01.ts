/**
 * brake-01 ブレーキの基礎と油圧機構
 * 踏板 → 倍力装置 → 主缸（活塞剖面）→ 制动管路（发光流动）→ 轮缸 / 制动器，
 * 用“油圧”与“ホイール・シリンダの力”两个表显示液压与力的放大示意（F = P·A）。
 *
 * 静的形状は Sculta モデル（models/scenes/brake-01.sculta）から読み込む。
 * three.js 側に残すのは粒子（油流）・ゲージ・説明板と、剛体アニメーション（pedal_arm の回転、
 * pushrod / piston / fluid / ブレーキ・シュー / ホイール・シリンダ・ピストンの移動）。
 */
import {
  createFlow,
  createGauge,
  createGlowMaterial,
  createMaterials,
  createPlate,
  defineScene,
  disposeMaterials,
  disposeObject,
  loadScultaModel,
  PALETTE,
  type SceneDefinition,
  type SceneInstance,
  type SceneParams,
} from '../../kit';
import { clamp01, frac, flag, setGlow } from './brakes';

/* ---------------- アニメーション用の基準座標（モデルと同じ値） ---------------- */
const PEDAL_CENTER = [-2.15, 0.78, 0] as [number, number, number];
const PEDAL_SWING = 0.34;
const PUSHROD_X = -1.89;
const MASTER_PISTON_X = -1.04;
const MASTER_STROKE = 0.09;
const MASTER_FLUID_START = -0.985;
const MASTER_FLUID_END = -0.66;
const SHOE_LEFT_X = 1.484;
const SHOE_RIGHT_X = 1.916;
const WHEEL_CYL_PISTON_A_X = 1.5848;
const WHEEL_CYL_PISTON_B_X = 1.8152;

/** ブレーキ・ホースの中心線（three 座標） */
const HOSE_POINTS: [number, number, number][] = [
  [-0.68, 0.99, 0],
  [-0.52, 1.32, 0.1],
  [0.1, 1.3, 0.34],
  [0.92, 1.14, 0.3],
  [1.46, 1.3, 0.12],
  [1.7, 1.19, 0.01],
];

const scene: SceneDefinition = defineScene({
  id: 'brake-01',
  titleJa: 'ブレーキの基礎と油圧機構',
  titleZh: '制动基础与液压机构',
  camera: { position: [0.5, 2.3, 5.2], target: [0, 0.95, 0], fov: 45 },
  presets: [
    { id: 'overview', label: '全体', position: [0.5, 2.3, 5.2], target: [0, 0.95, 0] },
    { id: 'pedal', label: 'ペダルと倍力装置', position: [-2.7, 1.7, 2.6], target: [-1.75, 0.9, 0] },
    { id: 'master', label: 'マスタ・シリンダ', position: [-0.1, 1.55, 2.0], target: [-0.9, 0.95, 0] },
    { id: 'wheel', label: 'ホイール・シリンダ', position: [3.1, 1.6, 2.5], target: [1.7, 1.0, 0] },
  ],
  params: [
    {
      key: 'pedal',
      kind: 'slider',
      label: 'ペダルの踏み込み',
      description: '踏板踏力（0–100%）。踩下後主缸活塞挤压制动液，油圧传递给轮缸。',
      defaultValue: 0,
      min: 0,
      max: 100,
      step: 5,
      unit: '%',
    },
    {
      key: 'booster',
      kind: 'toggle',
      label: '倍力装置（真空）',
      description: '引擎運転中は吸気負圧で踏力を助ける。关闭＝引擎停止／真空漏れ：踏板变重。',
      defaultValue: true,
    },
  ],
  hotspots: [
    {
      id: 'brake-pedal',
      labelJa: 'ブレーキ・ペダル',
      labelZh: '制动踏板',
      labelEn: 'brake pedal',
      description: '踏むと倍力装置を通ってマスタ・シリンダのピストンが押される。',
      position: [-2.2, 0.6, 0],
      followPart: true,
    },
    {
      id: 'brake-booster',
      labelJa: '倍力装置',
      labelZh: '助力装置（制动助力器）',
      labelEn: 'brake booster',
      description: '发动机的进气负压（真空）帮助踩踏板的力，使较小的踏力也能获得较强的制动力。',
      position: [-1.4, 1.05, 0],
      followPart: true,
    },
    {
      id: 'master-cylinder',
      labelJa: 'マスタ・シリンダ',
      labelZh: '主缸',
      labelEn: 'master cylinder',
      description: '踏板力推动这里的活塞挤压制动液，产生油圧。液体几乎不可压缩，因此力和位移能正确传到各车轮。',
      position: [-0.88, 1.0, 0],
      followPart: true,
    },
    {
      id: 'reservoir-tank',
      labelJa: 'リザーバ・タンク',
      labelZh: '储液罐',
      labelEn: 'reservoir tank',
      description: '储存制动液。液量过少时管路可能吸入空气，导致制动效果变差。',
      position: [-0.88, 1.2, 0],
      followPart: true,
    },
    {
      id: 'brake-hose',
      labelJa: 'ブレーキ・ホース',
      labelZh: '制动软管（管路）',
      labelEn: 'brake hose',
      description: '主缸的油圧通过配管（ホース）传到各车轮的ホイール・シリンダ。',
      position: [0.3, 1.3, 0.35],
      followPart: true,
    },
    {
      id: 'wheel-cylinder',
      labelJa: 'ホイール・シリンダ',
      labelZh: '轮缸',
      labelEn: 'wheel cylinder',
      description: '油圧でピストンが押し出され、制动蹄紧压制动鼓。面积更大，按 F = P·A 把力放大。',
      position: [1.7, 1.14, 0],
      followPart: true,
    },
  ],
  steps: [
    {
      id: 'step-overview',
      label: '全体を見る',
      captionZh: '踏板 → 助力装置 → 主缸 → 制动管路 → 轮缸 / 制动器，液压把踏力一路传到车轮。',
      captionJa: 'ペダル → 倍力装置 → マスタ・シリンダ → 配管 → ホイール・シリンダの順に見る。',
      presetId: 'overview',
      params: { pedal: 0, booster: true },
      highlight: ['brake-pedal'],
    },
    {
      id: 'step-pedal',
      label: 'ペダルを踏む',
      captionZh: '踩下踏板，主缸活塞前移挤压制动液，油圧计上升；油液几乎不可压缩。',
      captionJa: 'ペダルを踏み込むと、マスタ・シリンダのピストンがブレーキ液を押し、油圧が上がる。',
      presetId: 'pedal',
      params: { pedal: 80, booster: true },
      highlight: ['brake-pedal', 'master-cylinder'],
    },
    {
      id: 'step-booster-off',
      label: '倍力装置なし',
      captionZh: '引擎停止或真空泄漏时失去助力：同样踏力下油圧与制动力下降，踏板感觉很重。',
      captionJa: 'エンジン停止中や真空漏れでは倍力装置が働かず、ペダルが重くなる。',
      presetId: 'master',
      params: { pedal: 70, booster: false },
      highlight: ['brake-booster'],
    },
    {
      id: 'step-wheel-cylinder',
      label: '力を拡大する',
      captionZh: '油圧传到轮缸，按面积比把力放大（F = P·A），制动蹄压紧制动鼓。',
      captionJa: '油圧がホイール・シリンダに伝わり、面積比で力が拡大される。',
      presetId: 'wheel',
      params: { pedal: 100, booster: true },
      highlight: ['wheel-cylinder', 'brake-hose'],
    },
  ],


  async build(ctx): Promise<SceneInstance> {
    const mats = createMaterials();
    /** ブレーキ液（発光アンバー・半透明） */
    const fluidMat = createGlowMaterial(PALETTE.oil, 0.5, { opacity: 0.85, transparent: true });
    /** 摩擦発熱（暗い状態で作成し、update で emissive を上げる） */
    const heatMat = createGlowMaterial(PALETTE.hot, 0.05, { opacity: 0.4, transparent: true });

    /* ---------------- Sculta モデル：踏板 / 倍力装置 / 主缸 / 管路 / ドラム ---------------- */
    const model = await loadScultaModel('brake-01', {
      mats,
      rootName: 'brake-01-root',
      materials: { brakeFluid: fluidMat, heatGlow: heatMat },
      bindings: {
        pedal_frame: { partId: 'brake-pedal', pivot: PEDAL_CENTER },
        pedal_arm: { noPartId: true, pivot: PEDAL_CENTER },
        pedal_pushrod: { noPartId: true, pivot: [PUSHROD_X, 0.78, 0] },
        brake_booster: { partId: 'brake-booster', pivot: [-1.42, 0.78, 0] },
        master_cylinder: { partId: 'master-cylinder', pivot: [-0.89, 0.78, 0] },
        master_piston: { noPartId: true, pivot: [MASTER_PISTON_X, 0.78, 0] },
        master_fluid: { noPartId: true, pivot: [MASTER_FLUID_START, 0.78, 0] },
        reservoir_tank: { partId: 'reservoir-tank', pivot: [-0.89, 0.97, 0] },
        brake_hose: { partId: 'brake-hose', pivot: [0.1, 1.3, 0.34] },
        brake_drum: 'brake-drum',
        drum_heat: { noPartId: true, pivot: [1.7, 0.88, 0] },
        shoe_left: { noPartId: true, pivot: [SHOE_LEFT_X, 0.88, 0.015] },
        shoe_right: { noPartId: true, pivot: [SHOE_RIGHT_X, 0.88, 0.015] },
        wheel_cylinder: { partId: 'wheel-cylinder', pivot: [1.7, 1.1464, 0.01] },
        wc_piston_a: { noPartId: true, pivot: [WHEEL_CYL_PISTON_A_X, 1.1464, 0.01] },
        wc_piston_b: { noPartId: true, pivot: [WHEEL_CYL_PISTON_B_X, 1.1464, 0.01] },
      },
      hotspots: ctx.hotspots,
    });
    const root = model.root;

    const pedalArm = model.find('pedal_arm');
    const pushrod = model.find('pedal_pushrod');
    const masterPiston = model.find('master_piston');
    const masterFluid = model.find('master_fluid');
    const drumHeat = model.find('drum_heat');
    const shoeLeft = model.find('shoe_left');
    const shoeRight = model.find('shoe_right');
    const pistonA = model.find('wc_piston_a');
    const pistonB = model.find('wc_piston_b');

    /* ---------------- 制动管路の油流（粒子のみ three.js） ---------------- */
    const hoseFlow = createFlow({
      paths: [HOSE_POINTS],
      color: PALETTE.oil,
      count: 12,
      size: 0.05,
      speed: 0.22,
      opacity: 0.9,
      name: 'brake-hose-flow',
    });
    root.add(hoseFlow.group);

    /* ---------------- 仪表 + 说明板 ---------------- */
    const gaugePressure = createGauge({
      title: '油圧（液圧）',
      unit: 'kPa',
      min: 0,
      max: 800,
      value: 0,
      mode: 'dial',
      ranges: [
        { to: 200, color: '#58c4dc' },
        { to: 800, color: '#f5a524' },
      ],
      width: 0.82,
      position: [-2.25, 1.6, -1.2],
    });
    root.add(gaugePressure.group);

    const gaugeForce = createGauge({
      title: 'ホイール・シリンダの力',
      unit: '%',
      min: 0,
      max: 100,
      value: 0,
      mode: 'bar',
      ranges: [
        { to: 40, color: '#58c4dc' },
        { to: 100, color: '#f5a524' },
      ],
      width: 0.82,
      position: [-1.25, 1.68, -1.2],
    });
    root.add(gaugeForce.group);

    const plate = createPlate({
      title: '油圧の伝わり方',
      lines: [
        '液体はほとんど圧縮されない',
        '踏力と動きを車輪まで正確に伝える',
        '液量が少ないと空気を吸い込み効きが悪くなる',
      ],
      width: 1.4,
      lamp: 'amber',
      position: [0.45, 1.72, -1.25],
    });
    root.add(plate.group);

    /* ---------------- 帧更新 ---------------- */
    let plateSig = '';
    const update = (_dt: number, elapsed: number, params: SceneParams): void => {
      const pedalAmount = frac(params, 'pedal', 0);
      const boosterOn = flag(params, 'booster', true);
      const assist = boosterOn ? 1 : 0.35;

      // 油圧：踏力 × 倍力装置（示意）
      const pressure = 800 * pedalAmount * assist;
      const grip = clamp01(pressure / 800); // 制动蹄压紧量（示意）

      // 踏板：アームは枢軸まわりに Z 回転、推杆は +X に押し出される
      pedalArm.rotation.z = pedalAmount * PEDAL_SWING;
      pushrod.position.x = PUSHROD_X + pedalAmount * 0.05;

      // 主缸：ピストン移動 + 液柱の長さ変更（+X 方向へ伸縮）
      const stroke = pedalAmount * (boosterOn ? 1 : 0.72);
      const pistonX = MASTER_PISTON_X + stroke * MASTER_STROKE;
      masterPiston.position.x = pistonX;
      const fluidStart = pistonX + 0.055;
      masterFluid.position.x = fluidStart;
      masterFluid.scale.x = Math.max(0.02, MASTER_FLUID_END - fluidStart);

      // ドラム：制动蹄の張り出し + ホイール・シリンダのピストン押し出し
      const out = grip * 0.027;
      shoeLeft.position.x = SHOE_LEFT_X - out;
      shoeRight.position.x = SHOE_RIGHT_X + out;
      pistonA.position.x = WHEEL_CYL_PISTON_A_X - out * 0.5;
      pistonB.position.x = WHEEL_CYL_PISTON_B_X + out * 0.5;
      setGlow([drumHeat], 0.03 + grip * 0.85);

      gaugePressure.update(pressure);
      // F = P·A：面积更大的轮缸把力放大（示意）
      gaugeForce.update(Math.min(100, (pressure / 800) * 100 * 1.45));
      hoseFlow.update(elapsed, pedalAmount > 0.02 ? 0.22 + pedalAmount * 0.5 : 0);

      const sig = boosterOn ? 'on' : 'off';
      if (sig !== plateSig) {
        plateSig = sig;
        if (boosterOn) {
          plate.setText('油圧の伝わり方', [
            '液体はほとんど圧縮されない',
            '踏力と動きを車輪まで正確に伝える',
            '液量が少ないと空気を吸い込み効きが悪くなる',
          ]);
          plate.setLamp('amber');
        } else {
          plate.setText('倍力装置が働かないとき', [
            'エンジン停止中や真空漏れではペダルが重くなる',
            '小さい踏力では強い制動力が得られない',
            '液はほとんど圧縮されないので力は正確に伝わる',
          ]);
          plate.setLamp('red');
        }
      }
    };

    update(0, 0, {});

    return {
      root,
      update,
      dispose(): void {
        gaugePressure.dispose();
        gaugeForce.dispose();
        plate.dispose();
        hoseFlow.dispose();
        disposeMaterials(mats);
        fluidMat.dispose();
        heatMat.dispose();
        disposeObject(root);
      },
    };
  },
});

export default scene;
