/**
 * engine-04 冷却场景的 3D 仪表 / 说明牌（全部本地程序化：CanvasTexture + 低面数几何）。
 * 不使用任何外部贴图 / 字体文件；字体只用系统 sans-serif 栈。
 */
import * as THREE from 'three';
import {
  HIGHLIGHT_COLORS,
  PALETTE,
  createGlowMaterial,
  forEachMaterial,
  type MaterialSet,
} from '../../../core/materials';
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

const HIGHLIGHT_HEXES = new Set<number>([
  HIGHLIGHT_COLORS.hover,
  HIGHLIGHT_COLORS.selected,
  HIGHLIGHT_COLORS.step,
]);

/**
 * 动态改写冷却水颜色（color + emissive）。
 * 若引擎正在高亮该网格（emissive 被改成高亮色），保留引擎的发光色，只改底色。
 */
export function paintFluid(
  mesh: THREE.Mesh,
  color: THREE.Color,
  intensity: number,
  opacity?: number,
): void {
  forEachMaterial(mesh, (material) => {
    const std = material as THREE.MeshStandardMaterial;
    if (!std.color) return;
    std.color.copy(color);
    if (std.transparent && opacity !== undefined) std.opacity = opacity;
    if (!std.emissive) return;
    if (HIGHLIGHT_HEXES.has(std.emissive.getHex())) return;
    std.emissive.copy(color);
    std.emissiveIntensity = intensity;
  });
}

/* ------------------------------------------------------------------ */
/* 水温計（丸型アナログゲージ：40–120℃）                                */
/* ------------------------------------------------------------------ */

export interface TempGauge {
  group: THREE.Group;
  textures: THREE.Texture[];
  /** tempC: 40–120℃（範囲外はクランプ） */
  setValue(tempC: number): void;
}

export function createTempGauge(mats: MaterialSet, radius = 0.29): TempGauge {
  const group = new THREE.Group();
  group.name = 'coolant-temp-gauge';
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

    // 色弧形（青 → 赤）
    const segs = 44;
    for (let i = 0; i < segs; i++) {
      const v0 = i / segs;
      const v1 = (i + 1) / segs;
      const a0 = ((-135 + v0 * 270) - 90) * (Math.PI / 180);
      const a1 = ((-135 + v1 * 270) - 90) * (Math.PI / 180);
      const r = Math.round(0x4f + (0xe2 - 0x4f) * v0);
      const g = Math.round(0xb3 + (0x4a - 0xb3) * v0);
      const b = Math.round(0xe8 + (0x3a - 0xe8) * v0);
      ctx.strokeStyle = `rgb(${r},${g},${b})`;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.84, a0, a1);
      ctx.stroke();
    }

    // 刻度（2℃ ごと、10℃ で太い）
    for (let i = 0; i <= 40; i++) {
      const v = i / 40;
      const a = ((-135 + v * 270) * Math.PI) / 180;
      const major = i % 5 === 0;
      const r0 = R * (major ? 0.66 : 0.72);
      const r1 = R * 0.9;
      ctx.beginPath();
      ctx.moveTo(cx + Math.sin(a) * r0, cy - Math.cos(a) * r0);
      ctx.lineTo(cx + Math.sin(a) * r1, cy - Math.cos(a) * r1);
      ctx.lineWidth = major ? 8 : 3;
      ctx.strokeStyle = v >= 0.75 ? '#ff8a7a' : '#dce7f3';
      ctx.stroke();
    }

    // 数字 40..120
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold 38px ${SANS}`;
    for (let k = 0; k <= 8; k++) {
      const v = k / 8;
      const a = ((-135 + v * 270) * Math.PI) / 180;
      ctx.fillStyle = v >= 0.75 ? '#ff8a7a' : '#dce7f3';
      ctx.fillText(String(40 + k * 10), cx + Math.sin(a) * R * 0.52, cy - Math.cos(a) * R * 0.52);
    }

    ctx.fillStyle = '#4fb3e8';
    ctx.font = `bold 62px ${SANS}`;
    ctx.fillText('水温', cx, cy + R * 0.36);
    ctx.fillStyle = '#9fb4c8';
    ctx.font = `bold 30px ${SANS}`;
    ctx.fillText('℃', cx, cy + R * 0.58);
  });
  if (faceTex) textures.push(faceTex);

  group.add(
    createCylinderMesh(radius, radius, 0.09, mats.steelDark, {
      rotation: [Math.PI / 2, 0, 0],
      radialSegments: 32,
    }),
  );
  group.add(createTorusMesh(radius * 0.96, radius * 0.065, mats.chrome, { position: [0, 0, 0.045] }));

  const faceMat = new THREE.MeshStandardMaterial({
    color: faceTex ? 0xffffff : 0x101a24,
    map: faceTex ?? null,
    roughness: 0.5,
    metalness: 0.1,
  });
  const face = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.92, 40), faceMat);
  face.position.z = 0.047;
  group.add(face);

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
    setValue(tempC: number) {
      const v = Math.min(1, Math.max(0, (tempC - 40) / 80));
      pivot.rotation.z = (0.75 - v * 1.5) * Math.PI;
    },
  };
}

/* ------------------------------------------------------------------ */
/* オーバーヒート警告灯                                                 */
/* ------------------------------------------------------------------ */

export interface OverheatLamp {
  group: THREE.Group;
  textures: THREE.Texture[];
  setState(on: boolean, pulse: number): void;
}

export function createOverheatLamp(mats: MaterialSet, radius = 0.15): OverheatLamp {
  const group = new THREE.Group();
  group.name = 'overheat-lamp';
  const textures: THREE.Texture[] = [];

  const lensTex = makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#ff3b2f';
    ctx.fillRect(0, 0, w, h);
    // 湯気アイコン（3 本の波線）
    ctx.strokeStyle = '#ffe7e2';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const x = w * (0.3 + i * 0.2);
      ctx.beginPath();
      ctx.moveTo(x, h * 0.44);
      ctx.bezierCurveTo(x - 18, h * 0.36, x + 18, h * 0.28, x, h * 0.2);
      ctx.stroke();
    }
    ctx.font = `bold 72px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('過熱', w * 0.5, h * 0.68);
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
  group.add(createTorusMesh(radius * 1.16, radius * 0.1, mats.chrome, { position: [0, 0, 0.045] }));

  const lensMat = new THREE.MeshBasicMaterial({
    color: 0x4a3a38,
    map: lensTex ?? null,
    toneMapped: false,
  });
  const lens = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.95, 32), lensMat);
  lens.name = 'overheat-lens';
  lens.position.z = 0.047;
  group.add(lens);

  const glowMat = createGlowMaterial(PALETTE.warning, 0.6, { opacity: 0, transparent: true });
  glowMat.blending = THREE.AdditiveBlending;
  const glow = new THREE.Mesh(new THREE.CircleGeometry(radius * 1.12, 32), glowMat);
  glow.name = 'overheat-glow';
  glow.position.z = 0.054;
  glow.visible = false;
  group.add(glow);

  return {
    group,
    textures,
    setState(on: boolean, pulse: number) {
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
/* ラジエータ・キャップ説明板（キャップ断面のときだけ表示）             */
/* ------------------------------------------------------------------ */

export interface CapPlate {
  group: THREE.Group;
  textures: THREE.Texture[];
}

export function createCapPlate(mats: MaterialSet, width = 1.12, height = 0.56): CapPlate {
  const group = new THREE.Group();
  group.name = 'radiator-cap-plate';
  const textures: THREE.Texture[] = [];

  const tex = makeCanvasTexture(896, 448, (ctx, w, h) => {
    ctx.fillStyle = '#0b131c';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#9fb4c8';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f5a524';
    ctx.font = `bold 44px ${SANS}`;
    ctx.fillText('ラジエータ・キャップ（圧力弁）', 36, 62);

    ctx.fillStyle = '#e8eef5';
    ctx.font = `bold 40px ${SANS}`;
    ctx.fillText('系内の圧力 ↑  →  沸点 ↑', 36, 150);

    ctx.fillStyle = '#dce7f3';
    ctx.font = `30px ${SANS}`;
    ctx.fillText('水は大気圧では 約 100℃ で沸く。', 36, 226);
    ctx.fillText('キャップで系内の圧力を高くすると、', 36, 272);
    ctx.fillText('沸点が 100℃ より高くなり、沸騰しにくくなる。', 36, 318);

    ctx.fillStyle = '#58c4dc';
    ctx.font = `bold 26px ${SANS}`;
    ctx.fillText('※ 水温が低いときラジエータへの水路を閉じるのは サーモスタット', 36, 396);
  });
  if (tex) textures.push(tex);

  group.add(createBoxMesh([width + 0.05, height + 0.05, 0.05], mats.plastic, { position: [0, 0, -0.035] }));
  const plateMat = new THREE.MeshStandardMaterial({
    color: tex ? 0xffffff : 0x0c131b,
    map: tex ?? null,
    roughness: 0.7,
    metalness: 0.05,
  });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(width, height), plateMat);
  group.add(plate);
  return { group, textures };
}
