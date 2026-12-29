/**
 * elec-05「電子制御と車載ネットワーク」——电子控制与车载网络。
 *
 * 内容只复述该单元正文：传感器（水温・吸気温・エアフロメータ・回転位置・スロットル開度・O₂・ノック）
 * → ECU（演算して判断）→ アクチュエータ（インジェクタ・点火コイル・スロットルモータ・フューエルポンプ・
 * アイドル制御弁）、CAN（ツイストペア線を共有する多重通信）、自己診断（OBD：警告灯と故障コード DTC）、
 * 診断ツールを OBD-II インターフェースに接続して読む。
 */
import * as THREE from 'three';
import {
  createFlow,
  createGauge,
  createGlowMaterial,
  createMaterials,
  createPlate,
  defineScene,
  disposeMaterials,
  disposeObject,
  forEachMaterial,
  loadScultaModel,
  setPartId,
  type SceneDefinition,
  type SceneInstance,
  type SceneParams,
  type Vec3Tuple,
} from '../../kit';
import { createIndicator, createLampUnit } from './elec-b/electrical';

/* ---------------- 传感器 → ECU の信号線 ---------------- */
const WIRE_SENSORS: Vec3Tuple[][] = [
  [
    [-1.85, 1.1, -0.45],
    [-1.35, 1.16, -0.5],
    [-0.95, 1.12, -0.28],
    [-0.62, 1.04, -0.1],
  ],
  [
    [-1.85, 1.1, -0.08],
    [-1.45, 1.14, -0.06],
    [-0.95, 1.08, -0.05],
    [-0.62, 1.04, -0.08],
  ],
  [
    [-1.42, 1.1, -0.45],
    [-1.15, 1.14, -0.34],
    [-0.85, 1.1, -0.18],
    [-0.62, 1.04, -0.1],
  ],
  [
    [-1.42, 1.1, -0.08],
    [-1.1, 1.13, -0.03],
    [-0.8, 1.07, -0.05],
    [-0.62, 1.04, -0.08],
  ],
];

/* ---------------- ECU → アクチュエータの出力線 ---------------- */
const WIRE_ACTUATORS: Vec3Tuple[][] = [
  [
    [0.31, 1.04, -0.09],
    [0.6, 1.2, -0.25],
    [1.05, 1.42, -0.42],
    [1.53, 1.45, -0.48],
  ],
  [
    [0.31, 1.04, -0.09],
    [0.65, 1.22, -0.08],
    [1.05, 1.5, -0.09],
    [1.42, 1.62, -0.1],
  ],
  [
    [0.31, 1.04, -0.09],
    [0.75, 1.24, -0.2],
    [1.25, 1.33, -0.26],
    [1.66, 1.35, -0.28],
  ],
];

/* ---------------- CAN 双绞线（幹線 + 2 本の分岐） ---------------- */
const CAN_TRUNK: Vec3Tuple[] = [
  [1.45, 1.02, 0.2],
  [1.35, 1.02, -0.2],
  [1.02, 1.0, -0.52],
  [0.6, 1.0, -0.8],
  [0.0, 1.0, -0.86],
  [-0.6, 1.0, -0.8],
  [-1.02, 1.0, -0.52],
];
const CAN_TAP_LEFT: Vec3Tuple[] = [
  [-0.62, 1.0, -0.12],
  [-0.66, 1.0, -0.5],
  [-0.6, 1.0, -0.78],
];
const CAN_TAP_RIGHT: Vec3Tuple[] = [
  [0.31, 1.0, -0.12],
  [0.42, 1.0, -0.5],
  [0.55, 1.0, -0.78],
];

const SENSOR_IDS = ['water', 'airflow', 'throttle', 'o2'];
const SENSOR_NAMES: Record<string, string> = {
  water: '水温センサ',
  airflow: 'エアフロメータ',
  throttle: 'スロットル開度センサ',
  o2: 'O₂センサ',
};

const scene: SceneDefinition = defineScene({
  id: 'elec-05',
  titleJa: '電子制御と車載ネットワーク',
  titleZh: '电子控制与车载网络',
  camera: { position: [1.6, 3.0, 4.4], target: [0, 1.15, -0.3], fov: 45 },
  presets: [
    { id: 'overview', label: '全体', position: [1.6, 3.0, 4.4], target: [0, 1.15, -0.3] },
    { id: 'ecu', label: 'ECU', position: [-0.7, 2.1, 1.7], target: [-0.15, 1.0, -0.25] },
    { id: 'sensor', label: 'センサ群', position: [-2.4, 1.9, 1.4], target: [-1.64, 1.0, -0.26] },
    { id: 'actuator', label: 'アクチュエータ群', position: [2.5, 2.0, 1.4], target: [1.66, 1.2, -0.26] },
    { id: 'bus', label: 'CAN 通信線', position: [0.7, 2.4, 1.0], target: [0.1, 1.0, -0.75] },
    { id: 'obd', label: 'OBD 診断', position: [1.5, 1.8, 1.8], target: [0.75, 1.1, 0.3] },
  ],
  params: [
    {
      key: 'sensor',
      kind: 'select',
      label: '入力センサ',
      description: 'ECU へ入力するセンサを選ぶ。選んだセンサの信号が ECU → アクチュエータの流れで使われる。',
      defaultValue: 'water',
      options: [
        { value: 'water', label: '水温センサ' },
        { value: 'airflow', label: 'エアフロメータ（吸入空気量）' },
        { value: 'throttle', label: 'スロットル開度センサ' },
        { value: 'o2', label: 'O₂センサ（排気中の酸素）' },
      ],
    },
    {
      key: 'sensorValue',
      kind: 'slider',
      label: 'センサ入力',
      description: '選んだセンサが検知した状態の大きさ（0–100%）。ECU はこれを演算してアクチュエータを動かす。',
      defaultValue: 45,
      min: 0,
      max: 100,
      step: 5,
      unit: '%',
    },
    {
      key: 'bus',
      kind: 'toggle',
      label: 'CAN 通信',
      description: 'CAN は通信線（ツイストペア線）を共有する多重通信。配線を減らし ECU 間で情報を共有する。',
      defaultValue: true,
    },
    {
      key: 'obd',
      kind: 'toggle',
      label: '自己診断（OBD）',
      description: 'ECU が自分の回路やセンサ・アクチュエータを監視する。異常を検知すると警告灯を点灯させ故障コード（DTC）を記憶する。',
      defaultValue: false,
    },
  ],
  hotspots: [
    {
      id: 'sensor',
      labelJa: 'センサ',
      labelZh: '传感器',
      labelEn: 'sensor',
      description:
        '水温、吸気温、吸入空気量を測るエアフロメータ、回転位置、スロットル開度、排気中の酸素を測る O₂ センサ、ノックセンサなど。状態を調べて ECU へ入力する。',
      position: [-1.64, 0.9, -0.26],
      followPart: true,
    },
    {
      id: 'ecu',
      labelJa: 'ECU',
      labelZh: '电子控制单元',
      labelEn: 'ECU',
      description: 'Electronic Control Unit。マイクロコンピュータを中心とした制御装置で、センサの入力を受けて演算して判断する。',
      position: [-0.15, 0.9, -0.25],
      followPart: true,
    },
    {
      id: 'actuator',
      labelJa: 'アクチュエータ',
      labelZh: '执行器',
      labelEn: 'actuator',
      description: 'ECU の指令で実際に動く。主なものにインジェクタ、点火コイル、スロットルモータ、フューエルポンプ、アイドル制御弁がある。',
      position: [1.66, 1.19, -0.26],
      followPart: true,
    },
    {
      id: 'can-bus',
      labelJa: 'CAN 通信線（ツイストペア線）',
      labelZh: 'CAN 双绞线',
      labelEn: 'CAN bus',
      description: '複数の ECU が通信線を共有する多重通信。配線の数を減らし、エンジンやブレーキの情報をすばやく共有する。',
      position: [0.1, 1.06, -0.86],
    },
    {
      id: 'can-node',
      labelJa: '他の ECU（CAN ノード）',
      labelZh: '其他 ECU（CAN 节点）',
      labelEn: 'CAN node',
      description: '車には多くの ECU があり、CAN でつながって情報をやり取りする。',
      position: [0.98, 0.9, -0.68],
      followPart: true,
    },
    {
      id: 'obd',
      labelJa: 'OBD-II インターフェースと診断ツール',
      labelZh: 'OBD-II 接口与诊断仪',
      labelEn: 'OBD-II / scan tool',
      description: '整備士は診断ツール（故障診断ツール）を OBD-II インターフェースに接続し、故障コード（DTC）を読んで原因を探す。原因を直さず警告灯だけ消すと、また点灯する。',
      position: [1.12, 0.9, 0.3],
      followPart: true,
    },
    {
      id: 'warning-lamp',
      labelJa: '警告灯（エンジンチェックランプ）',
      labelZh: '警告灯（发动机故障灯）',
      labelEn: 'engine check lamp',
      description: '自己診断（OBD）が異常を検知すると、メータの警告灯が点灯する。',
      position: [-0.35, 0.89, 0.38],
      followPart: true,
    },
  ],
  steps: [
    {
      id: 'step-flow',
      label: '電子制御の流れ',
      captionZh: '先看整体：传感器检测状态并输入 → ECU 运算并判断 → 执行器实际动作。',
      captionJa: '全体を見る：センサが状態を調べて入力 → ECU が演算して判断 → アクチュエータが実際に動く。',
      presetId: 'overview',
      params: { sensor: 'water', sensorValue: 45, bus: true, obd: false },
      highlight: ['sensor', 'ecu', 'actuator'],
    },
    {
      id: 'step-sensor',
      label: '入力を変えてみる',
      captionZh: '选节气门开度传感器并把输入调大：传感器信号送入 ECU，ECU 运算后让执行器动作变大。',
      captionJa: 'スロットル開度センサを選び入力を上げると、ECU が演算してアクチュエータの動きが変わる。',
      presetId: 'sensor',
      params: { sensor: 'throttle', sensorValue: 85, bus: true, obd: false },
      highlight: ['sensor', 'ecu'],
    },
    {
      id: 'step-actuator',
      label: 'アクチュエータが動く',
      captionZh: '看执行器：喷油器喷射、点火线圈跳火、节气门电机带动阀片——都由 ECU 的指令驱动。',
      captionJa: 'インジェクタ・点火コイル・スロットルモータが ECU の指令で動く。',
      presetId: 'actuator',
      params: { sensor: 'airflow', sensorValue: 70, bus: true, obd: false },
      highlight: ['actuator', 'ecu'],
    },
    {
      id: 'step-can',
      label: 'CAN 多重通信',
      captionZh: '看总线：多个 ECU 共享双绞线通信线交换信息，这样减少配线并迅速共享信息；关掉 CAN 通信，报文脉冲与节点指示灯就停止。',
      captionJa: 'CAN 通信線を共有して複数の ECU が情報をやり取りする。バスを止めると通信のパルスが止まる。',
      presetId: 'bus',
      params: { sensor: 'water', sensorValue: 45, bus: false, obd: false },
      highlight: ['can-bus', 'can-node'],
    },
    {
      id: 'step-obd',
      label: '自己診断（OBD）',
      captionZh: '打开自己诊断：检测到异常时仪表警告灯点亮并记录故障代码（DTC）；维修人员用诊断仪接到 OBD-II 接口读取代码、找出原因。',
      captionJa: '自己診断で異常を検知すると警告灯が点灯し故障コード（DTC）を記憶する。整備士は診断ツールを OBD-II インターフェースに接続してコードを読む。',
      presetId: 'obd',
      params: { sensor: 'water', sensorValue: 45, bus: true, obd: true },
      highlight: ['obd', 'warning-lamp'],
    },
  ],

  async build(ctx): Promise<SceneInstance> {
    const mats = createMaterials();

    /* ---------------- 自定义材质 ---------------- */
    const pcbMat = new THREE.MeshStandardMaterial({ color: 0x1f4a3a, metalness: 0.3, roughness: 0.6 });
    const canHighMat = new THREE.MeshStandardMaterial({ color: 0xd8a03a, metalness: 0.25, roughness: 0.55 });
    const canLowMat = new THREE.MeshStandardMaterial({ color: 0x3a6ea5, metalness: 0.25, roughness: 0.55 });
    const signalMat = new THREE.MeshStandardMaterial({ color: 0x8a94a0, metalness: 0.3, roughness: 0.55 });
    const driveMat = new THREE.MeshStandardMaterial({ color: 0x6b7a45, metalness: 0.3, roughness: 0.55 });
    const customMats = {
      pcb: pcbMat,
      can_high: canHighMat,
      can_low: canLowMat,
      signal_wire: signalMat,
      drive_wire: driveMat,
    };

    /* ---------------- Sculta 模型：工位 + ECU + 传感器 + 执行器 + CAN 双绞线 + OBD ---------------- */
    const model = await loadScultaModel('elec-05', {
      mats,
      rootName: 'elec-05-root',
      materials: customMats,
      bindings: {
        ecu: 'ecu',
        sensor: 'sensor',
        actuator: 'actuator',
        valve_disk: { pivot: [1.96, 1.35, -0.28], noPartId: true },
        can_node_b: 'can-node',
        can_node_c: 'can-node',
        can_bus: 'can-bus',
        obd: 'obd',
        warning_lamp: 'warning-lamp',
      },
      hotspots: ctx.hotspots,
    });
    const root = model.root;
    const valveDisk = model.find('valve_disk');

    /* ---------------- 传感器信号 LED（动态发光） ---------------- */
    const sensorSpecs: { id: string; color: number; led: Vec3Tuple }[] = [
      { id: 'water', color: 0x4fb3e8, led: [-1.85, 0.9954, -0.35] },
      { id: 'airflow', color: 0x8ad8ff, led: [-1.85, 0.9954, 0.02] },
      { id: 'throttle', color: 0x4ade80, led: [-1.42, 0.9954, -0.35] },
      { id: 'o2', color: 0xffa524, led: [-1.42, 0.9954, 0.02] },
    ];
    const sensorUnits = sensorSpecs.map((spec) => {
      const led = createIndicator({
        color: spec.color,
        radius: 0.038,
        intensity: 2.0,
        position: spec.led,
        name: `sensor-led-${spec.id}`,
      });
      setPartId(led.group, 'sensor');
      root.add(led.group);
      return led;
    });

    /* ---------------- ECU 状态 LED（電源 / 通信 / 警告）、执行器股价、警告灯 ---------------- */
    const ecuPower = createIndicator({ color: 0x58c4dc, position: [0.23, 1.0, -0.51], name: 'led-power' });
    const ecuComm = createIndicator({ color: 0x4ade80, position: [0.31, 1.0, -0.51], name: 'led-comm' });
    const ecuWarn = createIndicator({
      color: 0xff4d4d,
      radius: 0.042,
      intensity: 2.4,
      position: [0.39, 1.0, -0.51],
      name: 'led-warning',
    });
    for (const ind of [ecuPower, ecuComm, ecuWarn]) {
      setPartId(ind.group, 'ecu');
      root.add(ind.group);
    }
    ecuPower.setLevel(1);

    const injectorLed = createIndicator({
      color: 0xffb84d,
      radius: 0.04,
      intensity: 2.2,
      position: [1.26, 1.39, -0.46],
      name: 'injector-led',
    });
    const coilLed = createIndicator({
      color: 0xffe28a,
      radius: 0.04,
      intensity: 2.2,
      position: [1.26, 1.39, -0.08],
      name: 'coil-led',
    });
    const throttleLed = createIndicator({
      color: 0x4ade80,
      radius: 0.04,
      intensity: 2.2,
      position: [1.74, 1.39, -0.26],
      name: 'throttle-led',
    });
    for (const ind of [injectorLed, coilLed, throttleLed]) {
      setPartId(ind.group, 'actuator');
      root.add(ind.group);
    }

    // 噴射霧（Cone）＋ 点火スパーク（Sphere）：动态缩放，three.js 侧
    const spray = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.24, 12, 1, true),
      createGlowMaterial(0xe0b64a, 1.6, { opacity: 0.5, transparent: true }),
    );
    spray.name = 'spray';
    spray.position.set(1.42, 0.99, -0.48);
    spray.rotation.x = Math.PI;
    setPartId(spray, 'actuator');
    root.add(spray);

    const spark = new THREE.Mesh(
      new THREE.SphereGeometry(0.05, 12, 10),
      createGlowMaterial(0xffe28a, 2.6),
    );
    spark.name = 'spark';
    spark.position.set(1.42, 0.91, -0.1);
    setPartId(spark, 'actuator');
    root.add(spark);

    /* ---------------- CAN ノード LED ---------------- */
    const nodeBLed = createIndicator({
      color: 0x4ade80,
      radius: 0.036,
      intensity: 2.0,
      position: [0.98, 1.17, -0.68],
      name: 'can-node-b-led',
    });
    const nodeCLed = createIndicator({
      color: 0x4ade80,
      radius: 0.036,
      intensity: 2.0,
      position: [-1.25, 1.17, -0.68],
      name: 'can-node-c-led',
    });
    for (const ind of [nodeBLed, nodeCLed]) {
      setPartId(ind.group, 'can-node');
      root.add(ind.group);
    }

    /* ---------------- 警告灯（チェックランプ） ---------------- */
    const warningLamp = createLampUnit({
      color: 0xff4d4d,
      radius: 0.075,
      intensity: 2.8,
      housingMaterial: mats.chrome,
      position: [-0.35, 1.05, 0.38],
      rotation: [-Math.PI / 2, 0, 0],
      name: 'check-lamp',
    });
    setPartId(warningLamp.group, 'warning-lamp');
    root.add(warningLamp.group);

    /* ---------------- 流れ（Points 粒子） ---------------- */
    const WIRE_SENSORS: Vec3Tuple[][] = [
      [
        [-1.85, 1.1, -0.45],
        [-1.35, 1.16, -0.5],
        [-0.95, 1.12, -0.28],
        [-0.62, 1.04, -0.1],
      ],
      [
        [-1.85, 1.1, -0.08],
        [-1.45, 1.14, -0.06],
        [-0.95, 1.08, -0.05],
        [-0.62, 1.04, -0.08],
      ],
      [
        [-1.42, 1.1, -0.45],
        [-1.15, 1.14, -0.34],
        [-0.85, 1.1, -0.18],
        [-0.62, 1.04, -0.1],
      ],
      [
        [-1.42, 1.1, -0.08],
        [-1.1, 1.13, -0.03],
        [-0.8, 1.07, -0.05],
        [-0.62, 1.04, -0.08],
      ],
    ];
    const WIRE_ACTUATORS: Vec3Tuple[][] = [
      [
        [0.31, 1.04, -0.09],
        [0.6, 1.2, -0.25],
        [1.05, 1.42, -0.42],
        [1.53, 1.45, -0.48],
      ],
      [
        [0.31, 1.04, -0.09],
        [0.65, 1.22, -0.08],
        [1.05, 1.5, -0.09],
        [1.42, 1.62, -0.1],
      ],
      [
        [0.31, 1.04, -0.09],
        [0.75, 1.24, -0.2],
        [1.25, 1.33, -0.26],
        [1.66, 1.35, -0.28],
      ],
    ];
    const CAN_TRUNK: Vec3Tuple[] = [
      [1.45, 1.02, 0.2],
      [1.35, 1.02, -0.2],
      [1.02, 1.0, -0.52],
      [0.6, 1.0, -0.8],
      [0.0, 1.0, -0.86],
      [-0.6, 1.0, -0.8],
      [-1.02, 1.0, -0.52],
    ];
    const CAN_TAP_LEFT: Vec3Tuple[] = [
      [-0.62, 1.0, -0.12],
      [-0.66, 1.0, -0.5],
      [-0.6, 1.0, -0.78],
    ];
    const CAN_TAP_RIGHT: Vec3Tuple[] = [
      [0.31, 1.0, -0.12],
      [0.42, 1.0, -0.5],
      [0.55, 1.0, -0.78],
    ];
    const busPaths = [CAN_TRUNK, CAN_TAP_LEFT, CAN_TAP_RIGHT];
    const flowSensor = createFlow({
      paths: WIRE_SENSORS,
      color: 0x58c4dc,
      count: 10,
      size: 0.045,
      speed: 0.4,
      name: 'flow-sensor',
    });
    const flowActuator = createFlow({
      paths: WIRE_ACTUATORS,
      color: 0xffb84d,
      count: 10,
      size: 0.045,
      speed: 0.4,
      name: 'flow-actuator',
    });
    const flowBus = createFlow({
      paths: busPaths,
      color: 0x4ade80,
      count: 14,
      size: 0.055,
      speed: 0.5,
      name: 'flow-can',
    });
    root.add(flowSensor.group, flowActuator.group, flowBus.group);

    /* ---------------- メータ / 説明板（CanvasTexture） ---------------- */
    const gauge = createGauge({
      title: 'センサ入力',
      unit: '%',
      min: 0,
      max: 100,
      value: 45,
      mode: 'bar',
      ranges: [
        { to: 60, color: '#58c4dc' },
        { to: 90, color: '#f5a524' },
        { to: 100, color: '#ff4d4d' },
      ],
      width: 0.7,
      position: [-1.25, 1.55, -0.92],
    });
    const ecuPlate = createPlate({
      title: '電子制御の流れ',
      lines: ['入力: 水温センサ', 'CAN 通信: 共有中'],
      width: 1.4,
      lamp: 'cyan',
      position: [-0.05, 1.55, -0.92],
    });
    const scannerPlate = createPlate({
      title: '故障診断ツール（OBD）',
      lines: ['異常はありません'],
      width: 0.8,
      lamp: 'green',
      position: [0.75, 1.28, 0.32],
    });
    root.add(gauge.group, ecuPlate.group, scannerPlate.group);

    /* ---------------- フレーム更新 ---------------- */
    let plateKey = '';

    const update = (dt: number, elapsed: number, params: SceneParams): void => {
      void dt;
      const sensorId = String(params.sensor ?? 'water');
      const value = Math.max(0, Math.min(100, Number(params.sensorValue ?? 45))) / 100;
      const busOn = params.bus !== false;
      const fault = params.obd === true;
      const pulse = Math.sin(elapsed * 7.5) > 0 ? 1 : 0;
      const pulseB = Math.sin(elapsed * 7.5 + 1.1) > 0 ? 1 : 0;

      // センサ：選択中のセンサだけ強く信号を出す
      for (let i = 0; i < sensorUnits.length; i++) {
        const active = SENSOR_IDS[i] === sensorId;
        sensorUnits[i].setLevel(active ? 0.3 + 0.7 * value * (0.55 + 0.45 * pulse) : 0.06);
      }
      flowSensor.setVisible(value > 0);
      if (value > 0) flowSensor.update(elapsed, 0.35 + value * 1.2);

      // ECU：演算・自己診断
      ecuComm.setLevel(0.15 + (busOn ? 0.4 + 0.6 * pulse : 0.2) * 0.85);
      ecuWarn.setLevel(fault ? 1 : 0.02);
      gauge.update(value * 100);

      // アクチュエータ：ECU の指令で実際に動く
      const drive = 0.25 + 0.75 * value;
      const injectPulse = Math.sin(elapsed * 11) > 0.2 ? 1 : 0.05;
      const injectLevel = drive * injectPulse;
      injectorLed.setLevel(injectLevel);
      forEachMaterial(spray, (m) => {
        const std = m as THREE.MeshStandardMaterial;
        if ('emissiveIntensity' in std) std.emissiveIntensity = 0.05 + injectLevel * 1.6;
      });
      spray.visible = injectLevel > 0.03;
      spray.scale.set(0.7 + injectLevel * 0.5, 0.5 + injectLevel * 0.9, 0.7 + injectLevel * 0.5);

      const sparkLevel = (Math.sin(elapsed * 15) > 0.8 ? 1 : 0.04) * (0.4 + 0.6 * value);
      coilLed.setLevel(sparkLevel);
      forEachMaterial(spark, (m) => {
        const std = m as THREE.MeshStandardMaterial;
        if ('emissiveIntensity' in std) std.emissiveIntensity = 0.05 + sparkLevel * 2.6;
      });
      spark.visible = sparkLevel > 0.03;
      spark.scale.setScalar(0.5 + sparkLevel * 0.7);

      throttleLed.setLevel(value);
      valveDisk.rotation.x = 0.05 + value * 1.15;

      flowActuator.setVisible(value > 0);
      if (value > 0) flowActuator.update(elapsed, 0.4 + value * 1.2);

      // CAN：多重通信
      nodeBLed.setLevel(busOn && pulse ? 1 : 0.05);
      nodeCLed.setLevel(busOn && pulseB ? 1 : 0.05);
      flowBus.setVisible(busOn);
      if (busOn) flowBus.update(elapsed, 0.7);

      // 警告灯 / 説明板（状態が変わったときだけ描き直す）
      warningLamp.setLevel(fault ? 1 : 0);
      const key = `${sensorId}|${fault}|${busOn}`;
      if (key !== plateKey) {
        plateKey = key;
        ecuPlate.setText('電子制御の流れ', [
          `入力: ${SENSOR_NAMES[sensorId] ?? SENSOR_NAMES.water}`,
          fault ? '自己診断: 異常を検知' : busOn ? 'CAN 通信: 共有中' : 'CAN 通信: 停止',
        ]);
        ecuPlate.setLamp(fault ? 'red' : busOn ? 'cyan' : 'off');
        scannerPlate.setText(
          '故障診断ツール（OBD）',
          fault ? ['異常を検知', 'DTC を記憶'] : ['異常はありません'],
        );
        scannerPlate.setLamp(fault ? 'red' : 'green');
      }
    };

    update(0, 0, {});

    return {
      root,
      update,
      dispose(): void {
        flowSensor.dispose();
        flowActuator.dispose();
        flowBus.dispose();
        gauge.dispose();
        ecuPlate.dispose();
        scannerPlate.dispose();
        disposeMaterials(mats);
        for (const mat of Object.values(customMats)) mat.dispose();
        disposeObject(root);
      },
    };
  },
});

export { scene as elec05Scene };
export default scene;
