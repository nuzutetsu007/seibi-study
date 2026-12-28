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
  createBench,
  createBoxMesh,
  createGauge,
  createMaterials,
  createPlate,
  createScrewdriver,
  createWrench,
  defineScene,
  disposeMaterials,
  disposeObject,
  setPartId,
  type SceneDefinition,
  type SceneInstance,
  type SceneParams,
} from '../../kit';
import { clamp } from '../../kit';
import { createCarShell, createWorkshop, workshopWallZ } from './inspect-a/workshop';
import {
  createBoxWrench,
  createJack,
  createLugHub,
  createPliers,
  createSocketWrench,
  createTorqueWrench,
  createWheelChock,
} from './inspect-a/tools';

const WORKSHOP = { width: 9, depth: 7, wallHeight: 3 };
const WALL_Z = workshopWallZ(WORKSHOP);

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

  build(): SceneInstance {
    const mats = createMaterials();
    const root = new THREE.Group();
    root.name = 'inspect-02-root';

    /* ---------------- 车间 + 工具墙 ---------------- */
    root.add(createWorkshop(mats, WORKSHOP));

    const board = new THREE.Group();
    board.name = 'pegboard';
    board.add(createBoxMesh([4.6, 2, 0.06], mats.steelDark, { name: 'pegboard-panel' }));
    board.position.set(0, 1.75, WALL_Z + 0.14);
    root.add(board);

    // 工具挂点（墙面 z）
    const WALL_TOOL_Z = WALL_Z + 0.28;
    const TOOL_Y = 1.75;

    interface ToolEntry {
      group: THREE.Group;
      base: THREE.Vector3;
      baseScale: number;
      focusZ: number;
      cur: number;
    }
    const entries: Record<string, ToolEntry> = {};
    const register = (
      id: string,
      group: THREE.Group,
      baseScale = 1,
      focusZ = 0.5,
    ): void => {
      entries[id] = { group, base: group.position.clone(), baseScale, focusZ, cur: 0 };
      root.add(group);
    };

    // スパナ（両口）
    const spanner = createWrench({ length: 0.52, material: mats.chrome, name: 'spanner' });
    spanner.position.set(-2.1, TOOL_Y, WALL_TOOL_Z);
    setPartId(spanner, 'spanner');
    register('spanner', spanner);

    // めがねレンチ
    const boxWrench = createBoxWrench(mats, 0.52);
    boxWrench.position.set(-1.4, TOOL_Y, WALL_TOOL_Z);
    setPartId(boxWrench, 'box-wrench');
    register('box-wrench', boxWrench);

    // ソケット・レンチ
    const socketWrench = createSocketWrench(mats, 0.44);
    socketWrench.position.set(-0.7, TOOL_Y + 0.16, WALL_TOOL_Z);
    setPartId(socketWrench, 'socket-wrench');
    register('socket-wrench', socketWrench);

    // トルク・レンチ（墙上展示）
    const torqueWall = createTorqueWrench(mats, 0.7);
    torqueWall.position.set(0.1, TOOL_Y, WALL_TOOL_Z);
    setPartId(torqueWall, 'torque-wrench');
    register('torque-wrench', torqueWall);

    // ドライバ / プライヤ
    const screwdriver = createScrewdriver({ length: 0.46 });
    screwdriver.position.set(0.95, TOOL_Y, WALL_TOOL_Z);
    setPartId(screwdriver, 'screwdriver');
    register('screwdriver', screwdriver);

    const pliers = createPliers(mats, 0.34);
    pliers.position.set(1.6, TOOL_Y, WALL_TOOL_Z);
    setPartId(pliers, 'pliers');
    register('pliers', pliers);

    /* ---------------- 工作台 + 扭矩实演 ---------------- */
    const bench = createBench({ width: 4.8, depth: 0.8, height: 0.85 });
    bench.position.set(0, 0, -2.2);
    root.add(bench);
    const BENCH_Y = 0.86;

    const hub = createLugHub(mats, 0.17);
    const HUB_X = 0.9;
    const HUB_Z = -2.2;
    hub.group.position.set(HUB_X, BENCH_Y, HUB_Z);
    setPartId(hub.group, 'torque-wrench');
    root.add(hub.group);

    const NUT_TOP_Y = BENCH_Y + 0.11;

    // 扭力扳手实演：pivot 放在螺母正上方，套筒套住螺母，绕 Y 转动
    const pivot = new THREE.Group();
    pivot.name = 'torque-pivot';
    const wrenchLen = 0.7;
    const demoWrench = createTorqueWrench(mats, wrenchLen);
    demoWrench.position.set(-wrenchLen * 0.4, wrenchLen * 0.13, 0);
    setPartId(demoWrench, 'torque-wrench');
    pivot.add(demoWrench);
    const start = hub.nutPosition(0);
    pivot.position.set(HUB_X + start[0], NUT_TOP_Y, HUB_Z + start[2]);
    root.add(pivot);

    /* ---------------- 右侧：整车 + 千斤顶 + 轮挡 ---------------- */
    const CAR_X = 2.9;
    const CAR_Z = 1.4;
    const car = createCarShell(mats, { bodyColor: 0x8a4a2f });
    car.group.position.set(CAR_X, 0, CAR_Z);
    root.add(car.group);

    const jack = createJack(mats);
    jack.group.scale.setScalar(0.55);
    jack.group.position.set(CAR_X - 0.2, 0, CAR_Z + 0.58);
    setPartId(jack.group, 'jack');
    register('jack', jack.group, 0.55, 0);

    const chock = createWheelChock(mats);
    chock.position.set(CAR_X - 1.47, 0, CAR_Z + 0.72);
    setPartId(chock, 'chock');
    root.add(chock);

    /* ---------------- 墙上的说明板 + 仪表 ---------------- */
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
        e.group.scale.setScalar(e.baseScale * (1 + e.cur * 0.22));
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
        for (let i = 0; i < 4; i++) hub.setNutAngle(i, nutAngles[i] as number);
      } else {
        hub.setNutAngle(0, clamp((torque - 20) / 120, 0, 1) * 0.6);
        for (let i = 1; i < 4; i++) hub.setNutAngle(i, 0);
      }
      const np = hub.nutPosition(nutIndex);
      pivot.position.set(HUB_X + np[0], NUT_TOP_Y, HUB_Z + np[2]);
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
      jack.setRaise(jackT);
      car.group.position.y = jackT * 0.2;
      car.group.rotation.z = -jackT * 0.012;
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
