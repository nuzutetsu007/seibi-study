/**
 * 第6章 電気装置の手写 SVG 图示（CSS 変数のみ使用、外链资源なし）。
 * key 与 src/data/chapters/modules/ch06-electrical.ts の diagram 字段一致。
 */

const JP_FONT = 'var(--font-sans, sans-serif)';

function ArrowMarker({ id, color }: { id: string; color: string }) {
  return (
    <marker
      id={id}
      viewBox="0 0 10 10"
      refX="8"
      refY="5"
      markerWidth="6"
      markerHeight="6"
      orient="auto-start-reverse"
    >
      <path d="M0,0 L10,5 L0,10 Z" fill={color} />
    </marker>
  );
}

/* ------------------------------------------------------------------ */
/* 1. 鉛バッテリの構造                                                */
/* ------------------------------------------------------------------ */

export function BatteryDiagram() {
  const titleId = 'elec-battery-title';
  return (
    <svg
      viewBox="0 0 360 220"
      width="100%"
      role="img"
      aria-labelledby={titleId}
      fontFamily={JP_FONT}
    >
      <title id={titleId}>鉛バッテリの構造（6セル・正極・負極・電解液）</title>

      <text x="180" y="18" textAnchor="middle" fontSize="12" fill="var(--text)">
        1セル 約2V × 6個 = 12V
      </text>

      {/* バッテリ外観 */}
      <rect x="42" y="37" width="16" height="11" rx="2" fill="var(--text-3)" />
      <text x="50" y="32" textAnchor="middle" fontSize="13" fill="var(--text-2)">
        −
      </text>
      <rect x="134" y="37" width="16" height="11" rx="2" fill="var(--red)" />
      <text x="142" y="32" textAnchor="middle" fontSize="13" fill="var(--red)">
        +
      </text>

      <rect
        x="20"
        y="48"
        width="150"
        height="126"
        rx="8"
        fill="var(--surface-2)"
        stroke="var(--border)"
        strokeWidth="1.5"
      />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <rect
          key={i}
          x={29 + i * 23}
          y="62"
          width="17"
          height="98"
          rx="2"
          fill="none"
          stroke="var(--border)"
          strokeWidth="1"
        />
      ))}
      <line
        x1="24"
        y1="94"
        x2="166"
        y2="94"
        stroke="var(--cyan)"
        strokeWidth="1.5"
        strokeDasharray="4 3"
      />
      <text x="95" y="194" textAnchor="middle" fontSize="10" fill="var(--text-2)">
        6つのセル（直列）
      </text>

      {/* 内部の説明 */}
      <rect
        x="190"
        y="40"
        width="156"
        height="150"
        rx="8"
        fill="none"
        stroke="var(--border)"
        strokeWidth="1"
      />
      <text x="200" y="58" fontSize="11" fill="var(--text-2)">
        バッテリの内部
      </text>

      <rect x="202" y="70" width="12" height="34" rx="2" fill="var(--red)" opacity="0.75" />
      <text x="222" y="84" fontSize="10" fill="var(--text)">
        正極：二酸化鉛
      </text>
      <text x="222" y="98" fontSize="10" fill="var(--text-2)">
        PbO₂
      </text>

      <rect x="202" y="112" width="12" height="34" rx="2" fill="var(--cyan)" opacity="0.75" />
      <text x="222" y="126" fontSize="10" fill="var(--text)">
        負極：鉛（Pb）
      </text>

      <text x="202" y="166" fontSize="10" fill="var(--cyan)">
        電解液：希硫酸
      </text>
      <text x="202" y="183" fontSize="10" fill="var(--amber)">
        放電 → 比重が下がる
      </text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 2. オルタネータの仕組み                                            */
/* ------------------------------------------------------------------ */

export function ChargingDiagram() {
  const titleId = 'elec-charging-title';
  return (
    <svg
      viewBox="0 0 360 220"
      width="100%"
      role="img"
      aria-labelledby={titleId}
      fontFamily={JP_FONT}
    >
      <title id={titleId}>
        オルタネータの仕組み（ロータ・ステータ・整流器・レギュレータ）
      </title>
      <defs>
        <ArrowMarker id="elec-chg-cyan" color="var(--cyan)" />
        <ArrowMarker id="elec-chg-amber" color="var(--amber)" />
      </defs>

      <text x="180" y="18" textAnchor="middle" fontSize="12" fill="var(--text)">
        オルタネータ（交流発電機）
      </text>

      {/* ベルトとプーリ */}
      <circle cx="24" cy="104" r="11" fill="var(--surface-2)" stroke="var(--border)" />
      <line x1="24" y1="93" x2="68" y2="84" stroke="var(--text-2)" strokeWidth="2" />
      <line x1="24" y1="115" x2="68" y2="124" stroke="var(--text-2)" strokeWidth="2" />
      <circle cx="68" cy="104" r="20" fill="var(--surface-2)" stroke="var(--border)" />
      <circle cx="68" cy="104" r="5" fill="var(--text-3)" />
      <text x="46" y="152" textAnchor="middle" fontSize="10" fill="var(--text-2)">
        ベルト
      </text>
      <line x1="88" y1="104" x2="104" y2="104" stroke="var(--text)" strokeWidth="2" />

      {/* オルタネータ本体 */}
      <circle
        cx="150"
        cy="104"
        r="46"
        fill="var(--surface-2)"
        stroke="var(--border)"
        strokeWidth="1.5"
      />
      <circle
        cx="150"
        cy="104"
        r="42"
        fill="none"
        stroke="var(--cyan)"
        strokeWidth="2"
        strokeDasharray="4 3"
      />
      <circle cx="150" cy="104" r="17" fill="var(--amber)" opacity="0.22" stroke="var(--amber)" />
      <text x="150" y="108" textAnchor="middle" fontSize="10" fill="var(--text)">
        ロータ
      </text>
      <text x="150" y="170" textAnchor="middle" fontSize="10" fill="var(--cyan)">
        ステータ：三相コイル
      </text>
      <text x="150" y="186" textAnchor="middle" fontSize="10" fill="var(--amber)">
        ロータ：界磁コイル
      </text>

      {/* 交流 → 整流器 */}
      <line
        x1="193"
        y1="86"
        x2="222"
        y2="72"
        stroke="var(--cyan)"
        strokeWidth="1.5"
        markerEnd="url(#elec-chg-cyan)"
      />
      <text x="195" y="66" fontSize="10" fill="var(--cyan)">
        交流
      </text>

      <rect
        x="226"
        y="40"
        width="122"
        height="64"
        rx="6"
        fill="none"
        stroke="var(--cyan)"
        strokeWidth="1.2"
      />
      <text x="234" y="56" fontSize="11" fill="var(--text)">
        整流器
      </text>
      {[240, 272, 304].map((x) => (
        <g key={x}>
          <polygon
            points={`${x},69 ${x},79 ${x + 9},74`}
            fill="none"
            stroke="var(--cyan)"
            strokeWidth="1.5"
          />
          <line
            x1={x + 10}
            y1="69"
            x2={x + 10}
            y2="79"
            stroke="var(--cyan)"
            strokeWidth="1.5"
          />
        </g>
      ))}
      <text x="234" y="96" fontSize="10" fill="var(--text-2)">
        ダイオード×6
      </text>

      {/* 直流出力 */}
      <line
        x1="300"
        y1="104"
        x2="300"
        y2="126"
        stroke="var(--amber)"
        strokeWidth="1.5"
        markerEnd="url(#elec-chg-amber)"
      />
      <text x="292" y="122" textAnchor="end" fontSize="10" fill="var(--amber)">
        直流へ
      </text>

      {/* レギュレータ */}
      <rect
        x="226"
        y="136"
        width="122"
        height="54"
        rx="6"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="1.2"
      />
      <text x="234" y="152" fontSize="11" fill="var(--text)">
        レギュレータ
      </text>
      <text x="234" y="166" fontSize="10" fill="var(--text-2)">
        電圧を一定に調整
      </text>
      <text x="234" y="180" fontSize="10" fill="var(--cyan)">
        界磁電流を加減
      </text>
      <line
        x1="224"
        y1="164"
        x2="190"
        y2="136"
        stroke="var(--amber)"
        strokeWidth="1.5"
        strokeDasharray="3 3"
        markerEnd="url(#elec-chg-amber)"
      />

      {/* 充電警告灯 */}
      <circle cx="34" cy="180" r="6" fill="var(--red)" opacity="0.35" stroke="var(--red)" />
      <text x="46" y="184" fontSize="10" fill="var(--text-2)">
        充電警告灯
      </text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 3. 始動装置と点火装置                                              */
/* ------------------------------------------------------------------ */

export function IgnitionDiagram() {
  const titleId = 'elec-ignition-title';
  return (
    <svg
      viewBox="0 0 360 220"
      width="100%"
      role="img"
      aria-labelledby={titleId}
      fontFamily={JP_FONT}
    >
      <title id={titleId}>スタータの動力伝達と点火コイル・スパークプラグ</title>
      <defs>
        <ArrowMarker id="elec-ign-amber" color="var(--amber)" />
      </defs>

      {/* 上段：始動装置 */}
      <text x="14" y="17" fontSize="12" fill="var(--amber)">
        始動装置（スタータ）
      </text>

      <rect
        x="14"
        y="40"
        width="56"
        height="34"
        rx="5"
        fill="var(--surface-2)"
        stroke="var(--border)"
      />
      <text x="42" y="61" textAnchor="middle" fontSize="10" fill="var(--text)">
        バッテリ
      </text>

      <path
        d="M70,50 L82,50 L82,35 L90,35"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="1.5"
        markerEnd="url(#elec-ign-amber)"
      />
      <rect
        x="92"
        y="22"
        width="98"
        height="26"
        rx="5"
        fill="var(--surface-2)"
        stroke="var(--border)"
      />
      <text x="141" y="39" textAnchor="middle" fontSize="10" fill="var(--text)">
        マグネットスイッチ
      </text>
      <line
        x1="190"
        y1="37"
        x2="204"
        y2="47"
        stroke="var(--amber)"
        strokeWidth="1.5"
        markerEnd="url(#elec-ign-amber)"
      />

      <rect
        x="198"
        y="46"
        width="46"
        height="30"
        rx="10"
        fill="var(--surface-2)"
        stroke="var(--border)"
      />
      <text x="221" y="65" textAnchor="middle" fontSize="10" fill="var(--text)">
        モータ
      </text>

      <circle cx="258" cy="61" r="9" fill="none" stroke="var(--amber)" strokeWidth="2" />
      <circle
        cx="300"
        cy="61"
        r="30"
        fill="var(--surface-2)"
        stroke="var(--border)"
        strokeWidth="1.5"
      />
      <circle
        cx="300"
        cy="61"
        r="21"
        fill="none"
        stroke="var(--border)"
        strokeWidth="1"
        strokeDasharray="3 3"
      />
      <text x="300" y="65" textAnchor="middle" fontSize="10" fill="var(--text)">
        リングギヤ
      </text>
      <line x1="242" y1="92" x2="254" y2="70" stroke="var(--text-3)" strokeWidth="1" />
      <text x="224" y="102" textAnchor="middle" fontSize="10" fill="var(--amber)">
        ピニオン
      </text>
      <text x="14" y="98" fontSize="10" fill="var(--text-2)">
        大電流＋ピニオン押出し
      </text>

      <line x1="10" y1="114" x2="350" y2="114" stroke="var(--border)" strokeWidth="1" />

      {/* 下段：点火装置 */}
      <text x="14" y="130" fontSize="12" fill="var(--amber)">
        点火装置（ガソリンエンジン）
      </text>

      <rect
        x="16"
        y="138"
        width="90"
        height="70"
        rx="6"
        fill="var(--surface-2)"
        stroke="var(--border)"
      />
      <text x="61" y="151" textAnchor="middle" fontSize="11" fill="var(--text)">
        点火コイル
      </text>
      <line x1="35" y1="160" x2="35" y2="194" stroke="var(--text-2)" strokeWidth="2" />
      <line x1="41" y1="160" x2="41" y2="194" stroke="var(--text-2)" strokeWidth="2" />
      <path
        d="M52,162 C61,166 43,170 52,174 C61,178 43,182 52,186 C61,190 43,194 52,194"
        fill="none"
        stroke="var(--cyan)"
        strokeWidth="1.8"
      />
      <path
        d="M70,162 C79,166 61,170 70,174 C79,178 61,182 70,186 C79,190 61,194 70,194"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="1.8"
      />
      <text x="52" y="205" textAnchor="middle" fontSize="10" fill="var(--cyan)">
        1次
      </text>
      <text x="72" y="205" textAnchor="middle" fontSize="10" fill="var(--amber)">
        2次
      </text>

      <line
        x1="108"
        y1="174"
        x2="178"
        y2="174"
        stroke="var(--amber)"
        strokeWidth="1.5"
        markerEnd="url(#elec-ign-amber)"
      />
      <text x="144" y="166" textAnchor="middle" fontSize="10" fill="var(--amber)">
        高電圧
      </text>

      {/* スパークプラグ */}
      <text x="238" y="148" textAnchor="middle" fontSize="10" fill="var(--text-2)">
        スパークプラグ
      </text>
      <rect
        x="184"
        y="162"
        width="46"
        height="24"
        rx="4"
        fill="var(--surface-2)"
        stroke="var(--border)"
      />
      <line x1="196" y1="162" x2="196" y2="186" stroke="var(--border)" />
      <line x1="206" y1="162" x2="206" y2="186" stroke="var(--border)" />
      <rect
        x="230"
        y="158"
        width="42"
        height="32"
        rx="3"
        fill="var(--surface-2)"
        stroke="var(--text-2)"
      />
      <rect
        x="272"
        y="164"
        width="30"
        height="20"
        fill="none"
        stroke="var(--border)"
      />
      <line x1="302" y1="174" x2="320" y2="174" stroke="var(--amber)" strokeWidth="2" />
      <path
        d="M298,186 L332,186 L332,174 L326,174"
        fill="none"
        stroke="var(--text-2)"
        strokeWidth="2"
      />
      <path
        d="M321,174 L323,169 L325,179 L327,174"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="1.5"
      />
      <text x="340" y="154" textAnchor="end" fontSize="10" fill="var(--amber)">
        火花
      </text>

      <line x1="246" y1="209" x2="316" y2="178" stroke="var(--text-3)" strokeWidth="1" />
      <text x="220" y="214" textAnchor="middle" fontSize="10" fill="var(--text-2)">
        中心電極
      </text>
      <line x1="296" y1="209" x2="332" y2="188" stroke="var(--text-3)" strokeWidth="1" />
      <text x="302" y="214" textAnchor="middle" fontSize="10" fill="var(--text-2)">
        接地電極
      </text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 4. 灯火装置と回路保護                                              */
/* ------------------------------------------------------------------ */

export function LightsDiagram() {
  const titleId = 'elec-lights-title';
  return (
    <svg
      viewBox="0 0 360 220"
      width="100%"
      role="img"
      aria-labelledby={titleId}
      fontFamily={JP_FONT}
    >
      <title id={titleId}>灯火装置の配置とヒューズ・リレーを使ったランプ回路</title>
      <defs>
        <ArrowMarker id="elec-lite-amber" color="var(--amber)" />
      </defs>

      <text x="180" y="16" textAnchor="middle" fontSize="12" fill="var(--text)">
        灯火装置と回路保護
      </text>

      {/* 車の簡単な側面図 */}
      <path
        d="M34,96 L48,72 L96,64 L122,46 L214,46 L246,66 L308,74 L328,96 Z"
        fill="var(--surface-2)"
        stroke="var(--text-2)"
        strokeWidth="1.5"
      />
      <circle cx="100" cy="98" r="12" fill="var(--surface-2)" stroke="var(--text-2)" />
      <circle cx="100" cy="98" r="5" fill="var(--text-3)" />
      <circle cx="262" cy="98" r="12" fill="var(--surface-2)" stroke="var(--text-2)" />
      <circle cx="262" cy="98" r="5" fill="var(--text-3)" />

      <rect x="316" y="80" width="12" height="10" rx="2" fill="var(--amber)" />
      <line x1="330" y1="84" x2="354" y2="74" stroke="var(--amber)" strokeWidth="1.5" />
      <line x1="330" y1="90" x2="354" y2="96" stroke="var(--amber)" strokeWidth="1.5" />
      <rect x="36" y="80" width="10" height="10" rx="2" fill="var(--red)" />
      <circle cx="312" cy="92" r="3.5" fill="var(--amber)" />
      <circle cx="44" cy="92" r="3.5" fill="var(--amber)" />

      <line x1="316" y1="36" x2="322" y2="78" stroke="var(--text-3)" strokeWidth="1" />
      <text x="286" y="30" textAnchor="middle" fontSize="10" fill="var(--amber)">
        ヘッドランプ
      </text>
      <line x1="46" y1="35" x2="42" y2="78" stroke="var(--text-3)" strokeWidth="1" />
      <text x="24" y="30" fontSize="10" fill="var(--red)">
        テール・ストップ
      </text>
      <line x1="300" y1="108" x2="312" y2="95" stroke="var(--text-3)" strokeWidth="1" />
      <text x="304" y="112" textAnchor="end" fontSize="10" fill="var(--amber)">
        方向指示器
      </text>

      {/* ランプ回路 */}
      <text x="14" y="124" fontSize="10" fill="var(--text-2)">
        ランプ回路
      </text>

      {/* バッテリ */}
      <line x1="20" y1="142" x2="34" y2="142" stroke="var(--text)" strokeWidth="1.5" />
      <line x1="20" y1="135" x2="20" y2="149" stroke="var(--text)" strokeWidth="2" />
      <line x1="34" y1="138" x2="34" y2="146" stroke="var(--text)" strokeWidth="2" />
      <text x="30" y="166" textAnchor="middle" fontSize="10" fill="var(--text-2)">
        バッテリ
      </text>

      {/* ヒューズ */}
      <line x1="34" y1="142" x2="62" y2="142" stroke="var(--text)" strokeWidth="1.5" />
      <rect
        x="62"
        y="132"
        width="46"
        height="20"
        rx="3"
        fill="var(--surface-2)"
        stroke="var(--border)"
      />
      <text x="85" y="146" textAnchor="middle" fontSize="10" fill="var(--text)">
        ヒューズ
      </text>
      <line x1="108" y1="142" x2="140" y2="142" stroke="var(--text)" strokeWidth="1.5" />
      <line x1="56" y1="142" x2="56" y2="174" stroke="var(--text)" strokeWidth="1.5" />

      {/* スイッチ → リレーコイル */}
      <line x1="56" y1="174" x2="72" y2="174" stroke="var(--text)" strokeWidth="1.5" />
      <rect
        x="72"
        y="164"
        width="48"
        height="20"
        rx="3"
        fill="var(--surface-2)"
        stroke="var(--border)"
      />
      <text x="96" y="178" textAnchor="middle" fontSize="10" fill="var(--text)">
        スイッチ
      </text>
      <line x1="120" y1="174" x2="140" y2="174" stroke="var(--text)" strokeWidth="1.5" />

      {/* リレー */}
      <text x="172" y="120" textAnchor="middle" fontSize="10" fill="var(--text-2)">
        リレー
      </text>
      <rect
        x="140"
        y="124"
        width="64"
        height="64"
        rx="5"
        fill="none"
        stroke="var(--border)"
        strokeWidth="1.2"
      />
      <line x1="140" y1="142" x2="152" y2="142" stroke="var(--text)" strokeWidth="1.5" />
      <line x1="152" y1="142" x2="168" y2="134" stroke="var(--amber)" strokeWidth="2" />
      <circle cx="172" cy="142" r="2" fill="var(--amber)" />
      <line x1="172" y1="142" x2="204" y2="142" stroke="var(--text)" strokeWidth="1.5" />
      <path
        d="M152,174 q5,-8 10,0 q5,-8 10,0 q5,-8 10,0 q5,-8 10,0"
        fill="none"
        stroke="var(--cyan)"
        strokeWidth="1.6"
      />
      <line x1="192" y1="174" x2="204" y2="174" stroke="var(--text)" strokeWidth="1.5" />

      {/* ランプとアース */}
      <line x1="204" y1="142" x2="221" y2="142" stroke="var(--text)" strokeWidth="1.5" />
      <circle
        cx="234"
        cy="142"
        r="13"
        fill="var(--surface-2)"
        stroke="var(--amber)"
        strokeWidth="1.5"
      />
      <path
        d="M226,142 q4,-7 8,0 q4,7 8,0"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="1.5"
      />
      <text x="234" y="122" textAnchor="middle" fontSize="10" fill="var(--amber)">
        ランプ
      </text>
      <line x1="247" y1="142" x2="264" y2="142" stroke="var(--text)" strokeWidth="1.5" />
      <line x1="264" y1="142" x2="264" y2="160" stroke="var(--text)" strokeWidth="1.5" />
      <line x1="252" y1="160" x2="276" y2="160" stroke="var(--text-2)" strokeWidth="1.5" />
      <line x1="256" y1="164" x2="272" y2="164" stroke="var(--text-2)" strokeWidth="1.5" />
      <line x1="260" y1="168" x2="268" y2="168" stroke="var(--text-2)" strokeWidth="1.5" />
      <text x="282" y="158" fontSize="10" fill="var(--text-2)">
        アース
      </text>

      {/* リレーコイルのアース */}
      <line x1="204" y1="174" x2="224" y2="174" stroke="var(--text)" strokeWidth="1.5" />
      <line x1="224" y1="174" x2="224" y2="190" stroke="var(--text)" strokeWidth="1.5" />
      <line x1="214" y1="190" x2="234" y2="190" stroke="var(--text-2)" strokeWidth="1.5" />
      <line x1="218" y1="194" x2="230" y2="194" stroke="var(--text-2)" strokeWidth="1.5" />
      <line x1="222" y1="198" x2="226" y2="198" stroke="var(--text-2)" strokeWidth="1.5" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 5. 電子制御と車載ネットワーク                                      */
/* ------------------------------------------------------------------ */

const SENSORS = [
  { label: '水温センサ', y: 42 },
  { label: '回転センサ', y: 78 },
  { label: '車速センサ', y: 114 },
  { label: 'アクセル開度', y: 150 },
];

const ACTUATORS = [
  { label: 'インジェクタ', y: 42 },
  { label: '点火コイル', y: 78 },
  { label: 'スロットル', y: 114 },
  { label: 'ABS', y: 150 },
];

export function ControlDiagram() {
  const titleId = 'elec-control-title';
  return (
    <svg
      viewBox="0 0 360 220"
      width="100%"
      role="img"
      aria-labelledby={titleId}
      fontFamily={JP_FONT}
    >
      <title id={titleId}>
        電子制御の基本（センサ→ECU→アクチュエータ）とCAN通信
      </title>
      <defs>
        <ArrowMarker id="elec-ctrl-cyan" color="var(--cyan)" />
        <ArrowMarker id="elec-ctrl-amber" color="var(--amber)" />
      </defs>

      <text x="180" y="18" textAnchor="middle" fontSize="12" fill="var(--text)">
        電子制御の基本（センサ → ECU → アクチュエータ）
      </text>

      <text x="55" y="34" textAnchor="middle" fontSize="11" fill="var(--cyan)">
        センサ（入力）
      </text>
      <text x="286" y="34" textAnchor="middle" fontSize="10" fill="var(--amber)">
        アクチュエータ（出力）
      </text>

      {/* センサ群 */}
      {SENSORS.map(({ label, y }) => (
        <g key={label}>
          <rect
            x="14"
            y={y}
            width="82"
            height="28"
            rx="5"
            fill="var(--surface-2)"
            stroke="var(--border)"
          />
          <text
            x="55"
            y={y + 18}
            textAnchor="middle"
            fontSize="10"
            fill="var(--text)"
          >
            {label}
          </text>
          <line
            x1="96"
            y1={y + 14}
            x2="110"
            y2={y + 14}
            stroke="var(--cyan)"
            strokeWidth="1.5"
          />
        </g>
      ))}
      <line x1="110" y1="56" x2="110" y2="164" stroke="var(--cyan)" strokeWidth="1.5" />
      <line
        x1="110"
        y1="100"
        x2="133"
        y2="100"
        stroke="var(--cyan)"
        strokeWidth="1.5"
        markerEnd="url(#elec-ctrl-cyan)"
      />

      {/* ECU */}
      <rect
        x="136"
        y="58"
        width="88"
        height="84"
        rx="8"
        fill="var(--surface-2)"
        stroke="var(--amber)"
        strokeWidth="1.5"
      />
      <text x="180" y="92" textAnchor="middle" fontSize="13" fill="var(--text)">
        ECU
      </text>
      <text x="180" y="108" textAnchor="middle" fontSize="10" fill="var(--text-2)">
        演算・判断
      </text>
      <text x="180" y="126" textAnchor="middle" fontSize="10" fill="var(--text-2)">
        自己診断
      </text>

      {/* アクチュエータ群 */}
      {ACTUATORS.map(({ label, y }) => (
        <g key={label}>
          <rect
            x="268"
            y={y}
            width="78"
            height="28"
            rx="5"
            fill="var(--surface-2)"
            stroke="var(--border)"
          />
          <text
            x="307"
            y={y + 18}
            textAnchor="middle"
            fontSize="10"
            fill="var(--text)"
          >
            {label}
          </text>
          <line
            x1="248"
            y1={y + 14}
            x2="266"
            y2={y + 14}
            stroke="var(--amber)"
            strokeWidth="1.5"
            markerEnd="url(#elec-ctrl-amber)"
          />
        </g>
      ))}
      <line
        x1="224"
        y1="100"
        x2="245"
        y2="100"
        stroke="var(--amber)"
        strokeWidth="1.5"
        markerEnd="url(#elec-ctrl-amber)"
      />
      <line x1="248" y1="56" x2="248" y2="164" stroke="var(--amber)" strokeWidth="1.5" />

      {/* CAN バス */}
      <line
        x1="180"
        y1="142"
        x2="180"
        y2="188"
        stroke="var(--green)"
        strokeWidth="1.5"
        strokeDasharray="3 3"
      />
      <circle cx="180" cy="188" r="3" fill="var(--green)" />
      <line x1="28" y1="188" x2="332" y2="188" stroke="var(--green)" strokeWidth="1.5" />
      <line x1="28" y1="194" x2="332" y2="194" stroke="var(--green)" strokeWidth="1.5" />
      <text x="338" y="212" textAnchor="end" fontSize="10" fill="var(--green)">
        CAN通信（多重通信）
      </text>
    </svg>
  );
}
