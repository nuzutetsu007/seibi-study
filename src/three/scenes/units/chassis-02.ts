/**
 * chassis-02 サスペンション（悬架）
 *
 * 左右に 2 台を並べて比較：
 *  - 画面奥（z = −ASSEMBLY_Z）：ストラット式（独立懸架）。コイル・スプリング + ショック・アブソーバ
 *    （一体のストラット）+ ロア・アーム + スタビライザ。左右の車輪が別々に動く。
 *  - 画面手前（z = ＋ASSEMBLY_Z）：リーフ・スプリング（車軸懸架）。板ばね + 車軸。左右の車輪は
 *    車軸でつながって一緒に動く。
 * パラメータ `travel` で車輪を上下（圧縮）させ、スプリング・ショック・アブソーバ・ロア・アームが動く。
 * `road` で路面の凹凸（片側だけ）を与え、独立懸架と車軸懸架の違いを見る。
 *
 * 3D の内容はすべてユニット本文の結論の範囲（コイル/リーフ・スプリング、ショック・アブソーバは
 * ばねとは別の部品、ストラット式/リンク式、独立懸架/車軸懸架、スタビライザ、点検項目）。
 */
import * as THREE from 'three';
import {
  createMaterials,
  defineScene,
  disposeMaterials,
  disposeObject,
  loadScultaModel,
  type SceneDefinition,
  type SceneInstance,
  type SceneParams,
} from '../../kit';

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** 2 台を並べるときの z 間隔 */
const ASSEMBLY_Z = 1.3;
/** 隠すときの退避位置（画面外に出す。ラベルも一緒に外れる） */
const PARKED_Y = -40;
/** travel 100% のときの車輪の持ち上がり量（m） */
const TRAVEL_MAX = 0.09;
/** 路面の凹凸の振幅（m） */
const ROAD_BUMP = 0.045;

/* ---------------- ストラットの寸法（Sculta モデルと一致させる） ---------------- */
/** ロア・アームの内側ピボット（高さ / z オフセット） */
const STRUT_PIVOT_Y = 0.28;
const STRUT_PIVOT_Z = 0.16;
/** ピボットから車輪中心までのアーム長（z 方向の水平距離） */
const STRUT_ARM_DZ = 0.44;
/** ばね受けの位置（ピボットからの z 距離）と高さオフセット */
const STRUT_SEAT_Z = 0.34;
const STRUT_SEAT_DY = 0.16;
/** ばね上端（ボデー側）の高さ */
const STRUT_TOP_Y = 0.98;
/** 無負荷時の車輪中心高さ */
const WHEEL_REST_Y = 0.30;
/** 無負荷時のばね長（= 0.98 − 0.45545） */
const SPRING_REST_LENGTH = 0.52455;
/** ロッド上端（シリンダ内）の高さ */
const ROD_TOP = STRUT_TOP_Y - 0.10;
/** ストラット式の組み立て位置（three z） */
const STRUT_Z = -ASSEMBLY_Z;

const scene: SceneDefinition = defineScene({
  id: 'chassis-02',
  titleJa: 'サスペンション',
  titleZh: '悬架',
  camera: { position: [3.4, 2.1, 3.4], target: [0, 0.55, 0], fov: 45 },
  presets: [
    { id: 'overview', label: '2つの形式を並べる', position: [3.4, 2.1, 3.4], target: [0, 0.55, 0] },
    { id: 'strut', label: 'ストラット式', position: [2.6, 1.4, 2.8], target: [0, 0.55, 0] },
    { id: 'leaf', label: 'リーフ・スプリング', position: [2.6, 1.4, 2.8], target: [0, 0.55, 0] },
    { id: 'stabilizer', label: 'スタビライザ', position: [1.5, 1.0, 2.1], target: [-0.2, 0.6, 0] },
  ],
  params: [
    {
      key: 'type',
      kind: 'select',
      label: '懸架の形式',
      description: 'ストラット式（独立懸架・乗用車の前輪）とリーフ・スプリング（車軸懸架）を切り替えて比べる。',
      defaultValue: 'both',
      options: [
        { value: 'both', label: '並べて比較' },
        { value: 'strut', label: 'ストラット式（独立懸架）' },
        { value: 'leaf', label: 'リーフ・スプリング（車軸懸架）' },
      ],
    },
    {
      key: 'travel',
      kind: 'slider',
      label: 'ホイール・トラベル',
      description:
        '車輪を上へ持ち上げる量（圧縮＝バンプ）。スプリングが縮み、ショック・アブソーバのロッドが出入りし、ロア・アームが回る。',
      defaultValue: 0,
      min: 0,
      max: 100,
      step: 5,
      unit: '%',
    },
    {
      key: 'road',
      kind: 'toggle',
      label: '路面の凹凸',
      description:
        '片側の車輪に路面の凹凸（上下動）を与える。独立懸架では片側だけが動き、車軸懸架では車軸ごと左右が一緒に動く。',
      defaultValue: false,
    },
  ],
  hotspots: [
    {
      id: 'strut',
      labelJa: 'ストラット式',
      labelZh: '支柱式',
      description: '把弹簧和减振器组合在一起的结构，常用于乘用车前轮。',
      position: [0.0, 1.12, -1.3],
      followPart: true,
    },
    {
      id: 'coil-spring',
      labelJa: 'コイル・スプリング',
      labelZh: '螺旋弹簧',
      labelEn: 'coil spring',
      description: '把粗钢丝卷成螺旋状的弹簧，多用于乘用车。检查时看有无折断、疲劳松弛。',
      position: [0.0, 0.8, -0.78],
      followPart: true,
    },
    {
      id: 'shock-absorber',
      labelJa: 'ショック・アブソーバ',
      labelZh: '减振器',
      labelEn: 'shock absorber',
      description: '迅速制止弹簧摆动的部件；它和弹簧是不同的零件。检查时看有无漏油。',
      position: [0.0, 0.92, -1.82],
      followPart: true,
    },
    {
      id: 'lower-arm',
      labelJa: 'ロア・アーム',
      labelZh: '下摆臂',
      description:
        '连接车轮与车身的连杆（摆臂）。连杆式后悬架用多根连杆支撑后轮；检查时确认安装部位有无松动。',
      position: [0.0, 0.28, -0.88],
      followPart: true,
    },
    {
      id: 'stabilizer',
      labelJa: 'スタビライザ',
      labelZh: '稳定杆',
      labelEn: 'stabilizer',
      description: '抑制转弯时车身倾斜（侧倾）的部件。',
      position: [-0.28, 0.88, -1.3],
      followPart: true,
    },
    {
      id: 'independent',
      labelJa: '独立懸架',
      labelZh: '独立悬架',
      description: '左右车轮各自独立上下运动的方式，不易受路面凹凸影响，多用于乘用车前轮。',
      position: [0.44, 0.58, -1.3],
      followPart: true,
    },
    {
      id: 'leaf-spring',
      labelJa: 'リーフ・スプリング',
      labelZh: '钢板弹簧',
      labelEn: 'leaf spring',
      description: '板簧，耐得住货物重量，因此用于小型卡车等。',
      position: [0.3, 0.52, 1.64],
      followPart: true,
    },
    {
      id: 'axle',
      labelJa: '車軸',
      labelZh: '车轴（整体桥）',
      description:
        '车轴悬架：左右车轮通过车轴连在一起、一起运动。结构简单、耐载荷，用于卡车后轮等。',
      position: [0.0, 0.3, 1.58],
      followPart: true,
    },
  ],
  steps: [
    {
      id: 'step-overview',
      label: 'サスペンションの役割',
      captionZh:
        '悬架位于车轮与车身之间，缓和来自路面的冲击；同时把车轮紧紧压向路面，改善乘坐舒适性和操纵稳定性。',
      captionJa: '車輪と車体の間にあって、路面からの衝撃をやわらげる。',
      presetId: 'overview',
      params: { type: 'both', travel: 0, road: false },
      highlight: ['coil-spring', 'leaf-spring'],
    },
    {
      id: 'step-strut',
      label: 'ストラット式（独立懸架）',
      captionZh:
        '支柱式把弹簧和减振器组合在一起，常用于乘用车前轮。拖动「车轮行程」滑杆：螺旋弹簧压缩、减振器杆缩入、下摆臂转动。',
      captionJa: 'ばねとショック・アブソーバを組み合わせた構造で、乗用車の前輪によく使われる。',
      presetId: 'strut',
      params: { type: 'strut', travel: 70, road: false },
      highlight: ['strut', 'coil-spring', 'shock-absorber', 'lower-arm'],
    },
    {
      id: 'step-shock',
      label: 'ばねとショック・アブソーバは別物',
      captionZh:
        '弹簧（螺旋弹簧）负责承受冲击；减振器负责迅速制止弹簧的摆动，两者是不同的零件。检查时看弹簧折断/松弛、减振器漏油。',
      captionJa: 'ショック・アブソーバは、ばねの揺れをすばやく止める別の部品。',
      presetId: 'strut',
      params: { type: 'strut', travel: 40, road: true },
      highlight: ['coil-spring', 'shock-absorber'],
    },
    {
      id: 'step-leaf',
      label: 'リーフ・スプリング（車軸懸架）',
      captionZh:
        '钢板弹簧是板簧，耐得住货物重量，用于小型卡车等。车轴悬架左右车轮通过车轴相连、一起运动，结构简单耐载，用于卡车后轮。',
      captionJa: '板ばねは荷物の重さに強く、小型トラックなどに使われる。',
      presetId: 'leaf',
      params: { type: 'leaf', travel: 70, road: false },
      highlight: ['leaf-spring', 'axle'],
    },
    {
      id: 'step-road',
      label: '路面の凹凸と独立懸架',
      captionZh:
        '打开「路面凹凸」：独立悬架只有一侧车轮上下运动，不易受路面凹凸影响；车轴悬架左右通过车轴连在一起、一起运动。',
      captionJa: '独立懸架は左右が別々に動き、車軸懸架は車軸でつながって一緒に動く。',
      presetId: 'overview',
      params: { type: 'both', travel: 0, road: true },
      highlight: ['independent', 'axle'],
    },
    {
      id: 'step-stabilizer',
      label: 'スタビライザ',
      captionZh: '另外还有抑制转弯时车身倾斜（侧倾）的稳定杆。检查时还要看弹簧有无折断、疲劳松弛，减振器有无漏油，安装部位有无松动。',
      captionJa: '旋回時の車体の傾き（ロール）を抑えるスタビライザもある。',
      presetId: 'stabilizer',
      params: { type: 'strut', travel: 0, road: false },
      highlight: ['stabilizer'],
    },
  ],

  async build(ctx): Promise<SceneInstance> {
    const mats = createMaterials();

    /* ---------------- Sculta モデル（工位 + ストラット式 + 車軸懸架） ---------------- */
    const model = await loadScultaModel('chassis-02', {
      mats,
      rootName: 'chassis-02-root',
      bindings: {
        // 2 台の並べ替え・退避
        strut_assembly: { noPartId: true, pivot: [0, 0, STRUT_Z] },
        leaf_assembly: { noPartId: true, pivot: [0, 0, ASSEMBLY_Z] },
        // ストラット式（独立懸架）
        strut_arms: { partId: 'lower-arm', pivot: [0, 0.28, -0.88] },
        strut_arm_l: { noPartId: true, pivot: [0, STRUT_PIVOT_Y, STRUT_Z - STRUT_PIVOT_Z] },
        strut_arm_r: { noPartId: true, pivot: [0, STRUT_PIVOT_Y, STRUT_Z + STRUT_PIVOT_Z] },
        strut_springs: { partId: 'coil-spring', pivot: [0, 0.8, -0.78] },
        strut_spring_l: { noPartId: true, pivot: [0, STRUT_TOP_Y - SPRING_REST_LENGTH / 2, STRUT_Z - 0.5] },
        strut_spring_r: { noPartId: true, pivot: [0, STRUT_TOP_Y - SPRING_REST_LENGTH / 2, STRUT_Z + 0.5] },
        strut_dampers: { partId: 'shock-absorber', pivot: [0, 0.92, -1.82] },
        strut_damper_l_rod: { noPartId: true, pivot: [0, 0, STRUT_Z - 0.5] },
        strut_damper_r_rod: { noPartId: true, pivot: [0, 0, STRUT_Z + 0.5] },
        strut_mounts: { partId: 'strut', pivot: [0, 1.12, STRUT_Z] },
        strut_wheels: { partId: 'independent', pivot: [0.44, 0.58, STRUT_Z] },
        strut_wheel_l: { noPartId: true, pivot: [0, WHEEL_REST_Y, STRUT_Z - 0.6] },
        strut_wheel_r: { noPartId: true, pivot: [0, WHEEL_REST_Y, STRUT_Z + 0.6] },
        stabilizer: { partId: 'stabilizer', pivot: [-0.28, 0.88, STRUT_Z] },
        // リーフ・スプリング（車軸懸架）
        leaf_axle: { noPartId: true, pivot: [0, 0, ASSEMBLY_Z] },
        leaf_packs: { partId: 'leaf-spring', pivot: [0.3, 0.52, 1.64] },
        leaf_pack_l: { noPartId: true, pivot: [0, 0.4, 0.96] },
        leaf_pack_r: { noPartId: true, pivot: [0, 0.4, 1.64] },
        leaf_axle_beam: { partId: 'axle', pivot: [0, 0.3, 1.58] },
        leaf_axle_diff: { partId: 'axle', pivot: [0, 0.3, 1.58] },
        leaf_wheel_l_tire: { partId: 'axle', pivot: [0, 0.3, 1.58] },
        leaf_wheel_l_rim: { partId: 'axle', pivot: [0, 0.3, 1.58] },
        leaf_wheel_l_lip: { partId: 'axle', pivot: [0, 0.3, 1.58] },
        leaf_wheel_l_hub: { partId: 'axle', pivot: [0, 0.3, 1.58] },
        leaf_wheel_r_tire: { partId: 'axle', pivot: [0, 0.3, 1.58] },
        leaf_wheel_r_rim: { partId: 'axle', pivot: [0, 0.3, 1.58] },
        leaf_wheel_r_lip: { partId: 'axle', pivot: [0, 0.3, 1.58] },
        leaf_wheel_r_hub: { partId: 'axle', pivot: [0, 0.3, 1.58] },
      },
      hotspots: ctx.hotspots,
    });
    const root = model.root;

    const strutAssembly = model.find('strut_assembly');
    const leafAssembly = model.find('leaf_assembly');
    const leafAxle = model.find('leaf_axle');
    const leafPacks = [model.find('leaf_pack_l'), model.find('leaf_pack_r')];

    const applyAssembly = (g: THREE.Object3D, visible: boolean, targetZ: number, dt: number): void => {
      if (g.visible !== visible) g.visible = visible;
      g.position.y = visible ? 0 : PARKED_Y;
      const k = dt > 0 ? Math.min(1, dt * 8) : 1;
      g.position.z += (targetZ - g.position.z) * k;
    };

    /* ---------------------------------------------------------------- */
    /* ストラット式 1 コーナー（ホイール + ロア・アーム + コイル + ショック） */
    /* ---------------------------------------------------------------- */
    interface StrutCorner {
      side: 1 | -1;
      arm: THREE.Object3D;
      spring: THREE.Object3D;
      rod: THREE.Object3D;
      wheel: THREE.Object3D;
    }
    const corners: StrutCorner[] = [
      {
        side: -1,
        arm: model.find('strut_arm_l'),
        spring: model.find('strut_spring_l'),
        rod: model.find('strut_damper_l_rod'),
        wheel: model.find('strut_wheel_l'),
      },
      {
        side: 1,
        arm: model.find('strut_arm_r'),
        spring: model.find('strut_spring_r'),
        rod: model.find('strut_damper_r_rod'),
        wheel: model.find('strut_wheel_r'),
      },
    ];

    /** delta: 車輪中心の上下移動量（+ = 圧縮 / バンプ、− = 伸び / リバウンド） */
    const setTravel = (corner: StrutCorner, delta: number): void => {
      const side = corner.side;
      const armDz = side * STRUT_ARM_DZ;
      const dy = WHEEL_REST_Y + delta - STRUT_PIVOT_Y;
      const alpha = Math.asin(clamp(-dy / armDz, -1, 1));
      corner.arm.rotation.x = alpha;
      const yw = STRUT_PIVOT_Y - armDz * Math.sin(alpha);
      const zw = STRUT_Z + side * STRUT_PIVOT_Z + armDz * Math.cos(alpha);
      corner.wheel.position.set(0, yw, zw);

      // ばね受け（ロア・アーム上の一点）の高さ → ばねとショック・アブソーバのロッドが伸縮
      const seatY = STRUT_PIVOT_Y - side * STRUT_SEAT_Z * Math.sin(alpha) + STRUT_SEAT_DY;
      const bottom = clamp(seatY, STRUT_TOP_Y - SPRING_REST_LENGTH * 1.35, STRUT_TOP_Y - SPRING_REST_LENGTH * 0.5);
      corner.spring.scale.y = (STRUT_TOP_Y - bottom) / SPRING_REST_LENGTH;
      corner.spring.position.y = (STRUT_TOP_Y + bottom) / 2;
      corner.rod.scale.y = Math.max(0.02, ROD_TOP - bottom);
      corner.rod.position.y = (ROD_TOP + bottom) / 2;
    };

    /* ---------------------------------------------------------------- */
    /* 車軸懸架：左右の車輪が車軸でつながって一緒に動く                    */
    /* ---------------------------------------------------------------- */
    const setLeafTravel = (delta: number): void => {
      leafAxle.position.y = delta;
      const flex = clamp(1 - delta * 2.6, 0.55, 1.45);
      for (const pack of leafPacks) pack.scale.y = flex;
    };

    /* ---------------------------------------------------------------- */
    /* フレーム更新                                                       */
    /* ---------------------------------------------------------------- */
    const update = (dt: number, elapsed: number, params: SceneParams): void => {
      const type = String(params.type ?? 'both');
      applyAssembly(strutAssembly, type !== 'leaf', type === 'strut' ? 0 : -ASSEMBLY_Z, dt);
      applyAssembly(leafAssembly, type !== 'strut', type === 'leaf' ? 0 : ASSEMBLY_Z, dt);

      const base = (clamp(Number(params.travel ?? 0), 0, 100) / 100) * TRAVEL_MAX;
      const road = Boolean(params.road);
      const bump = road ? ROAD_BUMP * Math.sin(elapsed * 2.4) : 0;

      // 独立懸架：左右が別々に動く（路面の凹凸は右側だけ）
      setTravel(corners[0], base);
      setTravel(corners[1], base + bump);
      // 車軸懸架：車軸でつながっているので左右の車輪が一緒に動く
      setLeafTravel(base + bump);
    };

    update(0, 0, {});

    return {
      root,
      update,
      dispose(): void {
        disposeMaterials(mats);
        disposeObject(root);
      },
    };
  },
});

export default scene;
