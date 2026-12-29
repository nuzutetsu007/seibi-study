/**
 * brake-03 ブレーキ液と点検・整備
 * 储液罐（上下限）/ 制动液（DOT 指定種類）/ 主缸 → 管路 → 卡钳（放气螺钉 + 排气管），
 * 参数驱动：液位、エア抜き（空气泡从管路经ブリーダ排出）、パッド摩耗、液漏れ。
 *
 * 静的形状は Sculta モデル（models/scenes/brake-03.sculta）から読み込む。
 * three.js 側は液位スケール・パッド摩耗スケール・表示切替・空気泡の流れ（Points）・ゲージ・説明板のみ。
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
import { flag, frac } from './brakes';

/** 液量检查的上下限（% 刻度：30 = MIN、80 = MAX） */
const MIN_LEVEL = 0.3;
const MAX_LEVEL = 0.8;
/** リザーバ液面の可動高さ（= height 0.3 × 0.9） */
const LIQUID_MAX_HEIGHT = 0.27;
/** リザーバ液の底面 Y */
const LIQUID_BASE_Y = 1.185;
/** 制动片の初期 Z 位置（setBrake(0.5) 後の値） */
const PAD_Z = 0.058;

/** 配管の中心線（three 座標） */
const LINE_PATH: [number, number, number][] = [
  [-1.1, 1.18, -0.55],
  [-0.75, 1.3, -0.35],
  [0.0, 1.26, 0.02],
  [0.85, 1.1, 0.16],
  [1.35, 1.16, 0.1],
  [1.7, 1.28, 0.03],
];
/** ブリーダ → 接液ボトルの排油ホース（three 座標） */
const HOSE_PATH: [number, number, number][] = [
  [1.75, 1.36, 0.02],
  [1.92, 1.05, 0.14],
  [2.08, 0.6, 0.14],
  [2.12, 0.34, 0.12],
];

const scene: SceneDefinition = defineScene({
  id: 'brake-03',
  titleJa: 'ブレーキ液と点検・整備',
  titleZh: '制动液与检查保养',
  camera: { position: [0.4, 2.2, 5.0], target: [0, 1.0, -0.1], fov: 45 },
  presets: [
    { id: 'overview', label: '全体', position: [0.4, 2.2, 5.0], target: [0, 1.0, -0.1] },
    {
      id: 'reservoir',
      label: 'リザーバ・タンク',
      position: [-0.75, 1.75, 2.1],
      target: [-1.3, 1.22, -0.5],
    },
    { id: 'wheel', label: 'ブリーダとパッド', position: [2.5, 1.5, 2.6], target: [1.6, 1.05, 0] },
  ],
  params: [
    {
      key: 'fluidLevel',
      kind: 'slider',
      label: 'ブレーキ液量',
      description: '储液罐液位（%）。日常检查要确认液量在上限（MAX）与下限（MIN）之间。',
      defaultValue: 60,
      min: 0,
      max: 100,
      step: 5,
      unit: '%',
    },
    {
      key: 'bleed',
      kind: 'slider',
      label: 'エア抜き（進捗）',
      description: '0＝管路に空気が残り踏板ふわふわ、100＝エア抜き完了で空気が抜けている。',
      defaultValue: 0,
      min: 0,
      max: 100,
      step: 10,
      unit: '%',
    },
    {
      key: 'wear',
      kind: 'slider',
      label: 'パッドの摩耗',
      description: '0＝新品、100＝最大摩耗。制动片磨损后摩擦材料变薄，液量也可能随之减少。',
      defaultValue: 10,
      min: 0,
      max: 100,
      step: 5,
      unit: '%',
    },
    {
      key: 'leak',
      kind: 'toggle',
      label: '液漏れ',
      description: '打开＝模拟漏液（卡钳附近出现油迹）。检查要看轮缸、卡钳、软管、管路和主缸周围。',
      defaultValue: false,
    },
  ],
  hotspots: [
    {
      id: 'reservoir-tank',
      labelJa: 'リザーブ・タンク',
      labelZh: '储液罐',
      labelEn: 'reservoir tank',
      description: '日常检查确认制动液量在上限与下限之间。若液量突然减少，要怀疑漏液或制动片磨损。补充时必须用指定种类的同种制动液。',
      position: [-1.3, 1.2, -0.5],
      followPart: true,
    },
    {
      id: 'brake-fluid',
      labelJa: 'ブレーキ液',
      labelZh: '制动液',
      labelEn: 'brake fluid',
      description: '使用汽车指定的种类（DOT3、DOT4 等），不能混用不同种类。制动液吸湿，吸收水分后沸点下降、易气阻，所以即使里程少也要按指定周期更换。',
      position: [-2.0, 0.9, -0.5],
      followPart: true,
    },
    {
      id: 'master-cylinder',
      labelJa: 'マスタ・シリンダ',
      labelZh: '主缸',
      labelEn: 'master cylinder',
      description: '漏液点检的对象之一。制动液沾到车漆会损伤漆面，要用水冲掉。',
      position: [-1.3, 1.0, -0.5],
      followPart: true,
    },
    {
      id: 'brake-hose',
      labelJa: 'ブレーキ・ホース',
      labelZh: '制动软管（管路）',
      labelEn: 'brake hose',
      description: '管路中混入空气时，空气比液体容易被压缩得多，制动力无法正常传递，踩踏板会发软。排出空气的作业叫排气（bleeding）。',
      position: [0.0, 1.3, 0.05],
      followPart: true,
    },
    {
      id: 'bleeder',
      labelJa: 'ブリーダ',
      labelZh: '放气螺钉（排气）',
      labelEn: 'bleeder',
      description: 'エア抜き（排气）时从ブリーダ把空气排出。排气在更换制动液或修理缸体后进行。',
      position: [1.75, 1.3, 0.02],
      followPart: true,
    },
    {
      id: 'brake-pad',
      labelJa: 'ブレーキ・パッド',
      labelZh: '制动片（刹车片）',
      labelEn: 'brake pad',
      description: '液量突然减少时要怀疑制动片磨损。摩耗で摩擦材が薄くなると液量も減る。',
      position: [1.5, 1.05, 0.06],
      followPart: true,
    },
  ],
  steps: [
    {
      id: 'step-overview',
      label: '点検の全体',
      captionZh: '储液罐 → 主缸 → 管路（软管）→ 卡钳 / 制动片：日常检查液量、漏液与混入空气。',
      captionJa: 'リザーバ・タンク → マスタ・シリンダ → 配管 → キャリパの順に点検する。',
      presetId: 'overview',
      params: { fluidLevel: 60, bleed: 0, wear: 10, leak: false },
      highlight: ['reservoir-tank', 'brake-fluid'],
    },
    {
      id: 'step-level-low',
      label: '液量が少ないとき',
      captionZh: '液量低于下限：要怀疑漏液或制动片磨损，补充时必须用指定种类的同种制动液。',
      captionJa: '液量が下限を下回ったら、液漏れやパッドの摩耗を疑う。',
      presetId: 'reservoir',
      params: { fluidLevel: 15, leak: false },
      highlight: ['reservoir-tank'],
    },
    {
      id: 'step-air',
      label: '空気が入っている',
      captionZh: '管路中混入空气：空气容易被压缩，踏板发软（海绵感）、制动力下降。',
      captionJa: '空気は液体よりずっと圧縮されやすいので、ブレーキの力がうまく伝わらない。',
      presetId: 'wheel',
      params: { bleed: 0, leak: false },
      highlight: ['brake-hose', 'bleeder'],
    },
    {
      id: 'step-bleed',
      label: 'エア抜き',
      captionZh: 'エア抜き（排气）：空气经放气螺钉排出。排气在更换制动液或修理缸体后进行。',
      captionJa: 'エア抜きを進めると空気がブリーダから抜けていく。',
      presetId: 'wheel',
      params: { bleed: 100, fluidLevel: 60 },
      highlight: ['bleeder'],
    },
    {
      id: 'step-leak',
      label: '液漏れの点検',
      captionZh: '漏液检查：看轮缸、卡钳、软管、管路以及主缸周围；车轮内侧有湿润痕迹时要注意。',
      captionJa: 'ホイール・シリンダ、キャリパ、ブレーキ・ホース、配管、マスタ・シリンダのまわりを見る。',
      presetId: 'wheel',
      params: { leak: true, fluidLevel: 45 },
      highlight: ['brake-hose', 'brake-pad'],
    },
    {
      id: 'step-wear',
      label: 'パッドの摩耗',
      captionZh: '制动片磨损变薄：摩擦材料剩下的厚度变小，液量也可能下降；踏板发软不能只补充制动液，要检查真正原因。',
      captionJa: 'パッドが摩耗すると摩耗分だけ液量も減る。',
      presetId: 'wheel',
      params: { wear: 90, leak: false, fluidLevel: 60 },
      highlight: ['brake-pad'],
    },
  ],


  async build(ctx): Promise<SceneInstance> {
    const mats = createMaterials();
    /** ブレーキ液（発光アンバー・半透明） */
    const fluidMat = createGlowMaterial(PALETTE.oil, 0.5, { opacity: 0.85, transparent: true });
    /** 摩擦発熱（このシーンでは静的：暗い状態のまま） */
    const heatMat = createGlowMaterial(PALETTE.hot, 0.05, { opacity: 0.4, transparent: true });

    /* ---------------- Sculta モデル：作業台 / 主缸 / リザーバ / ホイール端 / 配管 ---------------- */
    const model = await loadScultaModel('brake-03', {
      mats,
      rootName: 'brake-03-root',
      materials: { brakeFluid: fluidMat, heatGlow: heatMat },
      bindings: {
        master_cylinder: { partId: 'master-cylinder', pivot: [-1.3, 1.0, -0.55] },
        reservoir_tank: { partId: 'reservoir-tank', pivot: [-1.3, 1.16, -0.55] },
        reservoir_liquid: { noPartId: true, pivot: [-1.3, LIQUID_BASE_Y, -0.55] },
        brake_fluid_bottle: { partId: 'brake-fluid', pivot: [-2.0, 0.8, -0.45] },
        brake_line: { partId: 'brake-hose', pivot: [0.0, 1.26, 0.05] },
        bleeder: { partId: 'bleeder', pivot: [1.75, 1.26, 0.02] },
        wheel_pad_a: { partId: 'brake-pad', pivot: [1.75541, 1.23541, -PAD_Z] },
        wheel_pad_b: { partId: 'brake-pad', pivot: [1.75541, 1.23541, PAD_Z] },
        leak_trace: { noPartId: true, pivot: [1.62, 0.012, 0.34] },
      },
      hotspots: ctx.hotspots,
    });
    const root = model.root;

    const reservoirLiquid = model.find('reservoir_liquid');
    const padA = model.find('wheel_pad_a');
    const padB = model.find('wheel_pad_b');
    const leakTrace = model.find('leak_trace');

    /* ---------------- 空气泡（管路内 + 経ブリーダ排出；Points のみ three.js） ---------------- */
    const airFlow = createFlow({
      paths: [LINE_PATH, HOSE_PATH],
      color: 0xdfe6ee,
      count: 10,
      size: 0.05,
      speed: 0.3,
      opacity: 0.95,
      name: 'air-bubbles',
    });
    root.add(airFlow.group);

    /* ---------------- 仪表 + 说明板 ---------------- */
    const gaugeLevel = createGauge({
      title: 'ブレーキ液量',
      unit: '%',
      min: 0,
      max: 100,
      value: 60,
      mode: 'bar',
      ranges: [
        { to: 30, color: '#ff4d4d' },
        { to: 80, color: '#58c4dc' },
        { to: 100, color: '#f5a524' },
      ],
      width: 0.82,
      position: [-2.3, 1.86, -1.2],
    });
    root.add(gaugeLevel.group);

    const gaugeWear = createGauge({
      title: 'パッドの残り厚さ',
      unit: '%',
      min: 0,
      max: 100,
      value: 90,
      mode: 'bar',
      ranges: [
        { to: 20, color: '#ff4d4d' },
        { to: 100, color: '#58c4dc' },
      ],
      width: 0.82,
      position: [-1.3, 1.9, -1.2],
    });
    root.add(gaugeWear.group);

    const plate = createPlate({
      title: '日常点検の結果',
      lines: ['液量は上限と下限の間にある', '空気の混入と液漏れを確認する'],
      width: 1.5,
      lamp: 'green',
      position: [0.5, 1.92, -1.25],
    });
    root.add(plate.group);

    /* ---------------- 帧更新 ---------------- */
    let plateSig = '';
    const update = (_dt: number, elapsed: number, params: SceneParams): void => {
      const level = frac(params, 'fluidLevel', 60);
      const bleed = frac(params, 'bleed', 0);
      const wear = frac(params, 'wear', 10);
      const leak = flag(params, 'leak', false);

      // 液位（底部基準で Y スケール）+ 上下限检查
      reservoirLiquid.visible = level > 0.002;
      reservoirLiquid.scale.y = Math.max(0.001, LIQUID_MAX_HEIGHT * level);
      gaugeLevel.update(level * 100);
      const levelOk = level >= MIN_LEVEL && level <= MAX_LEVEL;

      // 制动片磨损：摩擦材料变薄（沿轴向缩放）
      const padScale = 1 - wear * 0.85;
      padA.scale.z = padScale;
      padB.scale.z = padScale;
      gaugeWear.update((1 - wear) * 100);

      // 空气泡：エア抜き完成で消える
      const airLeft = bleed < 0.95;
      airFlow.setVisible(airLeft);
      airFlow.setOpacity(0.35 + (1 - bleed) * 0.6);
      airFlow.update(elapsed, airLeft ? 0.25 + bleed * 0.7 : 0);

      // 漏液油迹
      leakTrace.visible = leak;

      // 检查结果
      const problems: string[] = [];
      if (leak) problems.push('液漏れに注意：ホイールの内側がぬれていないか');
      if (airLeft) problems.push('空気が残る：ペダルがふわふわ → エア抜きをする');
      if (!levelOk) problems.push('液量が上限と下限の外：液漏れやパッドの摩耗を疑う');
      if (wear > 0.85) problems.push('ブレーキ・パッドの摩耗が進んでいる');
      const goalLine = '補充は指定の同種のブレーキ液（DOT3・DOT4 など）を使う';

      const sig = problems.join('|');
      if (sig !== plateSig) {
        plateSig = sig;
        if (problems.length === 0) {
          plate.setText('日常点検の結果：異常なし', [
            '液量は上限と下限の間にある',
            goalLine,
            '液は吸湿性があるので指定時期に交換する',
          ]);
          plate.setLamp('green');
        } else {
          plate.setText('日常点検の結果：要確認', [problems[0], problems[1] ?? goalLine]);
          plate.setLamp(leak || airLeft ? 'red' : 'amber');
        }
      }
    };

    update(0, 0, {});

    return {
      root,
      update,
      dispose(): void {
        gaugeLevel.dispose();
        gaugeWear.dispose();
        plate.dispose();
        airFlow.dispose();
        disposeMaterials(mats);
        fluidMat.dispose();
        heatMat.dispose();
        disposeObject(root);
      },
    };
  },
});

export default scene;
