/**
 * garage シーン用のローカル CanvasTexture（章番号の札だけ）。
 * 外部フォント / 画像は読み込まない。
 */
import * as THREE from 'three';

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

/** 章番号の札（発光地標の数字プレート） */
export function createNumberPlateTexture(text: string, accent: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, 96, 96);
  ctx.fillStyle = '#0b1219';
  roundRect(ctx, 5, 5, 86, 86, 16);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  roundRect(ctx, 5, 5, 86, 86, 16);
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = "bold 54px system-ui, -apple-system, 'Noto Sans JP', sans-serif";
  ctx.fillText(text, 48, 52);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
