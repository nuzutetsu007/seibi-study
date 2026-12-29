/**
 * chassis-05 ステアリング装置（转向装置）
 *
 * 3D 内容：ステアリング・ホイール → ステアリング・シャフト → ピニオン / ラック（ラック&ピニオン式）
 * → タイロッド → 左右のかじ取り車輪、＋（切换）油圧式ポンプ / リザーバ・タンク / 電動モータ。
 * 参数 steering 驱动全链路（手柄角 → 车轮角）；assist / engine 切换助力方式。
 * 文案只复述单元正文。
 */
import * as THREE from 'three';
import {
  createCurve,
  createFlow,
  createMaterials,
  createPlate,
  defineScene,
  disposeMaterials,
  disposeObject,
  loadScultaModel,
  type SceneDefinition,
  type SceneInstance,
  type SceneParams,
  type Vec3Tuple,
} from '../../kit';
import { setRod } from './chassis-b/rods';

/* ---------------- 几何常量（车头 +X，车宽 Z，左 = −Z） ---------------- */
const WHEEL_R = 0.34;
const WHEEL_W = 0.2;
const AXLE_X = 0.75;
const TRACK = 0.75;
const RACK_X = 0.02;
const RACK_Y = 0.42;
const RACK_LEN = 1.0;
const ARM = 0.24; // ナックルアーム長
const STEER_RATIO = 15; // ハンドル角 → 車輪角
const PINION_R = 0.062;
const DEG = Math.PI / 180;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

const scene: SceneDefinition = defineScene({
  id: 'chassis-05',
  titleJa: 'ステアリング装置',
  titleZh: '转向装置',
  camera: { position: [2.5, 1.9, 2.9], target: [0, 0.65, 0], fov: 42 },
  presets: [
    { id: 'overview', label: '全体', position: [2.5, 1.9, 2.9], target: [0, 0.65, 0] },
    { id: 'cockpit', label: 'ステアリング・ホイール', position: [-1.9, 1.45, 1.1], target: [-0.9, 1.02, -0.4] },
    { id: 'rack', label: 'ピニオンとラック', position: [0.35, 1.35, 1.8], target: [0.0, 0.46, 0.15] },
    { id: 'front-wheel', label: 'タイロッドと車輪', position: [1.85, 1.0, 2.2], target: [0.8, 0.4, 0.65] },
    { id: 'hydraulic', label: '油圧式の補助', position: [-1.5, 1.25, 1.9], target: [-0.5, 0.85, 0.4] },
  ],
  params: [
    {
      key: 'steering',
      kind: 'slider',
      label: 'ステアリング・ホイールの角度',
      description: 'ハンドルの回転角。ピニオンが回ってラックが左右に動き、タイロッドを介して車輪の向きが変わる。',
      defaultValue: 90,
      min: -540,
      max: 540,
      step: 10,
      unit: '°',
    },
    {
      key: 'assist',
      kind: 'select',
      label: 'パワー・ステアリング',
      description: '補助の方式。油圧式はエンジンでポンプを動かし、電動式はモータで補助する。',
      defaultValue: 'none',
      options: [
        { value: 'none', label: 'なし（ノンアシスト）' },
        { value: 'hydraulic', label: '油圧式（ポンプ＋リザーバ・タンク）' },
        { value: 'electric', label: '電動式（モータ）' },
      ],
    },
    {
      key: 'engine',
      kind: 'toggle',
      label: 'エンジン回転',
      description: 'オフにすると油圧式はポンプが止まり、補助が弱くなってハンドルが重くなる（電動式はバッテリで助力できる）。',
      defaultValue: true,
    },
  ],
  hotspots: [
    {
      id: 'steering-wheel',
      labelJa: 'ステアリング・ホイール',
      labelZh: '方向盘',
      labelEn: 'steering wheel',
      description:
        '運転者が回すハンドル。遊び（がた）は、ハンドルを少し回しても車輪が動かない範囲で、乗用車では一般に30mm以内。',
      position: [-0.95, 1.32, -0.42],
    },
    {
      id: 'steering-shaft',
      labelJa: 'ステアリング・シャフト',
      labelZh: '转向轴',
      labelEn: 'steering shaft',
      description: 'ハンドルの回転をギヤ機構に伝える軸。ピニオンと一緒に回る。',
      position: [-0.48, 0.9, -0.21],
    },
    {
      id: 'pinion',
      labelJa: 'ピニオン',
      labelZh: '小齿轮',
      labelEn: 'pinion',
      description: '小さな歯車。ステアリング・シャフトと一緒に回ると、ラックを左右に動かす。',
      position: [RACK_X, 0.66, 0.06],
    },
    {
      id: 'rack',
      labelJa: 'ラック',
      labelZh: '齿条',
      labelEn: 'rack',
      description: '棒の歯車。ピニオンの回転によって左右に動き、その動きがタイロッドなどに伝わる。',
      position: [RACK_X, 0.48, 0.42],
    },
    {
      id: 'tie-rod',
      labelJa: 'タイロッド',
      labelZh: '横拉杆',
      labelEn: 'tie rod',
      description: 'ラックの左右の動きを左右の車輪に伝えるリンク機構。',
      position: [0.5, 0.46, 0.63],
    },
    {
      id: 'road-wheel',
      labelJa: 'かじ取り車輪',
      labelZh: '转向轮',
      labelEn: 'steered wheel',
      description: 'かじ取り車輪（ふつうは前輪）。タイロッドに押されて向きが変わる。',
      position: [AXLE_X, 0.76, TRACK + 0.04],
    },
    {
      id: 'ps-pump',
      labelJa: 'パワー・ステアリング・ポンプ',
      labelZh: '动力转向油泵',
      labelEn: 'power steering pump',
      description: '油圧式は、エンジンの力でポンプを動かし、作動油の圧力で補助する。エンジンが止まると補助が弱くなり、ハンドルが重くなる。',
      position: [-0.36, 0.94, 0.43],
    },
    {
      id: 'reservoir',
      labelJa: 'リザーバ・タンク',
      labelZh: '储油罐',
      labelEn: 'reservoir tank',
      description: '油量は一般にエンジンをアイドリング状態にして点検する。少ないとハンドルが重くなったり異音が出たりし、ベルトの張りや油漏れも点検する。',
      position: [-0.66, 0.98, 0.43],
    },
    {
      id: 'ps-motor',
      labelJa: '電動式パワー・ステアリング',
      labelZh: '电动式动力转向',
      labelEn: 'electric power steering',
      description: 'モータの力で補助する方式。エンジン停止中でもバッテリで助力でき、最近の乗用車では電動式が増えている。',
      position: [-0.35, 0.9, 0.1],
    },
  ],
  steps: [
    {
      id: 'step-overview',
      label: '全体の流れ',
      captionZh: '方向盘 → 转向轴 → 齿轮机构 → 连杆机构 → 转向轮（通常是前轮）。转动方向盘，整条链路动起来。',
      captionJa: 'ステアリング・ホイール → ステアリング・シャフト → ギヤ機構 → リンク機構 → かじ取り車輪。',
      presetId: 'overview',
      params: { steering: 90, assist: 'none', engine: true },
      highlight: ['steering-wheel', 'steering-shaft'],
    },
    {
      id: 'step-rack',
      label: 'ラック&ピニオン式',
      captionZh: '小齿轮随转向轴一起转动，带动齿条左右移动——把回转变成左右直线运动。',
      captionJa: 'ピニオンがステアリング・シャフトと一緒に回ると、ラックが左右に動く。',
      presetId: 'rack',
      params: { steering: 180, assist: 'none' },
      highlight: ['pinion', 'rack'],
    },
    {
      id: 'step-links',
      label: 'タイロッド → 車輪',
      captionZh: '把方向盘反打回去：齿条反向移动，横拉杆推动左右车轮改变朝向。',
      captionJa: 'ラックの動きはタイロッドなどのリンク機構を通って左右の車輪に伝わる。',
      presetId: 'front-wheel',
      params: { steering: -360 },
      highlight: ['tie-rod', 'road-wheel'],
    },
    {
      id: 'step-hydraulic',
      label: '油圧式パワー・ステアリング',
      captionZh: '液压式由发动机带动油泵，用工作油的压力助力；储油罐油量一般在发动机怠速时检查。',
      captionJa: '油圧式はエンジンの力でポンプを動かし、作動油の圧力で補助する。',
      presetId: 'hydraulic',
      params: { steering: 200, assist: 'hydraulic', engine: true },
      highlight: ['ps-pump', 'reservoir'],
    },
    {
      id: 'step-hydraulic-off',
      label: 'エンジン停止時（油圧式）',
      captionZh: '关掉发动机：油泵停止、油压助力消失，方向盘变重。',
      captionJa: '油圧式はエンジンが止まると補助が弱くなり、ハンドルが重くなる。',
      presetId: 'hydraulic',
      params: { assist: 'hydraulic', engine: false },
      highlight: ['reservoir'],
    },
    {
      id: 'step-electric',
      label: '電動式パワー・ステアリング',
      captionZh: '电动式靠电动机助力；发动机停止时仍可由蓄电池供电助力，近年乘用车越来越多。',
      captionJa: '電動式はモータの力で補助し、エンジン停止中でもバッテリで助力できる。',
      presetId: 'overview',
      params: { steering: 200, assist: 'electric' },
      highlight: ['ps-motor'],
    },
  ],

  async build(ctx): Promise<SceneInstance> {
    const mats = createMaterials();

    /* ---------------- ステアリング・ホイール / シャフトの姿勢（元の three 階層と同じ合成） ---------------- */
    const swCenter = new THREE.Vector3(-0.98, 1.05, -0.42);
    const shaftEnd = new THREE.Vector3(RACK_X, 0.575, 0);
    const shaftVec = shaftEnd.clone().sub(swCenter);
    const shaftMid = swCenter.clone().addScaledVector(shaftVec, 0.5);
    const qTilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.34));
    const qAlignWheel = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -Math.PI / 2, 0));
    const qAlignShaft = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      shaftVec.clone().normalize(),
    );
    const qSpin = new THREE.Quaternion();
    const Z_AXIS = new THREE.Vector3(0, 0, 1);
    const Y_AXIS = new THREE.Vector3(0, 1, 0);

    /* ---------------- ホースの流れ（粒子だけ three.js 側） ---------------- */
    const hosePoints: Vec3Tuple[] = [
      [-0.66, 0.9, 0.43],
      [-0.5, 0.99, 0.44],
      [-0.36, 0.93, 0.5],
      [-0.2, 0.7, 0.36],
      [RACK_X, 0.5, 0.12],
    ];

    /* ---------------- Sculta モデル ---------------- */
    const model = await loadScultaModel('chassis-05', {
      mats,
      rootName: 'chassis-05-root',
      bindings: {
        rack: { partId: 'rack', pivot: [RACK_X, RACK_Y, 0] },
        pinion: { partId: 'pinion', pivot: [RACK_X, 0.526, 0] },
        steering_wheel: {
          partId: 'steering-wheel',
          pivot: [swCenter.x, swCenter.y, swCenter.z],
        },
        steering_shaft: {
          partId: 'steering-shaft',
          pivot: [shaftMid.x, shaftMid.y, shaftMid.z],
        },
        wheel_l: { partId: 'road-wheel', pivot: [AXLE_X, WHEEL_R, -TRACK] },
        wheel_r: { partId: 'road-wheel', pivot: [AXLE_X, WHEEL_R, TRACK] },
        tie_rod_l: { partId: 'tie-rod', pivot: [0.505, 0.38, -0.625] },
        tie_rod_r: { partId: 'tie-rod', pivot: [0.505, 0.38, 0.625] },
        ps_pump: { partId: 'ps-pump', pivot: [-0.36, 0.8, 0.43] },
        pump_pulley: { noPartId: true, pivot: [-0.36, 0.8, 0.43] },
        reservoir: { partId: 'reservoir', pivot: [-0.66, 0.66, 0.43] },
        hose_tube: { noPartId: true },
        ps_motor: { partId: 'ps-motor', pivot: [-0.35, 0.8, 0.1] },
        motor_shaft: { noPartId: true, pivot: [-0.35, 0.8, 0.1] },
      },
      hotspots: ctx.hotspots,
    });
    const root = model.root;

    const rackGroup = model.find('rack');
    const pinion = model.find('pinion');
    const swWheel = model.find('steering_wheel');
    const swShaft = model.find('steering_shaft');
    const wheelPivots = [model.find('wheel_l'), model.find('wheel_r')];
    const tieRods = [model.find('tie_rod_l'), model.find('tie_rod_r')];
    const pump = model.find('ps_pump');
    const pumpPulley = model.find('pump_pulley');
    const reservoir = model.find('reservoir');
    const hoseTube = model.find('hose_tube');
    const motorGroup = model.find('ps_motor');
    const motorShaft = model.find('motor_shaft');

    // モータは傾けて取り付ける（元の motorGroup.rotation）
    motorGroup.rotation.set(0, -0.36, -0.4);

    /* ---------------- ホース内の作動油（流れの粒子） ---------------- */
    const hoseFlow = createFlow({
      paths: [createCurve(hosePoints, false, 0.5)],
      color: 0xf5a524,
      count: 12,
      size: 0.05,
      speed: 0.45,
      opacity: 0.9,
      name: 'ps-hose-flow',
    });
    root.add(hoseFlow.group);

    /* ---------------- 说明板 ---------------- */
    const plateTitle = 'ステアリング装置';
    const plate = createPlate({
      title: plateTitle,
      lines: ['ラック&ピニオン式', 'ピニオン回転 → ラック左右動', 'タイロッド → かじ取り車輪'],
      width: 1.62,
      lamp: 'cyan',
      position: [0.55, 1.42, -0.95],
    });
    root.add(plate.group);

    /* ---------------- 帧更新 ---------------- */
    let pumpPhase = 0;
    let motorPhase = 0;
    let lastMode = '';
    const sides = [-1, 1];
    const rodFrom: Vec3Tuple = [RACK_X, RACK_Y, 0];
    const rodTo: Vec3Tuple = [AXLE_X + ARM, WHEEL_R, 0];
    const update = (dt: number, elapsed: number, params: SceneParams): void => {
      const steeringDeg = clamp(Number(params.steering ?? 90), -540, 540);
      const steeringRad = steeringDeg * DEG;
      const assist = String(params.assist ?? 'none');
      const engineOn = params.engine !== false;
      const hydraulic = assist === 'hydraulic';
      const electric = assist === 'electric';

      /* ハンドル → シャフト → ピニオン → ラック → タイロッド → 車輪 */
      qSpin.setFromAxisAngle(Z_AXIS, steeringRad);
      swWheel.quaternion.copy(qTilt).multiply(qAlignWheel).multiply(qSpin);
      qSpin.setFromAxisAngle(Y_AXIS, steeringRad);
      swShaft.quaternion.copy(qAlignShaft).multiply(qSpin);

      const steerAngle = steeringRad / STEER_RATIO; // 車輪の向き（ふつうは前輪）
      const rackShift = -ARM * Math.sin(steerAngle);
      rackGroup.position.z = rackShift;
      pinion.rotation.y = rackShift / PINION_R;

      const cosA = Math.cos(steerAngle);
      const sinA = Math.sin(steerAngle);
      for (let i = 0; i < sides.length; i++) {
        const s = sides[i];
        wheelPivots[i].rotation.y = steerAngle;
        rodFrom[0] = RACK_X;
        rodFrom[1] = RACK_Y;
        rodFrom[2] = s * (RACK_LEN / 2) + rackShift;
        rodTo[0] = AXLE_X + ARM * cosA;
        rodTo[1] = WHEEL_R;
        rodTo[2] = s * TRACK - ARM * sinA;
        setRod(tieRods[i], rodFrom, rodTo);
      }

      /* パワー・ステアリングの表示切り替え */
      pump.visible = hydraulic;
      reservoir.visible = hydraulic;
      hoseTube.visible = hydraulic;
      hoseFlow.group.visible = hydraulic;
      motorGroup.visible = electric;
      hoseFlow.setVisible(hydraulic && engineOn);

      if (dt > 0) {
        if (hydraulic && engineOn) {
          pumpPhase += dt * 12;
          pumpPulley.rotation.z = pumpPhase;
        }
        if (electric) {
          motorPhase += dt * 16;
          motorShaft.rotation.x = motorPhase;
        }
      }
      if (hydraulic && engineOn) hoseFlow.update(elapsed, 1);

      /* 说明板文案（只在模式变化时重绘 Canvas） */
      const mode = `${assist}|${hydraulic ? (engineOn ? 'on' : 'off') : ''}`;
      if (mode !== lastMode) {
        let lines: string[];
        if (hydraulic) {
          lines = engineOn
            ? ['油圧式：ポンプの油圧で補助', '油量はアイドリング時に点検', 'ベルトの張り・油漏れも点検']
            : ['油圧式：エンジン停止で補助が弱まる', 'ハンドルが重くなる', '油量はアイドリング時に点検'];
        } else if (electric) {
          lines = ['電動式：モータの力で補助', 'エンジン停止中もバッテリで助力', '近年の乗用車で増加'];
        } else {
          lines = ['ラック&ピニオン式', 'ピニオン回転 → ラック左右動', 'タイロッド → かじ取り車輪'];
        }
        plate.setText(plateTitle, lines);
        plate.setLamp(assist === 'none' ? 'cyan' : hydraulic && !engineOn ? 'red' : 'green');
        lastMode = mode;
      }
    };
    update(0, 0, {});

    return {
      root,
      update,
      dispose(): void {
        hoseFlow.dispose();
        plate.dispose();
        disposeMaterials(mats);
        disposeObject(root);
      },
    };
  },
});

export default scene;
