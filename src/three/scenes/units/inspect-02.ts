/**
 * inspect-02 工具と基本作業（工具与基本作业）
 *
 * 3D 工具墙：スパナ / めがねレンチ / ソケット・レンチ / トルク・レンチ / ドライバ / プライヤ、
 * 工作台上是轮毂 4 螺母的扭矩演示（扭力扳手 + 对角顺序），地面一侧是整车与千斤顶、轮挡。
 * 参数：tool（聚焦工具）、torque（规定扭矩演示）、diagonal（对角顺序拧紧）、jack（千斤顶升起）。
 * 只复述单元正文已有结论。
 */
import * as THREE from 'three';
import {
  createGauge,
  createLamp,
  createMaterials,
  createPlate,
  defineScene,
  disposeMaterials,
  disposeObject,
  loadScultaModel,
  type SceneBuildContext,
  type SceneDefinition,
  type SceneInstance,
  type SceneParams,
} from '../../kit';
import { clamp } from '../../kit';

/** 后墙 z / 工具挂点 z（与 models/scenes/inspect-02.sculta 一致） */
const WALL_Z = -3.2;
const WALL_TOOL_Z = WALL_Z + 0.28;
const TOOL_Y = 1.75;
/** 轮毂与螺母几何（与模型一致） */
const HUB_X = 0.9;
const HUB_Z = -2.2;
const NUT_TOP_Y = 0.97;
const NUT_D = 0.074503;
const NUT_OFFSETS: [number, number][] = [
  [-NUT_D, NUT_D],
  [NUT_D, NUT_D],
  [-NUT_D, -NUT_D],
  [NUT_D, -NUT_D],
];
/** 整车 / 千斤顶 / 顶杆（模型已烘焙 0.55 缩放的千斤顶） */
const CAR_X = 2.9;
const CAR_Z = 1.4;
const JACK_X = 2.7;
const JACK_Z = 1.98;
const JACK_RAM_Y = 0.286;
const JACK_RAM_TRAVEL = 0.231;

const TOOL_IDS = [
  'spanner',
  'box-wrench',
  'socket-wrench',
  'torque-wrench',
  'screwdriver',
  'pliers',
  'jack',
] as const;
type ToolId = (typeof TOOL_IDS)[number];

const TOOL_PLATE: Record<ToolId, { title: string; lines: string[] }> = {
  spanner: {
    title: 'スパナ（両口）',
    lines: ['ボルト・ナットを回す工具', '両側に口がある', 'ボルトの大きさに合う工具を選ぶ', '合わないと頭を傷める'],
  },
  'box-wrench': {
    title: 'めがねレンチ',
    lines: ['輪になった部分で締める', 'スパナより強く締められる', 'ボルトの大きさに合わせる'],
  },
  'socket-wrench': {
    title: 'ソケット・レンチ',
    lines: ['ソケットをボルトに合わせる', '狭い場所に便利', '強い力が要るときに便利'],
  },
  'torque-wrench': {
    title: 'トルク・レンチ',
    lines: ['規定のトルクで締める', '締めすぎても緩すぎてもいけない', '最後に規定トルクを確認する'],
  },
  screwdriver: {
    title: 'ドライバ',
    lines: ['プラス（＋）とマイナス（－）', 'ネジの頭に合う形を使う'],
  },
  pliers: {
    title: 'プライヤ',
    lines: ['電線や小さな部品を挟む', '曲げるときにも使う'],
  },
  jack: {
    title: 'ジャッキ',
    lines: ['決められた場所（ジャッキ・ポイント）に掛ける', 'タイヤに輪止めをする', 'ジャッキだけで支えた車の下に体を入れてはいけない'],
  },
};

const DIAGONAL_ORDER = [0, 3, 1, 2]; // 対角の順番（左上 → 右下 → 右上 → 左下）
const SPEC_TORQUE = 100; // 規定トルク（Nm）

const scene: SceneDefinition = defineScene({
  id: 'inspect-02',
  titleJa: '工具と基本作業',
  titleZh: '工具与基本作业',
  camera: { position: [5.6, 3.2, 6.6], target: [0.2, 1.1, -0.4], fov: 45 },
  presets: [
    { id: 'overview', label: '全体', position: [5.6, 3.2, 6.6], target: [0.2, 1.1, -0.4] },
    { id: 'wall', label: '工具ウォール', position: [0.85, 2.2, 2.1], target: [0.85, 1.75, -3] },
    { id: 'bench', label: 'トルクの実演', position: [1.6, 1.7, -0.5], target: [0.9, 1, -2.2] },
    { id: 'jack', label: 'ジャッキと輪止め', position: [4.5, 0.6, 3.9], target: [2.75, 0.42, 1.98] },
  ],
  params: [
    {
      key: 'tool',
      kind: 'select',
      label: '工具を選ぶ',
      description: '选择工具：被选中的工具从工具墙 / 地面移向前方并放大，右侧板显示用途与使用要点。',
      defaultValue: 'spanner',
      options: [
        { value: 'spanner', label: 'スパナ（両口）' },
        { value: 'box-wrench', label: 'めがねレンチ' },
        { value: 'socket-wrench', label: 'ソケット・レンチ' },
        { value: 'torque-wrench', label: 'トルク・レンチ' },
        { value: 'screwdriver', label: 'ドライバ' },
        { value: 'pliers', label: 'プライヤ' },
        { value: 'jack', label: 'ジャッキ' },
      ],
    },
    {
      key: 'torque',
      kind: 'slider',
      label: '締付トルク',
      description:
        '扭力扳手的紧固扭矩（20–140 Nm）。规定扭矩为 100 Nm；拧得过紧或过松都不行。仪表与警示灯显示是否在规定范围内。',
      defaultValue: SPEC_TORQUE,
      min: 20,
      max: 140,
      step: 5,
      unit: 'Nm',
    },
    {
      key: 'diagonal',
      kind: 'toggle',
      label: '対角の順番',
      description: '演示对角顺序：卧螺栓、螺母按对角的顺序一点点均匀拧紧（1→3→2→4），最后用扭力扳手确认规定扭矩。',
      defaultValue: false,
    },
    {
      key: 'jack',
      kind: 'toggle',
      label: 'ジャッキ',
      description: '千斤顶顶起车辆：千斤顶挂在规定支点，轮胎处放轮挡；不能把身体伸入仅靠千斤顶支撑的车下。',
      defaultValue: false,
    },
  ],
  hotspots: [
    {
      id: 'spanner',
      labelJa: 'スパナ',
      labelZh: '扳手',
      labelEn: 'spanner',
      description:
        'ボルトやナットを回す工具。両口スパナは両側に口がある。ボルトの大きさに合う工具を選び、合わないとボルトの頭を傷める。（扳手转动螺栓螺母，要选尺寸相符的）',
      position: [-2.1, 1.75, -3],
      followPart: true,
    },
    {
      id: 'box-wrench',
      labelJa: 'めがねレンチ',
      labelZh: '梅花扳手',
      labelEn: 'box wrench',
      description: '輪になった部分で強く締められる扳手。ボルトの大きさに合うものを選ぶ。（梅花扳手用环状部分可以更有力地紧固）',
      position: [-1.4, 1.75, -3],
      followPart: true,
    },
    {
      id: 'socket-wrench',
      labelJa: 'ソケット・レンチ',
      labelZh: '套筒扳手',
      labelEn: 'socket wrench',
      description: 'ソケットをボルトに合わせて使う。狭い場所や強い力が要るときに便利。（把套筒套在螺栓上使用，狭窄场所或需要大力时方便）',
      position: [-0.7, 1.95, -3],
      followPart: true,
    },
    {
      id: 'torque-wrench',
      labelJa: 'トルク・レンチ',
      labelZh: '扭力扳手',
      labelEn: 'torque wrench',
      description:
        'ボルトやナットを規定のトルク（締付力）で締めるために使う。締めすぎても緩すぎてもいけない。最後に規定のトルクを確認する。（按规定扭矩紧固，过紧过松都不行）',
      position: [0.1, 1.75, -3],
      followPart: true,
    },
    {
      id: 'screwdriver',
      labelJa: 'ドライバ',
      labelZh: '螺丝刀',
      labelEn: 'screwdriver',
      description: 'プラス（＋）とマイナス（－）があり、ネジの頭に合う形を使う。（分十字和一字，要用与螺丝头形状相符的）',
      position: [0.95, 1.75, -3],
      followPart: true,
    },
    {
      id: 'pliers',
      labelJa: 'プライヤ',
      labelZh: '钳子',
      labelEn: 'pliers',
      description: '電線や小さな部品を挟んだり、曲げたりするときに使う。（用于夹住电线或小零件、弯曲）',
      position: [1.6, 1.75, -3],
      followPart: true,
    },
    {
      id: 'jack',
      labelJa: 'ジャッキ',
      labelZh: '千斤顶',
      labelEn: 'jack',
      description:
        '車を持ち上げる道具。車の決められた場所（ジャッキ・ポイント）に正しく掛け、タイヤに輪止めをする。ジャッキだけで支えた車の下に体を入れてはいけない。（挂在规定支点、放轮挡、不把身体伸入仅靠千斤顶支撑的车下）',
      position: [2.72, 0.72, 1.98],
    },
    {
      id: 'chock',
      labelJa: '輪止め',
      labelZh: '轮挡',
      labelEn: 'wheel chock',
      description: 'ジャッキで車を持ち上げるとき、車が動かないようにタイヤに輪止めをする。（使用千斤顶时要在轮胎处放轮挡，防止车辆移动）',
      position: [1.42, 0.45, 2.12],
    },
  ],
  steps: [
    {
      id: 'step-wall',
      label: '工具を見る',
      captionJa: 'ボルトの大きさに合う工具を選ぶ。合わないとボルトの頭を傷める。',
      captionZh:
        '先认识工具墙：扳手（两用）转动螺栓螺母、梅花扳手可更有力紧固、套筒扳手适合狭窄场所和需要大力时、扭力扳手按规定扭矩紧固、螺丝刀分十字和一字符、钳子夹持或弯曲。要选与螺栓尺寸相符的工具。',
      presetId: 'wall',
      params: { tool: 'spanner', diagonal: false, jack: false },
      highlight: ['spanner', 'box-wrench', 'socket-wrench', 'torque-wrench', 'screwdriver', 'pliers'],
    },
    {
      id: 'step-torque',
      label: '規定トルクで締める',
      captionJa: 'トルク・レンチで規定のトルク（100 Nm）に合わせる。締めすぎても緩すぎてもいけない。',
      captionZh: '把紧固扭矩调到规定的 100 Nm：仪表进入规定范围、警示灯变绿。拧得过紧或过松都不行。',
      presetId: 'bench',
      params: { tool: 'torque-wrench', torque: 100, diagonal: false, jack: false },
      highlight: ['torque-wrench'],
    },
    {
      id: 'step-diagonal',
      label: '対角の順番で締める',
      captionJa: '対角の順番で、少しずつ均等に締める。最後にトルク・レンチで規定トルクを確認する。',
      captionZh: '按对角顺序（1→3→2→4）一点点均匀拧紧螺母，最后再用扭力扳手确认规定扭矩。',
      presetId: 'bench',
      params: { tool: 'torque-wrench', torque: 70, diagonal: true },
      highlight: ['torque-wrench'],
    },
    {
      id: 'step-jack',
      label: 'ジャッキと輪止め',
      captionJa: 'ジャッキ・ポイントに正しく掛け、タイヤに輪止めをする。',
      captionZh:
        '千斤顶是抬起汽车的工具：要正确挂在规定的千斤顶支点上，并在轮胎处放轮挡。不能把身体伸入仅靠千斤顶支撑的车下。使用举升机时要确认安全装置和锁止。',
      presetId: 'jack',
      params: { tool: 'jack', jack: true, diagonal: false },
      highlight: ['jack', 'chock'],
    },
  ],

  async build(ctx: SceneBuildContext): Promise<SceneInstance> {
    const mats = createMaterials();
    const carBodyMat = new THREE.MeshStandardMaterial({
      color: 0x8a4a2f,
      metalness: 0.45,
      roughness: 0.5,
    });
    const driverHandleMat = new THREE.MeshStandardMaterial({
      color: 0x2f6f8f,
      metalness: 0.1,
      roughness: 0.6,
    });

    /* ---------------- Sculta 模型：车间 + 工具墙 + 工作台 + 轮毂 + 整车 + 千斤顶 ---------------- */
    const model = await loadScultaModel('inspect-02', {
      mats,
      rootName: 'inspect-02-root',
      materials: { car_body: carBodyMat, screwdriver_handle: driverHandleMat },
      autoBindHotspots: false,
      bindings: {
        spanner: { partId: 'spanner', pivot: [-2.1, TOOL_Y, WALL_TOOL_Z] },
        box_wrench: { partId: 'box-wrench', pivot: [-1.4, TOOL_Y, WALL_TOOL_Z] },
        socket_wrench: { partId: 'socket-wrench', pivot: [-0.7, TOOL_Y + 0.16, WALL_TOOL_Z] },
        torque_wrench_wall: { partId: 'torque-wrench', pivot: [0.1, TOOL_Y, WALL_TOOL_Z] },
        screwdriver: { partId: 'screwdriver', pivot: [0.95, TOOL_Y, WALL_TOOL_Z] },
        pliers: { partId: 'pliers', pivot: [1.6, TOOL_Y, WALL_TOOL_Z] },
        jack: { partId: 'jack', pivot: [JACK_X, 0, JACK_Z] },
        jack_ram: { pivot: [JACK_X, JACK_RAM_Y, JACK_Z], noPartId: true },
        wheel_chock: 'chock',
        lug_hub: 'torque-wrench',
        lug_nut_0: { pivot: [HUB_X + NUT_OFFSETS[0]![0], 0.92, HUB_Z + NUT_OFFSETS[0]![1]], noPartId: true },
        lug_nut_1: { pivot: [HUB_X + NUT_OFFSETS[1]![0], 0.92, HUB_Z + NUT_OFFSETS[1]![1]], noPartId: true },
        lug_nut_2: { pivot: [HUB_X + NUT_OFFSETS[2]![0], 0.92, HUB_Z + NUT_OFFSETS[2]![1]], noPartId: true },
        lug_nut_3: { pivot: [HUB_X + NUT_OFFSETS[3]![0], 0.92, HUB_Z + NUT_OFFSETS[3]![1]], noPartId: true },
        torque_demo: { partId: 'torque-wrench', pivot: [HUB_X + NUT_D * -1, NUT_TOP_Y, HUB_Z + NUT_D] },
        car: { pivot: [CAR_X, 0, CAR_Z], noPartId: true },
      },
      hotspots: ctx.hotspots,
    });
    const root = model.root;

    /* ---------------- 车灯（动态灯泡，挂在 car 组下随车升降） ---------------- */
    const car = model.find('car');
    const headlight = createLamp({ color: 0xfff0c0, radius: 0.085, on: false });
    headlight.group.position.set(1.56, 0.72, 0.48);
    car.add(headlight.group);
    const headlightR = createLamp({ color: 0xfff0c0, radius: 0.085, on: false });
    headlightR.group.position.set(1.56, 0.72, -0.48);
    car.add(headlightR.group);
    const tailL = createLamp({ color: 0xff4d4d, radius: 0.06, on: false });
    tailL.group.position.set(-1.58, 0.72, 0.5);
    car.add(tailL.group);
    const tailR = createLamp({ color: 0xff4d4d, radius: 0.06, on: false });
    tailR.group.position.set(-1.58, 0.72, -0.5);
    car.add(tailR.group);

    /* ---------------- 工具聚焦登记（每个工具节点：pivot 为原始组原点） ---------------- */
    interface ToolEntry {
      group: THREE.Object3D;
      base: THREE.Vector3;
      focusZ: number;
      cur: number;
    }
    const entries: Record<string, ToolEntry> = {};
    const register = (id: string, group: THREE.Object3D, focusZ = 0.5): void => {
      entries[id] = { group, base: group.position.clone(), focusZ, cur: 0 };
    };

    register('spanner', model.find('spanner'));
    register('box-wrench', model.find('box_wrench'));
    register('socket-wrench', model.find('socket_wrench'));
    register('torque-wrench', model.find('torque_wrench_wall'));
    register('screwdriver', model.find('screwdriver'));
    register('pliers', model.find('pliers'));
    register('jack', model.find('jack'), 0);

    const lugNuts = [
      model.find('lug_nut_0'),
      model.find('lug_nut_1'),
      model.find('lug_nut_2'),
      model.find('lug_nut_3'),
    ];
    const pivot = model.find('torque_demo');
    const jackRam = model.find('jack_ram');

    /* ---------------- 墙上的说明板 + 仪表（CanvasTexture，动态） ---------------- */
    const toolPlate = createPlate({
      title: TOOL_PLATE.spanner.title,
      lines: TOOL_PLATE.spanner.lines,
      width: 1.55,
      lamp: 'cyan',
      position: [3.3, 1.85, WALL_Z + 0.16],
    });
    root.add(toolPlate.group);

    const gauge = createGauge({
      title: '締付トルク',
      unit: 'Nm',
      min: 0,
      max: 140,
      value: SPEC_TORQUE,
      mode: 'dial',
      decimals: 0,
      ranges: [
        { to: 80, color: '#f5a524' },
        { to: 105, color: '#4ade80' },
        { to: 140, color: '#ff4d4d' },
      ],
      width: 0.95,
      position: [-3.2, 2.25, WALL_Z + 0.16],
    });
    root.add(gauge.group);

    const torquePlate = createPlate({
      title: `規定トルク ${SPEC_TORQUE} Nm`,
      lines: ['OK：規定のトルク'],
      width: 1.3,
      lamp: 'green',
      position: [-3.2, 1.35, WALL_Z + 0.16],
    });
    root.add(torquePlate.group);

    /* ---------------- 帧更新 ---------------- */
    let lastTool = '';
    let lastTorqueState = '';
    let jackT = 0;
    const nutAngles = [0, 0, 0, 0]; // 予分配（update 内で新規配列を作らない）

    const update = (dt: number, elapsed: number, params: SceneParams): void => {
      // 1) 工具聚焦
      const tool = String(params.tool ?? 'spanner');
      for (const id of Object.keys(entries)) {
        const e = entries[id]!;
        const target = id === tool ? 1 : 0;
        e.cur += (target - e.cur) * Math.min(1, dt * 7);
        if (Math.abs(target - e.cur) < 0.001) e.cur = target;
        e.group.position.z = e.base.z + e.cur * e.focusZ;
        e.group.scale.setScalar(1 + e.cur * 0.22);
      }
      if (tool !== lastTool) {
        lastTool = tool;
        const info = TOOL_PLATE[tool as ToolId] ?? TOOL_PLATE.spanner;
        toolPlate.setText(info.title, info.lines);
        toolPlate.setLamp(tool === 'jack' ? 'amber' : 'cyan');
      }

      // 2) 扭矩 + 对角顺序
      const torque = clamp(Number(params.torque ?? SPEC_TORQUE), 20, 140);
      const diagonal = Boolean(params.diagonal);
      gauge.update(torque);

      let nutIndex = 0;
      let turn = -0.45 + ((torque - 20) / 120) * 0.9;
      if (diagonal) {
        const slot = 0.85; // 秒 / 1 本
        const cyclePos = elapsed / slot;
        const stepIdx = Math.floor(cyclePos) % DIAGONAL_ORDER.length;
        const frac = cyclePos - Math.floor(cyclePos);
        nutIndex = DIAGONAL_ORDER[stepIdx] ?? 0;
        turn = -0.45 + frac * 0.9;
        for (let k = 0; k < DIAGONAL_ORDER.length; k++) {
          const u = cyclePos - k;
          let angle = 0;
          if (u >= 0) {
            const m = Math.floor(u / 4);
            const f = clamp(u - m * 4, 0, 1);
            angle = 0.6 * (m + f);
          }
          nutAngles[DIAGONAL_ORDER[k] ?? k] = angle;
        }
        for (let i = 0; i < 4; i++) lugNuts[i]!.rotation.y = nutAngles[i] as number;
      } else {
        lugNuts[0]!.rotation.y = clamp((torque - 20) / 120, 0, 1) * 0.6;
        for (let i = 1; i < 4; i++) lugNuts[i]!.rotation.y = 0;
      }
      const np = NUT_OFFSETS[nutIndex] ?? NUT_OFFSETS[0]!;
      pivot.position.set(HUB_X + np[0], NUT_TOP_Y, HUB_Z + np[1]);
      pivot.rotation.y = turn;

      // 3) 是否在规定扭矩内
      const diff = torque - SPEC_TORQUE;
      const state = Math.abs(diff) <= 5 ? 'ok' : diff < 0 ? 'low' : 'over';
      if (state !== lastTorqueState) {
        lastTorqueState = state;
        if (state === 'ok') {
          torquePlate.setText(`規定トルク ${SPEC_TORQUE} Nm`, ['OK：規定のトルク', '最後に確認する']);
          torquePlate.setLamp('green');
        } else if (state === 'low') {
          torquePlate.setText(`規定トルク ${SPEC_TORQUE} Nm`, ['緩すぎ（トルク不足）']);
          torquePlate.setLamp('amber');
        } else {
          torquePlate.setText(`規定トルク ${SPEC_TORQUE} Nm`, ['締めすぎ（過大トルク）']);
          torquePlate.setLamp('red');
        }
      }

      // 4) 千斤顶
      const jackTarget = params.jack ? 1 : 0;
      jackT += (jackTarget - jackT) * Math.min(1, dt * 3.5);
      if (Math.abs(jackTarget - jackT) < 0.002) jackT = jackTarget;
      jackRam.position.set(JACK_X, JACK_RAM_Y + jackT * JACK_RAM_TRAVEL, JACK_Z);
      car.position.set(CAR_X, jackT * 0.2, CAR_Z);
      car.rotation.z = -jackT * 0.012;
    };

    update(0, 0, { tool: 'spanner', torque: SPEC_TORQUE, diagonal: false, jack: false });

    return {
      root,
      update,
      dispose(): void {
        gauge.dispose();
        toolPlate.dispose();
        torquePlate.dispose();
        disposeMaterials(mats);
        disposeObject(root);
      },
    };
  },
});

export { scene as inspect02Scene };
export default scene;
