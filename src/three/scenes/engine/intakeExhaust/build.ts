/**
 * engine-05 シーン本体のビルド（低ポリゴン剖面エンジン + 吸排気路 + 簡易ガレージ）。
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
import {
  createBoxMesh,
  createCylinderMesh,
  createCurve,
  createSphereMesh,
  createTorusMesh,
  createTubeMesh,
  disposeObject,
  setPartId,
} from '../../../core/parts';
import { clamp, pistonOffset } from '../../../core/kinematics';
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

/** 1 点で決まる向き（torus の軸 +Z を direction に向ける） */
function orientRing(mesh: THREE.Mesh, direction: THREE.Vector3): void {
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), direction.clone().normalize());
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

export function buildIntakeExhaustScene(ctx: SceneBuildContext): SceneInstance {
  const mats = createMaterials();
  const root = new THREE.Group();
  root.name = 'engine-05-root';

  /** dispose 時にまとめて解放する CanvasTexture */
  const textures: THREE.Texture[] = [];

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

  /* ================================================================ */
  /* 1. 簡易ガレージ（床・壁・シャッター・照明・CO 表示）              */
  /* ================================================================ */

  const garage = new THREE.Group();
  garage.name = 'garage';
  root.add(garage);

  const wallMat = stdMat(0x161d27, { metalness: 0.12, roughness: 0.92 });
  const slatMat = stdMat(0x39434f, { metalness: 0.75, roughness: 0.4 });

  // 床
  garage.add(createBoxMesh([15, 0.2, 8.4], mats.floor, { position: [0.35, -0.1, -0.2] }));

  // 作業エリアの標示ライン
  const hazardMat = stdMat(0x8a6a22, { metalness: 0.1, roughness: 0.85 });
  garage.add(createBoxMesh([5.3, 0.02, 0.08], hazardMat, { position: [-0.35, 0.012, 1.36] }));
  garage.add(createBoxMesh([5.3, 0.02, 0.08], hazardMat, { position: [-0.35, 0.012, -1.32] }));
  garage.add(createBoxMesh([0.08, 0.02, 2.68], hazardMat, { position: [-3.0, 0.012, 0.02] }));
  garage.add(createBoxMesh([0.08, 0.02, 2.68], hazardMat, { position: [2.3, 0.012, 0.02] }));

  // 奥の壁（シャッター用の開口を四角に切る：左・右・上）
  garage.add(createBoxMesh([8.15, 4.4, 0.2], wallMat, { position: [-3.075, 2.2, WALL_Z] }));
  garage.add(createBoxMesh([2.95, 4.4, 0.2], wallMat, { position: [6.375, 2.2, WALL_Z] }));
  garage.add(createBoxMesh([3.9, 1.1, 0.2], wallMat, { position: [2.95, 3.85, WALL_Z] }));
  // 左の袖壁
  garage.add(createBoxMesh([0.2, 4.4, 8.4], wallMat, { position: [-7.15, 2.2, -0.2] }));
  // 梁
  garage.add(
    createBoxMesh([15, 0.2, 0.34], stdMat(0x1d2633, { metalness: 0.3, roughness: 0.8 }), {
      position: [0.35, 4.3, -4.05],
    }),
  );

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
  garage.add(outside);

  // 巻き上げシャッター（スラットは開閉で visible を切り替える）
  const shutter = new THREE.Group();
  shutter.name = 'shutter';
  garage.add(shutter);
  const slats: THREE.Mesh[] = [];
  for (let i = 0; i < SLAT_COUNT; i++) {
    const slat = createBoxMesh([3.84, SLAT_H - 0.015, 0.07], slatMat, {
      position: [(DOOR.x0 + DOOR.x1) / 2, 0.02 + SLAT_H * (i + 0.5), DOOR.z],
    });
    slats.push(slat);
    shutter.add(slat);
  }
  // 巻き取りハウジング + ガイドレール
  garage.add(
    createBoxMesh([4.14, 0.34, 0.34], stdMat(0x2a3340, { metalness: 0.7, roughness: 0.5 }), {
      position: [(DOOR.x0 + DOOR.x1) / 2, 3.46, DOOR.z],
    }),
  );
  garage.add(createBoxMesh([0.12, DOOR.top, 0.2], slatMat, { position: [DOOR.x0 - 0.02, 1.65, DOOR.z] }));
  garage.add(createBoxMesh([0.12, DOOR.top, 0.2], slatMat, { position: [DOOR.x1 + 0.02, 1.65, DOOR.z] }));

  // 作業灯（バー 3 本 + エンジン上のペンダント）
  const lampMat = createGlowMaterial(0xfff0d2, 1.5);
  garage.add(createBoxMesh([3.6, 0.1, 0.14], lampMat, { position: [2.95, 3.64, DOOR.z + 0.2] }));
  garage.add(createBoxMesh([2.4, 0.14, 0.12], lampMat, { position: [-2.6, 3.4, WALL_Z + 0.22] }));
  garage.add(createBoxMesh([2.4, 0.14, 0.12], lampMat, { position: [-5.4, 3.4, WALL_Z + 0.22] }));

  const pendant = new THREE.Group();
  pendant.position.set(-0.1, 0, 0.35);
  garage.add(pendant);
  pendant.add(
    createCylinderMesh(0.015, 0.015, 1.1, mats.darkMetal, { position: [0, 3.85, 0], radialSegments: 6 }),
  );
  pendant.add(
    createCylinderMesh(0.16, 0.44, 0.3, stdMat(0x2c3644, { metalness: 0.7, roughness: 0.45, side: THREE.DoubleSide }), {
      position: [0, 3.3, 0],
      radialSegments: 18,
      openEnded: true,
    }),
  );
  pendant.add(createSphereMesh(0.13, lampMat, { position: [0, 3.2, 0], segments: 10 }));

  // 常設の作業灯（1 灯だけ足す）
  const workLight = new THREE.PointLight(0xffe9c4, 2.4, 14, 1.3);
  workLight.position.set(-0.1, 3.0, 0.35);
  garage.add(workLight);

  // 回転灯（CO が溜まると赤く点滅）
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0x4a1114,
    emissive: new THREE.Color(0xff2d2d),
    emissiveIntensity: 0.15,
    metalness: 0.3,
    roughness: 0.4,
  });
  garage.add(
    createSphereMesh(0.16, beaconMat, { position: [0.35, 3.62, WALL_Z + 0.2], hemisphere: true, segments: 12 }),
  );
  garage.add(
    createCylinderMesh(0.2, 0.2, 0.08, mats.darkMetal, {
      position: [0.35, 3.58, WALL_Z + 0.2],
      radialSegments: 12,
    }),
  );
  // 壁ぎわの赤いラインバー（同じマテリアルで一緒に点滅）
  garage.add(createBoxMesh([7.6, 0.06, 0.06], beaconMat, { position: [-3.2, 0.12, WALL_Z + 0.14] }));

  // CO 計器（動的に描き直す）
  let gaugeValue = 0;
  const gaugeHandle: PanelTexture | null = createPanelTexture(256, 148, (ctx, w, h) =>
    drawCoGauge(ctx, w, h, gaugeValue),
  );
  if (gaugeHandle) textures.push(gaugeHandle.texture);
  const gaugeMat = new THREE.MeshBasicMaterial({
    map: gaugeHandle?.texture ?? null,
    transparent: true,
  });
  const gaugePanel = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.64), gaugeMat);
  gaugePanel.position.set(0.3, 2.72, WALL_Z + 0.16);
  garage.add(gaugePanel);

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
  garage.add(warnPanel);

  /* ================================================================ */
  /* 2. エンジン本体（直列 4 気筒・剖面）                              */
  /* ================================================================ */

  const engineGroup = new THREE.Group();
  engineGroup.name = 'engine';
  root.add(engineGroup);

  // エンジン・スタンド（床から 0.72 の高さ）
  engineGroup.add(
    createBoxMesh([4.9, 0.1, 2.2], stdMat(0x232c38, { metalness: 0.5, roughness: 0.6 }), {
      position: [-0.35, STAND_TOP - 0.05, 0.05],
    }),
  );
  const legPositions: [number, number][] = [
    [-2.6, -0.85],
    [1.9, -0.85],
    [-2.6, 0.95],
    [1.9, 0.95],
  ];
  for (const [lx, lz] of legPositions) {
    engineGroup.add(
      createBoxMesh([0.14, STAND_TOP - 0.1, 0.14], mats.darkMetal, {
        position: [lx, (STAND_TOP - 0.1) / 2, lz],
      }),
    );
  }

  // シリンダ・ブロック：半透明の剖面シェル + 実体の背面 / 側壁
  const blockHeight = BLOCK_TOP - BLOCK_BOTTOM;
  engineGroup.add(
    createBoxMesh([3.4, blockHeight, 1.1], mats.cutaway, {
      position: [0, (BLOCK_BOTTOM + BLOCK_TOP) / 2, 0],
    }),
  );
  engineGroup.add(
    createBoxMesh([3.4, blockHeight, 0.08], mats.castIron, {
      position: [0, (BLOCK_BOTTOM + BLOCK_TOP) / 2, -0.53],
    }),
  );
  engineGroup.add(
    createBoxMesh([0.09, blockHeight, 1.1], mats.castIron, {
      position: [-1.72, (BLOCK_BOTTOM + BLOCK_TOP) / 2, 0],
    }),
  );
  engineGroup.add(
    createBoxMesh([0.09, blockHeight, 1.1], mats.castIron, {
      position: [1.72, (BLOCK_BOTTOM + BLOCK_TOP) / 2, 0],
    }),
  );
  // ヘッド・ガスケット + シリンダ・ヘッド（剖面）
  engineGroup.add(createBoxMesh([3.46, 0.05, 1.14], mats.steel, { position: [0, BLOCK_TOP + 0.015, 0] }));
  engineGroup.add(createBoxMesh([3.5, 0.32, 0.86], mats.cutaway, { position: [0, HEAD_BOTTOM + 0.16, 0] }));

  // ピストン + コンロッド
  const pistons: THREE.Group[] = [];
  const rods: THREE.Mesh[] = [];
  for (let i = 0; i < CYL_X.length; i++) {
    const piston = new THREE.Group();
    piston.position.set(CYL_X[i], CRANK_Y + 0.6, 0);
    piston.add(createCylinderMesh(0.2, 0.2, 0.32, mats.aluminum, { radialSegments: 20 }));
    // ピストン・リング
    piston.add(
      createTorusMesh(0.205, 0.016, mats.darkMetal, {
        position: [0, 0.12, 0],
        rotation: [Math.PI / 2, 0, 0],
        radialSegments: 8,
        tubularSegments: 22,
      }),
    );
    piston.add(
      createTorusMesh(0.205, 0.016, mats.darkMetal, {
        position: [0, 0.07, 0],
        rotation: [Math.PI / 2, 0, 0],
        radialSegments: 8,
        tubularSegments: 22,
      }),
    );
    engineGroup.add(piston);
    pistons.push(piston);

    const rod = createBoxMesh([0.075, 1, 0.13], mats.steelDark, { position: [CYL_X[i], CRANK_Y + 0.3, 0] });
    engineGroup.add(rod);
    rods.push(rod);
  }

  // クランクシャフト（グループ原点 = クランク軸。rotation.x で回す）
  const crankGroup = new THREE.Group();
  crankGroup.position.set(0, CRANK_Y, 0);
  engineGroup.add(crankGroup);
  crankGroup.add(
    createCylinderMesh(0.085, 0.085, 3.5, mats.steelDark, {
      rotation: [0, 0, Math.PI / 2],
      radialSegments: 14,
    }),
  );
  const crankMarkMat = stdMat(0xf0a020, { metalness: 0.4, roughness: 0.4 });
  for (let i = 0; i < CYL_X.length; i++) {
    const sign = CYL_PHASE_DEG[i] % 360 === 0 ? 1 : -1;
    crankGroup.add(
      createCylinderMesh(0.075, 0.075, 0.26, mats.steelDark, {
        position: [CYL_X[i], sign * CRANK_R, 0],
        rotation: [0, 0, Math.PI / 2],
        radialSegments: 12,
      }),
    );
    for (const dx of [-0.15, 0.15]) {
      crankGroup.add(
        createBoxMesh([0.06, 0.46, 0.2], mats.steelDark, {
          position: [CYL_X[i] + dx, sign * CRANK_R * 0.5, 0],
        }),
      );
    }
  }
  // フライホイール + 回転がわかるマーク
  crankGroup.add(
    createCylinderMesh(0.34, 0.34, 0.1, mats.steelDark, {
      position: [1.86, 0, 0],
      rotation: [0, 0, Math.PI / 2],
      radialSegments: 22,
    }),
  );
  crankGroup.add(createBoxMesh([0.1, 0.06, 0.14], crankMarkMat, { position: [1.88, 0.27, 0] }));

  // バルブ（吸気 2 本 / 排気 2 本ずつ）
  const valves: { group: THREE.Group; cylinder: number; intake: boolean }[] = [];
  for (let i = 0; i < CYL_X.length; i++) {
    for (const intake of [true, false]) {
      const group = new THREE.Group();
      group.position.set(CYL_X[i], VALVE_BASE_Y, intake ? -0.16 : 0.16);
      group.add(
        createCylinderMesh(0.095, 0.075, 0.045, mats.steel, {
          position: [0, -0.075, 0],
          radialSegments: 14,
        }),
      );
      group.add(
        createCylinderMesh(0.028, 0.028, 0.6, mats.steel, {
          position: [0, 0.28, 0],
          radialSegments: 10,
        }),
      );
      group.add(
        createCylinderMesh(0.055, 0.055, 0.05, mats.chrome, {
          position: [0, 0.58, 0],
          radialSegments: 10,
        }),
      );
      engineGroup.add(group);
      valves.push({ group, cylinder: i, intake });
    }
  }

  /* ============================ 吸気系 ============================ */

  // エア・クリーナ（剖面：半透明カン + プリーツのエレメント）
  const cleaner = new THREE.Group();
  cleaner.name = 'air-cleaner';
  engineGroup.add(cleaner);
  const elementMat = stdMat(0xd7c49a, { metalness: 0, roughness: 0.95, flatShading: true });
  const cleanerShell = createCylinderMesh(0.62, 0.62, 0.5, mats.cutaway, {
    position: [-3.15, 2.7, 0.15],
    radialSegments: 26,
    openEnded: true,
  });
  cleaner.add(cleanerShell);
  const element = createCylinderMesh(0.45, 0.45, 0.34, elementMat, {
    position: [-3.15, 2.7, 0.15],
    radialSegments: 14,
  });
  setPartId(element, 'element');
  cleaner.add(element);
  const cleanerLid = new THREE.Group();
  cleanerLid.position.set(-3.15, 2.97, 0.15);
  cleanerLid.add(createCylinderMesh(0.66, 0.66, 0.09, mats.steelDark, { radialSegments: 26 }));
  cleanerLid.add(
    createCylinderMesh(0.07, 0.07, 0.08, mats.chrome, { position: [0, 0.08, 0], radialSegments: 8 }),
  );
  setPartId(cleanerLid, 'air-cleaner');
  cleaner.add(cleanerLid);
  const cleanerBase = createCylinderMesh(0.66, 0.66, 0.08, mats.steelDark, {
    position: [-3.15, 2.43, 0.15],
    radialSegments: 26,
  });
  setPartId(cleanerBase, 'air-cleaner');
  cleaner.add(cleanerBase);
  // 吸入口のダクト（左）
  cleaner.add(
    createCylinderMesh(0.13, 0.13, 0.6, mats.plastic, {
      position: [-3.9, 2.72, 0.15],
      rotation: [0, 0, Math.PI / 2],
      radialSegments: 14,
    }),
  );

  // エア・クリーナ → スロットル のダクト
  engineGroup.add(
    createTubeMesh(
      [
        [-2.86, 2.78, 0.06],
        [-2.68, 2.9, -0.22],
        [-2.5, 2.95, -0.45],
        [-2.33, 2.95, -0.54],
      ],
      0.12,
      mats.plastic,
      { tubularSegments: 24, radialSegments: 12 },
    ),
  );

  // スロットル・バルブ（バタフライ板が開度に応じて回る）
  const throttleGroup = new THREE.Group();
  throttleGroup.name = 'throttle';
  throttleGroup.position.set(-2.1, 2.95, -0.55);
  engineGroup.add(throttleGroup);

  const throttlePivot = new THREE.Group();
  throttleGroup.add(throttlePivot);
  const throttlePlate = createCylinderMesh(0.26, 0.26, 0.035, mats.chrome, {
    rotation: [0, 0, Math.PI / 2],
    radialSegments: 26,
  });
  setPartId(throttlePlate, 'throttle');
  throttlePivot.add(throttlePlate);
  const throttleShaft = createCylinderMesh(0.04, 0.04, 0.78, mats.steelDark, { radialSegments: 10 });
  setPartId(throttleShaft, 'throttle');
  throttlePivot.add(throttleShaft);
  const throttleLever = createBoxMesh([0.26, 0.055, 0.07], crankMarkMat, {
    position: [0.1, 0.44, 0],
  });
  setPartId(throttleLever, 'throttle');
  throttlePivot.add(throttleLever);

  for (const dx of [-0.24, 0.24]) {
    const flange = createCylinderMesh(0.34, 0.34, 0.06, mats.steelDark, {
      position: [dx, 0, 0],
      rotation: [0, 0, Math.PI / 2],
      radialSegments: 24,
    });
    setPartId(flange, 'throttle');
    throttleGroup.add(flange);
  }
  // 半透明のボア（中が見える）
  throttleGroup.add(
    createCylinderMesh(0.3, 0.3, 0.42, mats.cutaway, {
      rotation: [0, 0, Math.PI / 2],
      radialSegments: 24,
      openEnded: true,
    }),
  );

  // インテーク・マニホールド（プレナム + 4 本のランナー）
  const intakeManifold = new THREE.Group();
  intakeManifold.name = 'intake-manifold';
  engineGroup.add(intakeManifold);
  const plenum = createCylinderMesh(0.15, 0.15, 3.7, mats.aluminum, {
    position: [0, 2.95, -0.55],
    rotation: [0, 0, Math.PI / 2],
    radialSegments: 18,
  });
  setPartId(plenum, 'intake-manifold');
  intakeManifold.add(plenum);
  for (const x of CYL_X) {
    const runner = createTubeMesh(
      [
        [x, 2.95, -0.55],
        [x, 2.74, -0.5],
        [x, 2.52, -0.34],
        [x, 2.42, -0.22],
      ],
      0.085,
      mats.aluminum,
      { tubularSegments: 18, radialSegments: 10 },
    );
    setPartId(runner, 'intake-manifold');
    intakeManifold.add(runner);
  }

  /* ============================ 排気系 ============================ */

  // 排気マニホールド（コレクタ + 4 本のランナー）
  const exhaustManifold = new THREE.Group();
  exhaustManifold.name = 'exhaust-manifold';
  engineGroup.add(exhaustManifold);
  const collector = createCylinderMesh(0.11, 0.11, 3.15, mats.castIron, {
    position: [0.225, 2.52, 0.72],
    rotation: [0, 0, Math.PI / 2],
    radialSegments: 16,
  });
  setPartId(collector, 'exhaust-manifold');
  exhaustManifold.add(collector);
  for (const x of CYL_X) {
    const runner = createTubeMesh(
      [
        [x, 2.42, 0.28],
        [x, 2.46, 0.5],
        [x, 2.52, 0.72],
      ],
      0.075,
      mats.castIron,
      { tubularSegments: 14, radialSegments: 10 },
    );
    setPartId(runner, 'exhaust-manifold');
    exhaustManifold.add(runner);
  }

  // 排気管（コレクタ → マフラ入口）
  engineGroup.add(
    createTubeMesh(
      [
        [1.78, 2.5, 0.72],
        [2.05, 1.95, 0.62],
        [2.2, 1.15, 0.42],
        [2.45, 0.78, 0.26],
        [MUFFLER.x0, MUFFLER.y, MUFFLER.z],
      ],
      0.105,
      mats.castIron,
      { tubularSegments: 40, radialSegments: 12 },
    ),
  );

  // マフラ（剖面：半透明シェル + 隔壁 3 枚 + 内部パイプ 2 本）
  const mufflerGroup = new THREE.Group();
  mufflerGroup.name = 'muffler';
  engineGroup.add(mufflerGroup);
  const baffleMat = stdMat(0x7c8794, { metalness: 0.8, roughness: 0.4, side: THREE.DoubleSide });
  const mufflerLength = MUFFLER.x1 - MUFFLER.x0;
  const mufflerCenterX = (MUFFLER.x0 + MUFFLER.x1) / 2;

  // 中央の隔壁を先に追加（followPart のアンカーがマフラ中央になる）
  for (const bx of [3.7, 3.3, 4.1]) {
    const baffle = new THREE.Mesh(new THREE.RingGeometry(0.085, 0.345, 26), baffleMat);
    baffle.position.set(bx, MUFFLER.y, MUFFLER.z);
    baffle.rotation.y = Math.PI / 2;
    setPartId(baffle, 'muffler');
    mufflerGroup.add(baffle);
  }
  for (const [x0, x1] of [
    [MUFFLER.x0, 3.55],
    [3.85, MUFFLER.x1],
  ]) {
    const innerPipe = createCylinderMesh(0.07, 0.07, x1 - x0, mats.steel, {
      position: [(x0 + x1) / 2, MUFFLER.y, MUFFLER.z],
      rotation: [0, 0, Math.PI / 2],
      radialSegments: 14,
    });
    setPartId(innerPipe, 'muffler');
    mufflerGroup.add(innerPipe);
  }
  // 半透明シェル + 両端の縁
  mufflerGroup.add(
    createCylinderMesh(MUFFLER.r, MUFFLER.r, mufflerLength, mats.cutaway, {
      position: [mufflerCenterX, MUFFLER.y, MUFFLER.z],
      rotation: [0, 0, Math.PI / 2],
      radialSegments: 26,
      openEnded: true,
    }),
  );
  for (const ex of [MUFFLER.x0, MUFFLER.x1]) {
    const rim = createTorusMesh(MUFFLER.r, 0.03, mats.steelDark, {
      position: [ex, MUFFLER.y, MUFFLER.z],
      rotation: [0, Math.PI / 2, 0],
      radialSegments: 8,
      tubularSegments: 24,
    });
    setPartId(rim, 'muffler');
    mufflerGroup.add(rim);
  }
  // マフラ受け（床置き）
  for (const cx of [3.15, 4.25]) {
    engineGroup.add(
      createBoxMesh([0.14, 0.3, 0.56], mats.darkMetal, { position: [cx, 0.15, MUFFLER.z] }),
    );
  }

  // テールパイプ
  const tailCurve = createCurve([
    [MUFFLER.x1, MUFFLER.y, MUFFLER.z],
    [5.05, 0.62, 0.36],
    [5.55, 0.58, 0.62],
    [5.95, 0.55, 0.84],
  ]);
  engineGroup.add(
    createTubeMesh(tailCurve, 0.085, mats.castIron, { tubularSegments: 26, radialSegments: 12 }),
  );
  // 排気ガス出口（ホットスポットのアンカー）
  const exhaustTip = createTorusMesh(0.1, 0.022, mats.chrome, {
    position: [5.95, 0.55, 0.84],
    radialSegments: 8,
    tubularSegments: 20,
  });
  orientRing(exhaustTip, new THREE.Vector3(0.42, -0.03, 0.24));
  setPartId(exhaustTip, 'exhaust-gas');
  engineGroup.add(exhaustTip);

  /* ===================== 日常点検の点検ポイント ===================== */

  // オイル・レベル・ゲージ（デップスティック）
  const dipstick = new THREE.Group();
  dipstick.name = 'oil-level-gauge';
  engineGroup.add(dipstick);
  const dipHandle = createTorusMesh(0.085, 0.026, crankMarkMat, {
    position: [-1.98, 2.88, 0.45],
    rotation: [0.35, -0.45, 0.2],
    radialSegments: 8,
    tubularSegments: 20,
  });
  setPartId(dipHandle, 'oil-level-gauge');
  dipstick.add(dipHandle);
  const dipBlade = createCylinderMesh(0.026, 0.026, 0.95, mats.steel, {
    position: [-1.84, 2.38, 0.45],
    rotation: [0, 0, 0.3],
    radialSegments: 8,
  });
  setPartId(dipBlade, 'oil-level-gauge');
  dipstick.add(dipBlade);

  // リザーブ・タンク（冷却水量の確認）
  const reserveTank = new THREE.Group();
  reserveTank.name = 'reserve-tank';
  reserveTank.position.set(-2.5, 1.11, 0.35);
  engineGroup.add(reserveTank);
  const tankGlass = stdMat(0xbfd6e4, {
    metalness: 0.05,
    roughness: 0.12,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  reserveTank.add(createBoxMesh([0.44, 0.56, 0.32], tankGlass, {}));
  reserveTank.add(createBoxMesh([0.36, 0.3, 0.24], mats.coolant, { position: [0, -0.1, 0] }));
  reserveTank.add(
    createCylinderMesh(0.1, 0.1, 0.07, mats.darkMetal, { position: [0, 0.32, 0], radialSegments: 14 }),
  );
  // MIN / MAX の目安ライン
  const markMat = createGlowMaterial(0xe8eef4, 0.5);
  reserveTank.add(createBoxMesh([0.12, 0.012, 0.01], markMat, { position: [0.08, 0.1, 0.17] }));
  reserveTank.add(createBoxMesh([0.12, 0.012, 0.01], markMat, { position: [0.08, -0.06, 0.17] }));
  setPartId(reserveTank, 'reserve-tank');

  // 警告灯（ダッシュボード風の点検パネル）
  const dashGroup = new THREE.Group();
  dashGroup.name = 'warning-lamp';
  dashGroup.position.set(-2.9, 1.95, 1.5);
  dashGroup.rotation.y = 0.45;
  engineGroup.add(dashGroup);
  const dashFrame = createBoxMesh([1.24, 0.46, 0.09], mats.darkMetal, {});
  dashGroup.add(dashFrame);
  const dashHandle = createPanelTexture(512, 160, drawDashCluster);
  if (dashHandle) textures.push(dashHandle.texture);
  const dashFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.16, 0.36),
    new THREE.MeshBasicMaterial({ map: dashHandle?.texture ?? null }),
  );
  dashFace.position.set(0, 0, 0.048);
  dashGroup.add(dashFace);
  const dashPost = createCylinderMesh(0.045, 0.045, 1.7, mats.steelDark, {
    position: [0, -1.15, 0],
    radialSegments: 8,
  });
  dashGroup.add(dashPost);
  dashGroup.add(createBoxMesh([0.56, 0.06, 0.56], mats.darkMetal, { position: [0, -1.97, 0] }));
  setPartId(dashFrame, 'warning-lamp');
  setPartId(dashPost, 'warning-lamp');

  /* ================================================================ */
  /* 3. 流れの演出（吸気・排気・車庫内の滞留）                         */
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
  /* 4. アニメーション用の状態                                        */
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
    },
  };
}
