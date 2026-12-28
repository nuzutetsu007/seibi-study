/**
 * CanvasTexture 仪表（指针表 / 条形表 / 温度计）。纯程序化、无外部字体资源。
 *
 *   const oil = createGauge({ title: '油圧', unit: 'kPa', min: 0, max: 600, mode: 'dial',
 *                             ranges: [{ to: 100, color: '#ff4d4d' }, { to: 500, color: '#58c4dc' }],
 *                             width: 1.1, position: [2, 1.8, 0] });
 *   root.add(oil.group);
 *   oil.update(value);          // 内部节流：变化极小不重绘
 *   dispose(): oil.dispose();
 *
 * 无 document（Node / SSR）时安全降级：返回一个纯色平面，update 为 no-op。
 */
import * as THREE from 'three';
import type { Vec3Tuple } from '../core/parts';

export type GaugeMode = 'dial' | 'bar' | 'thermo';

/** 颜色分段：从上一个 `to`（或 min）到本 `to` 使用该颜色 */
export interface GaugeRange {
  to: number;
  color: string;
}

export interface GaugeOptions {
  title?: string;
  unit?: string;
  min?: number;
  max?: number;
  value?: number;
  mode?: GaugeMode;
  /** 颜色分段（按 to 升序；不传则只用 color） */
  ranges?: GaugeRange[];
  /** 世界尺寸：宽度（默认 1.1）；高度按 canvas 比例（默认 256x192）推算 */
  width?: number;
  height?: number;
  /** 贴图分辨率 */
  canvasWidth?: number;
  canvasHeight?: number;
  /** 主色（CSS 颜色字符串，默认 '#58c4dc'） */
  color?: string;
  /** 数值小数位（默认 0） */
  decimals?: number;
  position?: Vec3Tuple;
  rotation?: Vec3Tuple;
  name?: string;
}

export interface GaugeHandle {
  group: THREE.Group;
  mesh: THREE.Mesh;
  texture: THREE.CanvasTexture | null;
  update(value: number): void;
  dispose(): void;
}

const FONT = "'Noto Sans JP', 'Noto Sans CJK JP', 'Hiragino Sans', 'Yu Gothic', system-ui, sans-serif";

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

export function createGauge(options: GaugeOptions = {}): GaugeHandle {
  const min = options.min ?? 0;
  const max = options.max ?? 100;
  const mode = options.mode ?? 'dial';
  const cw = Math.max(64, Math.round(options.canvasWidth ?? 256));
  const ch = Math.max(48, Math.round(options.canvasHeight ?? (mode === 'thermo' ? 256 : 192)));
  const mainColor = options.color ?? '#58c4dc';
  const decimals = options.decimals ?? 0;
  const ranges = (options.ranges ?? []).slice().sort((a, b) => a.to - b.to);
  const worldWidth = options.width ?? 1.1;
  const worldHeight = options.height ?? (worldWidth * ch) / cw;

  const group = new THREE.Group();
  group.name = options.name ?? 'gauge';
  if (options.position) group.position.set(...options.position);
  if (options.rotation) group.rotation.set(...options.rotation);

  const geometry = new THREE.PlaneGeometry(worldWidth, worldHeight);
  const canvas = safeCanvas(cw, ch);
  const ctx = canvas ? canvas.getContext('2d') : null;

  if (!canvas || !ctx) {
    // Node / 无 2D 上下文：纯色平面降级
    const material = new THREE.MeshBasicMaterial({ color: 0x2b3440 });
    const mesh = new THREE.Mesh(geometry, material);
    group.add(mesh);
    return {
      group,
      mesh,
      texture: null,
      update() {
        /* no-op */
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

  const norm = (v: number): number => {
    if (max <= min) return 0;
    return Math.min(1, Math.max(0, (v - min) / (max - min)));
  };
  const colorAt = (v: number): string => {
    for (const r of ranges) if (v <= r.to) return r.color;
    return ranges.length > 0 ? ranges[ranges.length - 1].color : mainColor;
  };

  const draw = (value: number): void => {
    const t = norm(value);
    const color = colorAt(value);
    ctx.clearRect(0, 0, cw, ch);

    // 底板
    ctx.fillStyle = 'rgba(12, 17, 24, 0.86)';
    roundRect(ctx, 3, 3, cw - 6, ch - 6, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 150, 180, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 标题
    if (options.title) {
      ctx.fillStyle = '#9aa6b2';
      ctx.font = `600 ${Math.round(ch * 0.12)}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(options.title, cw / 2, 10);
    }

    const valueText = `${value.toFixed(decimals)}${options.unit ? ` ${options.unit}` : ''}`;

    if (mode === 'dial') {
      const cx = cw / 2;
      const cy = ch * 0.6;
      const radius = Math.min(cw, ch) * 0.34;
      const a0 = Math.PI * 0.75;
      const sweep = Math.PI * 1.5;
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(60, 74, 90, 0.9)';
      ctx.lineWidth = Math.max(6, radius * 0.2);
      ctx.beginPath();
      ctx.arc(cx, cy, radius, a0, a0 + sweep);
      ctx.stroke();
      let prev = 0;
      for (const r of ranges) {
        const from = prev;
        const to = Math.min(1, Math.max(0, (r.to - min) / (max - min)));
        if (to > from) {
          ctx.strokeStyle = r.color;
          ctx.beginPath();
          ctx.arc(cx, cy, radius, a0 + sweep * from, a0 + sweep * to);
          ctx.stroke();
        }
        prev = to;
      }
      if (ranges.length === 0) {
        ctx.strokeStyle = mainColor;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, a0, a0 + sweep);
        ctx.stroke();
      }
      // 指针
      const ang = a0 + sweep * t;
      ctx.strokeStyle = '#f5f7fa';
      ctx.lineWidth = Math.max(3, radius * 0.11);
      ctx.beginPath();
      ctx.moveTo(cx - Math.cos(ang) * radius * 0.16, cy - Math.sin(ang) * radius * 0.16);
      ctx.lineTo(cx + Math.cos(ang) * radius * 0.82, cy + Math.sin(ang) * radius * 0.82);
      ctx.stroke();
      ctx.fillStyle = '#f5a524';
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(4, radius * 0.15), 0, Math.PI * 2);
      ctx.fill();
      // 数值
      ctx.fillStyle = color;
      ctx.font = `700 ${Math.round(ch * 0.15)}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(valueText, cw / 2, ch - 12);
    } else if (mode === 'bar') {
      const bx = cw * 0.12;
      const bw = cw * 0.76;
      const bh = Math.max(14, ch * 0.16);
      const by = ch * 0.46;
      ctx.fillStyle = 'rgba(60, 74, 90, 0.9)';
      roundRect(ctx, bx, by, bw, bh, bh / 2);
      ctx.fill();
      let prev = 0;
      for (const r of ranges) {
        const from = prev;
        const to = Math.min(1, Math.max(0, (r.to - min) / (max - min)));
        if (to > from) {
          ctx.fillStyle = r.color;
          roundRect(ctx, bx + bw * from, by, Math.max(bh, bw * (to - from)), bh, bh / 2);
          ctx.fill();
        }
        prev = to;
      }
      ctx.fillStyle = ranges.length === 0 ? mainColor : color;
      roundRect(ctx, bx, by, Math.max(bh, bw * t), bh, bh / 2);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.font = `700 ${Math.round(ch * 0.2)}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(valueText, cw / 2, by + bh + ch * 0.08);
    } else {
      // thermo
      const sx = cw * 0.36;
      const stemW = Math.max(10, cw * 0.1);
      const top = ch * 0.2;
      const bottom = ch * 0.82;
      const bulbR = Math.max(12, cw * 0.11);
      ctx.fillStyle = 'rgba(60, 74, 90, 0.9)';
      roundRect(ctx, sx - stemW / 2, top, stemW, bottom - top, stemW / 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(sx, bottom, bulbR, 0, Math.PI * 2);
      ctx.fill();
      const fillH = (bottom - top) * t;
      ctx.fillStyle = color;
      roundRect(ctx, sx - stemW / 2 + 3, bottom - fillH, stemW - 6, Math.max(fillH, stemW / 2), (stemW - 6) / 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(sx, bottom, bulbR - 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.font = `700 ${Math.round(ch * 0.16)}px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(valueText, sx + stemW, ch * 0.5);
    }
  };

  let lastDrawn = NaN;
  const span = Math.max(1e-6, max - min);
  const drawValue = (value: number): void => {
    const v = Number.isFinite(value) ? value : min;
    if (Number.isFinite(lastDrawn) && Math.abs(v - lastDrawn) < span * 0.002) return;
    lastDrawn = v;
    draw(v);
    texture.needsUpdate = true;
  };

  drawValue(options.value ?? min);

  return {
    group,
    mesh,
    texture,
    update(value: number) {
      drawValue(value);
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      texture.dispose();
    },
  };
}
