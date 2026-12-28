/**
 * CanvasTexture 文字说明板 / 警示灯牌（title + 多行文本，可更新文本，dispose 安全）。
 *
 *   const plate = createPlate({ title: '注意', lines: ['オイル量を点検する'], width: 1.4,
 *                               lamp: 'amber', position: [0, 2.2, -0.8] });
 *   root.add(plate.group);
 *   plate.setText('警告', ['温度上昇']);   // 需要时更新
 *   plate.setLamp('red');
 *   dispose(): plate.dispose();
 */
import * as THREE from 'three';
import type { Vec3Tuple } from '../core/parts';

export type PlateLamp = 'off' | 'green' | 'amber' | 'red' | 'cyan';

export interface PlateOptions {
  title: string;
  lines?: string[];
  /** 世界尺寸（宽度默认 1.2；高度按 canvas 比例自动） */
  width?: number;
  height?: number;
  canvasWidth?: number;
  canvasHeight?: number;
  titleSize?: number;
  fontSize?: number;
  align?: 'left' | 'center';
  color?: string;
  titleColor?: string;
  background?: string;
  border?: string;
  accent?: string;
  lamp?: PlateLamp;
  position?: Vec3Tuple;
  rotation?: Vec3Tuple;
  name?: string;
}

export interface PlateHandle {
  group: THREE.Group;
  mesh: THREE.Mesh;
  texture: THREE.CanvasTexture | null;
  setText(title: string, lines?: string[]): void;
  setLamp(lamp: PlateLamp): void;
  dispose(): void;
}

const FONT = "'Noto Sans JP', 'Noto Sans CJK JP', 'Hiragino Sans', 'Yu Gothic', system-ui, sans-serif";
const LAMP_COLORS: Record<PlateLamp, string> = {
  off: '#4a515b',
  green: '#4ade80',
  amber: '#f5a524',
  red: '#ff4d4d',
  cyan: '#58c4dc',
};

function roundRect(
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
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function safeCanvas(width: number, height: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  } catch {
    return null;
  }
}

/** 按字符断行（兼容中日文；空格处优先） */
function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const out: string[] = [];
  for (const raw of text.split('\n')) {
    let line = '';
    for (const ch of raw) {
      const next = line + ch;
      if (line.length > 0 && ctx.measureText(next).width > maxWidth) {
        out.push(line);
        line = ch === ' ' ? '' : ch;
      } else {
        line = next;
      }
    }
    out.push(line);
  }
  return out;
}

export function createPlate(options: PlateOptions): PlateHandle {
  const cw = Math.max(64, Math.round(options.canvasWidth ?? 384));
  const ch = Math.max(48, Math.round(options.canvasHeight ?? 160));
  const worldWidth = options.width ?? 1.2;
  const worldHeight = options.height ?? (worldWidth * ch) / cw;

  const group = new THREE.Group();
  group.name = options.name ?? 'plate';
  if (options.position) group.position.set(...options.position);
  if (options.rotation) group.rotation.set(...options.rotation);

  const geometry = new THREE.PlaneGeometry(worldWidth, worldHeight);
  const canvas = safeCanvas(cw, ch);
  const ctx = canvas ? canvas.getContext('2d') : null;

  let title = options.title;
  let lines = options.lines ? [...options.lines] : [];
  let lamp: PlateLamp = options.lamp ?? 'off';
  let disposed = false;

  if (!canvas || !ctx) {
    const material = new THREE.MeshBasicMaterial({ color: 0x1f2734 });
    const mesh = new THREE.Mesh(geometry, material);
    group.add(mesh);
    return {
      group,
      mesh,
      texture: null,
      setText(nextTitle: string, nextLines?: string[]) {
        title = nextTitle;
        lines = nextLines ? [...nextLines] : lines;
      },
      setLamp(next: PlateLamp) {
        lamp = next;
      },
      dispose() {
        geometry.dispose();
        material.dispose();
      },
    };
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 2;
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  group.add(mesh);

  const draw = (): void => {
    if (disposed) return;
    const pad = Math.round(cw * 0.06);
    const align = options.align ?? 'left';
    ctx.clearRect(0, 0, cw, ch);

    ctx.fillStyle = options.background ?? 'rgba(12, 17, 24, 0.88)';
    roundRect(ctx, 2, 2, cw - 4, ch - 4, 14);
    ctx.fill();
    ctx.strokeStyle = options.border ?? options.accent ?? 'rgba(120, 150, 180, 0.4)';
    ctx.lineWidth = 3;
    ctx.stroke();

    const lampColor = LAMP_COLORS[lamp];
    const hasLamp = lamp !== 'off';
    if (hasLamp) {
      const r = Math.max(6, ch * 0.07);
      ctx.fillStyle = lampColor;
      ctx.shadowColor = lampColor;
      ctx.shadowBlur = r * 1.6;
      ctx.beginPath();
      ctx.arc(cw - pad - r, pad + r, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    const titleSize = Math.round(options.titleSize ?? ch * 0.17);
    ctx.fillStyle = options.titleColor ?? options.accent ?? '#f5a524';
    ctx.font = `700 ${titleSize}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'top';
    const textX = align === 'center' ? cw / 2 : pad;
    ctx.fillText(title, textX, pad * 0.85);

    const fontSize = Math.round(options.fontSize ?? ch * 0.125);
    ctx.fillStyle = options.color ?? '#e6edf3';
    ctx.font = `500 ${fontSize}px ${FONT}`;
    const maxWidth = cw - pad * 2 - (hasLamp && align === 'left' ? 0 : 0);
    let y = pad * 0.85 + titleSize * 1.35;
    for (const line of lines) {
      for (const wrapped of wrapLines(ctx, line, maxWidth)) {
        if (y + fontSize > ch - pad * 0.5) break;
        ctx.fillText(wrapped, textX, y);
        y += fontSize * 1.35;
      }
    }
    texture.needsUpdate = true;
  };

  draw();

  return {
    group,
    mesh,
    texture,
    setText(nextTitle: string, nextLines?: string[]) {
      title = nextTitle;
      if (nextLines) lines = [...nextLines];
      draw();
    },
    setLamp(next: PlateLamp) {
      if (lamp === next) return;
      lamp = next;
      draw();
    },
    dispose() {
      disposed = true;
      geometry.dispose();
      material.dispose();
      texture.dispose();
    },
  };
}
