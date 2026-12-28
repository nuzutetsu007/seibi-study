/**
 * 热点标签的统一屏幕空间避让（纯函数，不依赖 DOM / React；由 ThreeViewport 调用）。
 *
 * 输入：引擎投影得到的锚点（容器局部 CSS px）+ 每个标签的实际宽高（由 Viewport 量 DOM 后缓存）
 *       + 舞台尺寸 + 需要避开的障碍矩形（标题 / 工具条 / 选中说明卡）。
 * 输出：每个可见标签的新锚点坐标（仍是容器局部 CSS px，直接写给 `.tv-label-anchor` 的 transform）。
 *
 * 标签的 CSS 决定：盒子水平居中于锚点、底边在锚点上方 anchorGap 处
 * （`.tv-label { transform: translate(-50%, calc(-100% - 10px)) }`）。
 * 因此「盒子中心 (cx, cy)」↔「锚点 (cx, cy + anchorGap + h / 2)」。
 *
 * 算法：按输入顺序（= definition.hotspots 顺序，确定性）贪心放置。
 *   1. 首选位置 = 投影锚点正上方；
 *   2. 依次尝试候选（上方堆叠 / 下方 / 左右错开），先按位移代价排序；
 *   3. 每个候选先钳制进安全区，再检查与已放置标签、障碍矩形的重叠面积；
 *   4. 第一个零重叠候选即采用；都放不下时取代价+重叠面积最小者。
 * 结果只依赖输入，不会跨帧抖动；首选可用时不做任何移动（兼容场景自带的避让）。
 */

export interface LabelRequest {
  id: string;
  /** 投影锚点（容器局部 CSS px） */
  x: number;
  y: number;
  /** 标签盒宽高（CSS px） */
  width: number;
  height: number;
  /** 归一化深度（仅用于排序/调试，不参与布局） */
  depth?: number;
}

export interface Rect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface LabelLayoutOptions {
  /** 舞台（canvas 容器）尺寸，CSS px */
  canvasWidth: number;
  canvasHeight: number;
  /** 安全区边距（默认 6） */
  margin?: number;
  /** 标签底边与锚点的间距（默认 10，与 CSS 一致） */
  anchorGap?: number;
  /** 需要避开的障碍矩形（容器局部坐标） */
  obstacles?: Rect[];
  /** 标签之间的最小间距（默认 3） */
  padding?: number;
}

export interface PlacedLabel {
  id: string;
  /** 写给 `.tv-label-anchor` 的 transform 坐标（容器局部 CSS px） */
  anchorX: number;
  anchorY: number;
  /** 标签盒最终矩形（容器局部 CSS px） */
  rect: Rect;
  /** 是否离开了首选位置 */
  moved: boolean;
}

const DEFAULT_MARGIN = 6;
const DEFAULT_GAP = 10;
const DEFAULT_PADDING = 3;

function overlapArea(a: Rect, b: Rect): number {
  const ix = Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1);
  const iy = Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1);
  return ix > 0.5 && iy > 0.5 ? ix * iy : 0;
}

function inflate(r: Rect, pad: number): Rect {
  return { x1: r.x1 - pad, y1: r.y1 - pad, x2: r.x2 + pad, y2: r.y2 + pad };
}

/** 粗略估算标签尺寸（无法测量 DOM 时的兜底；实测公式与 CSS 走查一致） */
export function estimateLabelSize(labelJa: string): { width: number; height: number } {
  let w = 28;
  for (const ch of labelJa) {
    const code = ch.codePointAt(0) ?? 0;
    if (code > 0x2e7f) w += 13.3;
    else if (ch === ' ') w += 4;
    else w += 7;
  }
  return { width: Math.min(190, w), height: 30 };
}

/**
 * 计算每个标签的最终位置。返回 Map（只包含传入的 item；不可见标签由调用方跳过）。
 */
export function layoutLabels(
  items: LabelRequest[],
  options: LabelLayoutOptions,
): Map<string, PlacedLabel> {
  const W = Math.max(1, options.canvasWidth);
  const H = Math.max(1, options.canvasHeight);
  const margin = options.margin ?? DEFAULT_MARGIN;
  const gap = options.anchorGap ?? DEFAULT_GAP;
  const pad = options.padding ?? DEFAULT_PADDING;
  const obstacles = (options.obstacles ?? []).map((r) => inflate(r, pad));

  const safe: Rect = { x1: margin, y1: margin, x2: W - margin, y2: H - margin };
  const placedRects: Rect[] = [];
  const out = new Map<string, PlacedLabel>();

  for (const item of items) {
    const w = Math.max(8, item.width);
    const h = Math.max(8, item.height);
    // 首选盒子中心：锚点正上方
    const prefX = item.x;
    const prefY = item.y - gap - h / 2;

    // 安全区内的中心可取值（安全区比标签还小时居中）
    const minCx = safe.x1 + w / 2;
    const maxCx = safe.x2 - w / 2;
    const minCy = safe.y1 + h / 2;
    const maxCy = safe.y2 - h / 2;
    const clampCx = (v: number): number => (minCx > maxCx ? (safe.x1 + safe.x2) / 2 : Math.min(maxCx, Math.max(minCx, v)));
    const clampCy = (v: number): number => (minCy > maxCy ? (safe.y1 + safe.y2) / 2 : Math.min(maxCy, Math.max(minCy, v)));

    // 候选盒子中心（相对投影锚点）
    const rowStep = h + 8;
    const dxList = [0, -(w / 2 + 14), w / 2 + 14, -(w + 28), w + 28];
    const cyList: { y: number; penalty: number }[] = [];
    for (let k = 0; k <= 4; k++) cyList.push({ y: item.y - gap - h / 2 - k * rowStep, penalty: k * 2 });
    for (let k = 0; k <= 2; k++) cyList.push({ y: item.y + gap + h / 2 + k * rowStep, penalty: 14 + k * 2 });
    cyList.push({ y: item.y, penalty: 8 });

    interface Candidate {
      cx: number;
      cy: number;
      cost: number;
    }
    const seen = new Set<string>();
    const candidates: Candidate[] = [];
    for (const cyEntry of cyList) {
      for (const dx of dxList) {
        const cx = clampCx(item.x + dx);
        const cy = clampCy(cyEntry.y);
        const sig = `${Math.round(cx)},${Math.round(cy)}`;
        if (seen.has(sig)) continue;
        seen.add(sig);
        // 代价：相对首选中心的位移（水平稍贵），加上「放下方 / 堆高」的偏好惩罚
        const cost = Math.abs(cx - prefX) * 1.15 + Math.abs(cy - prefY) + cyEntry.penalty;
        candidates.push({ cx, cy, cost });
      }
    }
    candidates.sort((a, b) => a.cost - b.cost || a.cy - b.cy || a.cx - b.cx);

    const rectOf = (cx: number, cy: number): Rect => ({
      x1: cx - w / 2,
      y1: cy - h / 2,
      x2: cx + w / 2,
      y2: cy + h / 2,
    });
    const overlapAt = (cx: number, cy: number): number => {
      const r = rectOf(cx, cy);
      let area = 0;
      for (const o of obstacles) area += overlapArea(r, o);
      for (const p of placedRects) area += overlapArea(r, p);
      return area;
    };

    let chosen: Candidate | null = null;
    for (const c of candidates) {
      if (overlapAt(c.cx, c.cy) === 0) {
        chosen = c;
        break;
      }
    }

    if (!chosen) {
      // 紧凑候选都被占：在安全区内做网格扫描（按距首选位置的代价排序），保证有位置就一定能找到
      const stepX = 16;
      const stepY = h + 4;
      const xs: number[] = [];
      for (let x = minCx; x < maxCx; x += stepX) xs.push(x);
      xs.push(minCx > maxCx ? (safe.x1 + safe.x2) / 2 : maxCx);
      const ys: number[] = [];
      for (let y = minCy; y < maxCy; y += stepY) ys.push(y);
      ys.push(minCy > maxCy ? (safe.y1 + safe.y2) / 2 : maxCy);
      const grid: Candidate[] = [];
      for (const y of ys) {
        for (const x of xs) {
          const cx = clampCx(x);
          const cy = clampCy(y);
          if (seen.has(`${Math.round(cx)},${Math.round(cy)}`)) continue;
          seen.add(`${Math.round(cx)},${Math.round(cy)}`);
          grid.push({
            cx,
            cy,
            cost: Math.abs(cx - prefX) * 1.15 + Math.abs(cy - prefY) + (cy > item.y ? 12 : 0),
          });
        }
      }
      grid.sort((a, b) => a.cost - b.cost || a.cy - b.cy || a.cx - b.cx);
      for (const c of grid) {
        if (overlapAt(c.cx, c.cy) === 0) {
          chosen = c;
          break;
        }
      }
    }

    if (!chosen) {
      // 实在放不下：取「重叠面积 + 位移代价」最小者
      let best = Infinity;
      for (const c of candidates) {
        const score = overlapAt(c.cx, c.cy) + c.cost * 40;
        if (score < best) {
          best = score;
          chosen = c;
        }
      }
    }
    if (!chosen) continue;

    const rect = rectOf(chosen.cx, chosen.cy);
    placedRects.push(inflate(rect, pad));
    out.set(item.id, {
      id: item.id,
      anchorX: chosen.cx,
      anchorY: chosen.cy + gap + h / 2,
      rect,
      moved: Math.abs(chosen.cx - prefX) > 0.5 || Math.abs(chosen.cy - prefY) > 0.5,
    });
  }

  return out;
}
