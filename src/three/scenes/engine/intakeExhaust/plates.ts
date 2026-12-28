/**
 * engine-05 用のローカル CanvasTexture ヘルパー（計器盤・警告板・文字）。
 *
 * 外部フォント / 画像は読み込まず、すべて手続き描画（Canvas 2D）。
 * 返した handle の `redraw()` で描き直すと GPU テクスチャも更新される。
 */
import * as THREE from 'three';

export interface PanelTexture {
  texture: THREE.CanvasTexture;
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  /** もう一度 draw を走らせてテクスチャを更新する */
  redraw(): void;
}

/** Canvas 2D で描いた内容を貼れる PanelTexture を作る（document が無い環境では null） */
export function createPanelTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, width: number, height: number) => void,
): PanelTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;

  const handle: PanelTexture = {
    texture,
    ctx,
    width,
    height,
    redraw() {
      draw(ctx, width, height);
      texture.needsUpdate = true;
    },
  };
  handle.redraw();
  return handle;
}

/** 角丸の矩形パスを作る（stroke / fill 前の beginPath 用） */
export function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.arcTo(x + w, y, x + w, y + radius, radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
  ctx.lineTo(x + radius, y + h);
  ctx.arcTo(x, y + h, x, y + h - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

/** 指定幅に収まるようフォントサイズを自動で下げて 1 行テキストを描く */
export function drawFittedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  y: number,
  maxWidth: number,
  size: number,
  color: string,
  weight = 700,
): void {
  let px = size;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  do {
    ctx.font = `${weight} ${px}px system-ui, -apple-system, 'Hiragino Sans', 'Noto Sans JP', sans-serif`;
    if (ctx.measureText(text).width <= maxWidth) break;
    px -= 2;
  } while (px > 10);
  ctx.fillText(text, cx, y);
}
