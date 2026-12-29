/**
 * drive-01 クラッチの構造と働き（离合器的结构与作用）
 *
 * 场景：飞轮 → 离合器片（摩擦衬片 + 扭转减振弹簧）→ 压盘（膜片弹簧）→ 分离轴承 → 输入轴，
 * 外加离合器踏板。`pedal` 决定分离轴承的行程：踩下 → 膜片弹簧被推 → 离合器片离开飞轮 → 切断动力。
 * 所有结论都来自单元正文（接合/切断、遊び过大/过小、半离合打滑）。
 */
import {
  createGauge,
  createMaterials,
  createPlate,
  defineScene,
  disposeMaterials,
  disposeObject,
  loadScultaModel,
  type PlateLamp,
  type SceneDefinition,
  type SceneInstance,
  type SceneParams,
} from '../../kit';

/* 传动轴方向（装配体局部 +Z → 世界 +X）上的关键位置 */
const FLYWHEEL_Z = -0.55;
const DISC_ENGAGED_Z = -0.46;
const DISC_TRAVEL = 0.12; // 分离时离合器片远离飞轮的行程
const BEARING_REST_Z = -0.15;
const BEARING_TRAVEL = 0.14; // 踩下踏板时分离轴承压向膜片弹簧的行程

const scene: SceneDefinition = defineScene({
  id: 'drive-01',
  titleJa: 'クラッチの構造と働き',
  titleZh: '离合器的结构与作用',
  camera: { position: [3.4, 2.2, 4.6], target: [-0.1, 1.0, 0], fov: 45 },
  presets: [
    { id: 'overview', label: '全体', position: [3.4, 2.2, 4.6], target: [-0.1, 1.0, 0] },
    { id: 'engaged', label: 'クラッチ部の近接', position: [1.7, 1.45, 2.5], target: [-0.35, 1.02, 0] },
    { id: 'pedal', label: 'ペダルとレリーズ・ベアリング', position: [-0.3, 1.05, 2.9], target: [-0.45, 0.85, 0.4] },
  ],
  params: [
    {
      key: 'pedal',
      kind: 'slider',
      label: 'クラッチ・ペダル',
      description: '踏板踩下的量。踩到底（100%）时切断动力；松开时靠弹簧力把离合器片压紧在飞轮上。',
      defaultValue: 0,
      min: 0,
      max: 100,
      step: 5,
      unit: '%',
    },
    {
      key: 'play',
      kind: 'slider',
      label: '遊び（自由行程）',
      description: '踏板自由行程：稍微踩下而离合器尚未分离的那一段。过大 → 离合器切不开、难换挡；过小 → 易打滑。',
      defaultValue: 8,
      min: 0,
      max: 25,
      step: 1,
      unit: '%',
    },
  ],
  hotspots: [
    {
      id: 'flywheel',
      labelJa: 'フライホイール',
      labelZh: '飞轮',
      labelEn: 'flywheel',
      description:
        '摩擦离合器由飞轮、离合器片、压盘、膜片弹簧、分离轴承等组成。发动机一侧的飞轮与离合器片压紧，通过摩擦力传递动力。',
      position: [-0.55, 1.05, 0],
      followPart: true,
    },
    {
      id: 'clutch-disc',
      labelJa: 'クラッチ・ディスク',
      labelZh: '离合器片（从动盘）',
      labelEn: 'clutch disc',
      description:
        '离合器片两面装有摩擦材料制成的摩擦衬片。松开踏板时被压紧在飞轮上传递动力，踩下踏板时离开飞轮。',
      position: [-0.46, 1.05, 0],
      followPart: true,
    },
    {
      id: 'clutch-facing',
      labelJa: 'クラッチ・フェーシング',
      labelZh: '摩擦衬片',
      labelEn: 'clutch facing',
      description:
        '装在离合器片两面的摩擦材料。检查时要查看磨损量、是否沾油；磨损或沾油会造成起步抖动。',
      position: [-0.44, 1.3, 0],
      followPart: true,
    },
    {
      id: 'pressure-plate',
      labelJa: 'プレッシャ・プレート',
      labelZh: '压盘',
      labelEn: 'pressure plate',
      description:
        '压盘与膜片弹簧装在压盘盖内。松开踏板时靠弹簧的力把离合器片压紧在飞轮上。',
      position: [-0.34, 1.05, 0],
      followPart: true,
    },
    {
      id: 'diaphragm-spring',
      labelJa: 'ダイアフラム・スプリング',
      labelZh: '膜片弹簧',
      labelEn: 'diaphragm spring',
      description: '踩下踏板时，分离轴承推动膜片弹簧中央，使离合器片离开飞轮而切断动力。',
      position: [-0.28, 1.05, 0],
      followPart: true,
    },
    {
      id: 'release-bearing',
      labelJa: 'レリーズ・ベアリング',
      labelZh: '分离轴承',
      labelEn: 'release bearing',
      description:
        '踩下踏板时，分离轴承推动膜片弹簧的中央。异响多由分离轴承或弹簧磨损等引起，检查时看它的转动与磨损。',
      position: [-0.15, 1.05, 0],
      followPart: true,
    },
    {
      id: 'clutch-pedal',
      labelJa: 'クラッチ・ペダル',
      labelZh: '离合器踏板',
      labelEn: 'clutch pedal',
      description:
        '踏板有「遊び（自由行程）」：稍微踩下而离合器尚未分离的那一段。过大时离合器不能完全分离、难以换挡；过小时容易打滑、使摩擦衬片磨损或烧蚀。',
      position: [-0.55, 0.55, 0.85],
      followPart: true,
    },
  ],
  steps: [
    {
      id: 'step-overview',
      label: '全体を見る',
      captionZh:
        '离合器装在发动机与变速器之间：飞轮 → 离合器片 → 压盘（膜片弹簧）→ 分离轴承，后接变速器的输入轴。',
      captionJa: 'クラッチはエンジンとトランスミッションの間にあり、動力を伝えたり切ったりする。',
      presetId: 'overview',
      params: { pedal: 0, play: 8 },
      highlight: ['flywheel', 'clutch-disc', 'pressure-plate'],
    },
    {
      id: 'step-engaged',
      label: '接合しているとき',
      captionZh: '松开踏板时，靠弹簧的力把离合器片压紧在飞轮上，通过摩擦力传递动力：离合器片与输入轴跟着飞轮一起转。',
      captionJa: 'ペダルを離すと、スプリングの力でディスクがフライホイールに押し付けられる。',
      presetId: 'engaged',
      params: { pedal: 0, play: 8 },
      highlight: ['clutch-disc', 'clutch-facing'],
    },
    {
      id: 'step-play',
      label: '遊びの区間',
      captionZh: '踏板有自由行程：稍微踩下踏板而离合器尚未分离。这时分离轴承还没有推动膜片弹簧中央，动力仍在传递。',
      captionJa: 'クラッチ・ペダルには遊びがあり、少し踏んでもクラッチは切れない。',
      presetId: 'engaged',
      params: { pedal: 8, play: 10 },
      highlight: ['clutch-pedal', 'release-bearing'],
    },
    {
      id: 'step-slip',
      label: '半クラッチ（滑り）',
      captionZh: '踏板踩到一半时，摩擦面一边滑动一边传力。自由行程过小时离合器容易打滑，摩擦衬片会磨损或烧蚀。',
      captionJa: '遊びが小さすぎるとクラッチが滑りやすくなり、フェーシングが摩耗・焼損する。',
      presetId: 'engaged',
      params: { pedal: 40, play: 8 },
      highlight: ['clutch-facing'],
    },
    {
      id: 'step-cut',
      label: '踏み込んで切る',
      captionZh: '踩下踏板时，分离轴承推动膜片弹簧中央，使离合器片离开飞轮，切断动力：变速器输入轴随之停止转动。',
      captionJa: 'ペダルを踏むと、レリーズ・ベアリングがダイアフラム・スプリングを押し、動力が切れる。',
      presetId: 'overview',
      params: { pedal: 100, play: 8 },
      highlight: ['release-bearing', 'diaphragm-spring'],
    },
  ],

  async build(ctx): Promise<SceneInstance> {
    const mats = createMaterials();

    /* ---------------- Sculta 模型：地板 + 离合器总成 + 踏板 ---------------- */
    const model = await loadScultaModel('drive-01', {
      mats,
      rootName: 'drive-01-root',
      bindings: {
        flywheel: { partId: 'flywheel', pivot: [FLYWHEEL_Z, 1.05, 0] },
        clutch_disc: { partId: 'clutch-disc', pivot: [DISC_ENGAGED_Z, 1.05, 0] },
        clutch_facing: 'clutch-facing',
        clutch_facing_b: 'clutch-facing',
        pressure_plate: { partId: 'pressure-plate', pivot: [-0.34, 1.05, 0] },
        diaphragm_spring: { partId: 'diaphragm-spring', pivot: [-0.285, 1.05, 0] },
        release_bearing: { partId: 'release-bearing', pivot: [BEARING_REST_Z, 1.05, 0] },
        input_shaft: { noPartId: true, pivot: [0, 1.05, 0] },
        clutch_pedal: { partId: 'clutch-pedal', pivot: [-0.62, 0.82, 0.95] },
      },
      hotspots: ctx.hotspots,
    });
    const root = model.root;

    const flywheel = model.find('flywheel');
    const disc = model.find('clutch_disc');
    const pressure = model.find('pressure_plate');
    const diaphragm = model.find('diaphragm_spring');
    const release = model.find('release_bearing');
    const inputShaft = model.find('input_shaft');
    const pedal = model.find('clutch_pedal');

    /* ---------------- 仪表 / 说明板 ---------------- */
    const gauge = createGauge({
      title: '動力の伝達',
      unit: '%',
      min: 0,
      max: 100,
      value: 100,
      mode: 'bar',
      color: '#58c4dc',
      width: 0.95,
      position: [-1.35, 1.75, -0.65],
    });
    root.add(gauge.group);

    const plate = createPlate({
      title: 'クラッチ：接合',
      lines: ['クラッチ・ディスクがフライホイールに押し付けられ、摩擦力で動力を伝える'],
      width: 1.25,
      lamp: 'green',
      position: [1.3, 1.7, -0.65],
    });
    root.add(plate.group);

    /* ---------------- 帧更新 ---------------- */
    let enginePhase = 0; // 发动机侧（飞轮 / 压盘 / 膜片弹簧）
    let discPhase = 0; // 离合器片 + 输入轴（经花键相连）
    let lastKey = '';

    const update = (dt: number, _elapsed: number, params: SceneParams): void => {
      const pedalPct = Math.min(100, Math.max(0, Number(params.pedal ?? 0)));
      const play = Math.min(25, Math.max(0, Number(params.play ?? 8)));
      // 自由行程内不分离；分离到 100% 需要踩过 play 之后 80% 的行程
      const sep = Math.min(1, Math.max(0, (pedalPct - play) / 80));
      const engineSpeed = 2.4;
      enginePhase += dt * engineSpeed;
      discPhase += dt * engineSpeed * (1 - sep);

      // 总成轴线 = 世界 X（装配体局部 +Z）
      flywheel.rotation.x = enginePhase;
      pressure.rotation.x = enginePhase;
      diaphragm.rotation.x = enginePhase;
      disc.rotation.x = discPhase;
      inputShaft.rotation.x = discPhase;

      // 分离轴承沿轴向压向膜片弹簧中央；离合器片被释放后离开飞轮
      release.position.x = BEARING_REST_Z - BEARING_TRAVEL * sep;
      disc.position.x = DISC_ENGAGED_Z + DISC_TRAVEL * Math.min(1, sep * 1.6);
      pedal.rotation.z = 0.5 * (pedalPct / 100);

      gauge.update((1 - sep) * 100);

      // 说明板（只在状态变化时重绘）
      let key: string;
      let title: string;
      let lines: string[];
      let lamp: PlateLamp;
      if (play < 3) {
        key = 'play-small';
        title = '遊びが小さすぎる';
        lines = [
          'クラッチが滑りやすくなり、フェーシングが摩耗・焼損する',
          '異音はレリーズ・ベアリングやスプリングの摩耗などが原因',
        ];
        lamp = 'red';
      } else if (play > 18) {
        key = 'play-large';
        title = '遊びが大きすぎる';
        lines = ['クラッチが完全に切れず、変速しにくくなる', '点検では遊びとフェーシングの摩耗量を調べる'];
        lamp = 'amber';
      } else if (sep < 0.03) {
        key = 'engaged';
        title = 'クラッチ：接合';
        lines = ['クラッチ・ディスクがフライホイールに押し付けられ、摩擦力で動力を伝える'];
        lamp = 'green';
      } else if (sep > 0.97) {
        key = 'released';
        title = 'クラッチ：切断';
        lines = [
          'レリーズ・ベアリングがダイアフラム・スプリングの中央を押し、ディスクがフライホイールから離れる',
          '動力が切れて、変速機の入力軸は回らない',
        ];
        lamp = 'cyan';
      } else {
        key = 'slip';
        title = 'クラッチ：半クラッチ（滑り）';
        lines = ['摩擦面が滑りながら動力を伝えている', '滑り続けるとフェーシングが摩耗・焼損する'];
        lamp = 'amber';
      }
      if (key !== lastKey) {
        lastKey = key;
        plate.setText(title, lines);
        plate.setLamp(lamp);
      }
    };

    update(0, 0, { pedal: 0, play: 8 });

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
