/**
 * 第3章 動力伝達装置（クラッチ・変速機・駆動系）の手書きSVG図示。
 * すべて CSS 変数（デザイントークン）を使用し、外链リソースは使わない。
 */

const JP_FONT = 'var(--font-sans, sans-serif)';

/* ------------------------------------------------------------------ */
/* 1. 摩擦クラッチの構造                                               */
/* ------------------------------------------------------------------ */

export function ClutchDiagram() {
  const titleId = 'drive-clutch-title';
  return (
    <svg
      viewBox="0 0 360 240"
      width="100%"
      role="img"
      aria-labelledby={titleId}
      fontFamily={JP_FONT}
    >
      <title id={titleId}>
        摩擦クラッチの断面模式図（フライホイール・クラッチ・ディスク・ダイアフラム・スプリング・レリーズ・ベアリング）
      </title>

      {/* トップ側ラベル */}
      <text x="50" y="22" textAnchor="middle" fontSize="11" fill="var(--text)">
        フライホイール
      </text>
      <line x1="52" y1="27" x2="56" y2="40" stroke="var(--text-3)" strokeWidth="1" />

      <text x="140" y="22" textAnchor="middle" fontSize="11" fill="var(--text)">
        クラッチ・ディスク
      </text>
      <line x1="124" y1="27" x2="100" y2="46" stroke="var(--text-3)" strokeWidth="1" />

      <text x="252" y="22" textAnchor="middle" fontSize="11" fill="var(--amber)">
        ダイアフラム・スプリング
      </text>
      <line x1="212" y1="28" x2="156" y2="64" stroke="var(--amber)" strokeWidth="1" />

      {/* センターライン（入力軸） */}
      <rect
        x="68"
        y="94"
        width="272"
        height="12"
        fill="var(--surface-2)"
        stroke="var(--text-3)"
        strokeWidth="1.2"
      />
      <text x="338" y="86" textAnchor="end" fontSize="9" fill="var(--text-2)">
        トランスミッションへ
      </text>

      {/* フライホイール */}
      <rect
        x="42"
        y="40"
        width="26"
        height="120"
        rx="4"
        fill="var(--surface-2)"
        stroke="var(--text)"
        strokeWidth="1.6"
      />
      <line x1="48" y1="48" x2="48" y2="152" stroke="var(--border)" strokeWidth="1" />
      <line x1="54" y1="48" x2="54" y2="152" stroke="var(--border)" strokeWidth="1" />
      <line x1="60" y1="48" x2="60" y2="152" stroke="var(--border)" strokeWidth="1" />

      {/* クラッチ・ディスク + フェーシング */}
      <rect
        x="84"
        y="88"
        width="26"
        height="24"
        rx="3"
        fill="var(--surface-2)"
        stroke="var(--text-3)"
        strokeWidth="1.2"
      />
      <rect
        x="88"
        y="48"
        width="14"
        height="104"
        rx="2"
        fill="var(--surface-2)"
        stroke="var(--cyan)"
        strokeWidth="1.4"
      />
      <rect x="88" y="48" width="4" height="104" fill="var(--amber)" opacity="0.75" />
      <rect x="98" y="48" width="4" height="104" fill="var(--amber)" opacity="0.75" />

      {/* プレッシャ・プレート */}
      <rect
        x="120"
        y="44"
        width="14"
        height="112"
        rx="2"
        fill="var(--surface-2)"
        stroke="var(--green)"
        strokeWidth="1.6"
      />

      {/* ダイアフラム・スプリング */}
      <path
        d="M134,52 L158,86 L160,100 L158,114 L134,148"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <line x1="134" y1="52" x2="132" y2="52" stroke="var(--amber)" strokeWidth="2.2" />
      <line x1="134" y1="148" x2="132" y2="148" stroke="var(--amber)" strokeWidth="2.2" />

      {/* レリーズ・ベアリング */}
      <rect
        x="163"
        y="82"
        width="18"
        height="36"
        rx="4"
        fill="var(--surface-2)"
        stroke="var(--cyan)"
        strokeWidth="2"
      />
      <line x1="172" y1="118" x2="196" y2="146" stroke="var(--text-3)" strokeWidth="1.5" />
      <line x1="196" y1="146" x2="214" y2="146" stroke="var(--text-3)" strokeWidth="1.5" />

      {/* ボトム側ラベル */}
      <text x="66" y="196" textAnchor="middle" fontSize="11" fill="var(--text)">
        クラッチ・フェーシング
      </text>
      <line x1="78" y1="182" x2="90" y2="154" stroke="var(--text-3)" strokeWidth="1" />

      <text x="178" y="196" textAnchor="middle" fontSize="11" fill="var(--green)">
        プレッシャ・プレート
      </text>
      <line x1="150" y1="184" x2="132" y2="160" stroke="var(--green)" strokeWidth="1" />

      <text x="300" y="196" textAnchor="middle" fontSize="11" fill="var(--cyan)">
        レリーズ・ベアリング
      </text>
      <line x1="278" y1="184" x2="182" y2="112" stroke="var(--cyan)" strokeWidth="1" />

      {/* ペダル遊びのインセット */}
      <text x="14" y="224" fontSize="10" fill="var(--text-2)">
        ペダル
      </text>
      <rect
        x="56"
        y="216"
        width="120"
        height="11"
        rx="2"
        fill="var(--amber)"
        opacity="0.35"
        stroke="var(--amber)"
        strokeWidth="1"
      />
      <rect
        x="176"
        y="216"
        width="150"
        height="11"
        rx="2"
        fill="var(--surface-2)"
        stroke="var(--text-3)"
        strokeWidth="1"
      />
      <text x="116" y="211" textAnchor="middle" fontSize="9.5" fill="var(--amber)">
        遊び
      </text>
      <text x="251" y="211" textAnchor="middle" fontSize="9.5" fill="var(--text-2)">
        クラッチがつながる
      </text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 2. マニュアル・トランスミッションとプロペラ・シャフト               */
/* ------------------------------------------------------------------ */

export function TransmissionDiagram() {
  const titleId = 'drive-transmission-title';
  return (
    <svg
      viewBox="0 0 360 205"
      width="100%"
      role="img"
      aria-labelledby={titleId}
      fontFamily={JP_FONT}
    >
      <title id={titleId}>
        マニュアル・トランスミッションのギヤ列とプロペラ・シャフトの模式図
      </title>

      {/* トップ側ラベル */}
      <text x="86" y="20" textAnchor="middle" fontSize="11" fill="var(--amber)">
        シンクロメッシュ
      </text>
      <line x1="86" y1="25" x2="86" y2="68" stroke="var(--amber)" strokeWidth="1" />

      <text x="232" y="20" textAnchor="middle" fontSize="11" fill="var(--cyan)">
        ユニバーサル・ジョイント
      </text>
      <line x1="168" y1="26" x2="165" y2="74" stroke="var(--cyan)" strokeWidth="1" />
      <line x1="292" y1="26" x2="290" y2="74" stroke="var(--cyan)" strokeWidth="1" />

      <text x="228" y="50" textAnchor="middle" fontSize="11" fill="var(--text)">
        センタ・ベアリング
      </text>
      <line x1="228" y1="54" x2="228" y2="64" stroke="var(--text-3)" strokeWidth="1" />

      {/* トランスミッション・ケース */}
      <rect
        x="12"
        y="44"
        width="138"
        height="124"
        rx="8"
        fill="var(--surface-2)"
        stroke="var(--border)"
        strokeWidth="1.4"
      />

      {/* カウンタ・シャフト */}
      <line x1="24" y1="132" x2="140" y2="132" stroke="var(--text-3)" strokeWidth="3" />

      {/* 入力／出力軸 */}
      <line x1="24" y1="82" x2="150" y2="82" stroke="var(--text)" strokeWidth="4" />

      {/* 低速ギヤ（大） */}
      <circle
        cx="56"
        cy="82"
        r="14"
        fill="var(--surface)"
        stroke="var(--text)"
        strokeWidth="1.6"
      />
      <circle cx="56" cy="82" r="4" fill="var(--text-3)" />
      <circle
        cx="56"
        cy="132"
        r="36"
        fill="var(--surface)"
        stroke="var(--cyan)"
        strokeWidth="1.6"
      />
      <circle cx="56" cy="132" r="12" fill="none" stroke="var(--text-3)" strokeWidth="1" />
      <circle cx="56" cy="132" r="4" fill="var(--text-3)" />

      {/* 高速ギヤ（小） */}
      <circle
        cx="120"
        cy="82"
        r="24"
        fill="var(--surface)"
        stroke="var(--text)"
        strokeWidth="1.6"
      />
      <circle cx="120" cy="82" r="9" fill="none" stroke="var(--text-3)" strokeWidth="1" />
      <circle cx="120" cy="82" r="4" fill="var(--text-3)" />
      <circle
        cx="120"
        cy="132"
        r="26"
        fill="var(--surface)"
        stroke="var(--cyan)"
        strokeWidth="1.6"
      />
      <circle cx="120" cy="132" r="9" fill="none" stroke="var(--text-3)" strokeWidth="1" />
      <circle cx="120" cy="132" r="4" fill="var(--text-3)" />

      {/* シンクロメッシュ（スリーブ） */}
      <rect
        x="80"
        y="70"
        width="14"
        height="24"
        rx="2"
        fill="var(--surface-2)"
        stroke="var(--amber)"
        strokeWidth="2"
      />

      {/* プロペラ・シャフト */}
      <rect
        x="150"
        y="78"
        width="162"
        height="8"
        rx="2"
        fill="var(--surface-2)"
        stroke="var(--text)"
        strokeWidth="1.4"
      />

      {/* ユニバーサル・ジョイント x2 */}
      {[166, 288].map((x) => (
        <g key={x}>
          <circle
            cx={x}
            cy="82"
            r="8"
            fill="var(--surface-2)"
            stroke="var(--cyan)"
            strokeWidth="1.6"
          />
          <line x1={x - 5} y1="77" x2={x + 5} y2="87" stroke="var(--cyan)" strokeWidth="1.2" />
          <line x1={x - 5} y1="87" x2={x + 5} y2="77" stroke="var(--cyan)" strokeWidth="1.2" />
        </g>
      ))}

      {/* センタ・ベアリング */}
      <rect
        x="218"
        y="66"
        width="20"
        height="14"
        rx="3"
        fill="var(--surface-2)"
        stroke="var(--text)"
        strokeWidth="1.4"
      />
      <rect
        x="218"
        y="86"
        width="20"
        height="14"
        rx="3"
        fill="var(--surface-2)"
        stroke="var(--text)"
        strokeWidth="1.4"
      />

      {/* デファレンシャル */}
      <circle
        cx="326"
        cy="82"
        r="14"
        fill="var(--surface-2)"
        stroke="var(--green)"
        strokeWidth="1.8"
      />
      <circle cx="326" cy="82" r="4" fill="var(--green)" />
      <line x1="326" y1="96" x2="326" y2="128" stroke="var(--green)" strokeWidth="1" />
      <text x="326" y="140" textAnchor="middle" fontSize="10" fill="var(--green)">
        デフ
      </text>

      {/* ボトム側ラベル */}
      <text x="76" y="192" textAnchor="middle" fontSize="11" fill="var(--text)">
        トランスミッション
      </text>
      <line x1="76" y1="180" x2="76" y2="168" stroke="var(--text-3)" strokeWidth="1" />

      <text x="212" y="192" textAnchor="middle" fontSize="11" fill="var(--text)">
        プロペラ・シャフト
      </text>
      <line x1="196" y1="180" x2="196" y2="88" stroke="var(--text-3)" strokeWidth="1" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 3. トルク・コンバータ・遊星歯車・CVT                               */
/* ------------------------------------------------------------------ */

export function AtDiagram() {
  const titleId = 'drive-at-title';

  const planets: [number, number][] = [
    [268, 51],
    [243, 105],
    [293, 105],
  ];

  return (
    <svg
      viewBox="0 0 360 256"
      width="100%"
      role="img"
      aria-labelledby={titleId}
      fontFamily={JP_FONT}
    >
      <title id={titleId}>
        トルク・コンバータ（ポンプ・タービン・ステータ）、遊星歯車機構、ベルト式CVTの模式図
      </title>

      {/* トルク・コンバータ */}
      <text x="86" y="20" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--text)">
        トルク・コンバータ
      </text>
      <circle
        cx="86"
        cy="82"
        r="48"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="2"
      />
      <circle
        cx="86"
        cy="82"
        r="36"
        fill="none"
        stroke="var(--cyan)"
        strokeWidth="2"
      />
      <circle
        cx="86"
        cy="82"
        r="12"
        fill="var(--surface-2)"
        stroke="var(--green)"
        strokeWidth="2"
      />
      <circle cx="86" cy="82" r="4" fill="var(--text-3)" />
      <path
        d="M86,26 L81,34 L91,34 Z"
        fill="var(--amber)"
      />

      <text x="34" y="150" textAnchor="middle" fontSize="10" fill="var(--amber)">
        ポンプ
      </text>
      <line x1="48" y1="146" x2="58" y2="126" stroke="var(--amber)" strokeWidth="1" />

      <text x="96" y="150" textAnchor="middle" fontSize="10" fill="var(--cyan)">
        タービン
      </text>
      <line x1="92" y1="139" x2="88" y2="120" stroke="var(--cyan)" strokeWidth="1" />

      <text x="150" y="150" textAnchor="middle" fontSize="10" fill="var(--green)">
        ステータ
      </text>
      <line x1="132" y1="142" x2="100" y2="92" stroke="var(--green)" strokeWidth="1" />

      <text x="86" y="166" textAnchor="middle" fontSize="9" fill="var(--text-2)">
        ATF（油）で動力を伝える
      </text>
      <text x="86" y="180" textAnchor="middle" fontSize="9" fill="var(--text-3)">
        ロックアップ・クラッチ内蔵
      </text>

      {/* 遊星歯車機構 */}
      <text x="270" y="20" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--text)">
        遊星歯車機構
      </text>
      <circle
        cx="268"
        cy="80"
        r="44"
        fill="none"
        stroke="var(--text-2)"
        strokeWidth="2"
      />
      <circle
        cx="268"
        cy="80"
        r="39"
        fill="none"
        stroke="var(--text-3)"
        strokeWidth="1"
      />
      <circle
        cx="268"
        cy="80"
        r="13"
        fill="var(--surface-2)"
        stroke="var(--amber)"
        strokeWidth="2"
      />
      <circle cx="268" cy="80" r="4" fill="var(--text-3)" />
      {planets.map(([px, py], i) => (
        <circle
          key={i}
          cx={px}
          cy={py}
          r="9"
          fill="var(--surface-2)"
          stroke="var(--cyan)"
          strokeWidth="1.8"
        />
      ))}
      <text x="268" y="142" textAnchor="middle" fontSize="8.5" fill="var(--text-2)">
        リングギヤ・サンギヤ・プラネタリ
      </text>

      {/* ベルト式CVT */}
      <text x="14" y="190" fontSize="10" fontWeight="700" fill="var(--text)">
        ベルト式CVT
      </text>
      <text x="190" y="190" textAnchor="middle" fontSize="9" fill="var(--text-2)">
        溝幅を変えて半径を連続変化
      </text>
      <circle
        cx="88"
        cy="216"
        r="16"
        fill="none"
        stroke="var(--cyan)"
        strokeWidth="2"
      />
      <circle cx="88" cy="216" r="3" fill="var(--text-3)" />
      <circle
        cx="272"
        cy="216"
        r="22"
        fill="none"
        stroke="var(--cyan)"
        strokeWidth="2"
      />
      <circle cx="272" cy="216" r="3" fill="var(--text-3)" />
      <line x1="88" y1="200" x2="272" y2="194" stroke="var(--amber)" strokeWidth="2.5" />
      <line x1="88" y1="232" x2="272" y2="238" stroke="var(--amber)" strokeWidth="2.5" />

      <text x="88" y="250" textAnchor="middle" fontSize="9.5" fill="var(--cyan)">
        プライマリ・プーリ
      </text>
      <text x="180" y="250" textAnchor="middle" fontSize="9.5" fill="var(--amber)">
        ベルト／チェーン
      </text>
      <text x="276" y="250" textAnchor="middle" fontSize="9.5" fill="var(--cyan)">
        セカンダリ・プーリ
      </text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 4. デファレンシャルと駆動方式                                      */
/* ------------------------------------------------------------------ */

type DriveLayout = {
  label: string;
  sub: string;
  front: boolean;
  rear: boolean;
  engine: 'front' | 'rear';
};

const LAYOUTS: DriveLayout[] = [
  { label: 'FF', sub: '前輪駆動', front: true, rear: false, engine: 'front' },
  { label: 'FR', sub: '後輪駆動', front: false, rear: true, engine: 'front' },
  { label: 'RR', sub: '後輪駆動', front: false, rear: true, engine: 'rear' },
  { label: '4WD', sub: '四輪駆動', front: true, rear: true, engine: 'front' },
];

export function DiffDiagram() {
  const titleId = 'drive-diff-title';
  return (
    <svg
      viewBox="0 0 360 248"
      width="100%"
      role="img"
      aria-labelledby={titleId}
      fontFamily={JP_FONT}
    >
      <title id={titleId}>
        ファイナル・ギヤとデファレンシャルの模式図、FF・FR・RR・4WDの駆動輪
      </title>

      {/* 上部ラベル */}
      <text x="50" y="18" textAnchor="middle" fontSize="10" fill="var(--text)">
        リング・ギヤ
      </text>
      <line x1="66" y1="22" x2="78" y2="38" stroke="var(--text-3)" strokeWidth="1" />

      <text x="138" y="18" textAnchor="middle" fontSize="9" fill="var(--text-2)">
        LSD：回転差を制限
      </text>

      <text x="256" y="18" textAnchor="middle" fontSize="10" fill="var(--amber)">
        ドライブ・ピニオン
      </text>
      <line x1="208" y1="23" x2="170" y2="72" stroke="var(--amber)" strokeWidth="1" />

      {/* リング・ギヤ */}
      <circle
        cx="105"
        cy="80"
        r="46"
        fill="none"
        stroke="var(--text)"
        strokeWidth="2"
      />
      <circle
        cx="105"
        cy="80"
        r="40"
        fill="none"
        stroke="var(--border)"
        strokeWidth="1"
        strokeDasharray="3 3"
      />

      {/* ドライブ・ピニオン */}
      <circle
        cx="164"
        cy="80"
        r="13"
        fill="var(--surface-2)"
        stroke="var(--amber)"
        strokeWidth="2"
      />
      <circle cx="164" cy="80" r="4" fill="var(--amber)" />

      {/* アクスルシャフト */}
      <line x1="30" y1="80" x2="180" y2="80" stroke="var(--text-3)" strokeWidth="3" />

      {/* キャリヤとピニオンギヤ */}
      <line x1="105" y1="50" x2="105" y2="110" stroke="var(--text-2)" strokeWidth="2" />
      <circle
        cx="105"
        cy="52"
        r="9"
        fill="var(--surface-2)"
        stroke="var(--amber)"
        strokeWidth="1.6"
      />
      <circle
        cx="105"
        cy="108"
        r="9"
        fill="var(--surface-2)"
        stroke="var(--amber)"
        strokeWidth="1.6"
      />

      {/* サイドギヤ */}
      <circle
        cx="72"
        cy="80"
        r="9"
        fill="var(--surface-2)"
        stroke="var(--cyan)"
        strokeWidth="1.6"
      />
      <circle
        cx="138"
        cy="80"
        r="9"
        fill="var(--surface-2)"
        stroke="var(--cyan)"
        strokeWidth="1.6"
      />

      <text x="152" y="116" textAnchor="middle" fontSize="9" fill="var(--text-2)">
        ピニオン・ギヤ／サイド・ギヤ
      </text>

      <text x="292" y="136" textAnchor="middle" fontSize="8.5" fill="var(--text-3)">
        デフ・オイル：量と漏れを点検
      </text>

      {/* 駆動方式（上面図） */}
      {LAYOUTS.map((layout, i) => {
        const cx = 47 + i * 88;
        const top = 142;
        const wheelFill = (driven: boolean) =>
          driven ? 'var(--amber)' : 'var(--surface)';
        const wheelStroke = (driven: boolean) =>
          driven ? 'var(--amber)' : 'var(--text-3)';
        return (
          <g key={layout.label}>
            <rect
              x={cx - 42}
              y={top}
              width="84"
              height="78"
              rx="8"
              fill="var(--surface-2)"
              stroke="var(--border)"
              strokeWidth="1"
            />
            {/* 車体（上面図・前が上） */}
            <rect
              x={cx - 16}
              y={top + 12}
              width="32"
              height="44"
              rx="7"
              fill="var(--surface)"
              stroke="var(--text-2)"
              strokeWidth="1.4"
            />
            {/* エンジン位置 */}
            <rect
              x={cx - 6}
              y={layout.engine === 'front' ? top + 15 : top + 49}
              width="12"
              height="7"
              rx="2"
              fill="var(--text-3)"
            />
            {/* 前輪 */}
            <rect
              x={cx - 21}
              y={top + 16}
              width="6"
              height="12"
              rx="2"
              fill={wheelFill(layout.front)}
              stroke={wheelStroke(layout.front)}
              strokeWidth="1.4"
            />
            <rect
              x={cx + 15}
              y={top + 16}
              width="6"
              height="12"
              rx="2"
              fill={wheelFill(layout.front)}
              stroke={wheelStroke(layout.front)}
              strokeWidth="1.4"
            />
            {/* 後輪 */}
            <rect
              x={cx - 21}
              y={top + 40}
              width="6"
              height="12"
              rx="2"
              fill={wheelFill(layout.rear)}
              stroke={wheelStroke(layout.rear)}
              strokeWidth="1.4"
            />
            <rect
              x={cx + 15}
              y={top + 40}
              width="6"
              height="12"
              rx="2"
              fill={wheelFill(layout.rear)}
              stroke={wheelStroke(layout.rear)}
              strokeWidth="1.4"
            />
            <text
              x={cx}
              y={top + 90}
              textAnchor="middle"
              fontSize="11"
              fontWeight="700"
              fill="var(--text)"
            >
              {layout.label}
            </text>
            <text
              x={cx}
              y={top + 101}
              textAnchor="middle"
              fontSize="8.5"
              fill="var(--text-2)"
            >
              {layout.sub}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
