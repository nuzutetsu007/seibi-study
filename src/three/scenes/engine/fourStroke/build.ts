/**
 * engine-01 4サイクル・エンジンの基本 — 低ポリ単気筒カットアウェイモデルとアニメーション。
 * すべて手続き型ジオメトリ（外部素材なし）。運動学は core/kinematics の純関数に従う。
 */
import * as THREE from 'three';
import {
  createMaterials,
  disposeMaterials,
  forEachMaterial,
  PALETTE,
} from '../../../core/materials';
import {
  clamp,
  normalizeCrankAngle,
  pistonOffset,
  strokeOf,
  valveStateOf,
  type StrokeKind,
} from '../../../core/kinematics';
import {
  createBoxMesh,
  createCurve,
  createParticlePoints,
  createSphereMesh,
  disposeObject,
} from '../../../core/parts';
import { loadScultaModel } from '../../../kit';
import type { SceneBuildContext, SceneInstance, SceneParams } from '../../../core/types';
import { CARD_FONT, createLabelCard, placeHudCard, roundRectPath } from './label';

const DEG = Math.PI / 180;

const CRANK_RADIUS = 0.45;
const ROD_LENGTH = 1.55;
const BORE_R = 0.5;
const LINER_OUTER = 0.55;
const PISTON_R = 0.47;
const PISTON_H = 0.5;
const CROWN_OFFSET = 0.37; // ピストン頂部（ピン中心から上）
const CYL_TOP = 2.47; // 燃焼室屋根（シリンダ・ヘッド底面）
const CYL_BOTTOM = 0.96;
const VALVE_X = 0.28;
const VALVE_LIFT = 0.16;
const VALVE_SEAT_Y = CYL_TOP;
const VALVE_STEM_TOP = 0.82; // バルブグループ原点（シート面）から上
const CAM_BASE_R = 0.12;
const CAM_NOSE_R = CAM_BASE_R + VALVE_LIFT;
const CAM_Y = VALVE_SEAT_Y + VALVE_STEM_TOP + CAM_BASE_R; // 3.41
const VALVE_SPRING_LEN = 0.32;
const VALVE_SPRING_BOTTOM = 2.9;
const CAM_PHASE_INTAKE_DEG = 135;
const CAM_PHASE_EXHAUST_DEG = 225;

const INTAKE_COUNT = 34;
const EXHAUST_COUNT = 28;
const SPRAY_COUNT = 40;

const STROKE_SHORT_ZH: Record<StrokeKind, string> = {
  intake: '进气',
  compression: '压缩',
  power: '膨胀',
  exhaust: '排气',
};

const STROKE_COLOR: Record<StrokeKind, string> = {
  intake: '#72ccff',
  compression: '#ffc46b',
  power: '#ff7a45',
  exhaust: '#a6adb8',
};

/** 短い矩形パルス（0..1） */
function pulseWindow(deg: number, start: number, duration: number): number {
  if (deg < start || deg > start + duration) return 0;
  const t = (deg - start) / duration;
  const s = Math.sin(Math.PI * t);
  return s * s;
}

function drawStatusCard(
  card: ReturnType<typeof createLabelCard>,
  deg: number,
  intakeOpen: boolean,
  exhaustOpen: boolean,
  fuelMode: string,
): void {
  const stroke = strokeOf(deg);
  const col = STROKE_COLOR[stroke];
  const ja = { intake: '吸気', compression: '圧縮', power: '膨張', exhaust: '排気' }[stroke];
  const turns = deg / 360;
  const gasoline = fuelMode !== 'diesel';
  card.draw((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    roundRectPath(ctx, 6, 6, w - 12, h - 12, 24);
    ctx.fillStyle = 'rgba(9, 14, 21, 0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(88, 196, 220, 0.55)';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#58c4dc';
    ctx.font = `600 24px ${CARD_FONT}`;
    ctx.fillText('4サイクル・エンジン', 30, 48);

    // 燃料方式バッジ
    ctx.font = `600 19px ${CARD_FONT}`;
    ctx.textAlign = 'right';
    ctx.fillStyle = gasoline ? '#ffd27a' : '#ff9b6b';
    ctx.fillText(gasoline ? 'ガソリン：火花点火' : 'ジーゼル：圧縮着火', w - 28, 48);

    // 現在の行程
    ctx.textAlign = 'left';
    ctx.fillStyle = col;
    ctx.font = `700 68px ${CARD_FONT}`;
    ctx.fillText(ja, 30, 130);
    ctx.fillStyle = '#e8eef5';
    ctx.font = `500 28px ${CARD_FONT}`;
    ctx.fillText(`${STROKE_SHORT_ZH[stroke]}行程`, 210, 124);

    // バルブ開閉
    const drawValve = (label: string, open: boolean, x: number, openColor: string) => {
      roundRectPath(ctx, x, 160, 280, 54, 14);
      ctx.fillStyle = open ? 'rgba(20, 48, 34, 0.95)' : 'rgba(28, 36, 48, 0.95)';
      ctx.fill();
      ctx.strokeStyle = open ? openColor : 'rgba(120, 132, 148, 0.6)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = open ? openColor : '#93a0b0';
      ctx.font = `600 24px ${CARD_FONT}`;
      ctx.fillText(`${label}  ${open ? '開' : '閉'}`, x + 22, 195);
    };
    drawValve('吸気弁', intakeOpen, 30, '#7ee0a0');
    drawValve('排気弁', exhaustOpen, 330, '#ff9b6b');

    // 回転数
    ctx.fillStyle = '#dfe7f0';
    ctx.font = `600 26px ${CARD_FONT}`;
    ctx.fillText(`クランク ${turns.toFixed(1)} 回転 / 2回転`, 30, 254);
    ctx.fillStyle = '#8b98a8';
    ctx.font = `500 18px ${CARD_FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText('720° で 1 サイクル', w - 30, 254);

    // 4 行程バー + 現在位置マーカー
    const barX = 30;
    const barY = 280;
    const barW = w - 60;
    const barH = 26;
    const segW = (barW - 12) / 4;
    const fills = ['#1c3446', '#3b3524', '#442418', '#2c323a'];
    ctx.textAlign = 'center';
    for (let i = 0; i < 4; i++) {
      const x = barX + i * (segW + 4);
      roundRectPath(ctx, x, barY, segW, barH, 8);
      const active = Math.floor(deg / 180) === i && deg < 720;
      ctx.fillStyle = active ? col : fills[i];
      ctx.fill();
      if (active) {
        ctx.fillStyle = 'rgba(10, 14, 20, 0.85)';
      } else {
        ctx.fillStyle = '#7b8898';
      }
      ctx.font = `600 17px ${CARD_FONT}`;
      ctx.fillText(['吸気', '圧縮', '膨張', '排気'][i], x + segW / 2, barY + 45);
    }
    const markerX = barX + (deg / 720) * barW;
    ctx.beginPath();
    ctx.moveTo(markerX, barY - 8);
    ctx.lineTo(markerX, barY + barH + 8);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.stroke();
  });
}

export async function buildFourStroke(ctx: SceneBuildContext): Promise<SceneInstance> {
  const mats = createMaterials();
  // 高亮でエンジンが材質を複製した場合に備え、明示的に破棄する追加マテリアル
  const extraMaterials: THREE.Material[] = [];

  // 冷却水ジャケット用に半透明化（このシーン専用の MaterialSet）
  mats.coolant.transparent = true;
  mats.coolant.opacity = 0.4;
  mats.coolant.depthWrite = false;
  mats.coolant.side = THREE.DoubleSide;

  const gasMat = new THREE.MeshStandardMaterial({
    color: PALETTE.intakeAir,
    metalness: 0,
    roughness: 0.45,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  extraMaterials.push(gasMat);

  /* ------------------------------ Sculta モデル ------------------------------ */
  const model = await loadScultaModel('engine-01', {
    mats,
    rootName: 'engine-01-root',
    materials: { gas_combustion: gasMat },
    bindings: {
      cylinder: 'cylinder',
      piston: { partId: 'piston', pivot: [0, 0, 0] },
      conrod: { partId: 'conrod', pivot: [0, 0, 0] },
      crankshaft: { partId: 'crankshaft', pivot: [0, 0, 0] },
      intake_valve: { partId: 'intake-valve', pivot: [-VALVE_X, VALVE_SEAT_Y, 0] },
      exhaust_valve: { partId: 'exhaust-valve', pivot: [VALVE_X, VALVE_SEAT_Y, 0] },
      intake_spring: {
        pivot: [-VALVE_X, VALVE_SPRING_BOTTOM + VALVE_SPRING_LEN / 2, 0],
        noPartId: true,
      },
      exhaust_spring: {
        pivot: [VALVE_X, VALVE_SPRING_BOTTOM + VALVE_SPRING_LEN / 2, 0],
        noPartId: true,
      },
      intake_camshaft: { pivot: [-VALVE_X, CAM_Y, 0], noPartId: true },
      exhaust_camshaft: { pivot: [VALVE_X, CAM_Y, 0], noPartId: true },
      spark_plug: 'spark-plug',
      injector: 'injector',
      combustion_chamber: { partId: 'combustion-chamber', pivot: [0, 0, 0], noPick: true },
    },
    hotspots: ctx.hotspots,
  });
  const root = model.root;

  const crankGroup = model.find('crankshaft');
  const pistonGroup = model.find('piston');
  const rodGroup = model.find('conrod');
  const intakeValve = model.find('intake_valve');
  const exhaustValve = model.find('exhaust_valve');
  const intakeSpring = model.find('intake_spring');
  const exhaustSpring = model.find('exhaust_spring');
  const intakeCamshaft = model.find('intake_camshaft');
  const exhaustCamshaft = model.find('exhaust_camshaft');
  intakeCamshaft.userData.camPhase = CAM_PHASE_INTAKE_DEG * DEG;
  exhaustCamshaft.userData.camPhase = CAM_PHASE_EXHAUST_DEG * DEG;

  const gasMesh = model.find('combustion_chamber');
  const gasMaterial = (fn: (mat: THREE.Material) => void): void => {
    gasMesh.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) forEachMaterial(mesh, fn);
    });
  };

  /* ------------------------------ 燃焼グロー + ライト（エフェクト、three.js 側） ------------------------------ */
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xffb04d,
    emissive: new THREE.Color(0xff8a3c),
    emissiveIntensity: 2.2,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const glowMesh = createSphereMesh(0.32, glowMat, { segments: 16 });
  glowMesh.userData.noPick = true;
  glowMesh.renderOrder = 4;
  root.add(glowMesh);

  const chamberLight = new THREE.PointLight(0xffb060, 0, 3.2, 2);
  chamberLight.position.set(0, 2.32, 0.12);
  root.add(chamberLight);

  /* ------------------------------ 火花（ガソリン） ------------------------------ */
  const sparkMat = new THREE.MeshStandardMaterial({
    color: PALETTE.spark,
    emissive: new THREE.Color(PALETTE.spark),
    emissiveIntensity: 3,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sparkGroup = new THREE.Group();
  sparkGroup.position.set(0, 2.37, 0.15);
  sparkGroup.add(createSphereMesh(0.06, sparkMat, { segments: 10 }));
  for (let i = 0; i < 4; i++) {
    const ray = createBoxMesh([0.3, 0.016, 0.016], sparkMat, { rotation: [0, 0, i * (Math.PI / 4)] });
    ray.userData.noPick = true;
    sparkGroup.add(ray);
  }
  sparkGroup.userData.noPick = true;
  root.add(sparkGroup);

  /* ------------------------------ 粒子（吸気 / 排気 / 噴霧） ------------------------------ */
  const intakeCurve = createCurve([
    [-1.3, 2.85, 0],
    [-0.95, 2.8, 0],
    [-0.65, 2.72, 0],
    [-0.4, 2.58, 0],
    [-0.28, 2.42, 0],
    [-0.2, 2.18, 0],
    [-0.04, 1.86, 0],
  ]);
  const exhaustCurve = createCurve([
    [0.04, 1.86, 0],
    [0.2, 2.18, 0],
    [0.28, 2.42, 0],
    [0.4, 2.58, 0],
    [0.65, 2.72, 0],
    [0.95, 2.8, 0],
    [1.3, 2.92, 0],
  ]);

  const intakePoints = createParticlePoints(INTAKE_COUNT, PALETTE.intakeAir, 0.06, {
    opacity: 0.85,
    transparent: true,
  });
  intakePoints.userData.noPick = true;
  root.add(intakePoints);
  const intakePos = intakePoints.geometry.getAttribute('position') as THREE.BufferAttribute;
  const intakeMat = intakePoints.material as THREE.PointsMaterial;

  const exhaustPoints = createParticlePoints(EXHAUST_COUNT, 0xaeb5bf, 0.08, {
    opacity: 0.55,
    transparent: true,
  });
  exhaustPoints.userData.noPick = true;
  root.add(exhaustPoints);
  const exhaustPos = exhaustPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
  const exhaustMat = exhaustPoints.material as THREE.PointsMaterial;

  const sprayPoints = createParticlePoints(SPRAY_COUNT, 0xffd56b, 0.075, {
    opacity: 0.9,
    transparent: true,
  });
  sprayPoints.userData.noPick = true;
  sprayPoints.visible = false;
  sprayPoints.renderOrder = 5;
  root.add(sprayPoints);
  const sprayPos = sprayPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
  const sprayMat = sprayPoints.material as THREE.PointsMaterial;
  sprayMat.depthTest = false; // 燃焼室内の霧を見やすく（背景のピストンに隠れない）

  /* ------------------------------ 状態牌（カメラ固定 HUD） ------------------------------ */
  const card = createLabelCard(640, 360, 1, 1);
  root.add(card.mesh);

  /* ------------------------------ 色テンポラリ ------------------------------ */
  const colIntake = new THREE.Color(PALETTE.intakeAir);
  const colCompCool = new THREE.Color(0x7bc4e8);
  const colCompHot = new THREE.Color(0xffb866);
  const colPowerHot = new THREE.Color(0xffc35a);
  const colPowerCool = new THREE.Color(0x8a6a58);
  const colExhaust = new THREE.Color(PALETTE.exhaust);
  const tmpColor = new THREE.Color();
  const tmpVec = new THREE.Vector3();

  /* ------------------------------ アニメーション状態 ------------------------------ */
  let internalDeg = normalizeCrankAngle(0);
  let lastSliderDeg = NaN;
  let lastSignature = '';
  let lastFuelMode = '';

  function update(dt: number, _elapsed: number, params: SceneParams): void {
    const paramDeg = Number(params.crankAngleDeg ?? 0);
    const autoPlay = params.autoPlay === true;
    const autoSpeed = clamp(Number(params.autoSpeed ?? 1), 0.25, 3);
    const fuelMode = params.fuelMode === 'diesel' ? 'diesel' : 'gasoline';
    const gasoline = fuelMode === 'gasoline';

    // 内部位相：自動再生中は時間で進め、スライダー/ステップ変更時はその値に同期
    if (!autoPlay) {
      internalDeg = normalizeCrankAngle(Number.isFinite(paramDeg) ? paramDeg : 0);
    } else if (!Number.isFinite(lastSliderDeg) || paramDeg !== lastSliderDeg) {
      internalDeg = normalizeCrankAngle(Number.isFinite(paramDeg) ? paramDeg : 0);
    } else {
      internalDeg = normalizeCrankAngle(internalDeg + dt * (720 / 8) * autoSpeed);
    }
    lastSliderDeg = paramDeg;

    const deg = internalDeg;
    const rad = deg * DEG;
    const stroke = strokeOf(deg);
    const valve = valveStateOf(deg);
    const strokeP = (deg % 180) / 180;

    // クランク・ピストン・コンロッド（kinematics）
    const offset = pistonOffset(rad, CRANK_RADIUS, ROD_LENGTH);
    const pinX = CRANK_RADIUS * Math.sin(rad);
    const pinYc = CRANK_RADIUS * Math.cos(rad);
    crankGroup.rotation.z = -rad;
    pistonGroup.position.set(0, offset, 0);
    const dx = -pinX;
    const dy = offset - pinYc;
    rodGroup.position.set(pinX / 2, (pinYc + offset) / 2, 0);
    rodGroup.rotation.z = Math.atan2(-dx, dy);

    // バルブリフト（連続）とカム（1/2 回転）
    const intakeLift = stroke === 'intake' ? VALVE_LIFT * Math.sin(Math.PI * (deg / 180)) : 0;
    const exhaustLift = stroke === 'exhaust' ? VALVE_LIFT * Math.sin(Math.PI * ((deg - 540) / 180)) : 0;
    intakeValve.position.y = VALVE_SEAT_Y - intakeLift;
    exhaustValve.position.y = VALVE_SEAT_Y - exhaustLift;
    intakeSpring.scale.y = (VALVE_SPRING_LEN - intakeLift) / VALVE_SPRING_LEN;
    intakeSpring.position.y = VALVE_SPRING_BOTTOM + (VALVE_SPRING_LEN - intakeLift) / 2;
    exhaustSpring.scale.y = (VALVE_SPRING_LEN - exhaustLift) / VALVE_SPRING_LEN;
    exhaustSpring.position.y = VALVE_SPRING_BOTTOM + (VALVE_SPRING_LEN - exhaustLift) / 2;
    intakeCamshaft.rotation.z = rad / 2 + (intakeCamshaft.userData.camPhase as number);
    exhaustCamshaft.rotation.z = rad / 2 + (exhaustCamshaft.userData.camPhase as number);

    // 燃焼室ガス（体積・色・不透明度）
    const crownTop = offset + CROWN_OFFSET;
    const gap = Math.max(0.05, CYL_TOP - crownTop);
    gasMesh.scale.y = gap;
    gasMesh.position.y = (crownTop + CYL_TOP) / 2;

    let gasOpacity: number;
    if (stroke === 'intake') {
      tmpColor.copy(colIntake);
      gasOpacity = 0.1 + 0.1 * strokeP;
    } else if (stroke === 'compression') {
      tmpColor.lerpColors(colCompCool, colCompHot, strokeP * strokeP);
      gasOpacity = 0.14 + 0.3 * strokeP * strokeP;
    } else if (stroke === 'power') {
      const glow = Math.pow(1 - strokeP, 1.5);
      tmpColor.lerpColors(colPowerCool, colPowerHot, glow);
      gasOpacity = 0.18 + 0.44 * glow;
    } else {
      tmpColor.lerpColors(colPowerCool, colExhaust, strokeP);
      gasOpacity = 0.28 * (1 - 0.45 * strokeP);
    }
    gasMaterial((mat) => {
      const std = mat as THREE.MeshStandardMaterial;
      std.color.copy(tmpColor);
      std.opacity = gasOpacity;
    });

    // 点火 / 噴霧パルス
    const sparkPulse = gasoline ? pulseWindow(deg, 356, 10) : 0;
    const injectT = !gasoline && deg >= 346 && deg <= 392 ? (deg - 346) / 46 : -1;
    const sprayOn = injectT >= 0;
    const dieselFlash = !gasoline ? pulseWindow(deg, 362, 14) : 0;
    const combustionPulse = deg >= 360 && deg < 540 ? Math.pow(1 - (deg - 360) / 180, 1.7) : 0;

    // スパーク
    sparkGroup.visible = gasoline && sparkPulse > 0.01;
    if (sparkGroup.visible) {
      const s = 0.55 + 0.75 * sparkPulse;
      sparkGroup.scale.setScalar(s);
      sparkGroup.rotation.z = deg * 0.7;
      sparkMat.opacity = Math.min(1, sparkPulse * 1.2);
    }

    // ディーゼル噴霧
    sprayPoints.visible = sprayOn;
    if (sprayOn) {
      // 噴霧は燃焼室（ピストン頂部〜ヘッド底面）の範囲に収める
      const sprayTop = Math.max(2.42, crownTop + 0.06);
      const sprayBottom = Math.max(crownTop + 0.025, sprayTop - 0.36);
      for (let i = 0; i < SPRAY_COUNT; i++) {
        const f = (i / SPRAY_COUNT + injectT * 1.9) % 1;
        const spread = Math.min(1, f * 1.15);
        const r = 0.025 + 0.42 * spread * spread;
        const ang = i * 2.39996 + 0.4;
        sprayPos.setXYZ(
          i,
          Math.cos(ang) * r * 0.95,
          sprayTop - (sprayTop - sprayBottom) * f,
          -0.06 + Math.sin(ang) * r * 0.72,
        );
      }
      sprayPos.needsUpdate = true;
      sprayMat.opacity = 0.9 * Math.min(1, Math.sin(Math.PI * injectT) * 2.4);
    }

    // 燃焼グロー + ポイントライト（短いパルス、画面全体は光らせない）
    const glowOpacity = clamp(combustionPulse * 0.62 + (sparkPulse + dieselFlash) * 0.5, 0, 0.85);
    glowMesh.visible = glowOpacity > 0.01;
    if (glowMesh.visible) {
      glowMesh.position.set(0, (crownTop + CYL_TOP) / 2, 0.02);
      glowMesh.scale.set(0.9 * (0.75 + 0.25 * gasOpacity / 0.5), Math.max(0.18, gap / 0.55), 0.9);
      glowMat.opacity = glowOpacity;
    }
    chamberLight.intensity =
      combustionPulse * (gasoline ? 4.2 : 5.6) + sparkPulse * 5 + dieselFlash * 4.2;

    // 吸気 / 排気フロー（曲軸角に連動、停止中は静止）
    const intakeFlow = intakeLift / VALVE_LIFT;
    intakePoints.visible = intakeFlow > 0.01;
    if (intakePoints.visible) {
      const phase = (deg / 180) * 1.7;
      for (let i = 0; i < INTAKE_COUNT; i++) {
        const f = (i / INTAKE_COUNT + phase) % 1;
        intakeCurve.getPointAt(f, tmpVec);
        intakePos.setXYZ(i, tmpVec.x, tmpVec.y, tmpVec.z);
      }
      intakePos.needsUpdate = true;
      intakeMat.opacity = 0.25 + 0.65 * intakeFlow;
    }
    const exhaustFlow = exhaustLift / VALVE_LIFT;
    exhaustPoints.visible = exhaustFlow > 0.01;
    if (exhaustPoints.visible) {
      const phase = ((deg - 540) / 180) * 1.6;
      for (let i = 0; i < EXHAUST_COUNT; i++) {
        const f = (i / EXHAUST_COUNT + phase) % 1;
        exhaustCurve.getPointAt(f, tmpVec);
        exhaustPos.setXYZ(i, tmpVec.x, tmpVec.y, tmpVec.z);
      }
      exhaustPos.needsUpdate = true;
      exhaustMat.opacity = 0.2 + 0.4 * exhaustFlow;
    }

    // 状態牌（値が変わった時だけ再描画）
    const turnsQ = Math.round(deg / 36);
    const signature = `${stroke}|${valve.intake ? 1 : 0}|${valve.exhaust ? 1 : 0}|${turnsQ}|${fuelMode}`;
    if (signature !== lastSignature || fuelMode !== lastFuelMode) {
      lastSignature = signature;
      lastFuelMode = fuelMode;
      drawStatusCard(card, deg, valve.intake, valve.exhaust, fuelMode);
    }
    // HUD 状态牌：画布左上角、标题下方固定位置（避开右上工具条与主要模型/标签）
    placeHudCard(card.mesh, ctx.camera, ctx.renderer, 640 / 360, {
      corner: 'top-left',
      topPx: 66,
      widthRatio: 0.34,
      minWidthPx: 140,
      maxWidthPx: 232,
    });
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
