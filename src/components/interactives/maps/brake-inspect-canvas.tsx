import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentType } from 'react';
import type { InteractiveProps } from '../types';

/* ------------------------------------------------------------------ */
/* 公用：动效降级 / 小工具                                              */
/* ------------------------------------------------------------------ */

/** 尊重 prefers-reduced-motion（无 matchMedia 的环境按 false 处理）。 */
function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(mq.matches);
    sync();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', sync);
      return () => mq.removeEventListener('change', sync);
    }
    return undefined;
  }, []);
  return reduced;
}

function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

/* ------------------------------------------------------------------ */
/* 1. brake-hydraulic：液压制动放大（主缸 → 管路 → 轮缸/制动钳）          */
/* ------------------------------------------------------------------ */

/** 主缸活塞直径（mm）。 */
const MC_D = 22;
/** 轮缸活塞直径（mm）。 */
const WC_D = 28;
/** 制动钳（前轮盘式）活塞直径（mm）。 */
const CAL_D = 54;
/** 制动踏板杠杆比 4:1（教材常用值）。 */
const PEDAL_LEVER = 4;
/** 助力器放大倍率（真空助力示意值）。 */
const BOOSTER_GAIN = 2;

const areaMm2 = (d: number) => (Math.PI * d * d) / 4;
const MC_A = areaMm2(MC_D);
const WC_A = areaMm2(WC_D);
const CAL_A = areaMm2(CAL_D);

/** 踏板行程 0–100 mm（滑块上限）。 */
const MAX_TRAVEL = 100;

interface HydraulicProps extends InteractiveProps {}

function BrakeHydraulicInteractive({ onComplete }: HydraulicProps) {
  const reduced = usePrefersReducedMotion();
  /** 踏板行程（mm），决定踏板力、活塞位移与油压。 */
  const [travel, setTravel] = useState(40);
  const [unit, setUnit] = useState<'N' | 'kgf'>('N');

  // 踏板力 F1 随行程近似线性上升（0–100mm 对应 0–600N）
  const F1 = (travel / MAX_TRAVEL) * 600; // N
  const F1Out = F1 * PEDAL_LEVER; // 杠杆放大后进入主缸的推力
  const F1Boost = F1Out * BOOSTER_GAIN; // 经过助力器
  // 系统压强 P = F / A（主缸活塞面积 A1）
  const P_MPa = F1Boost / MC_A; // N/mm² = MPa
  // 轮缸 / 制动钳出力 F2 = P × A2
  const F_wheel = P_MPa * WC_A; // N（鼓式轮缸）
  const F_caliper = P_MPa * CAL_A; // N（盘式制动钳）
  // 放大倍率 = 面积比
  const gainWheel = WC_A / MC_A; // ≈ 1.62
  const gainCaliper = CAL_A / MC_A; // ≈ 6.03
  // 主缸活塞位移与轮缸活塞位移（体积守恒：A1·s1 = A2·s2）
  const s1 = travel / PEDAL_LEVER; // 主缸行程 mm
  const s_wheel = (s1 * MC_A) / WC_A;
  const s_caliper = (s1 * MC_A) / CAL_A;

  const fmt = (n: number, d = 1) => n.toFixed(d);
  const fUnit = unit === 'N' ? 1 : 1 / 9.80665;
  const fLabel = unit === 'N' ? 'N' : 'kgf';
  const pressureKgf = P_MPa * 10.1972;

  const fill = Math.min(1, travel / MAX_TRAVEL);
  const level = 0.25 + 0.7 * fill; // 管路“着色”比例

  return (
    <div className="bi bi-hyd" aria-label="液压制动放大演示">
      <div className="bi-hyd-head">
        <p className="bi-hyd-title" lang="ja">
          ペダルを踏むと、油圧がマスタ・シリンダからブレーキ・キャリパ／ホイール・シリンダへ
        </p>
        <p className="bi-hyd-sub muted">踩下踏板 → 主缸活塞挤压制动液 → 系统压强 P=F/A → 轮缸/卡钳出力 F=PA</p>
      </div>

      <svg
        className="bi-hyd-svg"
        viewBox="0 0 360 190"
        role="img"
        aria-label={`液压回路示意：踏板行程 ${travel} 毫米，系统压强 ${fmt(P_MPa, 2)} 兆帕，轮缸出力 ${fmt(
          F_wheel * fUnit,
          0,
        )} ${fLabel}，制动钳出力 ${fmt(F_caliper * fUnit, 0)} ${fLabel}`}
      >
        {/* 底座 */}
        <line x1="8" y1="170" x2="352" y2="170" stroke="var(--border)" strokeWidth="1" />

        {/* 踏板 + 杠杆 */}
        <g>
          <circle cx="30" cy="150" r="6" fill="var(--surface-3)" stroke="var(--border)" />
          <line
            x1="30"
            y1="150"
            x2={30 + 10 + fill * 8}
            y2={80 + fill * 20}
            stroke="var(--amber)"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <rect
            x={26 + fill * 8}
            y={72 + fill * 20}
            width="14"
            height="8"
            rx="3"
            fill="var(--amber)"
            className={reduced ? undefined : 'bi-hyd-pedal'}
          />
          <line x1="30" y1="150" x2="64" y2="130" stroke="var(--text-3)" strokeWidth="2" strokeDasharray="3 3" />
        </g>

        {/* 主缸（Master cylinder） */}
        <g>
          <rect x="58" y="92" width="76" height="34" rx="6" fill="var(--surface-2)" stroke="var(--border)" />
          {/* 活塞：随行程右移 */}
          <rect
            x={62 + fill * 14}
            y="95"
            width="8"
            height="28"
            rx="2"
            fill="var(--cyan)"
          />
          <text x="96" y="86" textAnchor="middle" fontSize="9" fill="var(--text-2)">
            Master cyl. Ø{MC_D}
          </text>
          <text x="96" y="118" textAnchor="middle" fontSize="8" fill="var(--cyan)">
            A₁ = {fmt(MC_A, 0)} mm²
          </text>
        </g>

        {/* 管路（粗管表示受压充液） */}
        <path
          d="M134 109 H168 V52 H214"
          fill="none"
          stroke="var(--surface-3)"
          strokeWidth="8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M134 109 H168 V52 H214"
          fill="none"
          stroke="var(--cyan)"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={0.15 + 0.75 * level}
        />
        <text x="170" y="40" textAnchor="middle" fontSize="9" fill="var(--cyan)">
          P = {fmt(P_MPa, 2)} MPa
        </text>

        {/* 制动钳（盘式） */}
        <g>
          <rect x="214" y="34" width="52" height="38" rx="6" fill="var(--surface-2)" stroke="var(--border)" />
          <rect x="238" y="38" width="4" height="30" fill="var(--text-3)" />
          <rect x="224" y="40" width="10" height="26" rx="2" fill="var(--amber)" opacity={0.35 + 0.6 * fill} />
          <rect x="246" y="40" width="10" height="26" rx="2" fill="var(--amber)" opacity={0.35 + 0.6 * fill} />
          <text x="240" y="86" textAnchor="middle" fontSize="9" fill="var(--text-2)">
            Caliper Ø{CAL_D}
          </text>
          <text x="240" y="100" textAnchor="middle" fontSize="9" fill="var(--amber)">
            F₂ = {fmt(F_caliper * fUnit, 0)} {fLabel}
          </text>
        </g>

        {/* 轮缸（鼓式） */}
        <g>
          <circle cx="286" cy="126" r="30" fill="none" stroke="var(--border)" strokeWidth="6" />
          <rect x="268" y="120" width="36" height="12" rx="5" fill="var(--surface-3)" />
          <rect
            x={274 - fill * 3}
            y="123"
            width="24"
            height="6"
            rx="2"
            fill="var(--amber)"
            opacity={0.4 + 0.5 * fill}
          />
          <text x="286" y="86" textAnchor="middle" fontSize="9" fill="var(--text-2)">
            Wheel cyl. Ø{WC_D}
          </text>
          <text x="286" y="160" textAnchor="middle" fontSize="9" fill="var(--amber)">
            F₂ = {fmt(F_wheel * fUnit, 0)} {fLabel}
          </text>
        </g>

        {/* 轮缸支路 */}
        <path d="M168 109 V126 H256" fill="none" stroke="var(--surface-3)" strokeWidth="8" strokeLinecap="round" />
        <path
          d="M168 109 V126 H256"
          fill="none"
          stroke="var(--cyan)"
          strokeWidth="4"
          strokeLinecap="round"
          opacity={0.15 + 0.75 * level}
        />
      </svg>

      {/* 针筒水压类比 */}
      <div className="bi-hyd-syringe" aria-label="针筒水压类比">
        <div className="bi-hyd-syringe-col">
          <span className="bi-hyd-syringe-tag">小针筒 Ø22</span>
          <div className="bi-syringe">
            <span className="bi-syringe-plunger" style={{ left: `${8 + fill * 26}%` }} />
            <span className="bi-syringe-fluid bi-syringe-fluid--mc" style={{ width: `${20 + fill * 16}%` }} />
          </div>
        </div>
        <div className="bi-hyd-syringe-arrow" aria-hidden="true">
          →
        </div>
        <div className="bi-hyd-syringe-col">
          <span className="bi-hyd-syringe-tag">大针筒 Ø54</span>
          <div className="bi-syringe bi-syringe--big">
            <span
              className="bi-syringe-fluid bi-syringe-fluid--cal"
              style={{ width: `${30 + fill * 40}%` }}
            />
            <span className="bi-syringe-plunger" style={{ left: `${30 + fill * 40}%` }} />
          </div>
        </div>
      </div>
      <p className="bi-hyd-note muted">
        针筒水压类比：同一压强下，面积大的活塞出力更大（F = P·A）；面积比 = 出力比。
      </p>

      {/* 控制区 */}
      <div className="bi-controls">
        <label className="bi-field bi-field--grow" htmlFor="bi-hyd-slider">
          <span className="bi-field-label">
            踏板行程 <span className="mono">{travel}</span> mm
          </span>
          <input
            id="bi-hyd-slider"
            className="bi-range"
            type="range"
            min={0}
            max={MAX_TRAVEL}
            step={1}
            value={travel}
            aria-valuetext={`踏板行程 ${travel} 毫米，踏板力 ${fmt(F1 * fUnit, 0)} ${fLabel}`}
            onChange={(e) => setTravel(Number(e.target.value))}
          />
        </label>
        <div className="bi-seg" role="group" aria-label="力的单位">
          <button
            type="button"
            className={cx('bi-seg-btn', unit === 'N' && 'bi-seg-btn--on')}
            aria-pressed={unit === 'N'}
            onClick={() => setUnit('N')}
          >
            N
          </button>
          <button
            type="button"
            className={cx('bi-seg-btn', unit === 'kgf' && 'bi-seg-btn--on')}
            aria-pressed={unit === 'kgf'}
            onClick={() => setUnit('kgf')}
          >
            kgf
          </button>
        </div>
      </div>

      {/* 实时数值 */}
      <dl className="bi-stats" aria-live="polite">
        <div className="bi-stat">
          <dt>踏板力 F₁</dt>
          <dd className="mono">
            {fmt(F1 * fUnit, 0)} {fLabel}
          </dd>
        </div>
        <div className="bi-stat">
          <dt>杠杆 ×{PEDAL_LEVER} + 助力 ×{BOOSTER_GAIN}</dt>
          <dd className="mono">
            {fmt(F1Boost * fUnit, 0)} {fLabel}
          </dd>
        </div>
        <div className="bi-stat">
          <dt>系统压强 P = F/A₁</dt>
          <dd className="mono">
            {fmt(P_MPa, 2)} MPa
            <span className="muted bi-stat-sub">（{fmt(pressureKgf, 1)} kgf/cm²）</span>
          </dd>
        </div>
        <div className="bi-stat">
          <dt>制动钳出力 F₂ = P·A</dt>
          <dd className="mono">
            {fmt(F_caliper * fUnit, 0)} {fLabel}
            <span className="muted bi-stat-sub">×{fmt(gainCaliper, 2)}</span>
          </dd>
        </div>
        <div className="bi-stat">
          <dt>轮缸出力 F₂ = P·A</dt>
          <dd className="mono">
            {fmt(F_wheel * fUnit, 0)} {fLabel}
            <span className="muted bi-stat-sub">×{fmt(gainWheel, 2)}</span>
          </dd>
        </div>
        <div className="bi-stat">
          <dt>活塞位移 s₁ → s₂</dt>
          <dd className="mono">
            {fmt(s1, 1)} → {fmt(s_caliper, 2)} mm
          </dd>
        </div>
      </dl>

      <p className="bi-hyd-formula mono">
        倍率 = A₂ / A₁ = (54/22)² ≈ {fmt(gainCaliper, 2)}（卡钳）· (28/22)² ≈ {fmt(gainWheel, 2)}（轮缸）
      </p>

      <div className="bi-actions">
        <button type="button" className="btn btn-sm bi-btn" onClick={() => onComplete?.(true)}>
          完成演示
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2. inspect-caliper：游标卡尺 / 千分尺读数                             */
/* ------------------------------------------------------------------ */

type GaugeKind = 'caliper' | 'micrometer';

interface GaugeTask {
  kind: GaugeKind;
  /** 测量尺寸 mm（0.02 或 0.01 的整数倍） */
  value: number;
  /** 卡尺：游标分度（0.02mm 或 0.05mm） */
  vernierStep?: number;
}

const VER_MAIN_MAX = 56; // 主尺显示长度 (mm)

/** 生成随机任务：0–50mm，卡尺刻度 0.02mm，千分尺 0.01mm。 */
function makeGaugeTask(kind: GaugeKind, rng: () => number = Math.random): GaugeTask {
  if (kind === 'caliper') {
    const step = rng() < 0.5 ? 0.02 : 0.05;
    const steps = Math.floor((4 + rng() * 46) / step);
    const value = Math.round(steps * step * 100) / 100;
    return { kind, value, vernierStep: step };
  }
  const steps = Math.floor((2 + rng() * 46) * 100);
  const value = Math.round(steps) / 100;
  return { kind, value };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** 卡尺读数分解：主尺整数 + 游标小数。 */
function caliperParts(v: number, step: number) {
  const main = Math.floor(v + 1e-9);
  const frac = round2(v - main);
  const vernierIndex = Math.round(frac / step);
  return { main, frac, vernierIndex };
}

/** 千分尺读数分解：固定套筒（0.5mm 刻度）+ 微分筒（0.01mm）。 */
function microParts(v: number) {
  const half = Math.floor(v * 2 + 1e-9); // 0.5mm 格数
  const thimble = Math.round((v - half * 0.5) * 100);
  return { half, thimble, halfMm: half * 0.5 };
}

interface CaliperProps extends InteractiveProps {}

function InspectCaliperInteractive({ onComplete }: CaliperProps) {
  const [task, setTask] = useState<GaugeTask>(() => makeGaugeTask('caliper'));
  const [draft, setDraft] = useState('');
  const [status, setStatus] = useState<'idle' | 'ok' | 'wrong'>('idle');
  const [attempts, setAttempts] = useState(0);
  const [hintLevel, setHintLevel] = useState(0); // 0 显示详细提示 → 1 → 2 仅留公式
  const [announce, setAnnounce] = useState('');

  const answer = task.value;

  const restart = useCallback(
    (kind: GaugeKind) => {
      setTask(makeGaugeTask(kind));
      setDraft('');
      setStatus('idle');
      setAttempts(0);
      setHintLevel(0);
      setAnnounce('');
    },
    [],
  );

  const parsed = (() => {
    const t = draft.trim().replace(/mm$/i, '').replace(/,/g, '.');
    if (t === '' || !/^\d*(\.\d*)?$/.test(t)) return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
  })();

  const submit = () => {
    if (status === 'ok') return;
    if (parsed === null) {
      setStatus('wrong');
      setAttempts((a) => a + 1);
      setHintLevel((h) => Math.min(2, h + (attempts >= 1 ? 1 : 0)));
      setAnnounce('请输入数字读数（单位 mm）。');
      return;
    }
    const correct = Math.abs(parsed - answer) <= 0.004;
    setStatus(correct ? 'ok' : 'wrong');
    if (correct) {
      setAnnounce(`正确，读数 ${answer.toFixed(2)} 毫米。`);
      onComplete?.(true);
    } else {
      const next = attempts + 1;
      setAttempts(next);
      if (next >= 2) setHintLevel((h) => Math.min(2, h + 1));
      setAnnounce(`不正确，再读一次。提示等级已提高到 ${Math.min(2, hintLevel + (next >= 2 ? 1 : 0))}。`);
    }
  };

  const ulp = task.kind === 'caliper' ? task.vernierStep ?? 0.02 : 0.01;

  return (
    <div className="bi bi-gauge" aria-label="量具读数练习">
      <div className="bi-gauge-tabs" role="group" aria-label="选择量具">
        <button
          type="button"
          className={cx('bi-tab', task.kind === 'caliper' && 'bi-tab--on')}
          aria-pressed={task.kind === 'caliper'}
          onClick={() => restart('caliper')}
        >
          游标卡尺
          <span className="bi-tab-sub" lang="ja">
            ノギス
          </span>
        </button>
        <button
          type="button"
          className={cx('bi-tab', task.kind === 'micrometer' && 'bi-tab--on')}
          aria-pressed={task.kind === 'micrometer'}
          onClick={() => restart('micrometer')}
        >
          千分尺
          <span className="bi-tab-sub" lang="ja">
            マイクロメータ
          </span>
        </button>
      </div>

      {/* 量具示意 */}
      {task.kind === 'caliper' ? (
        <CaliperSvg value={answer} step={task.vernierStep ?? 0.02} />
      ) : (
        <MicrometerSvg value={answer} />
      )}

      {/* 输入与判定 */}
      <div className="bi-gauge-answer">
        <label className="bi-field bi-field--grow" htmlFor="bi-gauge-input">
          <span className="bi-field-label">读数（mm）</span>
          <input
            id="bi-gauge-input"
            className="input bi-input mono"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            enterKeyHint="done"
            placeholder={`如 46.${task.kind === 'caliper' ? '45' : '32'}`}
            value={draft}
            aria-describedby="bi-gauge-feedback"
            aria-invalid={status === 'wrong'}
            onChange={(e) => {
              const v = e.target.value.replace(/[^\d.,]/g, '');
              setDraft(v);
              if (status !== 'idle' && status !== 'ok') setStatus('idle');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                submit();
              }
            }}
          />
        </label>
        <button type="button" className="btn bi-btn" onClick={submit}>
          判定
        </button>
        <button type="button" className="btn btn-ghost bi-btn" onClick={() => restart(task.kind)}>
          换一题
        </button>
      </div>

      <p id="bi-gauge-feedback" className={cx('bi-feedback', status === 'ok' && 'bi-feedback--ok')} aria-live="assertive">
        {status === 'ok'
          ? `✓ 正确！读数 ${answer.toFixed(2)} mm。`
          : status === 'wrong'
            ? `✕ 再试一次（已答 ${attempts} 次）。`
            : '拖动卡爪/滚轮会改变尺寸，把读数填进输入框后按 Enter 或点「判定」。'}
      </p>
      <span className="bi-sr" aria-live="polite">
        {announce}
      </span>

      {/* 渐隐步进提示：等级越低越详细 */}
      <div className="bi-hints" aria-label="读数提示">
        <div className={cx('bi-hint', hintLevel <= 1 && 'bi-hint--show', hintLevel >= 2 && 'bi-hint--ghost')}>
          <p>
            <strong>第 1 步：看整数。</strong> 看游标「0」线左边的主尺刻度 → 整数部分。
          </p>
          {task.kind === 'caliper' ? (
            <p>
              第 2 步：找游标上第 n 条与主尺刻度对齐的线 → 小数 = n × {task.vernierStep ?? 0.02} mm。
            </p>
          ) : (
            <p>第 2 步：看固定套筒的 0.5 mm 刻度，再看微分筒第 n 格 → 小数 = n × 0.01 mm。</p>
          )}
        </div>
        <div className={cx('bi-hint', hintLevel >= 2 && 'bi-hint--show')}>
          <p className="mono">
            {task.kind === 'caliper'
              ? `读数 = 主尺(mm) + 游标格数 × ${task.vernierStep ?? 0.02}`
              : '读数 = 固定套筒(0.5mm 格) + 微分筒格数 × 0.01'}
          </p>
        </div>
      </div>

      <p className="bi-gauge-note muted">
        {task.kind === 'caliper'
          ? `游标分度 ${ulp} mm（主尺 1mm 一格）。`
          : '千分尺分度 0.01 mm（固定套筒 0.5mm 一格）。'}
      </p>
    </div>
  );
}

/* —— 游标卡尺 SVG —— */

function CaliperSvg({ value, step }: { value: number; step: number }) {
  const { main, vernierIndex } = caliperParts(value, step);
  const pxPerMm = 6; // 主尺 1mm = 6px
  const mainStartX = 26;
  const vernierZeroX = mainStartX + value * pxPerMm;
  const vernierPerMm = pxPerMm * (1 - 1 / 20); // 20 格游标刻度间距（示意）
  const vernierLen = 20; // 游标 20 格
  const vernierSpan = vernierPerMm * vernierLen;

  const ticks: Array<{ x: number; label?: string; minor?: boolean }> = [];
  for (let mm = 0; mm <= VER_MAIN_MAX; mm++) {
    const x = mainStartX + mm * pxPerMm;
    ticks.push({ x, label: mm % 5 === 0 ? String(mm) : undefined, minor: mm % 5 !== 0 });
  }

  const vTicks: Array<{ x: number; label?: string; i: number }> = [];
  for (let i = 0; i <= vernierLen; i++) {
    vTicks.push({
      x: vernierZeroX + i * vernierPerMm,
      label: i % 5 === 0 ? String(i) : undefined,
      i,
    });
  }

  return (
    <div className="bi-svgwrap">
      <svg
        className="bi-svg"
        viewBox="0 0 380 150"
        role="img"
        aria-label={`游标卡尺示意：外径 ${value.toFixed(2)} 毫米，主尺 ${main} 毫米，游标 ${vernierIndex} 格`}
      >
        {/* 尺身 */}
        <rect x="14" y="18" width="352" height="40" rx="5" fill="var(--surface-2)" stroke="var(--border)" />
        {/* 主尺刻度 */}
        {ticks.map((t) => (
          <g key={t.x}>
            <line
              x1={t.x}
              y1="58"
              x2={t.x}
              y2={t.minor ? 50 : 42}
              stroke={t.minor ? 'var(--text-3)' : 'var(--text-2)'}
              strokeWidth={t.minor ? 0.6 : 1}
            />
            {t.label && (
              <text x={t.x} y="38" textAnchor="middle" fontSize="6" fill="var(--text-2)">
                {t.label}
              </text>
            )}
          </g>
        ))}

        {/* 固定卡爪（左） */}
        <path d="M26 58 H44 V126 H34 V72 H26 Z" fill="var(--surface-3)" stroke="var(--border)" />
        {/* 活动卡爪（右）随尺寸移动 */}
        <g>
          <rect x={vernierZeroX - 2} y="58" width="26" height="52" rx="3" fill="var(--surface-3)" stroke="var(--border)" />
          <path
            d={`M${vernierZeroX + 2} 62 H${vernierZeroX + 12} V116 H${vernierZeroX + 2} Z`}
            fill="var(--amber)"
            opacity="0.8"
          />
          {/* 游标刻度（下方） */}
          <g>
            {vTicks.map((t) => (
              <g key={t.i}>
                <line
                  x1={t.x}
                  y1="62"
                  x2={t.x}
                  y2={t.label ? 74 : 70}
                  stroke={t.i === vernierIndex ? 'var(--amber)' : 'var(--text-2)'}
                  strokeWidth={t.i === vernierIndex ? 1.4 : 0.7}
                />
                {t.label && (
                  <text x={t.x} y="84" textAnchor="middle" fontSize="6" fill="var(--text-2)">
                    {t.label}
                  </text>
                )}
              </g>
            ))}
            {/* 对齐提示线 */}
            <line
              x1={vernierZeroX + vernierIndex * vernierPerMm}
              y1="18"
              x2={vernierZeroX + vernierIndex * vernierPerMm}
              y2="132"
              stroke="var(--amber)"
              strokeWidth="0.8"
              opacity="0.55"
            />
          </g>
          <rect x={vernierZeroX - 2} y="58" width="6" height="74" fill="var(--surface-3)" opacity="0" />
        </g>
      </svg>
      <p className="bi-svgcap mono">
        主尺 {main} mm · 游标第 {vernierIndex} 格 × {step} mm
      </p>
    </div>
  );
}

/* —— 千分尺 SVG —— */

function MicrometerSvg({ value }: { value: number }) {
  const { half, thimble, halfMm } = microParts(value);
  const pxPerHalf = 12;
  const sleeveStartX = 150;
  const thimbleX = sleeveStartX + half * pxPerHalf; // 微分筒左缘位置
  const thimbleTicks = Array.from({ length: 50 }, (_, i) => i);

  return (
    <div className="bi-svgwrap">
      <svg
        className="bi-svg"
        viewBox="0 0 400 150"
        role="img"
        aria-label={`千分尺示意：外径 ${value.toFixed(2)} 毫米，固定套筒 ${halfMm} 毫米，微分筒 ${thimble} 格`}
      >
        {/* 尺架与测砧 */}
        <path d="M20 40 H58 V110 H20 Z" fill="var(--surface-2)" stroke="var(--border)" />
        <path d="M58 66 H84 V84 H58 Z" fill="var(--surface-3)" stroke="var(--border)" />
        {/* 被测物 */}
        <rect x="84" y="62" width={64} height="26" rx="3" fill="var(--cyan-soft)" stroke="var(--cyan)" opacity="0.9" />
        {/* 测微螺杆 */}
        <rect x="148" y="68" width={thimbleX - 148} height="14" fill="var(--surface-3)" stroke="var(--border)" />

        {/* 固定套筒 */}
        <rect x={sleeveStartX} y="52" width="150" height="46" rx="4" fill="var(--surface-2)" stroke="var(--border)" />
        {/* 0.5mm 刻度 */}
        {Array.from({ length: 18 }, (_, i) => {
          const x = sleeveStartX + i * pxPerHalf;
          const isWhole = i % 2 === 0;
          return (
            <g key={i}>
              <line
                x1={x}
                y1="52"
                x2={x}
                y2={isWhole ? 66 : 60}
                stroke="var(--text-2)"
                strokeWidth="0.8"
              />
              {isWhole && (
                <text x={x} y="76" textAnchor="middle" fontSize="6" fill="var(--text-2)">
                  {i / 2}
                </text>
              )}
            </g>
          );
        })}
        {/* 基准线 */}
        <line x1={sleeveStartX} y1="52" x2={sleeveStartX + 150} y2="52" stroke="var(--text-3)" strokeWidth="0.6" />

        {/* 微分筒（可移动） */}
        <g>
          <rect
            x={thimbleX}
            y="44"
            width="120"
            height="62"
            rx="8"
            fill="var(--surface-3)"
            stroke="var(--border)"
            transform={`rotate(0 ${thimbleX} 75)`}
          />
          {/* 微分筒刻度（竖向排列，对齐基准线的刻度为 thimble） */}
          {thimbleTicks.map((i) => {
            const y = 52 + (i - thimble) * 2.2;
            if (y < 48 || y > 102) return null;
            return (
              <g key={i}>
                <line
                  x1={thimbleX}
                  y1={y}
                  x2={thimbleX + (i % 5 === 0 ? 18 : 10)}
                  y2={y}
                  stroke={i === 0 ? 'var(--amber)' : 'var(--text-2)'}
                  strokeWidth={i === 0 ? 1.2 : 0.6}
                />
                {i % 5 === 0 && (
                  <text x={thimbleX + 24} y={y + 2} fontSize="6" fill="var(--text-2)">
                    {i}
                  </text>
                )}
              </g>
            );
          })}
        </g>

        {/* 尺寸标注 */}
        <line x1="84" y1="124" x2="148" y2="124" stroke="var(--amber)" strokeWidth="0.8" />
        <line x1="84" y1="120" x2="84" y2="128" stroke="var(--amber)" strokeWidth="0.8" />
        <line x1="148" y1="120" x2="148" y2="128" stroke="var(--amber)" strokeWidth="0.8" />
        <text x="116" y="138" textAnchor="middle" fontSize="7" fill="var(--amber)">
          {value.toFixed(2)} mm
        </text>
        {/* 微分筒读数线 */}
        <line
          x1={thimbleX - 10}
          y1="75"
          x2={thimbleX + 30}
          y2="75"
          stroke="var(--amber)"
          strokeWidth="0.6"
          opacity="0.55"
        />
      </svg>
      <p className="bi-svgcap mono">
        固定套筒 {halfMm} mm · 微分筒 {thimble} 格 × 0.01 mm
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 3. inspect-check：点检顺序 / 记录符号 / 磨损判定小关                    */
/* ------------------------------------------------------------------ */

interface OrderRound {
  type: 'order';
  promptJa: string;
  promptZh: string;
  /** 正确顺序（id 列表） */
  correct: string[];
  items: Record<string, { ja: string; zh: string }>;
  explainZh: string;
}

interface JudgeRound {
  type: 'judge';
  promptJa: string;
  promptZh: string;
  stemJa: string;
  stemZh: string;
  answer: boolean;
  explainZh: string;
}

type CheckRound = OrderRound | JudgeRound;

const CHECK_ROUNDS: CheckRound[] = [
  {
    type: 'order',
    promptJa: '点検の正しい順序《じゅんじょ》になるように、言葉《ことば》をタップしてください。',
    promptZh: '按正确顺序依次点击下列步骤（点检整备的流程）。',
    correct: ['safety', 'dry', 'jack', 'operate', 'record'],
    items: {
      safety: { ja: '安全確認', zh: '安全确认' },
      dry: { ja: '乾式点検（タイヤ・灯火など）', zh: '干式点检（轮胎、灯光等）' },
      jack: { ja: 'ジャッキアップ・点検・測定', zh: '举升举车、检查测量' },
      operate: { ja: '作動確認', zh: '动作确认' },
      record: { ja: '点検整備記録簿に記録', zh: '填写点检整备记录簿' },
    },
    explainZh: '流程：安全确认 → 干式/日常点检 → 举升/测量 → 整备后动作确认 → 记录（并确认保安基准）。',
  },
  {
    type: 'judge',
    promptJa: '部品《ぶひん》を交換《こうかん》したとき、記録簿《きろくぼ》の記号《きごう》は「A」である。',
    promptZh: '交换了零件时，点检整备记录簿上的符号是「A」。',
    stemJa: '交換《こうかん》は「×」で表《あらわ》す。',
    stemZh: '更换零件用「×」表示（A 是调整）。',
    answer: false,
    explainZh: '记录簿符号：A = 调整，× = 更换，L = 加油/加液，C = 清洁，△ = 修理，T = 紧固。',
  },
  {
    type: 'judge',
    promptJa: 'ブレーキ・パッドの残《のこ》りの厚《あつ》さが限界《げんかい》以下《いか》のときは、交換《こうかん》する。',
    promptZh: '制动片剩余厚度低于极限时，应更换。',
    stemJa: '摩耗《まもう》が限界《げんかい》を超《こ》えていたら交換《こうかん》する。',
    stemZh: '磨损超过极限就要更换。',
    answer: true,
    explainZh: '正确。检查摩擦衬片/制动片剩余厚度，磨损超过极限就更换；同时检查制动盘/制动鼓磨损与漏液。',
  },
  {
    type: 'judge',
    promptJa: 'タイヤの空気圧《くうきあつ》は、タイヤが高温《こうおん》の状態《じょうたい》で点検《てんけん》する。',
    promptZh: '轮胎气压应在轮胎高温的状态下检查。',
    stemJa: '空気圧《くうきあつ》は冷《ひ》えているときに点検《てんけん》する。',
    stemZh: '气压应在轮胎冷却时检查。',
    answer: false,
    explainZh: '轮胎行驶后升温会使气压升高，应在冷态下检查并调整到规定值。',
  },
  {
    type: 'judge',
    promptJa: 'ホイール・ナットは、1→2→3→4→5 の隣《となり》の順番《じゅんばん》で締《し》める。',
    promptZh: '车轮螺母按 1→2→3→4→5 的相邻顺序拧紧。',
    stemJa: '対角《たいかく》・星形《ほしがた》の順番《じゅんばん》で均等《きんとう》に締《し》める。',
    stemZh: '应按对角/星形顺序均匀拧紧（1→3→5→2→4）。',
    answer: false,
    explainZh: '相邻顺序会使轮毂受力偏斜；应按对角或星形顺序分次均匀拧紧，最后用扭力扳手确认规定扭矩。',
  },
  {
    type: 'judge',
    promptJa: 'エンジン・オイルの量《りょう》は、レベルゲージで点検《てんけん》する。',
    promptZh: '发动机机油量用油尺（液位计）检查。',
    stemJa: 'レベルゲージで油量《ゆりょう》を点検《てんけん》する。',
    stemZh: '用油尺检查机油量。',
    answer: true,
    explainZh: '正确。机油量用油尺点检，并按指定周期更换，废油倒入规定容器处理。',
  },
];

interface CheckProps extends InteractiveProps {}

function InspectCheckInteractive({ onComplete }: CheckProps) {
  const [roundIdx, setRoundIdx] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [judged, setJudged] = useState<boolean | null>(null);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);
  const [announce, setAnnounce] = useState('');
  const round = CHECK_ROUNDS[roundIdx];

  const orderCorrect =
    round.type === 'order' && picked.length === round.correct.length && picked.every((p, i) => p === round.correct[i]);

  const pickItem = (id: string) => {
    if (round.type !== 'order' || judged !== null || picked.includes(id)) return;
    const next = [...picked, id];
    setPicked(next);
    if (next.length === round.correct.length) {
      const ok = next.every((p, i) => p === round.correct[i]);
      setJudged(ok);
      if (ok) {
        setScore((s) => s + 1);
        setAnnounce('顺序正确。');
      } else {
        setAnnounce('顺序不正确。');
      }
    } else {
      setAnnounce(`${round.items[id].ja}，第 ${next.length} 步。`);
    }
  };

  const judge = (answer: boolean) => {
    if (round.type !== 'judge' || judged !== null) return;
    const ok = answer === round.answer;
    setJudged(ok);
    if (ok) setScore((s) => s + 1);
    setAnnounce(ok ? '回答正确。' : `回答错误，正确答案是${round.answer ? '○' : '✕'}。`);
  };

  const next = () => {
    if (roundIdx + 1 >= CHECK_ROUNDS.length) {
      setDone(true);
      setAnnounce(`小关完成，答对 ${score} / ${CHECK_ROUNDS.length} 题。`);
      return;
    }
    setRoundIdx((i) => i + 1);
    setPicked([]);
    setJudged(null);
    setAnnounce('');
  };

  const restartAll = () => {
    setRoundIdx(0);
    setPicked([]);
    setJudged(null);
    setScore(0);
    setDone(false);
    setAnnounce('');
  };

  if (done) {
    const allOk = score === CHECK_ROUNDS.length;
    return (
      <div className="bi bi-checkgame" aria-label="点检小关结果">
        <div className="bi-check-summary">
          <p className="bi-check-score mono">
            {score} / {CHECK_ROUNDS.length}
          </p>
          <p className="muted">{allOk ? '全部答对！点检流程与符号都掌握了。' : '再复习一遍错的题，然后重来一轮。'}</p>
        </div>
        <div className="bi-actions">
          <button type="button" className="btn bi-btn" onClick={restartAll}>
            再来一轮
          </button>
          <button type="button" className="btn btn-primary bi-btn" onClick={() => onComplete?.(allOk)}>
            完成小关
          </button>
        </div>
        <span className="bi-sr" aria-live="polite">
          {announce}
        </span>
      </div>
    );
  }

  return (
    <div className="bi bi-checkgame" aria-label="点检小关">
      <div className="bi-check-head">
        <span className="bi-step mono">
          第 {roundIdx + 1} / {CHECK_ROUNDS.length} 题
        </span>
        <span className="bi-check-kind muted">{round.type === 'order' ? '排序' : '判断'}</span>
      </div>
      <p className="bi-prompt" lang="ja">
        {round.promptJa}
      </p>
      <p className="bi-prompt-sub muted">{round.promptZh}</p>

      {round.type === 'order' ? (
        <div className="bi-order-list" role="group" aria-label="点检步骤">
          {round.correct.map((id) => {
            const stepNo = picked.indexOf(id);
            return (
              <button
                key={id}
                type="button"
                className={cx(
                  'bi-order-item',
                  stepNo >= 0 && 'bi-order-item--picked',
                  judged !== null && stepNo >= 0 && !orderCorrect && 'bi-order-item--wrong',
                )}
                disabled={stepNo >= 0 || judged !== null}
                aria-pressed={stepNo >= 0}
                onClick={() => pickItem(id)}
              >
                <span className="bi-order-idx mono" aria-hidden="true">
                  {stepNo >= 0 ? stepNo + 1 : '·'}
                </span>
                <span className="bi-order-text">
                  <span lang="ja">{round.items[id].ja}</span>
                  <span className="muted bi-order-zh">{round.items[id].zh}</span>
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="bi-judge">
          <p className="bi-judge-stem" lang="ja">
            {round.stemJa}
          </p>
          <p className="bi-judge-zh muted">{round.stemZh}</p>
          <div className="bi-judge-btns" role="group" aria-label="判断正误">
            <button
              type="button"
              className={cx('bi-judge-btn', judged !== null && round.answer && 'bi-judge-btn--correct')}
              disabled={judged !== null}
              aria-pressed={judged !== null && judged === true}
              onClick={() => judge(true)}
            >
              <span aria-hidden="true">○</span>
              <span>正确</span>
            </button>
            <button
              type="button"
              className={cx('bi-judge-btn', judged !== null && !round.answer && 'bi-judge-btn--correct')}
              disabled={judged !== null}
              aria-pressed={judged !== null && judged === false}
              onClick={() => judge(false)}
            >
              <span aria-hidden="true">✕</span>
              <span>错误</span>
            </button>
          </div>
        </div>
      )}

      {judged !== null && (
        <div className={cx('bi-result', judged ? 'bi-result--ok' : 'bi-result--wrong')} role="status">
          <p className="bi-result-title">{judged ? '✓ 正确' : '✕ 错误'}</p>
          <p className="bi-result-explain">{round.explainZh}</p>
          <button type="button" className="btn bi-btn" onClick={next}>
            {roundIdx + 1 >= CHECK_ROUNDS.length ? '看结果' : '下一题'}
          </button>
        </div>
      )}

      <span className="bi-sr" aria-live="polite">
        {announce}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 4. mat-safety：安全标志 / 法规与安全卫生配对（game）                    */
/* ------------------------------------------------------------------ */

interface SafetyCard {
  id: string;
  /** 标志上的日文短标签 */
  mark: string;
  markZh: string;
  meaningJa: string;
  meaningZh: string;
  /** 图样类型 */
  glyph: 'fire' | 'poison' | 'pressure' | 'rotate' | 'solvent' | 'lift' | 'waste';
  color: string;
}

const SAFETY_CARDS: SafetyCard[] = [
  {
    id: 'fire',
    mark: '火気厳禁',
    markZh: '严禁烟火',
    meaningJa: '燃料・バッテリの近くで火気を使わない',
    meaningZh: '燃料、蓄电池附近不得有烟火',
    glyph: 'fire',
    color: 'var(--amber)',
  },
  {
    id: 'solvent',
    mark: '有機溶剤',
    markZh: '有机溶剂',
    meaningJa: '換気を十分にし、保護具を着用する',
    meaningZh: '充分通风，佩戴防护用具，防中毒',
    glyph: 'solvent',
    color: 'var(--cyan)',
  },
  {
    id: 'poison',
    mark: '毒物注意',
    markZh: '毒物注意',
    meaningJa: '吸い込んだり触れたりしない（保護メガネ・手袋）',
    meaningZh: '不要吸入或接触，戴护目镜和手套',
    glyph: 'poison',
    color: 'var(--red)',
  },
  {
    id: 'pressure',
    mark: '高圧注意',
    markZh: '高压注意',
    meaningJa: '高圧の油圧・燃料に注意し、圧を抜いてから作業する',
    meaningZh: '注意高压油压/燃料，泄压后再作业',
    glyph: 'pressure',
    color: 'var(--amber)',
  },
  {
    id: 'lift',
    mark: '落下注意',
    markZh: '防止坠落',
    meaningJa: 'ジャッキは輪止めとウマで支持し、リフトはロックを確認する',
    meaningZh: '千斤顶配轮挡与支架，举升机确认锁止',
    glyph: 'lift',
    color: 'var(--cyan)',
  },
  {
    id: 'rotate',
    mark: '回転注意',
    markZh: '当心旋转',
    meaningJa: '回転しているファンやベルトに手を近づけない',
    meaningZh: '不要把手靠近旋转的风扇或皮带',
    glyph: 'rotate',
    color: 'var(--amber)',
  },
  {
    id: 'waste',
    mark: '廃液回収',
    markZh: '废液回收',
    meaningJa: '廃油・廃液は下水に流さず、決められた容器に集める',
    meaningZh: '废油废液不得倒入下水道，分类收集',
    glyph: 'waste',
    color: 'var(--green)',
  },
];

interface SafetyProps extends InteractiveProps {}

function MatSafetyInteractive({ onComplete }: SafetyProps) {
  const [deck] = useState<SafetyCard[]>(() => {
    const shuffled = [...SAFETY_CARDS];
    // 确定性打乱顺序：按 id 哈希伪随机（避免每次渲染抖动）
    return shuffled.sort((a, b) => {
      const ha = [...a.id].reduce((s, c) => s + c.charCodeAt(0), 0);
      const hb = [...b.id].reduce((s, c) => s + c.charCodeAt(0), 0);
      return ha - hb;
    });
  });
  const [selected, setSelected] = useState<string | null>(null);
  const [matched, setMatched] = useState<string[]>([]);
  const [wrongId, setWrongId] = useState<string | null>(null);
  const [announce, setAnnounce] = useState('');
  const [done, setDone] = useState(false);

  const pickCard = (id: string) => {
    if (selected === null) {
      setSelected(id);
      setAnnounce(`已选择标志 ${deck.find((c) => c.id === id)?.mark}，再选择含义。`);
    } else if (selected === id) {
      setSelected(null);
    } else {
      // 第二次点在另一张「标志」卡片上：切换选择
      setSelected(id);
      setAnnounce(`已改选标志 ${deck.find((c) => c.id === id)?.mark}，再选择含义。`);
    }
  };

  const pickMeaning = (id: string) => {
    if (matched.includes(id)) return;
    if (selected === null) {
      setAnnounce('请先选择一个标志，再选含义。');
      return;
    }
    if (selected === id) {
      const nextMatched = [...matched, id];
      setMatched(nextMatched);
      setSelected(null);
      setWrongId(null);
      setAnnounce(
        `配对成功：${deck.find((c) => c.id === id)?.mark}。已配对 ${nextMatched.length} / ${deck.length}。`,
      );
      if (nextMatched.length === deck.length) {
        setDone(true);
        setAnnounce(`全部配对成功，共 ${deck.length} 对。`);
      }
    } else {
      setWrongId(id);
      document.getElementById(`bi-safety-opt-${id}`)?.focus();
      setAnnounce('不匹配，再试一次。');
    }
  };

  const restart = () => {
    setSelected(null);
    setMatched([]);
    setWrongId(null);
    setDone(false);
    setAnnounce('');
  };

  return (
    <div className="bi bi-safety" aria-label="安全标志配对">
      <p className="bi-prompt" lang="ja">
        安全標識《あんぜんひょうしき》と、その意味《いみ》をみつけてタップしてください。
      </p>
      <p className="bi-prompt-sub muted">
        先点一个安全标志，再点它对应的含义；配对成功会变绿。（8 对，先做完 5 对即可）
      </p>

      <div className="bi-safety-cols">
        <div className="bi-safety-col" role="group" aria-label="安全标志">
          {deck.map((c) => {
            const isMatched = matched.includes(c.id);
            const isSelected = selected === c.id;
            return (
              <button
                key={c.id}
                type="button"
                className={cx(
                  'bi-safety-card',
                  isSelected && 'bi-safety-card--selected',
                  isMatched && 'bi-safety-card--matched',
                )}
                disabled={isMatched || done}
                aria-pressed={isSelected}
                onClick={() => pickCard(c.id)}
              >
                <SafetyGlyph glyph={c.glyph} color={c.color} />
                <span className="bi-safety-card-text">
                  <span lang="ja" className="bi-safety-mark">
                    {c.mark}
                  </span>
                  <span className="muted bi-safety-score">{c.markZh}</span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="bi-safety-col" role="group" aria-label="含义">
          {deck.map((c) => {
            const isMatched = matched.includes(c.id);
            const isWrong = wrongId === c.id;
            return (
              <button
                key={c.id}
                id={`bi-safety-opt-${c.id}`}
                type="button"
                className={cx(
                  'bi-safety-opt',
                  isMatched && 'bi-safety-opt--matched',
                  isWrong && 'bi-safety-opt--wrong',
                )}
                disabled={isMatched || done}
                aria-pressed={isMatched}
                onClick={() => pickMeaning(c.id)}
              >
                <span lang="ja">{c.meaningJa}</span>
                <span className="muted bi-safety-opt-zh">{c.meaningZh}</span>
              </button>
            );
          })}
        </div>
      </div>

      {done && (
        <div className="bi-result bi-result--ok" role="status">
          <p className="bi-result-title">✓ 全部配对成功</p>
          <p className="bi-result-explain">
            安全记忆点：燃料・バッテリの近くは火気厳禁／有機溶剤は換気／高圧は確認／回転物に注意／廃液は回収。
          </p>
        </div>
      )}

      <div className="bi-actions">
        {!done && (
          <button type="button" className="btn bi-btn" onClick={() => onComplete?.(matched.length >= 5)}>
            完成配对（{matched.length}/{deck.length}）
          </button>
        )}
        <button type="button" className="btn btn-ghost bi-btn" onClick={restart}>
          重新开始
        </button>
      </div>

      <span className="bi-sr" aria-live="polite">
        {announce}
      </span>
    </div>
  );
}

function SafetyGlyph({ glyph, color }: { glyph: SafetyCard['glyph']; color: string }) {
  return (
    <svg className="bi-glyph" viewBox="0 0 28 28" aria-hidden="true" focusable="false">
      <circle cx="14" cy="14" r="13" fill="none" stroke={color} strokeWidth="2" />
      {glyph === 'fire' && (
        <path
          d="M14 6 C16 10 19 11 18 16 C17.5 19 16 21 14 21 C12 21 10.5 19 10 16 C9.5 13 12 11 12 8 C12.5 9.5 13 10 13.5 10.5 C13.5 8 13.8 7 14 6 Z"
          fill={color}
            opacity="0.9"
        />
      )}
      {glyph === 'poison' && (
        <g fill={color}>
          <circle cx="14" cy="13" r="5.5" />
          <rect x="12.4" y="5" width="3.2" height="4" rx="1" />
          <circle cx="11.5" cy="19" r="2" />
          <circle cx="16.5" cy="19" r="2" />
        </g>
      )}
      {glyph === 'pressure' && (
        <g fill="none" stroke={color} strokeWidth="2">
          <path d="M14 7 V21 M7 14 H21" />
          <path d="M11 10 L14 7 L17 10 M11 18 L14 21 L17 18 M10 11 L7 14 L10 17 M18 11 L21 14 L18 17" />
        </g>
      )}
      {glyph === 'rotate' && (
        <g fill="none" stroke={color} strokeWidth="2">
          <path d="M14 14 m-5 0 a5 5 0 1 1 5 5" strokeLinecap="round" />
          <path d="M17 18 L19 19 L18 21" />
          <circle cx="14" cy="14" r="1.6" fill={color} />
        </g>
      )}
      {glyph === 'solvent' && (
        <g fill="none" stroke={color} strokeWidth="2">
          <path d="M8 10 C8 6 20 6 20 10 V18 H8 Z" />
          <path d="M11 4 V7 M14 4 V7 M17 4 V7" strokeLinecap="round" />
          <path d="M10 22 C12 20 16 24 18 22" />
        </g>
      )}
      {glyph === 'lift' && (
        <g fill="none" stroke={color} strokeWidth="2">
          <path d="M7 21 H21 M14 21 V9 M10 13 L14 9 L18 13" />
          <path d="M9 21 L8 24 H20 L19 21" />
        </g>
      )}
      {glyph === 'waste' && (
        <g fill="none" stroke={color} strokeWidth="2">
          <path d="M7 10 H21 M11 10 V8 H17 V10 M9 10 L10 21 H18 L19 10" />
          <path d="M12 13 V18 M16 13 V18" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 注册表（key 集合必须与 keys.ts 完全一致）                               */
/* ------------------------------------------------------------------ */

export default {
  'brake-hydraulic': BrakeHydraulicInteractive,
  'inspect-caliper': InspectCaliperInteractive,
  'inspect-check': InspectCheckInteractive,
  'mat-safety': MatSafetyInteractive,
} satisfies Record<string, ComponentType<InteractiveProps>>;
