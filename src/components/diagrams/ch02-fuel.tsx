/**
 * 燃料装置・電子制御・排気ガス 章节手写 SVG 图示。
 * 全部使用设计 token CSS 变量，无外链资源；id 均以 fuel- 开头。
 */

const JP_FONT = 'var(--font-sans, sans-serif)';

/* ------------------------------------------------------------------ */
/* 1. fuel-supply : キャブレタ式燃料供給装置                           */
/* ------------------------------------------------------------------ */

export function FuelSupplyDiagram() {
  const titleId = 'fuel-supply-title';
  return (
    <svg
      viewBox="0 0 360 230"
      width="100%"
      role="img"
      aria-labelledby={titleId}
      fontFamily={JP_FONT}
    >
      <title id={titleId}>
        ガソリン・エンジンの燃料供給装置（燃料タンク・ポンプ・フィルタ・キャブレタ・活性炭罐）
      </title>
      <defs>
        <marker
          id="fuel-s-amber"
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
          id="fuel-s-cyan"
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

      {/* 燃料タンク */}
      <rect
        x="10"
        y="155"
        width="92"
        height="52"
        rx="6"
        fill="var(--surface-2)"
        stroke="var(--border)"
        strokeWidth="1.2"
      />
      <text x="56" y="174" fontSize="11" fill="var(--text)" textAnchor="middle">
        燃料タンク
      </text>
      <circle cx="42" cy="193" r="10" fill="none" stroke="var(--cyan)" strokeWidth="1.5" />
      <text x="60" y="197" fontSize="9.5" fill="var(--text-2)">
        ポンプ
      </text>
      <path
        d="M52,193 H92"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="1.8"
        markerEnd="url(#fuel-s-amber)"
      />

      {/* 燃料フィルタ */}
      <rect
        x="130"
        y="174"
        width="48"
        height="28"
        rx="6"
        fill="var(--surface-2)"
        stroke="var(--border)"
        strokeWidth="1.2"
      />
      <text x="154" y="192" fontSize="9.5" fill="var(--text)" textAnchor="middle">
        フィルタ
      </text>
      <path
        d="M92,193 H125"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="1.8"
        markerEnd="url(#fuel-s-amber)"
      />
      {/* フィルタ → フロート室 */}
      <path
        d="M178,188 L188,188 L188,111 L193,111"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="1.8"
        markerEnd="url(#fuel-s-amber)"
      />

      {/* キャブレタ本体 */}
      <rect
        x="178"
        y="22"
        width="170"
        height="126"
        rx="8"
        fill="var(--surface-2)"
        stroke="var(--border)"
        strokeWidth="1.2"
      />
      {/* 空気通路（ベンチュリ） */}
      <path
        d="M180,40 L205,40 L228,50 L251,40 L315,40"
        fill="none"
        stroke="var(--text-2)"
        strokeWidth="1.4"
      />
      <path
        d="M180,70 L205,70 L228,60 L251,70 L315,70"
        fill="none"
        stroke="var(--text-2)"
        strokeWidth="1.4"
      />
      <path
        d="M183,55 H212"
        fill="none"
        stroke="var(--cyan)"
        strokeWidth="1.6"
        markerEnd="url(#fuel-s-cyan)"
      />
      <path
        d="M306,55 H340"
        fill="none"
        stroke="var(--cyan)"
        strokeWidth="1.6"
        markerEnd="url(#fuel-s-cyan)"
      />
      <text x="228" y="33" fontSize="9.5" fill="var(--cyan)" textAnchor="middle">
        ベンチュリ
      </text>
      <text x="324" y="33" fontSize="9" fill="var(--cyan)" textAnchor="middle">
        エンジンへ
      </text>
      <text x="184" y="36" fontSize="9" fill="var(--text-2)">
        空気
      </text>

      {/* スロットル・バルブ */}
      <line
        x1="296"
        y1="40"
        x2="288"
        y2="70"
        stroke="var(--amber)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <text x="302" y="88" fontSize="9.5" fill="var(--amber)" textAnchor="middle">
        スロットル
      </text>
      <text x="302" y="100" fontSize="9.5" fill="var(--amber)" textAnchor="middle">
        バルブ
      </text>

      {/* フロート室 */}
      <rect
        x="196"
        y="86"
        width="60"
        height="50"
        rx="5"
        fill="var(--surface-2)"
        stroke="var(--text-3)"
        strokeWidth="1.2"
      />
      <ellipse cx="226" cy="104" rx="15" ry="5" fill="none" stroke="var(--cyan)" strokeWidth="1.3" />
      <text x="226" y="129" fontSize="9.5" fill="var(--text)" textAnchor="middle">
        フロート室
      </text>
      {/* ジェット */}
      <path
        d="M226,86 L226,63"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="1.8"
        markerEnd="url(#fuel-s-amber)"
      />
      <text x="236" y="80" fontSize="9.5" fill="var(--amber)">
        ジェット
      </text>

      {/* チャコール・キャニスタ */}
      <rect
        x="180"
        y="170"
        width="164"
        height="46"
        rx="6"
        fill="var(--surface-2)"
        stroke="var(--border)"
        strokeWidth="1.2"
      />
      <text x="262" y="188" fontSize="10" fill="var(--text)" textAnchor="middle">
        チャコール・キャニスタ
      </text>
      <text x="262" y="204" fontSize="9" fill="var(--text-2)" textAnchor="middle">
        蒸気を吸着 → パージで吸気へ
      </text>
      {/* タンク → キャニスタ（蒸発燃料） */}
      <path
        d="M56,155 V142 H230 V166"
        fill="none"
        stroke="var(--cyan)"
        strokeWidth="1.4"
        strokeDasharray="4 3"
        markerEnd="url(#fuel-s-cyan)"
      />
      <text x="142" y="137" fontSize="9.5" fill="var(--cyan)" textAnchor="middle">
        蒸発燃料
      </text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 2. fuel-efi : EFI の構成とフィードバック                            */
/* ------------------------------------------------------------------ */

const EFI_SENSORS: { label: string; y: number; tx: number; ty: number }[] = [
  { label: 'エアフロ・メータ', y: 16, tx: 132, ty: 90 },
  { label: '吸気圧センサ', y: 46, tx: 132, ty: 98 },
  { label: 'スロットル開度', y: 76, tx: 132, ty: 106 },
  { label: '水温センサ', y: 106, tx: 132, ty: 114 },
  { label: 'クランク角センサ', y: 136, tx: 132, ty: 128 },
];

export function FuelEfiDiagram() {
  const titleId = 'fuel-efi-title';
  return (
    <svg
      viewBox="0 0 360 230"
      width="100%"
      role="img"
      aria-labelledby={titleId}
      fontFamily={JP_FONT}
    >
      <title id={titleId}>
        EFI の構成：各種センサから ECU へ信号が入り、ECU がインジェクタを制御する。O2 センサはフィードバック信号を返す。
      </title>
      <defs>
        <marker
          id="fuel-e-cyan"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M0,0 L10,5 L0,10 Z" fill="var(--cyan)" />
        </marker>
        <marker
          id="fuel-e-amber"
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
          id="fuel-e-green"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M0,0 L10,5 L0,10 Z" fill="var(--green)" />
        </marker>
      </defs>

      {/* センサ群 */}
      {EFI_SENSORS.map((s) => (
        <g key={s.label}>
          <rect
            x="8"
            y={s.y}
            width="104"
            height="20"
            rx="4"
            fill="var(--surface-2)"
            stroke="var(--border)"
            strokeWidth="1"
          />
          <text x="60" y={s.y + 14} fontSize="10" fill="var(--text)" textAnchor="middle">
            {s.label}
          </text>
          <path
            d={`M112,${s.y + 10} L${s.tx},${s.ty}`}
            fill="none"
            stroke="var(--cyan)"
            strokeWidth="1.3"
            markerEnd="url(#fuel-e-cyan)"
          />
        </g>
      ))}

      {/* ECU */}
      <rect
        x="132"
        y="76"
        width="88"
        height="68"
        rx="8"
        fill="var(--surface-2)"
        stroke="var(--amber)"
        strokeWidth="1.6"
      />
      <text x="176" y="104" fontSize="13" fill="var(--amber)" textAnchor="middle">
        ECU
      </text>
      <text x="176" y="123" fontSize="9.5" fill="var(--text-2)" textAnchor="middle">
        噴射量・時期
      </text>

      {/* フューエル・レール */}
      <rect
        x="238"
        y="38"
        width="114"
        height="14"
        rx="4"
        fill="var(--surface-2)"
        stroke="var(--amber)"
        strokeWidth="1.5"
      />
      <text x="295" y="30" fontSize="10" fill="var(--amber)" textAnchor="middle">
        フューエル・レール
      </text>
      <text x="228" y="49" fontSize="9" fill="var(--text-2)">
        燃料
      </text>
      <path
        d="M214,42 H232"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="1.5"
        markerEnd="url(#fuel-e-amber)"
      />

      {/* 圧力レギュレータ */}
      <rect
        x="336"
        y="48"
        width="18"
        height="22"
        rx="3"
        fill="var(--surface-2)"
        stroke="var(--cyan)"
        strokeWidth="1.3"
      />
      <line x1="336" y1="59" x2="328" y2="86" stroke="var(--text-3)" strokeWidth="1" />
      <text x="348" y="96" fontSize="9.5" fill="var(--text-2)" textAnchor="end">
        圧力レギュレータ
      </text>

      {/* インジェクタ */}
      <rect
        x="300"
        y="52"
        width="18"
        height="28"
        rx="3"
        fill="var(--surface-2)"
        stroke="var(--amber)"
        strokeWidth="1.4"
      />
      <text x="280" y="100" fontSize="9.5" fill="var(--amber)" textAnchor="middle">
        インジェクタ
      </text>
      <path
        d="M309,80 V102"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="1.5"
        markerEnd="url(#fuel-e-amber)"
      />
      {/* ECU → インジェクタ */}
      <path
        d="M220,94 H250 V66 H300"
        fill="none"
        stroke="var(--cyan)"
        strokeWidth="1.3"
        strokeDasharray="4 3"
        markerEnd="url(#fuel-e-cyan)"
      />

      {/* エンジン */}
      <rect
        x="238"
        y="106"
        width="112"
        height="58"
        rx="6"
        fill="var(--surface-2)"
        stroke="var(--border)"
        strokeWidth="1.2"
      />
      <text x="294" y="132" fontSize="11" fill="var(--text)" textAnchor="middle">
        エンジン
      </text>
      <text x="294" y="148" fontSize="9" fill="var(--text-2)" textAnchor="middle">
        燃焼室
      </text>

      {/* O2 センサとフィードバック */}
      <line x1="330" y1="164" x2="330" y2="184" stroke="var(--green)" strokeWidth="1.4" />
      <rect
        x="296"
        y="184"
        width="54"
        height="22"
        rx="11"
        fill="var(--surface-2)"
        stroke="var(--green)"
        strokeWidth="1.4"
      />
      <text x="323" y="199" fontSize="9.5" fill="var(--green)" textAnchor="middle">
        O2センサ
      </text>
      <path
        d="M296,198 H176 V146"
        fill="none"
        stroke="var(--green)"
        strokeWidth="1.4"
        strokeDasharray="4 3"
        markerEnd="url(#fuel-e-green)"
      />
      <text x="228" y="193" fontSize="9.5" fill="var(--green)" textAnchor="middle">
        O2フィードバック
      </text>

      {/* 理論空燃比 */}
      <text x="10" y="184" fontSize="10" fill="var(--text-2)">
        理論空燃比
      </text>
      <text x="10" y="201" fontSize="12" fill="var(--amber)">
        約 14.7 : 1
      </text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 3. fuel-diesel : コモンレール式ジーゼル噴射装置                     */
/* ------------------------------------------------------------------ */

export function FuelDieselDiagram() {
  const titleId = 'fuel-diesel-title';
  const nozzles = [148, 190, 232, 274];
  return (
    <svg
      viewBox="0 0 360 230"
      width="100%"
      role="img"
      aria-labelledby={titleId}
      fontFamily={JP_FONT}
    >
      <title id={titleId}>
        コモンレール式ジーゼル燃料噴射装置（軽油タンク・フィルタ・高圧ポンプ・コモンレール・噴射ノズル・ECU）
      </title>
      <defs>
        <marker
          id="fuel-d-amber"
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
          id="fuel-d-cyan"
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

      {/* ECU */}
      <rect
        x="8"
        y="26"
        width="96"
        height="48"
        rx="6"
        fill="var(--surface-2)"
        stroke="var(--cyan)"
        strokeWidth="1.4"
      />
      <text x="56" y="48" fontSize="12" fill="var(--cyan)" textAnchor="middle">
        ECU
      </text>
      <text x="56" y="64" fontSize="9.5" fill="var(--text-2)" textAnchor="middle">
        電子制御
      </text>
      <text x="110" y="18" fontSize="9.5" fill="var(--cyan)">
        ECUが噴射量・噴射時期を制御
      </text>

      {/* コモンレール */}
      <rect
        x="126"
        y="36"
        width="176"
        height="16"
        rx="5"
        fill="var(--surface-2)"
        stroke="var(--amber)"
        strokeWidth="1.6"
      />
      <text x="214" y="48" fontSize="10.5" fill="var(--amber)" textAnchor="middle">
        コモンレール（蓄圧管）
      </text>

      {/* 噴射ノズル → エンジン */}
      {nozzles.map((x) => (
        <g key={x}>
          <rect
            x={x - 7}
            y="52"
            width="14"
            height="24"
            rx="2"
            fill="var(--surface-2)"
            stroke="var(--amber)"
            strokeWidth="1.3"
          />
          <line x1={x} y1="76" x2={x} y2="90" stroke="var(--amber)" strokeWidth="1.6" />
          <path
            d={`M${x - 5},90 L${x},84 L${x + 5},90`}
            fill="none"
            stroke="var(--amber)"
            strokeWidth="1.2"
          />
        </g>
      ))}
      <text x="313" y="82" fontSize="9.5" fill="var(--amber)" textAnchor="middle">
        噴射ノズル
      </text>
      <line x1="286" y1="78" x2="304" y2="76" stroke="var(--text-3)" strokeWidth="0.9" />

      {/* エンジン */}
      <rect
        x="126"
        y="92"
        width="180"
        height="48"
        rx="6"
        fill="var(--surface-2)"
        stroke="var(--border)"
        strokeWidth="1.2"
      />
      <text x="216" y="116" fontSize="10.5" fill="var(--text)" textAnchor="middle">
        エンジン（各気筒）
      </text>
      <text x="216" y="131" fontSize="9" fill="var(--text-2)" textAnchor="middle">
        圧縮着火
      </text>

      {/* 軽油タンク */}
      <rect
        x="8"
        y="168"
        width="82"
        height="46"
        rx="6"
        fill="var(--surface-2)"
        stroke="var(--border)"
        strokeWidth="1.2"
      />
      <text x="49" y="190" fontSize="10" fill="var(--text)" textAnchor="middle">
        軽油タンク
      </text>
      <text x="49" y="204" fontSize="9" fill="var(--text-2)" textAnchor="middle">
        軽油
      </text>

      {/* 燃料フィルタ */}
      <rect
        x="104"
        y="180"
        width="64"
        height="24"
        rx="5"
        fill="var(--surface-2)"
        stroke="var(--border)"
        strokeWidth="1.2"
      />
      <text x="136" y="196" fontSize="9" fill="var(--text)" textAnchor="middle">
        燃料フィルタ
      </text>
      <path
        d="M90,191 H100"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="1.6"
        markerEnd="url(#fuel-d-amber)"
      />
      <path
        d="M168,191 H186"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="1.6"
        markerEnd="url(#fuel-d-amber)"
      />

      {/* 高圧ポンプ */}
      <rect
        x="190"
        y="164"
        width="78"
        height="52"
        rx="8"
        fill="var(--surface-2)"
        stroke="var(--amber)"
        strokeWidth="1.5"
      />
      <text x="229" y="184" fontSize="10" fill="var(--amber)" textAnchor="middle">
        高圧ポンプ
      </text>
      <text x="229" y="199" fontSize="9" fill="var(--text-2)" textAnchor="middle">
        （噴射ポンプ）
      </text>

      {/* 高圧配管 ポンプ → レール */}
      <path
        d="M222,164 V148 H112 V44 H126"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="1.8"
        markerEnd="url(#fuel-d-amber)"
      />

      {/* ガバナ */}
      <rect
        x="282"
        y="168"
        width="60"
        height="42"
        rx="6"
        fill="var(--surface-2)"
        stroke="var(--border)"
        strokeWidth="1.2"
      />
      <text x="312" y="186" fontSize="10" fill="var(--text)" textAnchor="middle">
        ガバナ
      </text>
      <text x="312" y="200" fontSize="9" fill="var(--text-2)" textAnchor="middle">
        回転数を調速
      </text>
      <line x1="268" y1="190" x2="282" y2="188" stroke="var(--text-3)" strokeWidth="1.2" />

      {/* ECU → 高圧ポンプ（制御） */}
      <path
        d="M56,74 V156 H184 V162"
        fill="none"
        stroke="var(--cyan)"
        strokeWidth="1.3"
        strokeDasharray="4 3"
        markerEnd="url(#fuel-d-cyan)"
      />

      {/* 戻り燃料の注記 */}
      <path
        d="M302,44 H344 V62"
        fill="none"
        stroke="var(--cyan)"
        strokeWidth="1.2"
        strokeDasharray="4 3"
        markerEnd="url(#fuel-d-cyan)"
      />
      <text x="346" y="76" fontSize="9" fill="var(--cyan)" textAnchor="end">
        戻り燃料
      </text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 4. fuel-exhaust : 吸排気・過給・排ガス浄化                          */
/* ------------------------------------------------------------------ */

export function FuelExhaustDiagram() {
  const titleId = 'fuel-exhaust-title';
  return (
    <svg
      viewBox="0 0 360 240"
      width="100%"
      role="img"
      aria-labelledby={titleId}
      fontFamily={JP_FONT}
    >
      <title id={titleId}>
        吸排気の流れと過給・排ガス浄化（エアクリーナ・ターボチャージャ・インタークーラ・EGR・三元触媒・DPF）
      </title>
      <defs>
        <marker
          id="fuel-x-cyan"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M0,0 L10,5 L0,10 Z" fill="var(--cyan)" />
        </marker>
        <marker
          id="fuel-x-amber"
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
          id="fuel-x-green"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M0,0 L10,5 L0,10 Z" fill="var(--green)" />
        </marker>
      </defs>

      {/* 吸気ルート */}
      <rect
        x="6"
        y="26"
        width="58"
        height="34"
        rx="5"
        fill="var(--surface-2)"
        stroke="var(--border)"
        strokeWidth="1.1"
      />
      <text x="35" y="41" fontSize="9.5" fill="var(--text)" textAnchor="middle">
        エア
      </text>
      <text x="35" y="54" fontSize="9.5" fill="var(--text)" textAnchor="middle">
        クリーナ
      </text>
      <path
        d="M64,43 H82"
        fill="none"
        stroke="var(--cyan)"
        strokeWidth="1.5"
        markerEnd="url(#fuel-x-cyan)"
      />

      <circle
        cx="104"
        cy="43"
        r="20"
        fill="var(--surface-2)"
        stroke="var(--cyan)"
        strokeWidth="1.5"
      />
      <text x="104" y="47" fontSize="10" fill="var(--cyan)" textAnchor="middle">
        圧縮
      </text>
      <text x="100" y="80" fontSize="9" fill="var(--cyan)" textAnchor="end">
        コンプレッサ
      </text>
      <text x="104" y="15" fontSize="9" fill="var(--text-2)" textAnchor="middle">
        ターボチャージャ
      </text>

      <path
        d="M124,43 H138"
        fill="none"
        stroke="var(--cyan)"
        strokeWidth="1.5"
        markerEnd="url(#fuel-x-cyan)"
      />
      <rect
        x="140"
        y="26"
        width="56"
        height="34"
        rx="5"
        fill="var(--surface-2)"
        stroke="var(--cyan)"
        strokeWidth="1.3"
      />
      <text x="168" y="46" fontSize="9.5" fill="var(--text)" textAnchor="middle">
        インタークーラ
      </text>
      <path
        d="M196,43 H212"
        fill="none"
        stroke="var(--cyan)"
        strokeWidth="1.5"
        markerEnd="url(#fuel-x-cyan)"
      />

      {/* エンジン */}
      <rect
        x="216"
        y="18"
        width="88"
        height="50"
        rx="6"
        fill="var(--surface-2)"
        stroke="var(--border)"
        strokeWidth="1.2"
      />
      <text x="260" y="41" fontSize="11" fill="var(--text)" textAnchor="middle">
        エンジン
      </text>
      <text x="260" y="55" fontSize="9" fill="var(--text-2)" textAnchor="middle">
        燃焼
      </text>

      {/* ブローバイ・ガス還元 */}
      <path
        d="M238,18 V8 H206 V36"
        fill="none"
        stroke="var(--cyan)"
        strokeWidth="1.2"
        strokeDasharray="4 3"
        markerEnd="url(#fuel-x-cyan)"
      />
      <text x="212" y="17" fontSize="8.5" fill="var(--cyan)">
        ブローバイ
      </text>

      {/* ターボ同軸とタービン */}
      <line
        x1="104"
        y1="63"
        x2="104"
        y2="92"
        stroke="var(--text-3)"
        strokeWidth="1.2"
        strokeDasharray="3 2"
      />
      <circle
        cx="104"
        cy="112"
        r="20"
        fill="var(--surface-2)"
        stroke="var(--amber)"
        strokeWidth="1.5"
      />
      <text x="104" y="116" fontSize="9.5" fill="var(--amber)" textAnchor="middle">
        タービン
      </text>

      {/* 排気：エンジン → タービン */}
      <path
        d="M260,68 V112 H124"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="1.7"
        markerEnd="url(#fuel-x-amber)"
      />
      <text x="192" y="106" fontSize="9" fill="var(--amber)" textAnchor="middle">
        排気ガス
      </text>

      {/* EGR */}
      <path
        d="M190,112 V88 H230 V72"
        fill="none"
        stroke="var(--green)"
        strokeWidth="1.4"
        strokeDasharray="4 3"
        markerEnd="url(#fuel-x-green)"
      />
      <text x="192" y="84" fontSize="9.5" fill="var(--green)">
        EGR
      </text>

      {/* タービン → 触媒 → DPF → 排出 */}
      <path
        d="M84,112 H74 V176 H150"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="1.7"
        markerEnd="url(#fuel-x-amber)"
      />
      <rect
        x="150"
        y="158"
        width="76"
        height="36"
        rx="5"
        fill="var(--surface-2)"
        stroke="var(--green)"
        strokeWidth="1.4"
      />
      <text x="188" y="174" fontSize="10" fill="var(--text)" textAnchor="middle">
        三元触媒
      </text>
      <text x="188" y="187" fontSize="8.5" fill="var(--text-2)" textAnchor="middle">
        CO・HC・NOx
      </text>
      <path
        d="M226,176 H240"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="1.5"
        markerEnd="url(#fuel-x-amber)"
      />
      <rect
        x="244"
        y="158"
        width="66"
        height="36"
        rx="5"
        fill="var(--surface-2)"
        stroke="var(--green)"
        strokeWidth="1.4"
      />
      <text x="277" y="174" fontSize="10.5" fill="var(--text)" textAnchor="middle">
        DPF
      </text>
      <text x="277" y="187" fontSize="8.5" fill="var(--text-2)" textAnchor="middle">
        PMを捕集
      </text>
      <path
        d="M310,176 H346"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="1.5"
        markerEnd="url(#fuel-x-amber)"
      />

      {/* 注記 */}
      <text x="10" y="214" fontSize="9" fill="var(--text-2)">
        三元触媒：理論空燃比付近で CO・HC・NOx を浄化
      </text>
      <text x="10" y="228" fontSize="9" fill="var(--text-2)">
        DPF：排気中の PM（粒子状物質）を捕集し、高温で再生
      </text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 5. fuel-performance : エンジン性能と点火・燃焼                      */
/* ------------------------------------------------------------------ */

export function FuelPerformanceDiagram() {
  const titleId = 'fuel-performance-title';
  return (
    <svg
      viewBox="0 0 360 240"
      width="100%"
      role="img"
      aria-labelledby={titleId}
      fontFamily={JP_FONT}
    >
      <title id={titleId}>
        エンジン性能のグラフ（トルク・出力）と燃焼室（点火時期・ノッキング・スパーク・プラグ）
      </title>
      <defs>
        <marker
          id="fuel-p-text"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="5"
          markerHeight="5"
          orient="auto-start-reverse"
        >
          <path d="M0,0 L10,5 L0,10 Z" fill="var(--text-2)" />
        </marker>
      </defs>

      {/* 性能グラフ */}
      <line
        x1="34"
        y1="172"
        x2="200"
        y2="172"
        stroke="var(--text-2)"
        strokeWidth="1.2"
        markerEnd="url(#fuel-p-text)"
      />
      <line
        x1="34"
        y1="172"
        x2="34"
        y2="24"
        stroke="var(--text-2)"
        strokeWidth="1.2"
        markerEnd="url(#fuel-p-text)"
      />
      <text x="38" y="17" fontSize="9.5" fill="var(--text-2)">
        トルク・出力
      </text>
      <text x="198" y="186" fontSize="9.5" fill="var(--text-2)" textAnchor="end">
        回転速度
      </text>
      {/* トルク曲線 */}
      <path
        d="M40,120 C62,86 86,82 114,88 C142,94 164,120 188,150"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="2"
      />
      <text x="122" y="80" fontSize="10" fill="var(--amber)">
        トルク
      </text>
      {/* 出力曲線 */}
      <path
        d="M42,158 C74,146 106,112 138,82 C154,66 172,58 187,72"
        fill="none"
        stroke="var(--cyan)"
        strokeWidth="2"
      />
      <text x="176" y="52" fontSize="10" fill="var(--cyan)" textAnchor="end">
        出力
      </text>
      <text x="40" y="34" fontSize="8.5" fill="var(--text-2)">
        平均有効圧力＝性能の指標
      </text>

      {/* 燃焼室 */}
      <rect
        x="222"
        y="42"
        width="92"
        height="110"
        rx="6"
        fill="var(--surface-2)"
        stroke="var(--border)"
        strokeWidth="1.2"
      />
      {/* スパーク・プラグ */}
      <rect
        x="264"
        y="24"
        width="8"
        height="22"
        rx="2"
        fill="var(--surface-2)"
        stroke="var(--amber)"
        strokeWidth="1.4"
      />
      <line x1="268" y1="46" x2="268" y2="54" stroke="var(--amber)" strokeWidth="1.4" />
      <text x="354" y="15" fontSize="9.5" fill="var(--amber)" textAnchor="end">
        スパーク・プラグ
      </text>
      {/* 火花と火炎 */}
      <path
        d="M263,54 L268,60 L273,54 M268,54 V54"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="1.3"
      />
      <path
        d="M268,56 C284,62 288,76 274,84 C278,74 266,70 262,78 C256,70 260,60 268,56 Z"
        fill="var(--amber)"
        fillOpacity="0.22"
        stroke="var(--amber)"
        strokeWidth="1.2"
      />
      <text x="268" y="98" fontSize="9" fill="var(--text-2)" textAnchor="middle">
        燃焼
      </text>
      {/* ピストン */}
      <rect
        x="230"
        y="110"
        width="76"
        height="22"
        rx="3"
        fill="var(--surface-2)"
        stroke="var(--text-2)"
        strokeWidth="1.2"
      />
      <text x="268" y="125" fontSize="9.5" fill="var(--text)" textAnchor="middle">
        ピストン
      </text>
      <line x1="268" y1="132" x2="268" y2="160" stroke="var(--text-2)" strokeWidth="1.6" />
      <circle cx="268" cy="164" r="9" fill="none" stroke="var(--text-2)" strokeWidth="1.3" />

      {/* 点火時期・ノッキング */}
      <line x1="274" y1="36" x2="306" y2="26" stroke="var(--text-3)" strokeWidth="1" />
      <text x="354" y="34" fontSize="9.5" fill="var(--amber)" textAnchor="end">
        点火時期
      </text>
      <path
        d="M320,104 L326,96 L322,90 L330,84"
        fill="none"
        stroke="var(--red)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <text x="354" y="120" fontSize="9.5" fill="var(--red)" textAnchor="end">
        ノッキング
      </text>

      {/* 公式・補足 */}
      <text x="8" y="206" fontSize="9.5" fill="var(--text-2)">
        熱効率 ＝ 取り出した仕事 ÷ 燃料の熱量
      </text>
      <text x="8" y="221" fontSize="9.5" fill="var(--text-2)">
        圧縮比 ＝（燃焼室容積＋排気量）÷ 燃焼室容積
      </text>
      <text x="8" y="236" fontSize="9" fill="var(--text-3)">
        点火順序（直列4気筒の例）：1-3-4-2
      </text>
    </svg>
  );
}
