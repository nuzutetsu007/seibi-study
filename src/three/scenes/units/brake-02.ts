/**
 * brake-02 ドラム・ブレーキとディスク・ブレーキ
 * 左：鼓式（制动鼓 + 制动蹄 / 摩擦衬片 + 轮缸），右：盘式（制动盘 + 卡钳 + 制动片）。
 * `type` 切换/同时展示，`brake` 让制动片夹紧、制动蹄张开并摩擦发热。
 *
 * 静的形状は Sculta モデル（models/scenes/brake-02.sculta）から読み込む。
 * three.js 側はスロットの表示切替（disc_slot / drum_slot）、回転・挟み込みのアニメーション、
 * 摩擦発熱の emissive、ゲージ・説明板のみ。
 */
import {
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
import { frac, setGlow, setSlot } from './brakes';

/* ---------------- アニメーション基準値（.sculta と同じ値） ---------------- */
const DISC_SLOT_X = 1.15;
const DRUM_SLOT_X = -1.15;
const DISC_CENTER: [number, number, number] = [1.15, 0.95, 0];
const DRUM_CENTER: [number, number, number] = [-1.15, 0.95, 0];
/** 制动片の初期ギャップ（= thickness/2 + 0.014、thickness 0.06） */
const PAD_GAP = 0.044;
/** 解除時の追加クリアランス */
const PAD_CLEARANCE = 0.028;
/** 解除状態でのパッド中心 Z（= モデルに焼き込んだ位置） */
const PAD_REST_Z = PAD_GAP + PAD_CLEARANCE;
const DISC_PAD_POSITION: [number, number] = [1.40541, 1.20541];
const DRUM_SHOE_LEFT_X = -1.402;
const DRUM_SHOE_RIGHT_X = -0.898;
const DRUM_SHOE_OUT = 0.0315; // radius * 0.075 （radius = 0.42）
const DRUM_PISTON_A_X = -1.2844;
const DRUM_PISTON_B_X = -1.0156;

const scene: SceneDefinition = defineScene({
  id: 'brake-02',
  titleJa: 'ドラム・ブレーキとディスク・ブレーキ',
  titleZh: '鼓式制动与盘式制动',
  camera: { position: [0, 2.0, 4.8], target: [0, 1.0, 0], fov: 45 },
  presets: [
    { id: 'overview', label: '両方を見る', position: [0, 2.0, 4.8], target: [0, 1.0, 0] },
    { id: 'disc', label: 'ディスク・ブレーキ', position: [1.35, 1.5, 2.3], target: [1.15, 0.98, 0] },
    { id: 'drum', label: 'ドラム・ブレーキ', position: [-1.45, 1.5, 2.3], target: [-1.15, 0.98, 0] },
  ],
  params: [
    {
      key: 'type',
      kind: 'select',
      label: 'ブレーキの種類',
      description: '同时显示两种，或只显示盘式（ディスク）/ 鼓式（ドラム）。',
      defaultValue: 'both',
      options: [
        { value: 'both', label: '両方' },
        { value: 'disc', label: 'ディスク・ブレーキ' },
        { value: 'drum', label: 'ドラム・ブレーキ' },
      ],
    },
    {
      key: 'brake',
      kind: 'slider',
      label: 'ブレーキをかける',
      description: '0＝解除（隙間あり）、100＝最大。盘式制动片夹紧制动盘，鼓式制动蹄向外张开压向制动鼓内面。',
      defaultValue: 0,
      min: 0,
      max: 100,
      step: 5,
      unit: '%',
    },
  ],
  hotspots: [
    {
      id: 'disc-rotor',
      labelJa: 'ディスク・ローータ',
      labelZh: '制动盘',
      labelEn: 'disc rotor',
      description: '随车轮一起转动。卡钳内的制动片从两侧夹紧它来制动。',
      position: [1.15, 0.98, 0],
      followPart: true,
    },
    {
      id: 'caliper',
      labelJa: 'キャリパ',
      labelZh: '卡钳（制动钳）',
      labelEn: 'caliper',
      description: '内置制动片，用液压把制动片压向制动盘的两侧。',
      position: [1.6, 1.35, 0],
      followPart: true,
    },
    {
      id: 'brake-pad',
      labelJa: 'ブレーキ・パッド',
      labelZh: '制动片（刹车片）',
      labelEn: 'brake pad',
      description: '被液压推向制动盘夹紧。检查时要确认剩余厚度（磨损程度），磨损超过极限就更换。',
      position: [1.6, 1.35, 0.1],
      followPart: true,
    },
    {
      id: 'brake-drum',
      labelJa: 'ブレーキ・ドラム',
      labelZh: '制动鼓',
      labelEn: 'brake drum',
      description: '随车轮一起转动。内侧面被制动蹄上的摩擦衬片压紧来制动。',
      position: [-1.15, 0.98, 0],
      followPart: true,
    },
    {
      id: 'brake-shoe',
      labelJa: 'ブレーキ・シュー',
      labelZh: '制动蹄',
      labelEn: 'brake shoe',
      description: '轮缸的液压把制动蹄向外张开，压向制动鼓内侧面。',
      position: [-1.4, 1.0, 0.05],
      followPart: true,
    },
    {
      id: 'lining',
      labelJa: 'ライニング',
      labelZh: '摩擦衬片',
      labelEn: 'lining',
      description: '贴在制动蹄外侧的摩擦材料，被压紧在制动鼓内面上产生制动力。',
      position: [-1.4, 1.2, 0.05],
      followPart: true,
    },
    {
      id: 'drum-wheel-cylinder',
      labelJa: 'ホイール・シリンダ',
      labelZh: '轮缸',
      labelEn: 'wheel cylinder',
      description: '鼓式制动里用液压把制动蹄向外推开的缸。检查时也要看有无漏液。',
      position: [-1.15, 1.26, 0],
      followPart: true,
    },
  ],
  steps: [
    {
      id: 'step-overview',
      label: '2つのブレーキ',
      captionZh: '左：鼓式（制动蹄从内侧压紧制动鼓）；右：盘式（制动片从两侧夹紧制动盘）。',
      captionJa: '左がドラム・ブレーキ、右がディスク・ブレーキ。',
      presetId: 'overview',
      params: { type: 'both', brake: 0 },
      highlight: ['disc-rotor', 'brake-drum'],
    },
    {
      id: 'step-disc',
      label: 'ディスク・ブレーキ',
      captionZh: '液压把卡钳内的制动片压向制动盘两侧，结构简单、散热好、排水好，乘用车前轮多用盘式。',
      captionJa: 'キャリパの中のブレーキ・パッドをディスク・ローータの両側から挟みつけて制動する。',
      presetId: 'disc',
      params: { type: 'disc', brake: 70 },
      highlight: ['caliper', 'brake-pad'],
    },
    {
      id: 'step-drum',
      label: 'ドラム・ブレーキ',
      captionZh: '轮缸推动制动蹄张开，摩擦衬片压向制动鼓内面。零件多、不易散热，但封闭结构不易受泥水影响，也常用于驻车制动。',
      captionJa: 'ホイール・シリンダの油圧でシューを外側へ押し付け、ライニングをドラム内面に押し当てる。',
      presetId: 'drum',
      params: { type: 'drum', brake: 70 },
      highlight: ['brake-shoe', 'lining'],
    },
    {
      id: 'step-friction',
      label: '摩擦と発熱',
      captionZh: '加大制动：制动片夹紧、制动蹄张开，摩擦面升温发光，车轮减速（动能变热能）。',
      captionJa: '強く制動すると摩擦面が熱くなり、車輪が減速する。',
      presetId: 'overview',
      params: { type: 'both', brake: 100 },
      highlight: ['brake-pad', 'brake-shoe'],
    },
  ],


  async build(ctx): Promise<SceneInstance> {
    const mats = createMaterials();
    /** 摩擦発熱（暗い状態で作成し、update で emissive を上げる） */
    const heatMat = createGlowMaterial(PALETTE.hot, 0.05, { opacity: 0.4, transparent: true });

    /* ---------------- Sculta モデル：ディスク側 / ドラム側 ---------------- */
    const model = await loadScultaModel('brake-02', {
      mats,
      rootName: 'brake-02-root',
      materials: { heatGlow: heatMat },
      bindings: {
        disc_slot: { noPartId: true, pivot: [DISC_SLOT_X, 0, 0] },
        drum_slot: { noPartId: true, pivot: [DRUM_SLOT_X, 0, 0] },
        disc_rotor: { partId: 'disc-rotor', pivot: DISC_CENTER },
        disc_heat: { noPartId: true, pivot: DISC_CENTER },
        disc_caliper_body: { partId: 'caliper', pivot: [1.38759, 1.18759, 0] },
        disc_pad_a: { partId: 'brake-pad', pivot: [DISC_PAD_POSITION[0], DISC_PAD_POSITION[1], -PAD_REST_Z] },
        disc_pad_b: { partId: 'brake-pad', pivot: [DISC_PAD_POSITION[0], DISC_PAD_POSITION[1], PAD_REST_Z] },
        drum_spin: { partId: 'brake-drum', pivot: DRUM_CENTER },
        drum_heat: { noPartId: true, pivot: DRUM_CENTER },
        shoe_left: { partId: 'brake-shoe', pivot: [DRUM_SHOE_LEFT_X, 0.95, 0.015] },
        shoe_lining_l: { partId: 'lining', pivot: [-1.4692, 0.95, 0.015] },
        shoe_right: { noPartId: true, pivot: [DRUM_SHOE_RIGHT_X, 0.95, 0.015] },
        drum_wc_house: { partId: 'drum-wheel-cylinder', pivot: [-1.15, 1.2608, 0.01] },
        drum_wc_piston_a: { noPartId: true, pivot: [DRUM_PISTON_A_X, 1.2608, 0.01] },
        drum_wc_piston_b: { noPartId: true, pivot: [DRUM_PISTON_B_X, 1.2608, 0.01] },
      },
      hotspots: ctx.hotspots,
    });
    const root = model.root;

    /** スロット（表示切替時は子ごと視界の外へ沈める） */
    const discSlot = model.find('disc_slot');
    const drumSlot = model.find('drum_slot');
    const discRotor = model.find('disc_rotor');
    const discHeat = model.find('disc_heat');
    const discPadA = model.find('disc_pad_a');
    const discPadB = model.find('disc_pad_b');
    const drumSpin = model.find('drum_spin');
    const drumHeat = model.find('drum_heat');
    const shoeLeft = model.find('shoe_left');
    const shoeRight = model.find('shoe_right');
    const drumPistonA = model.find('drum_wc_piston_a');
    const drumPistonB = model.find('drum_wc_piston_b');

    /* ---------------- 仪表 + 说明板 ---------------- */
    const gauge = createGauge({
      title: '制動力',
      unit: '%',
      min: 0,
      max: 100,
      value: 0,
      mode: 'bar',
      ranges: [
        { to: 40, color: '#58c4dc' },
        { to: 100, color: '#f5a524' },
      ],
      width: 0.8,
      position: [-2.25, 1.72, -1.3],
    });
    root.add(gauge.group);

    const plate = createPlate({
      title: '2つのブレーキ',
      lines: [
        'ドラム：シューを内側から押し付ける',
        'ディスク：パッドでローータを両側から挟む',
        '点検ではパッド／ライニングの残り厚さを見る',
      ],
      width: 1.45,
      lamp: 'cyan',
      position: [0.7, 1.85, -1.3],
    });
    root.add(plate.group);

    /* ---------------- 帧更新 ---------------- */
    let spinAngle = 0;
    let plateSig = '';
    const update = (dt: number, elapsed: number, params: SceneParams): void => {
      const type = String(params.type ?? 'both');
      const brake = frac(params, 'brake', 0);

      const showDisc = type !== 'drum';
      const showDrum = type !== 'disc';
      setSlot(discSlot, showDisc);
      setSlot(drumSlot, showDrum);

      // 盤式：制动片がローータを両側から挟む
      const clearance = (1 - brake) * PAD_CLEARANCE;
      discPadA.position.z = -(PAD_GAP + clearance);
      discPadB.position.z = PAD_GAP + clearance;
      setGlow([discHeat], 0.03 + brake * 1.6);

      // 鼓式：制动蹄が外側へ張り出し、ホイール・シリンダのピストンが押し出す
      const out = brake * DRUM_SHOE_OUT;
      shoeLeft.position.x = DRUM_SHOE_LEFT_X - out;
      shoeRight.position.x = DRUM_SHOE_RIGHT_X + out;
      drumPistonA.position.x = DRUM_PISTON_A_X - out * 0.5;
      drumPistonB.position.x = DRUM_PISTON_B_X + out * 0.5;
      setGlow([drumHeat], 0.03 + brake * 1.3);

      // 車輪の回転は制動で落ちる（示意）
      spinAngle += dt * 1.6 * (1 - brake * 0.94);
      discRotor.rotation.z = spinAngle;
      drumSpin.rotation.z = -spinAngle;

      gauge.update(brake * 100);

      const sig = `${type}`;
      if (sig !== plateSig) {
        plateSig = sig;
        if (type === 'disc') {
          plate.setText('ディスク・ブレーキ', [
            '放熱性がよく、水を振り切りやすい',
            '耐熱・耐水で効きが安定',
            '構造が簡単で点検しやすく、乗用車の主流',
          ]);
          plate.setLamp('green');
        } else if (type === 'drum') {
          plate.setText('ドラム・ブレーキ', [
            '部品が多く、熱に弱い面がある',
            '構造が閉じているので泥や水の影響を受けにくい',
            '駐車ブレーキに使われることも多い',
          ]);
          plate.setLamp('amber');
        } else {
          plate.setText('2つのブレーキ', [
            'ドラム：シューを内側から押し付ける',
            'ディスク：パッドでローータを両側から挟む',
            '点検ではパッド／ライニングの残り厚さを見る',
          ]);
          plate.setLamp('cyan');
        }
      }
      void elapsed;
    };

    update(0, 0, {});

    return {
      root,
      update,
      dispose(): void {
        gauge.dispose();
        plate.dispose();
        disposeMaterials(mats);
        heatMat.dispose();
        disposeObject(root);
      },
    };
  },
});

export default scene;
