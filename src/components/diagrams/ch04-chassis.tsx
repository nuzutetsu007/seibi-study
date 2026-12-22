/**
 * 底盘章节手写 SVG 图示（全部使用设计 token CSS 变量，无外链资源）。
 * key 与 src/data/chapters/modules/ch04-chassis.ts 中各单元的 diagram 字段一致。
 */

const JP_FONT = 'var(--font-sans, sans-serif)';

/* ------------------------------------------------------------------ */
/* 1. フレーム付ボデーとモノコック・ボデー                            */
/* ------------------------------------------------------------------ */

export function ChassisFrameDiagram() {
  const titleId = 'chassis-frame-title';
  return (
    <svg
      viewBox="0 0 360 220"
      width="100%"
      role="img"
      aria-labelledby={titleId}
      fontFamily={JP_FONT}
    >
      <title id={titleId}>
        フレーム付ボデー（はしご型フレーム）とモノコック・ボデーの構造
      </title>
      <defs>
        <marker
          id="chassis-frame-arrow"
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

      {/* 上：フレーム付ボデー（上から見たはしご型フレーム） */}
      <text x="14" y="18" fontSize="12" fontWeight="600" fill="var(--text)">
        フレーム付ボデー
      </text>
      <text x="14" y="32" fontSize="10" fill="var(--text-3)">
        トラック・バスなど（商用車）
      </text>

      {/* ボデーの輪郭（破線） */}
      <rect
        x="32"
        y="42"
        width="150"
        height="54"
        rx="10"
        fill="none"
        stroke="var(--green)"
        strokeWidth="1.4"
        strokeDasharray="5 4"
      />
      {/* はしご型フレーム：左右のサイドメンバ */}
      <rect
        x="44"
        y="53"
        width="126"
        height="5"
        rx="2"
        fill="var(--amber)"
        opacity="0.85"
      />
      <rect
        x="44"
        y="79"
        width="126"
        height="5"
        rx="2"
        fill="var(--amber)"
        opacity="0.85"
      />
      {/* クロスメンバ */}
      <rect x="62" y="53" width="6" height="31" fill="var(--amber)" />
      <rect x="104" y="53" width="6" height="31" fill="var(--amber)" />
      <rect x="146" y="53" width="6" height="31" fill="var(--amber)" />

      {/* ラベル */}
      <line
        x1="196"
        y1="56"
        x2="174"
        y2="56"
        stroke="var(--text-2)"
        strokeWidth="1"
        markerEnd="url(#chassis-frame-arrow)"
      />
      <text x="200" y="56" fontSize="11" fill="var(--text)">
        サイドメンバ
      </text>
      <text x="200" y="66" fontSize="10" fill="var(--text-3)">
        （左右の縦の梁）
      </text>

      <line
        x1="272"
        y1="84"
        x2="158"
        y2="78"
        stroke="var(--text-2)"
        strokeWidth="1"
        markerEnd="url(#chassis-frame-arrow)"
      />
      <text x="276" y="88" fontSize="11" fill="var(--text)">
        クロスメンバ
      </text>
      <text x="276" y="99" fontSize="10" fill="var(--text-3)">
        （横につなぐ梁）
      </text>

      <text x="130" y="69" fontSize="10" fill="var(--green)">
        ボデー
      </text>

      {/* 区切り線 */}
      <line
        x1="10"
        y1="116"
        x2="350"
        y2="116"
        stroke="var(--border)"
        strokeWidth="1"
      />

      {/* 下：モノコック・ボデー（側面から見た一体構造） */}
      <text x="14" y="134" fontSize="12" fontWeight="600" fill="var(--text)">
        モノコック・ボデー
      </text>
      <text x="14" y="148" fontSize="10" fill="var(--text-3)">
        乗用車に多い：フレームなしでボデーが骨格
      </text>

      {/* 車体シルエット */}
      <path
        d="M50,190 L50,168 Q50,160 58,160 L104,160 L126,136 Q130,132 136,132 L194,132 Q200,132 204,136 L226,160 L276,160 Q284,160 284,168 L284,190"
        fill="var(--surface-2)"
        stroke="var(--text)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* 前後ゾーンの区切り */}
      <line
        x1="108"
        y1="132"
        x2="108"
        y2="196"
        stroke="var(--text-3)"
        strokeWidth="1"
        strokeDasharray="3 3"
      />
      <line
        x1="226"
        y1="132"
        x2="226"
        y2="196"
        stroke="var(--text-3)"
        strokeWidth="1"
        strokeDasharray="3 3"
      />
      {/* 車輪 */}
      <circle
        cx="86"
        cy="190"
        r="16"
        fill="var(--surface-2)"
        stroke="var(--text)"
        strokeWidth="1.6"
      />
      <circle
        cx="248"
        cy="190"
        r="16"
        fill="var(--surface-2)"
        stroke="var(--text)"
        strokeWidth="1.6"
      />
      <circle cx="86" cy="190" r="6" fill="none" stroke="var(--text-2)" />
      <circle cx="248" cy="190" r="6" fill="none" stroke="var(--text-2)" />

      {/* ゾーン名 */}
      <text x="62" y="211" fontSize="10" fill="var(--text-2)">
        フロント
      </text>
      <text x="140" y="211" fontSize="10" fill="var(--text-2)">
        サイド
      </text>
      <text x="246" y="211" fontSize="10" fill="var(--text-2)">
        リア
      </text>

      {/* 前後の衝突吸収の注記 */}
      <path
        d="M34,150 L34,184"
        stroke="var(--amber)"
        strokeWidth="1.2"
        markerEnd="url(#chassis-frame-arrow)"
      />
      <path
        d="M300,184 L300,150"
        stroke="var(--amber)"
        strokeWidth="1.2"
        markerEnd="url(#chassis-frame-arrow)"
      />
      <text x="298" y="140" fontSize="10" fill="var(--amber)">
        衝撃を吸収
      </text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 2. サスペンション                                                  */
/* ------------------------------------------------------------------ */

export function ChassisSuspensionDiagram() {
  const titleId = 'chassis-susp-title';
  return (
    <svg
      viewBox="0 0 360 220"
      width="100%"
      role="img"
      aria-labelledby={titleId}
      fontFamily={JP_FONT}
    >
      <title id={titleId}>
        独立懸架（ストラット式）と車軸懸架（リーフ・スプリング）の構造
      </title>
      <defs>
        <marker
          id="chassis-susp-arrow"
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

      {/* 上段：独立懸架・ストラット式 */}
      <text x="12" y="17" fontSize="12" fontWeight="600" fill="var(--text)">
        独立懸架（ストラット式）
      </text>
      <text x="12" y="30" fontSize="10" fill="var(--text-3)">
        左右が別々に上下する・乗用車の前輪に多い
      </text>

      {/* 車体 */}
      <rect
        x="26"
        y="40"
        width="106"
        height="8"
        rx="3"
        fill="var(--surface-2)"
        stroke="var(--text)"
        strokeWidth="1.4"
      />
      <text x="30" y="62" fontSize="10" fill="var(--text-3)">
        車体
      </text>

      {/* ストラット：ロッド + ショック + コイル */}
      <line
        x1="72"
        y1="48"
        x2="72"
        y2="64"
        stroke="var(--text)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <line
        x1="72"
        y1="92"
        x2="72"
        y2="104"
        stroke="var(--text)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <rect
        x="64"
        y="62"
        width="16"
        height="32"
        rx="4"
        fill="var(--surface-2)"
        stroke="var(--cyan)"
        strokeWidth="1.6"
      />
      {/* コイル・スプリング */}
      <polyline
        points="56,58 88,63 56,68 88,73 56,78 88,83 56,88 88,93 56,98 88,101"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* 車輪 */}
      <circle
        cx="72"
        cy="104"
        r="17"
        fill="var(--surface-2)"
        stroke="var(--text)"
        strokeWidth="1.6"
      />
      <circle cx="72" cy="104" r="6" fill="none" stroke="var(--text-2)" />

      {/* ラベル */}
      <line
        x1="152"
        y1="66"
        x2="90"
        y2="76"
        stroke="var(--text-2)"
        strokeWidth="1"
        markerEnd="url(#chassis-susp-arrow)"
      />
      <text x="156" y="68" fontSize="11" fill="var(--amber)">
        コイル・スプリング
      </text>

      <line
        x1="152"
        y1="88"
        x2="82"
        y2="82"
        stroke="var(--text-2)"
        strokeWidth="1"
        markerEnd="url(#chassis-susp-arrow)"
      />
      <text x="156" y="90" fontSize="11" fill="var(--cyan)">
        ショック・アブソーバ
      </text>

      <text x="156" y="110" fontSize="10" fill="var(--text-2)">
        ばね＋アブソーバを一体化
      </text>
      <text x="12" y="114" fontSize="10" fill="var(--text-2)">
        車輪
      </text>

      {/* 区切り線 */}
      <line
        x1="10"
        y1="122"
        x2="350"
        y2="122"
        stroke="var(--border)"
        strokeWidth="1"
      />

      {/* 下段：車軸懸架・リーフ・スプリング */}
      <text x="12" y="139" fontSize="12" fontWeight="600" fill="var(--text)">
        車軸懸架（リーフ・スプリング）
      </text>
      <text x="12" y="152" fontSize="10" fill="var(--text-3)">
        左右が車軸でつながる・トラックの後輪などに多い
      </text>

      {/* 車体（フレーム） */}
      <rect
        x="34"
        y="160"
        width="108"
        height="7"
        rx="3"
        fill="var(--surface-2)"
        stroke="var(--text)"
        strokeWidth="1.3"
      />

      {/* リーフ・スプリング（板ばねの重ね） */}
      <path
        d="M58,180 Q88,166 118,180"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="2.2"
      />
      <path
        d="M66,184 Q88,172 110,184"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="1.8"
      />
      <path
        d="M74,188 Q88,179 102,188"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="1.5"
      />

      {/* 車軸と車輪 */}
      <line
        x1="62"
        y1="196"
        x2="130"
        y2="196"
        stroke="var(--text-2)"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle
        cx="58"
        cy="198"
        r="15"
        fill="var(--surface-2)"
        stroke="var(--text)"
        strokeWidth="1.6"
      />
      <circle
        cx="134"
        cy="198"
        r="15"
        fill="var(--surface-2)"
        stroke="var(--text)"
        strokeWidth="1.6"
      />
      <circle cx="58" cy="198" r="5" fill="none" stroke="var(--text-2)" />
      <circle cx="134" cy="198" r="5" fill="none" stroke="var(--text-2)" />

      {/* ラベル */}
      <line
        x1="176"
        y1="176"
        x2="118"
        y2="178"
        stroke="var(--text-2)"
        strokeWidth="1"
        markerEnd="url(#chassis-susp-arrow)"
      />
      <text x="180" y="179" fontSize="11" fill="var(--amber)">
        リーフ・スプリング
      </text>

      <line
        x1="176"
        y1="198"
        x2="132"
        y2="196"
        stroke="var(--text-2)"
        strokeWidth="1"
        markerEnd="url(#chassis-susp-arrow)"
      />
      <text x="180" y="201" fontSize="11" fill="var(--text)">
        車軸（左右がつながる）
      </text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 3. ホイールとタイヤ                                                */
/* ------------------------------------------------------------------ */

export function ChassisTireDiagram() {
  const titleId = 'chassis-tire-title';
  const lugs = [
    { n: '1', x: 92, y: 156 },
    { n: '2', x: 115, y: 173 },
    { n: '3', x: 106, y: 199 },
    { n: '4', x: 78, y: 199 },
    { n: '5', x: 69, y: 173 },
  ];
  return (
    <svg
      viewBox="0 0 360 220"
      width="100%"
      role="img"
      aria-labelledby={titleId}
      fontFamily={JP_FONT}
    >
      <title id={titleId}>
        タイヤの断面構造とホイール・ナットの星形締付順
      </title>
      <defs>
        <marker
          id="chassis-tire-arrow"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="5"
          markerHeight="5"
          orient="auto-start-reverse"
        >
          <path d="M0,0 L10,5 L0,10 Z" fill="var(--text-2)" />
        </marker>
        <marker
          id="chassis-tire-arrow-amber"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="5"
          markerHeight="5"
          orient="auto-start-reverse"
        >
          <path d="M0,0 L10,5 L0,10 Z" fill="var(--amber)" />
        </marker>
      </defs>

      {/* 上段：タイヤ断面 */}
      <text x="12" y="16" fontSize="12" fontWeight="600" fill="var(--text)">
        タイヤの構造（断面）
      </text>

      {/* 外側の輪郭 */}
      <path
        d="M118,122 C108,66 130,36 180,36 C230,36 252,66 242,122"
        fill="none"
        stroke="var(--text)"
        strokeWidth="12"
        strokeLinecap="round"
      />
      {/* カーカス（骨格）を内側の線で表現 */}
      <path
        d="M124,122 C114,70 134,44 180,44 C226,44 246,70 236,122"
        fill="none"
        stroke="var(--cyan)"
        strokeWidth="1.8"
        strokeDasharray="4 3"
      />
      {/* トレッドの溝 */}
      <line x1="155" y1="34" x2="155" y2="44" stroke="var(--surface-2)" strokeWidth="2" />
      <line x1="180" y1="32" x2="180" y2="43" stroke="var(--surface-2)" strokeWidth="2" />
      <line x1="205" y1="34" x2="205" y2="44" stroke="var(--surface-2)" strokeWidth="2" />

      {/* リム（ホイール） */}
      <rect
        x="146"
        y="115"
        width="68"
        height="11"
        rx="3"
        fill="var(--surface-2)"
        stroke="var(--cyan)"
        strokeWidth="1.6"
      />

      {/* ラベル：トレッド */}
      <line
        x1="60"
        y1="28"
        x2="150"
        y2="37"
        stroke="var(--text-2)"
        strokeWidth="1"
        markerEnd="url(#chassis-tire-arrow)"
      />
      <text x="14" y="30" fontSize="11" fill="var(--text)">
        トレッド
      </text>
      <text x="14" y="42" fontSize="10" fill="var(--text-3)">
        （溝で排水）
      </text>

      {/* ラベル：サイドウォール */}
      <line
        x1="66"
        y1="84"
        x2="126"
        y2="88"
        stroke="var(--text-2)"
        strokeWidth="1"
        markerEnd="url(#chassis-tire-arrow)"
      />
      <text x="10" y="84" fontSize="10" fill="var(--text)">
        サイド
      </text>
      <text x="10" y="96" fontSize="10" fill="var(--text)">
        ウォール
      </text>

      {/* ラベル：ビード */}
      <line
        x1="66"
        y1="122"
        x2="116"
        y2="121"
        stroke="var(--text-2)"
        strokeWidth="1"
        markerEnd="url(#chassis-tire-arrow)"
      />
      <text x="24" y="128" fontSize="10" fill="var(--amber)">
        ビード
      </text>

      {/* ラベル：カーカス */}
      <line
        x1="292"
        y1="72"
        x2="242"
        y2="82"
        stroke="var(--text-2)"
        strokeWidth="1"
        markerEnd="url(#chassis-tire-arrow)"
      />
      <text x="294" y="74" fontSize="10" fill="var(--cyan)">
        カーカス
      </text>
      <text x="294" y="85" fontSize="10" fill="var(--text-3)">
        （骨格）
      </text>

      {/* ラベル：リム */}
      <line
        x1="296"
        y1="112"
        x2="216"
        y2="118"
        stroke="var(--text-2)"
        strokeWidth="1"
        markerEnd="url(#chassis-tire-arrow)"
      />
      <text x="300" y="114" fontSize="10" fill="var(--cyan)">
        リム
      </text>
      <text x="284" y="126" fontSize="10" fill="var(--text-3)">
        （ホイール）
      </text>

      {/* 区切り線 */}
      <line
        x1="10"
        y1="138"
        x2="350"
        y2="138"
        stroke="var(--border)"
        strokeWidth="1"
      />

      {/* 下段左：星形締付順 */}
      <text x="10" y="154" fontSize="11" fontWeight="600" fill="var(--text)">
        締付順（星形）
      </text>
      {/* ハブ */}
      <circle
        cx="100"
        cy="180"
        r="30"
        fill="none"
        stroke="var(--border)"
        strokeWidth="1.2"
        strokeDasharray="3 3"
      />
      {/* 星形の順路：1→3→5→2→4 */}
      <path
        d="M100,168 L110,191 L82,178 L118,178 L90,191 Z"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="1.4"
        strokeLinejoin="round"
        markerEnd="url(#chassis-tire-arrow-amber)"
      />
      <circle cx="100" cy="180" r="9" fill="var(--surface-2)" stroke="var(--text-2)" />
      {lugs.map(({ n, x, y }) => (
        <g key={n}>
          <circle cx={x + 8} cy={y} r="3" fill="var(--text)" />
          <text
            x={x + 8}
            y={y - 6}
            fontSize="10"
            fill="var(--text-2)"
            textAnchor="middle"
          >
            {n}
          </text>
        </g>
      ))}
      <text x="18" y="214" fontSize="10" fill="var(--text-2)">
        1→3→5→2→4 の順
      </text>

      {/* 下段右：注意書き */}
      <text x="164" y="158" fontSize="10" fill="var(--text-2)">
        対角・星形に
      </text>
      <text x="164" y="172" fontSize="10" fill="var(--text-2)">
        数回に分けて均等締め
      </text>
      <text x="164" y="194" fontSize="10" fill="var(--red)">
        ✕ 1→2→3→4→5 の順
      </text>
      <text x="164" y="208" fontSize="10" fill="var(--text-3)">
        締め付けが片寄る
      </text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 4. ホイール・アライメント                                          */
/* ------------------------------------------------------------------ */

export function ChassisAlignmentDiagram() {
  const titleId = 'chassis-align-title';
  return (
    <svg
      viewBox="0 0 360 220"
      width="100%"
      role="img"
      aria-labelledby={titleId}
      fontFamily={JP_FONT}
    >
      <title id={titleId}>
        ホイール・アライメント（キャンバ・キャスタ・トー）の向き
      </title>
      <defs>
        <marker
          id="chassis-align-arrow-amber"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="5"
          markerHeight="5"
          orient="auto-start-reverse"
        >
          <path d="M0,0 L10,5 L0,10 Z" fill="var(--amber)" />
        </marker>
        <marker
          id="chassis-align-arrow"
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

      {/* パネル区切り */}
      <line x1="120" y1="8" x2="120" y2="212" stroke="var(--border)" strokeWidth="1" />
      <line x1="240" y1="8" x2="240" y2="212" stroke="var(--border)" strokeWidth="1" />

      {/* 左：キャンバ（前から見る） */}
      <text x="12" y="18" fontSize="11" fontWeight="600" fill="var(--text)">
        キャンバ
      </text>
      <text x="14" y="31" fontSize="10" fill="var(--text-3)">
        前から見た傾き
      </text>
      {/* センターライン */}
      <line
        x1="60"
        y1="38"
        x2="60"
        y2="150"
        stroke="var(--text-3)"
        strokeWidth="1"
        strokeDasharray="3 3"
      />
      {/* 左：正キャンバ（上が外） */}
      <polygon
        points="24,64 38,64 46,136 32,136"
        fill="var(--surface-2)"
        stroke="var(--text)"
        strokeWidth="1.5"
      />
      {/* 右：負キャンバ（上が内） */}
      <polygon
        points="86,64 72,64 68,136 82,136"
        fill="var(--surface-2)"
        stroke="var(--cyan)"
        strokeWidth="1.5"
      />
      {/* 地面 */}
      <line x1="12" y1="140" x2="110" y2="140" stroke="var(--text-2)" strokeWidth="1" />
      <text x="14" y="156" fontSize="10" fill="var(--green)">
        正（外）
      </text>
      <text x="76" y="156" fontSize="10" fill="var(--cyan)">
        負（内）
      </text>
      <text x="12" y="178" fontSize="10" fill="var(--text-2)">
        乗用車は
      </text>
      <text x="12" y="191" fontSize="10" fill="var(--text-2)">
        少し負が多い
      </text>
      <text x="12" y="206" fontSize="10" fill="var(--text-3)">
        ※上が外＝＋、内＝−
      </text>

      {/* 中：キャスタ（横から見る） */}
      <text x="132" y="18" fontSize="11" fontWeight="600" fill="var(--text)">
        キャスタ
      </text>
      <text x="132" y="31" fontSize="10" fill="var(--text-3)">
        横から見た傾き
      </text>
      {/* 地面 */}
      <line x1="130" y1="152" x2="230" y2="152" stroke="var(--text-2)" strokeWidth="1" />
      {/* 前後 */}
      <text x="132" y="170" fontSize="10" fill="var(--text-3)">
        前
      </text>
      <text x="216" y="170" fontSize="10" fill="var(--text-3)">
        後ろ
      </text>
      <line
        x1="138"
        y1="166"
        x2="150"
        y2="166"
        stroke="var(--text-3)"
        strokeWidth="1"
        markerEnd="url(#chassis-align-arrow)"
      />
      {/* 車輪 */}
      <circle
        cx="176"
        cy="118"
        r="28"
        fill="var(--surface-2)"
        stroke="var(--text)"
        strokeWidth="1.5"
      />
      <circle cx="176" cy="118" r="9" fill="none" stroke="var(--text-2)" />
      {/* 鉛直基準線 */}
      <line
        x1="162"
        y1="152"
        x2="162"
        y2="52"
        stroke="var(--text-3)"
        strokeWidth="1"
        strokeDasharray="3 3"
      />
      {/* かじ取り軸（上端が後ろへ） */}
      <line
        x1="162"
        y1="152"
        x2="188"
        y2="54"
        stroke="var(--amber)"
        strokeWidth="2"
        markerEnd="url(#chassis-align-arrow-amber)"
      />
      <text x="184" y="48" fontSize="10" fill="var(--amber)">
        上端が後ろ
      </text>
      <text x="132" y="191" fontSize="10" fill="var(--text-2)">
        正キャスタ＝直進性
      </text>
      <text x="132" y="205" fontSize="10" fill="var(--text-2)">
        ハンドルを戻す力
      </text>

      {/* 右：トー（上から見る） */}
      <text x="252" y="18" fontSize="11" fontWeight="600" fill="var(--text)">
        トー
      </text>
      <text x="254" y="31" fontSize="10" fill="var(--text-3)">
        上から見た向き
      </text>
      {/* センターライン */}
      <line
        x1="300"
        y1="38"
        x2="300"
        y2="150"
        stroke="var(--text-3)"
        strokeWidth="1"
        strokeDasharray="3 3"
      />
      {/* 進行方向 */}
      <line
        x1="300"
        y1="48"
        x2="300"
        y2="34"
        stroke="var(--amber)"
        strokeWidth="1.4"
        markerEnd="url(#chassis-align-arrow-amber)"
      />
      {/* 左車輪（上が内側へ） */}
      <polygon
        points="276,64 288,64 280,134 268,134"
        fill="var(--surface-2)"
        stroke="var(--text)"
        strokeWidth="1.5"
      />
      {/* 右車輪（上が内側へ） */}
      <polygon
        points="324,64 312,64 320,134 332,134"
        fill="var(--surface-2)"
        stroke="var(--text)"
        strokeWidth="1.5"
      />
      {/* 前側の矢印 */}
      <line
        x1="276"
        y1="58"
        x2="291"
        y2="58"
        stroke="var(--amber)"
        strokeWidth="1.3"
        markerEnd="url(#chassis-align-arrow-amber)"
      />
      <line
        x1="324"
        y1="58"
        x2="309"
        y2="58"
        stroke="var(--amber)"
        strokeWidth="1.3"
        markerEnd="url(#chassis-align-arrow-amber)"
      />
      <text x="246" y="166" fontSize="10" fill="var(--amber)">
        トーイン
      </text>
      <text x="246" y="180" fontSize="10" fill="var(--text-2)">
        （前が内側に狭い）
      </text>
      <text x="246" y="198" fontSize="10" fill="var(--text-3)">
        トーアウトは逆
      </text>
      <text x="246" y="211" fontSize="10" fill="var(--text-3)">
        わずかなトーイン
      </text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 5. ステアリング装置                                                */
/* ------------------------------------------------------------------ */

export function ChassisSteeringDiagram() {
  const titleId = 'chassis-steer-title';
  return (
    <svg
      viewBox="0 0 360 220"
      width="100%"
      role="img"
      aria-labelledby={titleId}
      fontFamily={JP_FONT}
    >
      <title id={titleId}>
        ラック&ピニオン式ステアリング装置とパワー・ステアリングの種類
      </title>
      <defs>
        <marker
          id="chassis-steer-arrow"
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

      {/* ステアリング・ホイール */}
      <circle
        cx="58"
        cy="52"
        r="24"
        fill="none"
        stroke="var(--text)"
        strokeWidth="2.5"
      />
      <circle cx="58" cy="52" r="5" fill="var(--surface-2)" stroke="var(--text)" />
      <line x1="58" y1="52" x2="38" y2="42" stroke="var(--text)" strokeWidth="1.6" />
      <line x1="58" y1="52" x2="38" y2="62" stroke="var(--text)" strokeWidth="1.6" />
      <line x1="58" y1="52" x2="78" y2="52" stroke="var(--text)" strokeWidth="1.6" />
      <text x="12" y="18" fontSize="11" fontWeight="600" fill="var(--text)">
        ステアリング・ホイール
      </text>

      {/* ステアリング・シャフト */}
      <line
        x1="76"
        y1="62"
        x2="172"
        y2="96"
        stroke="var(--text-2)"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <text x="88" y="74" fontSize="10" fill="var(--text-3)">
        シャフト
      </text>

      {/* ラック（横棒の歯車） */}
      <rect
        x="64"
        y="106"
        width="232"
        height="13"
        rx="4"
        fill="var(--surface-2)"
        stroke="var(--text)"
        strokeWidth="1.6"
      />
      {/* ラックの歯 */}
      {[86, 102, 118, 134, 150, 166, 182, 198, 214, 230, 246, 262, 278].map(
        (x) => (
          <line
            key={x}
            x1={x}
            y1="106"
            x2={x}
            y2="101"
            stroke="var(--text-2)"
            strokeWidth="1.5"
          />
        ),
      )}
      <text x="196" y="137" fontSize="11" fill="var(--text)">
        ラック
      </text>

      {/* ピニオン */}
      <circle
        cx="180"
        cy="94"
        r="11"
        fill="var(--surface-2)"
        stroke="var(--cyan)"
        strokeWidth="1.8"
      />
      <circle cx="180" cy="94" r="4" fill="none" stroke="var(--cyan)" />
      <text x="192" y="84" fontSize="11" fill="var(--cyan)">
        ピニオン
      </text>
      <line
        x1="196"
        y1="87"
        x2="186"
        y2="90"
        stroke="var(--text-2)"
        strokeWidth="1"
        markerEnd="url(#chassis-steer-arrow)"
      />

      {/* タイロッド */}
      <line
        x1="70"
        y1="112"
        x2="46"
        y2="142"
        stroke="var(--text-2)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <line
        x1="290"
        y1="112"
        x2="314"
        y2="142"
        stroke="var(--text-2)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <text x="108" y="162" fontSize="10" fill="var(--text-2)">
        タイロッド
      </text>
      <line
        x1="108"
        y1="155"
        x2="62"
        y2="132"
        stroke="var(--text-2)"
        strokeWidth="1"
        markerEnd="url(#chassis-steer-arrow)"
      />

      {/* かじ取り車輪（左右） */}
      <rect
        x="30"
        y="140"
        width="20"
        height="52"
        rx="6"
        fill="var(--surface-2)"
        stroke="var(--text)"
        strokeWidth="1.8"
      />
      <circle cx="40" cy="166" r="4" fill="var(--text-2)" />
      <rect
        x="310"
        y="140"
        width="20"
        height="52"
        rx="6"
        fill="var(--surface-2)"
        stroke="var(--text)"
        strokeWidth="1.8"
      />
      <circle cx="320" cy="166" r="4" fill="var(--text-2)" />
      <text x="232" y="160" fontSize="10" fill="var(--text)">
        かじ取り車輪
      </text>
      <line
        x1="304"
        y1="157"
        x2="322"
        y2="158"
        stroke="var(--text-2)"
        strokeWidth="1"
        markerEnd="url(#chassis-steer-arrow)"
      />
      <text x="240" y="173" fontSize="10" fill="var(--text-3)">
        （前輪など）
      </text>

      {/* 下段：パワー・ステアリングの種類 */}
      <line
        x1="10"
        y1="198"
        x2="350"
        y2="198"
        stroke="var(--border)"
        strokeWidth="1"
      />
      <text x="14" y="215" fontSize="10" fill="var(--cyan)">
        油圧式：ポンプ＋作動油
      </text>
      <text x="206" y="215" fontSize="10" fill="var(--amber)">
        電動式：モータ
      </text>
    </svg>
  );
}
