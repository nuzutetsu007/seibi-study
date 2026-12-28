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
  createBench,
  createBoxMesh,
  createCylinderMesh,
  createFlow,
  createGauge,
  createMaterials,
  createPlate,
  createPlatform,
  defineScene,
  disposeMaterials,
  disposeObject,
  setPartId,
  type SceneDefinition,
  type SceneInstance,
  type SceneParams,
  type Vec3Tuple,
} from '../../kit';
import {
  createActuatorUnit,
  createCanNode,
  createEcuBoard,
  createObdPort,
  createSensorUnit,
} from './elec-b/ecu';
import { createLampUnit, createTwistedPair, createWire } from './elec-b/electrical';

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

  build(): SceneInstance {
    const mats = createMaterials();
    const root = new THREE.Group();
    root.name = 'elec-05-root';

    root.add(createPlatform({ width: 6, depth: 4.2 }));
    const bench = createBench({ width: 3.8, depth: 1.4, height: 0.85 });
    bench.position.set(0, 0, -0.2);
    root.add(bench);

    // 背後の表示パネル（メータ / 説明板の取り付け面）
    root.add(createBoxMesh([3.9, 1.12, 0.06], mats.bench, { position: [0, 1.42, -0.97], name: 'back-panel' }));

    const pcbMat = new THREE.MeshStandardMaterial({ color: 0x1f4a3a, metalness: 0.3, roughness: 0.6 });
    const canHighMat = new THREE.MeshStandardMaterial({ color: 0xd8a03a, metalness: 0.25, roughness: 0.55 });
    const canLowMat = new THREE.MeshStandardMaterial({ color: 0x3a6ea5, metalness: 0.25, roughness: 0.55 });
    const signalMat = new THREE.MeshStandardMaterial({ color: 0x8a94a0, metalness: 0.3, roughness: 0.55 });
    const driveMat = new THREE.MeshStandardMaterial({ color: 0x6b7a45, metalness: 0.3, roughness: 0.55 });

    /* ---------------- ECU 基板 ---------------- */
    const ecu = createEcuBoard({
      width: 1.15,
      depth: 0.78,
      boardMaterial: pcbMat,
      chipMaterial: mats.plastic,
      metalMaterial: mats.steel,
      position: [-0.15, 0.89, -0.25],
      name: 'ecu',
    });
    setPartId(ecu.group, 'ecu');
    root.add(ecu.group);

    /* ---------------- センサ群（左） ---------------- */
    const sensorGroup = new THREE.Group();
    sensorGroup.name = 'sensors';
    sensorGroup.position.set(-1.64, 0.89, -0.26);
    const sensorSpecs: {
      id: string;
      color: number;
      probe: 'probe' | 'vane' | 'disc';
      position: Vec3Tuple;
    }[] = [
      { id: 'water', color: 0x4fb3e8, probe: 'probe', position: [-0.21, 0, -0.19] },
      { id: 'airflow', color: 0x8ad8ff, probe: 'vane', position: [-0.21, 0, 0.18] },
      { id: 'throttle', color: 0x4ade80, probe: 'disc', position: [0.22, 0, -0.19] },
      { id: 'o2', color: 0xffa524, probe: 'probe', position: [0.22, 0, 0.18] },
    ];
    const sensorUnits = sensorSpecs.map((spec) => {
      const unit = createSensorUnit({
        color: spec.color,
        probe: spec.probe,
        bodyMaterial: mats.plastic,
        metalMaterial: mats.steel,
        position: spec.position,
        name: `sensor-${spec.id}`,
      });
      sensorGroup.add(unit.group);
      return unit;
    });
    setPartId(sensorGroup, 'sensor');
    root.add(sensorGroup);

    /* ---------------- アクチュエータ群（右、支柱の上） ---------------- */
    const actuatorGroup = new THREE.Group();
    actuatorGroup.name = 'actuators';
    actuatorGroup.position.set(1.66, 1.19, -0.26);
    const injector = createActuatorUnit({
      kind: 'injector',
      color: 0xffb84d,
      bodyMaterial: mats.plastic,
      metalMaterial: mats.steel,
      position: [-0.24, 0, -0.22],
      name: 'injector',
    });
    const ignition = createActuatorUnit({
      kind: 'coil',
      color: 0xffe28a,
      bodyMaterial: mats.plastic,
      metalMaterial: mats.steel,
      position: [-0.24, 0, 0.16],
      name: 'ignition-coil',
    });
    const throttle = createActuatorUnit({
      kind: 'throttle',
      color: 0x4ade80,
      bodyMaterial: mats.plastic,
      metalMaterial: mats.steel,
      position: [0.24, 0, -0.02],
      name: 'throttle-motor',
    });
    actuatorGroup.add(injector.group, ignition.group, throttle.group);
    // 支柱（ベンチ天板 y = 0.89 → アクチュエータ底面 y = 1.19）
    for (const [px, pz] of [
      [-0.24, -0.22],
      [-0.24, 0.16],
      [0.02, -0.02],
    ]) {
      actuatorGroup.add(
        createCylinderMesh(0.035, 0.035, 0.3, mats.steelDark, {
          position: [px, -0.15, pz],
          radialSegments: 10,
          name: 'post',
        }),
      );
    }
    setPartId(actuatorGroup, 'actuator');
    root.add(actuatorGroup);

    /* ---------------- CAN ノード（他の ECU） ---------------- */
    const nodeB = createCanNode({
      bodyMaterial: mats.plastic,
      metalMaterial: mats.steel,
      color: 0x4ade80,
      position: [0.98, 0.89, -0.68],
      name: 'can-node-b',
    });
    const nodeC = createCanNode({
      bodyMaterial: mats.plastic,
      metalMaterial: mats.steel,
      color: 0x4ade80,
      position: [-1.25, 0.89, -0.68],
      name: 'can-node-c',
    });
    setPartId(nodeB.group, 'can-node');
    setPartId(nodeC.group, 'can-node');
    root.add(nodeB.group, nodeC.group);

    /* ---------------- CAN 双绞线 ---------------- */
    const busGroup = new THREE.Group();
    busGroup.name = 'can-bus';
    const busPaths = [CAN_TRUNK, CAN_TAP_LEFT, CAN_TAP_RIGHT];
    for (const path of busPaths) {
      busGroup.add(
        createTwistedPair({
          points: path,
          turnsPerMeter: 24,
          spread: 0.05,
          radius: 0.012,
          materialA: canHighMat,
          materialB: canLowMat,
          tubularSegments: 48,
        }),
      );
    }
    setPartId(busGroup, 'can-bus');
    root.add(busGroup);

    /* ---------------- 信号線 / 出力線 ---------------- */
    for (const path of WIRE_SENSORS) {
      root.add(createWire({ points: path, radius: 0.014, material: signalMat, tubularSegments: 30 }));
    }
    for (const path of WIRE_ACTUATORS) {
      root.add(createWire({ points: path, radius: 0.014, material: driveMat, tubularSegments: 30 }));
    }

    /* ---------------- 診断ツール + OBD-II インターフェース ---------------- */
    const obdGroup = new THREE.Group();
    obdGroup.name = 'obd';
    obdGroup.position.set(1.12, 0.89, 0.3);
    obdGroup.add(
      createBoxMesh([0.5, 0.22, 0.34], mats.steelDark, { position: [-0.37, 0.11, 0], name: 'scanner-body' }),
    );
    obdGroup.add(
      createBoxMesh([0.44, 0.02, 0.28], mats.plastic, { position: [-0.37, 0.225, 0], name: 'scanner-face' }),
    );
    obdGroup.add(
      createObdPort({
        metalMaterial: mats.steel,
        bodyMaterial: mats.plastic,
        pinMaterial: mats.copper,
        position: [0.38, 0.09, 0],
        rotation: [0, -0.45, 0],
      }),
    );
    setPartId(obdGroup, 'obd');
    root.add(obdGroup);

    /* ---------------- 警告灯パネル ---------------- */
    const warningPanel = new THREE.Group();
    warningPanel.name = 'warning-panel';
    warningPanel.position.set(-0.35, 0.89, 0.38);
    warningPanel.add(createBoxMesh([0.34, 0.09, 0.3], mats.steelDark, { position: [0, 0.045, 0], name: 'meter-base' }));
    const warningLamp = createLampUnit({
      color: 0xff4d4d,
      radius: 0.075,
      intensity: 2.8,
      housingMaterial: mats.chrome,
      position: [0, 0.16, 0],
      rotation: [-Math.PI / 2, 0, 0],
      name: 'check-lamp',
    });
    warningPanel.add(warningLamp.group);
    setPartId(warningPanel, 'warning-lamp');
    root.add(warningPanel);

    /* ---------------- 流れ（粒子） ---------------- */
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

    /* ---------------- メータ / 説明板 ---------------- */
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
      ecu.setActivity(busOn ? 0.4 + 0.6 * pulse : 0.2);
      ecu.setFault(fault);
      gauge.update(value * 100);

      // アクチュエータ：ECU の指令で実際に動く
      const drive = 0.25 + 0.75 * value;
      const injectPulse = Math.sin(elapsed * 11) > 0.2 ? 1 : 0.05;
      injector.setLevel(drive * injectPulse);
      const sparkPulse = Math.sin(elapsed * 15) > 0.8 ? 1 : 0.04;
      ignition.setLevel(sparkPulse * (0.4 + 0.6 * value));
      throttle.setLevel(value);
      flowActuator.setVisible(value > 0);
      if (value > 0) flowActuator.update(elapsed, 0.4 + value * 1.2);

      // CAN：多重通信
      nodeB.setLevel(busOn && pulse ? 1 : 0.05);
      nodeC.setLevel(busOn && pulseB ? 1 : 0.05);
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
        disposeObject(root);
      },
    };
  },
});

export { scene as elec05Scene };
export default scene;
