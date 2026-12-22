import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import type { InteractiveProps } from '../types';

/**
 * 发动机章交互组件：四冲程 / 润滑油路 / 冷却・节温器。
 * 仅使用设计 token CSS 变量（--surface / --amber / --cyan / --green / --red / --fs-*），
 * SVG 一律 viewBox + width 100%，375px 宽不产生横向滚动。
 */

const JP_FONT = 'var(--font-sans, sans-serif)';

/* ================================================================== */
/* 0. 通用工具：reduced-motion 检测                                     */
/* ================================================================== */

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => setReduced(mq.matches);
    apply();
    if (mq.addEventListener) {
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
    // 旧版 Safari
    mq.addListener(apply);
    return () => mq.removeListener(apply);
  }, []);
  return reduced;
}

/* ================================================================== */
/* 1. 四冲程：角度 → 行程 / 气门 / 活塞 / 气体 纯函数                   */
/* ================================================================== */

export type StrokeKind = 'intake' | 'compression' | 'power' | 'exhaust';

export interface StrokeInfo {
  kind: StrokeKind;
  /** 0 = 吸気, 1 = 圧縮, 2 = 膨張, 3 = 排気 */
  index: number;
  titleJa: string;
  titleZh: string;
  /** 行程内进度 0..1 */
  progress: number;
  intakeOpen: boolean;
  exhaustOpen: boolean;
  /** 活塞位置：0 = 上死点, 1 = 下死点 */
  pistonPos: number;
  /** 活塞运动方向：-1 上行, +1 下行 */
  pistonDir: -1 | 1;
  /** 曲轴角（720° 循环内） */
  angle: number;
  /** 曲轴转了几圈（0 或 1，配合 angle/360） */
  rev: number;
  /** 循环内是否处于点火瞬间（膨胀行程起点附近） */
  spark: boolean;
}

const STROKE_META: { titleJa: string; titleZh: string }[] = [
  { titleJa: '吸気', titleZh: '进气' },
  { titleJa: '圧縮', titleZh: '压缩' },
  { titleJa: '膨張', titleZh: '膨胀（燃烧）' },
  { titleJa: '排気', titleZh: '排气' },
];

/**
 * 四冲程映射（0–720°）：
 * - 每个行程 180°；0–180 吸気、180–360 圧縮、360–540 膨張、540–720 排気；
 * - 进气门仅在吸気行程开、排气门仅在排気行程开（压缩/膨胀两门全关）；
 * - 活塞：吸気上行→下（0→1）、圧縮上行（1→0）、膨張下行（0→1）、排気上行（1→0）。
 */
export function fourStrokeAt(angleDeg: number): StrokeInfo {
  const twoPi = 720;
  const a = ((angleDeg % twoPi) + twoPi) % twoPi;
  const index = Math.min(3, Math.floor(a / 180));
  const progress = (a - index * 180) / 180;
  const meta = STROKE_META[index];

  if (index === 0) {
    // 吸気：活塞从上死点下行
    return {
      kind: 'intake',
      index,
      titleJa: meta.titleJa,
      titleZh: meta.titleZh,
      progress,
      intakeOpen: true,
      exhaustOpen: false,
      pistonPos: progress,
      pistonDir: 1,
      angle: a,
      rev: 0,
      spark: false,
    };
  }
  if (index === 1) {
    // 圧縮：活塞从下死点上行
    return {
      kind: 'compression',
      index,
      titleJa: meta.titleJa,
      titleZh: meta.titleZh,
      progress,
      intakeOpen: false,
      exhaustOpen: false,
      pistonPos: 1 - progress,
      pistonDir: -1,
      angle: a,
      rev: 0,
      spark: false,
    };
  }
  if (index === 2) {
    // 膨張：活塞从上死点下行
    return {
      kind: 'power',
      index,
      titleJa: meta.titleJa,
      titleZh: meta.titleZh,
      progress,
      intakeOpen: false,
      exhaustOpen: false,
      pistonPos: progress,
      pistonDir: 1,
      angle: a,
      rev: 1,
      spark: progress < 0.12,
    };
  }
  // 排気：活塞从下死点上行
  return {
    kind: 'exhaust',
    index,
    titleJa: meta.titleJa,
    titleZh: meta.titleZh,
    progress,
    intakeOpen: false,
    exhaustOpen: true,
    pistonPos: 1 - progress,
    pistonDir: -1,
    angle: a,
    rev: 1,
    spark: false,
  };
}

/* ================================================================== */
/* 2. 四冲程组件                                                      */
/* ================================================================== */

const FOUR_STROKE_SPEED = 90; // °/s，8 秒一圈（720°）

function FourStrokeInteractive(_props: InteractiveProps) {
  const reduced = usePrefersReducedMotion();
  const [angle, setAngle] = useState(0);
  const [playing, setPlaying] = useState(false);
  const rafRef = useRef<number | null>(null);
  const lastRef = useRef<number | null>(null);

  // 无限循环播放（尊重 reduced-motion：不自动播放）
  useEffect(() => {
    if (!playing || reduced) {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      lastRef.current = null;
      return;
    }
    const tick = (now: number) => {
      if (lastRef.current === null) lastRef.current = now;
      const dt = Math.min(0.05, (now - lastRef.current) / 1000);
      lastRef.current = now;
      setAngle((prev) => (prev + FOUR_STROKE_SPEED * dt) % 720);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      lastRef.current = null;
    };
  }, [playing, reduced]);

  const info = useMemo(() => fourStrokeAt(angle), [angle]);
  const cylinder = useMemo(() => fourStrokeGeometry(info.pistonPos, info.pistonDir, info.rev), [info.pistonPos, info.pistonDir, info.rev]);

  const gasColor =
    info.kind === 'intake'
      ? 'var(--cyan)'
      : info.kind === 'compression'
        ? 'var(--cyan)'
        : info.kind === 'power'
          ? 'var(--amber)'
          : 'var(--text-3)';
  const gasDesc =
    info.kind === 'intake'
      ? '新鮮な混合気（空気＋ガソリン）'
      : info.kind === 'compression'
        ? '圧縮された混合気'
        : info.kind === 'power'
          ? '燃焼ガス（高温・高圧）'
          : '排気ガス（燃焼後）';

  const revText = info.rev === 0 ? '1回転目' : '2回転目';

  return (
    <div
      className="interactive-engine interactive-engine-four"
      role="group"
      aria-label="4サイクル・エンジンの行程インタラクティブ"
    >
      <p className="engine-analogy muted" lang="ja">
        4つの行程は、自転車のペダルを2回転まわすようなもの。クランクシャフト2回転で1サイクル。
      </p>

      <div className="engine-four-stage">
        <svg
          viewBox="0 0 320 330"
          width="100%"
          role="img"
          aria-label={`エンジン断面図。現在${info.titleJa}行程、曲軸角${Math.round(info.angle)}度`}
          fontFamily={JP_FONT}
        >
          <defs>
            <marker id="eng4-arrow-amber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 Z" fill="var(--amber)" />
            </marker>
            <marker id="eng4-arrow-cyan" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 Z" fill="var(--cyan)" />
            </marker>
            <marker id="eng4-arrow-mute" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 Z" fill="var(--text-3)" />
            </marker>
          </defs>

          {/* シリンダー・ヘッド */}
          <rect x="70" y="16" width="180" height="42" rx="7" fill="var(--surface-2)" stroke="var(--text-2)" strokeWidth="1.5" />
          <text x="160" y="32" textAnchor="middle" fontSize="10" fill="var(--text-2)">シリンダー・ヘッド</text>

          {/* シリンダー・ブロック */}
          <rect x="70" y="58" width="180" height="150" rx="4" fill="var(--surface-2)" stroke="var(--text-2)" strokeWidth="1.5" />
          {/* シリンダー内腔 */}
          <rect x="106" y="58" width="108" height="146" fill="var(--surface)" stroke="var(--border)" strokeWidth="1.5" />

          {/* 燃焼室内のガス */}
          <rect
            x="107"
            y="59"
            width="106"
            height={Math.max(0, cylinder.pistonTop - 59)}
            fill={gasColor}
            fillOpacity={info.kind === 'exhaust' ? 0.16 : 0.22}
            stroke="none"
          />
          {/* ガスの流れ矢印 */}
          {info.kind === 'intake' && (
            <path
              d={`M107,${cylinder.pistonTop - 6} L107,${Math.max(66, cylinder.pistonTop - 32)}`}
              fill="none"
              stroke="var(--cyan)"
              strokeWidth="1.8"
              markerEnd="url(#eng4-arrow-cyan)"
            />
          )}
          {info.kind === 'exhaust' && (
            <path
              d={`M213,${Math.max(66, cylinder.pistonTop - 32)} L213,${cylinder.pistonTop - 6}`}
              fill="none"
              stroke="var(--text-3)"
              strokeWidth="1.8"
              markerEnd="url(#eng4-arrow-mute)"
            />
          )}
          {info.kind === 'compression' && (
            <g fill="var(--cyan)">
              <circle cx="124" cy={cylinder.pistonTop - 8} r="2" />
              <circle cx="138" cy={cylinder.pistonTop - 16} r="2" />
              <circle cx="152" cy={cylinder.pistonTop - 6} r="2" />
              <circle cx="166" cy={cylinder.pistonTop - 14} r="2" />
              <circle cx="180" cy={cylinder.pistonTop - 7} r="2" />
              <circle cx="196" cy={cylinder.pistonTop - 13} r="2" />
            </g>
          )}
          {info.kind === 'power' && (
            <path
              d={`M160,${Math.max(62, cylinder.pistonTop - 20)} L174,${Math.max(66, cylinder.pistonTop - 8)} L188,${Math.max(62, cylinder.pistonTop - 15)} L176,${Math.max(66, cylinder.pistonTop - 2)} L160,${Math.max(62, cylinder.pistonTop - 10)} L144,${Math.max(66, cylinder.pistonTop - 2)} L132,${Math.max(62, cylinder.pistonTop - 15)} L146,${Math.max(66, cylinder.pistonTop - 8)} Z`}
              fill="var(--amber)"
              fillOpacity="0.35"
              stroke="var(--amber)"
              strokeWidth="1.4"
            />
          )}

          {/* 吸気弁（左） */}
          <line x1="132" y1="34" x2="132" y2={info.intakeOpen ? 52 : 58} stroke={info.intakeOpen ? 'var(--cyan)' : 'var(--text-3)'} strokeWidth="2" />
          <rect x="122" y={info.intakeOpen ? 54 : 58} width="20" height="3.5" rx="1" fill={info.intakeOpen ? 'var(--cyan)' : 'var(--text-3)'} />
          <text x="92" y="30" textAnchor="middle" fontSize="9" fill="var(--cyan)">吸気弁</text>
          <text x="92" y="43" textAnchor="middle" fontSize="9" fill={info.intakeOpen ? 'var(--cyan)' : 'var(--text-3)'}>
            {info.intakeOpen ? '開' : '閉'}
          </text>

          {/* 排気弁（右） */}
          <line x1="188" y1="34" x2="188" y2={info.exhaustOpen ? 52 : 58} stroke={info.exhaustOpen ? 'var(--amber)' : 'var(--text-3)'} strokeWidth="2" />
          <rect x="178" y={info.exhaustOpen ? 54 : 58} width="20" height="3.5" rx="1" fill={info.exhaustOpen ? 'var(--amber)' : 'var(--text-3)'} />
          <text x="228" y="30" textAnchor="middle" fontSize="9" fill="var(--amber)">排気弁</text>
          <text x="228" y="43" textAnchor="middle" fontSize="9" fill={info.exhaustOpen ? 'var(--amber)' : 'var(--text-3)'}>
            {info.exhaustOpen ? '開' : '閉'}
          </text>

          {/* スパーク・プラグ */}
          <rect x="155" y="4" width="10" height="22" rx="2" fill="var(--surface-3)" stroke="var(--text-2)" strokeWidth="1" />
          <line x1="160" y1="26" x2="160" y2="48" stroke={info.spark ? 'var(--amber)' : 'var(--text-3)'} strokeWidth="1.4" />
          {info.spark && (
            <g stroke="var(--amber)" strokeWidth="1.4">
              <line x1="160" y1="48" x2="153" y2="58" />
              <line x1="160" y1="48" x2="167" y2="58" />
              <line x1="160" y1="48" x2="160" y2="60" />
            </g>
          )}

          {/* ピストン */}
          <rect
            x={cylinder.pistonX}
            y={cylinder.pistonTop}
            width={cylinder.pistonW}
            height="26"
            rx="3"
            fill="var(--surface-3)"
            stroke="var(--text)"
            strokeWidth="1.4"
          />
          <line x1={cylinder.pistonX + 2} y1={cylinder.pistonTop + 5} x2={cylinder.pistonX + cylinder.pistonW - 2} y2={cylinder.pistonTop + 5} stroke="var(--cyan)" strokeWidth="1.1" />
          <line x1={cylinder.pistonX + 2} y1={cylinder.pistonTop + 9} x2={cylinder.pistonX + cylinder.pistonW - 2} y2={cylinder.pistonTop + 9} stroke="var(--cyan)" strokeWidth="1.1" />
          <circle cx="160" cy={cylinder.pistonTop + 19} r="2.6" fill="var(--text-2)" />

          {/* 上下死点のラベル */}
          <text x="222" y="72" fontSize="8.5" fill="var(--text-3)">上死点</text>
          <text x="222" y="200" fontSize="8.5" fill="var(--text-3)">下死点</text>

          {/* コンロッド */}
          <line
            x1="160"
            y1={cylinder.pistonTop + 19}
            x2={cylinder.crankPinX}
            y2={cylinder.crankPinY}
            stroke="var(--text)"
            strokeWidth="4"
            strokeLinecap="round"
          />

          {/* クランクシャフト円 */}
          <circle cx="160" cy="286" r="52" fill="var(--surface-2)" stroke="var(--border)" strokeWidth="1.5" />
          <circle cx="160" cy="286" r="38" fill="none" stroke="var(--border-soft)" strokeWidth="1" strokeDasharray="4 4" />
          {/* クランクウェブ */}
          <line
            x1="160"
            y1="286"
            x2={cylinder.crankPinX}
            y2={cylinder.crankPinY}
            stroke="var(--text-2)"
            strokeWidth="7"
            strokeLinecap="round"
          />
          {/* 回転方向の矢印 */}
          <path
            d="M208,306 A 52 52 0 0 1 196,322"
            fill="none"
            stroke="var(--cyan)"
            strokeWidth="2"
            markerEnd="url(#eng4-arrow-cyan)"
          />
          <circle cx="160" cy="286" r="6" fill="var(--text-2)" />
          <circle cx={cylinder.crankPinX} cy={cylinder.crankPinY} r="4.5" fill="var(--amber)" />
          <text x="160" y="326" textAnchor="middle" fontSize="10" fill="var(--text-2)">クランクシャフト</text>
        </svg>
      </div>

      {/* 状態表示 */}
      <div className="engine-status-grid" role="group" aria-label="現在の状態">
        <div className="engine-status-item">
          <span className="engine-status-label">行程</span>
          <span className="engine-status-value engine-status-value--strong" lang="ja">
            {info.titleJa} <span className="muted">（{info.titleZh}）</span>
          </span>
        </div>
        <div className="engine-status-item">
          <span className="engine-status-label">曲軸角</span>
          <span className="engine-status-value mono">{Math.round(info.angle)}° / 720°（{revText}）</span>
        </div>
        <div className="engine-status-item">
          <span className="engine-status-label">吸気弁</span>
          <span className={`engine-status-value ${info.intakeOpen ? 'engine-status-value--open' : ''}`} lang="ja">
            {info.intakeOpen ? '開（吸い込む）' : '閉'}
          </span>
        </div>
        <div className="engine-status-item">
          <span className="engine-status-label">排気弁</span>
          <span className={`engine-status-value ${info.exhaustOpen ? 'engine-status-value--open-amber' : ''}`} lang="ja">
            {info.exhaustOpen ? '開（吐き出す）' : '閉'}
          </span>
        </div>
        <div className="engine-status-item">
          <span className="engine-status-label">ピストン</span>
          <span className="engine-status-value" lang="ja">
            {info.pistonDir > 0 ? '下降' : '上昇'}（{Math.round(info.pistonPos * 100)}%）
          </span>
        </div>
        <div className="engine-status-item engine-status-item--gas">
          <span className="engine-status-label">シリンダー内のガス</span>
          <span className="engine-status-value" lang="ja">
            <span className="engine-gas-dot" style={{ background: gasColor }} aria-hidden="true" />
            {gasDesc}
          </span>
        </div>
      </div>

      <p className="engine-live" aria-live="polite" lang="ja">
        {info.titleJa}行程、クランクシャフト{revText}、ピストン{info.pistonDir > 0 ? '下降' : '上昇'}
      </p>

      {/* 操作 */}
      <div className="engine-controls">
        <label className="engine-slider-label" htmlFor="engine-four-angle" lang="ja">
          曲軸角（0–720°）
        </label>
        <input
          id="engine-four-angle"
          type="range"
          className="engine-slider"
          min={0}
          max={720}
          step={1}
          value={Math.round(info.angle)}
          aria-label="曲軸角を0度から720度で操作"
          aria-valuetext={`${Math.round(info.angle)}度、${info.titleJa}行程`}
          onChange={(e) => setAngle(Number(e.target.value))}
        />
        <div className="engine-btn-row">
          <button
            type="button"
            className="engine-btn"
            onClick={() => setPlaying((p) => !p)}
            disabled={reduced}
            aria-pressed={playing}
            title={reduced ? '動きを減らす設定では自動再生しません' : undefined}
          >
            {playing ? '⏸ 一時停止' : '▶ 再生'}
          </button>
          <button
            type="button"
            className="engine-btn"
            onClick={() => {
              setPlaying(false);
              setAngle(0);
            }}
          >
            ⟲ 0°に戻す
          </button>
          <button
            type="button"
            className="engine-btn"
            onClick={() => {
              setPlaying(false);
              setAngle((a) => (Math.floor(a / 180) + 1) % 4 * 180);
            }}
          >
            次の行程へ ›
          </button>
        </div>
        {reduced && (
          <p className="engine-note muted" lang="ja">
            自動再生を無効にしています。「次の行程へ」で1行程ずつ確認できます。
          </p>
        )}
      </div>

      <ol className="engine-stroke-list" aria-label="4つの行程">
        {STROKE_META.map((m, i) => (
          <li
            key={m.titleJa}
            className={`engine-stroke-step ${i === info.index ? 'engine-stroke-step--active' : ''}`}
            aria-current={i === info.index ? 'step' : undefined}
          >
            <span className="engine-stroke-no mono">{i + 1}</span>
            <span className="engine-stroke-name" lang="ja">{m.titleJa}</span>
            <span className="engine-stroke-angle mono">{i * 180}–{(i + 1) * 180}°</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/**
 * 曲柄滑块几何（SVG 坐标系：y 向下）。
 * 曲柄中心 (160, 286)，曲柄半径 r=46；活塞销在上死点时 y=79，下死点 y=171。
 * 活塞位置 0=上死点、1=下死点；曲轴按顺时针旋转：
 *  - 第 1 圈（吸気下行 / 圧縮上行）：下行时曲柄销在右侧（sinθ>0），上行时在左侧；
 *  - 第 2 圈（膨張下行 / 排気上行）：同样按方向分左右。
 * 即：曲柄销 x = 160 + dir · r · sinθ，y = 286 − r · cosθ，cosθ = 1 − 2·pos。
 * 下行（dir=+1）曲柄销在右，上行（dir=−1）在左——保证一个循环内曲柄走完一整圈。
 */
function fourStrokeGeometry(pistonPos: number, pistonDir: -1 | 1, _rev: number) {
  const r = 46;
  const cx = 160;
  const cy = 286;
  const pistonW = 96;
  const pistonX = cx - pistonW / 2;
  const pinTop = 79;
  const pinBottom = pinTop + 2 * r;
  const pistonPinY = pinTop + (pinBottom - pinTop) * pistonPos;
  const pistonTop = pistonPinY - 19;
  const cosT = 1 - 2 * pistonPos;
  const sinT = Math.sqrt(Math.max(0, 1 - cosT * cosT));
  const crankPinX = cx + pistonDir * r * sinT;
  const crankPinY = cy - r * cosT;
  return { pistonX, pistonW, pistonTop, crankPinX, crankPinY };
}

/* ================================================================== */
/* 3. 潤滑油路：节点 / 作用 数据与组件                                 */
/* ================================================================== */

interface LubeRole {
  labelJa: string;
  labelZh: string;
}

interface LubeNode {
  id: string;
  nameJa: string;
  nameZh: string;
  /** SVG 中的坐标（节点中心） */
  x: number;
  y: number;
  roles: LubeRole[];
  descJa: string;
  descZh: string;
}

const LUBE_NODES: LubeNode[] = [
  {
    id: 'pan',
    nameJa: 'オイル・パン',
    nameZh: '油底壳',
    x: 56,
    y: 232,
    roles: [{ labelJa: '貯蔵', labelZh: '储存机油' }],
    descJa: 'エンジン下部にたまったオイルを貯めておく。ここから循環が始まる。',
    descZh: '储存发动机下部积存的机油，是循环的起点。',
  },
  {
    id: 'pump',
    nameJa: 'オイル・ポンプ',
    nameZh: '机油泵',
    x: 56,
    y: 152,
    roles: [{ labelJa: '圧送', labelZh: '加压输送' }],
    descJa: 'エンジンの回転で動き、オイル・パンのオイルを吸い上げて圧力をかけて送る。',
    descZh: '由发动机旋转带动，吸起油底壳的机油并加压送出。',
  },
  {
    id: 'filter',
    nameJa: 'オイル・フィルタ',
    nameZh: '机油滤清器',
    x: 56,
    y: 76,
    roles: [{ labelJa: 'ろ過', labelZh: '过滤' }],
    descJa: 'オイルの中の金属粉や汚れを取り除く。冷やすのはオイル・クーラ。',
    descZh: '滤除机油中的金属粉末和污物；冷却机油的是机油冷却器（オイル・クーラ）。',
  },
  {
    id: 'parts',
    nameJa: '各潤滑部',
    nameZh: '各润滑部位',
    x: 212,
    y: 92,
    roles: [
      { labelJa: '潤滑', labelZh: '润滑（减摩）' },
      { labelJa: '冷却', labelZh: '冷却' },
      { labelJa: '密封', labelZh: '密封' },
      { labelJa: '洗浄', labelZh: '清洗' },
      { labelJa: '防錆', labelZh: '防锈' },
    ],
    descJa: 'クランクシャフト・カムシャフトの軸受、ピストン、シリンダー壁、バルブ機構などを潤滑する。オイルの5つの働き：潤滑・冷却・密封・洗浄・防錆。',
    descZh: '润滑曲轴、凸轮轴轴承、活塞、气缸壁、气门机构等。机油的五大作用：润滑、冷却、密封、清洗、防锈。',
  },
  {
    id: 'cooler',
    nameJa: 'オイル・クーラ',
    nameZh: '机油冷却器',
    x: 212,
    y: 152,
    roles: [{ labelJa: '冷却', labelZh: '冷却机油' }],
    descJa: 'オイルの温度が上がりすぎないように冷やす。',
    descZh: '防止机油温度过高，对机油进行冷却。',
  },
  {
    id: 'drain',
    nameJa: '回油（重力）',
    nameZh: '重力回流',
    x: 212,
    y: 232,
    roles: [{ labelJa: '戻り', labelZh: '回到油底壳' }],
    descJa: '潤滑部を潤したオイルは重力でオイル・パンへ戻る。',
    descZh: '润滑后的机油靠重力回到油底壳。',
  },
];

/** 油路顺序：pan → pump → filter → parts → drain → pan */
const LUBE_ORDER = ['pan', 'pump', 'filter', 'parts', 'drain'] as const;

function LubeInteractive(_props: InteractiveProps) {
  const reduced = usePrefersReducedMotion();
  const [step, setStep] = useState(0);
  const [selectedId, setSelectedId] = useState<string>('pan');
  const [auto, setAuto] = useState(false);

  useEffect(() => {
    if (!auto || reduced) return;
    const timer = window.setInterval(() => {
      setStep((s) => (s + 1) % LUBE_ORDER.length);
    }, 1200);
    return () => window.clearInterval(timer);
  }, [auto, reduced]);

  // 自动步进时同步选中节点
  useEffect(() => {
    if (auto && !reduced) setSelectedId(LUBE_ORDER[step]);
  }, [step, auto, reduced]);

  const selected = LUBE_NODES.find((n) => n.id === selectedId) ?? LUBE_NODES[0];
  const activeId = LUBE_ORDER[step];

  const goto = (idx: number) => {
    const n = ((idx % LUBE_ORDER.length) + LUBE_ORDER.length) % LUBE_ORDER.length;
    setAuto(false);
    setStep(n);
    setSelectedId(LUBE_ORDER[n]);
  };

  const isActive = (id: string) => LUBE_ORDER[step] === id;

  const nodeById = (id: string) => LUBE_NODES.find((n) => n.id === id)!;

  return (
    <div
      className="interactive-engine interactive-engine-lube"
      role="group"
      aria-label="潤滑装置のオイルの流れインタラクティブ"
    >
      <p className="engine-analogy muted" lang="ja">
        オイル・パン → オイル・ポンプ → オイル・フィルタ → 各潤滑部 → 回油、の順に循環する。
      </p>

      <div className="engine-lube-stage">
        <svg
          viewBox="0 0 320 280"
          width="100%"
          role="img"
          aria-label={`潤滑油路の図。現在の流れ：${nodeById(activeId).nameJa}`}
          fontFamily={JP_FONT}
        >
          <defs>
            <marker id="lube-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 Z" fill="var(--amber)" />
            </marker>
            <marker id="lube-arrow-soft" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 Z" fill="var(--border)" />
            </marker>
          </defs>

          {/* 回路の線（左列 上向き、右列 下向き） */}
          <g fill="none" stroke="var(--border)" strokeWidth="3" strokeLinecap="round">
            <path d="M56,214 L56,170" markerEnd="url(#lube-arrow-soft)" />
            <path d="M56,134 L56,94" markerEnd="url(#lube-arrow-soft)" />
            <path d="M74,76 L190,84" markerEnd="url(#lube-arrow-soft)" />
            <path d="M212,112 L212,134" markerEnd="url(#lube-arrow-soft)" />
            <path d="M212,170 L212,212" markerEnd="url(#lube-arrow-soft)" />
            <path d="M190,232 L74,232" markerEnd="url(#lube-arrow-soft)" />
          </g>

          {/* アクティブな流れのハイライト */}
          {activeId === 'pan' && (
            <path d="M56,214 L56,170" fill="none" stroke="var(--amber)" strokeWidth="3.5" markerEnd="url(#lube-arrow)" />
          )}
          {activeId === 'pump' && (
            <path d="M56,134 L56,94" fill="none" stroke="var(--amber)" strokeWidth="3.5" markerEnd="url(#lube-arrow)" />
          )}
          {activeId === 'filter' && (
            <path d="M74,76 L190,84" fill="none" stroke="var(--amber)" strokeWidth="3.5" markerEnd="url(#lube-arrow)" />
          )}
          {activeId === 'parts' && (
            <path d="M212,112 L212,134" fill="none" stroke="var(--amber)" strokeWidth="3.5" markerEnd="url(#lube-arrow)" />
          )}
          {activeId === 'drain' && (
            <>
              <path d="M212,170 L212,212" fill="none" stroke="var(--amber)" strokeWidth="3.5" markerEnd="url(#lube-arrow)" />
              <path d="M190,232 L74,232" fill="none" stroke="var(--amber)" strokeWidth="3.5" markerEnd="url(#lube-arrow)" />
            </>
          )}

          {/* ノード */}
          {LUBE_NODES.map((n) => {
            const active = n.id === activeId;
            const chosen = n.id === selectedId;
            return (
              <g
                key={n.id}
                className={`engine-lube-node ${chosen ? 'engine-lube-node--selected' : ''}`}
                onClick={() => setSelectedId(n.id)}
                style={{ cursor: 'pointer' }}
              >
                <rect
                  x={n.x - 46}
                  y={n.y - 18}
                  width="92"
                  height="36"
                  rx="8"
                  fill={active ? 'var(--amber-soft)' : 'var(--surface-2)'}
                  stroke={active ? 'var(--amber)' : chosen ? 'var(--cyan)' : 'var(--border)'}
                  strokeWidth={active ? 2 : 1.2}
                />
                <text x={n.x} y={n.y - 3} textAnchor="middle" fontSize="9.5" fill={active ? 'var(--amber)' : 'var(--text)'}>
                  {n.nameJa}
                </text>
                <text x={n.x} y={n.y + 10} textAnchor="middle" fontSize="8.5" fill="var(--text-2)">
                  {n.nameZh}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <p className="engine-live" aria-live="polite" lang="ja">
        ステップ {step + 1} / {LUBE_ORDER.length}：{nodeById(activeId).nameJa}
      </p>

      <div className="engine-controls">
        <div className="engine-btn-row">
          <button type="button" className="engine-btn" onClick={() => goto(step - 1)} aria-label="前のステップへ">
            ‹ 前へ
          </button>
          <button type="button" className="engine-btn" onClick={() => goto(step + 1)} aria-label="次のステップへ">
            次へ ›
          </button>
          <button
            type="button"
            className="engine-btn"
            onClick={() => setAuto((a) => !a)}
            disabled={reduced}
            aria-pressed={auto}
            title={reduced ? '動きを減らす設定では自動再生しません' : undefined}
          >
            {auto ? '⏸ 一時停止' : '▶ 自動'}
          </button>
        </div>
        {reduced && (
          <p className="engine-note muted" lang="ja">
            自動再生を無効にしています。「次へ」で1ステップずつ確認できます。
          </p>
        )}
      </div>

      <ol className="engine-lube-steps" aria-label="オイルの流れの順番">
        {LUBE_ORDER.map((id, i) => {
          const n = nodeById(id);
          const active = i === step;
          return (
            <li key={id}>
              <button
                type="button"
                className={`engine-lube-step-btn ${active ? 'engine-lube-step-btn--active' : ''}`}
                onClick={() => goto(i)}
                aria-current={active ? 'step' : undefined}
              >
                <span className="mono engine-stroke-no">{i + 1}</span>
                <span>{n.nameJa}</span>
              </button>
            </li>
          );
        })}
      </ol>

      {/* 選択部品の説明と役割 */}
      <div className="engine-role-card" aria-live="polite">
        <div className="engine-role-head">
          <strong lang="ja">{selected.nameJa}</strong>
          <span className="muted">{selected.nameZh}</span>
        </div>
        <p className="engine-role-desc" lang="ja">{selected.descJa}</p>
        <p className="engine-role-desc muted">{selected.descZh}</p>
        <div className="engine-role-chips" aria-label="役割">
          {selected.roles.map((r) => (
            <span key={r.labelJa} className="badge badge-cyan" lang="ja">
              {r.labelJa} <span className="muted">· {r.labelZh}</span>
            </span>
          ))}
        </div>
      </div>

      <p className="engine-tags muted" lang="ja">
        オイルの5つの働き：潤滑・冷却・密封・洗浄・防錆（部品をクリックすると役割を表示）
      </p>
    </div>
  );
}

/* ================================================================== */
/* 4. 冷却・サーモスタット：水温 → 開度 / 回路 / 沸点 純関数           */
/* ================================================================== */

export interface CoolingState {
  temp: number;
  /** サーモスタット開度 0..1 */
  opening: number;
  /** ラジエータへの水路（サーモスタット開）の流量 0..1 */
  radiatorFlow: number;
  /** バイパス水路（エンジン内循環）の流量 0..1 */
  bypassFlow: number;
  /** 水温 > 100℃ のオーバーヒート警告 */
  overheat: boolean;
  /** 加圧キャップによる沸点（℃）：約 1.27 bar ≈ 127℃ → 表示は 120℃ 超 */
  boilingPoint: number;
}

/**
 * 冷却状態マッピング：
 * - サーモスタットは 82℃ で開き始め、95℃ で全開（一般的な自動車用の目安）；
 * - バイパス流量 = 1 − 開度、ラジエータ流量 = 開度；
 * - ラジエータ・キャップは系内圧力を上げるので沸点 ≈ 127℃（大気圧 100℃）；
 * - 水温 > 100℃ でオーバーヒート警告（常用水温 80–90℃、100℃ 超は異常域）。
 */
export function coolingAt(temp: number): CoolingState {
  const t = Math.max(20, Math.min(110, temp));
  const openStart = 82;
  const openFull = 95;
  const raw = (t - openStart) / (openFull - openStart);
  const opening = Math.max(0, Math.min(1, raw));
  const overheat = t > 100;
  const boilingPoint = 127; // 加圧キャップ（約 0.9 bar 加圧）での沸点上昇
  return {
    temp: t,
    opening,
    radiatorFlow: opening,
    bypassFlow: 1 - opening,
    overheat,
    boilingPoint,
  };
}

/* ================================================================== */
/* 5. 冷却・サーモスタット 组件                                       */
/* ================================================================== */

function CoolingInteractive(_props: InteractiveProps) {
  const [temp, setTemp] = useState(80);
  const [predicted, setPredicted] = useState<'open' | 'closed' | null>(null);
  const state = useMemo(() => coolingAt(temp), [temp]);
  const openPct = Math.round(state.opening * 100);

  const thermostatOpen = state.opening > 0.5;

  return (
    <div
      className="interactive-engine interactive-engine-cooling"
      role="group"
      aria-label="冷却装置とサーモスタットのインタラクティブ"
    >
      {/* POE 予想 */}
      {predicted === null ? (
        <div className="engine-poe">
          <p className="engine-poe-q" lang="ja">
            水温が低いとき、ラジエータへ行く水路を閉じるのはどれ？（予想してからスライダーを動かそう）
          </p>
          <div className="engine-btn-row" role="group" aria-label="予想を選ぶ">
            <button type="button" className="engine-btn" onClick={() => setPredicted('closed')}>
              サーモスタットが閉じる
            </button>
            <button type="button" className="engine-btn" onClick={() => setPredicted('open')}>
              ラジエータ・キャップが閉じる
            </button>
          </div>
        </div>
      ) : (
        <p className="engine-poe-feedback" lang="ja" role="status">
          {predicted === 'closed'
            ? '◎ 予想：サーモスタット。水温が低いとサーモスタットがラジエータへの水路を閉じ、エンジン内だけ（バイパス水路）で循環させて早く温める。下のスライダーで確認しよう。'
            : '△ 予想：ラジエータ・キャップ。実は水温低時にラジエータへの水路を閉じるのはサーモスタット。ラジエータ・キャップは圧力弁で沸点を上げる部品。下のスライダーで確認しよう。'}
        </p>
      )}

      <div className="engine-cool-stage">
        <svg
          viewBox="0 0 320 280"
          width="100%"
          role="img"
          aria-label={`冷却回路の図。水温${temp}℃、サーモスタット開度${openPct}%`}
          fontFamily={JP_FONT}
        >
          <defs>
            <marker id="cool-arrow-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 Z" fill="var(--cyan)" />
            </marker>
            <marker id="cool-arrow-amber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 Z" fill="var(--amber)" />
            </marker>
            <marker id="cool-arrow-red" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 Z" fill="var(--red)" />
            </marker>
          </defs>

          {/* エンジン（ウォータ・ジャケット） */}
          <rect x="28" y="92" width="120" height="104" rx="10" fill="var(--surface-2)" stroke="var(--text-2)" strokeWidth="1.5" />
          <rect x="38" y="102" width="100" height="84" rx="8" fill="var(--surface)" stroke="var(--border)" strokeWidth="1" />
          <text x="88" y="136" textAnchor="middle" fontSize="10" fill="var(--text)" lang="ja">エンジン</text>
          <text x="88" y="152" textAnchor="middle" fontSize="8.5" fill="var(--text-2)" lang="ja">ウォータ・ジャケット</text>
          {/* 水温表示 */}
          <text
            x="88"
            y="174"
            textAnchor="middle"
            fontSize="13"
            fontWeight="700"
            fill={state.overheat ? 'var(--red)' : 'var(--cyan)'}
          >
            {temp}℃
          </text>

          {/* サーモスタット（中央下） */}
          <g>
            <rect x="140" y="176" width="52" height="26" rx="6" fill={thermostatOpen ? 'var(--amber-soft)' : 'var(--surface-3)'} stroke={thermostatOpen ? 'var(--amber)' : 'var(--border)'} strokeWidth="1.5" />
            <text x="166" y="188" textAnchor="middle" fontSize="8.5" fill={thermostatOpen ? 'var(--amber)' : 'var(--text-2)'} lang="ja">サーモスタット</text>
            <text x="166" y="198" textAnchor="middle" fontSize="8" fill="var(--text-2)">{openPct}% 開</text>
            {/* 弁の開閉イメージ */}
            <line x1="144" y1="190" x2="144" y2={thermostatOpen ? 182 : 198} stroke={thermostatOpen ? 'var(--amber)' : 'var(--text-3)'} strokeWidth="2" />
          </g>

          {/* ラジエータ（右） */}
          <rect x="220" y="72" width="72" height="120" rx="8" fill="var(--surface-2)" stroke="var(--text-2)" strokeWidth="1.5" />
          <g stroke="var(--border)" strokeWidth="1.2">
            <line x1="230" y1="84" x2="230" y2="180" />
            <line x1="242" y1="84" x2="242" y2="180" />
            <line x1="256" y1="84" x2="256" y2="180" />
            <line x1="270" y1="84" x2="270" y2="180" />
            <line x1="284" y1="84" x2="284" y2="180" />
          </g>
          <text x="256" y="98" textAnchor="middle" fontSize="10" fill="var(--text)" lang="ja">ラジエータ</text>
          <text x="256" y="114" textAnchor="middle" fontSize="8.5" fill="var(--text-2)">放熱（走行風・ファン）</text>
          {/* ラジエータ・キャップ */}
          <rect x="244" y="58" width="24" height="14" rx="3" fill="var(--surface-3)" stroke="var(--amber)" strokeWidth="1.5" />
          <text x="256" y="50" textAnchor="middle" fontSize="8.5" fill="var(--amber)" lang="ja">キャップ</text>
          <text x="256" y="32" textAnchor="middle" fontSize="8.5" fill="var(--text-2)">沸点 ≈ {state.boilingPoint}℃</text>
          <text x="256" y="20" textAnchor="middle" fontSize="8" fill="var(--text-3)">（大気圧 100℃）</text>

          {/* ウォータ・ポンプ */}
          <circle cx="88" cy="220" r="18" fill="var(--surface-2)" stroke="var(--text-2)" strokeWidth="1.5" />
          <text x="88" y="218" textAnchor="middle" fontSize="8" fill="var(--text)" lang="ja">ウォータ</text>
          <text x="88" y="229" textAnchor="middle" fontSize="8" fill="var(--text)" lang="ja">ポンプ</text>

          {/* 回路：エンジン → ポンプ */}
          <path d="M88,196 L88,200" fill="none" stroke="var(--cyan)" strokeWidth="2.5" />
          {/* 回路：ポンプ → サーモスタット */}
          <path d="M106,220 L150,202" fill="none" stroke={thermostatOpen ? 'var(--amber)' : 'var(--cyan)'} strokeWidth="2.5" markerEnd={thermostatOpen ? 'url(#cool-arrow-amber)' : 'url(#cool-arrow-blue)'} />
          {/* 回路：サーモスタット → ラジエータ（開時のみ） */}
          <path
            d="M192,186 L220,150"
            fill="none"
            stroke={thermostatOpen ? 'var(--amber)' : 'var(--border)'}
            strokeWidth={thermostatOpen ? 3 : 2}
            strokeDasharray={thermostatOpen ? undefined : '4 4'}
            markerEnd={thermostatOpen ? 'url(#cool-arrow-amber)' : undefined}
          />
          {/* 回路：ラジエータ → エンジン（開時のみ） */}
          <path
            d="M220,120 L148,110"
            fill="none"
            stroke={thermostatOpen ? 'var(--amber)' : 'var(--border)'}
            strokeWidth={thermostatOpen ? 3 : 2}
            strokeDasharray={thermostatOpen ? undefined : '4 4'}
            markerEnd={thermostatOpen ? 'url(#cool-arrow-amber)' : undefined}
          />
          {/* バイパス水路：サーモスタット → エンジン（閉時のみ） */}
          <path
            d="M148,196 L148,170 L88,170"
            fill="none"
            stroke={thermostatOpen ? 'var(--border)' : 'var(--cyan)'}
            strokeWidth={thermostatOpen ? 2 : 3}
            strokeDasharray={thermostatOpen ? '4 4' : undefined}
            markerEnd={thermostatOpen ? undefined : 'url(#cool-arrow-blue)'}
          />
          <text x="118" y="164" textAnchor="middle" fontSize="8" fill={thermostatOpen ? 'var(--text-3)' : 'var(--cyan)'} lang="ja">バイパス水路</text>

          {/* 冷却水の温度色ドット */}
          <circle cx="88" cy="196" r="3" fill={state.overheat ? 'var(--red)' : 'var(--cyan)'} />

          {/* 回路ラベルの強調 */}
          <text x="230" y="210" textAnchor="middle" fontSize="8.5" fill={thermostatOpen ? 'var(--amber)' : 'var(--text-3)'} lang="ja">
            {thermostatOpen ? 'ラジエータ回路 ON' : 'ラジエータ回路 OFF'}
          </text>
          <text x="70" y="262" textAnchor="middle" fontSize="8.5" fill={thermostatOpen ? 'var(--text-3)' : 'var(--cyan)'} lang="ja">
            {thermostatOpen ? 'バイパス OFF' : 'バイパス回路 ON'}
          </text>
        </svg>
      </div>

      {/* 過熱警告 */}
      {state.overheat && (
        <div className="engine-warning" role="alert" lang="ja">
          ⚠ オーバーヒート警告（100℃超）：冷却水不足やファン／サーモスタット故障の原因。冷却水の量を点検しよう。
        </div>
      )}

      <p className="engine-live" aria-live="polite" lang="ja">
        {temp}℃、サーモスタット{openPct}%開、{thermostatOpen ? 'ラジエータ回路が流れる' : 'バイパス回路のみでエンジン内を循環'}
        {state.overheat ? '、オーバーヒート警告' : ''}
      </p>

      <div className="engine-controls">
        <label className="engine-slider-label" htmlFor="engine-cool-temp" lang="ja">
          水温（冷却水の温度）：{temp}℃
        </label>
        <input
          id="engine-cool-temp"
          type="range"
          className="engine-slider"
          min={20}
          max={110}
          step={1}
          value={temp}
          aria-label="冷却水の温度を20度から110度で操作"
          aria-valuetext={`${temp}度、サーモスタット開度${openPct}パーセント`}
          onChange={(e) => setTemp(Number(e.target.value))}
        />
        <div className="engine-scale-row muted mono" aria-hidden="true">
          <span>20℃</span>
          <span>82℃ 開き始め</span>
          <span>95℃ 全開</span>
          <span>110℃</span>
        </div>
      </div>

      <div className="engine-status-grid" role="group" aria-label="冷却の状態">
        <div className="engine-status-item">
          <span className="engine-status-label" lang="ja">サーモスタット</span>
          <span className="engine-status-value" lang="ja">
            {state.opening === 0 ? '閉（0%）' : state.opening === 1 ? '全開（100%）' : `途中（${openPct}%）`}
          </span>
        </div>
        <div className="engine-status-item">
          <span className="engine-status-label" lang="ja">ラジエータ水路</span>
          <span className={`engine-status-value ${thermostatOpen ? 'engine-status-value--open-amber' : ''}`} lang="ja">
            {thermostatOpen ? '流れる（開）' : '閉じて流れない'}
          </span>
        </div>
        <div className="engine-status-item">
          <span className="engine-status-label" lang="ja">バイパス水路</span>
          <span className={`engine-status-value ${!thermostatOpen ? 'engine-status-value--open' : ''}`} lang="ja">
            {!thermostatOpen ? 'エンジン内を循環' : '閉'}
          </span>
        </div>
        <div className="engine-status-item">
          <span className="engine-status-label" lang="ja">沸点（キャップ加圧）</span>
          <span className="engine-status-value" lang="ja">100℃ → 約 {state.boilingPoint}℃</span>
        </div>
      </div>

      <p className="engine-tags muted" lang="ja">
        サーモスタット＝水温でラジエータ水路を開閉／ラジエータ・キャップ＝圧力弁で沸点を上げる
      </p>
    </div>
  );
}

/* ================================================================== */
/* 6. 注册表                                                          */
/* ================================================================== */

export default {
  'engine-four-stroke': FourStrokeInteractive,
  'engine-lubrication': LubeInteractive,
  'engine-cooling': CoolingInteractive,
} satisfies Record<string, ComponentType<InteractiveProps>>;
