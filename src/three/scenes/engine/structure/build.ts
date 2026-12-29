/**
 * engine-02 エンジン本体の構造 — 直列 4 気筒のカットアウェイ / 分解モデル。
 * 静的形状は Sculta モデル（models/scenes/engine-02.sculta）から読み込む。
 * three.js 側は分解 / 上死点・下死点 / カットアウェイ / 燃焼室ガスのアニメーションのみ。
 */
import * as THREE from 'three';
import {
  createMaterials,
  disposeMaterials,
  forEachMaterial,
  PALETTE,
} from '../../../core/materials';
import { clamp, pistonOffset, smoothstep } from '../../../core/kinematics';
import { disposeObject } from '../../../core/parts';
import { loadScultaModel } from '../../../kit';
import type { SceneBuildContext, SceneInstance, SceneParams } from '../../../core/types';
import { CARD_FONT, createLabelCard, placeHudCard, roundRectPath } from './label';
import { layoutLabels, type DeclutterLabel, type ScreenRect } from './declutter';

const DEG = Math.PI / 180;

const CYL_X = [-1.5, -0.5, 0.5, 1.5] as const;
const THROWS = [0, Math.PI, Math.PI, 0] as const;
const CRANK_Y = 0.62;
const CRANK_R = 0.28;
const ROD_L = 0.98;
const BLOCK_BOTTOM = 0.42;
const BLOCK_TOP = 2.24;
const GASKET_Y = 2.27;
const HEAD_BOTTOM = 2.3;
const HEAD_TOP = 2.83;
const HEAD_CENTER_Y = (HEAD_BOTTOM + HEAD_TOP) / 2;
const BORE_R = 0.34;
const BORE_BOTTOM = 0.72;
const BORE_CENTER_Y = (BORE_BOTTOM + BLOCK_TOP) / 2;
const PISTON_R = 0.31;
const PISTON_BODY_CENTER = 0.12;
const CROWN_TOP_OFFSET = 0.34;
const CAM_Y = 3.01;
const VALVE_Z = 0.27;
const MAIN_X = [-1.93, -1.0, 0, 1.0, 1.93] as const;
const SPROCKET_X = -2.12;
const FLYWHEEL_X = 2.18;

const TDC_GAP = HEAD_BOTTOM - (CRANK_Y + ROD_L + CRANK_R + CROWN_TOP_OFFSET); // 0.08
const BDC_GAP = HEAD_BOTTOM - (CRANK_Y + (ROD_L - CRANK_R) + CROWN_TOP_OFFSET); // 0.64

const EXPLODE_VEC = {
  head: [0, 1.15, 0] as const,
  gasket: [0, 0.62, 0] as const,
  valvetrain: [0, 1.65, 0] as const,
  cam: [0, 2.05, 0] as const,
  flywheel: [0.95, 0, 0] as const,
  timing: [-0.92, 0, 0] as const,
  pan: [0, -0.85, 0] as const,
  bearings: [0, -0.36, 0] as const,
  crank: [0, -0.12, 0] as const,
  piston: 0.38,
  rod: 0.36,
  ringExtra: 0.2,
  pinExtra: 0.1,
};

function drawRatioCard(
  card: ReturnType<typeof createLabelCard>,
  deadCenter: 'tdc' | 'bdc',
): void {
  const tdc = deadCenter === 'tdc';
  card.draw((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    roundRectPath(ctx, 6, 6, w - 12, h - 12, 24);
    ctx.fillStyle = 'rgba(9, 14, 21, 0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 165, 36, 0.55)';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#f5a524';
    ctx.font = `600 23px ${CARD_FONT}`;
    ctx.fillText('圧縮比（压缩比）', 30, 44);

    ctx.fillStyle = tdc ? '#ff8a5c' : '#58c4dc';
    ctx.font = `700 48px ${CARD_FONT}`;
    ctx.fillText(tdc ? '上死点 TDC' : '下死点 BDC', 30, 102);

    ctx.fillStyle = '#dfe7f0';
    ctx.font = `500 21px ${CARD_FONT}`;
    ctx.fillText(
      tdc ? '1・4番：上死点 ／ 2・3番：下死点' : '1・4番：下死点 ／ 2・3番：上死点',
      30,
      140,
    );

    ctx.fillStyle = '#f2f6fa';
    ctx.font = `600 22px ${CARD_FONT}`;
    ctx.fillText('圧縮比 ＝ 下死点容積 ÷ 上死点容積（燃焼室容積）', 30, 186);

    ctx.fillStyle = '#9aa8b8';
    ctx.font = `500 18px ${CARD_FONT}`;
    ctx.fillText('ジーゼルはガソリンより高い ／ ガソリンは高すぎるとノッキング', 30, 218);

    // 容積バー（上死点＝小、下死点＝大）
    ctx.font = `600 17px ${CARD_FONT}`;
    ctx.fillStyle = '#ffb08a';
    ctx.fillText('上死点', 30, 268);
    roundRectPath(ctx, 98, 252, 96, 22, 6);
    ctx.fillStyle = '#ff8a5c';
    ctx.fill();
    ctx.fillStyle = '#7fd8f2';
    ctx.fillText('下死点', 250, 268);
    roundRectPath(ctx, 318, 252, 300, 22, 6);
    ctx.fillStyle = '#58c4dc';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, 318, 252, 300, 22, 6);
    ctx.stroke();
  });
}

/** ピストン／コンロッドの取り付け高さ（z=0.62 のクランク中心からの距離で決まる） */
const PINS_Y = [0, 1, 2, 3].map((i) => CRANK_Y + pistonOffset(THROWS[i], CRANK_R, ROD_L));
const ROD_MID_Y = [0, 1, 2, 3].map((i) => {
  const pinYc = CRANK_Y + CRANK_R * Math.cos(THROWS[i]);
  return (pinYc + PINS_Y[i]) / 2;
});

export async function buildStructure(ctx: SceneBuildContext): Promise<SceneInstance> {
  const mats = createMaterials();
  const root = new THREE.Group();
  root.name = 'engine-02-root';
  const extraMaterials: THREE.Material[] = [];

  /* ------------------------- 标签投影锚点（避让用） ------------------------- */
  // 先于零件加入 root：engine 的 followPart 取第一个同 partId 对象，因此这些锚点优先于模型节点；
  // 每帧由 layoutLabels() 在屏幕空间避让后回写位置。
  const LABEL_BASES: { id: string; label: string; base: [number, number, number] }[] = [
    { id: 'cylinder-head', label: 'シリンダ・ヘッド', base: [0, 2.56, 0] },
    { id: 'cylinder-block', label: 'シリンダ・ブロック', base: [0.02, 1.19, 0.02] },
    { id: 'cylinder', label: 'シリンダ', base: [-2.45, 2.25, 0.6] },
    { id: 'piston', label: 'ピストン', base: [-2.18, 0.59, 0.9] },
    { id: 'piston-ring', label: 'ピストン・リング', base: [-2.27, 1.16, 0.9] },
    { id: 'conrod', label: 'コンロッド', base: [-2.3, 0.0, 1.05] },
    { id: 'crankshaft', label: 'クランクシャフト', base: [0.02, 0.45, 0.03] },
    { id: 'flywheel', label: 'フライホイール', base: [2.18, 0.62, 0] },
    { id: 'camshaft', label: 'カムシャフト', base: [0, 3.01, 0] },
    { id: 'timing-chain', label: 'タイミングチェーン', base: [-2.8, 3.09, 0.07] },
    { id: 'oil-pan', label: 'オイル・パン', base: [0.06, -0.13, 0.06] },
    { id: 'combustion-chamber', label: '燃焼室', base: [-2.27, 1.72, 0.77] },
    { id: 'compression-ratio', label: '圧縮比', base: [3.0, 2.6, 0.5] },
  ];
  const labelAnchors: DeclutterLabel[] = LABEL_BASES.map((def) => {
    const anchor = new THREE.Object3D();
    anchor.name = `label-anchor:${def.id}`;
    anchor.userData.partId = def.id;
    anchor.position.set(def.base[0], def.base[1], def.base[2]);
    root.add(anchor);
    return { id: def.id, label: def.label, anchor, base: new THREE.Vector3(def.base[0], def.base[1], def.base[2]) };
  });
  const labelObstacles: ScreenRect[] = [];

  /* ------------------------- 半透明 / ガス用の専用材質 ------------------------- */
  // カットアウェイ切替のため、ブロック外殻とヘッド外殻は専用材質（透明↔不透明を交代）
  const blockCutMat = new THREE.MeshStandardMaterial({
    color: PALETTE.castIron,
    metalness: 0.5,
    roughness: 0.78,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const headCutMat = new THREE.MeshStandardMaterial({
    color: PALETTE.aluminum,
    metalness: 0.85,
    roughness: 0.3,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const gasMat = new THREE.MeshStandardMaterial({
    color: 0x4fb3e8,
    metalness: 0,
    roughness: 0.5,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  extraMaterials.push(blockCutMat, headCutMat, gasMat);

  // オイルを半透明に（このシーン専用）
  mats.oil.transparent = true;
  mats.oil.opacity = 0.62;
  mats.oil.depthWrite = false;

  /* ------------------------------ Sculta モデル ------------------------------ */
  const model = await loadScultaModel('engine-02', {
    mats,
    rootName: 'engine-02-model',
    materials: { block_shell: blockCutMat, head_shell: headCutMat, gas_volume: gasMat },
    bindings: {
      cylinder_block: 'cylinder-block',
      cylinder: 'cylinder',
      cylinder_head: { partId: 'cylinder-head', pivot: [0, HEAD_CENTER_Y, 0] },
      gasket: { pivot: [0, GASKET_Y, 0], noPartId: true },
      valvetrain: { pivot: [0, 0, 0], noPartId: true },
      camshaft: { partId: 'camshaft', pivot: [0, CAM_Y, 0] },
      intake_camshaft: { pivot: [0, CAM_Y, -VALVE_Z], noPartId: true },
      exhaust_camshaft: { pivot: [0, CAM_Y, VALVE_Z], noPartId: true },
      crankshaft: { partId: 'crankshaft', pivot: [0, CRANK_Y, 0] },
      bearings: { pivot: [0, 0, 0], noPartId: true },
      flywheel: { partId: 'flywheel', pivot: [FLYWHEEL_X, CRANK_Y, 0] },
      timing_chain: { partId: 'timing-chain', pivot: [SPROCKET_X, 1.45, 0] },
      oil_pan: { partId: 'oil-pan', pivot: [0, 0.22, 0] },
      piston_0: { partId: 'piston', pivot: [CYL_X[0], PINS_Y[0], 0] },
      piston_1: { partId: 'piston', pivot: [CYL_X[1], PINS_Y[1], 0] },
      piston_2: { partId: 'piston', pivot: [CYL_X[2], PINS_Y[2], 0] },
      piston_3: { partId: 'piston', pivot: [CYL_X[3], PINS_Y[3], 0] },
      piston_pin_0: { partId: 'piston', pivot: [CYL_X[0], PINS_Y[0], 0] },
      piston_pin_1: { partId: 'piston', pivot: [CYL_X[1], PINS_Y[1], 0] },
      piston_pin_2: { partId: 'piston', pivot: [CYL_X[2], PINS_Y[2], 0] },
      piston_pin_3: { partId: 'piston', pivot: [CYL_X[3], PINS_Y[3], 0] },
      piston_ring_0: { partId: 'piston-ring', pivot: [CYL_X[0], PINS_Y[0] + 0.24, 0] },
      piston_ring_1: { partId: 'piston-ring', pivot: [CYL_X[1], PINS_Y[1] + 0.24, 0] },
      piston_ring_2: { partId: 'piston-ring', pivot: [CYL_X[2], PINS_Y[2] + 0.24, 0] },
      piston_ring_3: { partId: 'piston-ring', pivot: [CYL_X[3], PINS_Y[3] + 0.24, 0] },
      rod_0: { partId: 'conrod', pivot: [CYL_X[0], ROD_MID_Y[0], 0] },
      rod_1: { partId: 'conrod', pivot: [CYL_X[1], ROD_MID_Y[1], 0] },
      rod_2: { partId: 'conrod', pivot: [CYL_X[2], ROD_MID_Y[2], 0] },
      rod_3: { partId: 'conrod', pivot: [CYL_X[3], ROD_MID_Y[3], 0] },
      gas_0: { partId: 'combustion-chamber', pivot: [CYL_X[0], 2.0, 0], noPick: true },
      gas_1: { partId: 'combustion-chamber', pivot: [CYL_X[1], 2.0, 0], noPick: true },
      gas_2: { partId: 'combustion-chamber', pivot: [CYL_X[2], 2.0, 0], noPick: true },
      gas_3: { partId: 'combustion-chamber', pivot: [CYL_X[3], 2.0, 0], noPick: true },
    },
    // 「圧縮比」は幾何を持たないラベル専用ホットスポット（アンカーのみ）
    hotspots: ctx.hotspots?.filter((h) => h.id !== 'compression-ratio'),
  });
  root.add(model.root);

  /** 指定材質のメッシュを集める（カットアウェイ切替で材質を差し替えるため） */
  const meshesWithMaterial = (mat: THREE.Material): THREE.Mesh[] => {
    const out: THREE.Mesh[] = [];
    model.root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh && mesh.material === mat) out.push(mesh);
    });
    return out;
  };
  const blockShellMeshes = meshesWithMaterial(blockCutMat);
  const headShellMeshes = meshesWithMaterial(headCutMat);

  const headGroup = model.find('cylinder_head');
  const gasketGroup = model.find('gasket');
  const valvetrainGroup = model.find('valvetrain');
  const camGroup = model.find('camshaft');
  const intakeCam = model.find('intake_camshaft');
  const exhaustCam = model.find('exhaust_camshaft');
  const crankGroup = model.find('crankshaft');
  const bearingsGroup = model.find('bearings');
  const flywheelGroup = model.find('flywheel');
  const timingGroup = model.find('timing_chain');
  const panGroup = model.find('oil_pan');
  const boreGroup = model.find('cylinder');

  const pistonRigs = [0, 1, 2, 3].map((i) => ({
    body: model.find(`piston_${i}`),
    ring: model.find(`piston_ring_${i}`),
    pin: model.find(`piston_pin_${i}`),
    rod: model.find(`rod_${i}`),
    gas: model.find(`gas_${i}`),
    x: CYL_X[i] as number,
    throwRad: THROWS[i] as number,
  }));

  /* ------------------------------ 状態牌（カメラ固定 HUD） ------------------------------ */
  const card = createLabelCard(680, 300, 1, 1);
  root.add(card.mesh);

  const coolColor = new THREE.Color(0x4fb3e8);
  const hotColor = new THREE.Color(0xff6b3d);
  const tmpColor = new THREE.Color();

  let lastCutaway: boolean | null = null;
  let lastDeadCenter = '';
  let shellCutaway: boolean | null = null;

  function applyCutaway(cutaway: boolean): void {
    if (shellCutaway === cutaway) return;
    shellCutaway = cutaway;
    for (const mesh of blockShellMeshes) mesh.material = cutaway ? blockCutMat : mats.castIron;
    for (const mesh of headShellMeshes) mesh.material = cutaway ? headCutMat : mats.aluminum;
  }

  function update(_dt: number, _elapsed: number, params: SceneParams): void {
    const cutaway = params.cutaway !== false;
    const deadCenter: 'tdc' | 'bdc' = params.deadCenter === 'bdc' ? 'bdc' : 'tdc';
    const explodeRaw = clamp(Number(params.explode ?? 0) / 100, 0, 1);
    const et = smoothstep(0, 1, explodeRaw);

    if (cutaway !== lastCutaway) {
      lastCutaway = cutaway;
      applyCutaway(cutaway);
    }
    boreGroup.visible = cutaway;

    // 分解（基準位置 + 分解ベクトル）
    headGroup.position.set(0, HEAD_CENTER_Y + EXPLODE_VEC.head[1] * et, 0);
    gasketGroup.position.set(0, GASKET_Y + EXPLODE_VEC.gasket[1] * et, 0);
    valvetrainGroup.position.set(0, EXPLODE_VEC.valvetrain[1] * et, 0);
    camGroup.position.set(0, CAM_Y + EXPLODE_VEC.cam[1] * et, 0);
    flywheelGroup.position.set(FLYWHEEL_X + EXPLODE_VEC.flywheel[0] * et, CRANK_Y, 0);
    timingGroup.position.set(SPROCKET_X + EXPLODE_VEC.timing[0] * et, 1.45, 0);
    panGroup.position.set(0, 0.22 + EXPLODE_VEC.pan[1] * et, 0);
    bearingsGroup.position.set(0, EXPLODE_VEC.bearings[1] * et, 0);
    crankGroup.position.set(0, CRANK_Y + EXPLODE_VEC.crank[1] * et, 0);

    // 上死点 / 下死点（kinematics）
    const rad = deadCenter === 'bdc' ? Math.PI : 0;
    crankGroup.rotation.x = rad;
    flywheelGroup.rotation.x = rad;
    intakeCam.rotation.x = rad / 2;
    exhaustCam.rotation.x = rad / 2;

    for (let i = 0; i < 4; i++) {
      const rig = pistonRigs[i];
      const theta = rad + rig.throwRad;
      const pinYc = CRANK_Y + CRANK_R * Math.cos(theta);
      const pinZc = CRANK_R * Math.sin(theta);
      const pinY = CRANK_Y + pistonOffset(theta, CRANK_R, ROD_L);

      // ピストン（+ 分解で上へ）
      rig.body.position.set(rig.x, pinY + EXPLODE_VEC.piston * et, 0);
      rig.ring.position.set(rig.x, pinY + EXPLODE_VEC.piston * et + 0.24 + EXPLODE_VEC.ringExtra * et, 0);
      rig.pin.position.set(rig.x, pinY + EXPLODE_VEC.piston * et + EXPLODE_VEC.pinExtra * et, 0);

      // コンロッド：クランクピンとピストンピンを結ぶ（+ 分解でピストンと一緒に上へ）
      const dy = pinY - pinYc;
      const dz = -pinZc;
      rig.rod.position.set(rig.x, (pinYc + pinY) / 2 + EXPLODE_VEC.rod * et, pinZc / 2);
      rig.rod.rotation.x = Math.atan2(dz, dy);

      // 燃焼室容積（ガス）: ピストン頂部からヘッド底面まで
      const gas = rig.gas;
      const crownTop = pinY + CROWN_TOP_OFFSET;
      const headBottom = HEAD_BOTTOM + EXPLODE_VEC.head[1] * et;
      const pistonCrown = crownTop + EXPLODE_VEC.piston * et;
      const gap = Math.max(0.04, headBottom - pistonCrown);
      gas.scale.y = gap;
      gas.position.set(rig.x, (pistonCrown + headBottom) / 2, 0);
      const compact = clamp(1 - (gap - TDC_GAP) / Math.max(0.001, BDC_GAP - TDC_GAP), 0, 1);
      tmpColor.lerpColors(coolColor, hotColor, Math.pow(compact, 1.25));
      const gasOpacity = 0.2 + 0.34 * compact;
      gas.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        forEachMaterial(mesh, (mat) => {
          const std = mat as THREE.MeshStandardMaterial;
          std.color.copy(tmpColor);
          std.opacity = gasOpacity;
        });
      });
      gas.visible = cutaway;
    }

    // 状態牌（deadCenter が変わった時だけ再描画）
    if (deadCenter !== lastDeadCenter) {
      lastDeadCenter = deadCenter;
      drawRatioCard(card, deadCenter);
    }
    // HUD 状态牌：画布左下角固定位置（模型下方，避开右上工具条与左上标题；随画布尺寸自适应）
    placeHudCard(card.mesh, ctx.camera, ctx.renderer, 680 / 300, {
      corner: 'bottom-left',
      bottomPx: 12,
      widthRatio: 0.34,
      minWidthPx: 140,
      maxWidthPx: 232,
    });

    // 标签屏幕空间避让：避开 HUD 状态牌、标题与右上工具条，并消除标签之间的重叠
    const el = ctx.renderer.domElement;
    const cssW = el.clientWidth > 1 ? el.clientWidth : 640;
    const cssH = el.clientHeight > 1 ? el.clientHeight : 400;
    const cardPxW = Math.min(232, Math.max(140, cssW * 0.34));
    const cardH = cardPxW * (300 / 680);
    labelObstacles.length = 0;
    labelObstacles.push(
      { x1: 0, y1: 0, x2: Math.min(cssW * 0.55, 280), y2: 58 }, // 左上：标题
      { x1: Math.max(0, cssW - 250), y1: 0, x2: cssW, y2: 56 }, // 右上：工具条
      { x1: 12, y1: cssH - 12 - cardH, x2: 12 + cardPxW, y2: cssH - 12 }, // 左下：HUD 状态牌
    );
    layoutLabels(labelAnchors, ctx.camera, ctx.renderer, labelObstacles);
  }

  return {
    root,
    update,
    dispose() {
      card.dispose();
      disposeObject(root);
      disposeMaterials(mats);
      disposeMaterials(extraMaterials);
    },
  };
}
