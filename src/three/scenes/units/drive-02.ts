/**
 * drive-02 トランスミッションとプロペラ・シャフト（变速器与传动轴）
 *
 * 场景：手动变速器（输入轴 / 输出轴 / 4 组常啮合齿轮 + 倒挡齿轮与惰轮 / 同步器 / 换挡叉）
 *       + 传动轴（两个万向节 + 中间支承轴承）。`gear` 选择挡位、`speed` 设定发动机转速：
 * 输入轴与其上的齿轮恒转；输出轴上的齿轮空转；被同步器锁住的那一档决定输出轴与传动轴的转速。
 * 所有结论都来自单元正文（变速比 = 输入转速 / 输出转速、减速增扭、同步器、万向节、中间支承轴承）。
 */
import * as THREE from 'three';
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
  type ScultaPartBinding,
} from '../../kit';

/* 布局：变速箱轴线 = Z（齿轮在 XY 平面）；输入轴在上、输出轴在下 */
const SHAFT_IN_Y = 1.22;
const SHAFT_OUT_Y = 0.76;
const CENTER_DIST = SHAFT_IN_Y - SHAFT_OUT_Y;
const CASE_CENTER_Z = -1.1;
const GEAR_THICKNESS = 0.12;
const SYNC_RADIUS = 0.11;
const SLIDE = 0.11; // 同步器滑套啮合时的轴向移动量
const FORK_Y = SHAFT_OUT_Y + 0.11 + 0.05; // 换挡叉基准高度
const UJ1_POS: [number, number, number] = [0, SHAFT_OUT_Y, -0.02];
const UJ2_POS: [number, number, number] = [0, 0.54, 2.76];
/* 传动轴 A / B 的两端（与 Sculta 模型一致） */
const PROP_A_FROM: [number, number, number] = [0, 0.76, 0.08];
const PROP_A_TO: [number, number, number] = [0, 0.665, 1.06];
const PROP_B_FROM: [number, number, number] = [0, 0.655, 1.24];
const PROP_B_TO: [number, number, number] = [0, 0.54, 2.68];

interface GearDef {
  id: string;
  label: string;
  z: number;
  teethIn: number;
  teethOut: number;
  /** 输出方向：−1 = 前进（与输入反向），+1 = 倒挡（经惰轮反向两次） */
  dir: 1 | -1;
  reverse?: boolean;
}

const GEARS: GearDef[] = [
  { id: 'R', label: 'R（後退）', z: -1.9, teethIn: 21, teethOut: 8, dir: 1, reverse: true },
  { id: '1', label: '1速', z: -1.52, teethIn: 21, teethOut: 6, dir: -1 },
  { id: '2', label: '2速', z: -1.14, teethIn: 21, teethOut: 10, dir: -1 },
  { id: '3', label: '3速', z: -0.76, teethIn: 21, teethOut: 15, dir: -1 },
  { id: '4', label: '4速', z: -0.38, teethIn: 20, teethOut: 20, dir: -1 },
];

/** 同步器滑套的基准位置（1–2 档一组、3–4 档一组）与对应的挡位 */
const SYNCS = [
  { baseZ: (GEARS[1].z + GEARS[2].z) / 2, low: '1', high: '2' },
  { baseZ: (GEARS[3].z + GEARS[4].z) / 2, low: '3', high: '4' },
];

const scene: SceneDefinition = defineScene({
  id: 'drive-02',
  titleJa: 'トランスミッションとプロペラ・シャフト',
  titleZh: '变速器与传动轴',
  camera: { position: [5.0, 3.4, 4.2], target: [0, 0.95, 0.5], fov: 45 },
  presets: [
    { id: 'overview', label: '全体', position: [5.0, 3.4, 4.2], target: [0, 0.95, 0.5] },
    { id: 'gears', label: 'ギヤ列の近接', position: [2.2, 2.0, 1.5], target: [0, 1.05, -1.2] },
    { id: 'shaft', label: 'プロペラ・シャフト', position: [3.2, 2.0, 3.9], target: [0, 0.62, 1.7] },
  ],
  params: [
    {
      key: 'gear',
      kind: 'select',
      label: '変速段',
      description: '选挡：被同步器锁住的齿轮把输出轴与传动轴带动。N 为空挡（输出轴不转），R 为倒挡。',
      defaultValue: '1',
      options: [
        { value: '1', label: '1速' },
        { value: '2', label: '2速' },
        { value: '3', label: '3速' },
        { value: '4', label: '4速' },
        { value: 'N', label: 'N（空挡）' },
        { value: 'R', label: 'R（後退）' },
      ],
    },
    {
      key: 'speed',
      kind: 'slider',
      label: 'エンジン回転数',
      description: '输入轴（发动机侧）的转速。挡位决定输出转速 = 输入转速 ÷ 变速比。',
      defaultValue: 2000,
      min: 800,
      max: 6000,
      step: 100,
      unit: 'rpm',
    },
  ],
  hotspots: [
    {
      id: 'input-shaft',
      labelJa: '入力軸',
      labelZh: '输入轴',
      description: '接收发动机（经离合器）的转速，始终与发动机同速转动。',
      position: [0, SHAFT_IN_Y, -1.1],
      followPart: true,
    },
    {
      id: 'output-shaft',
      labelJa: '出力軸',
      labelZh: '输出轴',
      description:
        '把被选中的挡位齿轮经同步器锁在轴上，向传动轴输出动力。变速比是输入转速与输出转速之比，减速时输出扭矩变大。',
      position: [0, SHAFT_OUT_Y, -1.1],
      followPart: true,
    },
    {
      id: 'gear-1',
      labelJa: '1速ギヤ',
      labelZh: '1 档齿轮',
      description: '最小的输出侧齿轮：变速比最大，输出转速最低，扭矩最大。',
      position: [0, SHAFT_IN_Y, -1.52],
      followPart: true,
    },
    {
      id: 'gear-2',
      labelJa: '2速ギヤ',
      labelZh: '2 档齿轮',
      description: '常啮合齿轮对：输入侧齿轮始终转动，输出侧齿轮在输出轴上空转。',
      position: [0, SHAFT_IN_Y, -1.14],
      followPart: true,
    },
    {
      id: 'gear-3',
      labelJa: '3速ギヤ',
      labelZh: '3 档齿轮',
      description: '常啮合齿轮对：齿轮一旦被同步器锁住，就成为输出轴与传动轴的驱动齿轮。',
      position: [0, SHAFT_IN_Y, -0.76],
      followPart: true,
    },
    {
      id: 'gear-4',
      labelJa: '4速ギヤ',
      labelZh: '4 档齿轮',
      description: '输入侧与输出侧齿数相同（变速比 1.0）：输出转速接近输入转速。',
      position: [0, SHAFT_IN_Y, -0.38],
      followPart: true,
    },
    {
      id: 'synchromesh',
      labelJa: 'シンクロメッシュ',
      labelZh: '同步器',
      description:
        '换挡时如果直接让齿轮啮合，会产生噪声或损坏齿轮。同步器在齿轮啮合前使转速一致，从而平顺地换挡。',
      position: [0, SHAFT_OUT_Y, -1.33],
      followPart: true,
    },
    {
      id: 'shift-fork',
      labelJa: 'シフト・フォーク',
      labelZh: '换挡叉',
      description: '沿轴拨动同步器滑套，把选中的挡位齿轮锁住（选择挡位）。',
      position: [0, 0.95, -1.33],
      followPart: true,
    },
    {
      id: 'propeller-shaft',
      labelJa: 'プロペラ・シャフト',
      labelZh: '传动轴',
      description:
        '在 FR 车和四驱车上把动力从变速器传到差速器。检查时要查看花键磨损、螺栓松动；偏摆（弯曲）要拆下后检查。',
      position: [0, 0.7, 1.15],
      followPart: true,
    },
    {
      id: 'universal-joint',
      labelJa: 'ユニバーサル・ジョイント',
      labelZh: '万向节（自在継手）',
      description: '由于车辆上下颠簸会使传动轴角度变化，因此使用万向节。检查时要查看万向节的间隙。',
      position: [0, 0.76, 0.0],
      followPart: true,
    },
    {
      id: 'center-bearing',
      labelJa: 'センタ・ベアリング',
      labelZh: '中间支承轴承',
      description: '较长的传动轴用中间支承轴承支撑中部。检查时要查看轴承的损伤。',
      position: [0, 0.66, 1.15],
      followPart: true,
    },
  ],
  steps: [
    {
      id: 'step-overview',
      label: '全体を見る',
      captionZh:
        '手动变速器根据行驶状态改变发动机的转速和扭矩：输入轴 → 齿轮对 → 输出轴 → 传动轴（万向节 + 中间支承轴承）。',
      captionJa: 'MTは入力軸の回転をギヤ列で変えて出力軸からプロペラ・シャフトへ伝える。',
      presetId: 'overview',
      params: { gear: '1', speed: 2000 },
      highlight: ['input-shaft', 'gear-1', 'propeller-shaft'],
    },
    {
      id: 'step-first',
      label: '1速：減速比が大きい',
      captionZh:
        '1 档：输出侧齿轮最小，变速比最大。输入转速 2000 rpm 时输出轴只转约 571 rpm，但输出扭矩变大（减速增扭）。',
      captionJa: '1速は減速比が大きく、出力回転数は低いがトルクは大きくなる。',
      presetId: 'gears',
      params: { gear: '1', speed: 2000 },
      highlight: ['gear-1', 'output-shaft'],
    },
    {
      id: 'step-fourth',
      label: '4速：減速比が小さい',
      captionZh:
        '4 档：输入侧与输出侧齿轮大小相同（变速比 1.0）。同样的发动机转速下，输出轴与传动轴转得更快。',
      captionJa: '4速は減速比が 1.0 に近く、出力回転数が入力回転数に近い。',
      presetId: 'gears',
      params: { gear: '4', speed: 2000 },
      highlight: ['gear-4', 'output-shaft'],
    },
    {
      id: 'step-neutral',
      label: '空挡（N）',
      captionZh: '空挡：同步器滑套回到中间位置，不锁住任何齿轮。输入轴和各齿轮仍在转，但输出轴与传动轴不转。',
      captionJa: 'N（ニュートラル）では動力が出力軸に伝わらない。',
      presetId: 'gears',
      params: { gear: 'N', speed: 2000 },
      highlight: ['synchromesh', 'shift-fork'],
    },
    {
      id: 'step-synchro',
      label: '同期して変速する',
      captionZh:
        '换挡时用同步器在齿轮啮合前使转速一致：换挡叉把滑套推向目标齿轮，从而平顺地换挡，避免打齿。',
      captionJa: 'シンクロメッシュがギヤを噛み合わせる前に回転数を合わせ、滑らかに変速する。',
      presetId: 'gears',
      params: { gear: '2', speed: 2000 },
      highlight: ['synchromesh', 'shift-fork'],
    },
    {
      id: 'step-prop',
      label: 'プロペラ・シャフトと点検',
      captionZh:
        '传动轴用万向节适应上下颠簸造成的角度变化，较长的轴用中间支承轴承支撑中部。检查：万向节间隙、轴承损伤、花键磨损、螺栓松动；偏摆要拆下后检查。',
      captionJa: 'プロペラ・シャフトはユニバーサル・ジョイントとセンタ・ベアリングで支えられる。',
      presetId: 'shaft',
      params: { gear: '3', speed: 2500 },
      highlight: ['propeller-shaft', 'universal-joint', 'center-bearing'],
    },
  ],

  async build(ctx): Promise<SceneInstance> {
    const mats = createMaterials();

    const gearById = new Map<string, GearDef>();
    GEARS.forEach((g) => gearById.set(g.id, g));

    /* ---------------- Sculta 模型绑定表 ---------------- */
    const mid = (
      a: [number, number, number],
      b: [number, number, number],
    ): [number, number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    const bindings: Record<string, string | ScultaPartBinding> = {
      input_shaft: { partId: 'input-shaft', pivot: [0, SHAFT_IN_Y, CASE_CENTER_Z] },
      output_shaft: { partId: 'output-shaft', pivot: [0, SHAFT_OUT_Y, CASE_CENTER_Z] },
      universal_joint: { partId: 'universal-joint', pivot: UJ1_POS },
      universal_joint_b: { partId: 'universal-joint', pivot: UJ2_POS },
      synchromesh_a: { partId: 'synchromesh', pivot: [0, SHAFT_OUT_Y, SYNCS[0].baseZ] },
      synchromesh_b: { partId: 'synchromesh', pivot: [0, SHAFT_OUT_Y, SYNCS[1].baseZ] },
      shift_fork_a: { partId: 'shift-fork', pivot: [0, FORK_Y, SYNCS[0].baseZ] },
      shift_fork_b: { partId: 'shift-fork', pivot: [0, FORK_Y, SYNCS[1].baseZ] },
      propeller_shaft_a: { partId: 'propeller-shaft', pivot: mid(PROP_A_FROM, PROP_A_TO) },
      propeller_shaft_b: { partId: 'propeller-shaft', pivot: mid(PROP_B_FROM, PROP_B_TO) },
      center_bearing: { partId: 'center-bearing' },
      g_idler: { partId: 'gear-R' },
    };
    for (const def of GEARS) {
      bindings[`g_in_${def.id}`] = `gear-${def.id}`;
      bindings[`g_out_${def.id}`] = { partId: `gear-${def.id}`, pivot: [0, SHAFT_OUT_Y, def.z] };
    }

    const model = await loadScultaModel('drive-02', {
      mats,
      rootName: 'drive-02-root',
      bindings,
      hotspots: ctx.hotspots,
    });
    const root = model.root;

    const inputShaft = model.find('input_shaft');
    const outputShaft = model.find('output_shaft');
    const uj1 = model.find('universal_joint');
    const uj2 = model.find('universal_joint_b');
    const rodA = model.find('propeller_shaft_a');
    const rodB = model.find('propeller_shaft_b');
    const syncSleeves = [model.find('synchromesh_a'), model.find('synchromesh_b')];
    const forks = [model.find('shift_fork_a'), model.find('shift_fork_b')];
    const syncCur: number[] = SYNCS.map(() => 0);

    /* 传动轴自转轴（沿杆方向；绕轴的枢轴 = 杆中点） */
    const rodAxisA = new THREE.Vector3(
      PROP_A_TO[0] - PROP_A_FROM[0],
      PROP_A_TO[1] - PROP_A_FROM[1],
      PROP_A_TO[2] - PROP_A_FROM[2],
    ).normalize();
    const rodAxisB = new THREE.Vector3(
      PROP_B_TO[0] - PROP_B_FROM[0],
      PROP_B_TO[1] - PROP_B_FROM[1],
      PROP_B_TO[2] - PROP_B_FROM[2],
    ).normalize();

    interface GearRuntime {
      def: GearDef;
      outGear: THREE.Object3D;
      outPhase: number;
      phaseOffset: number;
      outRatio: number; // (含方向) 输出侧齿轮角速度 / 输入角速度
    }
    const gearRuntimes: GearRuntime[] = [];
    for (const def of GEARS) {
      gearRuntimes.push({
        def,
        outGear: model.find(`g_out_${def.id}`),
        outPhase: 0,
        phaseOffset: Math.PI / def.teethOut,
        outRatio: def.dir * (def.teethIn / def.teethOut),
      });
      if (def.reverse) {
        gearRuntimes.push({
          def,
          outGear: model.find('g_idler'),
          outPhase: 0,
          phaseOffset: 0,
          outRatio: -def.teethIn / 8,
        });
      }
    }

    /* ---------------- 仪表 / 说明板 ---------------- */
    const rpmGauge = createGauge({
      title: 'エンジン回転数',
      unit: 'rpm',
      min: 0,
      max: 6000,
      value: 2000,
      mode: 'dial',
      ranges: [
        { to: 3000, color: '#58c4dc' },
        { to: 4500, color: '#f5a524' },
        { to: 6000, color: '#ff4d4d' },
      ],
      width: 0.95,
      position: [-1.55, 1.8, -0.9],
    });
    root.add(rpmGauge.group);

    const outGauge = createGauge({
      title: '出力軸の回転数',
      unit: 'rpm',
      min: 0,
      max: 6000,
      value: 571,
      mode: 'bar',
      color: '#f5a524',
      width: 0.95,
      position: [-1.55, 1.15, -0.9],
    });
    root.add(outGauge.group);

    const plate = createPlate({
      title: '1速',
      lines: ['変速比 3.50', '出力回転数 571 rpm', '減速すると出力トルクが大きくなる'],
      width: 1.25,
      lamp: 'green',
      position: [1.4, 1.75, -0.9],
    });
    root.add(plate.group);

    /* ---------------- 帧更新 ---------------- */
    let inPhase = 0;
    let outPhase = 0;
    let lastKey = '';

    const update = (dt: number, _elapsed: number, params: SceneParams): void => {
      const gearId = String(params.gear ?? '1');
      const rpm = Math.min(6000, Math.max(800, Number(params.speed ?? 2000)));
      // 视觉角速度：与转速成比例（800 rpm → 0.64 rad/s，6000 rpm → 4.8 rad/s）
      const omegaIn = rpm * 0.0008;
      const def = gearById.get(gearId);

      inPhase += dt * omegaIn;
      inputShaft.rotation.z = inPhase;

      for (const rt of gearRuntimes) {
        rt.outPhase += dt * omegaIn * rt.outRatio;
        rt.outGear.rotation.z = rt.outPhase + rt.phaseOffset;
      }

      // 输出轴 / 传动轴：只由被选中的挡位齿轮驱动（N 挡时停止）
      const ratio = def ? def.teethIn / def.teethOut : 0;
      const omegaOut = def ? def.dir * omegaIn * ratio : 0;
      outPhase += dt * omegaOut;
      outputShaft.rotation.z = outPhase;
      uj1.rotation.z = outPhase;
      uj2.rotation.z = outPhase;
      rodA.quaternion.setFromAxisAngle(rodAxisA, outPhase);
      rodB.quaternion.setFromAxisAngle(rodAxisB, outPhase);

      // 同步器滑套与换挡叉：平滑滑向选中挡位
      const targets = [0, 0];
      SYNCS.forEach((sync, i) => {
        if (gearId === sync.low) targets[i] = -SLIDE;
        else if (gearId === sync.high) targets[i] = SLIDE;
      });
      const k = Math.min(1, dt * 9);
      for (let i = 0; i < syncSleeves.length; i++) {
        syncCur[i] += (targets[i] - syncCur[i]) * k;
        syncSleeves[i].rotation.z = outPhase;
        syncSleeves[i].position.z = SYNCS[i].baseZ + syncCur[i];
        forks[i].position.z = SYNCS[i].baseZ + syncCur[i];
      }

      rpmGauge.update(rpm);
      outGauge.update(def ? rpm / ratio : 0);

      const key = `${gearId}`;
      if (key !== lastKey) {
        lastKey = key;
        if (!def) {
          plate.setText('N（空挡）', [
            '空挡：出力軸に動力が伝わらない',
            '入力軸とギヤは回り続けている',
            '変速比は入力回転数と出力回転数の比',
          ]);
          plate.setLamp('cyan');
        } else {
          const lamp: PlateLamp = def.reverse ? 'amber' : 'green';
          plate.setText(def.label, [
            `変速比 ${ratio.toFixed(2)}`,
            `出力回転数 ${Math.round(rpm / ratio)} rpm`,
            def.reverse
              ? '倒挡：输出轴与前进挡反向转动'
              : '減速すると出力トルクが大きくなる',
          ]);
          plate.setLamp(lamp);
        }
      }
    };

    update(0, 0, { gear: '1', speed: 2000 });

    return {
      root,
      update,
      dispose(): void {
        rpmGauge.dispose();
        outGauge.dispose();
        plate.dispose();
        disposeMaterials(mats);
        disposeObject(root);
      },
    };
  },
});

export default scene;
