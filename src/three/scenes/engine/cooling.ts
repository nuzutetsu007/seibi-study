/**
 * engine-04 冷却装置（ウォータ・ジャケットとラジエータ）
 *
 * 静的形状（断面エンジン・ウォータ・ジャケット・ポンプ・サーモスタット・ラジエータ・
 * ファン・キャップ・リザーブ・タンク・ホース類）は Sculta モデル
 * （models/scenes/engine-04.sculta）から読み込む。three.js 側は冷却水の色/流量
 * アニメーション・流体パーティクル・水温計/警告灯（CanvasTexture）を担当する。
 *
 * 流れ（正文どおり）：
 *   低温：サーモスタット閉 → 冷却水はエンジン内（バイパス水路）だけを循環し、ラジエータへ行かない。
 *   昇温：サーモスタットが開く → 上部ホース → ラジエータで放熱（走行風 / 電動ファン）→ 下部ホース → ポンプ → 水套。
 *   冷却水不足 / ファン故障 → 熱を捨てられず温度が上がりすぎる（オーバーヒート）。
 */
import * as THREE from 'three';
import { PALETTE, createGlowMaterial, createMaterials, disposeMaterials } from '../../core/materials';
import { thermostatOpening } from '../../core/kinematics';
import { createParticlePoints, disposeObject, type Vec3Tuple } from '../../core/parts';
import { loadScultaModel } from '../../kit';
import type { SceneBuildContext, SceneDefinition, SceneInstance } from '../../core/types';
import {
  createCapPlate,
  createOverheatLamp,
  createTempGauge,
  paintFluid,
} from './cooling/panel';
import {
  collectHudObstacles,
  layoutLabels,
  projectObjectRect,
  type LabelAnchorItem,
  type ScreenRect,
} from './cooling/declutter';

/* ----------------------------- 布局常量 ----------------------------- */
const JACKET_X = [-1.6, -1.1, -0.6];
const PUMP = { x: -1.85, y: 0.95, z: 0.5 };
const THERMO = { x: -0.1, y: 2.24, z: 0.15 };
const RAD = { x: 1.05, z: 0.95 };
const FAN = { x: 1.05, y: 1.58, z: 1.24 };
const CAP = { x: 1.05, y: 2.52, z: 0.95 };

const COLD = new THREE.Color(0x4fb3e8);
const HOT = new THREE.Color(0xe24a3a);
const AIR = new THREE.Color(0xcfeaff);

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * ホットスポットの投影アンカー（単なる Object3D、当たり判定には入らない）。
 * root の先頭に置くことで、エンジンの followPart 投影がこのアンカーを使う。
 * 位置は毎フレーム layoutLabels() が上書きする（基準位置は hotspot.position）。
 */
function addAnchor(root: THREE.Object3D, hotspot: SceneDefinition['hotspots'][number]): LabelAnchorItem {
  const anchor = new THREE.Object3D();
  anchor.name = `anchor:${hotspot.id}`;
  anchor.userData.partId = hotspot.id;
  anchor.position.set(hotspot.position[0], hotspot.position[1], hotspot.position[2]);
  root.add(anchor);
  return {
    id: hotspot.id,
    label: hotspot.labelJa,
    anchor,
    base: new THREE.Vector3(hotspot.position[0], hotspot.position[1], hotspot.position[2]),
  };
}

type FlowKind = 'hot' | 'cold' | 'bypass' | 'air';

interface Flow {
  curve: THREE.CatmullRomCurve3;
  points: THREE.Points;
  material: THREE.PointsMaterial;
  attr: THREE.BufferAttribute;
  count: number;
  speed: number;
  phase: number;
  kind: FlowKind;
}

export const coolingScene: SceneDefinition = {
  id: 'engine-04',
  titleJa: '冷却装置（ウォータ・ジャケットとラジエータ）',
  titleZh: '冷却系统（水套、散热器与节温器）',
  camera: { position: [3.3, 2.75, 4.3], target: [0.05, 1.5, 0.25], fov: 42 },
  presets: [
    { id: 'overview', label: '全景', position: [3.3, 2.75, 4.3], target: [0.05, 1.5, 0.25] },
    { id: 'radiator', label: 'ラジエータ・ファン', position: [2.35, 2.2, 3.55], target: [1.0, 1.62, 1.0] },
    { id: 'thermostat', label: 'サーモスタット', position: [0.85, 2.9, 2.45], target: [-0.12, 2.2, 0.16] },
    { id: 'cap', label: 'ラジエータ・キャップ', position: [1.7, 3.05, 2.9], target: [1.05, 2.6, 0.92] },
  ],
  params: [
    {
      key: 'coolantTemp',
      kind: 'slider',
      label: '水温',
      description: '低温ではサーモスタットが閉じてバイパス水路だけを循環。約80℃から開き、95℃で全開になる',
      defaultValue: 40,
      min: 40,
      max: 110,
      step: 1,
      unit: '℃',
    },
    {
      key: 'fan',
      kind: 'toggle',
      label: '電動ファン',
      description: 'オンでファンが回り、ラジエータに空気を送る',
      defaultValue: true,
    },
    {
      key: 'fault',
      kind: 'select',
      label: '故障シミュレーション',
      description: '冷却水不足・ファン故障では熱を逃がせず、温度が上がりすぎる（オーバーヒート）',
      defaultValue: 'none',
      options: [
        { value: 'none', label: '正常' },
        { value: 'lowCoolant', label: '冷却水不足' },
        { value: 'fanFail', label: 'ファン故障' },
      ],
    },
    {
      key: 'radiatorCap',
      kind: 'toggle',
      label: 'ラジエータ・キャップ断面',
      description: 'キャップを開いて圧力弁の断面と「圧力↑ → 沸点↑」の説明を表示する',
      defaultValue: false,
    },
  ],
  hotspots: [
    {
      id: 'water-jacket',
      labelJa: 'ウォータ・ジャケット',
      labelZh: '水套',
      labelEn: 'water jacket',
      description:
        'シリンダ・ブロックやシリンダ・ヘッドの中にある冷却水が通る水路。冷却水はここを通ってエンジンの熱を受け取り、エンジンを適切な温度に保つ。',
      position: [-1.55, 1.72, 0.15],
      followPart: true,
    },
    {
      id: 'coolant',
      labelJa: '冷却水',
      labelZh: '冷却水',
      labelEn: 'coolant',
      description:
        '水冷エンジンで使う液体。水套でエンジンの熱を受け取り、ラジエータで熱を逃がして冷やされ、また水套へ戻る。',
      position: [0.45, 2.68, 0.5],
      followPart: true,
    },
    {
      id: 'water-pump',
      labelJa: 'ウォータ・ポンプ',
      labelZh: '水泵',
      labelEn: 'water pump',
      description:
        '冷えた冷却水を水套へ送り返し、冷却水をエンジンとラジエータの間で循環させる。',
      position: [-1.98, 0.8, 0.72],
      followPart: true,
    },
    {
      id: 'radiator',
      labelJa: 'ラジエータ',
      labelZh: '散热器',
      labelEn: 'radiator',
      description:
        '走行風や電動ファンから送られる空気に熱を逃がし、冷却水の温度を下げる。冷却水は冷やされてから再び水套へ戻る。',
      position: [1.4, 2.2, RAD.z],
      followPart: true,
    },
    {
      id: 'thermostat',
      labelJa: 'サーモスタット',
      labelZh: '节温器',
      labelEn: 'thermostat',
      description:
        '冷却水の温度によって開閉する弁。水温が低いときはラジエータへ行く水路を閉じて、冷却水をエンジンの中だけ（バイパス水路）で循環させ、エンジンを早く適温にする。水温が上がると開く。ラジエータへの水路を閉じるのはサーモスタットであって、ラジエータ・キャップではない。',
      position: [-0.28, 2.25, 0.25],
      followPart: true,
    },
    {
      id: 'radiator-cap',
      labelJa: 'ラジエータ・キャップ',
      labelZh: '散热器盖',
      labelEn: 'radiator cap',
      description:
        '冷却水の沸点を上げ、オーバーヒートを防ぐための圧力弁。水は大気圧では約 100℃ で沸くが、キャップで系内の圧力を高くすると沸点が 100℃ より高くなり、冷却水が沸騰しにくくなる。水温が低いときにラジエータへの水路を閉じるのはサーモスタットで、キャップではない。',
      position: [CAP.x, CAP.y + 0.24, CAP.z],
      followPart: true,
    },
    {
      id: 'cooling-fan',
      labelJa: '電動ファン',
      labelZh: '电动风扇',
      labelEn: 'cooling fan',
      description:
        'ラジエータに空気を送り、冷却水の熱を逃がす。ファンが故障するとラジエータを冷やせず、温度が上がりすぎてオーバーヒートする。',
      position: [0.95, 1.3, 1.32],
      followPart: true,
    },
    {
      id: 'bypass',
      labelJa: 'バイパス水路',
      labelZh: '旁通水路',
      labelEn: 'bypass passage',
      description:
        '水温が低くサーモスタットが閉じているとき、冷却水はラジエータへ行かず、このバイパス水路を通ってエンジンの中だけを循環する。',
      position: [-0.9, 1.4, 0.45],
      followPart: true,
    },
  ],
  steps: [
    {
      id: 'cold-start',
      label: '冷えているとき：サーモスタット閉・バイパス',
      captionZh:
        '水温低时，节温器关闭通往散热器的水路，让冷却水只在发动机内部（旁通水路）循环，使发动机尽快达到适宜温度。',
      captionJa:
        '水温が低いとき、サーモスタットはラジエータへ行く水路を閉じる。冷却水はエンジンの中（バイパス水路）だけを循環し、エンジンを早く適温にする。',
      presetId: 'thermostat',
      params: { coolantTemp: 45, fan: true, fault: 'none', radiatorCap: false },
      highlight: ['thermostat', 'bypass', 'water-jacket'],
    },
    {
      id: 'warm-up',
      label: '昇温：サーモスタットが開く',
      captionZh:
        '水温升高后节温器打开，冷却水流向散热器（约 80℃ 开始打开，95℃ 全开）。注意：关闭去散热器水路的是节温器，不是散热器盖。',
      captionJa:
        '水温が上がるとサーモスタットが開き、冷却水はラジエータへ流れる。水温が低いときラジエータへの水路を閉じるのはサーモスタットである。',
      presetId: 'thermostat',
      params: { coolantTemp: 90, fan: true, fault: 'none', radiatorCap: false },
      highlight: ['thermostat', 'radiator'],
    },
    {
      id: 'radiator',
      label: 'ラジエータで放熱・電動ファン',
      captionZh:
        '变热的冷却水由水泵送往散热器。在散热器中，热量散发到行驶风或电动风扇送来的空气中，冷却水温度降低。',
      captionJa:
        '温かくなった冷却水はラジエータへ送られ、走行風や電動ファンから送られる空気に熱を逃がして温度を下げる。',
      presetId: 'radiator',
      params: { coolantTemp: 93, fan: true, fault: 'none', radiatorCap: false },
      highlight: ['radiator', 'cooling-fan'],
    },
    {
      id: 'pump-return',
      label: 'ポンプで水套へ戻す',
      captionZh: '冷却后的冷却水再回到水套。水泵推动冷却水在发动机与散热器之间循环。',
      captionJa:
        '冷えた冷却水はウォータ・ポンプで再び水套へ送られ、エンジンとラジエータの間を循環する。',
      presetId: 'overview',
      params: { coolantTemp: 78, fan: true, fault: 'none', radiatorCap: false },
      highlight: ['water-pump', 'coolant', 'water-jacket'],
    },
    {
      id: 'cap-pressure',
      label: 'ラジエータ・キャップ：圧力弁で沸点を上げる',
      captionZh:
        '散热器盖是加压阀，用来提高冷却水的沸点、防止过热。水在常压下约 100℃ 沸腾，用散热器盖提高系统内压力后，沸点会高于 100℃，冷却水就不容易沸腾。',
      captionJa:
        'ラジエータ・キャップは系内の圧力を高めて沸点を上げ、オーバーヒートを防ぐ圧力弁。水は大気圧では約100℃で沸くが、圧力を高くすると沸点は100℃より高くなる。',
      presetId: 'cap',
      params: { coolantTemp: 92, fan: true, fault: 'none', radiatorCap: true },
      highlight: ['radiator-cap', 'thermostat'],
    },
    {
      id: 'low-coolant',
      label: '過熱：冷却水不足',
      captionZh:
        '如果冷却水不足，来自各部分的冷却水不足，热量无法充分散出，发动机温度会升得过高而造成过热（オーバーヒート）。定期检查冷却水量非常重要。',
      captionJa:
        '冷却水が不足すると、エンジンの温度が上がりすぎてオーバーヒートする。冷却水量の定期点検が大切である。',
      presetId: 'overview',
      params: { coolantTemp: 96, fan: true, fault: 'lowCoolant', radiatorCap: false },
      highlight: ['coolant', 'water-jacket'],
    },
    {
      id: 'fan-fail',
      label: '過熱：ファン故障',
      captionZh:
        '如果风扇发生故障，空气无法送到散热器，散热器不能带走热量，发动机温度升得过高而发生过热。',
      captionJa:
        '電動ファンが故障するとラジエータに空気が送られず、温度が上がりすぎてオーバーヒートする。',
      presetId: 'radiator',
      params: { coolantTemp: 96, fan: true, fault: 'fanFail', radiatorCap: false },
      highlight: ['cooling-fan', 'radiator'],
    },
  ],

  async build(ctx: SceneBuildContext): Promise<SceneInstance> {
    const mats = createMaterials();
    const root = new THREE.Group();
    root.name = 'engine-04-root';
    const textures: THREE.Texture[] = [];
    const extraMaterials: THREE.Material[] = [];

    /* ----------------------- ホットスポット用アンカー ----------------------- */
    // hotspot.position を基準位置とし、毎フレーム layoutLabels() が画面空間で避让する
    // （ラベル同士の重なり・画面端でのはみ出しを解消。部品との対応は保つ）。
    // ラベル文字列は定義側の labelJa をそのまま使う（重複定義を避ける）。
    const labelAnchors = coolingScene.hotspots.map((hotspot) => addAnchor(root, hotspot));
    const hudObstacles: ScreenRect[] = [];

    /* ----------------------------- 流体マテリアル ----------------------------- */
    const jacketMat = createGlowMaterial(PALETTE.coolant, 0.45, { opacity: 0.34, transparent: true });
    const hotPipeMat = createGlowMaterial(PALETTE.coolant, 0.5, { opacity: 0.92, transparent: true });
    const coldPipeMat = createGlowMaterial(PALETTE.coolant, 0.5, { opacity: 0.92, transparent: true });
    extraMaterials.push(jacketMat, hotPipeMat, coldPipeMat);

    /* ------------------------------ Sculta モデル ------------------------------ */
    const model = await loadScultaModel('engine-04', {
      mats,
      rootName: 'engine-04-model',
      materials: {
        jacket_fluid: jacketMat,
        hot_pipe: hotPipeMat,
        cold_pipe: coldPipeMat,
      },
      bindings: {
        water_jacket: 'water-jacket',
        water_pump: 'water-pump',
        pump_impeller: { pivot: [PUMP.x, PUMP.y, PUMP.z + 0.045], noPartId: true },
        pump_pulley: { pivot: [PUMP.x, PUMP.y, 0.32], noPartId: true },
        crank_pulley: { pivot: [-1.2, 0.5, 0.32], noPartId: true },
        thermostat: 'thermostat',
        thermo_valve: { pivot: [THERMO.x - 0.13, THERMO.y, THERMO.z], noPartId: true },
        thermo_wax: { pivot: [THERMO.x + 0.09, THERMO.y, THERMO.z], noPartId: true },
        upper_hose: 'coolant',
        lower_hose: 'coolant',
        reserve_tank: 'coolant',
        reserve_fluid: { pivot: [1.86, 0.89, 0.9], noPartId: true },
        bypass_hose: 'bypass',
        radiator: 'radiator',
        cooling_fan: 'cooling-fan',
        fan_blades: { pivot: [FAN.x, FAN.y, FAN.z + 0.02], noPartId: true },
        fan_fail_ring: { noPartId: true },
        radiator_cap: 'radiator-cap',
        cap_shell: { noPartId: true },
        cap_inner: { noPartId: true },
      },
      hotspots: ctx.hotspots,
    });
    root.add(model.root);

    /* -------------------- 流体メッシュの収集（材質ごとに色・不透明度を更新） -------------------- */
    const meshesWithMaterial = (mat: THREE.Material): THREE.Mesh[] => {
      const out: THREE.Mesh[] = [];
      model.root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh && mesh.material === mat) out.push(mesh);
      });
      return out;
    };
    const jacketMeshes = meshesWithMaterial(jacketMat);
    const hotMeshes = meshesWithMaterial(hotPipeMat);
    const coldMeshes = meshesWithMaterial(coldPipeMat);

    /* ----------------------------- アニメーション対象ノード ----------------------------- */
    const impeller = model.find('pump_impeller');
    const pumpPulley = model.find('pump_pulley');
    const crankPulley = model.find('crank_pulley');
    const thermoValve = model.find('thermo_valve');
    const wax = model.find('thermo_wax');
    const reserveFluid = model.find('reserve_fluid');
    const fanBlades = model.find('fan_blades');
    const failRing = model.find('fan_fail_ring');
    failRing.visible = false;
    const capShell = model.find('cap_shell');
    const capInner = model.find('cap_inner');
    capInner.visible = false;

    /* ----------------------------- キャップ説明板（CanvasTexture） ----------------------------- */
    const capPlate = createCapPlate(mats, 1.12, 0.56);
    capPlate.group.position.set(1.62, 2.98, 0.84);
    capPlate.group.rotation.y = -0.28;
    capPlate.group.visible = false;
    root.add(capPlate.group);
    textures.push(...capPlate.textures);

    /* ----------------------------- 計器パネル（水温計 + 過熱警告灯） ----------------------------- */
    const gaugePanel = new THREE.Group();
    gaugePanel.name = 'coolant-gauge-panel';
    gaugePanel.position.set(-2.55, 1.92, 0.62);
    gaugePanel.rotation.y = 0.35;
    const tempGauge = createTempGauge(mats, 0.28);
    tempGauge.group.position.set(-0.21, 0.0, 0.0);
    gaugePanel.add(tempGauge.group);
    textures.push(...tempGauge.textures);
    const overheatLamp = createOverheatLamp(mats, 0.14);
    overheatLamp.group.position.set(0.3, 0.0, 0.0);
    gaugePanel.add(overheatLamp.group);
    textures.push(...overheatLamp.textures);
    root.add(gaugePanel);

    /* ----------------------------- 水流 / 空気流パーティクル ----------------------------- */
    const flows: Flow[] = [];
    const flowPoint = new THREE.Vector3();

    const addFlow = (
      pts: Vec3Tuple[],
      count: number,
      speed: number,
      size: number,
      kind: FlowKind,
      closed: boolean,
      color: number,
    ): Flow => {
      const curve = new THREE.CatmullRomCurve3(
        pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
        closed,
        'catmullrom',
        0.4,
      );
      const points = createParticlePoints(count, color, size, { opacity: 0.9, transparent: true });
      points.name = `flow-${kind}`;
      root.add(points);
      const flow: Flow = {
        curve,
        points,
        material: points.material as THREE.PointsMaterial,
        attr: points.geometry.getAttribute('position') as THREE.BufferAttribute,
        count,
        speed,
        phase: 0,
        kind,
      };
      flows.push(flow);
      return flow;
    };

    // 熱い側：サーモスタット → 上部ホース → ラジエータ上 → コア内を降りる → 下タンク
    addFlow(
      [
        [THERMO.x, 2.24, 0.17],
        [0.08, 2.32, 0.22],
        [0.28, 2.52, 0.4],
        [0.56, 2.67, 0.66],
        [0.86, 2.65, 0.9],
        [1.0, 2.48, 0.95],
        [RAD.x, 2.2, RAD.z],
        [RAD.x, 1.85, RAD.z],
        [RAD.x, 1.5, RAD.z],
        [RAD.x, 1.15, RAD.z],
        [RAD.x, 0.9, RAD.z],
      ],
      16,
      1.0,
      0.085,
      'hot',
      false,
      PALETTE.coolant,
    );
    // 冷たい側：ラジエータ下 → 下部ホース → ポンプ → 水套 → ヘッド → サーモスタット入口
    addFlow(
      [
        [RAD.x, 0.88, RAD.z],
        [0.78, 0.72, 0.9],
        [0.3, 0.62, 0.78],
        [-0.4, 0.58, 0.65],
        [-1.0, 0.66, 0.58],
        [-1.5, 0.76, 0.58],
        [-1.78, 0.78, 0.55],
        [-1.86, 0.97, 0.51],
        [-1.72, 1.26, 0.39],
        [-1.62, 1.5, 0.2],
        [-1.6, 1.76, 0.08],
        [-1.35, 2.16, 0.05],
        [-0.95, 2.38, 0.06],
        [-0.6, 2.32, 0.1],
        [-0.4, 2.25, 0.13],
      ],
      20,
      1.15,
      0.085,
      'cold',
      false,
      PALETTE.coolant,
    );
    // バイパス：サーモスタット → バイパス水路 → ポンプ → 水套 → ヘッド → サーモスタット（閉ループ）
    addFlow(
      [
        [THERMO.x, 2.06, 0.16],
        [THERMO.x - 0.12, 1.86, 0.26],
        [-0.45, 1.5, 0.35],
        [-0.9, 1.14, 0.39],
        [-1.4, 0.93, 0.43],
        [-1.72, 0.84, 0.5],
        [-1.84, 0.76, 0.53],
        [-1.86, 0.97, 0.51],
        [-1.72, 1.26, 0.39],
        [-1.62, 1.5, 0.2],
        [-1.6, 1.76, 0.08],
        [-1.35, 2.16, 0.05],
        [-0.95, 2.38, 0.06],
        [-0.6, 2.32, 0.1],
        [-0.4, 2.25, 0.13],
        [-0.2, 2.2, 0.15],
      ],
      18,
      0.95,
      0.08,
      'bypass',
      true,
      PALETTE.coolant,
    );
    // 空気流：ファン → ラジエータ（走行風 / 電動ファン）
    const airStreams: Vec3Tuple[] = [
      [0.72, 1.24, 1.52],
      [1.05, 1.96, 1.52],
      [1.38, 1.48, 1.52],
    ];
    for (const [ax, ay] of airStreams) {
      addFlow(
        [
          [ax, ay, 1.52],
          [ax, ay, 1.2],
          [ax, ay, 0.95],
          [ax, ay + 0.04, 0.72],
        ],
        5,
        1.8,
        0.055,
        'air',
        false,
        0xcfeaff,
      );
    }

    /* ----------------------------- 每帧更新素材 ----------------------------- */
    const tmpColor = new THREE.Color();
    const hotColor = new THREE.Color();
    const coldColor = new THREE.Color();
    const jacketColor = new THREE.Color();
    let driveAngle = 0;
    let fanSpeed = 0;
    let airStrength = 0;

    return {
      root,
      update(dt: number, elapsed: number, params) {
        const rawTemp = Number(params.coolantTemp ?? 40);
        const fanOn = params.fan !== false;
        const fault = String(params.fault ?? 'none');
        const capOpen = params.radiatorCap === true;

        const lowCoolant = fault === 'lowCoolant';
        const fanFail = fault === 'fanFail';
        const fanSpinning = fanOn && !fanFail;

        // 故障時は熱を逃がせず、実際の水温（有効温度）が上がる
        const heatOffset = (lowCoolant ? 14 : 0) + (fanFail && rawTemp >= 75 ? 12 : 0);
        const effTemp = Math.min(118, rawTemp + heatOffset);
        const opening = thermostatOpening(effTemp, 80, 95);
        const overheat = effTemp >= 100;

        /* ---- 温度 → 色（青 → 赤） ---- */
        const tempNorm = clamp01((effTemp - 40) / 70);
        tmpColor.copy(COLD).lerp(HOT, tempNorm);
        hotColor.copy(tmpColor);
        coldColor.copy(tmpColor).lerp(COLD, 0.45); // ラジエータを出た冷えた冷却水
        jacketColor.copy(tmpColor).lerp(HOT, 0.12);
        for (const mesh of hotMeshes) paintFluid(mesh, hotColor, 0.55, lowCoolant ? 0.62 : 0.92);
        for (const mesh of coldMeshes) paintFluid(mesh, coldColor, 0.5, lowCoolant ? 0.62 : 0.92);
        for (const mesh of jacketMeshes) paintFluid(mesh, jacketColor, 0.45, lowCoolant ? 0.18 : 0.34);

        /* ---- 水温計・過熱警告灯 ---- */
        tempGauge.setValue(effTemp);
        const pulse = 0.5 + 0.5 * Math.sin(elapsed * 7.5);
        overheatLamp.setState(overheat, pulse);

        /* ---- サーモスタット弁の開度 ---- */
        thermoValve.position.x = THERMO.x - 0.13 + opening * 0.13;
        // ワックス・カプセルは three X 軸（カプセルの軸方向）に伸びる
        wax.scale.x = 1 + 0.3 * opening;

        /* ---- 冷却水量（リザーブ・タンクの液面） ---- */
        reserveFluid.scale.y = lowCoolant ? 0.07 : 0.34;

        /* ---- ポンプ（エンジン回転で常に動く）とベルト ---- */
        driveAngle += dt * 4.2;
        impeller.rotation.z = driveAngle;
        pumpPulley.rotation.z = driveAngle;
        crankPulley.rotation.z = driveAngle;

        /* ---- 電動ファン ---- */
        const fanTarget = fanSpinning ? 10.5 : 0;
        fanSpeed += (fanTarget - fanSpeed) * Math.min(1, dt * 8);
        fanBlades.rotation.z += dt * fanSpeed;
        failRing.visible = fanFail;
        const airTarget = fanSpinning ? 1 : 0;
        airStrength += (airTarget - airStrength) * Math.min(1, dt * 8);

        /* ---- ラジエータ・キャップ断面 ---- */
        capShell.visible = !capOpen;
        capInner.visible = capOpen;
        capPlate.group.visible = capOpen;

        /* ---- 流れ：開度で経路を切り替える ---- */
        const loopGate = opening; // ラジエータ循環
        const bypassGate = 1 - opening; // エンジン内（バイパス）循環
        for (const flow of flows) {
          let gate: number;
          if (flow.kind === 'bypass') gate = bypassGate;
          else if (flow.kind === 'air') gate = airStrength;
          else gate = loopGate;

          const active = gate > 0.02;
          flow.points.visible = active;

          // 非表示中も色は最新にしておく（温度の色と矛盾しないように）
          if (flow.kind === 'air') {
            flow.material.color.copy(AIR);
          } else if (flow.kind === 'cold') {
            flow.material.color.copy(coldColor);
          } else {
            flow.material.color.copy(hotColor);
          }
          if (!active) continue;

          const opacity = (0.14 + 0.86 * gate) * (lowCoolant && flow.kind !== 'air' ? 0.6 : 1);
          flow.material.opacity = opacity;

          const tempSpeed = lowCoolant && flow.kind !== 'air' ? 0.45 : 1;
          const gateSpeed = flow.kind === 'air' ? 0.35 + 0.65 * gate : 0.4 + 0.6 * gate;
          flow.phase = (flow.phase + dt * flow.speed * tempSpeed * gateSpeed) % 1;
          for (let i = 0; i < flow.count; i++) {
            const t = (flow.phase + i / flow.count) % 1;
            flow.curve.getPointAt(t, flowPoint);
            flow.attr.setXYZ(i, flowPoint.x, flowPoint.y, flowPoint.z);
          }
          flow.attr.needsUpdate = true;
        }

        /* ---- ラベル避让：カメラ／ウィンドウサイズが変わっても毎フレーム追従 ---- */
        hudObstacles.length = 0;
        hudObstacles.push(...collectHudObstacles(ctx.renderer));
        // キャップ断面の説明プレートは文字が載るので、ラベルを重ねない
        if (capPlate.group.visible) {
          const plateRect = projectObjectRect(capPlate.group, ctx.camera, ctx.renderer);
          if (plateRect) hudObstacles.push(plateRect);
        }
        layoutLabels(labelAnchors, ctx.camera, ctx.renderer, hudObstacles);
      },
      dispose() {
        for (const tex of textures) tex.dispose();
        disposeObject(root);
        disposeMaterials(mats);
        disposeMaterials(extraMaterials);
      },
    };
  },
};

export default coolingScene;
