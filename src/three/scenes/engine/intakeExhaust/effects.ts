/**
 * engine-05 の流体演出：吸気粒子 / 排気粒子 / 車庫内に溜まる排気（CO 演出）。
 *
 * - 吸気：青色の粒子が エア・クリーナ → ダクト → スロットル → プレナム → シリンダ へ流れる
 * - 排気：煙色（正常 / 白 / 青 / 黒）の粒子が 排気マニホールド → マフラ → テールパイプ へ流れる
 * - 滞留：ドアを閉めたままエンジンを回すと、車庫の中に薄い煙が溜まる（coLevel で濃さが変わる）
 *
 * すべて Points なので draw call は 3 つだけ。位置は update() でバッファに書き込む。
 */
import * as THREE from 'three';

export interface FlowState {
  /** エンジンが回っているか */
  running: boolean;
  /** スロットル開度 0..1 */
  throttle: number;
  /** 'normal' | 'white' | 'blue' | 'black' */
  smoke: string;
  /** 車庫の巻き上げドアが閉まっているか */
  doorClosed: boolean;
  /** 流れの粒子を表示するか */
  showFlow: boolean;
  /** 車庫内の CO 蓄積（見た目用）0..1 */
  coLevel: number;
}

export interface FlowOptions {
  intakeCurve: THREE.CatmullRomCurve3;
  exhaustCurve: THREE.CatmullRomCurve3;
  intakeCount?: number;
  exhaustCount?: number;
  fogCount?: number;
  fogBounds?: { x: [number, number]; y: [number, number]; z: [number, number] };
}

export interface FlowEffects {
  group: THREE.Group;
  update(dt: number, elapsed: number, state: FlowState): void;
  dispose(): void;
}

interface SmokeLook {
  color: number;
  size: number;
  opacity: number;
}

// NOTE: PointsMaterial の size は「sizeAttenuation 有効時は画面上のピクセル数 ≈ size * 画面高/2 / 距離」。
// 視口の高さ 350〜500px・距離 8〜10 を想定して、点がはっきり見える大きさにしている。
const SMOKE_LOOKS: Record<string, SmokeLook> = {
  normal: { color: 0x9aa6b2, size: 0.3, opacity: 0.5 },
  white: { color: 0xe8f0f8, size: 0.46, opacity: 0.85 },
  blue: { color: 0x7fa9e8, size: 0.44, opacity: 0.8 },
  black: { color: 0x39424e, size: 0.56, opacity: 0.92 },
};

/** 柔らかい円形のスプライト（点を四角く見せないための CanvasTexture） */
function createSoftDiscTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.42, 'rgba(255,255,255,0.6)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** 決定論的な擬似乱数（同じ見た目を毎回作るため Math.random は使わない） */
function pseudoRandom(i: number, salt: number): number {
  const v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

function createPoints(
  count: number,
  material: THREE.PointsMaterial,
): { points: THREE.Points; attr: THREE.BufferAttribute } {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const attr = new THREE.BufferAttribute(positions, 3);
  geometry.setAttribute('position', attr);
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return { points, attr };
}

export function createFlowEffects(options: FlowOptions): FlowEffects {
  const intakeCount = options.intakeCount ?? 26;
  const exhaustCount = options.exhaustCount ?? 30;
  const fogCount = options.fogCount ?? 72;
  const bounds = options.fogBounds ?? { x: [-5.5, 6.5], y: [0.15, 2.7], z: [-3.8, 2.8] };

  const group = new THREE.Group();
  group.name = 'flow-effects';
  const softDisc = createSoftDiscTexture();

  /* ------------------------------ 吸気粒子 ------------------------------ */
  const intakeMat = new THREE.PointsMaterial({
    color: 0x8ad8ff,
    map: softDisc,
    size: 0.3,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const intake = createPoints(intakeCount, intakeMat);
  group.add(intake.points);

  /* ------------------------------ 排気粒子 ------------------------------ */
  const exhaustMat = new THREE.PointsMaterial({
    color: SMOKE_LOOKS.normal.color,
    map: softDisc,
    size: SMOKE_LOOKS.normal.size,
    sizeAttenuation: true,
    transparent: true,
    opacity: SMOKE_LOOKS.normal.opacity,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const exhaust = createPoints(exhaustCount, exhaustMat);
  group.add(exhaust.points);

  /* ------------------------ 車庫内に溜まる排気 ------------------------ */
  const fogMat = new THREE.PointsMaterial({
    color: 0x9aa6b2,
    map: softDisc,
    size: 0.7,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const fog = createPoints(fogCount, fogMat);
  fog.points.visible = false;
  group.add(fog.points);

  // 滞留粒子の基準座標（固定）
  const fogBase = new Float32Array(fogCount * 3);
  const fogPhase = new Float32Array(fogCount);
  const fogSpeed = new Float32Array(fogCount);
  for (let i = 0; i < fogCount; i++) {
    fogBase[i * 3] = bounds.x[0] + pseudoRandom(i, 1) * (bounds.x[1] - bounds.x[0]);
    fogBase[i * 3 + 1] = bounds.y[0];
    fogBase[i * 3 + 2] = bounds.z[0] + pseudoRandom(i, 2) * (bounds.z[1] - bounds.z[0]);
    fogPhase[i] = pseudoRandom(i, 3);
    fogSpeed[i] = 0.05 + pseudoRandom(i, 4) * 0.1;
  }
  const fogHeight = bounds.y[1] - bounds.y[0];

  const point = new THREE.Vector3();
  let intakeTravel = 0;
  let exhaustTravel = 0;
  let lastSmoke = '';

  const look = { color: new THREE.Color(SMOKE_LOOKS.normal.color) };

  return {
    group,

    update(dt, elapsed, state) {
      const { running, throttle, showFlow, coLevel } = state;
      const smokeKey = state.smoke in SMOKE_LOOKS ? state.smoke : 'normal';
      const smokeLook = SMOKE_LOOKS[smokeKey];

      /* 煙色（変わったときだけ反映） */
      if (smokeKey !== lastSmoke) {
        lastSmoke = smokeKey;
        exhaustMat.color.setHex(smokeLook.color);
        exhaustMat.size = smokeLook.size;
        look.color.setHex(smokeLook.color);
      }

      const flowOn = running && showFlow;

      /* ----------------------------- 吸気 ----------------------------- */
      intake.points.visible = flowOn;
      if (flowOn) {
        const speed = 0.1 + 0.55 * throttle;
        intakeTravel = (intakeTravel + dt * speed) % 1;
        intakeMat.opacity = 0.55 + 0.45 * throttle;
        for (let i = 0; i < intakeCount; i++) {
          const t = (intakeTravel + i / intakeCount) % 1;
          options.intakeCurve.getPointAt(t, point);
          intake.attr.setXYZ(i, point.x, point.y, point.z);
        }
        intake.attr.needsUpdate = true;
      }

      /* ----------------------------- 排気 ----------------------------- */
      exhaust.points.visible = flowOn;
      if (flowOn) {
        const speed = 0.09 + 0.5 * throttle;
        exhaustTravel = (exhaustTravel + dt * speed) % 1;
        exhaustMat.opacity = smokeLook.opacity * (0.55 + 0.45 * throttle);
        for (let i = 0; i < exhaustCount; i++) {
          const t = (exhaustTravel + i / exhaustCount) % 1;
          options.exhaustCurve.getPointAt(t, point);
          const out = Math.max(0, t - 0.9) * 10; // 出口で広がる
          const spread = 0.03 + t * 0.05 + out * 0.28;
          const wobble = 0.5 + 0.5 * Math.sin(elapsed * 3 + i * 2.1);
          exhaust.attr.setXYZ(
            i,
            point.x + Math.sin(i * 3.1 + elapsed * 1.7) * spread,
            point.y + (out > 0 ? out * 0.35 * wobble : 0) + Math.cos(i * 2.3 + elapsed * 1.3) * spread * 0.5,
            point.z + Math.cos(i * 2.7 + elapsed * 1.9) * spread,
          );
        }
        exhaust.attr.needsUpdate = true;
      }

      /* ------------------------- 車庫内の滞留 ------------------------- */
      const fogVisible = coLevel > 0.012;
      fog.points.visible = fogVisible;
      if (fogVisible) {
        fogMat.opacity = Math.min(0.62, coLevel * 0.6);
        fogMat.color.copy(look.color);
        fogMat.size = 0.55 + coLevel * 0.55;
        for (let i = 0; i < fogCount; i++) {
          const t = (fogPhase[i] + elapsed * fogSpeed[i]) % 1;
          fog.attr.setXYZ(
            i,
            fogBase[i * 3] + Math.sin(elapsed * 0.24 + i * 1.31) * 0.55,
            bounds.y[0] + t * fogHeight,
            fogBase[i * 3 + 2] + Math.cos(elapsed * 0.2 + i * 0.87) * 0.55,
          );
        }
        fog.attr.needsUpdate = true;
      }
    },

    dispose() {
      intake.points.geometry.dispose();
      exhaust.points.geometry.dispose();
      fog.points.geometry.dispose();
      intakeMat.dispose();
      exhaustMat.dispose();
      fogMat.dispose();
      softDisc?.dispose();
      group.clear();
    },
  };
}
