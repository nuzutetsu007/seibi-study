/**
 * inspect-04 検査機器と測定
 * 3D 検査ライン：コンプレッション・ゲージ / タイヤ空気圧・溝ゲージ / ホイール・アライメント・テスタ /
 * 排気ガス測定器 / バッテリ比重計・サーキット・テスタ・クーラント・テスタ。
 * 说明文字只复述该单元正文已有结论。
 */
import * as THREE from 'three';
import {
  createBackWall,
  createFlow,
  createGauge,
  createMaterials,
  createPlate,
  defineScene,
  disposeMaterials,
  disposeObject,
  type SceneDefinition,
  type SceneInstance,
  type SceneParams,
} from '../../kit';
import { approach, createFocusRing, createInspectionFloor } from './inspect-b/common';
import {
  createAlignmentStation,
  createCompressionStation,
  createElectricalStation,
  createExhaustStation,
  createTireStation,
} from './inspect-b/inspectionEquipment';

const STATION_X = {
  compression: -3.5,
  tire: -1.85,
  alignment: -0.2,
  exhaust: 1.55,
  electrical: 3.3,
} as const;

type DeviceKey = keyof typeof STATION_X;

const DEVICE_INFO: Record<DeviceKey, { title: string; lines: string[] }> = {
  compression: {
    title: 'コンプレッション・ゲージ',
    lines: ['シリンダの圧縮圧力を測る', '点火プラグを外して取付け', 'セルモータで回して測定'],
  },
  tire: {
    title: 'タイヤ空気圧ゲージ',
    lines: ['タイヤの空気圧を測る', '空気圧は指定の値に合わせる', '溝の深さはデプス・ゲージで'],
  },
  alignment: {
    title: 'ホイール・アライメント・テスタ',
    lines: ['キャンバ・キャスタ・トー', 'ホイールの角度を測る', 'まっすぐ進むか、片減りを見る'],
  },
  exhaust: {
    title: '排気ガス測定器',
    lines: ['排気ガス中の CO・HC・CO2', 'ガソリン車はアイドリング時', 'ディーゼル車は黒煙・NOxなど'],
  },
  electrical: {
    title: 'バッテリ比重計・サーキット・テスタ',
    lines: ['電解液の比重を測る', '電圧・電流・抵抗・導通', '冷却水の濃度・凍結温度'],
  },
};

const scene: SceneDefinition = defineScene({
  id: 'inspect-04',
  titleJa: '検査機器と測定',
  titleZh: '检查仪器与测量',
  camera: { position: [0, 4.2, 7.8], target: [0, 0.95, -0.2], fov: 45 },
  presets: [
    { id: 'overview', label: '検査ライン全体', position: [0, 4.2, 7.8], target: [0, 0.95, -0.2] },
    { id: 'compression', label: '缸压表工位', position: [-2.7, 1.75, 2.3], target: [-3.3, 0.95, 0.1] },
    { id: 'tire', label: '轮胎工位', position: [-1.2, 1.5, 2.2], target: [-1.85, 0.7, 0.1] },
    { id: 'alignment', label: '四轮定位工位', position: [0.15, 1.7, 2.5], target: [-0.15, 0.9, 0.0] },
    { id: 'exhaust', label: '尾气分析工位', position: [2.15, 1.6, 2.6], target: [1.65, 0.75, 0.1] },
    { id: 'electrical', label: '电气・冷却液工位', position: [3.4, 1.75, 2.2], target: [3.3, 0.95, -0.7] },
  ],
  params: [
    {
      key: 'device',
      kind: 'select',
      label: '検査機器を選ぶ',
      description: '聚焦某个检查仪器工位；说明板会显示它测量什么、怎么测。',
      defaultValue: 'compression',
      options: [
        { value: 'compression', label: 'コンプレッション・ゲージ' },
        { value: 'tire', label: 'タイヤ空気圧・溝ゲージ' },
        { value: 'alignment', label: 'ホイール・アライメント・テスタ' },
        { value: 'exhaust', label: '排気ガス測定器' },
        { value: 'electrical', label: 'バッテリ比重計・サーキット・テスタ・クーラント・テスタ' },
      ],
    },
    {
      key: 'test',
      kind: 'toggle',
      label: '測定を開始',
      description: '启动测量：缸压表指针上升（起动机带动发动机）、尾气分析仪取气并显示读数、电压表上升。',
      defaultValue: false,
    },
    {
      key: 'pressure',
      kind: 'slider',
      label: 'タイヤ空気圧',
      description: '轮胎气压表读数（kPa）。正文：空気圧は指定の値に合わせます。',
      defaultValue: 220,
      min: 150,
      max: 260,
      step: 5,
      unit: 'kPa',
    },
  ],
  hotspots: [
    {
      id: 'compression-gauge',
      labelJa: 'コンプレッション・ゲージ',
      labelZh: '缸压表',
      labelEn: 'compression gauge',
      description:
        'コンプレッション・ゲージ：测量气缸压缩压力；拆下火花塞等装上缸压表，用起动机转动发动机测量。用来检查压缩是否泄漏、了解发动机的状态。',
      position: [-2.8, 1.46, 0.34],
      followPart: true,
    },
    {
      id: 'tire-gauge',
      labelJa: 'タイヤ空気圧ゲージ',
      labelZh: '轮胎气压表',
      description: '测量轮胎空气的压力；气压要调整到规定值。',
      position: [-1.9, 0.56, 0.26],
      followPart: true,
    },
    {
      id: 'tread-gauge',
      labelJa: 'タイヤ溝ゲージ',
      labelZh: '花纹深度尺',
      labelEn: 'depth gauge',
      description: 'タイヤ溝ゲージ（デプス・ゲージ）：测量轮胎花纹的深度。',
      position: [-2.21, 0.86, 0.06],
      followPart: true,
    },
    {
      id: 'alignment-tester',
      labelJa: 'ホイール・アライメント・テスタ',
      labelZh: '四轮定位仪',
      description:
        '测量车轮外倾角、主销后倾角、前束等角度；用来检查车辆是否直线行驶、轮胎是否偏磨。',
      position: [-0.2, 1.5, 0],
      followPart: true,
    },
    {
      id: 'exhaust-analyzer',
      labelJa: '排気ガス測定器',
      labelZh: '尾气分析仪',
      description:
        '测量尾气中的 CO、HC、CO2 等；汽油车在怠速时测量。柴油车另有测量黑烟、NOx 等的仪器。',
      position: [2.13, 0.66, 0.7],
      followPart: true,
    },
    {
      id: 'hydrometer',
      labelJa: 'バッテリ比重計',
      labelZh: '蓄电池比重计',
      description: '测量蓄电池液（电解液）的比重。',
      position: [3.36, 0.84, -0.51],
      followPart: true,
    },
    {
      id: 'circuit-tester',
      labelJa: 'サーキット・テスタ',
      labelZh: '电路测试仪',
      labelEn: 'circuit tester',
      description: '测量电压、电流、电阻和导通。',
      position: [3.12, 0.84, -0.81],
      followPart: true,
    },
    {
      id: 'coolant-tester',
      labelJa: 'クーラント・テスタ',
      labelZh: '冷却液测试仪',
      description: '检查冷却液的浓度和冻结温度。',
      position: [3.8, 0.84, -0.79],
      followPart: true,
    },
  ],
  steps: [
    {
      id: 'step-overview',
      label: '検査ライン全体',
      captionZh:
        '按检测项目排列的检查仪器：缸压表、轮胎气压/花纹深度、四轮定位仪、尾气分析仪，以及电气与冷却液检测。用上方控件选择仪器、启动测量。',
      captionJa: '検査機器を選び、測定を開始して確かめる。',
      presetId: 'overview',
      params: { device: 'compression', test: false, pressure: 220 },
      highlight: ['compression-gauge', 'alignment-tester'],
    },
    {
      id: 'step-compression',
      label: '圧縮圧力を測る',
      captionZh: 'コンプレッション・ゲージ：拆下火花塞等装上缸压表，用起动机转动发动机测量压缩压力，检查压缩是否泄漏。',
      captionJa: '点火プラグを外してゲージを付け、セルモータで回して測定する。',
      presetId: 'compression',
      params: { device: 'compression', test: true },
      highlight: ['compression-gauge'],
    },
    {
      id: 'step-tire',
      label: '空気圧と溝の深さ',
      captionZh: '轮胎气压表测量气压并调整到规定值；花纹深度用タイヤ溝ゲージ（デプス・ゲージ）测量。',
      captionJa: '空気圧は指定の値に合わせ、溝の深さはデプス・ゲージで測る。',
      presetId: 'tire',
      params: { device: 'tire', test: false, pressure: 220 },
      highlight: ['tire-gauge', 'tread-gauge'],
    },
    {
      id: 'step-alignment',
      label: 'ホイールの角度',
      captionZh: 'ホイール・アライメント・テスタ：测量外倾角、主销后倾角、前束等角度，检查车辆是否直线行驶、轮胎是否偏磨。',
      captionJa: 'キャンバ・キャスタ・トーなどの角度を測る。',
      presetId: 'alignment',
      params: { device: 'alignment', test: true },
      highlight: ['alignment-tester'],
    },
    {
      id: 'step-exhaust',
      label: '排気ガスを測る',
      captionZh: '排気ガス測定器：测量尾气中的 CO、HC、CO2 等；汽油车在怠速时测量。柴油车另有测量黑烟、NOx 等的仪器。',
      captionJa: 'ガソリン車はアイドリングのときに測る。',
      presetId: 'exhaust',
      params: { device: 'exhaust', test: true },
      highlight: ['exhaust-analyzer'],
    },
    {
      id: 'step-electrical',
      label: 'バッテリ・電気・冷却液',
      captionZh: '蓄电池比重计测电解液比重；サーキット・テスタ测电压、电流、电阻和导通；クーラント・テスタ检查冷却液浓度和冰点。',
      captionJa: '比重計・サーキット・テスタ・クーラント・テスタで確かめる。',
      presetId: 'electrical',
      params: { device: 'electrical', test: true },
      highlight: ['hydrometer', 'circuit-tester', 'coolant-tester'],
    },
  ],

  build(): SceneInstance {
    const mats = createMaterials();
    const root = new THREE.Group();
    root.name = 'inspect-04-root';

    /* ---------------- 地面 / 背墙 / 各工位 ---------------- */
    root.add(
      createInspectionFloor(mats, {
        width: 9.4,
        depth: 4.6,
        stations: Object.values(STATION_X),
        laneZ: 1.3,
        padWidth: 1.5,
        padDepth: 1.5,
      }),
    );
    root.add(createBackWall({ width: 9.4, height: 3.0, position: [0, 1.5, -2.15] }));

    const compression = createCompressionStation(mats);
    compression.group.position.set(STATION_X.compression, 0, 0);
    root.add(compression.group);

    const tire = createTireStation(mats);
    tire.position.set(STATION_X.tire, 0, 0);
    root.add(tire);

    const alignment = createAlignmentStation(mats);
    alignment.position.set(STATION_X.alignment, 0, 0);
    root.add(alignment);

    const exhaust = createExhaustStation(mats);
    exhaust.position.set(STATION_X.exhaust, 0, 0);
    root.add(exhaust);

    const electrical = createElectricalStation(mats);
    electrical.group.position.set(STATION_X.electrical, 0, -0.55);
    root.add(electrical.group);

    /* ---------------- 仪表 / 说明板（挂在背墙上，朝 +z） ---------------- */
    const compressionGauge = createGauge({
      title: '圧縮圧力',
      unit: 'kPa',
      min: 0,
      max: 1500,
      value: 0,
      mode: 'dial',
      ranges: [
        { to: 500, color: '#ff4d4d' },
        { to: 1200, color: '#58c4dc' },
        { to: 1500, color: '#f5a524' },
      ],
      width: 0.85,
      position: [STATION_X.compression, 1.55, -2.0],
    });
    root.add(compressionGauge.group);

    const tireGauge = createGauge({
      title: 'タイヤ空気圧',
      unit: 'kPa',
      min: 0,
      max: 300,
      value: 220,
      mode: 'dial',
      ranges: [
        { to: 180, color: '#ff4d4d' },
        { to: 260, color: '#58c4dc' },
        { to: 300, color: '#f5a524' },
      ],
      width: 0.85,
      position: [STATION_X.tire, 1.55, -2.0],
    });
    root.add(tireGauge.group);

    const voltageGauge = createGauge({
      title: 'バッテリ電圧',
      unit: 'V',
      min: 0,
      max: 16,
      value: 0,
      mode: 'dial',
      decimals: 1,
      ranges: [
        { to: 11, color: '#ff4d4d' },
        { to: 14.5, color: '#58c4dc' },
        { to: 16, color: '#f5a524' },
      ],
      width: 0.85,
      position: [STATION_X.electrical, 1.55, -2.0],
    });
    root.add(voltageGauge.group);

    const alignmentPlate = createPlate({
      title: 'ホイール・アライメント・テスタ',
      lines: ['キャンバ・キャスタ・トーを測る', '車がまっすぐ進むか確認', 'タイヤの片減りを調べる'],
      width: 1.4,
      titleSize: 22,
      lamp: 'off',
      position: [STATION_X.alignment, 1.62, -2.0],
    });
    root.add(alignmentPlate.group);

    const exhaustPlate = createPlate({
      title: '排気ガス測定器',
      lines: ['排気ガス中の CO・HC・CO2', 'ガソリン車はアイドリング時', 'ディーゼル車は黒煙・NOxなど'],
      width: 1.55,
      lamp: 'off',
      position: [STATION_X.exhaust, 1.62, -2.0],
    });
    root.add(exhaustPlate.group);

    const infoPlate = createPlate({
      title: DEVICE_INFO.compression.title,
      lines: DEVICE_INFO.compression.lines,
      width: 2.5,
      titleSize: 22,
      lamp: 'cyan',
      position: [0, 2.5, -2.0],
    });
    root.add(infoPlate.group);

    /* ---------------- 尾气流动 + 工位聚焦环 ---------------- */
    const exhaustFlow = createFlow({
      paths: [
        [
          [2.06, 0.3, 0.28],
          [2.3, 0.52, 0.44],
          [2.46, 0.86, 0.62],
        ],
      ],
      color: 0x7a828c,
      count: 14,
      size: 0.055,
      speed: 0.25,
    });
    exhaustFlow.setVisible(false);
    root.add(exhaustFlow.group);

    const focusRing = createFocusRing(0xf5a524);
    focusRing.position.set(STATION_X.compression, 0.035, 0);
    root.add(focusRing);

    /* ---------------- 帧更新：只读 params / elapsed ---------------- */
    let compressionValue = 0;
    let voltageValue = 0;
    let phase = 0;
    let lastDevice: DeviceKey | '' = '';
    let lastTest: boolean | null = null;

    const update = (dt: number, elapsed: number, params: SceneParams): void => {
      const rawDevice = String(params.device ?? 'compression');
      const device: DeviceKey = rawDevice in STATION_X ? (rawDevice as DeviceKey) : 'compression';
      const test = params.test === true;
      const pressure = Math.min(260, Math.max(150, Number(params.pressure ?? 220)));

      const k = dt > 0 ? Math.min(1, dt * 5) : 1;
      compressionValue = approach(compressionValue, test ? 1150 : 0, k);
      voltageValue = approach(voltageValue, test ? 12.6 : 0, k);
      compressionGauge.update(compressionValue);
      tireGauge.update(pressure);
      voltageGauge.update(voltageValue);

      // 起动机带动发动机（皮带轮转动）
      if (test) phase += dt * 7;
      compression.pulley.rotation.x = phase;

      exhaustFlow.setVisible(test);
      if (test) exhaustFlow.update(elapsed, 0.5);

      // 聚焦环
      focusRing.position.set(
        STATION_X[device],
        0.035,
        device === 'electrical' ? -0.55 : 0,
      );
      focusRing.scale.setScalar(1 + 0.05 * Math.sin(elapsed * 3));

      // 说明板只在仪器切换时重绘
      if (lastDevice !== device) {
        lastDevice = device;
        infoPlate.setText(DEVICE_INFO[device].title, DEVICE_INFO[device].lines);
      }
      // 测量中 / 待機 文案只在 test 变化时重绘
      if (lastTest !== test) {
        lastTest = test;
        alignmentPlate.setText(
          'ホイール・アライメント・テスタ',
          test
            ? ['キャンバ・キャスタ・トー測定中', '車がまっすぐ進むか確認', 'タイヤの片減りを調べる']
            : ['キャンバ・キャスタ・トーを測る', '車がまっすぐ進むか確認', 'タイヤの片減りを調べる'],
        );
        alignmentPlate.setLamp(test ? 'cyan' : 'off');

        exhaustPlate.setText(
          '排気ガス測定器',
          test
            ? ['測定中：CO・HC・CO2', 'ガソリン車はアイドリング時', 'ディーゼル車は黒煙・NOxなど']
            : ['排気ガス中の CO・HC・CO2', 'ガソリン車はアイドリング時', 'ディーゼル車は黒煙・NOxなど'],
        );
        exhaustPlate.setLamp(test ? 'green' : 'off');
      }
    };

    update(0, 0, {}); // 首帧同步初始化

    return {
      root,
      update,
      dispose(): void {
        compressionGauge.dispose();
        tireGauge.dispose();
        voltageGauge.dispose();
        alignmentPlate.dispose();
        exhaustPlate.dispose();
        infoPlate.dispose();
        exhaustFlow.dispose();
        disposeMaterials(mats);
        disposeObject(root);
      },
    };
  },
});

export default scene;
