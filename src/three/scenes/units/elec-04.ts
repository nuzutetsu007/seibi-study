/**
 * elec-04「灯火装置と補機装置」——灯光与辅助电器。
 *
 * 内容只复述该单元正文：前照灯（走行用 / すれ違い用）、尾灯・ストップランプ、方向指示器・ハザード
 * （フラッシャで点滅、毎分 60〜120 回）、保險丝（过流熔断、须换同容量）、继电器（小电流开关控制大电流回路）、
 * 雨刷（电动机经连杆齿轮往复运动）、搭铁（ボデーアース）。
 */
import * as THREE from 'three';
import {
  createCylinderMesh,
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

  async build(ctx): Promise<SceneInstance> {
    const mats = createMaterials();

    /* ---------------- 自定义材质（配线 / ロッカー表示灯） ---------------- */
    const wireRedMat = new THREE.MeshStandardMaterial({ color: 0xb0392f, metalness: 0.2, roughness: 0.65 });
    const wireBlackMat = new THREE.MeshStandardMaterial({ color: 0x1d2229, metalness: 0.2, roughness: 0.7 });
    const wireAmberMat = new THREE.MeshStandardMaterial({ color: 0xb9862f, metalness: 0.25, roughness: 0.6 });
    const rockerMats = {
      rocker_mark_cyan: createGlowMaterial(0x58c4dc, 0.05),
      rocker_mark_amber: createGlowMaterial(0xffa524, 0.05),
      rocker_mark_green: createGlowMaterial(0x4ade80, 0.05),
    };
    const customMats = { wire_red: wireRedMat, wire_black: wireBlackMat, wire_amber: wireAmberMat, ...rockerMats };

    /* ---------------- Sculta 模型：配線板 + 灯组 + ヒューズ/リレー/スイッチ + ワイパ ---------------- */
    const model = await loadScultaModel('elec-04', {
      mats,
      rootName: 'elec-04-root',
      materials: customMats,
      bindings: {
        headlamp: 'headlamp',
        tail_lamp: 'tail-lamp',
        turn_signal: 'turn-signal',
        fuse: 'fuse',
        relay: 'relay',
        armature: { pivot: [0.15, 1.58, -0.9], noPartId: true },
        switch: 'switch',
        rocker_light: { pivot: [-0.3, 0.98, -0.81], noPartId: true },
        rocker_hazard: { pivot: [0, 0.98, -0.81], noPartId: true },
        rocker_wiper: { pivot: [0.3, 0.98, -0.81], noPartId: true },
        flasher: 'flasher',
        battery: 'battery',
        ground: 'ground',
        wiper: 'wiper',
        wiper_motor: { pivot: [1.4, 0.69, -0.88], noPartId: true },
        wiper_arm_a: { pivot: [2.06, 0.66, -0.85], noPartId: true },
        wiper_arm_b: { pivot: [1.7, 0.66, -0.85], noPartId: true },
      },
      hotspots: ctx.hotspots,
    });
    const root = model.root;
    const relayArmature = model.find('armature');
    const rockerLight = model.find('rocker_light');
    const rockerHazard = model.find('rocker_hazard');
    const rockerWiper = model.find('rocker_wiper');
    const wiperMotor = model.find('wiper_motor');
    const wiperArms = [model.find('wiper_arm_a'), model.find('wiper_arm_b')];

    /* ---------------- 灯具（动态发光，three.js 侧；ベゼル / パネルは Sculta） ---------------- */
    const headlamps = [
      createLampUnit({
        color: 0xfff2d0,
        radius: 0.135,
        intensity: 2.8,
        position: [1.68, 2.06, -0.88],
        name: 'headlamp-left',
      }),
      createLampUnit({
        color: 0xfff2d0,
        radius: 0.135,
        intensity: 2.8,
        position: [2.08, 2.06, -0.88],
        name: 'headlamp-right',
      }),
    ];
    const positionLamps = [
      createLampUnit({
        color: 0xffe2a0,
        radius: 0.055,
        intensity: 1.6,
        position: [1.68, 1.66, -0.88],
        name: 'position-lamp-left',
      }),
      createLampUnit({
        color: 0xffe2a0,
        radius: 0.055,
        intensity: 1.6,
        position: [2.08, 1.66, -0.88],
        name: 'position-lamp-right',
      }),
    ];
    const turnLamps = [
      createLampUnit({ color: 0xffa524, radius: 0.06, intensity: 2.4, position: [1.47, 1.86, -0.9], name: 'turn-f-l' }),
      createLampUnit({ color: 0xffa524, radius: 0.06, intensity: 2.4, position: [2.29, 1.86, -0.9], name: 'turn-f-r' }),
      createLampUnit({ color: 0xffa524, radius: 0.055, intensity: 2.4, position: [-2.33, 1.86, -0.9], name: 'turn-r-l' }),
      createLampUnit({ color: 0xffa524, radius: 0.055, intensity: 2.4, position: [-1.43, 1.86, -0.9], name: 'turn-r-r' }),
    ];
    const tailLamps = [
      createLampUnit({
        color: 0xff3b2f,
        radius: 0.085,
        intensity: 2.0,
        position: [-2.08, 2.06, -0.88],
        name: 'tail-left',
      }),
      createLampUnit({
        color: 0xff3b2f,
        radius: 0.085,
        intensity: 2.0,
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
        position: [-2.08, 1.66, -0.88],
        name: 'stop-left',
      }),
      createLampUnit({
        color: 0xff2418,
        shape: 'rect',
        size: [0.26, 0.13],
        intensity: 3.4,
        position: [-1.68, 1.66, -0.88],
        name: 'stop-right',
      }),
    ];
    for (const lamp of [...headlamps, ...positionLamps]) {
      setPartId(lamp.group, 'headlamp');
      root.add(lamp.group);
    }
    for (const lamp of turnLamps) {
      setPartId(lamp.group, 'turn-signal');
      root.add(lamp.group);
    }
    for (const lamp of [...tailLamps, ...stopLamps]) {
      setPartId(lamp.group, 'tail-lamp');
      root.add(lamp.group);
    }

    const flasherLed = createIndicator({
      color: 0xffa524,
      radius: 0.045,
      intensity: 2.4,
      position: [-0.9, 1.01, -0.8],
      name: 'flasher-led',
    });
    setPartId(flasherLed.group, 'flasher');
    root.add(flasherLed.group);

    /* ---------------- リレー：コイル（动态发光）＋ 接点火花 ---------------- */
    const relayCoilMat = createGlowMaterial(0xc07a3a, 0.15);
    const relayCoil = createCylinderMesh(0.075, 0.075, 0.2, relayCoilMat, {
      rotation: [Math.PI / 2, 0, 0],
      position: [-0.1, 1.46, -0.84],
      radialSegments: 16,
      name: 'relay-coil',
    });
    setPartId(relayCoil, 'relay');
    root.add(relayCoil);
    const relaySpark = new THREE.Mesh(
      new THREE.SphereGeometry(0.028, 10, 8),
      createGlowMaterial(0xffe28a, 2.4),
    );
    relaySpark.name = 'relay-spark';
    relaySpark.position.set(0.15, 1.41, -0.82);
    setPartId(relaySpark, 'relay');
    root.add(relaySpark);
    let relayState = 0;

    /* ---------------- ヒューズ灯丝（溶断で縮む・暗くなる，three.js 侧） ---------------- */
    const makeFilament = (color: number, radius: number, position: Vec3Tuple) => {
      const mat = createGlowMaterial(color, 1.4);
      const mesh = createCylinderMesh(radius * 0.22, radius * 0.22, 0.156, mat, {
        radialSegments: 6,
        position,
        name: 'filament',
      });
      setPartId(mesh, 'fuse');
      root.add(mesh);
      let blown = false;
      return {
        setBlown(next: boolean): void {
          if (next === blown) return;
          blown = next;
          if (blown) {
            mesh.scale.set(1, 0.42, 1);
            mesh.position.set(position[0] + radius * 0.45, position[1] - 0.0416, position[2]);
          } else {
            mesh.scale.set(1, 1, 1);
            mesh.position.set(position[0], position[1], position[2]);
          }
          forEachMaterial(mesh, (m) => {
            const std = m as THREE.MeshStandardMaterial;
            if ('emissiveIntensity' in std) std.emissiveIntensity = blown ? 0.15 : 1.4;
            if (std.color) std.color.setHex(blown ? 0x4a2b2b : color);
          });
        },
      };
    };
    const fuseHead = makeFilament(0xffb84d, 0.05, [-0.3, 2.02, -0.81]);
    makeFilament(0xff8a5c, 0.045, [0, 2.02, -0.81]);
    makeFilament(0x8ad8ff, 0.045, [0.3, 2.02, -0.81]);

    /* ---------------- ロッカースイッチの表示灯メッシュ（材质同一性で取得） ---------------- */
    const findMeshByMaterial = (obj: THREE.Object3D, material: THREE.Material): THREE.Mesh | null => {
      let found: THREE.Mesh | null = null;
      obj.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (found || !mesh.isMesh) return;
        const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        if (list.includes(material)) found = mesh;
      });
      return found;
    };
    const rockerLightMark = findMeshByMaterial(rockerLight, rockerMats.rocker_mark_cyan);
    const rockerHazardMark = findMeshByMaterial(rockerHazard, rockerMats.rocker_mark_amber);
    const rockerWiperMark = findMeshByMaterial(rockerWiper, rockerMats.rocker_mark_green);
    let rockerLightOn: boolean | null = null;
    let rockerHazardOn: boolean | null = null;
    let rockerWiperOn: boolean | null = null;
    const setRocker = (
      paddle: THREE.Object3D,
      mark: THREE.Mesh | null,
      on: boolean,
      color: number,
      prev: boolean | null,
    ): boolean => {
      if (prev === on) return on;
      paddle.rotation.x = on ? 0.3 : 0;
      if (mark) {
        forEachMaterial(mark, (m) => {
          const std = m as THREE.MeshStandardMaterial;
          if ('emissiveIntensity' in std) std.emissiveIntensity = on ? 1.8 : 0.05;
          if (std.color) std.color.setHex(on ? color : 0x3a4048);
        });
      }
      return on;
    };

    /* ---------------- 電流の流れ（Points 粒子） ---------------- */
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

    /* ---------------- メータ / 説明板（CanvasTexture） ---------------- */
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

      // リレー：コイル通電 → 衔铁吸合 → 接点閉
      const relayOn = mode === 'on';
      const target = relayOn ? 1 : 0;
      relayState += (target - relayState) * Math.min(1, dt * 12);
      if (Math.abs(target - relayState) < 0.001) relayState = target;
      relayArmature.rotation.z = -relayState * 0.26;
      forEachMaterial(relayCoil, (m) => {
        const std = m as THREE.MeshStandardMaterial;
        if ('emissiveIntensity' in std) std.emissiveIntensity = 0.1 + relayState * 1.5;
      });
      const sparkLevel = relayState > 0.75 && target > 0 ? 0.5 + 0.5 * Math.sin(relayState * 40) : 0;
      relaySpark.scale.setScalar(sparkLevel > 0.05 ? 0.6 + sparkLevel * 0.6 : 0.001);
      relaySpark.visible = sparkLevel > 0.05;

      rockerLightOn = setRocker(rockerLight, rockerLightMark, mode !== 'off', 0x58c4dc, rockerLightOn);
      rockerHazardOn = setRocker(rockerHazard, rockerHazardMark, hazard, 0xffa524, rockerHazardOn);
      rockerWiperOn = setRocker(rockerWiper, rockerWiperMark, wiperOn, 0x4ade80, rockerWiperOn);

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
        for (const mat of Object.values(customMats)) mat.dispose();
        disposeObject(root);
      },
    };
  },
});

export { scene as elec04Scene };
export default scene;
