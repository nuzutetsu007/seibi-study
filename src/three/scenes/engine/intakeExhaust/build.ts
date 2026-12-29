/**
 * engine-05 シーン本体のビルド（低ポリゴン剖面エンジン + 吸排気路 + 簡易ガレージ）。
 *
 * 静的形状（ガレージ・シャッター・エンジン・吸排気路・マフラ・点検パーツ）は Sculta モデル
 * （models/scenes/engine-05.sculta）から読み込む。three.js 側は可動部（スラット・スロットル蝶弁・
 * クランク/ピストン/バルブ・エンジン微振動）と CanvasTexture パネル・流れの粒子を担当する。
 *
 * レイアウト（ワールド座標）：
 *   ・エンジン（直列 4 気筒の剖面）中心 x=0、シリンダ中心 y≈1.25〜2.25、クランク軸 y=1.08
 *   ・吸気：エア・クリーナ（左 x≈-3.15）→ ダクト → スロットル（-2.1）→ プレナム → ランナー → シリンダ
 *   ・排気：排気マニホールド（前面 z≈+0.72）→ ダウンパイプ → マフラ（x 2.9〜4.5、剖面）→ テールパイプ（x≈5.95）
 *   ・車庫：床・奥の壁・巻き上げシャッター（x 1.0〜4.9）・作業灯・CO 計器 / 警告板
 *
 * 動きはすべて update(dt, elapsed, params) から駆動する（rAF / setInterval は使わない）。
 */
import * as THREE from 'three';
import {
  createGlowMaterial,
  createMaterials,
  disposeMaterials,
} from '../../../core/materials';
import { createCurve, disposeObject } from '../../../core/parts';
import { clamp, pistonOffset } from '../../../core/kinematics';
import { loadScultaModel } from '../../../kit';
import type { SceneBuildContext, SceneInstance, SceneParams } from '../../../core/types';
import { layoutLabels, type DeclutterLabel, type ScreenRect } from './declutter';
import { createFlowEffects } from './effects';
import {
  createPanelTexture,
  drawFittedText,
  roundRectPath,
  type PanelTexture,
} from './plates';

/* ------------------------------------------------------------------ */
/* 寸法定数                                                            */
/* ------------------------------------------------------------------ */

/** 4 気筒の x 座標（シリンダ中心） */
const CYL_X = [-1.08, -0.36, 0.36, 1.08];
/** 720° サイクル内のシリンダ位相（1-3-4-2 の着火順） */
const CYL_PHASE_DEG = [0, 540, 180, 360];

const CRANK_Y = 1.08;
const CRANK_R = 0.22;
const ROD_L = 0.62;
const BLOCK_BOTTOM = 0.72;
const BLOCK_TOP = 2.25;
const HEAD_BOTTOM = 2.25;
const VALVE_BASE_Y = 2.3;

const MUFFLER = { x0: 2.9, x1: 4.5, y: 0.66, z: 0.15, r: 0.36 };
const DOOR = { x0: 1.0, x1: 4.9, top: 3.3, z: -4.16 };
const WALL_Z = -4.3;
const SLAT_COUNT = 11;
const SLAT_H = 0.29;

const STAND_TOP = 0.72;

/* ------------------------------------------------------------------ */
/* 小さなローカル helper                                               */
/* ------------------------------------------------------------------ */

function stdMat(
  color: number,
  opts: THREE.MeshStandardMaterialParameters = {},
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, metalness: 0.6, roughness: 0.5, ...opts });
}

/* ------------------------------------------------------------------ */
/* Canvas 描画（計器 / 警告板 / ダッシュボード / 夜の背景）             */
/* ------------------------------------------------------------------ */

function drawCoGauge(ctx: CanvasRenderingContext2D, w: number, h: number, value: number): void {
  const v = clamp(value, 0, 1);
  const danger = v > 0.35;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#0b1219';
  roundRectPath(ctx, 0, 0, w, h, 18);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = danger ? '#f87171' : '#33445a';
  roundRectPath(ctx, 4, 4, w - 8, h - 8, 15);
  ctx.stroke();

  // 見出し
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 32px system-ui, sans-serif';
  ctx.fillStyle = danger ? '#f87171' : '#7ad8ee';
  ctx.fillText('CO', 18, 46);
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = '#93a1b1';
  ctx.fillText('車庫内の排気（模式図）', 68, 44);
  ctx.textAlign = 'right';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillStyle = danger ? '#f87171' : '#7ad8ee';
  ctx.fillText(`${Math.round(v * 100)}%`, w - 20, 46);

  // バー
  const bx = 18;
  const by = 62;
  const bw = w - 36;
  const bh = 30;
  ctx.fillStyle = '#1b2430';
  roundRectPath(ctx, bx, by, bw, bh, 8);
  ctx.fill();
  const fill = v * bw;
  if (fill > 4) {
    const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    grad.addColorStop(0, '#34d399');
    grad.addColorStop(0.5, '#f5a524');
    grad.addColorStop(1, '#f87171');
    ctx.fillStyle = grad;
    roundRectPath(ctx, bx, by, Math.max(8, fill), bh, 8);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(11,18,25,0.55)';
  for (let i = 1; i < 4; i++) ctx.fillRect(bx + (bw * i) / 4 - 1, by, 2, bh);

  // 状態
  ctx.textAlign = 'center';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillStyle = danger ? '#f87171' : '#93a1b1';
  ctx.fillText(
    danger ? '⚠ 換気が必要（閉め切った車庫は危険）' : 'ドアを開けると換気される',
    w / 2,
    h - 22,
  );
}

function drawCoWarning(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(58, 10, 12, 0.9)';
  roundRectPath(ctx, 0, 0, w, h, 24);
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#f87171';
  roundRectPath(ctx, 6, 6, w - 12, h - 12, 19);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f87171';
  ctx.font = 'bold 86px system-ui, sans-serif';
  ctx.fillText('⚠ CO', w / 2, h * 0.34);
  drawFittedText(ctx, '一酸化炭素は無色無臭で有毒', w / 2, h * 0.64, w - 70, 36, '#ffe1e1');
  drawFittedText(ctx, '閉め切った車庫でエンジンを動かさない', w / 2, h * 0.84, w - 70, 30, '#f87171');
}

function drawDashCluster(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#0d131b';
  roundRectPath(ctx, 0, 0, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = '#263241';
  ctx.lineWidth = 4;
  roundRectPath(ctx, 3, 3, w - 6, h - 6, 12);
  ctx.stroke();
  const lamps = [
    { label: 'オイル', color: '#f87171' },
    { label: 'バッテリ', color: '#f87171' },
    { label: '水温', color: '#f87171' },
    { label: 'エンジン', color: '#f5a524' },
  ];
  const cell = w / lamps.length;
  lamps.forEach((lamp, i) => {
    const cx = cell * (i + 0.5);
    const cy = h * 0.4;
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 46);
    glow.addColorStop(0, lamp.color);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, 21, 0, Math.PI * 2);
    ctx.fillStyle = lamp.color;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, 9, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(13,19,27,0.55)';
    ctx.fill();
    drawFittedText(ctx, lamp.label, cx, h * 0.78, cell - 14, 26, '#c6d2de');
  });
}

function drawNightBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#0a1220');
  sky.addColorStop(0.6, '#12243a');
  sky.addColorStop(1, '#1b3350');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  // 遠景の建物
  ctx.fillStyle = 'rgba(105, 140, 175, 0.22)';
  for (let i = 0; i < 9; i++) {
    const bw = 20 + ((i * 7) % 18);
    const bh = 26 + ((i * 13) % 46);
    ctx.fillRect(8 + i * 28, h * 0.66 - bh, bw, bh + 12);
  }
  // 街灯
  ctx.fillStyle = 'rgba(245, 165, 36, 0.9)';
  for (let i = 0; i < 4; i++) {
    const x = 26 + i * 62;
    ctx.fillRect(x, h * 0.58, 3, 26);
    ctx.beginPath();
    ctx.arc(x + 1.5, h * 0.58, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // 路面
  ctx.fillStyle = '#1f2a38';
  ctx.fillRect(0, h * 0.86, w, h * 0.14);
}

/* ------------------------------------------------------------------ */
/* ビルド                                                              */
/* ------------------------------------------------------------------ */

export async function buildIntakeExhaustScene(ctx: SceneBuildContext): Promise<SceneInstance> {
  const mats = createMaterials();
  const root = new THREE.Group();
  root.name = 'engine-05-root';

  /** dispose 時にまとめて解放する CanvasTexture */
  const textures: THREE.Texture[] = [];
  /** このシーン専用の追加マテリアル（Sculta の材質名に割り当てる） */
  const extraMaterials: THREE.Material[] = [];

  /* ------------------- 标签投影锚点（屏幕空间避让用） ------------------- */
  // 先于零件加入 root：引擎 followPart 取第一个同 partId 对象，会同这些锚点投影标签。
  const LABEL_BASES: { id: string; label: string; base: [number, number, number] }[] = [
    { id: 'air-cleaner', label: 'エア・クリーナ', base: [-3.15, 2.97, 0.15] },
    { id: 'element', label: 'エレメント', base: [-3.15, 2.7, 0.15] },
    { id: 'throttle', label: 'スロットル・バルブ', base: [-2.1, 2.95, -0.55] },
    { id: 'intake-manifold', label: 'インテーク・マニホールド', base: [0, 2.95, -0.55] },
    { id: 'exhaust-manifold', label: '排気マニホールド', base: [0.225, 2.52, 0.72] },
    { id: 'muffler', label: 'マフラ', base: [3.7, 0.66, 0.15] },
    { id: 'exhaust-gas', label: '排気ガス', base: [5.95, 0.55, 0.84] },
    { id: 'oil-level-gauge', label: 'オイル・レベル・ゲージ', base: [-1.98, 2.88, 0.45] },
    { id: 'reserve-tank', label: 'リザーブ・タンク', base: [-2.5, 1.11, 0.35] },
    { id: 'warning-lamp', label: '警告灯', base: [-2.9, 1.95, 1.5] },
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

  /* ---------------------- シーン専用マテリアル（材質名で割り当て） ---------------------- */
  const wallMat = stdMat(0x161d27, { metalness: 0.12, roughness: 0.92 });
  const slatMat = stdMat(0x39434f, { metalness: 0.75, roughness: 0.4 });
  const hazardMat = stdMat(0x8a6a22, { metalness: 0.1, roughness: 0.85 });
  const beamMat = stdMat(0x1d2633, { metalness: 0.3, roughness: 0.8 });
  const housingMat = stdMat(0x2a3340, { metalness: 0.7, roughness: 0.5 });
  const shadeMat = stdMat(0x2c3644, { metalness: 0.7, roughness: 0.45 });
  const standMat = stdMat(0x232c38, { metalness: 0.5, roughness: 0.6 });
  const elementMat = stdMat(0xd7c49a, { metalness: 0, roughness: 0.95 });
  const baffleMat = stdMat(0x7c8794, { metalness: 0.8, roughness: 0.4 });
  const crankMarkMat = stdMat(0xf0a020, { metalness: 0.4, roughness: 0.4 });
  const lampMat = createGlowMaterial(0xfff0d2, 1.5);
  const tankGlassMat = stdMat(0xbfd6e4, {
    metalness: 0.05,
    roughness: 0.12,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  const tankMarkMat = createGlowMaterial(0xe8eef4, 0.5);
  // 回転灯（CO が溜まると赤く点滅）
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0x4a1114,
    emissive: new THREE.Color(0xff2d2d),
    emissiveIntensity: 0.15,
    metalness: 0.3,
    roughness: 0.4,
  });
  extraMaterials.push(
    wallMat, slatMat, hazardMat, beamMat, housingMat, shadeMat, standMat, elementMat,
    baffleMat, crankMarkMat, lampMat, tankGlassMat, tankMarkMat, beaconMat,
  );

  /* ------------------------------ Sculta モデル ------------------------------ */
  const model = await loadScultaModel('engine-05', {
    mats,
    rootName: 'engine-05-model',
    materials: {
      wall: wallMat,
      slat: slatMat,
      hazard: hazardMat,
      beam: beamMat,
      shutter_housing: housingMat,
      pendant_shade: shadeMat,
      stand: standMat,
      element: elementMat,
      baffle: baffleMat,
      crank_mark: crankMarkMat,
      work_lamp: lampMat,
      beacon: beaconMat,
      tank_glass: tankGlassMat,
      tank_mark: tankMarkMat,
    },
    bindings: {
      engine: { pivot: [0, 0, 0], noPartId: true },
      engine_block: { noPartId: true },
      clr_lid: 'air-cleaner',
      clr_base: 'air-cleaner',
      element: 'element',
      throttle: 'throttle',
      throttle_pivot: { pivot: [-2.1, 2.95, -0.55], noPartId: true },
      intake_manifold: 'intake-manifold',
      exhaust_manifold: 'exhaust-manifold',
      muffler: 'muffler',
      exhaust_tip: 'exhaust-gas',
      dip_handle: 'oil-level-gauge',
      dip_blade: 'oil-level-gauge',
      reserve_tank: 'reserve-tank',
      warning_lamp: 'warning-lamp',
      crank_rotating: { pivot: [0, CRANK_Y, 0], noPartId: true },
      piston_0: { pivot: [CYL_X[0], CRANK_Y + 0.6, 0], noPartId: true },
      piston_1: { pivot: [CYL_X[1], CRANK_Y + 0.6, 0], noPartId: true },
      piston_2: { pivot: [CYL_X[2], CRANK_Y + 0.6, 0], noPartId: true },
      piston_3: { pivot: [CYL_X[3], CRANK_Y + 0.6, 0], noPartId: true },
      rod_0: { pivot: [CYL_X[0], CRANK_Y + 0.3, 0], noPartId: true },
      rod_1: { pivot: [CYL_X[1], CRANK_Y + 0.3, 0], noPartId: true },
      rod_2: { pivot: [CYL_X[2], CRANK_Y + 0.3, 0], noPartId: true },
      rod_3: { pivot: [CYL_X[3], CRANK_Y + 0.3, 0], noPartId: true },
      // バルブ（吸気 = three z -0.16 ／ 排気 = three z +0.16）
      valve_0_0: { pivot: [CYL_X[0], VALVE_BASE_Y, -0.16], noPartId: true },
      valve_0_1: { pivot: [CYL_X[0], VALVE_BASE_Y, 0.16], noPartId: true },
      valve_1_0: { pivot: [CYL_X[1], VALVE_BASE_Y, -0.16], noPartId: true },
      valve_1_1: { pivot: [CYL_X[1], VALVE_BASE_Y, 0.16], noPartId: true },
      valve_2_0: { pivot: [CYL_X[2], VALVE_BASE_Y, -0.16], noPartId: true },
      valve_2_1: { pivot: [CYL_X[2], VALVE_BASE_Y, 0.16], noPartId: true },
      valve_3_0: { pivot: [CYL_X[3], VALVE_BASE_Y, -0.16], noPartId: true },
      valve_3_1: { pivot: [CYL_X[3], VALVE_BASE_Y, 0.16], noPartId: true },
      slat_0: { noPartId: true },
      slat_1: { noPartId: true },
      slat_2: { noPartId: true },
      slat_3: { noPartId: true },
      slat_4: { noPartId: true },
      slat_5: { noPartId: true },
      slat_6: { noPartId: true },
      slat_7: { noPartId: true },
      slat_8: { noPartId: true },
      slat_9: { noPartId: true },
      slat_10: { noPartId: true },
    },
    hotspots: ctx.hotspots,
  });
  root.add(model.root);

  /* ---------------------- アニメーション対象ノード ---------------------- */
  const engineGroup = model.find('engine');
  const crankGroup = model.find('crank_rotating');
  const throttlePivot = model.find('throttle_pivot');
  const slats = Array.from({ length: SLAT_COUNT }, (_v, i) => model.find(`slat_${i}`));
  const pistons = [0, 1, 2, 3].map((i) => model.find(`piston_${i}`));
  const rods = [0, 1, 2, 3].map((i) => model.find(`rod_${i}`));
  const valves: { group: THREE.Object3D; cylinder: number; intake: boolean }[] = [];
  for (let i = 0; i < CYL_X.length; i++) {
    for (const intake of [true, false]) {
      valves.push({ group: model.find(`valve_${i}_${intake ? 0 : 1}`), cylinder: i, intake });
    }
  }

  /* ================================================================ */
  /* 1. 動的な演出（夜の外景・CO 計器 / 警告板・作業灯・CO 警告灯）      */
  /* ================================================================ */

  // シャッターの外（夜の外景）
  const nightHandle = createPanelTexture(256, 216, drawNightBackdrop);
  if (nightHandle) textures.push(nightHandle.texture);
  const outsideMat = new THREE.MeshBasicMaterial({
    map: nightHandle?.texture ?? null,
    color: 0xffffff,
    toneMapped: true,
  });
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.7), outsideMat);
  outside.position.set(2.95, 1.65, WALL_Z - 1.8);
  root.add(outside);

  // 常設の作業灯（1 灯だけ足す）
  const workLight = new THREE.PointLight(0xffe9c4, 2.4, 14, 1.3);
  workLight.position.set(-0.1, 3.0, 0.35);
  root.add(workLight);

  // CO 計器（動的に描き直す）
  let gaugeValue = 0;
  const gaugeHandle: PanelTexture | null = createPanelTexture(256, 148, (c, w, h) =>
    drawCoGauge(c, w, h, gaugeValue),
  );
  if (gaugeHandle) textures.push(gaugeHandle.texture);
  const gaugeMat = new THREE.MeshBasicMaterial({
    map: gaugeHandle?.texture ?? null,
    transparent: true,
  });
  const gaugePanel = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.64), gaugeMat);
  gaugePanel.position.set(0.3, 2.72, WALL_Z + 0.16);
  root.add(gaugePanel);

  // CO 警告板（coLevel が上がると点滅しながら浮かび上がる）
  const warnHandle = createPanelTexture(512, 256, drawCoWarning);
  if (warnHandle) textures.push(warnHandle.texture);
  const warnMat = new THREE.MeshBasicMaterial({
    map: warnHandle?.texture ?? null,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const warnPanel = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.15), warnMat);
  warnPanel.position.set(-2.7, 2.6, WALL_Z + 0.17);
  warnPanel.visible = false;
  root.add(warnPanel);

  // 警告灯パネルの表示面（フレーム・支柱はモデル側）
  const dashGroup = new THREE.Group();
  dashGroup.name = 'warning-lamp-face';
  dashGroup.position.set(-2.9, 1.95, 1.5);
  dashGroup.rotation.y = 0.45;
  const dashHandle = createPanelTexture(512, 160, drawDashCluster);
  if (dashHandle) textures.push(dashHandle.texture);
  const dashFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.16, 0.36),
    new THREE.MeshBasicMaterial({ map: dashHandle?.texture ?? null }),
  );
  dashFace.position.set(0, 0, 0.048);
  dashGroup.add(dashFace);
  root.add(dashGroup);

  /* ================================================================ */
  /* 2. 流れの演出（吸気・排気・車庫内の滞留）                         */
  /* ================================================================ */

  // 流れの粒子は「実体の管の中」に置くと見えないので、手前 (+z) に少し浮かせた軌道を使う
  // （剖面エンジンの図解で、吸気が管の手前を流れて見えるようにするための定石）。
  const intakeCurve = createCurve([
    [-4.2, 2.72, 0.5],
    [-3.6, 2.7, 0.52],
    [-3.15, 2.7, 0.49],
    [-2.86, 2.8, 0.38],
    [-2.68, 2.9, 0.12],
    [-2.5, 2.95, -0.1],
    [-2.2, 2.95, -0.21],
    [-1.4, 2.95, -0.21],
    [-0.36, 2.95, -0.21],
    [-0.36, 2.74, -0.16],
    [-0.36, 2.52, 0.0],
    [-0.36, 2.42, 0.12],
    [-0.36, 2.28, 0.26],
    [-0.36, 2.0, 0.34],
  ]);

  const exhaustCurve = createCurve([
    [-0.36, 2.42, 0.44],
    [-0.36, 2.5, 0.78],
    [0.5, 2.52, 0.88],
    [1.78, 2.5, 0.88],
    [2.05, 1.95, 0.78],
    [2.2, 1.15, 0.58],
    [2.45, 0.78, 0.42],
    [MUFFLER.x0, MUFFLER.y, MUFFLER.z + 0.16],
    [3.5, MUFFLER.y, MUFFLER.z + 0.16],
    [3.72, MUFFLER.y, MUFFLER.z + 0.16],
    [3.92, MUFFLER.y, MUFFLER.z + 0.16],
    [MUFFLER.x1, MUFFLER.y, MUFFLER.z + 0.16],
    [5.05, 0.62, 0.52],
    [5.55, 0.58, 0.78],
    [5.95, 0.55, 1.0],
  ]);

  const effects = createFlowEffects({
    intakeCurve,
    exhaustCurve,
    intakeCount: 26,
    exhaustCount: 30,
    fogCount: 72,
  });
  root.add(effects.group);

  /* ================================================================ */
  /* 3. アニメーション用の状態                                        */
  /* ================================================================ */

  let crankAngle = 0;
  let throttleAngle = (0.08 + 0.92 * 0.2) * (Math.PI / 2);
  let doorOpen = 0;
  let coLevel = 0;
  let gaugeDrawn = -1;
  let gaugeTimer = 0;

  const rodUp = new THREE.Vector3(0, 1, 0);
  const rodDir = new THREE.Vector3();
  const rodMid = new THREE.Vector3();

  const updateRunning = (angleRad: number): void => {
    for (let i = 0; i < CYL_X.length; i++) {
      const theta = angleRad + (CYL_PHASE_DEG[i] * Math.PI) / 180;
      const pinY = CRANK_Y + pistonOffset(theta, CRANK_R, ROD_L);
      pistons[i].position.y = pinY;

      const crankPinY = CRANK_Y + CRANK_R * Math.cos(theta);
      const crankPinZ = CRANK_R * Math.sin(theta);
      rodDir.set(0, crankPinY - pinY, crankPinZ);
      const length = rodDir.length() || 1;
      rodMid.set(CYL_X[i], (pinY + crankPinY) / 2, crankPinZ / 2);
      rods[i].position.copy(rodMid);
      rods[i].quaternion.setFromUnitVectors(rodUp, rodDir.divideScalar(length));
      rods[i].scale.set(1, length, 1);
    }
  };
  updateRunning(0);

  return {
    root,

    update(dt: number, elapsed: number, params: SceneParams) {
      const accel = clamp(Number(params.accelerator ?? 20) || 0, 0, 100) / 100;
      const running = params.engineOn !== false;
      const doorClosed = params.garageDoor !== false;
      const smoke = String(params.smoke ?? 'normal');
      const showFlow = params.showFlow !== false;

      /* ---------------- シャッターの開閉 ---------------- */
      const doorTarget = doorClosed ? 0 : 1;
      doorOpen += (doorTarget - doorOpen) * Math.min(1, dt * 6);
      const visibleCount = Math.round((1 - doorOpen) * SLAT_COUNT);
      for (let i = 0; i < SLAT_COUNT; i++) {
        slats[i].visible = i >= SLAT_COUNT - visibleCount;
      }

      /* ---------------- スロットル開度（蝶弁） ---------------- */
      const openTarget = (0.08 + 0.92 * accel) * (Math.PI / 2);
      throttleAngle += (openTarget - throttleAngle) * Math.min(1, dt * 12);
      throttlePivot.rotation.y = throttleAngle;

      /* ---------------- クランク / ピストン ---------------- */
      // 実車の回転数は速すぎて観察できないので、見た目は 1/20 に落とす
      const rpm = running ? 850 + 2900 * accel : 0;
      if (running) {
        crankAngle += dt * (rpm / 60) * Math.PI * 2 * 0.05;
        const wrap = Math.PI * 200; // 100 回転 = 720° の倍数
        if (crankAngle > wrap) crankAngle -= wrap;
      }
      crankGroup.rotation.x = crankAngle;
      updateRunning(crankAngle);

      /* ---------------- バルブ（720° サイクル） ---------------- */
      const totalDeg = (crankAngle * 180) / Math.PI;
      for (const valve of valves) {
        let lift = 0;
        if (running) {
          let m = (totalDeg + CYL_PHASE_DEG[valve.cylinder]) % 720;
          if (m < 0) m += 720;
          if (valve.intake && m < 180) lift = Math.sin((m / 180) * Math.PI) * 0.075;
          if (!valve.intake && m >= 540) lift = Math.sin(((m - 540) / 180) * Math.PI) * 0.075;
        }
        valve.group.position.y = VALVE_BASE_Y - lift;
      }

      /* ---------------- エンジンの微振動 ---------------- */
      engineGroup.position.y = running ? Math.sin(elapsed * 68) * 0.004 * (0.4 + accel) : 0;

      /* ---------------- CO 蓄積 ---------------- */
      if (running && doorClosed) {
        coLevel = Math.min(1, coLevel + dt * (0.08 + 0.3 * accel));
      } else {
        coLevel = Math.max(0, coLevel - dt * (doorClosed ? 0.28 : 0.8));
      }

      /* ---------------- CO の見える化 ---------------- */
      const warning = clamp((coLevel - 0.3) / 0.35, 0, 1);
      const blink = 0.5 + 0.5 * Math.sin(elapsed * 7);
      warnPanel.visible = warning > 0.01;
      warnMat.opacity = warning * (0.72 + 0.28 * blink);
      beaconMat.emissiveIntensity = 0.2 + warning * (1.1 + 1.3 * blink);
      // 警告中は回転灯の色を強める
      beaconMat.color.setHex(warning > 0.05 ? 0x8a1a1e : 0x4a1114);

      gaugeTimer += dt;
      if (Math.abs(coLevel - gaugeDrawn) > 0.02 && gaugeTimer > 0.1) {
        gaugeTimer = 0;
        gaugeDrawn = coLevel;
        gaugeValue = coLevel;
        gaugeHandle?.redraw();
      }

      /* ---------------- 粒子 ---------------- */
      effects.update(dt, elapsed, {
        running,
        throttle: accel,
        smoke,
        doorClosed,
        showFlow,
        coLevel,
      });

      /* ---------------- 标签避让（避开标题 / 工具条，消除互相重叠） ---------------- */
      const el = ctx.renderer.domElement;
      const cssW = el.clientWidth > 1 ? el.clientWidth : 640;
      const cssH = el.clientHeight > 1 ? el.clientHeight : 400;
      labelObstacles.length = 0;
      labelObstacles.push(
        { x1: 0, y1: 0, x2: Math.min(cssW * 0.55, 280), y2: 58 },
        { x1: Math.max(0, cssW - 250), y1: 0, x2: cssW, y2: 56 },
      );
      layoutLabels(labelAnchors, ctx.camera, ctx.renderer, labelObstacles);
    },

    dispose() {
      effects.dispose();
      for (const texture of textures) texture.dispose();
      disposeObject(root);
      disposeMaterials(mats);
      disposeMaterials(extraMaterials);
    },
  };
}
