/**
 * 场景内状态牌（程序化 CanvasTexture，无外部字体/图片）。
 * 只在状态变化时重绘；素材为本地 PlaneGeometry，释放由场景 dispose 处理。
 */
import * as THREE from 'three';

export const CARD_FONT =
  '"Noto Sans JP", "Noto Sans CJK JP", "Hiragino Sans", "Yu Gothic", "Meiryo", sans-serif';

export interface LabelCard {
  mesh: THREE.Mesh;
  /** 重绘内容并标记纹理更新；HUD 类牌面关闭 toneMapping 保持可读 */
  draw(painter: (ctx: CanvasRenderingContext2D, width: number, height: number) => void): void;
  /** 仅释放 CanvasTexture（几何/材质由 disposeObject 统一释放） */
  dispose(): void;
}

export function createLabelCard(width: number, height: number, scaleX: number, scaleY: number): LabelCard {
  const geometry = new THREE.PlaneGeometry(scaleX, scaleY);
  const material = new THREE.MeshBasicMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  material.toneMapped = false;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 20;

  let ctx: CanvasRenderingContext2D | null = null;
  let texture: THREE.CanvasTexture | null = null;
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    ctx = canvas.getContext('2d');
    if (ctx) {
      texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.generateMipmaps = false;
      material.map = texture;
      material.needsUpdate = true;
    }
  }

  return {
    mesh,
    draw(painter) {
      if (!ctx || !texture) return;
      painter(ctx, width, height);
      texture.needsUpdate = true;
    },
    dispose() {
      texture?.dispose();
    },
  };
}

export interface HudCardPlacement {
  corner?: 'top-left' | 'bottom-left';
  /** 卡片左边缘距画布左边缘（CSS px） */
  marginXPx?: number;
  /** corner='top-left' 时，卡片上边缘距画布上边缘（CSS px） */
  topPx?: number;
  /** corner='bottom-left' 时，卡片下边缘距画布下边缘（CSS px） */
  bottomPx?: number;
  widthRatio?: number;
  minWidthPx?: number;
  maxWidthPx?: number;
}

const HUD_CAM_DIST = 1.5;
const hudPos = new THREE.Vector3();

/**
 * 把相机空间 HUD 状态牌放到画布角落的固定屏幕位置（按实际 canvas 尺寸自适应）。
 * 默认左上角、标题行下方：避开 ThreeViewport 右上角工具条（重置视角 / 标签 / 自动旋转）
 * 与左上角标题；小屏按 minWidthPx 收窄，避免覆盖主要模型。
 */
export function placeHudCard(
  cardMesh: THREE.Object3D,
  camera: THREE.PerspectiveCamera,
  renderer: THREE.WebGLRenderer,
  cardAspect: number,
  placement: HudCardPlacement = {},
): void {
  const {
    corner = 'top-left',
    marginXPx = 12,
    topPx = 62,
    bottomPx = 12,
    widthRatio = 0.36,
    minWidthPx = 150,
    maxWidthPx = 260,
  } = placement;
  const halfH = Math.tan((camera.fov * Math.PI / 180) / 2) * HUD_CAM_DIST;
  const halfW = halfH * camera.aspect;
  const el = renderer.domElement;
  // 容器隐藏（display:none）时 clientWidth/Height 为 0，退回桌面基准尺寸；重新可见后会再算
  const cssW = el.clientWidth > 1 ? el.clientWidth : 640;
  const cssH = el.clientHeight > 1 ? el.clientHeight : 400;
  const worldPerPx = (halfH * 2) / cssH;
  const cardPxW = Math.min(maxWidthPx, Math.max(minWidthPx, cssW * widthRatio));
  const cardW = cardPxW * worldPerPx;
  const cardH = cardW / cardAspect;
  const x = -halfW + marginXPx * worldPerPx + cardW / 2;
  const y = corner === 'bottom-left'
    ? -halfH + bottomPx * worldPerPx + cardH / 2
    : halfH - topPx * worldPerPx - cardH / 2;
  hudPos
    .set(x, y, -HUD_CAM_DIST)
    .applyQuaternion(camera.quaternion)
    .add(camera.position);
  cardMesh.position.copy(hudPos);
  cardMesh.quaternion.copy(camera.quaternion);
  cardMesh.scale.set(cardW, cardH, 1);
}

/** 圆角矩形路径（避免依赖 canvas.roundRect，Node 端 stub 也能跑） */
export function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}
