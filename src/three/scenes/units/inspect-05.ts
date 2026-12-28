/**
 * inspect-05 実技試験（判断等試験）の基礎
 * 3D 整備工位：车辆（举升机）/ 工具台 / 千斤顶 + 轮挡 + 马凳 / 作业者（保护具・指差呼称）/ 灭火器 / 燃料罐。
 * 参数与热点用于展示正文中的安全作业要求与「適切 / 不適切」判断，说明只复述正文。
 */
import * as THREE from 'three';
import {
  createBackWall,
  createContainer,
  createLamp,
  createMaterials,
  createPlate,
  createPlatform,
  createSphereMesh,
  createWheel,
  defineScene,
  disposeMaterials,
  disposeObject,
  setPartId,
  type SceneDefinition,
  type SceneInstance,
  type SceneParams,
} from '../../kit';
import { createExtinguisher, createFloorJack, createStand, createWheelChock } from './inspect-b/common';
import { createCar, createLift, createToolsBench, createWorker } from './inspect-b/practicalProps';

type ScenarioKey = 'ppe' | 'shisa' | 'jack' | 'lift' | 'fire';

const JUDGE: Record<ScenarioKey, { ok: string[]; ng: string[] }> = {
  ppe: {
    ok: ['作業帽・安全靴・保護メガネなどの保護具を使う'],
    ng: ['保護メガネを着用していない', '安全作業には作業帽・安全靴・保護メガネなどの保護具を使う'],
  },
  shisa: {
    ok: ['声を出して指を差す「指差呼称」を行う'],
    ng: ['指差呼称をしていない', '声を出して指を差す指差呼称も大切'],
  },
  jack: {
    ok: ['ジャッキには輪止めとウマを使う'],
    ng: ['輪止めとウマがない', 'ジャッキには輪止めとウマを使う'],
  },
  lift: {
    ok: ['リフトではロックを確認する'],
    ng: ['リフトのロックを確認していない', 'リフトではロックを確認する'],
  },
  fire: {
    ok: ['燃料やバッテリの近くでは火気厳禁'],
    ng: ['燃料・バッテリの近くで火気がある', '燃料やバッテリの近くでは火気厳禁'],
  },
};

const scene: SceneDefinition = defineScene({
  id: 'inspect-05',
  titleJa: '実技試験（判断等試験）の基礎',
  titleZh: '实操考试（判断等测验）基础',
  camera: { position: [0, 3.8, 7.6], target: [0, 1.0, 0], fov: 45 },
  presets: [
    { id: 'overview', label: '工位全体', position: [0, 3.8, 7.6], target: [0, 1.0, 0] },
    { id: 'worker', label: '作業者（保護具）', position: [-1.0, 1.8, 4.2], target: [-1.35, 1.05, 1.4] },
    { id: 'jack', label: 'ジャッキ作業', position: [-2.1, 1.7, 3.3], target: [-2.5, 0.4, 0.55] },
    { id: 'lift', label: 'リフト', position: [3.8, 2.4, 4.6], target: [0.7, 1.3, 0] },
    { id: 'tools', label: '工具台', position: [3.2, 1.8, 3.4], target: [3.05, 0.95, 1.05] },
    { id: 'fire', label: '燃料・バッテリ', position: [3.5, 1.6, 3.6], target: [3.7, 0.8, 1.5] },
  ],
  params: [
    {
      key: 'scenario',
      kind: 'select',
      label: '確認する場面',
      description: '选择判断场面：保護具 / 指差呼称 / ジャッキ / リフトのロック / 火気厳禁。',
      defaultValue: 'ppe',
      options: [
        { value: 'ppe', label: '保護具（作業帽・安全靴・保護メガネ）' },
        { value: 'shisa', label: '指差呼称' },
        { value: 'jack', label: 'ジャッキ（輪止め・ウマ）' },
        { value: 'lift', label: 'リフトのロック' },
        { value: 'fire', label: '火気厳禁' },
      ],
    },
    {
      key: 'safe',
      kind: 'toggle',
      label: '適切な作業か',
      description:
        '切换为不正确的示例（不適切）时，对应的安全措施消失/出现（护目镜、轮挡与马凳、举升机锁止、火气），判定牌显示不適切与理由。',
      defaultValue: true,
    },
  ],
  hotspots: [
    {
      id: 'car',
      labelJa: '車両',
      labelZh: '车辆',
      description:
        '実技試験（判断等試験）在计算机（CBT）上进行：不是实际拆解汽车，而是观看作业情形、图或插图，判断其是否恰当（適切 / 不適切）。',
      position: [0.8, 2.62, 0],
    },
    {
      id: 'lift',
      labelJa: 'リフト',
      labelZh: '举升机',
      description: 'リフトではロックを確認する。',
      position: [0.8, 1.5, 0.95],
    },
    {
      id: 'jack',
      labelJa: 'ジャッキ',
      labelZh: '千斤顶',
      description: 'ジャッキには輪止めとウマを使う。',
      position: [-2.05, 0.85, 0.75],
    },
    {
      id: 'chock',
      labelJa: '輪止め',
      labelZh: '轮挡',
      description: 'ジャッキを使うときは輪止め（轮挡）を当てる。',
      position: [-3.45, 0.35, 0.6],
    },
    {
      id: 'stand',
      labelJa: 'ウマ',
      labelZh: '支架（马凳）',
      description: 'ジャッキには輪止めとウマ（支架 / 马凳）を使う。',
      position: [-1.4, 0.78, 0.4],
    },
    {
      id: 'ppe',
      labelJa: '保護具',
      labelZh: '劳保用品',
      description: '安全作业要使用作業帽、安全靴、保護メガネ等劳保用品。',
      position: [-1.35, 1.72, 1.6],
    },
    {
      id: 'shisa',
      labelJa: '指差呼称',
      labelZh: '指差呼称',
      description: '出声并手指确认的「指差呼称」也很重要。',
      position: [-1.74, 1.32, 1.18],
    },
    {
      id: 'tools',
      labelJa: '工具・測定具',
      labelZh: '工具与量具',
      description:
        '判断时要仔细观察图中工具的用法；学科中学到的工具和量具名称、规定扭矩、压缩压力等知识很有帮助。',
      position: [3.05, 1.25, 1.05],
    },
    {
      id: 'fire',
      labelJa: '火気厳禁',
      labelZh: '严禁烟火',
      description: '燃料やバッテリの近くでは火気厳禁。',
      position: [3.9, 0.85, 1.85],
    },
  ],
  steps: [
    {
      id: 'step-format',
      label: '試験の形式（判断等試験）',
      captionZh:
        '実技試験是「判断等試験」：CBT 进行，不实际拆车，而是看作业情形、图纸或插图判断適切/不適切。3 课题 9 题 20 分钟、60% 以上合格；学科 30 题 60 分钟、65% 以上；两科都必须合格。',
      captionJa: '3課題・9問・20分、60%以上で合格。学科は30問・60分・65%以上。',
      presetId: 'overview',
      params: { scenario: 'ppe', safe: true },
      highlight: ['car'],
    },
    {
      id: 'step-ppe',
      label: '保護具を着ける',
      captionZh: '安全作业要使用作業帽、安全靴、保護メガネ等劳保用品；出声并手指确认的指差呼称也很重要。',
      captionJa: '作業帽・安全靴・保護メガネなどの保護具を使う。',
      presetId: 'worker',
      params: { scenario: 'ppe', safe: true },
      highlight: ['ppe'],
    },
    {
      id: 'step-shisa',
      label: '指差呼称',
      captionZh: '声を出して指を差す「指差呼称」も大切。把「適切な作業か」切换为不適切可看错误示例。',
      captionJa: '声を出して指を差す指差呼称も大切。',
      presetId: 'worker',
      params: { scenario: 'shisa', safe: true },
      highlight: ['shisa'],
    },
    {
      id: 'step-jack',
      label: 'ジャッキと輪止め・ウマ',
      captionZh: 'ジャッキには輪止めとウマ（支架）を使う。',
      captionJa: 'ジャッキには輪止めとウマを使い、リフトではロックを確認する。',
      presetId: 'jack',
      params: { scenario: 'jack', safe: true },
      highlight: ['jack', 'chock', 'stand'],
    },
    {
      id: 'step-lift',
      label: 'リフトのロック確認',
      captionZh: 'リフトではロックを確認する。',
      captionJa: 'リフトではロックを確認する。',
      presetId: 'lift',
      params: { scenario: 'lift', safe: true },
      highlight: ['lift'],
    },
    {
      id: 'step-fire',
      label: '火気厳禁',
      captionZh: '燃料和蓄电池附近严禁烟火（火気厳禁）。',
      captionJa: '燃料やバッテリの近くでは火気厳禁。',
      presetId: 'fire',
      params: { scenario: 'fire', safe: true },
      highlight: ['fire'],
    },
    {
      id: 'step-ng',
      label: '不適切な例を見る',
      captionZh:
        '不適切示例：千斤顶没有轮挡和马凳 → 不適切。读题时要看清工具用法、千斤顶支法、保护具和火气处理再判断。',
      captionJa: '輪止めとウマがない → 不適切。図の中の工具の使い方やジャッキの掛け方をよく見る。',
      presetId: 'jack',
      params: { scenario: 'jack', safe: false },
      highlight: ['chock', 'stand'],
    },
  ],

  build(): SceneInstance {
    const mats = createMaterials();
    const root = new THREE.Group();
    root.name = 'inspect-05-root';

    /* ---------------- 地面 / 背墙 ---------------- */
    root.add(createPlatform({ width: 8.6, depth: 5.6, material: mats.floor }));
    root.add(createBackWall({ width: 8.6, height: 3.1, position: [0, 1.55, -2.75] }));

    /* ---------------- リフト + 車両 ---------------- */
    const lift = createLift(mats);
    lift.group.position.set(0.8, 0, 0);
    setPartId(lift.group, 'lift');
    root.add(lift.group);

    const car = createCar(mats);
    car.position.set(0.8, 1.35, 0); // 举升机跑道台面 y = 1.35
    setPartId(car, 'car');
    root.add(car);

    /* ---------------- ジャッキ作業区（轮胎 + 轮挡 + 千斤顶 + 马凳） ---------------- */
    const tire = createWheel({
      radius: 0.36,
      width: 0.24,
      tireMaterial: mats.rubber,
      rimMaterial: mats.aluminum,
      hubMaterial: mats.steelDark,
    });
    tire.position.set(-3.0, 0.36, 0.6);
    root.add(tire);

    const chockA = createWheelChock(mats);
    chockA.position.set(-3.45, 0, 0.6);
    setPartId(chockA, 'chock');
    root.add(chockA);

    const chockB = createWheelChock(mats);
    chockB.position.set(-2.55, 0, 0.6);
    chockB.rotation.y = Math.PI;
    setPartId(chockB, 'chock');
    root.add(chockB);

    const jack = createFloorJack(mats);
    jack.position.set(-2.05, 0, 0.75);
    setPartId(jack, 'jack');
    root.add(jack);

    const stand = createStand(mats);
    stand.position.set(-1.4, 0, 0.4);
    setPartId(stand, 'stand');
    root.add(stand);

    /* ---------------- 作業者（保護具・指差呼称） ---------------- */
    const worker = createWorker(mats);
    worker.group.position.set(-1.35, 0, 1.6);
    worker.group.rotation.y = Math.PI + 0.25;
    setPartId(worker.group, 'ppe');
    setPartId(worker.arm, 'shisa'); // 手臂子树覆盖为 shisa
    root.add(worker.group);

    /* ---------------- 工具台（工具 + 蓄电池） ---------------- */
    const tools = createToolsBench(mats);
    tools.position.set(3.05, 0, 1.05);
    setPartId(tools, 'tools');
    root.add(tools);

    /* ---------------- 燃料罐（火気厳禁） + 火焰（不適切示例） ---------------- */
    const fuelShell = new THREE.MeshStandardMaterial({ color: 0xb3261e, metalness: 0.25, roughness: 0.55 });
    const fuelCan = createContainer({
      shape: 'drum',
      radius: 0.17,
      height: 0.46,
      shellMaterial: fuelShell,
      liquidColor: 0xe0b64a,
      level: 0.75,
    });
    fuelCan.group.position.set(3.9, 0, 1.85);
    setPartId(fuelCan.group, 'fire');
    root.add(fuelCan.group);

    const flame = new THREE.Group();
    flame.name = 'flame';
    flame.position.set(3.62, 0.72, 1.72);
    flame.add(createSphereMesh(0.07, mats.hot, { position: [0, 0, 0], segments: 12 }));
    flame.add(createSphereMesh(0.045, mats.spark, { position: [0, 0.11, 0], segments: 10 }));
    flame.visible = false;
    root.add(flame);

    /* ---------------- 灭火器 ---------------- */
    const extinguisher = createExtinguisher(mats);
    extinguisher.position.set(-0.8, 0, -2.1);
    root.add(extinguisher);

    /* ---------------- リフト锁止指示灯 ---------------- */
    const lockGreen = createLamp({ color: 0x4ade80, radius: 0.05, on: true, position: [2.25, 1.46, 0.95] });
    root.add(lockGreen.group);
    const lockRed = createLamp({ color: 0xff4d4d, radius: 0.05, on: false, position: [2.25, 1.46, 1.1] });
    root.add(lockRed.group);

    /* ---------------- 说明板：試験形式 + 判定 ---------------- */
    const guidePlate = createPlate({
      title: '実技試験（判断等試験）',
      lines: [
        'CBT で行う判断等試験',
        '3課題・9問・20分・60%以上',
        '学科は30問・60分・65%以上',
        '学科と実技の両方に合格が必要',
      ],
      width: 1.75,
      canvasHeight: 200,
      titleSize: 22,
      fontSize: 18,
      lamp: 'cyan',
      position: [-2.5, 2.45, -2.65],
    });
    root.add(guidePlate.group);

    const judgePlate = createPlate({
      title: '判定：適切',
      lines: JUDGE.ppe.ok,
      width: 1.5,
      titleSize: 22,
      lamp: 'green',
      position: [3.05, 2.45, -2.65],
    });
    root.add(judgePlate.group);

    /* ---------------- 帧更新：只读 params / elapsed ---------------- */
    let lastJudgeKey = '';

    const update = (dt: number, _elapsed: number, params: SceneParams): void => {
      const rawScenario = String(params.scenario ?? 'ppe');
      const scenario: ScenarioKey = rawScenario in JUDGE ? (rawScenario as ScenarioKey) : 'ppe';
      const safe = params.safe !== false;

      // 保護メガネ：保護具场面的不適切示例 → 未戴护目镜
      worker.goggles.visible = !(scenario === 'ppe' && !safe);

      // 指差呼称：仅指差呼称场面的適切示例时伸出手臂
      const targetArm = scenario === 'shisa' && safe ? -1.35 : 0.15;
      const k = dt > 0 ? Math.min(1, dt * 6) : 1;
      worker.arm.rotation.x += (targetArm - worker.arm.rotation.x) * k;

      // ジャッキ：不適切示例去掉轮挡与马凳
      const jackSafe = !(scenario === 'jack' && !safe);
      chockA.visible = jackSafe;
      chockB.visible = jackSafe;
      stand.visible = jackSafe;

      // リフトのロック：未锁时锁止杆拉出、红灯亮
      const liftLocked = !(scenario === 'lift' && !safe);
      lift.lockBar.position.z = liftLocked ? 0.95 : 1.26;
      lockGreen.setOn(liftLocked);
      lockRed.setOn(!liftLocked);

      // 火気：不適切示例出现火焰
      flame.visible = scenario === 'fire' && !safe;
      const flamePulse = 1 + 0.12 * Math.sin(_elapsed * 9);
      if (flame.visible) flame.scale.setScalar(flamePulse);

      // 判定牌只在状态变化时重绘
      const judgeKey = `${scenario}:${safe ? 1 : 0}`;
      if (lastJudgeKey !== judgeKey) {
        lastJudgeKey = judgeKey;
        judgePlate.setText(safe ? '判定：適切' : '判定：不適切', safe ? JUDGE[scenario].ok : JUDGE[scenario].ng);
        judgePlate.setLamp(safe ? 'green' : 'red');
      }
    };

    update(0, 0, {}); // 首帧同步初始化

    return {
      root,
      update,
      dispose(): void {
        guidePlate.dispose();
        judgePlate.dispose();
        disposeMaterials(mats);
        disposeObject(root);
      },
    };
  },
});

export default scene;
