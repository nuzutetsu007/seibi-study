/**
 * engine-04 冷却装置：场景内热点标签的轻量避让（不改引擎 / ThreeViewport / CSS）。
 *
 * エンジンは hotspot.followPart === true のとき、root 内で最初に見つかった
 * userData.partId === hotspot.id のオブジェクトをラベル投影アンカーにする。
 * 本シーンは root の先頭に hotspot ごとのアンカーを置き、毎フレーム
 * 「カメラで投影 → 画面空間で重なり/はみ出しを解消 → 同じ奥行きで世界座標へ戻す」
 * ことで、どのプリセット／ステップでもラベルが重ならず・切れないようにする。
 * アンカーの基準位置（= hotspot.position）は変えないので、対応する部品との
 * 位置関係は維持される。
 */
import * as THREE from 'three';

export interface LabelAnchorItem {
  /** hotspot id */
  id: string;
  /** ラベル文字列（DOM 幅の推定に使う） */
  label: string;
  /** 投影アンカー（root 直下、root は原点） */
  anchor: THREE.Object3D;
  /** 基準位置（root ローカル座標） */
  base: THREE.Vector3;
}

export interface ScreenRect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/* ラベル DOM の実測値（.tv-label）:
 *   高さ 30px（ボタンの min-height）、幅 = 28px（点 + gap + padding + 枠）+ 文字幅、
 *   translate(-50%, calc(-100% - 10px)) なので「底辺がアンカー上方 10px・水平中央」。
 *   文字幅は和文 ≒ 13.7px、欧文 ≒ 8px（17px ルートの --fs-xs = 12.24px で実測）。 */
const LABEL_HEIGHT = 30;
const LABEL_GAP = 10;
const LABEL_TOP = LABEL_HEIGHT + LABEL_GAP;
const EDGE = 4;
const PILL_CHROME = 28;
const WIDE_CHAR = 13.7;
const NARROW_CHAR = 8;
const MAX_LABEL_WIDTH = 218;
/** ラベル同士の最小間隔（px） */
const CLEARANCE = 6;
/** 縦方向の候補ステップ */
const ROW_STEP = LABEL_HEIGHT + CLEARANCE;

const tmpPos = new THREE.Vector3();
const tmpRight = new THREE.Vector3();
const tmpUp = new THREE.Vector3();
const tmpBack = new THREE.Vector3();
const tmpForward = new THREE.Vector3();
const tmpWorld = new THREE.Vector3();

/* 実測したラベル幅（文字幅は端末のフォントによって変わるので DOM 実測を優先する）。
 * キャンバスサイズとフォントサイズ設定が変わったときだけ測り直す。 */
let measuredKey = '';
const measuredWidths = new Map<string, number>();

function labelWidths(
  renderer: THREE.WebGLRenderer,
  cssW: number,
  cssH: number,
): Map<string, number> {
  const doc = renderer.domElement.ownerDocument;
  const fontKey = doc?.documentElement?.dataset?.fontSize ?? '';
  const key = `${Math.round(cssW)}x${Math.round(cssH)}:${fontKey}`;
  if (key === measuredKey) return measuredWidths;
  const stage = renderer.domElement.parentElement;
  // ラベル非表示（display:none）の間は測れないので、推定値のまま次フレームに再挑戦する
  if (stage && stage.querySelector('.tv-labels')?.getAttribute('data-show') !== 'false') {
    measuredWidths.clear();
    for (const el of Array.from(stage.querySelectorAll('.tv-label-anchor'))) {
      const box = el.querySelector('.tv-label');
      const text = el.querySelector('.tv-label-text')?.textContent;
      if (!box || !text) continue;
      const w = box.getBoundingClientRect().width;
      if (w > 2) measuredWidths.set(text, w);
    }
    if (measuredWidths.size > 0) measuredKey = key;
  }
  return measuredWidths;
}

function estimateWidth(label: string): number {
  let w = PILL_CHROME;
  for (const ch of label) {
    const code = ch.codePointAt(0) ?? 0;
    if (code > 0x2e7f) w += WIDE_CHAR;
    else if (ch === ' ') w += 4;
    else w += NARROW_CHAR;
  }
  // 端数とフォント差の余裕を 4px 見る
  return Math.min(MAX_LABEL_WIDTH, w) + 4;
}

function overlapArea(a: ScreenRect, b: ScreenRect): number {
  const ix = Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1);
  const iy = Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1);
  return ix > 1 && iy > 1 ? ix * iy : 0;
}

/**
 * 画面上の HUD（タイトル / ツールバー / 選択カード）の矩形を CSS px で取得。
 * タイトル行は block 幅いっぱいに広がるため、要素矩形ではなく Range で
 * 「実際に文字が載っている範囲」を測る（ラベルを不必要に押し下げない）。
 */
export function collectHudObstacles(renderer: THREE.WebGLRenderer): ScreenRect[] {
  const stage = renderer.domElement.parentElement;
  if (!stage) return [];
  const sr = stage.getBoundingClientRect();
  if (sr.width < 2 || sr.height < 2) return [];

  const toScreen = (r: DOMRect): ScreenRect => ({
    x1: r.left - sr.left - EDGE,
    y1: r.top - sr.top - EDGE,
    x2: r.right - sr.left + EDGE,
    y2: r.bottom - sr.top + EDGE,
  });
  const textRect = (el: Element): ScreenRect | null => {
    const doc = el.ownerDocument;
    if (!doc) return null;
    const range = doc.createRange();
    range.selectNodeContents(el);
    const r = range.getBoundingClientRect();
    return r.width > 2 && r.height > 2 ? toScreen(r) : null;
  };

  const out: ScreenRect[] = [];
  for (const selector of ['.tv-hud-top .tv-title-ja', '.tv-hud-top .tv-title-zh']) {
    const el = stage.querySelector(selector);
    const r = el ? textRect(el) : null;
    if (r) out.push(r);
  }
  for (const selector of ['.tv-hud-top .tv-tools', '.tv-detail']) {
    const el = stage.querySelector(selector);
    if (!el) continue;
    const r = el.getBoundingClientRect();
    if (r.width > 2 && r.height > 2) out.push(toScreen(r));
  }
  return out;
}

const tmpBox = new THREE.Box3();
const tmpView = new THREE.Matrix4();
const tmpProjView = new THREE.Matrix4();
const tmpCorner = new THREE.Vector3();

/**
 * 3D 内の説明パネル（ラジエータ・キャップの断面プレート等）が画面に占める矩形。
 * 文字が載っている板なので、ラベルを重ねないための障害物として使う。
 * 板は回転していることがあるため、バウンディングボックスの 8 隅から外接矩形を作る。
 */
export function projectObjectRect(
  object: THREE.Object3D,
  camera: THREE.PerspectiveCamera,
  renderer: THREE.WebGLRenderer,
): ScreenRect | null {
  const el = renderer.domElement;
  const cssW = el.clientWidth > 1 ? el.clientWidth : 640;
  const cssH = el.clientHeight > 1 ? el.clientHeight : 400;
  object.updateWorldMatrix(true, true);
  tmpBox.setFromObject(object);
  if (tmpBox.isEmpty()) return null;
  camera.updateMatrixWorld();
  tmpView.copy(camera.matrixWorldInverse);
  tmpProjView.multiplyMatrices(camera.projectionMatrix, tmpView);

  let x1 = Infinity;
  let y1 = Infinity;
  let x2 = -Infinity;
  let y2 = -Infinity;
  let visible = 0;
  for (let i = 0; i < 8; i++) {
    tmpCorner.set(
      i & 1 ? tmpBox.max.x : tmpBox.min.x,
      i & 2 ? tmpBox.max.y : tmpBox.min.y,
      i & 4 ? tmpBox.max.z : tmpBox.min.z,
    );
    // カメラ後方の隅は投影できないので除外（深度は view 空間の -z）
    const ve = tmpView.elements;
    const depth = -(ve[2] * tmpCorner.x + ve[6] * tmpCorner.y + ve[10] * tmpCorner.z + ve[14]);
    if (depth <= 0.05) continue;
    visible++;
    tmpCorner.applyMatrix4(tmpProjView);
    const sx = (tmpCorner.x * 0.5 + 0.5) * cssW;
    const sy = (-tmpCorner.y * 0.5 + 0.5) * cssH;
    if (sx < x1) x1 = sx;
    if (sx > x2) x2 = sx;
    if (sy < y1) y1 = sy;
    if (sy > y2) y2 = sy;
  }
  if (visible < 4) return null;
  const clamped: ScreenRect = {
    x1: Math.max(0, x1 - EDGE),
    y1: Math.max(0, y1 - EDGE),
    x2: Math.min(cssW, x2 + EDGE),
    y2: Math.min(cssH, y2 + EDGE),
  };
  if (clamped.x2 - clamped.x1 < 4 || clamped.y2 - clamped.y1 < 4) return null;
  return clamped;
}

/**
 * 各アンカーを画面上の無重なり位置へ移動する。
 * 投影がキャンバス外（エンジンがラベルを隠す）のアンカーは基準位置へ戻す。
 */
export function layoutLabels(
  items: LabelAnchorItem[],
  camera: THREE.PerspectiveCamera,
  renderer: THREE.WebGLRenderer,
  obstacles: ScreenRect[] = [],
): void {
  const el = renderer.domElement;
  const cssW = el.clientWidth > 1 ? el.clientWidth : 640;
  const cssH = el.clientHeight > 1 ? el.clientHeight : 400;
  if (cssW < 4 || cssH < 4) return;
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

  interface Frame {
    item: LabelAnchorItem;
    depth: number;
    x: number;
    y: number;
    halfW: number;
  }
  const frames: Frame[] = [];
  const measured = labelWidths(renderer, cssW, cssH);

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
    const x = (vx / halfW) * 0.5 * cssW + cssW * 0.5;
    const y = cssH * 0.5 - (vy / halfH) * 0.5 * cssH;
    if (x < 0 || x > cssW || y < 0 || y > cssH) {
      // エンジン側で「画面外 → 非表示」になるので基準位置のまま
      item.anchor.position.copy(base);
      continue;
    }
    const width = measured.get(item.label) ?? estimateWidth(item.label);
    frames.push({ item, depth, x, y, halfW: width / 2 });
  }

  // 短いラベル（「冷却水」など）は少し動くだけで別の部品に見えるので先に定位置を確保する。
  // 長いラベルは動かしても判別しやすいので、後から押し出されても問題ない（同幅は手前優先）。
  frames.sort((a, b) => a.halfW - b.halfW || a.depth - b.depth);

  const placed: ScreenRect[] = [];
  const allObstacles = obstacles.filter(
    (o) => o.x2 > 0 && o.y2 > 0 && o.x1 < cssW && o.y1 < cssH,
  );

  for (const f of frames) {
    const halfW = f.halfW;
    const minX = Math.min(cssW / 2, EDGE + halfW);
    const maxX = Math.max(cssW / 2, cssW - EDGE - halfW);
    const minY = LABEL_TOP + EDGE;
    const maxY = Math.max(minY, cssH - 8);
    const clampX = (v: number): number => Math.max(minX, Math.min(maxX, v));
    const clampY = (v: number): number => Math.max(minY, Math.min(maxY, v));

    const rectAt = (x: number, y: number): ScreenRect => ({
      x1: x - halfW,
      y1: y - LABEL_TOP,
      x2: x + halfW,
      y2: y - LABEL_GAP,
    });

    const isFree = (x: number, y: number): boolean => {
      const r = rectAt(x, y);
      for (const o of allObstacles) if (overlapArea(r, o) > 0) return false;
      for (const p of placed) if (overlapArea(r, p) > 0) return false;
      return true;
    };

    const baseX = clampX(f.x);
    const baseY = clampY(f.y);
    let chosenX = baseX;
    let chosenY = baseY;

    if (!isFree(baseX, baseY)) {
      interface Candidate {
        x: number;
        y: number;
        cost: number;
      }
      const candidates: Candidate[] = [];
      const push = (x: number, y: number, cost: number): void => {
        const cx = clampX(x);
        const cy = clampY(y);
        candidates.push({ x: cx, y: cy, cost: cost + Math.abs(cx - x) * 2 + Math.abs(cy - y) * 2 });
      };

      // 1) 縦方向のずらし（ラベルはアンカーの真上にあるので上下移動が最も自然）
      for (const k of [1, -1, 2, -2, 3, -3]) {
        const dy = k * ROW_STEP;
        push(baseX, baseY + dy, Math.abs(dy) * 1.15);
      }
      // 2) 既に置いたラベル／HUD の矩形から押し出す位置
      for (const r of [...placed, ...allObstacles]) {
        const left = r.x1 - CLEARANCE - halfW;
        const right = r.x2 + CLEARANCE + halfW;
        const above = r.y1 + LABEL_GAP - CLEARANCE; // ラベル下端が r.y1 の上
        const below = r.y2 + CLEARANCE + LABEL_TOP; // ラベル上端が r.y2 の下
        for (const x of [left, right]) {
          push(x, baseY, Math.abs(x - baseX) + 6);
          push(x, above, Math.abs(x - baseX) + Math.abs(above - baseY) + 10);
          push(x, below, Math.abs(x - baseX) + Math.abs(below - baseY) + 10);
        }
        push(baseX, above, Math.abs(above - baseY) * 1.1 + 6);
        push(baseX, below, Math.abs(below - baseY) * 1.1 + 6);
      }
      candidates.sort((a, b) => a.cost - b.cost);

      let found = false;
      for (const c of candidates) {
        if (isFree(c.x, c.y)) {
          chosenX = c.x;
          chosenY = c.y;
          found = true;
          break;
        }
      }
      if (!found) {
        // 置き場所がない（ラベル過密）: 重なり面積が最小の候補に逃がす（画面内は保証）
        let best = Infinity;
        const consider = (x: number, y: number): void => {
          const r = rectAt(x, y);
          let area = 0;
          for (const o of allObstacles) area += overlapArea(r, o) * 2;
          for (const p of placed) area += overlapArea(r, p);
          if (area < best) {
            best = area;
            chosenX = x;
            chosenY = y;
          }
        };
        consider(baseX, baseY);
        for (const c of candidates) consider(c.x, c.y);
      }
    }

    placed.push(rectAt(chosenX, chosenY));

    // 画面座標 → 同じ奥行きの世界座標
    const ndcX = (chosenX / cssW) * 2 - 1;
    const ndcY = 1 - (chosenY / cssH) * 2;
    tmpWorld
      .set(camX, camY, camZ)
      .addScaledVector(tmpForward, f.depth)
      .addScaledVector(tmpRight, ndcX * (f.depth * tanHalf) * aspect)
      .addScaledVector(tmpUp, ndcY * (f.depth * tanHalf));
    f.item.anchor.position.copy(tmpWorld);
  }
}
