/**
 * elec-04「灯火装置と補機装置」——灯光与辅助电器。
 *
 * 内容只复述该单元正文：前照灯（走行用 / すれ違い用）、尾灯・ストップランプ、方向指示器・ハザード
 * （フラッシャで点滅、毎分 60〜120 回）、保險丝（过流熔断、须换同容量）、继电器（小电流开关控制大电流回路）、
 * 雨刷（电动机经连杆齿轮往复运动）、搭铁（ボデーアース）。
 */
import * as THREE from 'three';
import {
  createBattery,
  createBoxMesh,
  createCylinderMesh,
  createFlow,
  createGauge,
  createMaterials,
  createMotor,
  createPlate,
  createPlatform,
  defineScene,
  disposeMaterials,
  disposeObject,
  setPartId,
  type SceneDefinition,
  type SceneInstance,
  type SceneParams,
} from '../../kit';
import {
  createFuse,
  createGroundLug,
  createIndicator,
  createLampUnit,
  createRelay,
  createRocker,
  createWire,
} from './elec-b/electrical';
import type { Vec3Tuple } from '../../kit';

/* ---------------- 板上的走线路径（root 局部坐标，线束与流动共用） ---------------- */
const PATH_SUPPLY: Vec3Tuple[] = [
  [-0.93, 0.35, 0.48],
  [-0.9, 0.72, 0.22],
  [-0.86, 1.4, -0.42],
  [-0.62, 1.96, -0.9],
  [-0.48, 2.02, -0.86],
];
const PATH_GROUND: Vec3Tuple[] = [
  [-1.19, 0.35, 0.42],
  [-1.24, 0.62, -0.16],
  [-1.28, 0.86, -0.88],
  [-1.28, 0.94, -0.91],
];
const PATH_FUSE_RELAY: Vec3Tuple[] = [
  [0, 1.79, -0.88],
  [0, 1.66, -0.88],
];
const PATH_SWITCH_COIL: Vec3Tuple[] = [
  [-0.05, 1.1, -0.84],
  [-0.1, 1.24, -0.88],
  [-0.1, 1.4, -0.88],
];
const PATH_HEAD_A: Vec3Tuple[] = [
  [0.26, 1.52, -0.88],
  [0.95, 1.52, -0.92],
  [1.45, 1.8, -0.92],
  [1.68, 2.06, -0.9],
];
const PATH_HEAD_B: Vec3Tuple[] = [
  [0.95, 1.52, -0.92],
  [1.6, 1.85, -0.92],
  [2.08, 2.06, -0.9],
];
const PATH_TAIL_A: Vec3Tuple[] = [
  [-0.26, 1.52, -0.88],
  [-0.95, 1.66, -0.92],
  [-1.55, 2.0, -0.92],
  [-1.68, 2.06, -0.9],
];
const PATH_TAIL_B: Vec3Tuple[] = [
  [-0.95, 1.66, -0.92],
  [-1.85, 1.9, -0.92],
  [-2.08, 2.06, -0.9],
];
const PATH_TURN_FRONT: Vec3Tuple[] = [
  [-0.78, 1.0, -0.86],
  [0.7, 1.22, -0.92],
  [1.3, 1.55, -0.92],
  [1.47, 1.84, -0.9],
];
const PATH_TURN_REAR: Vec3Tuple[] = [
  [-0.95, 0.83, -0.86],
  [-1.25, 1.15, -0.92],
  [-1.6, 1.72, -0.92],
  [-1.43, 1.84, -0.9],
];
const PATH_WIPER: Vec3Tuple[] = [
  [0.45, 1.85, -0.88],
  [0.85, 1.45, -0.92],
  [1.4, 1.05, -0.92],
  [1.4, 0.73, -0.88],
];

/** フラッシャの点滅速度：毎分 90 回（基準は毎分 60〜120 回） */
const BLINK_HZ = 90 / 60;

const scene: SceneDefinition = defineScene({
  id: 'elec-04',
  titleJa: '灯火装置と補機装置',
  titleZh: '灯光与辅助电器',
  camera: { position: [3.6, 2.6, 5.4], target: [0, 1.5, -0.6], fov: 45 },
  presets: [
    { id: 'overview', label: '全体', position: [3.6, 2.6, 5.4], target: [0, 1.5, -0.6] },
    { id: 'front', label: '前照灯（右）', position: [2.7, 2.2, 2.0], target: [1.7, 1.95, -0.9] },
    { id: 'rear', label: '尾灯・ストップランプ（左）', position: [-2.7, 2.2, 2.0], target: [-1.7, 1.9, -0.9] },
    { id: 'center', label: 'ヒューズ・リレー', position: [0.5, 2.0, 2.6], target: [0, 1.8, -0.9] },
    { id: 'wiper', label: 'ワイパ', position: [1.95, 1.5, 1.4], target: [1.88, 0.95, -0.9] },
  ],
  params: [
    {
      key: 'switch',
      kind: 'select',
      label: 'ライトスイッチ',
      description: '灯火スイッチ。オフ / 車幅灯・テール / 前照灯 を切り替える。',
      defaultValue: 'on',
      options: [
        { value: 'off', label: 'オフ（消灯）' },
        { value: 'pos', label: '車幅灯・テール' },
        { value: 'on', label: '前照灯' },
      ],
    },
    {
      key: 'beam',
      kind: 'select',
      label: '前照灯の種類',
      description: '前照灯には走行用（ハイビーム）とすれ違い用（ロービーム）がある。',
      defaultValue: 'lo',
      options: [
        { value: 'lo', label: 'すれ違い用（ロー）' },
        { value: 'hi', label: '走行用（ハイ）' },
      ],
    },
    {
      key: 'hazard',
      kind: 'toggle',
      label: 'ハザード（非常点滅）',
      description: 'フラッシャで方向指示器を点滅させる。基準は毎分 60〜120 回。',
      defaultValue: false,
    },
    {
      key: 'brake',
      kind: 'toggle',
      label: 'ブレーキ（ストップランプ）',
      description: 'ブレーキを踏むとストップランプが赤く点灯し、後続車に減速を知らせる。',
      defaultValue: false,
    },
    {
      key: 'wiper',
      kind: 'toggle',
      label: 'ワイパ',
      description: 'ワイパモータの回転をリンクとギヤで往復運動に変え、ブレードでフロントガラスを拭く。',
      defaultValue: false,
    },
    {
      key: 'fuseCapacity',
      kind: 'select',
      label: 'ヒューズ容量',
      description: '前照灯回路のヒューズ容量。容量を超える電流で溶断する。溶断後は同じ容量と交換する。',
      defaultValue: '15',
      options: [
        { value: '10', label: '10A（不足）' },
        { value: '15', label: '15A（適正）' },
        { value: '30', label: '30A（過大）' },
      ],
    },
  ],
  hotspots: [
    {
      id: 'headlamp',
      labelJa: 'ヘッドランプ（前照灯）',
      labelZh: '前照灯',
      labelEn: 'headlamp',
      description: '走行用とすれ違い用があり、夜間や視界が悪いときに前を照らす。車幅灯も同じ灯火装置。',
      position: [1.88, 2.2, -0.85],
    },
    {
      id: 'tail-lamp',
      labelJa: 'テールランプ・ストップランプ',
      labelZh: '尾灯 / 制动灯',
      labelEn: 'tail / stop lamp',
      description: 'テールランプは後続車に車の存在を知らせる。ストップランプはブレーキを踏むと赤く点灯する。',
      position: [-1.88, 2.16, -0.85],
    },
    {
      id: 'turn-signal',
      labelJa: '方向指示器（ターンシグナル）',
      labelZh: '转向灯',
      labelEn: 'turn signal',
      description: 'フラッシャ（点滅器）でランプを点滅させる。ハザードは非常点滅表示灯。点滅回数の基準は毎分 60〜120 回。',
      position: [1.47, 1.98, -0.85],
      followPart: true,
    },
    {
      id: 'flasher',
      labelJa: 'フラッシャ（点滅器）',
      labelZh: '闪光器',
      labelEn: 'flasher',
      description: '方向指示器と非常点滅表示灯のランプを点滅させる装置。電球が切れると点滅が速くなるなどの変化が出る。',
      position: [-0.9, 1.12, -0.86],
      followPart: true,
    },
    {
      id: 'relay',
      labelJa: 'リレー',
      labelZh: '继电器',
      labelEn: 'relay',
      description: 'コイルの電磁力で接点を開閉し、小さい電流のスイッチで前照灯のような大きい電流の回路を入り切りする。',
      position: [0, 1.64, -0.86],
      followPart: true,
    },
    {
      id: 'fuse',
      labelJa: 'ヒューズボックス',
      labelZh: '保险丝盒',
      labelEn: 'fuse box',
      description: '決められた以上の電流が流れるとヒューズが溶けて回路を切り、配線や部品を守る。切れたら同じ容量のヒューズと交換する。',
      position: [0, 2.28, -0.85],
      followPart: true,
    },
    {
      id: 'switch',
      labelJa: 'ライトスイッチ',
      labelZh: '灯开关',
      labelEn: 'light switch',
      description: '灯火のスイッチ。スイッチ自体には小さい電流だけが流れ、リレーのコイルを動かす。',
      position: [0, 1.14, -0.84],
      followPart: true,
    },
    {
      id: 'wiper',
      labelJa: 'ワイパ',
      labelZh: '雨刷',
      labelEn: 'wiper',
      description: 'モータの回転をリンクとギヤで往復運動に変え、ブレードでフロントガラスを拭く。ゴムが劣化すると拭きムラになる。',
      position: [1.88, 1.28, -0.86],
      followPart: true,
    },
    {
      id: 'battery',
      labelJa: 'バッテリ（電源）',
      labelZh: '蓄电池',
      labelEn: 'battery',
      description: '灯火装置と補機装置の電源。配線の一端は車体に接続し、アース（ボデーアース）として使う。',
      position: [-1.05, 0.42, 0.45],
      followPart: true,
    },
    {
      id: 'ground',
      labelJa: 'ボデーアース（接地）',
      labelZh: '搭铁（接地）',
      labelEn: 'body earth',
      description: '配線の一端を車体に接続して、電流の戻り道として使う。',
      position: [-1.28, 0.96, -0.88],
      followPart: true,
    },
  ],
  steps: [
    {
      id: 'step-overview',
      label: '全体を見る',
      captionZh: '先看整体：电源 → 保险丝 → 继电器 → 前照灯/尾灯，开关和小指示灯在中间下方，雨刷在右下方。',
      captionJa: '全体を見る：バッテリ → ヒューズ → リレー → 前照灯・テールの順に配線をたどる。',
      presetId: 'overview',
      params: { switch: 'on', beam: 'lo', hazard: false, brake: false, wiper: false, fuseCapacity: '15' },
      highlight: ['headlamp', 'fuse', 'relay'],
    },
    {
      id: 'step-headlamp',
      label: '前照灯を点ける',
      captionZh: '把开关拨到前照灯：小电流经开关流过继电器线圈，触点闭合，大电流经保险丝流向前照灯。',
      captionJa: 'ライトスイッチを入れると、リレーのコイルに小さい電流が流れ、接点が閉じて前照灯へ大きい電流が流れる。',
      presetId: 'center',
      params: { switch: 'on', beam: 'hi', hazard: false, brake: false, wiper: false, fuseCapacity: '15' },
      highlight: ['switch', 'relay', 'headlamp'],
    },
    {
      id: 'step-fuse',
      label: 'ヒューズが溶断したとき',
      captionZh: '换 10A 保险丝并点亮前照灯：电流超过容量，保险丝熔断，回路被切断、前照灯熄灭。必须换相同容量的保险丝。',
      captionJa: '容量の小さいヒューズにすると、決められた以上の電流で溶けて回路が切れ、ランプが消える。切れたら同じ容量と交換する。',
      presetId: 'center',
      params: { switch: 'on', beam: 'lo', hazard: false, brake: false, wiper: false, fuseCapacity: '10' },
      highlight: ['fuse', 'relay'],
    },
    {
      id: 'step-hazard',
      label: 'ハザードと方向指示器',
      captionZh: '点亮双闪：闪光器让转向灯按每分钟 60〜120 次的基准闪烁，前后转向灯一起闪。',
      captionJa: 'ハザードを入れると、フラッシャがランプを点滅させる。点滅回数の基準は毎分 60〜120 回。',
      presetId: 'front',
      params: { switch: 'pos', beam: 'lo', hazard: true, brake: false, wiper: false, fuseCapacity: '15' },
      highlight: ['turn-signal', 'flasher'],
    },
    {
      id: 'step-wiper',
      label: 'ワイパを動かす',
      captionZh: '打开雨刷：电动机旋转经连杆和齿轮变成往复运动，刮片来回擦拭玻璃。',
      captionJa: 'ワイパを入れると、モータの回転がリンクとギヤで往復運動に変わり、ブレードがフロントガラスを拭く。',
      presetId: 'wiper',
      params: { switch: 'pos', beam: 'lo', hazard: false, brake: false, wiper: true, fuseCapacity: '15' },
      highlight: ['wiper'],
    },
  ],

  build(): SceneInstance {
    const mats = createMaterials();
    const root = new THREE.Group();
    root.name = 'elec-04-root';

    root.add(createPlatform({ width: 6, depth: 3.6 }));

    /* ---------------- 配線ボード（背板） ---------------- */
    root.add(createBoxMesh([5.2, 2.6, 0.08], mats.bench, { position: [0, 1.75, -1.02], name: 'wire-board' }));
    for (const sx of [-1, 1]) {
      root.add(
        createBoxMesh([0.12, 0.46, 0.12], mats.darkMetal, {
          position: [sx * 2.2, 0.23, -1.02],
          name: 'board-leg',
        }),
      );
    }

    /* ---------------- 前部灯组（右）：前照灯 + 車幅灯 + ターンシグナル ---------------- */
    root.add(createBoxMesh([1.0, 0.86, 0.05], mats.steelDark, { position: [1.88, 1.86, -0.94], name: 'front-panel' }));
    const headGroup = new THREE.Group();
    headGroup.name = 'front-lamps';
    const headlamps = [
      createLampUnit({
        color: 0xfff2d0,
        radius: 0.135,
        intensity: 2.8,
        housingMaterial: mats.chrome,
        position: [1.68, 2.06, -0.88],
        name: 'headlamp-left',
      }),
      createLampUnit({
        color: 0xfff2d0,
        radius: 0.135,
        intensity: 2.8,
        housingMaterial: mats.chrome,
        position: [2.08, 2.06, -0.88],
        name: 'headlamp-right',
      }),
    ];
    const positionLamps = [
      createLampUnit({
        color: 0xffe2a0,
        radius: 0.055,
        intensity: 1.6,
        housingMaterial: mats.steelDark,
        position: [1.68, 1.66, -0.88],
        name: 'position-lamp-left',
      }),
      createLampUnit({
        color: 0xffe2a0,
        radius: 0.055,
        intensity: 1.6,
        housingMaterial: mats.steelDark,
        position: [2.08, 1.66, -0.88],
        name: 'position-lamp-right',
      }),
    ];
    for (const lamp of [...headlamps, ...positionLamps]) headGroup.add(lamp.group);
    setPartId(headGroup, 'headlamp');
    root.add(headGroup);

    const turnFront = new THREE.Group();
    turnFront.name = 'turn-front';
    turnFront.position.set(1.47, 1.86, -0.9);
    const turnLamps = [
      createLampUnit({ color: 0xffa524, radius: 0.06, intensity: 2.4, housingMaterial: mats.steelDark, name: 'turn-front-left' }),
      createLampUnit({
        color: 0xffa524,
        radius: 0.06,
        intensity: 2.4,
        housingMaterial: mats.steelDark,
        position: [0.82, 0, 0],
        name: 'turn-front-right',
      }),
    ];
    for (const lamp of turnLamps) turnFront.add(lamp.group);
    setPartId(turnFront, 'turn-signal');
    root.add(turnFront);

    /* ---------------- 後部灯组（左）：テールランプ + ストップランプ + ターンシグナル ---------------- */
    root.add(createBoxMesh([1.0, 0.86, 0.05], mats.steelDark, { position: [-1.88, 1.86, -0.94], name: 'rear-panel' }));
    const rearGroup = new THREE.Group();
    rearGroup.name = 'rear-lamps';
    const tailLamps = [
      createLampUnit({
        color: 0xff3b2f,
        radius: 0.085,
        intensity: 2.0,
        housingMaterial: mats.chrome,
        position: [-2.08, 2.06, -0.88],
        name: 'tail-left',
      }),
      createLampUnit({
        color: 0xff3b2f,
        radius: 0.085,
        intensity: 2.0,
        housingMaterial: mats.chrome,
        position: [-1.68, 2.06, -0.88],
        name: 'tail-right',
      }),
    ];
    const stopLamps = [
      createLampUnit({
        color: 0xff2418,
        shape: 'rect',
        size: [0.26, 0.13],
        intensity: 3.4,
        housingMaterial: mats.chrome,
        position: [-2.08, 1.66, -0.88],
        name: 'stop-left',
      }),
      createLampUnit({
        color: 0xff2418,
        shape: 'rect',
        size: [0.26, 0.13],
        intensity: 3.4,
        housingMaterial: mats.chrome,
        position: [-1.68, 1.66, -0.88],
        name: 'stop-right',
      }),
    ];
    for (const lamp of [...tailLamps, ...stopLamps]) rearGroup.add(lamp.group);
    setPartId(rearGroup, 'tail-lamp');
    root.add(rearGroup);

    const turnRear = new THREE.Group();
    turnRear.name = 'turn-rear';
    turnRear.position.set(-2.33, 1.86, -0.9);
    for (const lamp of [
      createLampUnit({ color: 0xffa524, radius: 0.055, intensity: 2.4, housingMaterial: mats.steelDark, name: 'turn-rear-left' }),
      createLampUnit({
        color: 0xffa524,
        radius: 0.055,
        intensity: 2.4,
        housingMaterial: mats.steelDark,
        position: [0.9, 0, 0],
        name: 'turn-rear-right',
      }),
    ]) {
      turnLamps.push(lamp);
      turnRear.add(lamp.group);
    }
    setPartId(turnRear, 'turn-signal');
    root.add(turnRear);

    /* ---------------- ヒューズボックス ---------------- */
    const fuseBox = new THREE.Group();
    fuseBox.name = 'fuse-box';
    fuseBox.position.set(0, 2.02, -0.9);
    fuseBox.add(createBoxMesh([0.96, 0.46, 0.14], mats.plastic, { name: 'fuse-box-body' }));
    fuseBox.add(createBoxMesh([0.9, 0.04, 0.03], mats.copper, { position: [0, -0.19, 0.08], name: 'fuse-busbar' }));
    const fuseHead = createFuse({
      length: 0.26,
      radius: 0.05,
      capMaterial: mats.copper,
      filamentColor: 0xffb84d,
      position: [-0.3, 0.0, 0.09],
      name: 'fuse-headlamp',
    });
    const fuseTail = createFuse({
      length: 0.26,
      radius: 0.045,
      capMaterial: mats.copper,
      filamentColor: 0xff8a5c,
      position: [0, 0.0, 0.09],
      name: 'fuse-tail',
    });
    const fuseWiper = createFuse({
      length: 0.26,
      radius: 0.045,
      capMaterial: mats.copper,
      filamentColor: 0x8ad8ff,
      position: [0.3, 0.0, 0.09],
      name: 'fuse-wiper',
    });
    fuseBox.add(fuseHead.group, fuseTail.group, fuseWiper.group);
    for (const fx of [-0.3, 0, 0.3]) {
      for (const fy of [-0.155, 0.155]) {
        fuseBox.add(
          createBoxMesh([0.13, 0.03, 0.05], mats.copper, { position: [fx, fy, 0.075], name: 'fuse-clip' }),
        );
      }
    }
    setPartId(fuseBox, 'fuse');
    root.add(fuseBox);

    /* ---------------- リレー ---------------- */
    const relay = createRelay({
      coilMaterial: mats.copper,
      metalMaterial: mats.steel,
      coverMaterial: mats.glass,
      position: [0, 1.48, -0.84],
      name: 'relay',
    });
    setPartId(relay.group, 'relay');
    root.add(relay.group);

    /* ---------------- スイッチパネル ---------------- */
    const switchPanel = new THREE.Group();
    switchPanel.name = 'switch-panel';
    switchPanel.position.set(0, 0.95, -0.86);
    switchPanel.add(createBoxMesh([1.0, 0.32, 0.08], mats.steelDark, { name: 'switch-plate' }));
    const lightSwitch = createRocker({
      position: [-0.3, 0.03, 0.05],
      bodyMaterial: mats.plastic,
      lightColor: 0x58c4dc,
      name: 'rocker-light',
    });
    const hazardSwitch = createRocker({
      position: [0, 0.03, 0.05],
      width: 0.13,
      bodyMaterial: mats.plastic,
      lightColor: 0xffa524,
      name: 'rocker-hazard',
    });
    const wiperSwitch = createRocker({
      position: [0.3, 0.03, 0.05],
      bodyMaterial: mats.plastic,
      lightColor: 0x4ade80,
      name: 'rocker-wiper',
    });
    switchPanel.add(lightSwitch.group, hazardSwitch.group, wiperSwitch.group);
    setPartId(switchPanel, 'switch');
    root.add(switchPanel);

    /* ---------------- フラッシャ（点滅器） ---------------- */
    const flasherGroup = new THREE.Group();
    flasherGroup.name = 'flasher';
    flasherGroup.position.set(-0.9, 0.95, -0.88);
    flasherGroup.add(createBoxMesh([0.22, 0.26, 0.12], mats.plastic, { name: 'flasher-body' }));
    flasherGroup.add(
      createCylinderMesh(0.05, 0.05, 0.06, mats.copper, { rotation: [Math.PI / 2, 0, 0], position: [0, -0.06, 0.05], radialSegments: 12, name: 'flasher-can' }),
    );
    const flasherLed = createIndicator({ color: 0xffa524, radius: 0.045, intensity: 2.4, position: [0, 0.06, 0.08], name: 'flasher-led' });
    flasherGroup.add(flasherLed.group);
    setPartId(flasherGroup, 'flasher');
    root.add(flasherGroup);

    /* ---------------- バッテリ（電源） ---------------- */
    const battery = createBattery({
      width: 0.42,
      height: 0.3,
      depth: 0.28,
      material: mats.plastic,
      terminalMaterial: mats.copper,
      name: 'battery',
    });
    battery.position.set(-1.05, 0, 0.45);
    battery.rotation.y = -0.25;
    setPartId(battery, 'battery');
    root.add(battery);

    /* ---------------- ボデーアース（接地） ---------------- */
    const ground = createGroundLug(mats.steel, [-1.28, 0.88, -0.92]);
    setPartId(ground, 'ground');
    root.add(ground);

    /* ---------------- ワイパ（ガラス + モータ + リンク + ブレード） ---------------- */
    const wiperGroup = new THREE.Group();
    wiperGroup.name = 'wiper';
    wiperGroup.position.set(1.88, 0.95, -0.9);
    wiperGroup.add(createBoxMesh([1.0, 0.62, 0.04], mats.glass, { position: [0, 0, -0.04], name: 'windshield' }));
    for (const fy of [-0.31, 0.31]) {
      wiperGroup.add(createBoxMesh([1.06, 0.05, 0.05], mats.steelDark, { position: [0, fy, 0], name: 'frame-h' }));
    }
    for (const fx of [-0.51, 0.51]) {
      wiperGroup.add(createBoxMesh([0.05, 0.66, 0.05], mats.steelDark, { position: [fx, 0, 0], name: 'frame-v' }));
    }
    const wiperMotor = createMotor({
      radius: 0.055,
      length: 0.15,
      material: mats.darkMetal,
      shaftMaterial: mats.chrome,
      name: 'wiper-motor',
    });
    wiperMotor.position.set(-0.48, -0.26, 0.02);
    wiperGroup.add(wiperMotor);
    const wiperArms: THREE.Group[] = [];
    for (const px of [-0.18, 0.18]) {
      wiperGroup.add(
        createCylinderMesh(0.035, 0.035, 0.04, mats.steel, {
          rotation: [Math.PI / 2, 0, 0],
          position: [px, -0.29, 0.03],
          radialSegments: 12,
          name: 'wiper-pivot',
        }),
      );
      const arm = new THREE.Group();
      arm.name = 'wiper-arm';
      arm.position.set(px, -0.29, 0.05);
      arm.rotation.z = 0.15;
      arm.add(createBoxMesh([0.028, 0.36, 0.02], mats.steel, { position: [0, 0.18, 0], name: 'arm' }));
      arm.add(createBoxMesh([0.05, 0.3, 0.016], mats.rubber, { position: [0, 0.2, 0.016], name: 'blade' }));
      wiperGroup.add(arm);
      wiperArms.push(arm);
    }
    root.add(wiperGroup);
    setPartId(wiperGroup, 'wiper');

    /* ---------------- 配線 ---------------- */
    const wireRed = new THREE.MeshStandardMaterial({ color: 0xb0392f, metalness: 0.2, roughness: 0.65 });
    const wireBlack = new THREE.MeshStandardMaterial({ color: 0x1d2229, metalness: 0.2, roughness: 0.7 });
    const wireAmber = new THREE.MeshStandardMaterial({ color: 0xb9862f, metalness: 0.25, roughness: 0.6 });
    const wires: [Vec3Tuple[], THREE.Material][] = [
      [PATH_SUPPLY, wireRed],
      [PATH_GROUND, wireBlack],
      [PATH_FUSE_RELAY, wireRed],
      [PATH_SWITCH_COIL, wireBlack],
      [PATH_HEAD_A, wireRed],
      [PATH_HEAD_B, wireRed],
      [PATH_TAIL_A, wireRed],
      [PATH_TAIL_B, wireRed],
      [
        [
          [-1.68, 1.9, -0.92],
          [-1.68, 1.66, -0.9],
        ],
        wireRed,
      ],
      [PATH_TURN_FRONT, wireAmber],
      [PATH_TURN_REAR, wireAmber],
      [PATH_WIPER, wireBlack],
    ];
    for (const [points, material] of wires) {
      root.add(createWire({ points, radius: 0.018, material, tubularSegments: 36 }));
    }

    /* ---------------- 電流の流れ（粒子） ---------------- */
    const flowSupply = createFlow({
      paths: [PATH_SUPPLY, PATH_FUSE_RELAY],
      color: 0xffb84d,
      count: 12,
      size: 0.055,
      speed: 0.3,
      name: 'flow-supply',
    });
    const flowHead = createFlow({
      paths: [PATH_HEAD_A, PATH_HEAD_B],
      color: 0xfff0c0,
      count: 12,
      size: 0.06,
      speed: 0.35,
      name: 'flow-head',
    });
    const flowTail = createFlow({
      paths: [PATH_TAIL_A, PATH_TAIL_B],
      color: 0xff6b5a,
      count: 10,
      size: 0.05,
      speed: 0.3,
      name: 'flow-tail',
    });
    const flowTurn = createFlow({
      paths: [PATH_TURN_FRONT, PATH_TURN_REAR],
      color: 0xffa524,
      count: 10,
      size: 0.05,
      speed: 0.4,
      name: 'flow-turn',
    });
    root.add(flowSupply.group, flowHead.group, flowTail.group, flowTurn.group);

    /* ---------------- メータ / 説明板 ---------------- */
    const gauge = createGauge({
      title: '前照灯回路',
      unit: 'A',
      min: 0,
      max: 20,
      value: 0,
      mode: 'bar',
      ranges: [
        { to: 10, color: '#58c4dc' },
        { to: 15, color: '#f5a524' },
        { to: 20, color: '#ff4d4d' },
      ],
      width: 0.62,
      position: [-1.55, 2.62, -0.92],
    });
    root.add(gauge.group);

    const plate = createPlate({
      title: '灯火装置とヒューズ',
      lines: ['前照灯: すれ違い用', 'ヒューズ 15A: 正常'],
      width: 1.3,
      lamp: 'green',
      position: [0, 2.62, -0.92],
    });
    const relayPlate = createPlate({
      title: 'リレー',
      lines: ['コイル: 無通電', '接点: 開'],
      width: 0.9,
      lamp: 'off',
      position: [1.72, 2.62, -0.92],
    });
    root.add(plate.group, relayPlate.group);

    /* ---------------- フレーム更新 ---------------- */
    let wiperT = 0;
    let motorSpin = 0;
    let plateKey = '';
    let relayKey = '';

    const update = (dt: number, elapsed: number, params: SceneParams): void => {
      const mode = String(params.switch ?? 'on');
      const beam = String(params.beam ?? 'lo');
      const hazard = params.hazard === true;
      const brake = params.brake === true;
      const wiperOn = params.wiper === true;
      const capacity = Number(params.fuseCapacity ?? 15);

      // 前照灯回路：容量を超える電流でヒューズが溶断し、回路が切れる
      const headDemand = mode === 'on' ? (beam === 'hi' ? 12 : 11) : 0;
      const fuseBlown = headDemand > capacity;
      const headCurrent = fuseBlown ? 0 : headDemand;

      // 灯火
      const headLevel = headCurrent > 0 ? (beam === 'hi' ? 1 : 0.72) : 0;
      for (const lamp of headlamps) lamp.setLevel(headLevel);
      for (const lamp of positionLamps) lamp.setLevel(mode === 'off' ? 0 : 0.8);
      for (const lamp of tailLamps) lamp.setLevel(mode === 'off' ? 0 : 0.75);
      for (const lamp of stopLamps) lamp.setLevel(brake ? 1 : 0);

      // フラッシャ：毎分 60〜120 回の基準（ここでは 90 回/分）
      const blink = Math.sin(elapsed * Math.PI * 2 * BLINK_HZ) > 0 ? 1 : 0;
      const turnLevel = hazard ? blink : 0;
      for (const lamp of turnLamps) lamp.setLevel(turnLevel);
      flasherLed.setLevel(hazard ? blink : 0);

      fuseHead.setBlown(fuseBlown);
      const relayOn = mode === 'on';
      relay.update(dt, relayOn);

      lightSwitch.setOn(mode !== 'off');
      hazardSwitch.setOn(hazard);
      wiperSwitch.setOn(wiperOn);

      // ワイパ：モータの回転 → リンクとギヤで往復運動
      wiperT += ((wiperOn ? 1 : 0) - wiperT) * Math.min(1, dt * 6);
      motorSpin += dt * 9 * wiperT;
      wiperMotor.rotation.x = motorSpin;
      const sweep = Math.sin(elapsed * 6.2) * wiperT;
      for (const arm of wiperArms) arm.rotation.z = 0.15 + sweep;

      // メータ / 説明板（値が変わったときだけ描き直す）
      gauge.update(headCurrent);
      const beamLabel = mode === 'off' ? '消灯' : beam === 'hi' ? '走行用（ハイ）' : 'すれ違い用（ロー）';
      const fuseLabel = fuseBlown
        ? '溶断（同容量に交換）'
        : mode === 'on' && capacity > 15
          ? '容量過大（保護できない）'
          : '正常';
      const key = `${mode}|${beam}|${fuseBlown}|${capacity}`;
      if (key !== plateKey) {
        plateKey = key;
        plate.setText('灯火装置とヒューズ', [`前照灯: ${beamLabel}`, `ヒューズ ${capacity}A: ${fuseLabel}`]);
        plate.setLamp(
          fuseBlown ? 'red' : mode === 'on' && capacity > 15 ? 'amber' : mode === 'off' ? 'off' : 'green',
        );
      }
      const rKey = relayOn ? '1' : '0';
      if (rKey !== relayKey) {
        relayKey = rKey;
        relayPlate.setText('リレー', [
          `コイル: ${relayOn ? '通電' : '無通電'}`,
          `接点: ${relayOn ? '閉（大電流）' : '開'}`,
        ]);
        relayPlate.setLamp(relayOn ? 'cyan' : 'off');
      }

      // 電流の流れ
      const anyLoad = mode !== 'off' || hazard || brake || wiperOn;
      flowSupply.setVisible(anyLoad);
      if (anyLoad) flowSupply.update(elapsed, 0.8);
      const headOn = headCurrent > 0;
      flowHead.setVisible(headOn);
      if (headOn) flowHead.update(elapsed, 1);
      const tailOn = mode !== 'off';
      flowTail.setVisible(tailOn);
      if (tailOn) flowTail.update(elapsed, 0.8);
      flowTurn.setVisible(hazard && blink === 1);
      if (hazard) flowTurn.update(elapsed, 1.4);
    };

    update(0, 0, {});

    return {
      root,
      update,
      dispose(): void {
        flowSupply.dispose();
        flowHead.dispose();
        flowTail.dispose();
        flowTurn.dispose();
        gauge.dispose();
        plate.dispose();
        relayPlate.dispose();
        disposeMaterials(mats);
        disposeObject(root);
      },
    };
  },
});

export { scene as elec04Scene };
export default scene;
