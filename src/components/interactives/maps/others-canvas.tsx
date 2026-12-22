import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import type { InteractiveProps } from '../types';

/* 公共工具：CSS 变量、减少动画、数值格式、滑块行 */

function readVar(name: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function fmt(v: number, digits = 0): string {
  return v.toFixed(digits);
}

function getPalette() {
  return {
    text2: readVar('--text-2', '#93a1b1'),
    text3: readVar('--text-3', '#5c6b7c'),
    border: readVar('--border', '#263241'),
    borderSoft: readVar('--border-soft', '#1b2430'),
    surface2: readVar('--surface-2', '#171e28'),
    amber: readVar('--amber', '#f5a524'),
    amberLine: readVar('--amber-line', 'rgba(245, 165, 36, 0.4)'),
    cyan: readVar('--cyan', '#58c4dc'),
    green: readVar('--green', '#34d399'),
    red: readVar('--red', '#f87171'),
    mono: readVar('--font-mono', 'monospace'),
    sans: readVar('--font-sans', 'sans-serif'),
  };
}

function drawPolyline(
  ctx: CanvasRenderingContext2D,
  pts: Array<[number, number]>,
  color: string,
  width = 2,
  dash: number[] = [],
) {
  if (pts.length < 2) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke();
  ctx.restore();
}

interface RangeRowProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  valueText: string;
  onChange: (v: number) => void;
}

function RangeRow({ id, label, value, min, max, step, valueText, onChange }: RangeRowProps) {
  return (
    <div className="interactive-range-row">
      <span className="interactive-range-label" id={`${id}-lbl`}>
        {label}
      </span>
      <input
        id={id}
        type="range"
        className="interactive-range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-labelledby={`${id}-lbl`}
        aria-valuetext={valueText}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <span className="interactive-range-value mono" aria-hidden="true">
        {valueText}
      </span>
    </div>
  );
}

/* 1. EFI 空燃比反馈（fuel-efi-afr / state）
 *    空燃比滑块 12–18:1 → 浓/稀判定、O2 传感器、ECU 喷油修正（3 帧延迟收敛）、三元催化效率。
 */

const AFR_STOICH = 14.7;
const AFR_MIN = 12;
const AFR_MAX = 18;

function fuelStatus(afr: number): { label: string; tone: 'rich' | 'stoich' | 'lean'; o2: string } {
  const d = afr - AFR_STOICH;
  if (d < -0.15) return { label: '濃い（リッチ）', tone: 'rich', o2: '高電圧（酸素不足）' };
  if (d > 0.15) return { label: '薄い（リーン）', tone: 'lean', o2: '低電圧（酸素過剰）' };
  return { label: '理論空燃比', tone: 'stoich', o2: '切替点付近' };
}

/** 三元催化器效率：14.7 附近窗宽约 ±0.85 的归一化高斯 */
function catalystEfficiency(afr: number): number {
  const x = (afr - AFR_STOICH) / 0.85;
  return Math.exp(-0.5 * x * x);
}

interface EfiFrame {
  step: number;
  afr: number;
  corr: number;
}

/** 3 帧延迟收敛：误差 e_k = e_0 · 0.5^k（每帧修正 50%） */
function buildEfiFrames(afr: number): EfiFrame[] {
  const out: EfiFrame[] = [];
  let err = afr - AFR_STOICH;
  out.push({ step: 0, afr, corr: 0 });
  for (let k = 1; k <= 3; k++) {
    err = err * 0.5;
    out.push({ step: k, afr: AFR_STOICH + err, corr: AFR_STOICH + err - afr });
  }
  return out;
}

const TONE_COLOR = {
  rich: 'var(--red)',
  stoich: 'var(--green)',
  lean: 'var(--cyan)',
} as const;

function FuelEfiAfrInteractive({ unit, onComplete }: InteractiveProps) {
  const [afr, setAfr] = useState(16);
  const notified = useRef(false);

  const status = fuelStatus(afr);
  const eff = catalystEfficiency(afr);
  const frames = useMemo(() => buildEfiFrames(afr), [afr]);
  const finalCorr = frames[frames.length - 1].corr;
  const finalPct = clamp(finalCorr * 100, -100, 100);

  useEffect(() => {
    if (notified.current) return;
    const last = frames[frames.length - 1];
    if (Math.abs(last.afr - AFR_STOICH) <= 0.7) {
      notified.current = true;
      onComplete?.(true);
    }
  }, [frames, onComplete]);

  return (
    <div className="interactive-panel" role="group" aria-label="EFI 空燃比反馈">
      <p className="interactive-lead">
        混合気を濃く（12:1）／薄く（18:1）にして、O2 センサの信号で ECU が噴射量を補正する流れを見ましょう。
        理論空燃比は <strong className="mono">14.7 : 1</strong>。
      </p>

      <RangeRow
        id="efi-afr"
        label="空燃比（空気：ガソリン）"
        value={afr}
        min={AFR_MIN}
        max={AFR_MAX}
        step={0.1}
        valueText={`${fmt(afr, 1)} : 1`}
        onChange={(v) => setAfr(v)}
      />

      <div className="interactive-readout" role="status" aria-live="polite">
        <span
          className="interactive-chip"
          style={{ borderColor: TONE_COLOR[status.tone], color: TONE_COLOR[status.tone] }}
        >
          {status.label}
        </span>
        <span className="interactive-chip">O2 センサ：{status.o2}</span>
        <span className="interactive-chip">
          三元触媒効率：<strong className="mono">{fmt(eff * 100, 0)}%</strong>
        </span>
      </div>

      <div className="interactive-bar">
        <div
          className="interactive-bar-fill"
          style={{ width: `${eff * 100}%`, background: 'var(--green)' }}
          role="progressbar"
          aria-label="三元催化器净化效率"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(eff * 100)}
        />
      </div>
      <p className="interactive-note muted">
        三元触媒は理論空燃比の近く（±0.5 程度）で最も効率よく CO・HC・NOx を同時に浄化します。
      </p>

      <div className="interactive-frames" aria-label="ECU 喷油修正收敛（3 帧延迟）">
        {frames.map((f) => {
          const s = fuelStatus(f.afr);
          const e = catalystEfficiency(f.afr);
          const pos = clamp(((f.afr - AFR_MIN) / (AFR_MAX - AFR_MIN)) * 100, 0, 100);
          const stoichPos = ((AFR_STOICH - AFR_MIN) / (AFR_MAX - AFR_MIN)) * 100;
          return (
            <div className="interactive-frame" key={f.step}>
              <span className="interactive-frame-label">{f.step === 0 ? '今' : `+${f.step} 帧`}</span>
              <div className="interactive-frame-track" aria-hidden="true">
                <span className="interactive-frame-stoich" style={{ left: `${stoichPos}%` }} />
                <span
                  className="interactive-frame-dot"
                  style={{ left: `${pos}%`, background: TONE_COLOR[s.tone] }}
                />
              </div>
              <span className="interactive-frame-value mono">{fmt(f.afr, 2)}</span>
              <span className="interactive-frame-eff muted">{fmt(e * 100, 0)}%</span>
            </div>
          );
        })}
      </div>
      <p className="interactive-note muted">
        各帧は 1 回のフィードバック周期（噴射→燃焼→O2 センサ→ECU→次の噴射）を表し、每帧误差减半。
        3 帧后的修正量：<strong className="mono">{finalPct >= 0 ? '+' : ''}{fmt(finalPct, 0)}%</strong>
        （正 = 加浓，负 = 减稀）。
      </p>
      <p className="interactive-note muted">{unit.titleZh} · 冷間始動時などはオープン・ループ制御になります。</p>
    </div>
  );
}

/* 2. 齿比 / 变速器杠杆类比（drive-gear-ratio / state）
 *    1–5 挡滑块：齿比、输出转速、转矩倍率，配自行车齿轮类比。
 */

// 5 挡手动变速器齿比（输入/输出齿数比，常见小型车数值）
const GEAR_RATIOS = [3.5, 2.1, 1.4, 1.0, 0.8];
const GEAR_NAMES = ['1 速', '2 速', '3 速', '4 速', '5 速'];
const FINAL_DRIVE = 4.0;

/** 减速传动：n_out = n_engine ÷ (齿比 × 主减速比) */
function gearOutputRpm(ratio: number, engineRpm: number): number {
  return engineRpm / (ratio * FINAL_DRIVE);
}

function DriveGearRatioInteractive({ unit, onComplete }: InteractiveProps) {
  const [gearIdx, setGearIdx] = useState(0);
  const [engineRpm, setEngineRpm] = useState(2400);
  const notified = useRef(false);

  const ratio = GEAR_RATIOS[gearIdx];
  const name = GEAR_NAMES[gearIdx];
  const totalRatio = ratio * FINAL_DRIVE;
  const outRpm = gearOutputRpm(ratio, engineRpm);
  const lever = ratio / GEAR_RATIOS[0];
  // 自行车类比：链轮比 = 前齿盘 44T ÷ 后飞轮（14–42T）
  const bikeRear = Math.round(clamp(44 / ratio, 14, 42));
  const bikeText = `前 44T ÷ 后 ${bikeRear}T = ${fmt(44 / bikeRear, 2)}`;

  useEffect(() => {
    if (!notified.current) {
      notified.current = true;
      onComplete?.(true);
    }
  }, [onComplete]);

  const bars = [
    { label: '出力回転数', value: `${fmt(outRpm, 0)} rpm`, pct: outRpm / engineRpm, color: 'var(--cyan)' },
    {
      label: '総減速比',
      value: `${fmt(totalRatio, 2)}`,
      pct: totalRatio / (GEAR_RATIOS[0] * FINAL_DRIVE),
      color: 'var(--amber)',
    },
    { label: '駆動力（トルク倍率）', value: `×${fmt(lever, 2)}`, pct: lever, color: 'var(--green)' },
  ];

  return (
    <div className="interactive-panel" role="group" aria-label="齿比与变速器杠杆类比">
      <p className="interactive-lead">
        1 挡から 5 挡まで切り替えて、歯比（ギヤ比）が回転数・車速・トルクにどう影響するか見ましょう。
        低いギヤほどトルクが大きく、出力回転数は低くなります。
      </p>

      <RangeRow
        id="gear-ratio"
        label="変速段（ギヤ）"
        value={gearIdx}
        min={0}
        max={4}
        step={1}
        valueText={name}
        onChange={(v) => setGearIdx(Math.round(v))}
      />
      <RangeRow
        id="gear-rpm"
        label="エンジン回転数"
        value={engineRpm}
        min={1000}
        max={7000}
        step={100}
        valueText={`${engineRpm} rpm`}
        onChange={(v) => setEngineRpm(v)}
      />

      <div className="interactive-readout" role="status" aria-live="polite">
        <span className="interactive-chip">{name}</span>
        <span className="interactive-chip">
          歯比：<strong className="mono">{fmt(ratio, 2)}</strong>
        </span>
        <span className="interactive-chip">
          総減速比：<strong className="mono">{fmt(totalRatio, 2)}</strong>
        </span>
        <span className="interactive-chip">
          出力回転数：<strong className="mono">{fmt(outRpm, 0)} rpm</strong>
        </span>
      </div>

      <div className="interactive-bars">
        {bars.map((b) => (
          <div className="interactive-bar-row" key={b.label}>
            <span className="interactive-bar-label">{b.label}</span>
            <div className="interactive-bar">
              <div
                className="interactive-bar-fill"
                style={{ width: `${clamp(b.pct, 0, 1) * 100}%`, background: b.color }}
              />
            </div>
            <span className="interactive-bar-value mono">{b.value}</span>
          </div>
        ))}
      </div>

      <div className="interactive-lever" aria-label="自行车齿轮类比">
        <span className="interactive-lever-icon" aria-hidden="true">
          🚲
        </span>
        <span>
          自転車の歯車に例えると：{bikeText}。前の大きなチェーンリングで踏む力を、後ろのスプロケットで減速して
          後輪に伝えます（歯比が小さい = 軽いギヤ）。
        </span>
      </div>

      <p className="interactive-note muted">
        出力回転数 = エンジン回転数 ÷（歯比 × 終減速比）。同じエンジン回転数でも、歯比が小さいほど出力回転数は
        低く、トルクは歯比にほぼ比例して大きくなります。
      </p>
      <p className="interactive-note muted">{unit.titleZh} · 歯比 = 駆動歯車の歯数 ÷ 従動歯車の歯数</p>
    </div>
  );
}

/* 3. 差速器转弯（drive-differential / canvas）
 *    拖动转向角：左右轮转速 = ω·(R ± w/2)，外侧/内侧标注，车轮转动标记。
 */

const DIFF_TRACK = 1.5; // 轮距 w (m)
const DIFF_WHEEL_R = 0.31; // 车轮半径 (m)
const DIFF_SPEED = 4.0; // 车辆中心线速度 (m/s)

function diffSpeeds(steerDeg: number) {
  const delta = (steerDeg * Math.PI) / 180;
  const R = delta === 0 ? Number.POSITIVE_INFINITY : Math.abs(DIFF_TRACK / (2 * Math.tan(delta)));
  if (!Number.isFinite(R)) {
    return { R, rpmOut: 0, rpmIn: 0 };
  }
  const omega = DIFF_SPEED / R;
  const toRpm = (v: number) => (v * 60) / (2 * Math.PI * DIFF_WHEEL_R);
  return {
    R,
    rpmOut: toRpm(omega * (R + DIFF_TRACK / 2)),
    rpmIn: toRpm(omega * (R - DIFF_TRACK / 2)),
  };
}

function DriveDifferentialInteractive({ unit }: InteractiveProps) {
  const [steer, setSteer] = useState(20);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reduced = useReducedMotion();
  const steerRef = useRef(steer);
  steerRef.current = steer;
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;

  const { R, rpmOut, rpmIn } = diffSpeeds(steer);
  const centerRpm = DIFF_SPEED / DIFF_WHEEL_R * (60 / (2 * Math.PI));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let last = 0;
    let angleOut = 0;
    let angleIn = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const draw = (dt: number) => {
      const rect = canvas.getBoundingClientRect();
      const W = rect.width;
      const H = rect.height;
      if (W < 2 || H < 2) return;

      const curSteer = steerRef.current;
      const delta = (curSteer * Math.PI) / 180;
      const turnR = delta === 0 ? Number.POSITIVE_INFINITY : Math.abs(DIFF_TRACK / (2 * Math.tan(delta)));
      if (dt > 0 && Number.isFinite(turnR)) {
        const omega = DIFF_SPEED / turnR;
        angleOut -= (omega * (turnR + DIFF_TRACK / 2)) / DIFF_WHEEL_R * dt;
        angleIn -= (omega * (turnR - DIFF_TRACK / 2)) / DIFF_WHEEL_R * dt;
      } else if (dt > 0) {
        const w = DIFF_SPEED / DIFF_WHEEL_R;
        angleOut -= w * dt;
        angleIn -= w * dt;
      }

      const p = getPalette();
      ctx.clearRect(0, 0, W, H);

      const cx = W / 2;
      const cy = H * 0.5;
      const scale = Math.min(W * 0.3, H * 0.4);
      const trackPx = DIFF_TRACK * scale;
      const wheelR = DIFF_WHEEL_R * scale;
      const leftX = cx - trackPx / 2;
      const rightX = cx + trackPx / 2;

      // 转向圆轨迹（半径过大则不画）
      if (curSteer !== 0 && Number.isFinite(turnR)) {
        const rPx = turnR * scale;
        if (rPx < W * 1.6) {
          const dir = curSteer < 0 ? 1 : -1; // 右转（负角）圆心在右
          const ringCx = cx + dir * rPx;
          ctx.save();
          ctx.strokeStyle = p.cyan;
          ctx.globalAlpha = 0.3;
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 5]);
          ctx.beginPath();
          ctx.arc(ringCx, cy, rPx, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.globalAlpha = 0.75;
          ctx.fillStyle = p.cyan;
          ctx.beginPath();
          ctx.arc(ringCx, cy, 2.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // 车身（俯视）
      const bodyW = trackPx * 0.78;
      const bodyH = bodyW * 1.5;
      ctx.save();
      ctx.fillStyle = p.surface2;
      ctx.strokeStyle = p.border;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.rect(cx - bodyW / 2, cy - bodyH / 2, bodyW, bodyH);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = p.text3;
      ctx.beginPath();
      ctx.moveTo(cx, cy - bodyH / 2 + 6);
      ctx.lineTo(cx - 6, cy - bodyH / 2 + 18);
      ctx.lineTo(cx + 6, cy - bodyH / 2 + 18);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 车轴与差速器壳
      ctx.save();
      ctx.strokeStyle = p.border;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(leftX + wheelR * 0.8, cy);
      ctx.lineTo(rightX - wheelR * 0.8, cy);
      ctx.stroke();
      ctx.fillStyle = p.amber;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(8, wheelR * 0.55), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 车轮：轮廓 + 转动标记
      const drawWheel = (x: number, angle: number, color: string, active: boolean) => {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = active ? 4 : 2.5;
        ctx.globalAlpha = active ? 1 : 0.6;
        ctx.beginPath();
        ctx.arc(x, cy, wheelR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x, cy);
        ctx.lineTo(x + Math.cos(angle) * (wheelR - 1), cy + Math.sin(angle) * (wheelR - 1));
        ctx.stroke();
        ctx.restore();
      };
      const turning = curSteer !== 0;
      const leftIsOut = curSteer > 0;
      const rightIsOut = curSteer < 0;
      drawWheel(leftX, angleOut, turning && leftIsOut ? p.cyan : p.text2, turning && leftIsOut);
      drawWheel(rightX, angleIn, turning && rightIsOut ? p.cyan : p.text2, turning && rightIsOut);

      // 标签
      ctx.save();
      ctx.font = `600 11px ${p.sans}`;
      ctx.textAlign = 'center';
      if (turning) {
        ctx.fillStyle = leftIsOut ? p.cyan : p.amber;
        ctx.fillText(leftIsOut ? '外側' : '内側', leftX, cy + wheelR + 16);
        ctx.fillStyle = rightIsOut ? p.cyan : p.amber;
        ctx.fillText(rightIsOut ? '外側' : '内側', rightX, cy + wheelR + 16);
      } else {
        ctx.fillStyle = p.text3;
        ctx.fillText('直進（同速）', cx, cy + wheelR + 16);
      }
      ctx.fillStyle = p.text3;
      ctx.font = `11px ${p.mono}`;
      ctx.fillText(`差速器（中心）${fmt(centerRpm, 0)} rpm`, cx, H - 8);
      ctx.restore();
    };

    const frame = (now: number) => {
      if (!last) last = now;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      draw(dt);
      if (!reducedRef.current) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [centerRpm]);

  const steeringText = steer === 0 ? '直進' : `${steer < 0 ? '右' : '左'}へ ${Math.abs(steer)}°`;

  return (
    <div className="interactive-panel" role="group" aria-label="差速器转弯">
      <p className="interactive-lead">
        ハンドルを左右に切りながら、カーブでは左右の車輪が同じ距離を走らない（内側が遅く、外側が速い）ことを確かめましょう。
      </p>
      <div className="interactive-canvas-wrap">
        <canvas
          ref={canvasRef}
          className="interactive-canvas"
          role="img"
          aria-label={`差速器の模式図：${steeringText}のとき 外側 ${fmt(rpmOut, 0)} rpm、内側 ${fmt(rpmIn, 0)} rpm`}
        />
      </div>
      <RangeRow
        id="diff-steer"
        label="ハンドル切れ角（右 ← 0 → 左）"
        value={steer}
        min={-35}
        max={35}
        step={1}
        valueText={steeringText}
        onChange={(v) => setSteer(v)}
      />
      <div className="interactive-readout" role="status" aria-live="polite">
        <span className="interactive-chip">
          外側輪：<strong className="mono">{fmt(rpmOut, 0)} rpm</strong>
        </span>
        <span className="interactive-chip">
          内側輪：<strong className="mono">{fmt(rpmIn, 0)} rpm</strong>
        </span>
        <span className="interactive-chip">
          {R === Number.POSITIVE_INFINITY ? 'R = ∞（直進）' : `R = ${R.toFixed(1)} m`}
        </span>
      </div>
      <p className="interactive-note muted">
        外側輪の速度 = ω·(R + w/2)、内側輪の速度 = ω·(R − w/2)（w = 輪距 1.5 m）。
        回転数の差 = 外側 − 内側 = ω·w。曲がるとき内側は回転を落とし、外側が上げ、差速器がその差を吸収します。
        直進時は R = ∞ で左右が同じ回転数になります。
      </p>
      <p className="interactive-note muted">{unit.titleZh} · デファレンシャルは左右輪の回転差を許しつつ、トルクを伝えます。</p>
    </div>
  );
}

/* 4. 悬架弹簧 / 阻尼（chassis-suspension / canvas）
 *    刚度 k / 阻尼 c 滑块 → 阶跃响应 x'' + 2ζωx' + ω²x = 0，标注过冲与收敛时间。
 */

const SUSP_MASS = 320; // 单角簧上质量 kg
const SUSP_DURATION = 6.0; // s

function springOmega(kNPerM: number): number {
  return Math.sqrt((kNPerM * 1000) / SUSP_MASS); // ω = √(k/m)
}

function dampingRatio(kNPerM: number, cNsPerM: number): number {
  return cNsPerM / (2 * Math.sqrt(kNPerM * 1000 * SUSP_MASS)); // ζ = c / (2√(k·m))
}

interface SamplePoint {
  t: number;
  x: number;
}

/** 单位阶跃响应 x(0)=1, v(0)=0（车身压下 1 个归一化单位后释放） */
function simulateSuspension(omega: number, zeta: number, samples = 300): SamplePoint[] {
  const pts: SamplePoint[] = [];
  const x0 = 1;
  const v0 = 0;
  if (zeta < 0.999) {
    const wd = omega * Math.sqrt(1 - zeta * zeta);
    for (let i = 0; i < samples; i++) {
      const t = (SUSP_DURATION * i) / (samples - 1);
      const x =
        Math.exp(-zeta * omega * t) *
        (x0 * Math.cos(wd * t) + ((v0 + zeta * omega * x0) / wd) * Math.sin(wd * t));
      pts.push({ t, x });
    }
  } else if (Math.abs(zeta - 1) < 0.001) {
    for (let i = 0; i < samples; i++) {
      const t = (SUSP_DURATION * i) / (samples - 1);
      const x = (x0 + (v0 + omega * x0) * t) * Math.exp(-omega * t);
      pts.push({ t, x });
    }
  } else {
    const s = omega * Math.sqrt(zeta * zeta - 1);
    const c1 = (v0 + (zeta * omega + s) * x0) / (2 * s);
    const c2 = x0 - c1;
    for (let i = 0; i < samples; i++) {
      const t = (SUSP_DURATION * i) / (samples - 1);
      const x = c1 * Math.exp(-(zeta * omega - s) * t) + c2 * Math.exp(-(zeta * omega + s) * t);
      pts.push({ t, x });
    }
  }
  return pts;
}

function suspensionMetrics(omega: number, zeta: number) {
  let overshoot = 0;
  let tPeak = 0;
  let tSettle = 0;
  const pts = simulateSuspension(omega, zeta, 800);
  for (const p of pts) {
    if (p.x > overshoot) {
      overshoot = p.x;
      tPeak = p.t;
    }
  }
  for (const p of pts) {
    if (Math.abs(p.x) > 0.02) tSettle = p.t;
  }
  const dampingBand =
    zeta < 0.6 ? '低すぎる（揺れが残る）' : zeta > 0.9 ? '高すぎる（突っ張り）' : 'ちょうど良い（0.6〜0.9）';
  return { overshoot, tPeak, tSettle, dampingBand };
}

function ChassisSuspensionInteractive({ unit }: InteractiveProps) {
  const [stiffness, setStiffness] = useState(30); // N/mm
  const [damping, setDamping] = useState(2500); // N·s/m
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reduced = useReducedMotion();

  const omega = springOmega(stiffness);
  const zeta = dampingRatio(stiffness, damping);
  const metrics = useMemo(() => suspensionMetrics(omega, zeta), [omega, zeta]);
  const samples = useMemo(() => simulateSuspension(omega, zeta), [omega, zeta]);

  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;
  const samplesRef = useRef(samples);
  samplesRef.current = samples;
  const metricsRef = useRef(metrics);
  metricsRef.current = metrics;
  const drawRef = useRef<(dt: number) => void>(() => {});

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let last = 0;
    let t = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const draw = (dt: number) => {
      const rect = canvas.getBoundingClientRect();
      const W = rect.width;
      const H = rect.height;
      if (W < 2 || H < 2) return;

      if (dt > 0) {
        t += dt;
        if (t > SUSP_DURATION) t = 0;
      }

      const p = getPalette();
      ctx.clearRect(0, 0, W, H);

      const padL = 40;
      const padR = 14;
      const padT = 16;
      const padB = 28;
      const pw = W - padL - padR;
      const ph = H - padT - padB;
      const xMid = padT + ph / 2;
      const xScale = pw / SUSP_DURATION;
      const yScale = ph / 2 / 1.15;

      // 坐标轴与零线
      ctx.save();
      ctx.strokeStyle = p.border;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padL, padT);
      ctx.lineTo(padL, padT + ph);
      ctx.lineTo(padL + pw, padT + ph);
      ctx.stroke();
      ctx.strokeStyle = p.borderSoft;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(padL, xMid);
      ctx.lineTo(padL + pw, xMid);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // 刻度
      ctx.save();
      ctx.fillStyle = p.text3;
      ctx.font = `10px ${p.mono}`;
      ctx.textAlign = 'right';
      ctx.fillText('+1', padL - 5, xMid - yScale + 4);
      ctx.fillText('0', padL - 5, xMid + 4);
      ctx.fillText('-1', padL - 5, xMid + yScale + 4);
      ctx.textAlign = 'center';
      for (let s = 0; s <= SUSP_DURATION; s += 1) {
        ctx.fillText(`${s}s`, padL + s * xScale, H - 8);
      }
      ctx.restore();

      // 位移曲线
      const pts = samplesRef.current;
      const poly: Array<[number, number]> = pts.map((pt) => [padL + pt.t * xScale, xMid - pt.x * yScale]);
      drawPolyline(ctx, poly, p.amber, 2);

      // 时间游标与当前点
      const tc = Math.min(t, SUSP_DURATION);
      const tx = padL + tc * xScale;
      const idx = Math.min(pts.length - 1, Math.round((tc / SUSP_DURATION) * (pts.length - 1)));
      const cur = pts[idx] ?? { t: 0, x: 1 };
      const cyPt = xMid - cur.x * yScale;
      ctx.save();
      ctx.strokeStyle = p.amberLine;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(tx, padT);
      ctx.lineTo(tx, padT + ph);
      ctx.stroke();
      ctx.fillStyle = p.amber;
      ctx.beginPath();
      ctx.arc(tx, cyPt, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 过冲峰值标注
      const m = metricsRef.current;
      if (m.overshoot > 0.02) {
        const px = padL + m.tPeak * xScale;
        const py = xMid - m.overshoot * yScale;
        ctx.save();
        ctx.strokeStyle = p.green;
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 3]);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px, xMid);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = p.green;
        ctx.font = `10px ${p.mono}`;
        ctx.textAlign = 'left';
        ctx.fillText(`max ${fmt(m.overshoot * 100, 0)}%`, px + 4, Math.max(padT + 10, py - 4));
        ctx.restore();
      }
    };

    drawRef.current = draw;

    const frame = (now: number) => {
      if (!last) last = now;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      draw(dt);
      if (!reducedRef.current) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  // 滑块变动或减少动画时立即重绘一帧
  useEffect(() => {
    const id = requestAnimationFrame(() => drawRef.current(0));
    return () => cancelAnimationFrame(id);
  }, [stiffness, damping]);

  return (
    <div className="interactive-panel" role="group" aria-label="悬架弹簧与阻尼">
      <p className="interactive-lead">
        ばねの硬さとショック・アブソーバの減衰力を変えて、車体が路面の段差を受けたあとの揺れ（過衝と減衰）が
        どう変わるか観察しましょう。
      </p>
      <div className="interactive-canvas-wrap">
        <canvas
          ref={canvasRef}
          className="interactive-canvas interactive-canvas-tall"
          role="img"
          aria-label={`懸架の応答：ばね定数 ${stiffness} N/mm、減衰比 ${fmt(zeta, 2)}、過衝 ${fmt(
            metrics.overshoot * 100,
            0,
          )}%、収束時間 ${fmt(metrics.tSettle, 2)} 秒`}
        />
      </div>
      <RangeRow
        id="susp-k"
        label="ばね定数 k (N/mm)"
        value={stiffness}
        min={15}
        max={45}
        step={1}
        valueText={`${stiffness} N/mm`}
        onChange={(v) => setStiffness(v)}
      />
      <RangeRow
        id="susp-c"
        label="減衰力 c (N·s/m)"
        value={damping}
        min={800}
        max={4500}
        step={100}
        valueText={`${damping} N·s/m`}
        onChange={(v) => setDamping(v)}
      />
      <div className="interactive-readout" role="status" aria-live="polite">
        <span className="interactive-chip">
          減衰比 ζ：<strong className="mono">{fmt(zeta, 2)}</strong>
        </span>
        <span className="interactive-chip">
          固有角周波数：<strong className="mono">{fmt(omega, 2)} rad/s</strong>
        </span>
        <span className="interactive-chip">
          過衝：<strong className="mono">{fmt(metrics.overshoot * 100, 0)}%</strong>
        </span>
        <span className="interactive-chip">
          収束時間（2%）：<strong className="mono">{fmt(metrics.tSettle, 2)} s</strong>
        </span>
      </div>
      <p className="interactive-note muted">
        ζ = c ÷ (2·√(k·m))（m = {SUSP_MASS} kg）。ζ &lt; 1 は減衰振動（過衝あり）、ζ = 1 は臨界減衰、
        ζ &gt; 1 は非振動（もどるのに時間がかかる）。判定：{metrics.dampingBand}。
      </p>
      <p className="interactive-note muted">
        {unit.titleZh} · ショック・アブソーバの役割はばねの揺れをすばやく止めること（油の抵抗で減衰）。
      </p>
      {reduced && <p className="interactive-note muted">アニメーションは抑制されています（曲線は静的表示）。</p>}
    </div>
  );
}

export default {
  'fuel-efi-afr': FuelEfiAfrInteractive,
  'drive-gear-ratio': DriveGearRatioInteractive,
  'drive-differential': DriveDifferentialInteractive,
  'chassis-suspension': ChassisSuspensionInteractive,
} satisfies Record<string, ComponentType<InteractiveProps>>;
