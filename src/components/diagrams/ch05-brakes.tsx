/**
 * 制動装置（ブレーキ）章节手写 SVG 图示。
 * 全部使用设计 token CSS 变量，无外链资源。
 * key 与 src/data/chapters/modules/ch05-brakes.ts 中 diagram 字段一致。
 */

const JP_FONT = 'var(--font-sans, sans-serif)';

/* ------------------------------------------------------------------ */
/* 1. 油圧ブレーキのしくみ (brake-hydraulic)                            */
/* ------------------------------------------------------------------ */

export function BrakeHydraulicDiagram() {
  const titleId = 'brake-hydraulic-title';
  return (
    <svg
      viewBox="0 0 360 230"
      width="100%"
      role="img"
      aria-labelledby={titleId}
      fontFamily={JP_FONT}
    >
      <title id={titleId}>油圧ブレーキのしくみ（ペダル・マスタ・シリンダ・ホイール・シリンダ）</title>
      <defs>
        <marker
          id="brake-hyd-amber"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M0,0 L10,5 L0,10 Z" fill="var(--amber)" />
        </marker>
        <marker
          id="brake-hyd-cyan"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M0,0 L10,5 L0,10 Z" fill="var(--cyan)" />
        </marker>
      </defs>

      {/* ペダル */}
      <circle cx="22" cy="44" r="4" fill="var(--text-2)" />
      <line x1="22" y1="44" x2="34" y2="128" stroke="var(--text)" strokeWidth="4" strokeLinecap="round" />
      <rect x="24" y="126" width="36" height="9" rx="3" fill="var(--text-2)" />
      <path d="M40 118 L64 94" stroke="var(--amber)" strokeWidth="2" markerEnd="url(#brake-hyd-amber)" />
      <text x="8" y="154" fontSize="10" fill="var(--text)">ブレーキ・ペダル</text>
      <text x="14" y="112" fontSize="10" fill="var(--amber)">踏む</text>

      {/* 倍力装置 */}
      <rect x="62" y="66" width="34" height="46" rx="6" fill="var(--surface-2)" stroke="var(--border)" strokeWidth="1.5" />
      <line x1="79" y1="72" x2="79" y2="106" stroke="var(--text-3)" strokeWidth="1" />
      <text x="57" y="58" fontSize="10" fill="var(--text-2)">倍力装置</text>

      {/* マスタ・シリンダ */}
      <rect x="96" y="72" width="60" height="34" rx="4" fill="var(--surface-2)" stroke="var(--border)" strokeWidth="1.5" />
      <rect x="112" y="75" width="41" height="28" rx="2" fill="var(--cyan)" opacity="0.25" />
      <rect x="100" y="78" width="9" height="22" rx="2" fill="var(--text-2)" />
      <text x="96" y="122" fontSize="10" fill="var(--text)">マスタ・シリンダ</text>

      {/* リザーバ・タンク */}
      <rect x="108" y="26" width="40" height="30" rx="4" fill="var(--surface-2)" stroke="var(--border)" strokeWidth="1.5" />
      <rect x="111" y="40" width="34" height="13" rx="2" fill="var(--cyan)" opacity="0.35" />
      <rect x="120" y="20" width="16" height="6" rx="2" fill="var(--text-3)" />
      <line x1="128" y1="56" x2="128" y2="72" stroke="var(--cyan)" strokeWidth="2.5" />
      <text x="128" y="15" fontSize="10" fill="var(--text-2)" textAnchor="middle">リザーバ・タンク</text>

      {/* 油圧の配管 */}
      <path
        d="M156 89 L286 89 L286 102"
        fill="none"
        stroke="var(--cyan)"
        strokeWidth="3"
        markerEnd="url(#brake-hyd-cyan)"
      />
      <text x="204" y="80" fontSize="11" fill="var(--cyan)">油圧</text>

      {/* ホイール・シリンダ */}
      <text x="306" y="74" fontSize="10" fill="var(--text-2)" textAnchor="middle">ホイール・シリンダ</text>
      <rect x="268" y="104" width="36" height="16" rx="3" fill="var(--surface-2)" stroke="var(--cyan)" strokeWidth="1.5" />
      <rect x="272" y="108" width="6" height="8" rx="1" fill="var(--cyan)" />
      <rect x="294" y="108" width="6" height="8" rx="1" fill="var(--cyan)" />
      <line x1="266" y1="112" x2="250" y2="118" stroke="var(--amber)" strokeWidth="2" markerEnd="url(#brake-hyd-amber)" />
      <line x1="306" y1="112" x2="322" y2="118" stroke="var(--amber)" strokeWidth="2" markerEnd="url(#brake-hyd-amber)" />

      {/* ドラムとシュー */}
      <circle cx="286" cy="152" r="48" fill="none" stroke="var(--text-2)" strokeWidth="2.5" />
      <path d="M262 120 A 40 40 0 0 0 262 184" fill="none" stroke="var(--amber)" strokeWidth="5" strokeLinecap="round" />
      <path d="M310 120 A 40 40 0 0 1 310 184" fill="none" stroke="var(--amber)" strokeWidth="5" strokeLinecap="round" />
      <circle cx="286" cy="152" r="8" fill="var(--border)" stroke="var(--text-3)" strokeWidth="1.5" />

      <line x1="220" y1="136" x2="252" y2="140" stroke="var(--text-3)" strokeWidth="1" />
      <text x="216" y="136" fontSize="10" fill="var(--text-2)" textAnchor="end">ブレーキ・シュー</text>
      <text x="286" y="218" fontSize="10" fill="var(--text-2)" textAnchor="middle">ブレーキ・ドラム</text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 2. ドラム・ブレーキとディスク・ブレーキ (brake-types)                 */
/* ------------------------------------------------------------------ */

export function BrakeTypesDiagram() {
  const titleId = 'brake-types-title';
  return (
    <svg
      viewBox="0 0 360 220"
      width="100%"
      role="img"
      aria-labelledby={titleId}
      fontFamily={JP_FONT}
    >
      <title id={titleId}>ドラム・ブレーキとディスク・ブレーキの構造比較</title>
      <defs>
        <marker
          id="brake-types-amber"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M0,0 L10,5 L0,10 Z" fill="var(--amber)" />
        </marker>
      </defs>

      {/* 左：ドラム・ブレーキ */}
      <rect x="6" y="8" width="170" height="206" rx="10" fill="var(--surface-2)" stroke="var(--border)" strokeWidth="1" />
      <text x="91" y="28" fontSize="12" fill="var(--text)" textAnchor="middle">ドラム・ブレーキ</text>
      <text x="91" y="43" fontSize="9.5" fill="var(--cyan)" textAnchor="middle">ホイール・シリンダ</text>
      <rect x="75" y="50" width="32" height="14" rx="3" fill="var(--surface-2)" stroke="var(--cyan)" strokeWidth="1.5" />
      <rect x="79" y="53" width="5" height="8" rx="1" fill="var(--cyan)" />
      <rect x="98" y="53" width="5" height="8" rx="1" fill="var(--cyan)" />
      <line x1="73" y1="57" x2="59" y2="65" stroke="var(--amber)" strokeWidth="2" markerEnd="url(#brake-types-amber)" />
      <line x1="109" y1="57" x2="123" y2="65" stroke="var(--amber)" strokeWidth="2" markerEnd="url(#brake-types-amber)" />

      <circle cx="91" cy="118" r="48" fill="none" stroke="var(--text-2)" strokeWidth="2.5" />
      <path d="M59 91 A 42 42 0 0 0 59 145" fill="none" stroke="var(--amber)" strokeWidth="5" strokeLinecap="round" />
      <path d="M123 91 A 42 42 0 0 1 123 145" fill="none" stroke="var(--amber)" strokeWidth="5" strokeLinecap="round" />
      <circle cx="91" cy="118" r="8" fill="var(--border)" stroke="var(--text-3)" strokeWidth="1.5" />
      <text x="91" y="184" fontSize="10" fill="var(--text-2)" textAnchor="middle">ブレーキ・ドラム</text>
      <text x="91" y="200" fontSize="9.5" fill="var(--amber)" textAnchor="middle">ブレーキ・シュー（ライニング）</text>

      {/* 右：ディスク・ブレーキ */}
      <rect x="184" y="8" width="170" height="206" rx="10" fill="var(--surface-2)" stroke="var(--border)" strokeWidth="1" />
      <text x="269" y="28" fontSize="12" fill="var(--text)" textAnchor="middle">ディスク・ブレーキ</text>

      <circle cx="250" cy="120" r="44" fill="none" stroke="var(--text-2)" strokeWidth="2.5" />
      <circle cx="250" cy="120" r="15" fill="var(--border)" stroke="var(--text-3)" strokeWidth="1.5" />
      {[0, 90, 180, 270].map((deg) => {
        const rad = (deg * Math.PI) / 180;
        return (
          <circle
            key={deg}
            cx={250 + Math.cos(rad) * 9}
            cy={120 + Math.sin(rad) * 9}
            r="2"
            fill="var(--text-3)"
          />
        );
      })}

      {/* キャリパとパッド */}
      <rect x="282" y="78" width="54" height="80" rx="8" fill="var(--surface-2)" stroke="var(--text-2)" strokeWidth="2" />
      <rect x="276" y="98" width="10" height="42" rx="2" fill="var(--amber)" />
      <rect x="294" y="98" width="10" height="42" rx="2" fill="var(--amber)" />
      <line x1="316" y1="108" x2="304" y2="112" stroke="var(--amber)" strokeWidth="2" markerEnd="url(#brake-types-amber)" />
      <line x1="316" y1="128" x2="304" y2="124" stroke="var(--amber)" strokeWidth="2" markerEnd="url(#brake-types-amber)" />

      <text x="264" y="184" fontSize="10" fill="var(--text-2)" textAnchor="middle">ディスク・ローータ</text>
      <text x="269" y="200" fontSize="9.5" fill="var(--amber)" textAnchor="middle">キャリパ／ブレーキ・パッド</text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 3. ブレーキ液の点検と交換 (brake-fluid)                              */
/* ------------------------------------------------------------------ */

export function BrakeFluidDiagram() {
  const titleId = 'brake-fluid-title';
  return (
    <svg
      viewBox="0 0 360 220"
      width="100%"
      role="img"
      aria-labelledby={titleId}
      fontFamily={JP_FONT}
    >
      <title id={titleId}>ブレーキ液の吸湿・液量点検・エア抜き</title>
      <defs>
        <marker
          id="brake-fluid-cyan"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M0,0 L10,5 L0,10 Z" fill="var(--cyan)" />
        </marker>
      </defs>

      {/* リザーバ・タンク */}
      <rect x="26" y="54" width="126" height="92" rx="8" fill="var(--surface-2)" stroke="var(--border)" strokeWidth="1.5" />
      <rect x="74" y="42" width="30" height="12" rx="3" fill="var(--border)" stroke="var(--text-3)" strokeWidth="1" />
      <rect x="30" y="94" width="118" height="48" rx="5" fill="var(--cyan)" opacity="0.3" />
      <line x1="30" y1="92" x2="148" y2="92" stroke="var(--green)" strokeWidth="1" strokeDasharray="4 3" />
      <line x1="30" y1="118" x2="148" y2="118" stroke="var(--red)" strokeWidth="1" strokeDasharray="4 3" />
      <text x="156" y="95" fontSize="10" fill="var(--text-2)">上限</text>
      <text x="156" y="121" fontSize="10" fill="var(--text-2)">下限</text>
      <text x="89" y="136" fontSize="11" fill="var(--text)" textAnchor="middle">ブレーキ液</text>

      {/* 水分の吸収 */}
      <circle cx="132" cy="30" r="4" fill="none" stroke="var(--cyan)" strokeWidth="1.5" />
      <circle cx="144" cy="36" r="3" fill="none" stroke="var(--cyan)" strokeWidth="1.5" />
      <path d="M128 38 Q122 46 114 48" fill="none" stroke="var(--cyan)" strokeWidth="1.5" markerEnd="url(#brake-fluid-cyan)" />
      <text x="178" y="26" fontSize="10" fill="var(--cyan)">空気中の水分</text>
      <text x="178" y="44" fontSize="10.5" fill="var(--cyan)">吸湿性 → 劣化</text>

      {/* 点検ポイント */}
      <text x="178" y="66" fontSize="10.5" fill="var(--text)">・液量：上限と下限の間</text>
      <text x="178" y="86" fontSize="10.5" fill="var(--text)">・液漏れ：ホース・シリンダ</text>
      <text x="178" y="106" fontSize="10.5" fill="var(--text)">・沸点低下：ベーパ・ロック</text>
      <text x="178" y="126" fontSize="10.5" fill="var(--amber)">・交換：指定期間（2年ごと等）</text>

      {/* 配管とエア */}
      <text x="180" y="164" fontSize="9.5" fill="var(--text-2)" textAnchor="middle">配管にエア（空気）が入った状態</text>
      <rect x="24" y="172" width="312" height="18" rx="9" fill="var(--cyan)" opacity="0.15" stroke="var(--border)" strokeWidth="1.5" />
      <circle cx="96" cy="181" r="5" fill="var(--surface-2)" stroke="var(--cyan)" strokeWidth="1.5" />
      <circle cx="172" cy="181" r="4" fill="var(--surface-2)" stroke="var(--cyan)" strokeWidth="1.5" />
      <circle cx="242" cy="181" r="6" fill="var(--surface-2)" stroke="var(--cyan)" strokeWidth="1.5" />
      <text x="180" y="208" fontSize="10.5" fill="var(--text)" textAnchor="middle">ふわふわ → エア抜き・液漏れの原因点検</text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 4. ABS のしくみ (brake-abs)                                          */
/* ------------------------------------------------------------------ */

export function BrakeAbsDiagram() {
  const titleId = 'brake-abs-title';
  return (
    <svg
      viewBox="0 0 360 220"
      width="100%"
      role="img"
      aria-labelledby={titleId}
      fontFamily={JP_FONT}
    >
      <title id={titleId}>ABS の構成（車輪速センサ・制御装置・油圧ユニット）</title>
      <defs>
        <marker
          id="brake-abs-amber"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M0,0 L10,5 L0,10 Z" fill="var(--amber)" />
        </marker>
        <marker
          id="brake-abs-cyan"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M0,0 L10,5 L0,10 Z" fill="var(--cyan)" />
        </marker>
      </defs>

      {/* 警告灯 */}
      <circle cx="26" cy="26" r="9" fill="none" stroke="var(--amber)" strokeWidth="1.5" />
      <text x="26" y="29.5" fontSize="8.5" fill="var(--amber)" textAnchor="middle">ABS</text>
      <text x="40" y="30" fontSize="9.5" fill="var(--text-2)">警告灯</text>

      {/* 上段：油圧の流れ */}
      <rect x="8" y="54" width="70" height="38" rx="6" fill="var(--surface-2)" stroke="var(--border)" strokeWidth="1.5" />
      <text x="43" y="70" fontSize="10.5" fill="var(--text)" textAnchor="middle">ブレーキ</text>
      <text x="43" y="84" fontSize="10.5" fill="var(--text)" textAnchor="middle">ペダル</text>

      <line x1="78" y1="73" x2="94" y2="73" stroke="var(--amber)" strokeWidth="2" markerEnd="url(#brake-abs-amber)" />

      <rect x="96" y="54" width="76" height="38" rx="6" fill="var(--surface-2)" stroke="var(--border)" strokeWidth="1.5" />
      <text x="134" y="70" fontSize="10.5" fill="var(--text)" textAnchor="middle">マスタ</text>
      <text x="134" y="84" fontSize="10.5" fill="var(--text)" textAnchor="middle">シリンダ</text>

      <line x1="172" y1="73" x2="190" y2="73" stroke="var(--amber)" strokeWidth="2" markerEnd="url(#brake-abs-amber)" />

      <rect x="192" y="50" width="82" height="46" rx="6" fill="var(--surface-2)" stroke="var(--text-2)" strokeWidth="1.5" />
      <text x="233" y="68" fontSize="10.5" fill="var(--text)" textAnchor="middle">油圧ユニット</text>
      <text x="233" y="83" fontSize="10" fill="var(--cyan)" textAnchor="middle">（ABS）</text>

      <line x1="274" y1="73" x2="294" y2="73" stroke="var(--amber)" strokeWidth="2" markerEnd="url(#brake-abs-amber)" />

      <rect x="296" y="54" width="56" height="38" rx="6" fill="var(--surface-2)" stroke="var(--border)" strokeWidth="1.5" />
      <text x="324" y="70" fontSize="10.5" fill="var(--text)" textAnchor="middle">各車輪</text>
      <text x="324" y="84" fontSize="10.5" fill="var(--text)" textAnchor="middle">ブレーキ</text>

      {/* 下段：信号と制御 */}
      <rect x="240" y="142" width="112" height="40" rx="6" fill="var(--surface-2)" stroke="var(--border)" strokeWidth="1.5" />
      <text x="296" y="159" fontSize="10.5" fill="var(--text)" textAnchor="middle">車輪速センサ</text>
      <text x="296" y="174" fontSize="9.5" fill="var(--text-2)" textAnchor="middle">（4輪の回転を検知）</text>

      <rect x="112" y="136" width="96" height="48" rx="8" fill="var(--surface-2)" stroke="var(--cyan)" strokeWidth="1.5" />
      <text x="160" y="156" fontSize="11" fill="var(--text)" textAnchor="middle">制御装置</text>
      <text x="160" y="171" fontSize="10" fill="var(--cyan)" textAnchor="middle">（ECU）</text>

      <line x1="240" y1="166" x2="210" y2="166" stroke="var(--cyan)" strokeWidth="2" markerEnd="url(#brake-abs-cyan)" />
      <text x="224" y="158" fontSize="9.5" fill="var(--cyan)" textAnchor="middle">信号</text>

      <path d="M168 136 L210 98" fill="none" stroke="var(--cyan)" strokeWidth="2" markerEnd="url(#brake-abs-cyan)" />
      <text x="206" y="124" fontSize="9.5" fill="var(--cyan)">油圧を調整</text>

      <line x1="296" y1="142" x2="296" y2="94" stroke="var(--text-3)" strokeWidth="1" strokeDasharray="3 3" />

      <text x="180" y="206" fontSize="10.5" fill="var(--text-2)" textAnchor="middle">
        車輪のロックを防ぎ、ハンドル操作をしやすくする
      </text>
    </svg>
  );
}
