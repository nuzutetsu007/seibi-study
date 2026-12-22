import { useCallback, useEffect, useRef, useState, type ComponentType } from 'react';
import type { InteractiveProps } from '../types';

/* ================================================================== */
/* 公共工具：reduced-motion / RAF 循环                                  */
/* ================================================================== */

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return undefined;
    const update = () => setReduced(Boolean(mq.matches));
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);
  return reduced;
}

/** 帧驱动循环：active 为 true 时每帧回调 dt（秒） */
function useRaf(active: boolean, onFrame: (dtSec: number) => void) {
  const cbRef = useRef(onFrame);
  cbRef.current = onFrame;
  useEffect(() => {
    if (!active) return undefined;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      cbRef.current(dt);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active]);
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function fmt(v: number, digits = 0): string {
  return v.toFixed(digits);
}

/* ================================================================== */
/* 交互 1：二极管整流 / 充电回路（canvas） — elec-02 充電装置              */
/* ================================================================== */

type DiodeMode = 'demo' | 'bridge';

const CONDUCTION_ANGLE = 30; // 导通角（度）
const WAVE_W = 320;
const WAVE_H = 130;
const WAVE_X0 = 34;
const WAVE_MID = 62;
const WAVE_AMP = 34;

function waveX(i: number): number {
  return WAVE_X0 + (i * (WAVE_W - 44)) / 120;
}
function waveY(v: number): number {
  return WAVE_MID - v * WAVE_AMP;
}

/** 3 相全波整流（6 脉冲）输出相对值（峰值 = 1），alpha 为导通角 */
function sixPulse(deg: number): number {
  const d = ((deg % 360) + 360) % 360;
  const x = ((d + CONDUCTION_ANGLE) % 60) - CONDUCTION_ANGLE; // [-30, 30)
  return Math.cos((x * Math.PI) / 180);
}

/** 单只二极管导通强度（0..1），用于桥臂高亮 */
function diodeStrengths(deg: number): [number, number, number, number] {
  const half = Math.cos(((deg - 180) * Math.PI) / 180);
  const k = 0.35;
  return [
    clamp((Math.cos((deg * Math.PI) / 180) - k) / (1 - k), 0, 1),
    clamp((half - k) / (1 - k), 0, 1),
    clamp((-Math.cos((deg * Math.PI) / 180) - k) / (1 - k), 0, 1),
    clamp((-half - k) / (1 - k), 0, 1),
  ];
}
function ElecRectifierInteractive({ onComplete }: InteractiveProps) {
  const reduced = usePrefersReducedMotion();
  const [mode, setMode] = useState<DiodeMode>('demo');
  const [reversed, setReversed] = useState(false);
  const [angle, setAngle] = useState(0); // 0..360 相位（度）
  const [running, setRunning] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [done, setDone] = useState(false);

  useRaf(running && !reduced, (dt) => {
    setAngle((a) => (a + 150 * speed * dt) % 360);
  });

  const markDone = useCallback(() => {
    setDone((d) => {
      if (!d) onComplete?.(true);
      return true;
    });
  }, [onComplete]);

  const step = (delta: number) => {
    setRunning(false);
    setAngle((a) => (((a + delta) % 360) + 360) % 360);
  };

  const rad = (angle * Math.PI) / 180;
  const wave = Math.sin(rad);
  const bridgeOut = sixPulse(angle);
  const halfOut = reversed ? 0 : Math.max(0, wave);
  const effective = mode === 'demo' ? halfOut : reversed ? 0 : bridgeOut;

  const strengths = diodeStrengths(angle);
  const currentNow = effective * 0.8; // 额定峰值 0.8A（示意）
  const charging = currentNow > 0.05;

  const inputPts: string[] = [];
  const outputPts: string[] = [];
  for (let i = 0; i <= 120; i++) {
    const deg = i * 3;
    inputPts.push(`${waveX(i).toFixed(1)},${waveY(Math.sin((deg * Math.PI) / 180)).toFixed(1)}`);
    const v = mode === 'demo' ? (reversed ? 0 : Math.max(0, Math.sin((deg * Math.PI) / 180))) : reversed ? 0 : sixPulse(deg);
    outputPts.push(`${waveX(i).toFixed(1)},${waveY(v).toFixed(1)}`);
  }
  const cursorX = waveX((angle / 360) * 120);
  const cursorV = mode === 'demo' ? halfOut : reversed ? 0 : bridgeOut;

  const modeBtn = (target: DiodeMode, label: string) => (
    <button
      type="button"
      className="btn btn-sm elec-chip-btn"
      aria-pressed={mode === target}
      onClick={() => {
        setMode(target);
        if (target === 'bridge') {
          setReversed(false);
          setRunning(!reduced);
          markDone();
        } else {
          setRunning(!reduced);
        }
      }}
    >
      {label}
    </button>
  );

  return (
    <div className="elec-root" role="group" aria-label="ダイオード整流・充電回路">
      <div className="elec-dark">
        <p className="elec-lead-ja" lang="ja">
          オルタネータがつくる<b>交流</b>を、ダイオードで<b className="elec-accent">直流</b>に変えてバッテリを充電する。
        </p>

        <svg viewBox="0 0 340 220" className="elec-svg" role="img" aria-label="交流→ダイオードブリッジ→バッテリの整流回路図">
          {/* 交流源 */}
          <circle cx="46" cy="72" r="24" fill="var(--surface-3)" stroke="var(--cyan)" strokeWidth="1.5" />
          <text x="46" y="68" textAnchor="middle" fontSize="9" fill="var(--text-2)">AC</text>
          <text x="46" y="80" textAnchor="middle" fontSize="8" fill="var(--cyan)">~ 交流</text>
          <text x="92" y="30" textAnchor="middle" fontSize="8" fill="var(--text-3)">3 相</text>

          {/* 交流 → 桥 导线 */}
          <path d="M70 46 H91" stroke="var(--cyan)" strokeWidth="1.6" />
          <path d="M70 104 H91" stroke="var(--cyan)" strokeWidth="1.6" />
          <path d="M70 46 V104" stroke="var(--border)" strokeWidth="1" strokeDasharray="2 3" />

          {/* 二极管桥：4 只二极管（q0/q1 上桥臂，q2/q3 下桥臂） */}
          {[0, 1, 2, 3].map((q) => {
            const x = q % 2 === 0 ? 104 : 140;
            const y = q < 2 ? 46 : 104;
            const lit = mode === 'bridge' && !reversed && strengths[q] > 0.15;
            return (
              <g key={q} transform={`translate(${x},${y})`}>
                <rect
                  x="-13"
                  y="-9"
                  width="26"
                  height="18"
                  rx="3"
                  fill={lit ? 'var(--amber-soft)' : 'var(--surface-2)'}
                  stroke={lit ? 'var(--amber)' : 'var(--border)'}
                  strokeWidth="1.2"
                />
                <path
                  d="M-7 0 L-1 -5 L-1 5 Z M-1 0 L5 0 M5 -5 L5 5"
                  stroke={lit ? 'var(--amber)' : 'var(--text-3)'}
                  strokeWidth="1.3"
                  fill="none"
                />
              </g>
            );
          })}
          <text x="160" y="78" fontSize="8" fill="var(--text-3)" transform="rotate(90 160 78)">ブリッジ</text>

          {/* 桥 → 直流母线 */}
          <path
            d="M153 46 H214 V60"
            fill="none"
            stroke={charging && mode === 'bridge' ? 'var(--amber)' : 'var(--border)'}
            strokeWidth="2"
          />
          <path
            d="M153 104 H198 V72"
            fill="none"
            stroke={charging && mode === 'bridge' ? 'var(--amber)' : 'var(--border)'}
            strokeWidth="2"
          />

          {/* 调节器 */}
          <rect x="176" y="44" width="34" height="18" rx="3" fill="var(--surface-2)" stroke="var(--border)" />
          <text x="193" y="56" textAnchor="middle" fontSize="7.5" fill="var(--text-2)">REG 14.4V</text>

          {/* 蓄电池 */}
          <g transform="translate(214,60)">
            <rect x="0" y="0" width="112" height="62" rx="6" fill="var(--surface-2)" stroke={charging ? 'var(--amber)' : 'var(--border)'} strokeWidth="1.5" />
            <rect x="14" y="-7" width="16" height="7" rx="2" fill="var(--red)" />
            <rect x="70" y="-7" width="16" height="7" rx="2" fill="var(--cyan)" />
            <text x="22" y="-10" textAnchor="middle" fontSize="8" fill="var(--red)">＋</text>
            <text x="78" y="-10" textAnchor="middle" fontSize="8" fill="var(--cyan)">－</text>
            <text x="56" y="15" textAnchor="middle" fontSize="9" fill="var(--text)">鉛バッテリ</text>
            <text x="56" y="28" textAnchor="middle" fontSize="8" fill="var(--text-3)">12V（6 セル）</text>
            <rect x="16" y="40" width="80" height="8" rx="3" fill="var(--surface-3)" />
            <rect
              x="16"
              y="40"
              width={clamp(0.25 + effective * 0.75, 0, 1) * 80}
              height="8"
              rx="3"
              fill={charging ? 'var(--amber)' : 'var(--text-3)'}
            />
            <text x="56" y="59" textAnchor="middle" fontSize="7.5" fill="var(--text-3)">充電中 / CHARGING</text>
          </g>

          {/* 搭铁 */}
          <path d="M258 122 V136 M270 136 H246 M270 142 H246 M270 148 H246" stroke="var(--text-3)" strokeWidth="1.2" fill="none" />
          <text x="278" y="142" fontSize="8" fill="var(--text-3)">アース</text>
        </svg>

        {/* 波形面板 */}
        <div className="elec-wave-box">
          <div className="elec-wave-head">
            <span className="elec-mini-chip">交流入力（青）</span>
            <span className="elec-mini-chip elec-mini-chip--cyan">{reduced ? 'REDUCED' : `位相 ${fmt(angle)}°`}</span>
          </div>
          <svg viewBox={`0 0 ${WAVE_W} ${WAVE_H}`} className="elec-wave-svg" role="img" aria-label="交流と直流の波形">
            <line x1={WAVE_X0 - 6} y1={WAVE_MID} x2={WAVE_W - 6} y2={WAVE_MID} stroke="var(--border)" strokeWidth="1" />
            <text x="2" y={WAVE_MID - 3} fontSize="7.5" fill="var(--text-3)">＋</text>
            <text x="2" y={WAVE_MID + 10} fontSize="7.5" fill="var(--text-3)">－</text>
            <polyline points={inputPts.join(' ')} fill="none" stroke="var(--cyan)" strokeWidth="1.2" opacity="0.55" />
            <polyline points={outputPts.join(' ')} fill="none" stroke={reversed ? 'var(--text-3)' : 'var(--amber)'} strokeWidth="1.8" />
            <line x1={cursorX} y1={WAVE_MID - WAVE_AMP - 6} x2={cursorX} y2={WAVE_MID + WAVE_AMP + 6} stroke="var(--amber)" strokeWidth="0.9" strokeDasharray="3 2" />
            <circle cx={cursorX} cy={waveY(cursorV)} r="3" fill="var(--amber)" />
          </svg>
          <p className="elec-wave-caption muted" lang="ja">
            {mode === 'demo'
              ? '半波整流：正の半サイクルだけ流れる（逆方向は遮断）'
              : '全波整流（3 相 6 パルス）：常に電流が流れ、脈動が小さい'}
          </p>
        </div>
      </div>

      <div className="elec-status-bar" role="status" aria-live="polite">
        <span className="elec-status-line">
          {charging ? (
            <>
              <span className="elec-dot elec-dot--amber" aria-hidden="true" />
              充電電流 <b>{fmt(currentNow, 2)} A</b> → バッテリ 12V（直流）
            </>
          ) : (
            <>
              <span className="elec-dot" aria-hidden="true" />
              電流 0 A（ダイオードが逆方向を遮断）
            </>
          )}
        </span>
        <span className="muted elec-status-sub">
          {reversed ? 'ダイオードは逆方向に電流を通さない' : '一方向にだけ電流を通す＝整流'}
        </span>
      </div>

      <div className="elec-ctrl-row">
        {modeBtn('demo', '半波（逆方向あり）')}
        {modeBtn('bridge', '全波（6 パルス）')}
        <button
          type="button"
          className="btn btn-sm elec-chip-btn"
          aria-pressed={reversed}
          onClick={() => {
            setReversed((r) => !r);
            markDone();
          }}
        >
          {reversed ? 'ダイオード：逆方向' : 'ダイオード：正方向'}
        </button>
      </div>

      <div className="elec-ctrl-row">
        {reduced ? (
          <>
            <button type="button" className="btn btn-sm" onClick={() => step(-30)}>
              ◀ 30° 戻す
            </button>
            <button type="button" className="btn btn-sm" onClick={() => step(30)}>
              30° 進む ▶
            </button>
          </>
        ) : (
          <button
            type="button"
            className="btn btn-sm btn-primary"
            aria-pressed={running}
            onClick={() => {
              setRunning((r) => {
                if (!r) markDone();
                return !r;
              });
            }}
          >
            {running ? '一時停止' : '再生'}
          </button>
        )}
        <label className="elec-range-label">
          <span className="muted">速度</span>
          <input
            type="range"
            min="0.4"
            max="2.4"
            step="0.2"
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
            aria-label="波形の速度"
            disabled={reduced}
          />
          <span className="mono elec-range-value">{fmt(speed, 1)}×</span>
        </label>
      </div>

      {done && (
        <p className="elec-complete" role="status">
          ✓ 整流の向きを確認しました：交流 → ダイオード → 直流
        </p>
      )}
    </div>
  );
}

/* ================================================================== */
/* 交互 2：点火顺序 1-3-4-2（canvas） — elec-03 始動装置と点火装置        */
/* ================================================================== */

const FIRING_ORDER = [1, 3, 4, 2] as const;
const CYCLE_DEG = 720;
const SPARK_MS = 130;

const FIRING_COLOR: Record<number, string> = {
  1: 'var(--amber)',
  2: 'var(--cyan)',
  3: 'var(--green)',
  4: 'var(--red)',
};

type Stroke = '吸気' | '圧縮' | '燃焼' | '排気';
const STROKES: Stroke[] = ['燃焼', '排気', '吸気', '圧縮'];

/** 点火顺序槽位：1→0, 3→1, 4→2, 2→3；槽位 s 的点火角为 s×180° */
function slotOf(cyl: number): number {
  return FIRING_ORDER.indexOf(cyl as 1 | 2 | 3 | 4);
}
function igniteAngle(cyl: number): number {
  return slotOf(cyl) * 180;
}
/** 行程：槽位内 0-180° 为燃焼（点火后做功），180-360° 排気，360-540° 吸気，540-720° 圧縮 */
function strokeOf(cyl: number, deg: number): Stroke {
  const s = slotOf(cyl);
  if (s < 0) return '吸気';
  const rel = (((deg - s * 180) % CYCLE_DEG) + CYCLE_DEG) % CYCLE_DEG;
  return STROKES[Math.floor(rel / 180)];
}
/** 活塞位移 0（上死点）..1（下死点）；点火角（rel=0）处于上死点 */
function pistonOf(cyl: number, deg: number): number {
  const s = slotOf(cyl);
  const rel = (((deg - s * 180) % CYCLE_DEG) + CYCLE_DEG) % CYCLE_DEG;
  return 0.5 - 0.5 * Math.cos((rel * Math.PI) / 180);
}

function ElecFiringOrderInteractive({ onComplete }: InteractiveProps) {
  const reduced = usePrefersReducedMotion();
  const [deg, setDeg] = useState(0);
  const [running, setRunning] = useState(true);
  const [rpm, setRpm] = useState(900);
  const [done, setDone] = useState(false);
  const [spark, setSpark] = useState<{ cyl: number; at: number } | null>(null);
  const prevRef = useRef(0);
  const firedRef = useRef<Set<number>>(new Set());
  const timerRef = useRef<number | undefined>(undefined);

  useRaf(running && !reduced, (dt) => {
    const degPerSec = (rpm / 60) * 360 * 0.125; // 900rpm → 120°/s（视觉缩放 1/8）
    setDeg((d) => (d + degPerSec * dt) % CYCLE_DEG);
  });

  // 跨过点火时刻时记录火花
  useEffect(() => {
    const prev = prevRef.current;
    prevRef.current = deg;
    if (deg === prev) return;
    const wrapped = deg < prev;
    let hitCyl: number | null = null;
    for (const cyl of FIRING_ORDER) {
      const a = igniteAngle(cyl);
      const hit = wrapped ? a >= prev || a < deg : a > prev && a <= deg;
      if (hit) {
        hitCyl = cyl;
        break;
      }
    }
    if (hitCyl === null) return;
    setSpark({ cyl: hitCyl, at: Date.now() });
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setSpark(null), SPARK_MS);
    firedRef.current.add(hitCyl);
    if (firedRef.current.size >= 4 && !done) {
      setDone(true);
      onComplete?.(true);
    }
  }, [deg, done, onComplete]);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const fire = (cyl: number) => {
    setSpark({ cyl, at: Date.now() });
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setSpark(null), SPARK_MS);
    firedRef.current.add(cyl);
    if (firedRef.current.size >= 4 && !done) {
      setDone(true);
      onComplete?.(true);
    }
  };

  const jumpTo = (cyl: number) => {
    setRunning(false);
    setDeg(igniteAngle(cyl));
    fire(cyl);
  };

  const step = (delta: number) => {
    setRunning(false);
    setDeg((d) => (((d + delta) % CYCLE_DEG) + CYCLE_DEG) % CYCLE_DEG);
  };

  const litCyl = spark?.cyl ?? null;
  const currentFiring = FIRING_ORDER.find((c) => {
    const rel = (((deg - slotOf(c) * 180) % CYCLE_DEG) + CYCLE_DEG) % CYCLE_DEG;
    return rel < 180;
  });

  return (
    <div className="elec-root" role="group" aria-label="4 気筒点火順序 1-3-4-2">
      <div className="elec-dark">
        <p className="elec-lead-ja" lang="ja">
          クランク 2 回転（720°）で各気筒が 1 回点火。順序は <b className="elec-accent">1 → 3 → 4 → 2</b>。
        </p>

        <svg viewBox="0 0 320 210" className="elec-svg" role="img" aria-label="4 気筒の点火順序とピストン位置">
          {/* 曲轴 720° 圆盘 */}
          <g transform="translate(62,74)">
            <circle cx="0" cy="0" r="42" fill="var(--surface-2)" stroke="var(--border)" strokeWidth="1.5" />
            <circle cx="0" cy="0" r="34" fill="none" stroke="var(--border-soft)" strokeWidth="1" />
            <line x1="0" y1="-42" x2="0" y2="-34" stroke="var(--cyan)" strokeWidth="2" />
            <text x="0" y="-46" textAnchor="middle" fontSize="8" fill="var(--cyan)">0° TDC</text>
            <line x1="0" y1="42" x2="0" y2="34" stroke="var(--amber)" strokeWidth="2" />
            <text x="0" y="54" textAnchor="middle" fontSize="7.5" fill="var(--amber)">360° 点火</text>
            <line x1="-42" y1="0" x2="-34" y2="0" stroke="var(--text-3)" strokeWidth="1.2" />
            <line x1="42" y1="0" x2="34" y2="0" stroke="var(--text-3)" strokeWidth="1.2" />
            {(() => {
              const a = (deg * Math.PI) / 180;
              return (
                <>
                  <line x1="0" y1="0" x2={Math.cos(a) * 32} y2={Math.sin(a) * 32} stroke="var(--amber)" strokeWidth="2.4" strokeLinecap="round" />
                  <circle cx={Math.cos(a) * 32} cy={Math.sin(a) * 32} r="3" fill="var(--amber)" />
                </>
              );
            })()}
            <circle cx="0" cy="0" r="4" fill="var(--text)" />
            <text x="0" y="-14" textAnchor="middle" fontSize="7" fill="var(--text-3)">CRANK</text>
          </g>

          {/* 四个气缸（按 1-3-4-2 横向排列） */}
          {FIRING_ORDER.map((cyl, idx) => {
            const x = 128 + idx * 48;
            const top = 52;
            const h = pistonOf(cyl, deg);
            const cy = top + h * 74;
            const st = strokeOf(cyl, deg);
            const lit = litCyl === cyl;
            return (
              <g key={cyl}>
                <rect
                  x={x - 15}
                  y={top - 10}
                  width="30"
                  height="108"
                  rx="4"
                  fill="var(--surface-2)"
                  stroke={lit ? FIRING_COLOR[cyl] : 'var(--border)'}
                  strokeWidth={lit ? 2 : 1}
                />
                <line x1={x} y1={top - 10} x2={x} y2={top - 1} stroke={lit ? FIRING_COLOR[cyl] : 'var(--text-3)'} strokeWidth="2" />
                {lit && (
                  <g>
                    <circle cx={x} cy={top + 2} r="8" fill="var(--amber)" opacity="0.22" />
                    <path d={`M${x - 6} ${top - 3} l5 4 l-4 2 l5 4`} fill="none" stroke="var(--amber)" strokeWidth="1.6" />
                  </g>
                )}
                <rect x={x - 12} y={cy - 5} width="24" height="10" rx="2" fill={lit ? 'var(--amber)' : 'var(--text-2)'} opacity={lit ? 1 : 0.55} />
                <circle cx={x - 9} cy={top} r="2" fill={st === '吸気' ? 'var(--cyan)' : 'var(--text-3)'} />
                <circle cx={x + 9} cy={top} r="2" fill={st === '排気' ? 'var(--red)' : 'var(--text-3)'} />
                <text x={x} y={top + 112} textAnchor="middle" fontSize="8" fill={lit ? FIRING_COLOR[cyl] : 'var(--text-3)'}>
                  {st}
                </text>
                <text x={x} y={top + 126} textAnchor="middle" fontSize="8" fill="var(--text-2)">
                  {cyl} 番
                </text>
              </g>
            );
          })}

          {/* 0..720 角度刻度条（点火时刻 + 正时标记） */}
          <g transform="translate(0,188)">
            <line x1="30" y1="0" x2="290" y2="0" stroke="var(--border)" strokeWidth="2" />
            {FIRING_ORDER.map((cyl) => {
              const px = 30 + (igniteAngle(cyl) / CYCLE_DEG) * 260;
              return (
                <g key={cyl}>
                  <line x1={px} y1="-5" x2={px} y2="5" stroke={FIRING_COLOR[cyl]} strokeWidth="2" />
                  <text x={px} y="16" textAnchor="middle" fontSize="7.5" fill={FIRING_COLOR[cyl]}>{cyl}</text>
                </g>
              );
            })}
            <text x="30" y="-8" fontSize="7" fill="var(--text-3)">0°</text>
            <text x="290" y="-8" textAnchor="end" fontSize="7" fill="var(--text-3)">720°</text>
          </g>
        </svg>
      </div>

      <div className="elec-status-bar" role="status" aria-live="polite">
        <span className="elec-status-line">
          {litCyl !== null ? (
            <>
              <span className="elec-dot elec-dot--amber" aria-hidden="true" />
              <b>{litCyl} 番</b> 点火！（{strokeOf(litCyl, deg)}行程・圧縮上死点付近）
            </>
          ) : (
            <>
              <span className="elec-dot" aria-hidden="true" />
              {currentFiring ? `${currentFiring} 番：${strokeOf(currentFiring, deg)}行程` : '待機'}
            </>
          )}
          <span className="muted"> · {Math.round(deg)}° / 720°</span>
        </span>
        <span className="muted elec-status-sub">
          {reduced ? 'アニメーション OFF：90° ずつのステップで確認できます' : '正时标记：0° / 360° と 180° 刻みの点火時刻'}
        </span>
      </div>

      <div className="elec-ctrl-row">
        {reduced ? (
          <>
            <button type="button" className="btn btn-sm" onClick={() => step(-90)}>
              ◀ 90° 戻す
            </button>
            <button type="button" className="btn btn-sm" onClick={() => step(90)}>
              90° 進む ▶
            </button>
          </>
        ) : (
          <button type="button" className="btn btn-sm btn-primary" aria-pressed={running} onClick={() => setRunning((r) => !r)}>
            {running ? '一時停止' : '再生'}
          </button>
        )}
        <label className="elec-range-label">
          <span className="muted">回転数</span>
          <input
            type="range"
            min="600"
            max="4000"
            step="100"
            value={rpm}
            onChange={(e) => setRpm(Number(e.target.value))}
            aria-label="エンジン回転数（rpm）"
            disabled={reduced}
          />
          <span className="mono elec-range-value">{rpm} rpm</span>
        </label>
      </div>

      <div className="elec-fire-order">
        {FIRING_ORDER.map((cyl, i) => (
          <span key={cyl} className="elec-fire-item">
            <button
              type="button"
              className={`elec-fire-btn ${litCyl === cyl ? 'is-lit' : ''}`}
              style={{ borderColor: FIRING_COLOR[cyl] }}
              onClick={() => jumpTo(cyl)}
              aria-label={`${cyl} 番気筒の点火位置へ`}
            >
              {cyl}
            </button>
            {i < FIRING_ORDER.length - 1 && (
              <span className="elec-fire-arrow" aria-hidden="true">
                →
              </span>
            )}
          </span>
        ))}
      </div>

      {done && (
        <p className="elec-complete" role="status">
          ✓ 1 → 3 → 4 → 2 の点火順序を確認しました
        </p>
      )}
    </div>
  );
}

/* ================================================================== */
/* 交互 3：蓄电池 / 起动机电路（state） — elec-03 始動装置と点火装置      */
/* ================================================================== */

type CircuitStage = 'open' | 'switch' | 'crank';

interface PartInfo {
  id: string;
  nameJa: string;
  nameZh: string;
  roleJa: string;
  roleZh: string;
}

const CIRCUIT_PARTS: PartInfo[] = [
  {
    id: 'battery',
    nameJa: 'バッテリ',
    nameZh: '蓄电池',
    roleJa: '12V の直流電源。6 セル直列。始動時は数百 A の大電流を供給する。',
    roleZh: '12V 直流电源（6 单格串联），起动时提供数百安大电流。',
  },
  {
    id: 'ignition',
    nameJa: 'イグニション・スイッチ',
    nameZh: '点火开关',
    roleJa: 'キー操作で始動回路を ON/OFF する。ON で補機・点火系へ、ST で始動系へ通電。',
    roleZh: '用钥匙接通/断开起动回路；ON 供仪表与点火，ST 供起动机。',
  },
  {
    id: 'magnet',
    nameJa: 'マグネット・スイッチ',
    nameZh: '电磁开关',
    roleJa: '小電流で大電流接点を閉じ、ピニオンを押し出してリング・ギヤにかみ合わせる。',
    roleZh: '用小电流闭合大电流触点，同时推出小齿轮与飞轮齿圈啮合。',
  },
  {
    id: 'starter',
    nameJa: 'スタータ・モータ',
    nameZh: '起动机',
    roleJa: '直流直巻電動機。小さいのに大きな回転力を出し、エンジンを回す。',
    roleZh: '直流串励电动机，体积小却转矩大，带动发动机转动。',
  },
  {
    id: 'ground',
    nameJa: 'アース（接地）',
    nameZh: '搭铁',
    roleJa: '配線の一端をボディに接続し、電流の戻り道になる。',
    roleZh: '导线一端接车身，作为电流回路返回路径。',
  },
];

const STAGE_ORDER: Record<CircuitStage, number> = { open: 0, switch: 1, crank: 2 };

function ElecBatteryStarterInteractive({ onComplete }: InteractiveProps) {
  const reduced = usePrefersReducedMotion();
  const [selected, setSelected] = useState('battery');
  const [stage, setStage] = useState<CircuitStage>('open');
  const [done, setDone] = useState(false);

  const info = CIRCUIT_PARTS.find((p) => p.id === selected) ?? CIRCUIT_PARTS[0];
  const closed = STAGE_ORDER[stage] >= 1;
  const cranking = stage === 'crank';
  const flow = closed;

  const onStage = (next: CircuitStage) => {
    setStage(next);
    if (next === 'crank' && !done) {
      setDone(true);
      onComplete?.(true);
    }
  };

  const wire = (lit: boolean, d: string) => (
    <path
      d={d}
      fill="none"
      stroke={lit ? 'var(--amber)' : 'var(--border)'}
      strokeWidth={lit ? 2.2 : 1.6}
    />
  );

  const partBox = (id: string, x: number, y: number, w: number, h: number, labelJa: string, labelSub: string) => {
    const isSel = selected === id;
    return (
      <g
        role="button"
        tabIndex={0}
        aria-label={`${labelJa}を選択`}
        aria-pressed={isSel}
        className="elec-part elec-part--btn"
        onClick={() => setSelected(id)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setSelected(id);
          }
        }}
      >
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          rx="5"
          fill={isSel ? 'var(--amber-soft)' : 'var(--surface-2)'}
          stroke={isSel ? 'var(--amber)' : 'var(--border)'}
          strokeWidth={isSel ? 2 : 1.2}
        />
        <text x={x + w / 2} y={y + h / 2 - 2} textAnchor="middle" fontSize="8.5" fill="var(--text)">
          {labelJa}
        </text>
        <text x={x + w / 2} y={y + h / 2 + 10} textAnchor="middle" fontSize="7.5" fill="var(--text-3)">
          {labelSub}
        </text>
      </g>
    );
  };

  return (
    <div className="elec-root" role="group" aria-label="バッテリ・始動回路">
      <div className="elec-dark">
        <p className="elec-lead-ja" lang="ja">
          イグニション・スイッチ → マグネット・スイッチ → スタータ・モータ → アース。
          部品をタップして働きを確認し、スイッチを閉じて電流の通り道を見る。
        </p>

        <svg viewBox="0 0 340 210" className="elec-svg" role="img" aria-label="バッテリからスタータまでの始動回路図">
          {/* 导线：battery + → ignition → magnet → starter → ground → battery − */}
          {wire(flow, 'M94 62 H128')}
          {wire(flow, 'M184 62 H208')}
          {wire(flow, 'M258 62 V112')}
          {wire(cranking, 'M242 134 V172 H63 V192 H52 V102')}

          {/* 电流方向箭头（闭合时） */}
          {flow && (
            <>
              <polygon points="114,58 122,62 114,66" fill="var(--amber)" />
              <polygon points="193,58 201,62 193,66" fill="var(--amber)" />
              <polygon points="254,74 258,82 262,74" fill="var(--amber)" />
            </>
          )}
          {cranking && (
            <>
              <polygon points="150,168 158,172 150,176" fill="var(--amber)" />
              <polygon points="48,140 52,132 56,140" fill="var(--amber)" />
              {!reduced && (
                <circle r="3" fill="var(--amber)">
                  <animateMotion dur="2.4s" repeatCount="indefinite" path="M94 62 H128 H184 H208 V62 V112 M258 62 V112 M242 134 V172 H63 V192 H52 V102" />
                </circle>
              )}
            </>
          )}

          {/* 蓄电池 */}
          {partBox('battery', 30, 40, 64, 44, 'バッテリ', '12V')}
          <text x="38" y="37" fontSize="9" fill="var(--red)">＋</text>
          <text x="82" y="37" fontSize="9" fill="var(--cyan)">－</text>

          {/* 点火开关（可切换闭合） */}
          <g
            role="button"
            tabIndex={0}
            aria-label={`イグニション・スイッチ：${closed ? '閉じている' : '開いている'}。押して切り替え`}
            className="elec-part elec-part--btn"
            onClick={() => onStage(closed ? 'open' : 'switch')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onStage(closed ? 'open' : 'switch');
              }
            }}
          >
            <rect
              x={128}
              y={44}
              width={56}
              height={36}
              rx="5"
              fill={closed ? 'var(--green-soft)' : 'var(--surface-2)'}
              stroke={closed ? 'var(--green)' : selected === 'ignition' ? 'var(--amber)' : 'var(--border)'}
              strokeWidth="1.4"
            />
            <circle cx="142" cy="62" r="3" fill="var(--text-2)" />
            <circle cx="170" cy="62" r="3" fill="var(--text-2)" />
            <line
              x1="142"
              y1="62"
              x2={closed ? 170 : 166}
              y2={closed ? 62 : 48}
              stroke={closed ? 'var(--green)' : 'var(--text-2)'}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <text x="156" y="90" textAnchor="middle" fontSize="7.5" fill="var(--text-3)">
              {closed ? 'ON（閉）' : 'OFF（開）'}
            </text>
          </g>

          {/* 电磁开关 */}
          {partBox('magnet', 208, 44, 50, 38, 'マグネット', 'S/W')}

          {/* 起动机 */}
          {partBox('starter', 214, 112, 56, 44, 'スタータ', cranking ? '回転中' : '停止')}
          {cranking && (
            <g>
              <circle cx="284" cy="134" r="7" fill="none" stroke="var(--amber)" strokeWidth="2" strokeDasharray="3 3" />
              <text x="284" y="153" textAnchor="middle" fontSize="7.5" fill="var(--amber)">大電流</text>
            </g>
          )}

          {/* 搭铁 */}
          {partBox('ground', 30, 148, 66, 34, 'アース', 'GND')}
          <path d="M98 165 H108 M108 160 V170 M98 172 H108" stroke="var(--text-3)" strokeWidth="1.2" fill="none" />
          <text x="112" y="168" fontSize="7" fill="var(--text-3)">ボディ</text>
          <path d="M52 102 V148" stroke={flow ? 'var(--amber)' : 'var(--border)'} strokeWidth="1.6" />
        </svg>

        <div className="elec-ctrl-row">
          <button type="button" className="btn btn-sm elec-chip-btn" aria-pressed={stage === 'open'} onClick={() => onStage('open')}>
            OFF（開）
          </button>
          <button type="button" className="btn btn-sm elec-chip-btn" aria-pressed={stage === 'switch'} onClick={() => onStage('switch')}>
            ON（閉）
          </button>
          <button type="button" className="btn btn-sm elec-chip-btn elec-chip-btn--crank" aria-pressed={cranking} onClick={() => onStage('crank')}>
            START（クランク）
          </button>
        </div>
      </div>

      <div className="elec-status-bar" role="status" aria-live="polite">
        <span className="elec-status-line">
          {stage === 'open' && (
            <>
              <span className="elec-dot" aria-hidden="true" />
              回路 OFF：電流は流れない
            </>
          )}
          {stage === 'switch' && (
            <>
              <span className="elec-dot elec-dot--amber" aria-hidden="true" />
              小電流 ON：イグニション S/W → マグネット S/W → 起動準備
            </>
          )}
          {cranking && (
            <>
              <span className="elec-dot elec-dot--amber" aria-hidden="true" />
              START：大電流が スタータ → アース へ流れ、エンジンを回す
            </>
          )}
        </span>
        <span className="muted elec-status-sub">
          電流経路：バッテリ＋ → イグニション S/W → マグネット S/W → スタータ → アース → バッテリ－
        </span>
      </div>

      <div className="elec-part-info" role="region" aria-label="選択した部品の働き">
        <div className="elec-part-info-head">
          <span className="badge badge-cyan" lang="ja">
            {info.nameJa}
          </span>
          <span className="muted">{info.nameZh}</span>
        </div>
        <p className="elec-part-role-ja" lang="ja">
          {info.roleJa}
        </p>
        <p className="muted elec-part-role-zh">{info.roleZh}</p>
        <div className="elec-part-tabs" role="group" aria-label="部品を選ぶ">
          {CIRCUIT_PARTS.map((p) => (
            <button key={p.id} type="button" className="elec-tab" aria-pressed={selected === p.id} onClick={() => setSelected(p.id)}>
              {p.nameJa}
            </button>
          ))}
        </div>
      </div>

      {done && (
        <p className="elec-complete" role="status">
          ✓ 始動回路の電流経路を確認しました
        </p>
      )}
    </div>
  );
}

/* ================================================================== */
/* 注册表                                                              */
/* ================================================================== */

export default {
  'elec-rectifier': ElecRectifierInteractive,
  'elec-firing-order': ElecFiringOrderInteractive,
  'elec-battery-starter': ElecBatteryStarterInteractive,
} satisfies Record<string, ComponentType<InteractiveProps>>;
