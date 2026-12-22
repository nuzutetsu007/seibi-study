/**
 * 发动机章节手写 SVG 图示（全部使用设计 token CSS 变量，无外链资源）。
 * key 与 src/data/chapters/engine.ts 中各单元的 diagram 字段一致。
 */

const JP_FONT = 'var(--font-sans, sans-serif)';

/* ------------------------------------------------------------------ */
/* 1. 4サイクル・エンジンの4行程                                       */
/* ------------------------------------------------------------------ */

type StrokeKind = 'intake' | 'compression' | 'power' | 'exhaust';

const STROKES: { kind: StrokeKind; title: string; state: string }[] = [
  { kind: 'intake', title: '吸気', state: '吸弁開・排弁閉' },
  { kind: 'compression', title: '圧縮', state: '両弁閉' },
  { kind: 'power', title: '膨張', state: '両弁閉' },
  { kind: 'exhaust', title: '排気', state: '吸弁閉・排弁開' },
];

function FourStrokeDiagram() {
  const titleId = 'diagram-engine-four-stroke-title';
  return (
    <svg
      viewBox="0 0 360 240"
      width="100%"
      role="img"
      aria-labelledby={titleId}
      fontFamily={JP_FONT}
    >
      <title id={titleId}>4サイクル・エンジンの4つの行程（吸気・圧縮・膨張・排気）</title>
      <defs>
        <marker
          id="efs-amber"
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
          id="efs-cyan"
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

      {STROKES.map(({ kind, title, state }, index) => {
        const x0 = 6 + index * 88;
        const cx = 42;
        const isDown = kind === 'intake' || kind === 'power';
        const pistonY = isDown ? 100 : 68;
        const pistonBottom = pistonY + 14;
        const crankPinY = isDown ? 185 : 159;
        const intakeOpen = kind === 'intake';
        const exhaustOpen = kind === 'exhaust';
        const valveHeadY = (open: boolean) => (open ? 58 : 53);
        const stemTop = 40;

        return (
          <g key={kind} transform={`translate(${x0},0)`}>
            <rect
              x="0"
              y="4"
              width="84"
              height="190"
              rx="8"
              fill="var(--surface-2)"
              stroke="var(--border)"
              strokeWidth="1"
            />
            <text
              x={cx}
              y="20"
              textAnchor="middle"
              fontSize="13"
              fontWeight="700"
              fill={kind === 'power' ? 'var(--amber)' : 'var(--text)'}
            >
              {title}
            </text>
            <text x={cx} y="34" textAnchor="middle" fontSize="10" fill="var(--text-2)">
              {state}
            </text>

            {/* シリンダ */}
            <rect
              x={cx - 19}
              y="54"
              width="38"
              height="92"
              fill="var(--surface)"
              stroke="var(--text-3)"
              strokeWidth="1.5"
            />

            {/* 吸気弁（左） */}
            {intakeOpen && (
              <path
                d={`M12,40 L26,50 L32,60`}
                fill="none"
                stroke="var(--amber)"
                strokeWidth="1.6"
                markerEnd="url(#efs-amber)"
              />
            )}
            <line
              x1={cx - 10}
              y1={stemTop}
              x2={cx - 10}
              y2={valveHeadY(intakeOpen)}
              stroke={intakeOpen ? 'var(--amber)' : 'var(--text-3)'}
              strokeWidth="2"
            />
            <rect
              x={cx - 14}
              y={intakeOpen ? 58 : 52}
              width="8"
              height="3"
              rx="1"
              fill={intakeOpen ? 'var(--amber)' : 'var(--text-3)'}
            />

            {/* 排気弁（右） */}
            <line
              x1={cx + 10}
              y1={stemTop}
              x2={cx + 10}
              y2={valveHeadY(exhaustOpen)}
              stroke={exhaustOpen ? 'var(--amber)' : 'var(--text-3)'}
              strokeWidth="2"
            />
            <rect
              x={cx + 6}
              y={exhaustOpen ? 58 : 52}
              width="8"
              height="3"
              rx="1"
              fill={exhaustOpen ? 'var(--amber)' : 'var(--text-3)'}
            />
            {exhaustOpen && (
              <path
                d={`M52,60 L58,50 L72,40`}
                fill="none"
                stroke="var(--amber)"
                strokeWidth="1.6"
                markerEnd="url(#efs-amber)"
              />
            )}

            {/* スパーク・プラグ */}
            <rect
              x={cx - 2.5}
              y="42"
              width="5"
              height="9"
              rx="1"
              fill="var(--surface-3)"
              stroke="var(--text-3)"
              strokeWidth="1"
            />
            <line x1={cx} y1="51" x2={cx} y2="55" stroke="var(--text-3)" strokeWidth="1.2" />

            {/* 行程ごとの室内のようす */}
            {kind === 'intake' && (
              <path
                d="M32,63 L32,82"
                fill="none"
                stroke="var(--amber)"
                strokeWidth="1.6"
                markerEnd="url(#efs-amber)"
              />
            )}
            {kind === 'compression' && (
              <g fill="var(--amber)">
                <circle cx="33" cy="61" r="1.4" />
                <circle cx="40" cy="59" r="1.4" />
                <circle cx="48" cy="62" r="1.4" />
                <circle cx="36" cy="65" r="1.4" />
                <circle cx="45" cy="66" r="1.4" />
                <circle cx="52" cy="65" r="1.4" />
              </g>
            )}
            {kind === 'power' && (
              <path
                d="M42,60 L46,68 L53,66 L48,75 L42,84 L36,74 L29,71 L36,67 Z"
                fill="var(--amber-soft)"
                stroke="var(--amber)"
                strokeWidth="1.4"
              />
            )}
            {kind === 'exhaust' && (
              <>
                <path
                  d="M52,84 L52,65"
                  fill="none"
                  stroke="var(--amber)"
                  strokeWidth="1.6"
                  markerEnd="url(#efs-amber)"
                />
                <g fill="var(--text-3)">
                  <circle cx="33" cy="62" r="1.4" />
                  <circle cx="41" cy="61" r="1.4" />
                  <circle cx="46" cy="65" r="1.4" />
                  <circle cx="37" cy="67" r="1.4" />
                </g>
              </>
            )}

            {/* ピストン */}
            <rect
              x={cx - 16}
              y={pistonY}
              width="32"
              height="14"
              rx="2"
              fill="var(--surface-3)"
              stroke="var(--text)"
              strokeWidth="1.3"
            />
            <line
              x1={cx - 15}
              y1={pistonY + 4}
              x2={cx + 15}
              y2={pistonY + 4}
              stroke="var(--text-2)"
              strokeWidth="1"
            />
            <line
              x1={cx - 15}
              y1={pistonY + 7}
              x2={cx + 15}
              y2={pistonY + 7}
              stroke="var(--text-2)"
              strokeWidth="1"
            />

            {/* ピストンの動き（シアン） */}
            {isDown ? (
              <path
                d="M14,70 L14,94"
                fill="none"
                stroke="var(--cyan)"
                strokeWidth="1.8"
                markerEnd="url(#efs-cyan)"
              />
            ) : (
              <path
                d="M14,96 L14,72"
                fill="none"
                stroke="var(--cyan)"
                strokeWidth="1.8"
                markerEnd="url(#efs-cyan)"
              />
            )}

            {/* コンロッドとクランクシャフト */}
            <line
              x1={cx}
              y1={pistonBottom}
              x2={cx}
              y2={crankPinY}
              stroke="var(--text)"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <circle
              cx={cx}
              cy="172"
              r="13"
              fill="none"
              stroke="var(--text-2)"
              strokeWidth="1.5"
            />
            <circle cx={cx} cy={crankPinY} r="3" fill="var(--amber)" />
          </g>
        );
      })}

      <text x="8" y="210" fontSize="10" fill="var(--text-2)">
        オレンジ＝弁開・ガス流れ／シアン＝ピストン運動
      </text>
      <text x="8" y="228" fontSize="11" fill="var(--text)">
        4つの行程でクランクシャフトは2回転（1サイクル）
      </text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 2. エンジン本体の構造                                               */
/* ------------------------------------------------------------------ */

function EngineStructureDiagram() {
  const titleId = 'diagram-engine-structure-title';
  return (
    <svg
      viewBox="0 0 360 242"
      width="100%"
      role="img"
      aria-labelledby={titleId}
      fontFamily={JP_FONT}
    >
      <title id={titleId}>
        エンジン本体の断面（シリンダ・ヘッド、バルブ、スパーク・プラグ、シリンダ、ピストン、コンロッド、クランクシャフト）
      </title>

      {/* シリンダ・ヘッド */}
      <rect
        x="90"
        y="24"
        width="120"
        height="34"
        rx="4"
        fill="var(--surface-2)"
        stroke="var(--text-2)"
        strokeWidth="1.5"
      />
      {/* シリンダ・ブロック */}
      <rect
        x="90"
        y="58"
        width="120"
        height="108"
        rx="3"
        fill="var(--surface-2)"
        stroke="var(--text-2)"
        strokeWidth="1.5"
      />
      {/* シリンダ（ボア） */}
      <rect
        x="120"
        y="58"
        width="60"
        height="100"
        fill="var(--surface)"
        stroke="var(--border)"
        strokeWidth="1.5"
      />
      {/* 燃焼室 */}
      <rect x="121" y="59" width="58" height="27" fill="var(--amber-soft)" />

      {/* バルブ */}
      <line x1="134" y1="26" x2="134" y2="54" stroke="var(--text)" strokeWidth="2" />
      <rect x="129" y="53" width="10" height="3.5" rx="1" fill="var(--text-2)" />
      <line x1="166" y1="26" x2="166" y2="54" stroke="var(--text)" strokeWidth="2" />
      <rect x="161" y="53" width="10" height="3.5" rx="1" fill="var(--text-2)" />

      {/* スパーク・プラグ */}
      <rect
        x="146"
        y="14"
        width="8"
        height="14"
        rx="2"
        fill="var(--surface-3)"
        stroke="var(--cyan)"
        strokeWidth="1.2"
      />
      <line x1="150" y1="28" x2="150" y2="53" stroke="var(--cyan)" strokeWidth="1.4" />
      <rect x="148.5" y="51" width="3" height="4" fill="var(--cyan)" />

      {/* ピストン */}
      <rect
        x="122"
        y="86"
        width="56"
        height="24"
        rx="2"
        fill="var(--surface-3)"
        stroke="var(--text)"
        strokeWidth="1.3"
      />
      <line x1="122" y1="91" x2="178" y2="91" stroke="var(--cyan)" strokeWidth="1.4" />
      <line x1="122" y1="95" x2="178" y2="95" stroke="var(--cyan)" strokeWidth="1.4" />
      <line x1="122" y1="99" x2="178" y2="99" stroke="var(--cyan)" strokeWidth="1.4" />
      <circle cx="150" cy="104" r="2.5" fill="var(--text-2)" />

      {/* フライホイールとシャフト */}
      <rect
        x="98"
        y="174"
        width="14"
        height="36"
        rx="3"
        fill="var(--surface-2)"
        stroke="var(--text-2)"
        strokeWidth="1.4"
      />
      <line x1="102" y1="179" x2="102" y2="205" stroke="var(--border)" strokeWidth="1.2" />
      <line x1="106" y1="179" x2="106" y2="205" stroke="var(--border)" strokeWidth="1.2" />
      <line x1="110" y1="179" x2="110" y2="205" stroke="var(--border)" strokeWidth="1.2" />
      <line x1="112" y1="192" x2="130" y2="192" stroke="var(--text-2)" strokeWidth="3" />

      {/* クランクシャフト */}
      <circle
        cx="150"
        cy="192"
        r="20"
        fill="var(--surface-2)"
        stroke="var(--text-2)"
        strokeWidth="1.5"
      />
      <circle cx="150" cy="192" r="13" fill="none" stroke="var(--border)" strokeWidth="1.2" />
      {/* コンロッド */}
      <line
        x1="150"
        y1="110"
        x2="164"
        y2="178"
        stroke="var(--text)"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <circle cx="164" cy="178" r="4" fill="var(--amber)" />
      <circle cx="150" cy="192" r="3" fill="var(--text-2)" />

      {/* 左ラベル */}
      <g fontSize="10.5" fill="var(--text-2)" textAnchor="end">
        <text x="84" y="30">
          シリンダ・ヘッド
        </text>
        <line x1="84" y1="28" x2="92" y2="30" stroke="var(--text-3)" strokeWidth="1" />

        <text x="114" y="74">
          燃焼室
        </text>
        <line x1="114" y1="70" x2="126" y2="70" stroke="var(--text-3)" strokeWidth="1" />

        <text x="116" y="92">
          ピストン・リング
        </text>
        <line x1="116" y1="88" x2="122" y2="90" stroke="var(--text-3)" strokeWidth="1" />

        <text x="104" y="122">
          シリンダ
        </text>
        <line x1="104" y1="118" x2="119" y2="118" stroke="var(--text-3)" strokeWidth="1" />

        <text x="96" y="204">
          フライホイール
        </text>
        <line x1="96" y1="200" x2="102" y2="197" stroke="var(--text-3)" strokeWidth="1" />
      </g>

      {/* 右ラベル */}
      <g fontSize="11" fill="var(--text-2)" textAnchor="start">
        <text x="222" y="22">
          スパーク・プラグ
        </text>
        <polyline
          points="222,22 214,18 158,18 154,24"
          fill="none"
          stroke="var(--text-3)"
          strokeWidth="1"
        />

        <text x="224" y="46">
          バルブ
        </text>
        <line x1="222" y1="42" x2="170" y2="42" stroke="var(--text-3)" strokeWidth="1" />

        <text x="224" y="106">
          ピストン
        </text>
        <line x1="222" y1="102" x2="180" y2="100" stroke="var(--text-3)" strokeWidth="1" />

        <text x="224" y="154">
          コンロッド
        </text>
        <line x1="222" y1="150" x2="160" y2="147" stroke="var(--text-3)" strokeWidth="1" />
      </g>

      {/* 下ラベル */}
      <text x="150" y="232" textAnchor="middle" fontSize="11.5" fill="var(--text)">
        クランクシャフト
      </text>
      <line x1="196" y1="226" x2="170" y2="206" stroke="var(--text-3)" strokeWidth="1" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 3. 潤滑装置の経路                                                   */
/* ------------------------------------------------------------------ */

function LubricationDiagram() {
  const titleId = 'diagram-engine-lubrication-title';
  return (
    <svg
      viewBox="0 0 360 240"
      width="100%"
      role="img"
      aria-labelledby={titleId}
      fontFamily={JP_FONT}
    >
      <title id={titleId}>
        潤滑装置のオイルの流れ（オイル・パン → オイル・ポンプ → オイル・フィルタ → 潤滑部）
      </title>
      <defs>
        <marker
          id="el-amber"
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
          id="el-gray"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M0,0 L10,5 L0,10 Z" fill="var(--text-3)" />
        </marker>
      </defs>

      <text x="8" y="14" fontSize="10" fill="var(--text-3)">
        油圧警告灯：オイルの圧力が下がりすぎると点灯
      </text>

      {/* 各潤滑部 */}
      <rect
        x="66"
        y="24"
        width="228"
        height="58"
        rx="8"
        fill="var(--surface-2)"
        stroke="var(--border)"
        strokeWidth="1.2"
      />
      <text
        x="180"
        y="47"
        textAnchor="middle"
        fontSize="13"
        fontWeight="700"
        fill="var(--cyan)"
      >
        各潤滑部
      </text>
      <text x="180" y="65" textAnchor="middle" fontSize="10" fill="var(--text-2)">
        軸受・ピストン・シリンダ壁・バルブ機構
      </text>

      {/* オイル・ポンプ */}
      <circle
        cx="78"
        cy="128"
        r="16"
        fill="var(--surface-2)"
        stroke="var(--text-2)"
        strokeWidth="1.5"
      />
      <circle cx="78" cy="128" r="5" fill="none" stroke="var(--text-2)" strokeWidth="1.2" />
      <g stroke="var(--text-2)" strokeWidth="1.3">
        <line x1="78" y1="122" x2="78" y2="117" />
        <line x1="84" y1="128" x2="89" y2="128" />
        <line x1="78" y1="134" x2="78" y2="139" />
        <line x1="72" y1="128" x2="67" y2="128" />
      </g>

      {/* オイル・フィルタ */}
      <circle
        cx="172"
        cy="128"
        r="16"
        fill="var(--surface-2)"
        stroke="var(--text-2)"
        strokeWidth="1.5"
      />
      <rect
        x="164"
        y="118"
        width="16"
        height="20"
        rx="2"
        fill="var(--surface-3)"
        stroke="var(--cyan)"
        strokeWidth="1.2"
      />
      <g stroke="var(--cyan)" strokeWidth="1">
        <line x1="168" y1="121" x2="168" y2="135" />
        <line x1="172" y1="121" x2="172" y2="135" />
        <line x1="176" y1="121" x2="176" y2="135" />
      </g>

      {/* オイル・クーラ */}
      <circle
        cx="268"
        cy="128"
        r="16"
        fill="var(--surface-2)"
        stroke="var(--text-2)"
        strokeWidth="1.5"
      />
      <g fill="none" stroke="var(--cyan)" strokeWidth="1.3">
        <path d="M263,122 q2.5,-2.5 5,0 t5,0" />
        <path d="M263,128 q2.5,-2.5 5,0 t5,0" />
        <path d="M263,134 q2.5,-2.5 5,0 t5,0" />
      </g>

      <g fontSize="10.5" fill="var(--text-2)" textAnchor="middle">
        <text x="78" y="162">
          オイル・ポンプ
        </text>
        <text x="172" y="162">
          オイル・フィルタ
        </text>
        <text x="268" y="162">
          オイル・クーラ
        </text>
      </g>

      {/* オイル・パン */}
      <path
        d="M52,184 H308 L296,214 Q295,218 290,218 H70 Q65,218 64,214 Z"
        fill="var(--surface-2)"
        stroke="var(--text-2)"
        strokeWidth="1.5"
      />
      <path
        d="M64,196 H296 L291,212 Q290,216 286,216 H74 Q70,216 69,212 Z"
        fill="var(--amber-soft)"
      />
      <text x="180" y="209" textAnchor="middle" fontSize="12" fill="var(--text)">
        オイル・パン
      </text>

      {/* 流れ：オイル・パン → ポンプ */}
      <path
        d="M78,183 L78,148"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="2"
        markerEnd="url(#el-amber)"
      />
      {/* ポンプ → フィルタ */}
      <path
        d="M94,128 L152,128"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="2"
        markerEnd="url(#el-amber)"
      />
      {/* フィルタ → クーラ */}
      <path
        d="M188,128 L248,128"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="2"
        markerEnd="url(#el-amber)"
      />
      {/* クーラ → 各潤滑部 */}
      <path
        d="M268,112 L268,86"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="2"
        markerEnd="url(#el-amber)"
      />
      <text x="275" y="104" fontSize="10" fill="var(--amber)">
        圧送
      </text>
      {/* 戻り油 */}
      <path
        d="M66,72 H34 V196 H55"
        fill="none"
        stroke="var(--text-3)"
        strokeWidth="1.5"
        strokeDasharray="4 3"
        markerEnd="url(#el-gray)"
      />
      <text x="38" y="182" fontSize="10" fill="var(--text-3)">
        戻り油
      </text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 4. 冷却装置の回路                                                   */
/* ------------------------------------------------------------------ */

function CoolingDiagram() {
  const titleId = 'diagram-engine-cooling-title';
  return (
    <svg
      viewBox="0 0 360 250"
      width="100%"
      role="img"
      aria-labelledby={titleId}
      fontFamily={JP_FONT}
    >
      <title id={titleId}>
        冷却装置の回路（ウォータ・ジャケット → サーモスタット → ラジエータ → ウォータ・ポンプ）
      </title>
      <defs>
        <marker
          id="ec-amber"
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

      {/* エンジン（ウォータ・ジャケット） */}
      <rect
        x="18"
        y="64"
        width="124"
        height="94"
        rx="6"
        fill="var(--cyan-soft)"
        stroke="var(--text-2)"
        strokeWidth="1.5"
      />
      <rect
        x="42"
        y="82"
        width="24"
        height="58"
        rx="3"
        fill="var(--surface)"
        stroke="var(--border)"
        strokeWidth="1.2"
      />
      <rect
        x="94"
        y="82"
        width="24"
        height="58"
        rx="3"
        fill="var(--surface)"
        stroke="var(--border)"
        strokeWidth="1.2"
      />
      <text x="62" y="36" textAnchor="middle" fontSize="12" fill="var(--text)">
        エンジン
      </text>
      <line x1="62" y1="40" x2="62" y2="60" stroke="var(--text-3)" strokeWidth="1" />
      <text x="80" y="182" textAnchor="middle" fontSize="10.5" fill="var(--cyan)">
        ウォータ・ジャケット
      </text>
      <line x1="80" y1="173" x2="80" y2="161" stroke="var(--cyan)" strokeWidth="1" />

      {/* サーモスタット */}
      <text x="172" y="42" textAnchor="middle" fontSize="11" fill="var(--text-2)">
        サーモスタット
      </text>
      <circle
        cx="172"
        cy="74"
        r="13"
        fill="var(--surface-2)"
        stroke="var(--amber)"
        strokeWidth="1.8"
      />
      <g stroke="var(--amber)" strokeWidth="1.8">
        <line x1="168" y1="68" x2="168" y2="80" />
        <line x1="175" y1="68" x2="175" y2="80" />
      </g>
      <text x="172" y="100" textAnchor="middle" fontSize="10" fill="var(--red)">
        低温：閉
      </text>
      <text x="172" y="114" textAnchor="middle" fontSize="10" fill="var(--text-2)">
        高温で開
      </text>

      {/* ラジエータ */}
      <rect
        x="232"
        y="64"
        width="76"
        height="94"
        rx="5"
        fill="var(--surface-2)"
        stroke="var(--text-2)"
        strokeWidth="1.5"
      />
      <line x1="234" y1="76" x2="306" y2="76" stroke="var(--border)" strokeWidth="1.2" />
      <line x1="234" y1="146" x2="306" y2="146" stroke="var(--border)" strokeWidth="1.2" />
      <g stroke="var(--border)" strokeWidth="1.2">
        <line x1="244" y1="82" x2="244" y2="140" />
        <line x1="252" y1="82" x2="252" y2="140" />
        <line x1="260" y1="82" x2="260" y2="140" />
        <line x1="268" y1="82" x2="268" y2="140" />
        <line x1="276" y1="82" x2="276" y2="140" />
        <line x1="284" y1="82" x2="284" y2="140" />
        <line x1="292" y1="82" x2="292" y2="140" />
      </g>
      <text x="270" y="178" textAnchor="middle" fontSize="11" fill="var(--text)">
        ラジエータ
      </text>

      {/* ラジエータ・キャップ */}
      <rect
        x="282"
        y="48"
        width="26"
        height="14"
        rx="3"
        fill="var(--amber-soft)"
        stroke="var(--amber)"
        strokeWidth="1.5"
      />
      <line x1="295" y1="62" x2="295" y2="64" stroke="var(--amber)" strokeWidth="1.5" />
      <text x="358" y="24" textAnchor="end" fontSize="10.5" fill="var(--text-2)">
        ラジエータ・キャップ
      </text>
      <polyline
        points="306,28 298,48"
        fill="none"
        stroke="var(--text-3)"
        strokeWidth="1"
      />

      {/* 電動ファン */}
      <circle
        cx="330"
        cy="112"
        r="12"
        fill="var(--surface-2)"
        stroke="var(--text-2)"
        strokeWidth="1.3"
      />
      <g stroke="var(--text-2)" strokeWidth="2" strokeLinecap="round">
        <line x1="322" y1="104" x2="338" y2="120" />
        <line x1="338" y1="104" x2="322" y2="120" />
        <line x1="330" y1="101" x2="330" y2="123" />
      </g>
      <circle cx="330" cy="112" r="3" fill="var(--text-2)" />
      <text x="326" y="196" textAnchor="middle" fontSize="10.5" fill="var(--text-2)">
        電動ファン
      </text>
      <line x1="330" y1="126" x2="330" y2="184" stroke="var(--text-3)" strokeWidth="1" />

      {/* ウォータ・ポンプ */}
      <circle
        cx="176"
        cy="202"
        r="15"
        fill="var(--surface-2)"
        stroke="var(--text-2)"
        strokeWidth="1.5"
      />
      <circle cx="176" cy="202" r="4" fill="none" stroke="var(--text-2)" strokeWidth="1.2" />
      <g stroke="var(--text-2)" strokeWidth="1.3">
        <line x1="170" y1="196" x2="166" y2="192" />
        <line x1="182" y1="196" x2="186" y2="192" />
        <line x1="170" y1="208" x2="166" y2="212" />
        <line x1="182" y1="208" x2="186" y2="212" />
      </g>
      <text x="176" y="240" textAnchor="middle" fontSize="11" fill="var(--text)">
        ウォータ・ポンプ
      </text>

      {/* 冷却水の流れ */}
      <path
        d="M142,74 H155"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="2"
        markerEnd="url(#ec-amber)"
      />
      <path
        d="M185,74 H229"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="2"
        markerEnd="url(#ec-amber)"
      />
      <path
        d="M270,158 V202 H194"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="2"
        markerEnd="url(#ec-amber)"
      />
      <path
        d="M161,202 H124 V161"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="2"
        markerEnd="url(#ec-amber)"
      />
      <text x="226" y="194" textAnchor="middle" fontSize="10" fill="var(--cyan)">
        冷えた冷却水
      </text>

      {/* 低温時の注意 */}
      <text x="6" y="222" fontSize="10.5" fill="var(--text-2)">
        水温が低いとき
      </text>
      <text x="6" y="238" fontSize="10.5" fill="var(--amber)">
        サーモスタット：閉
      </text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 5. 吸気・排気の流れ                                                 */
/* ------------------------------------------------------------------ */

function IntakeExhaustDiagram() {
  const titleId = 'diagram-engine-intake-exhaust-title';
  return (
    <svg
      viewBox="0 0 360 220"
      width="100%"
      role="img"
      aria-labelledby={titleId}
      fontFamily={JP_FONT}
    >
      <title id={titleId}>
        吸気・排気の流れ（エア・クリーナ → スロットル・バルブ → 燃焼室 → 排気管 → マフラ）
      </title>
      <defs>
        <marker
          id="ei-amber"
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

      {/* 空気の取り込み */}
      <text x="3" y="28" fontSize="10.5" fill="var(--text-2)">
        空気
      </text>
      <path
        d="M22,20 V33"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="1.8"
        markerEnd="url(#ei-amber)"
      />

      {/* エア・クリーナ */}
      <rect
        x="10"
        y="36"
        width="72"
        height="40"
        rx="6"
        fill="var(--surface-2)"
        stroke="var(--text-2)"
        strokeWidth="1.5"
      />
      <rect
        x="20"
        y="42"
        width="52"
        height="28"
        rx="2"
        fill="var(--cyan-soft)"
        stroke="var(--cyan)"
        strokeWidth="1"
      />
      <g stroke="var(--cyan)" strokeWidth="1.1">
        <line x1="30" y1="44" x2="30" y2="68" />
        <line x1="42" y1="44" x2="42" y2="68" />
        <line x1="54" y1="44" x2="54" y2="68" />
      </g>
      <text x="46" y="94" textAnchor="middle" fontSize="10.5" fill="var(--text)">
        エア・クリーナ
      </text>
      <text x="46" y="107" textAnchor="middle" fontSize="10" fill="var(--text-3)">
        （エレメント）
      </text>

      {/* スロットル・バルブ */}
      <text x="104" y="20" textAnchor="middle" fontSize="10.5" fill="var(--text)">
        スロットル・バルブ
      </text>
      <line x1="104" y1="24" x2="104" y2="44" stroke="var(--text-3)" strokeWidth="1" />
      <circle
        cx="104"
        cy="56"
        r="10"
        fill="var(--surface-2)"
        stroke="var(--text-2)"
        strokeWidth="1.4"
      />
      <line
        x1="98"
        y1="49"
        x2="110"
        y2="63"
        stroke="var(--amber)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M82,56 H91"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="1.8"
        markerEnd="url(#ei-amber)"
      />
      <path
        d="M114,56 H161"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="1.8"
        markerEnd="url(#ei-amber)"
      />
      <text x="128" y="78" textAnchor="middle" fontSize="10" fill="var(--text-2)">
        吸気
      </text>

      {/* エンジン（シリンダ・燃焼室） */}
      <text x="189" y="24" textAnchor="middle" fontSize="11" fill="var(--text-2)">
        エンジン
      </text>
      <rect
        x="144"
        y="34"
        width="90"
        height="108"
        rx="8"
        fill="var(--surface-2)"
        stroke="var(--text-2)"
        strokeWidth="1.5"
      />
      <rect
        x="160"
        y="48"
        width="58"
        height="84"
        rx="4"
        fill="var(--surface)"
        stroke="var(--border)"
        strokeWidth="1.2"
      />
      <text x="189" y="64" textAnchor="middle" fontSize="11" fill="var(--text)">
        燃焼室
      </text>
      <path
        d="M189,69 L192,76 L196,74 L193,82 L189,87 L184,81 L182,75 L186,76 Z"
        fill="var(--amber-soft)"
        stroke="var(--amber)"
        strokeWidth="1.2"
      />
      <rect
        x="166"
        y="98"
        width="46"
        height="16"
        rx="2"
        fill="var(--surface-3)"
        stroke="var(--text)"
        strokeWidth="1.3"
      />
      <line x1="167" y1="102" x2="211" y2="102" stroke="var(--text-2)" strokeWidth="1" />
      <line x1="167" y1="106" x2="211" y2="106" stroke="var(--text-2)" strokeWidth="1" />
      <line x1="189" y1="114" x2="189" y2="132" stroke="var(--text-2)" strokeWidth="3" />

      {/* 排気管 */}
      <path
        d="M218,56 H266"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="1.8"
        markerEnd="url(#ei-amber)"
      />
      <text x="252" y="44" textAnchor="middle" fontSize="10" fill="var(--text-2)">
        排気管
      </text>

      {/* マフラ */}
      <rect
        x="270"
        y="36"
        width="76"
        height="40"
        rx="8"
        fill="var(--surface-2)"
        stroke="var(--text-2)"
        strokeWidth="1.5"
      />
      <g stroke="var(--border)" strokeWidth="1.2">
        <line x1="284" y1="44" x2="284" y2="68" />
        <line x1="298" y1="44" x2="298" y2="68" />
        <line x1="312" y1="44" x2="312" y2="68" />
        <line x1="326" y1="44" x2="326" y2="68" />
      </g>
      <text x="308" y="94" textAnchor="middle" fontSize="10.5" fill="var(--text)">
        マフラ（消音器）
      </text>
      <path
        d="M346,62 H352 V93"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="1.8"
        markerEnd="url(#ei-amber)"
      />
      <text x="352" y="114" textAnchor="end" fontSize="10" fill="var(--text-2)">
        排気ガス
      </text>

      {/* 下部メモ */}
      <rect
        x="8"
        y="146"
        width="344"
        height="66"
        rx="8"
        fill="var(--surface-2)"
        stroke="var(--border-soft)"
        strokeWidth="1"
      />
      <g fontSize="10.5" fill="var(--text-2)">
        <text x="18" y="166">
          排気ガス：CO（一酸化炭素）・HC・NOx・CO2
        </text>
        <text x="18" y="184">
          CO は無色・無臭で有毒（換気に注意）
        </text>
        <text x="18" y="202">
          エレメントの目詰まり → 吸気量が減り、出力・燃費が悪化
        </text>
      </g>
    </svg>
  );
}

export {
  FourStrokeDiagram,
  EngineStructureDiagram,
  LubricationDiagram,
  CoolingDiagram,
  IntakeExhaustDiagram,
};
