/**
 * engine-03 润滑场景的 3D 仪表 / 标牌小工具（全部本地程序化：CanvasTexture + 低面数几何）。
 * 不使用任何外部贴图 / 字体文件；字体只用系统 sans-serif 栈。
 */
import * as THREE from 'three';
import { PALETTE, createGlowMaterial, type MaterialSet } from '../../../core/materials';
import { createBoxMesh, createCylinderMesh, createTorusMesh } from '../../../core/parts';

const SANS =
  'system-ui, "Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans JP", "Microsoft YaHei", sans-serif';

/** 本地 Canvas 贴图（无 document 的环境返回 null，仪表自动降级为纯色） */
export function makeCanvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  draw(ctx, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

function labelPlane(
  texture: THREE.Texture | null,
  width: number,
  height: number,
  fallbackColor = 0x0c131b,
): THREE.Mesh {
  const material = new THREE.MeshStandardMaterial({
    color: texture ? 0xffffff : fallbackColor,
    map: texture ?? null,
    roughness: 0.7,
    metalness: 0.05,
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
}

/* ------------------------------------------------------------------ */
/* 油圧計（丸型アナログゲージ）                                         */
/* ------------------------------------------------------------------ */

export interface PressureGauge {
  group: THREE.Group;
  textures: THREE.Texture[];
  /** value01: 0..1（針の振れ、0 = 左端 / 1 = 右端） */
  setValue(value01: number): void;
}

/** 油圧計の表盤（0–7 ×100 kPa） */
export function createPressureGauge(mats: MaterialSet, radius = 0.27): PressureGauge {
  const group = new THREE.Group();
  group.name = 'oil-pressure-gauge';
  const textures: THREE.Texture[] = [];

  const faceTex = makeCanvasTexture(512, 512, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const R = w / 2;
    const bg = ctx.createRadialGradient(cx, cy - R * 0.25, R * 0.08, cx, cy, R);
    bg.addColorStop(0, '#17222f');
    bg.addColorStop(1, '#080d13');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // 色弧形（正常域：琥珀 → 红区）
    const segs = 36;
    for (let i = 0; i < segs; i++) {
      const v0 = i / segs;
      const v1 = (i + 1) / segs;
      const a0 = ((-135 + v0 * 270) - 90) * (Math.PI / 180);
      const a1 = ((-135 + v1 * 270) - 90) * (Math.PI / 180);
      ctx.strokeStyle = v0 > 0.82 ? '#ff5545' : '#f5a524';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.84, a0, a1);
      ctx.stroke();
    }

    // 刻度
    for (let i = 0; i <= 28; i++) {
      const v = i / 28;
      const a = ((-135 + v * 270) * Math.PI) / 180;
      const major = i % 4 === 0;
      const r0 = R * (major ? 0.66 : 0.72);
      const r1 = R * 0.9;
      ctx.beginPath();
      ctx.moveTo(cx + Math.sin(a) * r0, cy - Math.cos(a) * r0);
      ctx.lineTo(cx + Math.sin(a) * r1, cy - Math.cos(a) * r1);
      ctx.lineWidth = major ? 8 : 3;
      ctx.strokeStyle = v > 0.82 ? '#ff8a7a' : '#dce7f3';
      ctx.stroke();
    }

    // 数字 0..7
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold 46px ${SANS}`;
    for (let k = 0; k <= 7; k++) {
      const v = k / 7;
      const a = ((-135 + v * 270) * Math.PI) / 180;
      ctx.fillStyle = v > 0.82 ? '#ff8a7a' : '#dce7f3';
      ctx.fillText(String(k), cx + Math.sin(a) * R * 0.5, cy - Math.cos(a) * R * 0.5);
    }

    ctx.fillStyle = '#f5a524';
    ctx.font = `bold 62px ${SANS}`;
    ctx.fillText('油圧', cx, cy + R * 0.36);
    ctx.fillStyle = '#9fb4c8';
    ctx.font = `bold 28px ${SANS}`;
    ctx.fillText('×100 kPa', cx, cy + R * 0.58);
  });
  if (faceTex) textures.push(faceTex);

  // 外壳
  const body = createCylinderMesh(radius, radius, 0.09, mats.steelDark, {
    rotation: [Math.PI / 2, 0, 0],
    radialSegments: 32,
  });
  group.add(body);
  group.add(createTorusMesh(radius * 0.96, radius * 0.065, mats.chrome, { position: [0, 0, 0.045] }));

  // 表盤
  const faceMat = new THREE.MeshStandardMaterial({
    color: faceTex ? 0xffffff : 0x101a24,
    map: faceTex ?? null,
    roughness: 0.5,
    metalness: 0.1,
  });
  const face = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.92, 40), faceMat);
  face.position.z = 0.047;
  group.add(face);

  // 針（根元を原点に移動した箱 → pivot 回転）
  const needleGeo = new THREE.BoxGeometry(radius * 0.075, radius * 0.76, 0.012);
  needleGeo.translate(0, radius * 0.26, 0);
  const needle = new THREE.Mesh(needleGeo, createGlowMaterial(0xff6a4d, 0.55));
  const pivot = new THREE.Group();
  pivot.position.z = 0.072;
  pivot.add(needle);
  group.add(pivot);
  group.add(
    createCylinderMesh(radius * 0.09, radius * 0.09, 0.05, mats.chrome, {
      rotation: [Math.PI / 2, 0, 0],
      position: [0, 0, 0.072],
      radialSegments: 16,
    }),
  );

  return {
    group,
    textures,
    setValue(value01: number) {
      const v = value01 < 0 ? 0 : value01 > 1 ? 1 : value01;
      // 0 → 左下（-135°）、1 → 右下（+135°）
      pivot.rotation.z = (0.75 - v * 1.5) * Math.PI;
    },
  };
}

/* ------------------------------------------------------------------ */
/* 油圧警告灯                                                          */
/* ------------------------------------------------------------------ */

export interface WarningLamp {
  group: THREE.Group;
  textures: THREE.Texture[];
  setState(on: boolean, pulse: number): void;
}

export function createWarningLamp(mats: MaterialSet, radius = 0.15): WarningLamp {
  const group = new THREE.Group();
  group.name = 'oil-warning-lamp';
  const textures: THREE.Texture[] = [];

  const lensTex = makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#ff3b2f';
    ctx.fillRect(0, 0, w, h);
    // 油滴アイコン
    ctx.fillStyle = '#ffe7e2';
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.1);
    ctx.bezierCurveTo(w * 0.66, h * 0.3, w * 0.7, h * 0.44, w * 0.5, h * 0.54);
    ctx.bezierCurveTo(w * 0.3, h * 0.44, w * 0.34, h * 0.3, w * 0.5, h * 0.1);
    ctx.fill();
    ctx.font = `bold 70px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('油圧', w * 0.5, h * 0.74);
    ctx.strokeStyle = '#ffd9d2';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.5, w * 0.43, 0, Math.PI * 2);
    ctx.stroke();
  });
  if (lensTex) textures.push(lensTex);

  group.add(
    createCylinderMesh(radius * 1.22, radius * 1.22, 0.08, mats.steelDark, {
      rotation: [Math.PI / 2, 0, 0],
      radialSegments: 28,
    }),
  );
  group.add(
    createTorusMesh(radius * 1.16, radius * 0.1, mats.chrome, { position: [0, 0, 0.045] }),
  );

  const lensMat = new THREE.MeshBasicMaterial({
    color: 0x4a3a38,
    map: lensTex ?? null,
    toneMapped: false,
  });
  const lens = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.95, 32), lensMat);
  lens.name = 'warning-lens';
  lens.position.z = 0.047;
  group.add(lens);

  const glowMat = createGlowMaterial(PALETTE.warning, 0.6, { opacity: 0, transparent: true });
  glowMat.blending = THREE.AdditiveBlending;
  const glow = new THREE.Mesh(new THREE.CircleGeometry(radius * 1.12, 32), glowMat);
  glow.name = 'warning-glow';
  glow.position.z = 0.054;
  glow.visible = false;
  group.add(glow);

  return {
    group,
    textures,
    setState(on: boolean, pulse: number) {
      // 高亮時にエンジンが材質をクローンするので、毎回 mesh.material 側を参照する
      const mat = lens.material as THREE.MeshBasicMaterial;
      if (mat && mat.color) mat.color.setHex(on ? 0xffffff : 0x4a3a38);
      glow.visible = on;
      if (!on) return;
      const gm = glow.material as THREE.MeshStandardMaterial;
      if (gm) {
        gm.opacity = 0.22 + 0.4 * pulse;
        gm.emissiveIntensity = 0.9 + 1.1 * pulse;
      }
    },
  };
}

/* ------------------------------------------------------------------ */
/* オイルの 5 つの働き プレート                                         */
/* ------------------------------------------------------------------ */

export interface RolePlaque {
  group: THREE.Group;
  textures: THREE.Texture[];
}

const ROLE_ROWS: { role: string; note: string }[] = [
  { role: '潤滑', note: '摩擦を減らす' },
  { role: '冷却', note: '熱を運んで冷やす' },
  { role: '密封', note: 'すき間をふさぐ' },
  { role: '洗浄', note: '汚れを洗い流す' },
  { role: '防錆', note: '金属の腐食を防ぐ' },
];

export function createRolePlaque(mats: MaterialSet, width = 0.64, height = 0.68): RolePlaque {
  const group = new THREE.Group();
  group.name = 'oil-roles-plaque';
  const textures: THREE.Texture[] = [];

  const tex = makeCanvasTexture(512, 544, (ctx, w, h) => {
    ctx.fillStyle = '#0b131c';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#f5a524';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f5a524';
    ctx.font = `bold 48px ${SANS}`;
    ctx.fillText('オイルの 5つの働き', w / 2, 66);

    const top = 118;
    const rowH = 80;
    ROLE_ROWS.forEach((row, i) => {
      const y = top + i * rowH + rowH / 2;
      // 番号丸
      ctx.fillStyle = '#1d2b3a';
      ctx.beginPath();
      ctx.arc(68, y, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#58c4dc';
      ctx.font = `bold 34px ${SANS}`;
      ctx.fillText(String(i + 1), 68, y + 2);
      // 役割
      ctx.textAlign = 'left';
      ctx.fillStyle = '#e8eef5';
      ctx.font = `bold 44px ${SANS}`;
      ctx.fillText(row.role, 112, y - 2);
      ctx.fillStyle = '#9fb4c8';
      ctx.font = `26px ${SANS}`;
      ctx.fillText(row.note, 244, y);
      ctx.textAlign = 'center';
    });
  });
  if (tex) textures.push(tex);

  group.add(createBoxMesh([width + 0.05, height + 0.05, 0.05], mats.plastic, { position: [0, 0, -0.035] }));
  const plate = labelPlane(tex, width, height);
  plate.position.z = 0.0;
  group.add(plate);
  return { group, textures };
}

/* ------------------------------------------------------------------ */
/* 粘度インジケータ（ガラス管 + 目盛板）                                 */
/* ------------------------------------------------------------------ */

export interface ViscosityPanel {
  group: THREE.Group;
  textures: THREE.Texture[];
  /** v01: 1 = 高粘度（寒い・硬い） / 0 = 低粘度（熱い・柔らかい） */
  setViscosity(v01: number): void;
}

export function createViscosityPanel(mats: MaterialSet, tubeHeight = 0.8): ViscosityPanel {
  const group = new THREE.Group();
  group.name = 'viscosity-panel';
  const textures: THREE.Texture[] = [];

  const labelTex = makeCanvasTexture(200, 520, (ctx, w, h) => {
    ctx.fillStyle = '#0a1017';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#2b3a4a';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f5a524';
    ctx.font = `bold 52px ${SANS}`;
    ctx.fillText('粘度', w / 2, 62);
    ctx.fillStyle = '#9fb4c8';
    ctx.font = `bold 28px ${SANS}`;
    ctx.fillText('高（寒い）', w / 2, 132);
    ctx.fillText('低（熱い）', w / 2, h - 56);
    // 上向き矢印
    ctx.strokeStyle = '#3f5a72';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(w / 2, h * 0.4);
    ctx.lineTo(w / 2, h * 0.78);
    ctx.moveTo(w / 2 - 16, h * 0.44);
    ctx.lineTo(w / 2, h * 0.38);
    ctx.lineTo(w / 2 + 16, h * 0.44);
    ctx.stroke();
  });
  if (labelTex) textures.push(labelTex);

  // 目盛板（左）
  const label = labelPlane(labelTex, 0.3, 0.86);
  label.position.set(-0.15, 0, 0.01);
  group.add(label);

  // ガラス管（右）
  const tubeX = 0.15;
  const glass = createCylinderMesh(0.085, 0.085, tubeHeight, mats.glass, {
    position: [tubeX, 0, 0],
    radialSegments: 20,
  });
  group.add(glass);

  // オイル柱（下端基準で伸縮）
  const columnGeo = new THREE.CylinderGeometry(0.06, 0.06, 1, 16);
  columnGeo.translate(0, 0.5, 0);
  const columnMat = createGlowMaterial(PALETTE.oil, 0.55, { opacity: 0.95, transparent: true });
  const column = new THREE.Mesh(columnGeo, columnMat);
  column.position.set(tubeX, -tubeHeight / 2 + 0.03, 0);
  column.scale.y = tubeHeight - 0.08;
  group.add(column);

  // 上下の金具
  group.add(
    createCylinderMesh(0.098, 0.098, 0.045, mats.steelDark, {
      position: [tubeX, tubeHeight / 2 + 0.02, 0],
      radialSegments: 20,
    }),
  );
  group.add(
    createCylinderMesh(0.098, 0.098, 0.05, mats.steelDark, {
      position: [tubeX, -tubeHeight / 2 - 0.025, 0],
      radialSegments: 20,
    }),
  );

  const span = tubeHeight - 0.1;
  return {
    group,
    textures,
    setViscosity(v01: number) {
      const v = v01 < 0 ? 0 : v01 > 1 ? 1 : v01;
      column.scale.y = 0.06 + v * span;
    },
  };
}
