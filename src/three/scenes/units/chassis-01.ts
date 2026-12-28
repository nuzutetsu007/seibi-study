/**
 * chassis-01 フレームとボデー（车架与车身）
 *
 * 左右に 2 台を並べて比較：
 *  - 画面奥（z = −ASSEMBLY_Z）：フレーム付ボデー（商用車。はしご型フレームの上にボデーを載せる）
 *  - 画面手前（z = ＋ASSEMBLY_Z）：モノコック・ボデー（乗用車。別のフレームを持たず、ボデー自体が骨格）
 * パラメータ `type` で片方だけを中央に寄せて表示、`explode` で分解、`cutaway` でボデーを透かして
 * 中のフレーム（またはフレームが無いこと）を見る、`impact` でモノコック前後部の潰れを表す。
 *
 * 3D の内容はすべてユニット本文の結論の範囲（車架/车身/纵梁/横梁/单壳体/溃缩/保险杠/侧车身）。
 */
import * as THREE from 'three';
import {
  createBoxMesh,
  createExplode,
  createMaterials,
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
  applyCrush,
  clamp,
  createAnchorGroup,
  createLadderFrame,
  createMonocoqueShell,
  createTruckBody,
  createWheelSet,
} from './chassis-a/primitives';

/** 2 台を並べるときの z 間隔 */
const ASSEMBLY_Z = 1.05;
/** 隠すときの退避位置（画面外に出す。ラベルも一緒に外れる） */
const PARKED_Y = -40;

const scene: SceneDefinition = defineScene({
  id: 'chassis-01',
  titleJa: 'フレームとボデー',
  titleZh: '车架与车身',
  camera: { position: [3.8, 2.3, 2.2], target: [0, 0.55, 0], fov: 45 },
  presets: [
    { id: 'overview', label: '2つの構造を並べる', position: [3.8, 2.3, 2.2], target: [0, 0.55, 0] },
    { id: 'frame', label: 'フレーム付ボデー', position: [2.2, 1.4, 2.4], target: [0, 0.55, 0] },
    { id: 'monocoque', label: 'モノコック・ボデー', position: [2.2, 1.4, 2.4], target: [0, 0.55, 0] },
    { id: 'exploded', label: 'ボデーを分解', position: [3.4, 2.6, 2.6], target: [0, 0.9, 0] },
  ],
  params: [
    {
      key: 'type',
      kind: 'select',
      label: 'ボデーの構造',
      description:
        'フレーム付ボデー（トラック・バスなどの商用車）とモノコック・ボデー（乗用車）を切り替えて比べる。',
      defaultValue: 'both',
      options: [
        { value: 'both', label: '並べて比較' },
        { value: 'frame', label: 'フレーム付ボデー' },
        { value: 'monocoque', label: 'モノコック・ボデー' },
      ],
    },
    {
      key: 'explode',
      kind: 'slider',
      label: '分解',
      description: 'ボデーをフレーム（または骨格）から持ち上げて分解表示する。',
      defaultValue: 0,
      min: 0,
      max: 100,
      step: 5,
      unit: '%',
    },
    {
      key: 'cutaway',
      kind: 'toggle',
      label: 'ボデーを透かす',
      description:
        'ボデーを半透明にして、下のフレームが見えるか（フレーム付ボデー）、フレームが無いか（モノコック）を確かめる。',
      defaultValue: false,
    },
    {
      key: 'impact',
      kind: 'slider',
      label: '衝突時の潰れ',
      description:
        'モノコック・ボデーは衝突時に前や後ろの部分がつぶれて衝撃をやわらげる（モノコック側のはたらき）。',
      defaultValue: 0,
      min: 0,
      max: 100,
      step: 5,
      unit: '%',
    },
  ],
  hotspots: [
    {
      id: 'frame',
      labelJa: 'フレーム',
      labelZh: '车架',
      labelEn: 'frame',
      description: '汽车的骨架，支撑发动机和货物的重量。左右纵梁与横梁组合成梯子形。',
      position: [0.55, 0.56, -0.61],
      followPart: true,
    },
    {
      id: 'side-member',
      labelJa: 'サイドメンバ',
      labelZh: '纵梁（侧梁）',
      labelEn: 'side member',
      description: '车架左右两侧的长梁，叫作纵梁（侧梁）。',
      position: [-0.86, 0.44, -0.69],
      followPart: true,
    },
    {
      id: 'cross-member',
      labelJa: 'クロスメンバ',
      labelZh: '横梁',
      labelEn: 'cross member',
      description: '横向连接左右纵梁的梁，与纵梁组合成梯形（梯子形）车架。',
      position: [-0.28, 0.42, -1.41],
      followPart: true,
    },
    {
      id: 'body',
      labelJa: 'ボデー',
      labelZh: '车身',
      labelEn: 'body',
      description:
        '构成乘员乘坐的部分以及汽车外部的形状。车身大致分为：容纳发动机的前车身、包含车门和立柱的侧车身、以及行李厢所在的后车身。',
      position: [-0.62, 1.16, -1.05],
      followPart: true,
    },
    {
      id: 'bumper',
      labelJa: 'バンパ',
      labelZh: '保险杠',
      labelEn: 'bumper',
      description: '缓和冲击的保险杠（bumper）。',
      position: [-1.24, 0.36, -1.05],
      followPart: true,
    },
    {
      id: 'monocoque',
      labelJa: 'モノコック・ボデー',
      labelZh: '单壳体车身',
      labelEn: 'monocoque body',
      description:
        '没有单独的车架，车身本身就是骨架。既轻又坚固，乘用车大多采用这种结构。',
      position: [0.0, 0.96, 1.05],
      followPart: true,
    },
    {
      id: 'side-body',
      labelJa: 'サイド・ボデー',
      labelZh: '侧车身',
      description: '包含车门和立柱（ピラー）的侧车身部分。',
      position: [0.16, 0.66, 1.55],
      followPart: true,
    },
    {
      id: 'crumple-zone',
      labelJa: '前後のつぶれる部分',
      labelZh: '前后溃缩部',
      description: '单壳体车身发生碰撞时，前部和后部的部分会溃缩变形，从而缓和冲击。',
      position: [-1.02, 0.74, 1.05],
      followPart: true,
    },
  ],
  steps: [
    {
      id: 'step-overview',
      label: '2つの構造を並べる',
      captionZh:
        '汽车车身由车架（frame）和车身（body）构成。这里并排比较有车架车身（商用车）与单壳体车身（乘用车）。',
      captionJa: 'フレーム付ボデーとモノコック・ボデーを並べて確認する。',
      presetId: 'overview',
      params: { type: 'both', explode: 0, cutaway: false, impact: 0 },
      highlight: ['frame', 'monocoque'],
    },
    {
      id: 'step-frame',
      label: 'フレーム付ボデー',
      captionZh:
        '卡车和巴士多采用：车身装在车架上。车架是汽车骨架，由左右纵梁（side member）与横向连接它们的横梁（cross member）组成，像梯子一样坚固耐载。',
      captionJa: 'はしご型フレームの上にボデーを載せた構造。',
      presetId: 'frame',
      params: { type: 'frame', explode: 0, cutaway: false, impact: 0 },
      highlight: ['frame', 'side-member', 'cross-member', 'body'],
    },
    {
      id: 'step-frame-lift',
      label: 'フレームの上に載っている',
      captionZh:
        '把车身分解（或设为半透明）：可以看到车架是独立的骨架，车身只是载在车架上面；保险杠缓和冲击。',
      captionJa: 'ボデーを透かす／分解すると、フレームが独立した骨格だと分かる。',
      presetId: 'exploded',
      params: { type: 'frame', explode: 70, cutaway: true, impact: 0 },
      highlight: ['body', 'bumper'],
    },
    {
      id: 'step-monocoque',
      label: 'モノコック・ボデー',
      captionZh:
        '乘用车大多采用：没有单独的车架，车身本身就是骨架（半透明也看不到独立车架）。车身分为前车身、侧车身（含车门与立柱）、后车身。',
      captionJa: '別のフレームを持たず、ボデーそのものが骨格の役割をする。',
      presetId: 'monocoque',
      params: { type: 'monocoque', explode: 0, cutaway: true, impact: 0 },
      highlight: ['monocoque', 'side-body'],
    },
    {
      id: 'step-impact',
      label: '衝突時の潰れ',
      captionZh:
        '抬高「冲突时的溃缩」滑杆：单壳体车身在碰撞时前后部分溃缩变形，从而缓和冲击；车身本身承担强度，轻且刚性好。',
      captionJa: '衝突時には前や後ろの部分がつぶれて衝撃をやわらげる。',
      presetId: 'monocoque',
      params: { type: 'monocoque', explode: 0, cutaway: false, impact: 85 },
      highlight: ['crumple-zone'],
    },
  ],

  build(ctx): SceneInstance {
    void ctx;
    const mats = createMaterials();
    const root = new THREE.Group();
    root.name = 'chassis-01-root';
    root.add(createPlatform({ width: 3.2, depth: 4.0, thickness: 0.12, grid: false }));

    /** ボデー（両構造）専用マテリアル：cutaway で透過させる */
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x8fa0b0,
      metalness: 0.42,
      roughness: 0.5,
    });

    const applyAssembly = (
      g: THREE.Group,
      visible: boolean,
      targetZ: number,
      dt: number,
    ): void => {
      if (g.visible !== visible) g.visible = visible;
      g.position.y = visible ? 0 : PARKED_Y;
      const k = dt > 0 ? Math.min(1, dt * 8) : 1;
      g.position.z += (targetZ - g.position.z) * k;
    };

    /* ---------------------------------------------------------------- */
    /* 1. フレーム付ボデー（商用車）                                      */
    /* ---------------------------------------------------------------- */
    const frameAssembly = new THREE.Group();
    frameAssembly.name = 'frame-assembly';
    frameAssembly.position.set(0, 0, -ASSEMBLY_Z);
    root.add(frameAssembly);
    frameAssembly.add(
      createAnchorGroup([
        ['frame', [0.55, 0.56, 0.44]],
        ['side-member', [-0.86, 0.44, 0.36]],
        ['cross-member', [-0.28, 0.42, -0.36]],
        ['body', [-0.62, 1.16, 0.0]],
        ['bumper', [-1.24, 0.36, 0.0]],
      ]),
    );

    // はしご型フレーム（サイドメンバ + クロスメンバ）
    const ladder = createLadderFrame({
      length: 2.34,
      width: 0.66,
      material: mats.steelDark,
      crossMaterial: mats.castIron,
      crossCount: 4,
    });
    ladder.group.position.y = 0.28;
    setPartId(ladder.sideMembers[0], 'side-member');
    setPartId(ladder.crossMembers[1], 'cross-member');
    setPartId(ladder.crossMembers[2], 'cross-member');
    setPartId(ladder.sideMembers[1], 'frame');
    setPartId(ladder.crossMembers[0], 'frame');
    setPartId(ladder.crossMembers[3], 'frame');
    frameAssembly.add(ladder.group);

    // フレームの上に載せるボデー（キャブ + 荷台）
    const truckBody = createTruckBody({
      width: 0.86,
      material: bodyMat,
      trimMaterial: mats.steel,
      glassMaterial: mats.glass,
    });
    truckBody.group.position.set(0, 0.40, 0);
    setPartId(truckBody.group, 'body');
    frameAssembly.add(truckBody.group);

    // バンパ（衝撃をやわらげる）
    const bumper = createBoxMesh([0.10, 0.14, 0.88], mats.steelDark, {
      position: [-1.24, 0.36, 0],
      name: 'bumper',
    });
    setPartId(bumper, 'bumper');
    frameAssembly.add(bumper);

    const frameWheels = createWheelSet({
      radius: 0.22,
      width: 0.16,
      xFront: -0.62,
      xRear: 0.68,
      halfTrack: 0.44,
      tireMaterial: mats.rubber,
      rimMaterial: mats.steel,
    });
    frameAssembly.add(frameWheels.group);

    /* ---------------------------------------------------------------- */
    /* 2. モノコック・ボデー（乗用車）                                    */
    /* ---------------------------------------------------------------- */
    const monoAssembly = new THREE.Group();
    monoAssembly.name = 'monocoque-assembly';
    monoAssembly.position.set(0, 0, ASSEMBLY_Z);
    root.add(monoAssembly);
    monoAssembly.add(
      createAnchorGroup([
        ['monocoque', [0.0, 0.96, 0.0]],
        ['side-body', [0.16, 0.66, 0.50]],
        ['crumple-zone', [-1.02, 0.74, 0.0]],
      ]),
    );

    const mono = createMonocoqueShell({
      material: bodyMat,
      trimMaterial: mats.steelDark,
      width: 0.82,
    });
    setPartId(mono.group, 'monocoque');
    setPartId(mono.front, 'crumple-zone');
    setPartId(mono.rear, 'crumple-zone');
    setPartId(mono.sidePanels[0], 'side-body');
    monoAssembly.add(mono.group);

    const monoWheels = createWheelSet({
      radius: 0.30,
      width: 0.16,
      xFront: -0.95,
      xRear: 0.89,
      halfTrack: 0.46,
      tireMaterial: mats.rubber,
      rimMaterial: mats.steel,
    });
    monoAssembly.add(monoWheels.group);

    /* ---------------------------------------------------------------- */
    /* 分解（ボデーを持ち上げる）                                         */
    /* ---------------------------------------------------------------- */
    const explode = createExplode();
    explode.add(truckBody.group, [0, 0.62, 0]);
    explode.add(bumper, [-0.30, 0.06, 0]);
    explode.add(mono.roof, [0, 0.60, 0]);
    explode.add(mono.sidePanels[0], [0, 0.18, 0.42]);
    explode.add(mono.sidePanels[1], [0, 0.18, -0.42]);
    explode.apply(0);

    /* ---------------------------------------------------------------- */
    /* フレーム更新                                                       */
    /* ---------------------------------------------------------------- */
    let cutawayState = false;
    const update = (dt: number, _elapsed: number, params: SceneParams): void => {
      const type = String(params.type ?? 'both');
      applyAssembly(frameAssembly, type !== 'monocoque', type === 'frame' ? 0 : -ASSEMBLY_Z, dt);
      applyAssembly(monoAssembly, type !== 'frame', type === 'monocoque' ? 0 : ASSEMBLY_Z, dt);

      explode.apply(clamp(Number(params.explode ?? 0) / 100, 0, 1));
      applyCrush(mono, clamp(Number(params.impact ?? 0) / 100, 0, 1));

      const cutaway = Boolean(params.cutaway);
      if (cutaway !== cutawayState) {
        cutawayState = cutaway;
        bodyMat.transparent = cutaway;
        bodyMat.opacity = cutaway ? 0.34 : 1;
        bodyMat.depthWrite = !cutaway;
        bodyMat.needsUpdate = true;
      }
    };

    update(0, 0, {});

    return {
      root,
      update,
      dispose(): void {
        disposeMaterials(mats);
        disposeObject(root);
      },
    };
  },
});

export default scene;
