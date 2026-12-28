/**
 * inspect-01 点検整備の基礎（检查保养基础）
 *
 * 低多边形整备车间：双立柱举升机 + 整车 + 工作台上的日常点检物品（机油 / 冷却水 / 蓄电池液 / 车窗清洗液）
 * 与轮胎、灯光，以及墙上的「点検整備記録簿」说明板。
 * 参数：mode（日常点検 / 定期点検 / 分解整備）、lift（举升机升降）、engineOn（灯光点灯）。
 * 只复述单元正文已有结论：日常点检项目、定期点检周期、记录符号、点检顺序。
 */
import * as THREE from 'three';
import {
  createBattery,
  createBench,
  createContainer,
  createMaterials,
  createPlate,
  defineScene,
  disposeMaterials,
  disposeObject,
  setPartId,
  type SceneDefinition,
  type SceneInstance,
  type SceneParams,
} from '../../kit';
import { createCarShell, createLift, createWorkshop, liftTravel, workshopWallZ } from './inspect-a/workshop';

const WORKSHOP = { width: 9, depth: 7, wallHeight: 3 };
const WALL_Z = workshopWallZ(WORKSHOP);

const scene: SceneDefinition = defineScene({
  id: 'inspect-01',
  titleJa: '点検整備の基礎',
  titleZh: '检查保养基础',
  camera: { position: [5.2, 3.4, 6.8], target: [0.2, 1.0, -0.6], fov: 45 },
  presets: [
    { id: 'overview', label: '全体', position: [5.2, 3.4, 6.8], target: [0.2, 1.0, -0.6] },
    { id: 'front', label: '車両まわり', position: [3.7, 1.7, 2.7], target: [1.3, 0.8, 0.2] },
    { id: 'bench', label: '点検物品', position: [-2.1, 1.9, -0.5], target: [-2.2, 1.0, -2.7] },
    { id: 'lift', label: 'リフトアップ', position: [4.6, 2.8, 4.4], target: [0.6, 1.5, 0.2] },
    { id: 'record', label: '記録簿', position: [1.7, 2.2, -0.5], target: [2.1, 1.7, -3.1] },
  ],
  params: [
    {
      key: 'mode',
      kind: 'select',
      label: '点検の種類',
      description: '切换点检种类：日常点检（驾驶员等实施）/ 定期点检（3か月・6か月・1年・2年）/ 分解整备（拆解保养）。',
      defaultValue: 'daily',
      options: [
        { value: 'daily', label: '日常点検' },
        { value: 'periodic', label: '定期点検' },
        { value: 'overhaul', label: '分解整備' },
      ],
    },
    {
      key: 'lift',
      kind: 'slider',
      label: 'リフト上昇',
      description: '举升机升降：必要时用千斤顶或举升机把车抬起，进行检查和测量。',
      defaultValue: 0,
      min: 0,
      max: 100,
      step: 5,
      unit: '%',
    },
    {
      key: 'engineOn',
      kind: 'toggle',
      label: '灯火装置',
      description: '灯光装置的确认：前照灯与尾灯点亮，进行动作确认。',
      defaultValue: false,
    },
  ],
  hotspots: [
    {
      id: 'tire',
      labelJa: 'タイヤ',
      labelZh: '轮胎',
      labelEn: 'tire',
      description:
        '日常点検の項目：タイヤの空気圧と溝（みぞ）の深さを確認する。（日常点检：确认轮胎气压与花纹深度）',
      position: [1.55, 0.62, 0.92],
      followPart: true,
    },
    {
      id: 'oil-level',
      labelJa: 'エンジン・オイル',
      labelZh: '发动机机油',
      labelEn: 'engine oil',
      description:
        '日常点検の項目：エンジン・オイルの量を確認する。少ない時は L（給油）。（日常点检：确认发动机机油量）',
      position: [-2.55, 1.3, -2.7],
      followPart: true,
    },
    {
      id: 'coolant',
      labelJa: '冷却水',
      labelZh: '冷却水',
      labelEn: 'coolant',
      description: '日常点検の項目：冷却水の量を確認する。（日常点检：确认冷却水量）',
      position: [-1.95, 1.24, -2.7],
      followPart: true,
    },
    {
      id: 'battery',
      labelJa: 'バッテリ液',
      labelZh: '蓄电池液',
      labelEn: 'battery fluid',
      description: '日常点検の項目：バッテリ液の量を確認する。（日常点检：确认蓄电池液）',
      position: [-3.2, 1.26, -2.7],
      followPart: true,
    },
    {
      id: 'washer',
      labelJa: 'ウインドウォッシャ液',
      labelZh: '车窗清洗液',
      labelEn: 'washer fluid',
      description: '日常点検の項目：ウインドウォッシャ液の量を確認する。（日常点检：确认车窗清洗液）',
      position: [-1.35, 1.28, -2.7],
      followPart: true,
    },
    {
      id: 'lights',
      labelJa: '灯火装置',
      labelZh: '灯光装置',
      labelEn: 'lights',
      description:
        '日常点検の項目：灯火装置を確認する。パラメータ「灯火装置」を ON にすると前照灯と尾灯が点灯する。（日常点检：确认灯光装置）',
      position: [2.2, 0.95, 0.68],
      followPart: true,
    },
    {
      id: 'record',
      labelJa: '点検整備記録簿',
      labelZh: '点检整备记录簿',
      labelEn: 'maintenance record book',
      description:
        '点検や整備の結果は点検整備記録簿に書く。記号は A 調整・× 交換・L 給油・C 清掃・△ 修理・T 締付。最後に記録する。（结果填入记录簿，并用规定符号）',
      position: [2.5, 2.15, -3.05],
      followPart: true,
    },
  ],
  steps: [
    {
      id: 'step-overview',
      label: '全体を見る',
      captionJa: '点検の順序：安全確認 → 点検・測定 → 整備 → 動作確認 → 記録。',
      captionZh:
        '点检顺序：先安全确认 →（必要时用举升机抬起）检查与测量 → 保养 → 动作确认 → 最后做记录。汽车在使用中零件会逐渐劣化，所以要在故障前定期检查（预防保全）。',
      presetId: 'overview',
      params: { mode: 'daily', lift: 0, engineOn: false },
      highlight: ['record'],
    },
    {
      id: 'step-daily',
      label: '日常点検の項目',
      captionJa: '運転者等が行う点検：タイヤ・オイル・冷却水・バッテリ液・灯火・ウォッシャ液。',
      captionZh:
        '日常点检由驾驶员等人在开车前或每天进行：确认轮胎气压与花纹深度、发动机机油量、冷却水量、蓄电池液、灯光装置、车窗清洗液。把灯光打开做动作确认。',
      presetId: 'bench',
      params: { mode: 'daily', lift: 0, engineOn: true },
      highlight: ['oil-level', 'coolant', 'battery', 'washer'],
    },
    {
      id: 'step-tire',
      label: 'タイヤと灯火',
      captionJa: 'タイヤの空気圧・溝の深さと、灯火装置の点灯を確認する。',
      captionZh: '走近车辆一侧：确认轮胎气压与花纹深度，并打开灯光装置做动作确认（举升机此时不升起）。',
      presetId: 'front',
      params: { mode: 'daily', lift: 0, engineOn: true },
      highlight: ['tire', 'lights'],
    },
    {
      id: 'step-lift',
      label: 'リフトで持ち上げる',
      captionJa: '必要に応じてジャッキやリフトで車を持ち上げ、点検・測定を行う。',
      captionZh: '必要时用千斤顶或举升机把车抬起，进行检查和测量（此时可接近轮胎等部位）。',
      presetId: 'lift',
      params: { mode: 'periodic', lift: 100, engineOn: false },
      highlight: ['tire'],
    },
    {
      id: 'step-record',
      label: '記録簿に記録',
      captionJa: '定期点検は3か月・6か月・1年・2年ごと。結果は点検整備記録簿に記録する。',
      captionZh:
        '定期点检按车种和使用方式，每3个月、6个月、1年、2年进行；拆解检查叫分解整备。结果记入「点检整备记录簿」：A 调整、× 更换、L 加油液、C 清洁、△ 修理、T 紧固。',
      presetId: 'record',
      params: { mode: 'periodic', lift: 0 },
      highlight: ['record'],
    },
  ],

  build(): SceneInstance {
    const mats = createMaterials();
    const root = new THREE.Group();
    root.name = 'inspect-01-root';

    /* ---------------- 车间 + 举升机 + 整车 ---------------- */
    root.add(createWorkshop(mats, WORKSHOP));

    const LIFT_X = 0.6;
    const LIFT_Z = 0.2;
    const lift = createLift(mats);
    lift.group.position.set(LIFT_X, 0, LIFT_Z);
    root.add(lift.group);

    const car = createCarShell(mats);
    car.group.position.set(LIFT_X, 0, LIFT_Z);
    setPartId(car.frontLeftWheel, 'tire');
    setPartId(car.headlight, 'lights');
    root.add(car.group);

    /* ---------------- 工作台 + 日常点检物品 ---------------- */
    const bench = createBench({ width: 2.9, depth: 0.8, height: 0.85 });
    bench.position.set(-2.3, 0, -2.7);
    root.add(bench);
    const BENCH_Y = 0.86;

    const oil = createContainer({
      shape: 'bottle',
      radius: 0.13,
      height: 0.42,
      shellMaterial: mats.steelDark,
      liquidColor: 0xf5a524,
      level: 0.55,
    });
    oil.group.position.set(-2.55, BENCH_Y, -2.7);
    setPartId(oil.group, 'oil-level');
    root.add(oil.group);

    const coolant = createContainer({
      shape: 'drum',
      radius: 0.17,
      height: 0.34,
      shellMaterial: mats.darkMetal,
      liquidColor: 0x4fb3e8,
      level: 0.7,
    });
    coolant.group.position.set(-1.95, BENCH_Y, -2.7);
    setPartId(coolant.group, 'coolant');
    root.add(coolant.group);

    const washer = createContainer({
      shape: 'bottle',
      radius: 0.11,
      height: 0.38,
      shellMaterial: mats.plastic,
      liquidColor: 0x8fd4e8,
      level: 0.5,
    });
    washer.group.position.set(-1.35, BENCH_Y, -2.7);
    setPartId(washer.group, 'washer');
    root.add(washer.group);

    const battery = createBattery({ width: 0.46, height: 0.3, depth: 0.26 });
    battery.position.set(-3.2, BENCH_Y, -2.7);
    setPartId(battery, 'battery');
    root.add(battery);

    /* ---------------- 墙上的说明板 ---------------- */
    const recordPlate = createPlate({
      title: '点検整備記録簿',
      lines: ['A 調整　× 交換', 'L 給油　C 清掃', '△ 修理　T 締付'],
      width: 1.35,
      lamp: 'amber',
      position: [2.5, 1.75, WALL_Z + 0.12],
    });
    setPartId(recordPlate.group, 'record');
    root.add(recordPlate.group);

    const modePlate = createPlate({
      title: '日常点検',
      lines: ['運転者等が行う点検', 'タイヤ空気圧・溝の深さ', 'エンジン・オイルの量', '冷却水・バッテリ液'],
      width: 1.5,
      lamp: 'green',
      position: [-2.3, 1.75, WALL_Z + 0.12],
    });
    root.add(modePlate.group);

    /* ---------------- 帧更新 ---------------- */
    let currentLift = 0;
    let lastMode = '';

    const update = (dt: number, _elapsed: number, params: SceneParams): void => {
      // 举升机（平滑跟随滑块）
      const targetLift = Math.min(1, Math.max(0, Number(params.lift ?? 0) / 100));
      currentLift += (targetLift - currentLift) * Math.min(1, dt * 4);
      if (Math.abs(targetLift - currentLift) < 0.002) currentLift = targetLift;
      lift.setLift(currentLift);
      car.group.position.y = currentLift * liftTravel;

      // 灯光装置
      car.setLights(Boolean(params.engineOn));

      // 说明板随点检种类变化
      const mode = String(params.mode ?? 'daily');
      if (mode !== lastMode) {
        lastMode = mode;
        if (mode === 'periodic') {
          modePlate.setText('定期点検', ['3か月・6か月・1年・2年', '車の種類と使い方による', '結果は記録簿に記録']);
          modePlate.setLamp('cyan');
        } else if (mode === 'overhaul') {
          modePlate.setText('分解整備', ['車を分解して行う点検', '結果は記録簿に記録', '整備の後は作動確認']);
          modePlate.setLamp('amber');
        } else {
          modePlate.setText('日常点検', [
            '運転者等が行う点検',
            'タイヤ空気圧・溝の深さ',
            'エンジン・オイルの量',
            '冷却水・バッテリ液',
          ]);
          modePlate.setLamp('green');
        }
      }
    };

    update(0, 0, { lift: 0, mode: 'daily', engineOn: false });

    return {
      root,
      update,
      dispose(): void {
        recordPlate.dispose();
        modePlate.dispose();
        disposeMaterials(mats);
        disposeObject(root);
      },
    };
  },
});

export { scene as inspect01Scene };
export default scene;
