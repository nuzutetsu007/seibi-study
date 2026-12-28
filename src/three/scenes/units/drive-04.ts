/**
 * drive-04 ディファレンシャルと駆動方式（差速器与驱动方式）
 *
 * 两套机构：
 *   1) 车桥总成（轴线 = X）：ファイナル・ギヤ（ドライブ・ピニオン + リング・ギヤ）→ デファレンシャル
 *      （リング・ギヤ / キャリヤ / プラネット・ギヤ / サイド・ギヤ）→ ドライブ・シャフト → 等速ジョイント → 左右の車輪。
 *      `turn` 转弯：内轮慢、外轮快（ω左 + ω右 = 2ωキャリヤ）；`lsd` 打开时限制左右转速差。
 *   2) 地板上的俯视示意：`layout` 选择 FF / FR / RR / 4WD，高亮被驱动的车轮与动力路径。
 * 所有结论都来自单元正文。
 */
import * as THREE from 'three';
import {
  createBoxMesh,
  createCylinderMesh,
  createFlow,
  createGauge,
  createGear,
  createMaterials,
  createPlate,
  createPlatform,
  createSphereMesh,
  createTorusMesh,
  createWheel,
  defineScene,
  disposeMaterials,
  disposeObject,
  setPartId,
  type FlowHandle,
  type SceneDefinition,
  type SceneInstance,
  type SceneParams,
} from '../../kit';
import { createChassis, createRod } from './drive/parts';

const AXLE_Y = 0.45;
const RING_R = 0.36;
const PINION_R = 0.11;
const WHEEL_X = 1.78;

type LayoutKey = 'FF' | 'FR' | 'RR' | '4WD';

/** 各驱动方式：哪些车轮被驱动、是否需要传动轴传动后桥、发动机位置 */
const LAYOUTS: Record<
  LayoutKey,
  { fl: boolean; fr: boolean; rl: boolean; rr: boolean; prop: boolean; rearEngine: boolean }
> = {
  FF: { fl: true, fr: true, rl: false, rr: false, prop: false, rearEngine: false },
  FR: { fl: false, fr: false, rl: true, rr: true, prop: true, rearEngine: false },
  RR: { fl: false, fr: false, rl: true, rr: true, prop: false, rearEngine: true },
  '4WD': { fl: true, fr: true, rl: true, rr: true, prop: true, rearEngine: false },
};

const LAYOUT_TEXT: Record<LayoutKey, { title: string; lines: string[] }> = {
  FF: {
    title: 'FF：前部エンジン前輪駆動',
    lines: [
      'エンジンとトランスミッションを車体の前に横置き',
      'デファレンシャルと変速機をまとめたトランスアクスル',
      'ドライブ・シャフトで前輪へ動力を伝える',
    ],
  },
  FR: {
    title: 'FR：前部エンジン後輪駆動',
    lines: ['プロペラ・シャフトで後輪側へ動力を送る', '後輪側のデファレンシャルから左右の車輪へ'],
  },
  RR: {
    title: 'RR：後部エンジン後輪駆動',
    lines: ['エンジンが後部にある後輪駆動', '駆動方式には FF・FR・RR・4WD がある'],
  },
  '4WD': {
    title: '4WD：四輪駆動',
    lines: [
      'トランスファが前後の車軸に動力を分ける',
      'プロペラ・シャフトで後輪側へも動力を送る',
      'デフ・オイルの量と漏れを点検する',
    ],
  },
};

const scene: SceneDefinition = defineScene({
  id: 'drive-04',
  titleJa: 'ディファレンシャルと駆動方式',
  titleZh: '差速器与驱动方式',
  camera: { position: [5.0, 4.4, 7.4], target: [0, 0.5, 1.9], fov: 45 },
  presets: [
    { id: 'overview', label: '全体', position: [5.0, 4.4, 7.4], target: [0, 0.5, 1.9] },
    { id: 'diff', label: 'デファレンシャル', position: [3.6, 1.7, 2.4], target: [0, 0.5, 0] },
    { id: 'layout', label: '駆動方式の俯瞰', position: [2.2, 4.8, 4.6], target: [0, 0.1, 3.0] },
  ],
  params: [
    {
      key: 'turn',
      kind: 'slider',
      label: 'ハンドル（旋回）',
      description:
        '转弯量：左端 = 左旋回（左輪が内側で遅く、右輪が速い）、右端 = 右旋回。直進（0）では左右が同じ速さで回る。',
      defaultValue: 0,
      min: -100,
      max: 100,
      step: 5,
      unit: '%',
    },
    {
      key: 'layout',
      kind: 'select',
      label: '駆動方式',
      description: '切换 FF / FR / RR / 4WD：高亮被驱动的车轮与动力路径。',
      defaultValue: 'FF',
      options: [
        { value: 'FF', label: 'FF（前部エンジン前輪駆動）' },
        { value: 'FR', label: 'FR（前部エンジン後輪駆動）' },
        { value: 'RR', label: 'RR（後部エンジン後輪駆動）' },
        { value: '4WD', label: '4WD（四輪駆動）' },
      ],
    },
    {
      key: 'lsd',
      kind: 'toggle',
      label: 'LSD（差動制限装置）',
      description: '打开 LSD：限制左右车轮的转速差，即使一侧车轮容易打滑也能把驱动力传递出去。',
      defaultValue: false,
    },
  ],
  hotspots: [
    {
      id: 'final-gear',
      labelJa: 'ファイナル・ギヤ',
      labelZh: '主减速器',
      labelEn: 'final gear',
      description: '把发动机动力传到车轮的最后一部分。由主动小齿轮（ドライブ・ピニオン）和齿圈（リング・ギヤ）组成，起减速增扭的作用。',
      position: [0, 1.5, 0],
      followPart: true,
    },
    {
      id: 'diff-gear',
      labelJa: 'デファレンシャル・ギヤ',
      labelZh: '差速器齿轮',
      labelEn: 'differential gear',
      description:
        '差速器在转弯时吸收左右车轮的转速差：直行时左右同速转动，转弯时内侧车轮慢、外侧车轮快，从而防止轮胎打滑、顺畅转弯。',
      position: [0, 0.06, 0],
    },
    {
      id: 'drive-shaft',
      labelJa: 'ドライブ・シャフト',
      labelZh: '半轴（驱动轴）',
      labelEn: 'drive shaft',
      description: '差速器到车轮之间用半轴传递动力。独立悬架的车辆使用等速万向节来适应车轮上下跳动和转向造成的角度变化。',
      position: [-0.8, AXLE_Y, 0],
      followPart: true,
    },
    {
      id: 'cv-joint',
      labelJa: '等速ジョイント',
      labelZh: '等速万向节',
      labelEn: 'constant velocity joint',
      description: '独立悬架的车辆中，半轴使用等速万向节，以适应车轮的上下跳动和转向造成的角度变化。',
      position: [-1.45, AXLE_Y, 0],
      followPart: true,
    },
    {
      id: 'lsd',
      labelJa: 'LSD',
      labelZh: '限滑差速器',
      labelEn: 'limited slip differential',
      description:
        'LSD（差動制限装置）在一侧车轮容易打滑时，也能限制左右转速差并把驱动力传递出去；在湿滑路面或运动驾驶时有用。',
      position: [0.34, 0.8, 0.1],
    },
    {
      id: 'diff-oil',
      labelJa: 'デフ・オイル',
      labelZh: '差速器油',
      labelEn: 'differential oil',
      description: '差速器里装有差速器油，因此要检查油量和有无泄漏。',
      position: [0.24, 0.84, 0.14],
      followPart: true,
    },
    {
      id: 'drive-layout',
      labelJa: '駆動方式（FF・FR・RR・4WD）',
      labelZh: '驱动方式',
      description:
        '驱动方式有 FF（前置发动机前轮驱动）、FR（前置发动机后轮驱动）、RR（后置发动机后轮驱动）、4WD（四轮驱动）。FR 车和四驱车用传动轴把动力送往后方车桥。',
      position: [0, 0.52, 3.0],
    },
  ],
  steps: [
    {
      id: 'step-overview',
      label: '全体を見る',
      captionZh:
        '把发动机动力传到车轮的最后一部分是主减速器和差速器：主减速器（主动小齿轮 + 齿圈）减速增扭，差速器把动力分给左右车轮。',
      captionJa: 'エンジンの動力を車輪に伝える最後の部分がファイナル・ギヤとデファレンシャルである。',
      presetId: 'diff',
      params: { turn: 0, layout: 'FF', lsd: false },
      highlight: ['final-gear', 'diff-gear', 'drive-shaft'],
    },
    {
      id: 'step-straight',
      label: '直進：左右同速',
      captionZh: '直行时左右车轮同速转动：行星小齿轮（プラネット・ギヤ）不自转，左右的车轮与半轴以相同转速旋转。',
      captionJa: '直進のときは左右の車輪が同じ速さで回る。',
      presetId: 'diff',
      params: { turn: 0, lsd: false },
      highlight: ['diff-gear'],
    },
    {
      id: 'step-turn',
      label: 'カーブ：回転差を吸収',
      captionZh:
        '转弯时内侧车轮转得慢、外侧车轮转得快。差速器吸收左右转速差，防止轮胎打滑，使车辆顺畅转弯；左右转速的平均始终等于齿圈（差速器壳）的转速。',
      captionJa: 'カーブでは内側の車輪が遅く、外側の車輪が速く回る。',
      presetId: 'diff',
      params: { turn: 80, lsd: false },
      highlight: ['diff-gear', 'drive-shaft'],
    },
    {
      id: 'step-lsd',
      label: 'LSD で回転差を制限',
      captionZh: '打开 LSD：限制左右车轮的转速差。即使一侧车轮容易打滑，也能把驱动力传递出去；在湿滑路面或运动驾驶时有用。',
      captionJa: 'LSDは左右の回転差を制限し、駆動力を伝える。',
      presetId: 'diff',
      params: { turn: 80, lsd: true },
      highlight: ['lsd'],
    },
    {
      id: 'step-ff',
      label: 'FF：前輪駆動',
      captionZh: 'FF：发动机和变速器横向布置在车体前部，使用把差速器和变速机构合为一体的变速驱动桥，经半轴把动力传给前轮。',
      captionJa: 'FFは前部に横置きしたエンジンで前輪を駆動する。',
      presetId: 'layout',
      params: { layout: 'FF', turn: 0 },
      highlight: ['drive-layout'],
    },
    {
      id: 'step-fr',
      label: 'FR：後輪駆動',
      captionZh: 'FR：FR 车用传动轴把动力送往后方车桥，再由后轮侧的差速器分给左右车轮。',
      captionJa: 'FR車はプロペラ・シャフトで後輪側へ動力を送る。',
      presetId: 'layout',
      params: { layout: 'FR', turn: 0 },
      highlight: ['drive-layout'],
    },
    {
      id: 'step-4wd',
      label: '4WD と RR',
      captionZh:
        '4WD 是四轮驱动，用分动器把动力分配给前后车桥；RR 是后置发动机后轮驱动。驱动方式共有 FF、FR、RR、4WD 四种。',
      captionJa: '4WDは四輪駆動、RRは後部エンジンの後輪駆動である。',
      presetId: 'layout',
      params: { layout: '4WD', turn: 0 },
      highlight: ['drive-layout'],
    },
    {
      id: 'step-check',
      label: '等速ジョイントと点検',
      captionZh:
        '独立悬架的车辆使用等速万向节，以适应车轮上下跳动和转向造成的角度变化；差速器里装有差速器油，要检查油量和有无泄漏。',
      captionJa: '等速ジョイントとデフ・オイルの点検。',
      presetId: 'diff',
      params: { turn: 50, lsd: false },
      highlight: ['cv-joint', 'diff-oil'],
    },
  ],

  build(): SceneInstance {
    const mats = createMaterials();
    const root = new THREE.Group();
    root.name = 'drive-04-root';

    const platform = createPlatform({ width: 5.6, depth: 6.4 });
    platform.position.set(0, 0, 2.1);
    root.add(platform);

    /* ================= 1. 车桥总成（轴线 = X） ================= */
    const axle = new THREE.Group();
    axle.name = 'axle-assembly';
    root.add(axle);

    // ファイナル・ギヤ：ドライブ・ピニオン（轴线 = Y，位于齿圈上方）
    const pinion = new THREE.Group();
    pinion.name = 'drive-pinion';
    pinion.position.set(0, AXLE_Y + RING_R + PINION_R - 0.04, 0);
    pinion.rotation.x = Math.PI / 2; // 局部 +Z → 世界 -Y（齿轮平面 = XZ）
    setPartId(pinion, 'final-gear');
    pinion.add(
      createGear({
        teeth: 12,
        outerRadius: PINION_R,
        thickness: 0.11,
        material: mats.copper,
        name: 'pinion-gear',
      }),
    );
    axle.add(pinion);

    // リング・ギヤ（差速器壳）：转轴 = X
    const ringGroup = new THREE.Group();
    ringGroup.name = 'ring-gear';
    ringGroup.position.set(0, AXLE_Y, 0);
    ringGroup.rotation.y = Math.PI / 2;
    ringGroup.add(
      createGear({
        teeth: 40,
        outerRadius: RING_R,
        thickness: 0.1,
        toothDepth: 0.05,
        holeRadius: 0.3,
        material: mats.steelDark,
        name: 'ring-gear-body',
      }),
    );
    axle.add(ringGroup);

    // 行星架（キャリヤ）+ プラネット・ギヤ 2 個（差速器壳与齿圈同速）
    const carrier = new THREE.Group();
    carrier.name = 'carrier';
    carrier.position.set(0, AXLE_Y, 0);
    carrier.rotation.y = Math.PI / 2;
    axle.add(carrier);
    carrier.add(
      createBoxMesh([0.07, 0.5, 0.07], mats.steel, { name: 'planet-pin' }),
      createCylinderMesh(0.09, 0.09, 0.3, mats.steelDark, {
        rotation: [Math.PI / 2, 0, 0],
        radialSegments: 14,
        name: 'carrier-hub',
      }),
    );
    const planetGears: THREE.Mesh[] = [];
    for (const side of [-1, 1]) {
      const planet = createGear({
        teeth: 10,
        outerRadius: 0.11,
        thickness: 0.07,
        material: mats.steel,
        name: 'planet-gear',
      });
      planet.position.set(0, side * 0.22, 0);
      carrier.add(planet);
      planetGears.push(planet);
    }

    // サイド・ギヤ（左右の半轴齿轮，与半轴同速）
    const sideGears: THREE.Group[] = [];
    for (const side of [-1, 1]) {
      const sideGear = new THREE.Group();
      sideGear.name = side < 0 ? 'side-gear-left' : 'side-gear-right';
      sideGear.position.set(side * 0.1, AXLE_Y, 0);
      sideGear.rotation.y = Math.PI / 2;
      sideGear.add(
        createGear({
          teeth: 10,
          outerRadius: 0.11,
          thickness: 0.06,
          material: mats.aluminum,
          name: 'side-gear-body',
        }),
      );
      setPartId(sideGear, 'diff-gear');
      axle.add(sideGear);
      sideGears.push(sideGear);
    }

    // 半轴（ドライブ・シャフト）+ 等速ジョイント + 車輪
    const shafts: { body: THREE.Mesh }[] = [];
    const cvJoints: THREE.Group[] = [];
    const wheels: THREE.Group[] = [];
    for (const side of [-1, 1]) {
      const rod = createRod(mats.steel, [side * 0.14, AXLE_Y, 0], [side * 1.46, AXLE_Y, 0], {
        radius: 0.045,
        name: side < 0 ? 'drive-shaft-left' : 'drive-shaft-right',
      });
      setPartId(rod.group, 'drive-shaft');
      axle.add(rod.group);
      rod.body.add(
        createBoxMesh([0.1, 0.03, 0.03], mats.aluminum, { position: [0.05, 0.35, 0], name: 'spin-marker' }),
        createBoxMesh([0.1, 0.03, 0.03], mats.aluminum, { position: [-0.05, -0.35, 0], name: 'spin-marker' }),
      );
      shafts.push(rod);

      const cv = new THREE.Group();
      cv.name = side < 0 ? 'cv-joint-left' : 'cv-joint-right';
      cv.position.set(side * 1.48, AXLE_Y, 0);
      cv.add(
        createSphereMesh(0.085, mats.steelDark, { segments: 14, name: 'cv-ball' }),
        createTorusMesh(0.075, 0.028, mats.rubber, { rotation: [0, Math.PI / 2, 0], name: 'cv-boot' }),
        createTorusMesh(0.075, 0.028, mats.rubber, {
          rotation: [0, Math.PI / 2, 0],
          position: [side * 0.05, 0, 0],
          name: 'cv-boot',
        }),
      );
      setPartId(cv, 'cv-joint');
      axle.add(cv);
      cvJoints.push(cv);

      const wheel = createWheel({
        radius: 0.34,
        width: 0.22,
        axis: 'x',
        tireMaterial: mats.rubber,
        rimMaterial: mats.aluminum,
      });
      wheel.position.set(side * WHEEL_X, AXLE_Y, 0);
      setPartId(wheel, 'wheel');
      axle.add(wheel);
      wheels.push(wheel);
    }

    // デフ・オイルの点検プラグ（油量と漏れの点検ポイント）
    const oilPlug = createCylinderMesh(0.04, 0.04, 0.1, mats.oil, {
      radialSegments: 10,
      position: [0.22, 0.36, 0.12],
      rotation: [0.5, 0, 0.6],
      name: 'diff-oil-plug',
    });
    setPartId(oilPlug, 'diff-oil');
    axle.add(oilPlug);
    // 车桥支座
    for (const side of [-1, 1]) {
      axle.add(
        createBoxMesh([0.1, 0.38, 0.1], mats.plastic, {
          position: [side * 0.95, 0.19, 0],
          name: 'axle-stand',
        }),
      );
    }

    /* ================= 2. 駆動方式の俯瞰図（床面 XZ） ================= */
    const layoutGroup = new THREE.Group();
    layoutGroup.name = 'layout-group';
    root.add(layoutGroup);

    const chassis = createChassis(mats, { length: 3.0, width: 1.3, crossmembers: 3 });
    chassis.position.set(0, 0.06, 3.0);
    layoutGroup.add(chassis);

    const FRONT_Z = 2.05;
    const REAR_Z = 3.95;
    const WHEEL_X2 = 0.72;
    const engineBlock = new THREE.Group();
    engineBlock.name = 'engine-block';
    engineBlock.position.set(0, 0.2, 1.72);
    engineBlock.add(
      createBoxMesh([0.5, 0.3, 0.42], mats.steelDark, { name: 'engine' }),
      createBoxMesh([0.34, 0.24, 0.3], mats.aluminum, {
        position: [0, 0.04, 0.36],
        name: 'transmission',
      }),
    );
    layoutGroup.add(engineBlock);

    for (const z of [FRONT_Z, REAR_Z]) {
      layoutGroup.add(
        createBoxMesh([1.24, 0.12, 0.16], mats.steel, {
          position: [0, 0.12, z],
          name: 'axle-beam',
        }),
      );
      for (const side of [-1, 1]) {
        layoutGroup.add(
          createBoxMesh([0.2, 0.24, 0.44], mats.rubber, {
            position: [side * WHEEL_X2, 0.13, z],
            name: 'wheel-plan',
          }),
        );
      }
    }
    // 被驱动车轮的标记（发光环，随 layout 切换）
    interface WheelMark {
      front: boolean;
      side: number;
      mesh: THREE.Mesh;
    }
    const wheelMarks: WheelMark[] = [];
    for (const [front, z] of [
      [true, FRONT_Z],
      [false, REAR_Z],
    ] as [boolean, number][]) {
      for (const side of [-1, 1]) {
        const mark = createTorusMesh(0.17, 0.035, mats.hot, {
          rotation: [Math.PI / 2, 0, 0],
          position: [side * WHEEL_X2, 0.28, z],
          radialSegments: 8,
          tubularSegments: 18,
          name: 'driven-mark',
        });
        layoutGroup.add(mark);
        wheelMarks.push({ front, side, mesh: mark });
      }
    }

    // 后桥传动轴（FR / 4WD 时显示）
    const propShaft = createRod(mats.steel, [0, 0.18, FRONT_Z + 0.1], [0, 0.18, REAR_Z - 0.1], {
      radius: 0.04,
      name: 'prop-shaft-plan',
    });
    layoutGroup.add(propShaft.group);

    // 动力路径流动
    const PATH_FRONT_L: [number, number, number][] = [
      [0, 0.32, 1.9],
      [-0.4, 0.32, 2.0],
      [-WHEEL_X2, 0.32, FRONT_Z],
    ];
    const PATH_FRONT_R: [number, number, number][] = [
      [0, 0.32, 1.9],
      [0.4, 0.32, 2.0],
      [WHEEL_X2, 0.32, FRONT_Z],
    ];
    const PATH_PROP: [number, number, number][] = [
      [0, 0.32, 2.2],
      [0, 0.32, 2.8],
      [0, 0.32, 3.4],
      [0, 0.32, REAR_Z],
    ];
    const PATH_REAR_L: [number, number, number][] = [
      [0, 0.32, REAR_Z],
      [-0.4, 0.32, REAR_Z],
      [-WHEEL_X2, 0.32, REAR_Z],
    ];
    const PATH_REAR_R: [number, number, number][] = [
      [0, 0.32, REAR_Z],
      [0.4, 0.32, REAR_Z],
      [WHEEL_X2, 0.32, REAR_Z],
    ];
    const PATH_RR_L: [number, number, number][] = [
      [0, 0.32, 4.25],
      [-0.4, 0.32, 4.1],
      [-WHEEL_X2, 0.32, REAR_Z],
    ];
    const PATH_RR_R: [number, number, number][] = [
      [0, 0.32, 4.25],
      [0.4, 0.32, 4.1],
      [WHEEL_X2, 0.32, REAR_Z],
    ];

    const makeFlow = (paths: [number, number, number][][]): FlowHandle => {
      const flow = createFlow({
        paths,
        color: 0xf5a524,
        count: 12,
        size: 0.065,
        speed: 0.32,
      });
      layoutGroup.add(flow.group);
      return flow;
    };
    const flows: Record<LayoutKey, FlowHandle> = {
      FF: makeFlow([PATH_FRONT_L, PATH_FRONT_R]),
      FR: makeFlow([PATH_PROP, PATH_REAR_L, PATH_REAR_R]),
      RR: makeFlow([PATH_RR_L, PATH_RR_R]),
      '4WD': makeFlow([PATH_FRONT_L, PATH_FRONT_R, PATH_PROP, PATH_REAR_L, PATH_REAR_R]),
    };

    /* ---------------- 仪表 / 说明板 ---------------- */
    const gaugeL = createGauge({
      title: '左の車輪',
      unit: '%',
      min: 0,
      max: 180,
      value: 100,
      mode: 'bar',
      color: '#58c4dc',
      width: 0.85,
      position: [-1.55, 1.35, 0.5],
    });
    root.add(gaugeL.group);
    const gaugeR = createGauge({
      title: '右の車輪',
      unit: '%',
      min: 0,
      max: 180,
      value: 100,
      mode: 'bar',
      color: '#f5a524',
      width: 0.85,
      position: [1.55, 1.35, 0.5],
    });
    root.add(gaugeR.group);

    const plateDiff = createPlate({
      title: 'デファレンシャル：直進',
      lines: ['左右の車輪が同じ速さで回る', 'カーブでは内側が遅く、外側が速い', '（左右の平均は常にリング・ギヤの回転数）'],
      width: 1.25,
      lamp: 'cyan',
      position: [0, 1.6, 0.35],
    });
    root.add(plateDiff.group);

    const plateLayout = createPlate({
      title: LAYOUT_TEXT.FF.title,
      lines: LAYOUT_TEXT.FF.lines,
      width: 1.6,
      lamp: 'green',
      position: [1.75, 0.04, 3.0],
      rotation: [-Math.PI / 2, 0, 0],
    });
    root.add(plateLayout.group);

    /* ---------------- 帧更新 ---------------- */
    let phasePinion = 0;
    let phaseCarrier = 0;
    let phaseLeft = 0;
    let phaseRight = 0;
    let phasePlanet = 0;
    let lastLayout = '';
    let lastDiffKey = '';

    const update = (dt: number, elapsed: number, params: SceneParams): void => {
      const turn = Math.min(100, Math.max(-100, Number(params.turn ?? 0))) / 100;
      const lsd = params.lsd === true;
      const layoutRaw = String(params.layout ?? 'FF');
      const layout: LayoutKey = layoutRaw in LAYOUTS ? (layoutRaw as LayoutKey) : 'FF';

      // 差速器关系：ω左 + ω右 = 2·ωキャリヤ。LSD 限制左右差
      const k = (lsd ? 0.18 : 0.75) * turn;
      const omegaCarrier = 1.5;
      // turn < 0（左旋回）→ 左輪が内側で遅い／turn > 0（右旋回）→ 右輪が内側で遅い
      const omegaLeft = omegaCarrier * (1 + k);
      const omegaRight = omegaCarrier * (1 - k);

      phaseCarrier += dt * omegaCarrier;
      phaseLeft += dt * omegaLeft;
      phaseRight += dt * omegaRight;
      phasePlanet += dt * ((omegaLeft - omegaRight) / 2);
      phasePinion += dt * omegaCarrier * (RING_R / PINION_R);

      pinion.rotation.z = phasePinion;
      ringGroup.rotation.z = phaseCarrier;
      carrier.rotation.z = phaseCarrier;
      for (const planet of planetGears) planet.rotation.z = phasePlanet;
      sideGears[0].rotation.z = phaseLeft;
      sideGears[1].rotation.z = phaseRight;
      shafts[0].body.rotation.y = phaseLeft;
      shafts[1].body.rotation.y = phaseRight;
      cvJoints[0].rotation.x = phaseLeft;
      cvJoints[1].rotation.x = phaseRight;
      wheels[0].rotation.z = phaseLeft;
      wheels[1].rotation.z = phaseRight;

      gaugeL.update(100 + 100 * k);
      gaugeR.update(100 - 100 * k);

      // 差速器说明板（转弯方向 / LSD 变化时更新）
      const diffKey = `${Math.sign(Math.round(turn * 4))}-${lsd}`;
      if (diffKey !== lastDiffKey) {
        lastDiffKey = diffKey;
        if (lsd) {
          plateDiff.setText('LSD：回転差を制限', [
            '左右の回転差を制限し、駆動力を伝える',
            '滑りやすい路面やスポーツ走行で役立つ',
            '（左右の平均は常にリング・ギヤの回転数）',
          ]);
          plateDiff.setLamp('amber');
        } else if (turn > 0.02) {
          plateDiff.setText('デファレンシャル：右旋回', [
            '内側（右）の車輪が遅く、外側（左）が速い',
            '回転差を吸収してタイヤの滑りを防ぐ',
            '（左右の平均は常にリング・ギヤの回転数）',
          ]);
          plateDiff.setLamp('green');
        } else if (turn < -0.02) {
          plateDiff.setText('デファレンシャル：左旋回', [
            '内側（左）の車輪が遅く、外側（右）が速い',
            '回転差を吸収してタイヤの滑りを防ぐ',
            '（左右の平均は常にリング・ギヤの回転数）',
          ]);
          plateDiff.setLamp('green');
        } else {
          plateDiff.setText('デファレンシャル：直進', [
            '左右の車輪が同じ速さで回る',
            'カーブでは内側が遅く、外側が速い',
            '（左右の平均は常にリング・ギヤの回転数）',
          ]);
          plateDiff.setLamp('cyan');
        }
      }

      // 駆動方式の表示切替
      if (layout !== lastLayout) {
        lastLayout = layout;
        const flags = LAYOUTS[layout];
        engineBlock.position.z = flags.rearEngine ? 4.28 : 1.72;
        propShaft.group.visible = flags.prop;
        for (const mark of wheelMarks) {
          mark.mesh.visible = mark.front ? (mark.side < 0 ? flags.fl : flags.fr) : mark.side < 0 ? flags.rl : flags.rr;
        }
        (Object.keys(flows) as LayoutKey[]).forEach((key) => {
          flows[key].group.visible = key === layout;
        });
        const text = LAYOUT_TEXT[layout];
        plateLayout.setText(text.title, text.lines);
        plateLayout.setLamp(layout === '4WD' ? 'amber' : 'green');
      }
      const activeFlow = flows[layout];
      if (activeFlow.group.visible) activeFlow.update(elapsed, 1);
    };

    update(0, 0, { turn: 0, layout: 'FF', lsd: false });

    return {
      root,
      update,
      dispose(): void {
        (Object.keys(flows) as LayoutKey[]).forEach((key) => flows[key].dispose());
        gaugeL.dispose();
        gaugeR.dispose();
        plateDiff.dispose();
        plateLayout.dispose();
        disposeMaterials(mats);
        disposeObject(root);
      },
    };
  },
});

export default scene;
