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
  createBoxMesh,
  createContainer,
  createCylinderMesh,
  createGear,
  createMaterials,
  createMotor,
  createPipe,
  createPlate,
  createPlatform,
  createTorusMesh,
  defineScene,
  disposeMaterials,
  disposeObject,
  setPartId,
  type SceneDefinition,
  type SceneInstance,
  type SceneParams,
  type Vec3Tuple,
} from '../../kit';
import { createChassisFrame, createDetailedWheel, createRod, setRod } from './chassis-b';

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

  build(): SceneInstance {
    const mats = createMaterials();
    const root = new THREE.Group();
    root.name = 'chassis-05-root';

    root.add(createPlatform({ width: 5.4, depth: 3.6 }));

    /* ---------------- 车架 ---------------- */
    const frame = createChassisFrame({
      length: 2.3,
      width: 0.86,
      height: 0.62,
      crossMembers: 3,
      mats,
    });
    frame.position.set(0.05, 0, 0);
    root.add(frame);

    /* ---------------- ラック（左右に動く歯車付きの棒） + ハウジング ---------------- */
    root.add(
      createBoxMesh([0.14, 0.16, 0.34], mats.castIron, {
        position: [RACK_X, RACK_Y, 0],
        name: 'rack-housing',
      }),
    );
    for (const s of [-1, 1]) {
      root.add(
        createBoxMesh([0.1, 0.24, 0.05], mats.steelDark, {
          position: [RACK_X, 0.53, s * 0.18],
          name: 'rack-bracket',
        }),
      );
    }
    const rackGroup = new THREE.Group();
    rackGroup.name = 'rack';
    rackGroup.position.set(RACK_X, RACK_Y, 0);
    rackGroup.add(createBoxMesh([0.07, 0.07, RACK_LEN], mats.steelDark, { name: 'rack-bar' }));
    for (let i = 0; i < 12; i++) {
      rackGroup.add(
        createBoxMesh([0.075, 0.018, 0.04], mats.steel, {
          position: [0, 0.044, -0.44 + (i * 0.88) / 11],
          name: 'rack-tooth',
        }),
      );
    }
    setPartId(rackGroup, 'rack');
    root.add(rackGroup);

    /* ---------------- ピニオン（軸は Y、歯車軸 Z を回して向きを合わせる） ---------------- */
    const pinion = createGear({
      teeth: 10,
      outerRadius: PINION_R,
      thickness: 0.055,
      toothDepth: 0.02,
      holeRadius: 0.016,
      material: mats.steel,
    });
    pinion.name = 'pinion';
    pinion.position.set(RACK_X, 0.526, 0);
    pinion.rotation.x = -Math.PI / 2;
    setPartId(pinion, 'pinion');
    root.add(pinion);

    /* ---------------- ステアリング・ホイール ---------------- */
    const swCenter = new THREE.Vector3(-0.98, 1.05, -0.42);
    const swTilt = new THREE.Group();
    swTilt.name = 'steering-wheel-tilt';
    swTilt.position.copy(swCenter);
    swTilt.rotation.z = 0.34;
    const swAlign = new THREE.Group();
    swAlign.rotation.y = -Math.PI / 2; // リング面の法線を −X（運転席側）へ
    const swSpin = new THREE.Group();
    swSpin.name = 'steering-wheel-spin';
    swSpin.add(
      createTorusMesh(0.19, 0.022, mats.plastic, {
        radialSegments: 8,
        tubularSegments: 24,
        name: 'sw-ring',
      }),
    );
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      swSpin.add(
        createBoxMesh([0.17, 0.035, 0.02], mats.plastic, {
          position: [Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0],
          rotation: [0, 0, a],
          name: 'sw-spoke',
        }),
      );
    }
    swSpin.add(
      createCylinderMesh(0.045, 0.045, 0.06, mats.steelDark, {
        rotation: [Math.PI / 2, 0, 0],
        radialSegments: 12,
        name: 'sw-hub',
      }),
    );
    setPartId(swSpin, 'steering-wheel');
    swAlign.add(swSpin);
    swTilt.add(swAlign);
    root.add(swTilt);

    /* ---------------- ステアリング・シャフト（ワイパー付きで回転がわかる） ---------------- */
    const shaftEnd = new THREE.Vector3(RACK_X, 0.575, 0);
    const shaftVec = shaftEnd.clone().sub(swCenter);
    const shaftLen = shaftVec.length();
    const shaftAlign = new THREE.Group();
    shaftAlign.name = 'steering-shaft-align';
    shaftAlign.position.copy(swCenter).addScaledVector(shaftVec, 0.5);
    shaftAlign.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      shaftVec.clone().normalize(),
    );
    const shaftSpin = new THREE.Group();
    shaftSpin.add(
      createCylinderMesh(0.024, 0.024, shaftLen, mats.steel, {
        radialSegments: 10,
        name: 'shaft-tube',
      }),
    );
    for (const y of [0.22, -0.22]) {
      shaftSpin.add(
        createBoxMesh([0.075, 0.03, 0.03], mats.steelDark, {
          position: [0.02, y, 0],
          name: 'shaft-key',
        }),
      );
    }
    shaftAlign.add(shaftSpin);
    setPartId(shaftAlign, 'steering-shaft');
    root.add(shaftAlign);
    root.add(
      createCylinderMesh(0.035, 0.035, 0.07, mats.steelDark, {
        rotation: [Math.PI / 2, 0, 0],
        position: [RACK_X, 0.582, 0],
        radialSegments: 10,
        name: 'joint',
      }),
    );

    /* ---------------- 左右のかじ取り車輪 + ナックルアーム + タイロッド ---------------- */
    const sides = [-1, 1];
    const wheelPivots: THREE.Group[] = [];
    const tieRods: THREE.Mesh[] = [];
    for (const s of sides) {
      const pivot = new THREE.Group();
      pivot.name = `steer-knuckle-${s > 0 ? 'r' : 'l'}`;
      pivot.position.set(AXLE_X, WHEEL_R, s * TRACK);
      const wheel = createDetailedWheel({
        radius: WHEEL_R,
        width: WHEEL_W,
        mats,
        treadBlocks: 12,
        rimSpokes: 5,
        section: false,
        wear: false,
        balanceWeight: false,
        partIds: {
          tire: 'road-wheel',
          tread: 'road-wheel',
          sidewall: 'road-wheel',
          wheel: 'road-wheel',
          nut: 'road-wheel',
        },
      });
      pivot.add(wheel.group);
      pivot.add(createRod([0, 0, 0], [ARM, 0, 0], 0.022, mats.steelDark, 'knuckle-arm'));
      setPartId(pivot, 'road-wheel');
      root.add(pivot);
      wheelPivots.push(pivot);

      const tieRod = createRod(
        [RACK_X, RACK_Y, s * (RACK_LEN / 2)],
        [AXLE_X + ARM, WHEEL_R, s * TRACK],
        0.02,
        mats.chrome,
        'tie-rod',
      );
      setPartId(tieRod, 'tie-rod');
      root.add(tieRod);
      tieRods.push(tieRod);
    }

    /* ---------------- 油圧式：ポンプ・プーリ・リザーバ・タンク・ホース ---------------- */
    const pump = new THREE.Group();
    pump.name = 'ps-pump';
    pump.position.set(-0.36, 0.8, 0.43);
    pump.add(
      createCylinderMesh(0.085, 0.085, 0.08, mats.castIron, {
        rotation: [Math.PI / 2, 0, 0],
        radialSegments: 16,
        name: 'pump-body',
      }),
    );
    const pumpPulley = new THREE.Group();
    pumpPulley.add(
      createCylinderMesh(0.055, 0.055, 0.03, mats.steel, {
        rotation: [Math.PI / 2, 0, 0],
        radialSegments: 14,
        position: [0, 0, 0.06],
        name: 'pulley',
      }),
    );
    pumpPulley.add(
      createBoxMesh([0.1, 0.022, 0.016], mats.rubber, {
        position: [0, 0, 0.08],
        name: 'pulley-mark',
      }),
    );
    pump.add(pumpPulley);
    setPartId(pump, 'ps-pump');
    root.add(pump);
    root.add(
      createBoxMesh([0.14, 0.12, 0.12], mats.steelDark, {
        position: [-0.36, 0.68, 0.43],
        name: 'pump-bracket',
      }),
    );

    const reservoir = createContainer({
      shape: 'bottle',
      radius: 0.085,
      height: 0.22,
      shellMaterial: mats.plastic,
      liquidColor: 0xf5a524,
      level: 0.65,
    });
    reservoir.group.position.set(-0.66, 0.66, 0.43);
    setPartId(reservoir.group, 'reservoir');
    root.add(reservoir.group);

    const hose = createPipe({
      points: [
        [-0.66, 0.9, 0.43],
        [-0.5, 0.99, 0.44],
        [-0.36, 0.93, 0.5],
        [-0.2, 0.7, 0.36],
        [RACK_X, 0.5, 0.12],
      ],
      radius: 0.016,
      material: mats.plastic,
      flow: { color: 0xf5a524, count: 12, size: 0.05, speed: 0.45 },
      name: 'ps-hose',
    });
    root.add(hose.group);

    /* ---------------- 電動式：モータ（シャフトで回転が見える） ---------------- */
    const motorGroup = new THREE.Group();
    motorGroup.name = 'ps-motor';
    motorGroup.position.set(-0.35, 0.8, 0.1);
    motorGroup.rotation.set(0, -0.36, -0.4);
    const motor = createMotor({
      radius: 0.06,
      length: 0.16,
      material: mats.darkMetal,
      shaftMaterial: mats.chrome,
      fins: true,
    });
    motorGroup.add(motor);
    const motorShaft = motor.getObjectByName('shaft');
    setPartId(motorGroup, 'ps-motor');
    root.add(motorGroup);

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
      swSpin.rotation.z = steeringRad;
      shaftSpin.rotation.y = steeringRad;
      const steerAngle = steeringRad / STEER_RATIO; // 車輪の向き（ふつうは前輪）
      const rackShift = -ARM * Math.sin(steerAngle);
      rackGroup.position.z = rackShift;
      pinion.rotation.z = rackShift / PINION_R;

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
      reservoir.group.visible = hydraulic;
      hose.group.visible = hydraulic;
      motorGroup.visible = electric;
      hose.flow?.setVisible(hydraulic && engineOn);

      if (dt > 0) {
        if (hydraulic && engineOn) {
          pumpPhase += dt * 12;
          pumpPulley.rotation.z = pumpPhase;
        }
        if (electric) {
          motorPhase += dt * 16;
          if (motorShaft) motorShaft.rotation.x = motorPhase;
        }
      }
      if (hydraulic && engineOn) hose.flow?.update(elapsed, 1);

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
        hose.flow?.dispose();
        plate.dispose();
        disposeMaterials(mats);
        disposeObject(root);
      },
    };
  },
});

export default scene;
