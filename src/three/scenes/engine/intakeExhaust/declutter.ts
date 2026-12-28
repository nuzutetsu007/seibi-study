/**
 * 场景内热点标签的轻量避让（仅调整「锚点对象」的世界坐标，不改引擎 / ThreeViewport / CSS）。
 *
 * 引擎用 hotspot.followPart === true 时取 root 中第一个 userData.partId === hotspot.id 的对象
 * 作为标签投影锚点。本场景在 root 开头为每个 hotspot 放一个专门的锚点对象，并在每帧按相机把
 * 锚点投影到屏幕：若标签会互相重叠、超出画布或压到 HUD/工具条，就在屏幕空间做贪心避让，
 * 再把选定的屏幕坐标按同一深度反投影回世界坐标。这样保持标签靠近对应零件，同时各视角都可读。
 */
import * as THREE from 'three';

export interface DeclutterLabel {
  id: string;
  /** 日文标签（用来估算 DOM 标签宽度） */
  label: string;
  anchor: THREE.Object3D;
  /** 锚点基准位置（root 局部坐标；root 位于原点） */
  base: THREE.Vector3;
}

export interface ScreenRect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

const LABEL_HEIGHT = 30;
const LABEL_TOP = 42; // 锚点 y → 标签上边缘（translate(-100% - 10px) + 30px 高 + 2px 余量）
const LABEL_BOTTOM = 8; // 锚点 y → 标签下边缘（10px 间距 - 2px 余量）
const ESTIMATE_MAX_WIDTH = 190;

const tmpPos = new THREE.Vector3();
const tmpRight = new THREE.Vector3();
const tmpUp = new THREE.Vector3();
const tmpBack = new THREE.Vector3();
const tmpForward = new THREE.Vector3();
const tmpWorld = new THREE.Vector3();

function estimateWidth(label: string): number {
  // 実測: 26px + 13px/全角文字（CSS max-width は 190px）。余裕を見て少し大きめに推定する。
  let w = 28;
  for (const ch of label) {
    const code = ch.codePointAt(0) ?? 0;
    if (code > 0x2e7f) w += 13.3;
    else if (ch === ' ') w += 4;
    else w += 7;
  }
  return Math.min(ESTIMATE_MAX_WIDTH, w);
}

function rectsOverlap(
  ax1: number,
  ay1: number,
  ax2: number,
  ay2: number,
  bx1: number,
  by1: number,
  bx2: number,
  by2: number,
): number {
  const ix = Math.min(ax2, bx2) - Math.max(ax1, bx1);
  const iy = Math.min(ay2, by2) - Math.max(ay1, by1);
  return ix > 1.5 && iy > 1.5 ? ix * iy : 0;
}

/**
 * 把每个标签锚点放到屏幕上的无重叠位置（贪心，顺序按 items）。
 * 基准位置在画布外（不可见）的标签保持不动，交给引擎隐藏。
 */
export function layoutLabels(
  items: DeclutterLabel[],
  camera: THREE.PerspectiveCamera,
  renderer: THREE.WebGLRenderer,
  obstacles: ScreenRect[] = [],
): void {
  const el = renderer.domElement;
  const cssW = el.clientWidth > 1 ? el.clientWidth : 640;
  const cssH = el.clientHeight > 1 ? el.clientHeight : 400;
  const aspect = camera.aspect > 0.01 ? camera.aspect : cssW / cssH;
  const tanHalf = Math.tan((camera.fov * Math.PI) / 360);

  camera.updateMatrixWorld();
  const e = camera.matrixWorld.elements;
  tmpRight.set(e[0], e[1], e[2]).normalize();
  tmpUp.set(e[4], e[5], e[6]).normalize();
  tmpBack.set(e[8], e[9], e[10]).normalize();
  tmpForward.copy(tmpBack).negate();
  const camX = e[12];
  const camY = e[13];
  const camZ = e[14];

  const placed: ScreenRect[] = [];

  for (const item of items) {
    const base = item.base;
    tmpPos.set(base.x - camX, base.y - camY, base.z - camZ);
    const depth = tmpPos.dot(tmpForward);
    if (depth <= 0.05) {
      item.anchor.position.copy(base);
      continue;
    }
    const vx = tmpPos.dot(tmpRight);
    const vy = tmpPos.dot(tmpUp);
    const halfH = depth * tanHalf;
    const halfW = halfH * aspect;
    const baseX = (vx / halfW) * 0.5 * cssW + cssW * 0.5;
    const baseY = cssH * 0.5 - (vy / halfH) * 0.5 * cssH;

    if (baseX < -4 || baseX > cssW + 4 || baseY < -4 || baseY > cssH + 4) {
      // 引擎判定为画布外 → 原样留在基准位置（标签隐藏）
      item.anchor.position.copy(base);
      continue;
    }

    const w = estimateWidth(item.label);
    const halfWpx = w / 2 + 2;
    const minX = 6 + halfWpx;
    const maxX = cssW - 6 - halfWpx;
    // 引擎要求锚点必须落在 (0..cssW, 0..cssH) 内才会显示标签
    const minY = 4 + LABEL_TOP;
    const maxY = cssH - 2;

    const fits = (x: number, y: number): boolean => x >= minX && x <= maxX && y >= minY && y <= maxY;
    // 标签矩形：上 = anchor-42、下 = anchor-8（含 2px 余量）
    const makeRect = (x: number, y: number): ScreenRect => ({
      x1: x - halfWpx,
      y1: y - LABEL_TOP,
      x2: x + halfWpx,
      y2: y - LABEL_BOTTOM,
    });

    const isFree = (x: number, y: number): boolean => {
      const r = makeRect(x, y);
      for (const o of obstacles) {
        if (rectsOverlap(r.x1, r.y1, r.x2, r.y2, o.x1, o.y1, o.x2, o.y2) > 0) return false;
      }
      for (const p of placed) {
        if (rectsOverlap(r.x1, r.y1, r.x2, r.y2, p.x1, p.y1, p.x2, p.y2) > 0) return false;
      }
      return true;
    };

    // 候选位移：竖排优先（标签本来就在锚点上方，竖向挪动最自然），其次左右错开
    const dyStep = LABEL_HEIGHT + 8;
    const dxSteps = [0, -(w + 14), w + 14, -(w * 1.6 + 28), w * 1.6 + 28];
    const candidates: { dx: number; dy: number; cost: number }[] = [];
    for (let yi = -6; yi <= 6; yi++) {
      for (let xi = 0; xi < dxSteps.length; xi++) {
        const dx = dxSteps[xi];
        const dy = yi * dyStep;
        if (xi === 0 && yi === 0) continue;
        candidates.push({ dx, dy, cost: Math.abs(dx) * 1.1 + Math.abs(dy) });
      }
    }
    candidates.sort((a, b) => a.cost - b.cost);

    // 画布内钳制（避免引擎的 8px clamp 导致标签被裁切）
    const clampX = (v: number): number => Math.max(minX, Math.min(maxX, v));
    const clampY = (v: number): number => Math.max(minY, Math.min(maxY, v));
    let chosenX = clampX(baseX);
    let chosenY = clampY(baseY);
    if (!isFree(chosenX, chosenY)) {
      let found = false;
      for (const c of candidates) {
        if (!fits(baseX + c.dx, baseY + c.dy)) continue;
        const cx = baseX + c.dx;
        const cy = baseY + c.dy;
        if (isFree(cx, cy)) {
          chosenX = cx;
          chosenY = cy;
          found = true;
          break;
        }
      }
      if (!found) {
        // 实在放不下：选重叠面积最小的候选，仍保证留在画布内
        let bestArea = Infinity;
        for (const c of candidates) {
          const cx = clampX(baseX + c.dx);
          const cy = clampY(baseY + c.dy);
          const r = makeRect(cx, cy);
          let area = 0;
          for (const o of obstacles) area += rectsOverlap(r.x1, r.y1, r.x2, r.y2, o.x1, o.y1, o.x2, o.y2);
          for (const p of placed) area += rectsOverlap(r.x1, r.y1, r.x2, r.y2, p.x1, p.y1, p.x2, p.y2);
          if (area < bestArea) {
            bestArea = area;
            chosenX = cx;
            chosenY = cy;
          }
        }
      }
    }

    placed.push(makeRect(chosenX, chosenY));

    // 屏幕坐标 → 同一深度世界坐标
    const ndcX = (chosenX / cssW) * 2 - 1;
    const ndcY = 1 - (chosenY / cssH) * 2;
    tmpWorld
      .set(camX, camY, camZ)
      .addScaledVector(tmpForward, depth)
      .addScaledVector(tmpRight, ndcX * halfW)
      .addScaledVector(tmpUp, ndcY * halfH);
    item.anchor.position.copy(tmpWorld);
  }
}
