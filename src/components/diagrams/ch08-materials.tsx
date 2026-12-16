/**
 * 第8章「材料・燃料油・法令・安全衛生」の手写 SVG 图示。
 * すべて CSS 変数を使用し、外链リソースは使わない。
 */

const JP_FONT = 'var(--font-sans, sans-serif)';

/* ------------------------------------------------------------------ */
/* 1. ガソリンと軽油の比較（mat-fuel）                                  */
/* ------------------------------------------------------------------ */

export function FuelDiagram() {
  const titleId = 'mat-fuel-title';
  return (
    <svg
      viewBox="0 0 360 220"
      width="100%"
      role="img"
      aria-labelledby={titleId}
      fontFamily={JP_FONT}
    >
      <title id={titleId}>
        ガソリンと軽油の性質の比較（火花点火・圧縮着火、オクタン価・セタン価）
      </title>
      <defs>
        <marker
          id="mat-fuel-arrow-amber"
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
          id="mat-fuel-arrow-cyan"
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

      {/* 左: ガソリン */}
      <rect
        x="6"
        y="10"
        width="170"
        height="200"
        rx="10"
        fill="var(--surface-2)"
        stroke="var(--border)"
        strokeWidth="1"
      />
      <text x="20" y="34" fontSize="14" fontWeight="700" fill="var(--amber)">
        ガソリン
      </text>
      {/* 火花のイメージ */}
      <polyline
        points="146,32 152,24 156,32 162,24"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <text x="20" y="58" fontSize="11" fill="var(--text)">
        ・火花点火（ガソリンエンジン）
      </text>
      <text x="36" y="70" fontSize="9.5" fill="var(--text-3)">
        （火花プラグで点火）
      </text>
      <text x="20" y="92" fontSize="11" fill="var(--text)">
        ・揮発性が高い
      </text>
      <text x="36" y="104" fontSize="9.5" fill="var(--text-3)">
        （常温でも蒸発しやすい）
      </text>
      <text x="20" y="128" fontSize="11" fill="var(--amber)">
        ・オクタン価 ↑ → アンチノック性 ↑
      </text>
      <text x="36" y="140" fontSize="9.5" fill="var(--text-3)">
        （高いほどノッキングしにくい）
      </text>
      <text x="20" y="164" fontSize="11" fill="var(--text)">
        ・火気・静電気に注意
      </text>
      <text x="20" y="186" fontSize="11" fill="var(--red)">
        ・蒸気は空気より重く低所にたまる
      </text>

      {/* 右: 軽油 */}
      <rect
        x="184"
        y="10"
        width="170"
        height="200"
        rx="10"
        fill="var(--surface-2)"
        stroke="var(--border)"
        strokeWidth="1"
      />
      <text x="198" y="34" fontSize="14" fontWeight="700" fill="var(--cyan)">
        軽油
      </text>
      {/* 圧縮のイメージ */}
      <polyline
        points="316,32 320,24 324,32"
        fill="none"
        stroke="var(--cyan)"
        strokeWidth="1.6"
        strokeLinecap="round"
        markerEnd="url(#mat-fuel-arrow-cyan)"
      />
      <text x="198" y="58" fontSize="11" fill="var(--text)">
        ・圧縮着火（ディーゼルエンジン）
      </text>
      <text x="214" y="70" fontSize="9.5" fill="var(--text-3)">
        （高い圧縮で自然着火）
      </text>
      <text x="198" y="92" fontSize="11" fill="var(--text)">
        ・粘度が高く、揮発性は低い
      </text>
      <text x="198" y="116" fontSize="11" fill="var(--cyan)">
        ・セタン価 ↑ → 着火性 ↑
      </text>
      <text x="214" y="128" fontSize="9.5" fill="var(--text-3)">
        （高いほど始動しやすい）
      </text>
      <text x="198" y="152" fontSize="11" fill="var(--text)">
        ・硫黄分は浄化装置・環境に悪影響
      </text>
      <text x="198" y="176" fontSize="11" fill="var(--text)">
        ・寒い地域では流動性に注意
      </text>
      <text x="198" y="198" fontSize="10" fill="var(--text-2)">
        （季節に合った軽油を選ぶ）
      </text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 2. 潤滑油の粘度表示とグリースの構成（mat-oil）                       */
/* ------------------------------------------------------------------ */

export function OilDiagram() {
  const titleId = 'mat-oil-title';
  return (
    <svg
      viewBox="0 0 360 220"
      width="100%"
      role="img"
      aria-labelledby={titleId}
      fontFamily={JP_FONT}
    >
      <title id={titleId}>
        エンジンオイルのSAE粘度表示と粘度指数、グリースの構成（基油・増ちょう剤・添加剤）
      </title>
      <defs>
        <marker
          id="mat-oil-arrow"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M0,0 L10,5 L0,10 Z" fill="var(--text-2)" />
        </marker>
      </defs>

      {/* 左上: SAE粘度 */}
      <rect
        x="6"
        y="8"
        width="166"
        height="106"
        rx="10"
        fill="var(--surface-2)"
        stroke="var(--border)"
        strokeWidth="1"
      />
      <text x="18" y="26" fontSize="11.5" fontWeight="700" fill="var(--text)">
        エンジンオイル
      </text>
      <text x="18" y="48" fontSize="16" fontWeight="700" fill="var(--cyan)">
        SAE 5W-30
      </text>
      <text x="18" y="68" fontSize="10" fill="var(--text)">
        W前の数字：低温で流れやすい
      </text>
      <text x="30" y="81" fontSize="9.5" fill="var(--text-3)">
        小さいほど低温に強い（Winter）
      </text>
      <text x="18" y="97" fontSize="10" fill="var(--text)">
        後ろの数字：高温の粘度
      </text>
      <text x="30" y="109" fontSize="9.5" fill="var(--text-3)">
        大きいほど高温で粘度が高い
      </text>

      {/* 右上: 粘度指数のグラフ */}
      <rect
        x="178"
        y="8"
        width="176"
        height="106"
        rx="10"
        fill="var(--surface-2)"
        stroke="var(--border)"
        strokeWidth="1"
      />
      <text x="190" y="26" fontSize="11.5" fontWeight="700" fill="var(--text)">
        粘度指数（温度と粘度）
      </text>
      <line
        x1="198"
        y1="38"
        x2="198"
        y2="92"
        stroke="var(--text-3)"
        strokeWidth="1"
      />
      <line
        x1="198"
        y1="92"
        x2="342"
        y2="92"
        stroke="var(--text-3)"
        strokeWidth="1"
      />
      {/* 粘度指数が高い = ゆるやか */}
      <polyline
        points="206,52 338,68"
        fill="none"
        stroke="var(--cyan)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* 粘度指数が低い = 急 */}
      <polyline
        points="206,46 338,88"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <text x="204" y="86" fontSize="9" fill="var(--text-3)">
        低温
      </text>
      <text x="316" y="104" fontSize="9" fill="var(--text-3)">
        高温 →
      </text>
      <text x="250" y="44" fontSize="9.5" fill="var(--cyan)">
        指数が高い（変化小）
      </text>
      <text x="250" y="62" fontSize="9.5" fill="var(--amber)">
        指数が低い（変化大）
      </text>

      {/* 下段: グリースの構成 */}
      <rect
        x="6"
        y="122"
        width="348"
        height="90"
        rx="10"
        fill="var(--surface-2)"
        stroke="var(--border)"
        strokeWidth="1"
      />
      <text x="18" y="140" fontSize="11.5" fontWeight="700" fill="var(--text)">
        グリース ＝ 基油 ＋ 増ちょう剤 ＋ 添加剤
      </text>

      <rect
        x="14"
        y="150"
        width="64"
        height="34"
        rx="6"
        fill="none"
        stroke="var(--cyan)"
        strokeWidth="1.4"
      />
      <text x="46" y="165" fontSize="10.5" textAnchor="middle" fill="var(--text)">
        基油
      </text>
      <text x="46" y="178" fontSize="8.5" textAnchor="middle" fill="var(--text-3)">
        油分
      </text>

      <text x="83" y="170" fontSize="12" textAnchor="middle" fill="var(--text-2)">
        ＋
      </text>

      <rect
        x="90"
        y="150"
        width="82"
        height="34"
        rx="6"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="1.4"
      />
      <text x="131" y="165" fontSize="10.5" textAnchor="middle" fill="var(--text)">
        増ちょう剤
      </text>
      <text x="131" y="178" fontSize="8.5" textAnchor="middle" fill="var(--text-3)">
        網目構造で保持
      </text>

      <text x="177" y="170" fontSize="12" textAnchor="middle" fill="var(--text-2)">
        ＋
      </text>

      <rect
        x="184"
        y="150"
        width="66"
        height="34"
        rx="6"
        fill="none"
        stroke="var(--green)"
        strokeWidth="1.4"
      />
      <text x="217" y="165" fontSize="10.5" textAnchor="middle" fill="var(--text)">
        添加剤
      </text>
      <text x="217" y="178" fontSize="8.5" textAnchor="middle" fill="var(--text-3)">
        性能を向上
      </text>

      <line
        x1="254"
        y1="167"
        x2="272"
        y2="167"
        stroke="var(--text-2)"
        strokeWidth="1.4"
        markerEnd="url(#mat-oil-arrow)"
      />

      <rect
        x="278"
        y="150"
        width="68"
        height="34"
        rx="6"
        fill="none"
        stroke="var(--text-2)"
        strokeWidth="1.4"
      />
      <text x="312" y="165" fontSize="10.5" textAnchor="middle" fill="var(--text)">
        グリース
      </text>
      <text x="312" y="178" fontSize="8.5" textAnchor="middle" fill="var(--text-3)">
        半固形状
      </text>

      <text x="180" y="203" fontSize="10" textAnchor="middle" fill="var(--text-2)">
        給脂・点検が頻繁にできない場所（軸受・シャシーなど）に使う
      </text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 3. 特殊液の一覧（mat-fluids）                                       */
/* ------------------------------------------------------------------ */

const FLUID_CARDS: {
  title: string;
  color: string;
  lines: string[];
  x: number;
  y: number;
}[] = [
  {
    title: '冷却水（LLC）',
    color: 'var(--cyan)',
    lines: ['不凍・防錆', '沸騰しにくくする', '濃度管理・同種補充'],
    x: 6,
    y: 8,
  },
  {
    title: 'ブレーキ液',
    color: 'var(--amber)',
    lines: ['油圧を伝える', '吸湿性が高い', '定期交換・塗装注意'],
    x: 122,
    y: 8,
  },
  {
    title: 'ATF',
    color: 'var(--green)',
    lines: ['自動変速機', '油圧・潤滑・冷却', '指定品を使う'],
    x: 238,
    y: 8,
  },
  {
    title: 'パワステフルード',
    color: 'var(--cyan)',
    lines: ['パワーステアリング', '油圧を作る', '専用の作動油'],
    x: 6,
    y: 112,
  },
  {
    title: '電解液',
    color: 'var(--red)',
    lines: ['バッテリ', '希硫酸', '皮膚・衣類に注意'],
    x: 122,
    y: 112,
  },
  {
    title: 'ウォッシャ液',
    color: 'var(--green)',
    lines: ['ガラス洗浄', '洗浄成分', '冬用は凍結防止'],
    x: 238,
    y: 112,
  },
];

export function FluidsDiagram() {
  const titleId = 'mat-fluids-title';
  return (
    <svg
      viewBox="0 0 360 220"
      width="100%"
      role="img"
      aria-labelledby={titleId}
      fontFamily={JP_FONT}
    >
      <title id={titleId}>
        自動車の主な特殊液（冷却水・ブレーキ液・ATF・パワステフルード・電解液・ウォッシャ液）
      </title>
      {FLUID_CARDS.map((card) => (
        <g key={card.title}>
          <rect
            x={card.x}
            y={card.y}
            width="112"
            height="100"
            rx="9"
            fill="var(--surface-2)"
            stroke="var(--border)"
            strokeWidth="1"
          />
          <rect
            x={card.x}
            y={card.y}
            width="4"
            height="100"
            rx="2"
            fill={card.color}
          />
          <text
            x={card.x + 12}
            y={card.y + 22}
            fontSize="11.5"
            fontWeight="700"
            fill={card.color}
          >
            {card.title}
          </text>
          {card.lines.map((line, i) => (
            <text
              key={line}
              x={card.x + 12}
              y={card.y + 44 + i * 20}
              fontSize="10"
              fill={i === 0 ? 'var(--text)' : 'var(--text-2)'}
            >
              {line}
            </text>
          ))}
        </g>
      ))}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 4. 塗装の三層構造と主な材料（mat-materials）                         */
/* ------------------------------------------------------------------ */

const MATERIAL_ROWS: { label: string; color: string }[] = [
  { label: '鋼：強くて錆びやすい', color: 'var(--text)' },
  { label: '鋳鉄：鋳造しやすい', color: 'var(--text)' },
  { label: 'アルミ：軽く酸化膜で防錆', color: 'var(--cyan)' },
  { label: 'ゴム：弾性・劣化しやすい', color: 'var(--text)' },
  { label: 'プラ：軽いが熱に弱い', color: 'var(--text)' },
  { label: 'ガラス：前は合わせガラス', color: 'var(--green)' },
];

export function MaterialsDiagram() {
  const titleId = 'mat-materials-title';
  const layers: { name: string; color: string; y: number }[] = [
    { name: '上塗り：色・光沢・耐候', color: 'var(--amber)', y: 32 },
    { name: '中塗り：平滑・密着', color: 'var(--green)', y: 68 },
    { name: '下塗り：密着・防錆', color: 'var(--cyan)', y: 104 },
    { name: '鋼板：強度・錆びやすい', color: 'var(--text-2)', y: 140 },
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
        塗装の三層構造（下塗り・中塗り・上塗り）と鋼板、主な金属・非金属材料
      </title>

      {/* 左: 塗装の断面 */}
      <text x="10" y="20" fontSize="11.5" fontWeight="700" fill="var(--text)">
        塗装の三層（断面）
      </text>
      {layers.map((layer) => (
        <g key={layer.name}>
          <rect
            x="8"
            y={layer.y}
            width="142"
            height="30"
            rx="5"
            fill="var(--surface-2)"
            stroke={layer.color}
            strokeWidth="1.4"
          />
          <text
            x="79"
            y={layer.y + 19}
            fontSize="10"
            textAnchor="middle"
            fill="var(--text)"
          >
            {layer.name}
          </text>
        </g>
      ))}
      <line
        x1="79"
        y1="173"
        x2="79"
        y2="186"
        stroke="var(--text-3)"
        strokeWidth="1"
      />
      <text x="79" y="198" fontSize="9.5" textAnchor="middle" fill="var(--text-3)">
        （下から 下塗り→中塗り→上塗り）
      </text>

      {/* 右: 主な材料 */}
      <text x="166" y="20" fontSize="11.5" fontWeight="700" fill="var(--text)">
        主な材料
      </text>
      {MATERIAL_ROWS.map((row, i) => {
        const y = 30 + i * 27;
        return (
          <g key={row.label}>
            <rect
              x="162"
              y={y}
              width="190"
              height="23"
              rx="5"
              fill="var(--surface-2)"
              stroke="var(--border)"
              strokeWidth="1"
            />
            <text x="172" y={y + 15.5} fontSize="9.8" fill={row.color}>
              {row.label}
            </text>
          </g>
        );
      })}

      <text x="180" y="212" fontSize="9.5" textAnchor="middle" fill="var(--text-2)">
        塗装前は脱脂・研磨、有機溶剤に注意
      </text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 5. 道路運送車両法と安全衛生（mat-law）                               */
/* ------------------------------------------------------------------ */

export function LawDiagram() {
  const titleId = 'mat-law-title';
  return (
    <svg
      viewBox="0 0 360 220"
      width="100%"
      role="img"
      aria-labelledby={titleId}
      fontFamily={JP_FONT}
    >
      <title id={titleId}>
        道路運送車両法の概要（登録・保安基準・検査）と自動車整備士、安全衛生、環境
      </title>
      <defs>
        <marker
          id="mat-law-arrow"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M0,0 L10,5 L0,10 Z" fill="var(--text-2)" />
        </marker>
      </defs>

      {/* 上位: 道路運送車両法 */}
      <rect
        x="6"
        y="8"
        width="348"
        height="34"
        rx="8"
        fill="var(--surface-2)"
        stroke="var(--amber)"
        strokeWidth="1.4"
      />
      <text x="18" y="29" fontSize="12.5" fontWeight="700" fill="var(--amber)">
        道路運送車両法
      </text>
      <text x="132" y="29" fontSize="10" fill="var(--text-2)">
        登録・検査・保安基準・整備
      </text>

      {/* 登録 → 保安基準 → 検査 */}
      <rect
        x="6"
        y="54"
        width="106"
        height="36"
        rx="7"
        fill="var(--surface-2)"
        stroke="var(--border)"
        strokeWidth="1"
      />
      <text x="59" y="76" fontSize="11.5" textAnchor="middle" fill="var(--text)">
        登録（ナンバー）
      </text>

      <line
        x1="114"
        y1="72"
        x2="124"
        y2="72"
        stroke="var(--text-2)"
        strokeWidth="1.4"
        markerEnd="url(#mat-law-arrow)"
      />

      <rect
        x="128"
        y="54"
        width="104"
        height="36"
        rx="7"
        fill="var(--surface-2)"
        stroke="var(--border)"
        strokeWidth="1"
      />
      <text x="180" y="76" fontSize="11.5" textAnchor="middle" fill="var(--text)">
        保安基準
      </text>

      <line
        x1="234"
        y1="72"
        x2="244"
        y2="72"
        stroke="var(--text-2)"
        strokeWidth="1.4"
        markerEnd="url(#mat-law-arrow)"
      />

      <rect
        x="248"
        y="54"
        width="106"
        height="36"
        rx="7"
        fill="var(--surface-2)"
        stroke="var(--border)"
        strokeWidth="1"
      />
      <text x="301" y="76" fontSize="11.5" textAnchor="middle" fill="var(--text)">
        検査（車検）
      </text>

      {/* 点検・整備 */}
      <rect
        x="6"
        y="98"
        width="348"
        height="28"
        rx="7"
        fill="var(--surface-2)"
        stroke="var(--border)"
        strokeWidth="1"
      />
      <text x="180" y="116" fontSize="10.5" textAnchor="middle" fill="var(--text)">
        日常点検・定期点検 → 整備（分解整備は認証工場）
      </text>

      {/* 資格 */}
      <rect
        x="6"
        y="134"
        width="348"
        height="32"
        rx="7"
        fill="var(--surface-2)"
        stroke="var(--border)"
        strokeWidth="1"
      />
      <text x="180" y="148" fontSize="10" textAnchor="middle" fill="var(--text)">
        自動車整備士：1級・2級・3級 ／ 特定技能：技能・日本語試験
      </text>
      <text x="180" y="161" fontSize="9" textAnchor="middle" fill="var(--text-3)">
        （自動車の種類は道路運送車両法と道路交通法で区分が違う）
      </text>

      {/* 安全衛生 */}
      <rect
        x="6"
        y="174"
        width="170"
        height="40"
        rx="7"
        fill="var(--surface-2)"
        stroke="var(--green)"
        strokeWidth="1.3"
      />
      <text x="16" y="190" fontSize="10.5" fontWeight="700" fill="var(--green)">
        安全衛生
      </text>
      <text x="16" y="205" fontSize="9.5" fill="var(--text)">
        保護具・換気・有機溶剤対策
      </text>

      {/* 環境 */}
      <rect
        x="184"
        y="174"
        width="170"
        height="40"
        rx="7"
        fill="var(--surface-2)"
        stroke="var(--cyan)"
        strokeWidth="1.3"
      />
      <text x="194" y="190" fontSize="10.5" fontWeight="700" fill="var(--cyan)">
        環境
      </text>
      <text x="194" y="205" fontSize="9.5" fill="var(--text)">
        廃油・廃液を分別し適正処理
      </text>
    </svg>
  );
}
