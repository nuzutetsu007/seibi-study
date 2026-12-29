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
  createExplode,
  createMaterials,
  defineScene,
  disposeMaterials,
  disposeObject,
  loadScultaModel,
  type SceneDefinition,
  type SceneInstance,
  type SceneParams,
} from '../../kit';

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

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

  async build(ctx): Promise<SceneInstance> {
    const mats = createMaterials();

    /** ボデー（両構造）専用マテリアル：cutaway で透過させる */
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x8fa0b0,
      metalness: 0.42,
      roughness: 0.5,
    });

    /* ---------------- Sculta モデル（工位 + 2 台 + 車輪） ---------------- */
    const model = await loadScultaModel('chassis-01', {
      mats,
      rootName: 'chassis-01-root',
      materials: { body_shell: bodyMat },
      bindings: {
        // 2 台の並べ替え・退避
        frame_assembly: { noPartId: true, pivot: [0, 0, -ASSEMBLY_Z] },
        monocoque_assembly: { noPartId: true, pivot: [0, 0, ASSEMBLY_Z] },
        // フレーム付ボデー側のパーツ
        frame_parts: { partId: 'frame', pivot: [0.55, 0.56, -0.61] },
        side_member_l: { partId: 'side-member', pivot: [-0.86, 0.44, -0.69] },
        cross_members: { partId: 'cross-member', pivot: [-0.28, 0.42, -1.41] },
        truck_body: { partId: 'body', pivot: [-0.62, 1.16, -1.05] },
        bumper: { partId: 'bumper', pivot: [-1.24, 0.36, -1.05] },
        // モノコック・ボデー側（mono_shell が骨格＝フレームを持たない）
        mono_shell: { partId: 'monocoque', pivot: [0, 0.96, 1.05] },
        mono_sides: { partId: 'side-body', pivot: [0.16, 0.66, 1.55] },
        mono_side_l: { noPartId: true, pivot: [0.16, 0.66, 0.64] },
        mono_side_r: { noPartId: true, pivot: [0.16, 0.66, 1.46] },
        mono_crumple: { partId: 'crumple-zone', pivot: [-1.02, 0.74, 1.05] },
        mono_front: { noPartId: true, pivot: [-0.62, 0, 1.05] },
        mono_rear: { noPartId: true, pivot: [0.62, 0, 1.05] },
        mono_roof: { noPartId: true, pivot: [0, 0.795, 1.05] },
      },
      hotspots: ctx.hotspots,
    });
    const root = model.root;

    const frameAssembly = model.find('frame_assembly');
    const monoAssembly = model.find('monocoque_assembly');
    const truckBody = model.find('truck_body');
    const bumper = model.find('bumper');
    const monoFront = model.find('mono_front');
    const monoRear = model.find('mono_rear');
    const monoRoof = model.find('mono_roof');
    const monoSideL = model.find('mono_side_l');
    const monoSideR = model.find('mono_side_r');

    const applyAssembly = (g: THREE.Object3D, visible: boolean, targetZ: number, dt: number): void => {
      if (g.visible !== visible) g.visible = visible;
      g.position.y = visible ? 0 : PARKED_Y;
      const k = dt > 0 ? Math.min(1, dt * 8) : 1;
      g.position.z += (targetZ - g.position.z) * k;
    };

    /** 前後の潰れ具合（k: 0 = 無傷, 1 = 最大） */
    const applyCrush = (k: number): void => {
      const t = clamp(k, 0, 1);
      const sx = 1 - 0.55 * t;
      const sy = 1 - 0.16 * t;
      const sz = 1 - 0.05 * t;
      monoFront.scale.set(sx, sy, sz);
      monoRear.scale.set(sx * 0.85 + 0.15, sy, sz);
    };

    /* ---------------------------------------------------------------- */
    /* 分解（ボデーを持ち上げる）                                         */
    /* ---------------------------------------------------------------- */
    const explode = createExplode();
    explode.add(truckBody, [0, 0.62, 0]);
    explode.add(bumper, [-0.30, 0.06, 0]);
    explode.add(monoRoof, [0, 0.60, 0]);
    explode.add(monoSideL, [0, 0.18, 0.42]);
    explode.add(monoSideR, [0, 0.18, -0.42]);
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
      applyCrush(clamp(Number(params.impact ?? 0) / 100, 0, 1));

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
        bodyMat.dispose();
        disposeObject(root);
      },
    };
  },
});

export default scene;
