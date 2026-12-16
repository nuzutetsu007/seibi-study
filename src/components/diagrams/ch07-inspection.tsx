/**
 * 点検・整備・検査機器・実技 章の手写 SVG 图示（すべて CSS 変数使用、外部リソースなし）。
 * key は src/data/chapters/modules/ch07-inspection.ts の diagram フィールドに対応。
 */

const JP_FONT = 'var(--font-sans, sans-serif)';

/* ------------------------------------------------------------------ */
/* 1. 点検・整備の流れ（inspect-flow）                                  */
/* ------------------------------------------------------------------ */

function InspectFlowDiagram() {
  const titleId = 'inspect-flow-title';
  const kinds = [
    { title: '日常点検', who: '運転者等', when: '毎日・運行前', color: 'var(--green)' },
    { title: '定期点検', who: '3・6か月', when: '1年・2年', color: 'var(--cyan)' },
    { title: '分解整備', who: '分解して点検', when: '整備工場', color: 'var(--amber)' },
  ];
  const steps = ['安全確認', '点検・測定', '整備', '作動確認', '記録'];
  const marks = [
    ['A', '調整'],
    ['×', '交換'],
    ['L', '給油'],
    ['C', '清掃'],
    ['△', '修理'],
    ['T', '締付'],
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
        点検整備の基礎：日常点検・定期点検・分解整備と、安全確認から記録までの順序、記録簿の記号
      </title>
      <defs>
        <marker
          id="inspect-flow-arrow"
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

      <text x="10" y="13" fontSize="10" fill="var(--text-2)">
        点検の種類（予防保全）
      </text>
      {kinds.map((k, i) => {
        const x = 8 + i * 117;
        return (
          <g key={k.title} transform={`translate(${x},20)`}>
            <rect
              x="0"
              y="0"
              width="110"
              height="48"
              rx="7"
              fill="var(--surface-2)"
              stroke="var(--border)"
              strokeWidth="1"
            />
            <rect x="0" y="0" width="5" height="48" rx="2" fill={k.color} />
            <text x="14" y="18" fontSize="12" fontWeight="600" fill="var(--text)">
              {k.title}
            </text>
            <text x="14" y="32" fontSize="10" fill="var(--text-2)">
              {k.who}
            </text>
            <text x="14" y="44" fontSize="9" fill="var(--text-3)">
              {k.when}
            </text>
          </g>
        );
      })}

      <text x="10" y="86" fontSize="10" fill="var(--text-2)">
        点検・整備の順序
      </text>
      {steps.map((s, i) => {
        const x = 8 + i * 70;
        return (
          <g key={s}>
            <rect
              x={x}
              y="92"
              width="62"
              height="34"
              rx="6"
              fill="var(--surface-2)"
              stroke={i === 0 ? 'var(--amber)' : 'var(--border)'}
              strokeWidth="1"
            />
            <text
              x={x + 31}
              y="113"
              fontSize="10"
              textAnchor="middle"
              fill="var(--text)"
            >
              {s}
            </text>
            {i < steps.length - 1 && (
              <line
                x1={x + 63}
                y1="109"
                x2={x + 68}
                y2="109"
                stroke="var(--text-2)"
                strokeWidth="1.2"
                markerEnd="url(#inspect-flow-arrow)"
              />
            )}
          </g>
        );
      })}

      <rect
        x="8"
        y="136"
        width="344"
        height="76"
        rx="8"
        fill="var(--surface-2)"
        stroke="var(--border)"
        strokeWidth="1"
      />
      <text x="18" y="153" fontSize="10" fill="var(--text-2)">
        点検整備記録簿の記号
      </text>
      {marks.map(([sym, label], i) => {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const x = 22 + col * 112;
        const y = 169 + row * 20;
        return (
          <g key={sym}>
            <text x={x} y={y} fontSize="11" fontWeight="600" fill="var(--amber)">
              {sym}
            </text>
            <text x={x + 18} y={y} fontSize="10" fill="var(--text)">
              ＝ {label}
            </text>
          </g>
        );
      })}
      <text x="18" y="205" fontSize="9" fill="var(--text-3)">
        保安基準に適合しているか確認し、結果を必ず記録する
      </text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 2. 工具と基本作業（inspect-tools）                                   */
/* ------------------------------------------------------------------ */

function InspectToolsDiagram() {
  const titleId = 'inspect-tools-title';
  const cells = [
    { name: 'スパナ（両口）', sub: '大きさを合わせる', color: 'var(--cyan)' },
    { name: 'めがねレンチ', sub: '強く締められる', color: 'var(--cyan)' },
    { name: 'ソケット・レンチ', sub: '狭い所・強い力', color: 'var(--text)' },
    { name: 'トルク・レンチ', sub: '規定トルクで締付', color: 'var(--amber)' },
    { name: 'ドライバ（＋／－）', sub: 'ネジ頭に合わせる', color: 'var(--text)' },
    { name: 'ジャッキ', sub: '輪止め・ウマ必須', color: 'var(--amber)' },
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
        基本工具（スパナ、めがねレンチ、ソケット・レンチ、トルク・レンチ、ドライバ、ジャッキ）
      </title>
      {cells.map((c, i) => {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const x = 8 + col * 117;
        const y = 8 + row * 105;
        const cx = x + 55;
        const cy = y + 38;
        return (
          <g key={c.name}>
            <rect
              x={x}
              y={y}
              width="110"
              height="98"
              rx="8"
              fill="var(--surface-2)"
              stroke="var(--border)"
              strokeWidth="1"
            />

            {i === 0 && (
              <g stroke="var(--text)" strokeWidth="1.8" fill="none" strokeLinejoin="round">
                <line x1={cx - 22} y1={cy} x2={cx + 22} y2={cy} strokeWidth="5" strokeLinecap="round" />
                <path d={`M${cx - 22} ${cy - 6} L${cx - 38} ${cy - 10} L${cx - 38} ${cy - 4} L${cx - 27} ${cy - 2} L${cx - 27} ${cy + 2} L${cx - 38} ${cy + 4} L${cx - 38} ${cy + 10} L${cx - 22} ${cy + 6}`} />
                <path d={`M${cx + 22} ${cy - 6} L${cx + 38} ${cy - 10} L${cx + 38} ${cy - 4} L${cx + 27} ${cy - 2} L${cx + 27} ${cy + 2} L${cx + 38} ${cy + 4} L${cx + 38} ${cy + 10} L${cx + 22} ${cy + 6}`} />
              </g>
            )}

            {i === 1 && (
              <g stroke="var(--text)" strokeWidth="1.8" fill="none">
                <line x1={cx - 26} y1={cy} x2={cx + 26} y2={cy} strokeWidth="5" strokeLinecap="round" />
                <circle cx={cx - 28} cy={cy} r="8" />
                <circle cx={cx + 28} cy={cy} r="8" />
                <path
                  d={`M${cx - 33} ${cy - 4} L${cx - 23} ${cy - 4} L${cx - 21} ${cy} L${cx - 23} ${cy + 4} L${cx - 33} ${cy + 4} L${cx - 35} ${cy} Z`}
                  strokeWidth="1"
                />
                <path
                  d={`M${cx + 23} ${cy - 4} L${cx + 33} ${cy - 4} L${cx + 35} ${cy} L${cx + 33} ${cy + 4} L${cx + 23} ${cy + 4} L${cx + 21} ${cy} Z`}
                  strokeWidth="1"
                />
              </g>
            )}

            {i === 2 && (
              <g stroke="var(--text)" strokeWidth="1.6" fill="none">
                <rect x={cx - 32} y={cy - 4} width="44" height="8" rx="4" fill="var(--surface-2)" />
                <circle cx={cx + 22} cy={cy} r="11" />
                <path
                  d={`M${cx + 22} ${cy - 6} L${cx + 27} ${cy - 3} L${cx + 27} ${cy + 3} L${cx + 22} ${cy + 6} L${cx + 17} ${cy + 3} L${cx + 17} ${cy - 3} Z`}
                  stroke="var(--cyan)"
                  strokeWidth="1.2"
                />
                <line x1={cx - 32} y1={cy} x2={cx - 38} y2={cy} strokeWidth="5" strokeLinecap="round" />
              </g>
            )}

            {i === 3 && (
              <g stroke="var(--text)" strokeWidth="1.6" fill="none">
                <rect x={cx - 36} y={cy - 3} width="58" height="6" rx="3" fill="var(--surface-2)" />
                <circle cx={cx + 26} cy={cy} r="9" />
                <rect x={cx - 16} y={cy - 8} width="18" height="16" rx="2" fill="var(--surface-2)" stroke="var(--amber)" />
                <line x1={cx - 10} y1={cy - 4} x2={cx - 10} y2={cy + 4} stroke="var(--amber)" />
                <line x1={cx - 4} y1={cy - 4} x2={cx - 4} y2={cy + 4} stroke="var(--amber)" />
              </g>
            )}

            {i === 4 && (
              <g stroke="var(--text)" strokeWidth="1.6" fill="none">
                <rect x={cx - 36} y={cy - 7} width="28" height="14" rx="5" fill="var(--surface-2)" stroke="var(--text-2)" />
                <line x1={cx - 8} y1={cy} x2={cx + 26} y2={cy} strokeWidth="3" />
                <line x1={cx + 26} y1={cy - 4} x2={cx + 26} y2={cy + 4} strokeWidth="2" />

                <path d={`M${cx - 24} ${cy - 18} L${cx + 18} ${cy + 18}`} stroke="var(--text-3)" strokeWidth="1" />
                <g transform={`translate(${cx + 14},${cy + 12})`}>
                  <line x1="-5" y1="0" x2="5" y2="0" stroke="var(--text-2)" strokeWidth="1" />
                  <line x1="0" y1="-5" x2="0" y2="5" stroke="var(--text-2)" strokeWidth="1" />
                </g>
              </g>
            )}

            {i === 5 && (
              <g stroke="var(--text)" strokeWidth="1.6" fill="none">
                <line x1={cx - 34} y1={cy - 22} x2={cx + 30} y2={cy - 22} stroke="var(--cyan)" strokeWidth="2" />
                <rect x={cx - 18} y={cy - 4} width="24" height="20" rx="2" fill="var(--surface-2)" stroke="var(--amber)" />
                <line x1={cx - 6} y1={cy - 4} x2={cx - 6} y2={cy - 14} strokeWidth="3" />
                <line x1={cx - 16} y1={cy - 14} x2={cx + 4} y2={cy - 14} strokeWidth="2" />
                <line x1={cx - 28} y1={cy + 18} x2={cx + 22} y2={cy + 18} strokeWidth="2" />
                <circle cx={cx - 20} cy={cy + 14} r="4" />
                <path d={`M${cx - 24} ${cy + 14} L${cx - 20} ${cy + 18} L${cx - 16} ${cy + 14}`} strokeWidth="1" />
              </g>
            )}

            <text
              x={cx}
              y={y + 72}
              fontSize="10"
              textAnchor="middle"
              fill="var(--text)"
              fontWeight="600"
            >
              {c.name}
            </text>
            <text x={cx} y={y + 87} fontSize="9" textAnchor="middle" fill={c.color}>
              {c.sub}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 3. 測定具の使い方（inspect-measuring）                               */
/* ------------------------------------------------------------------ */

function InspectMeasuringDiagram() {
  const titleId = 'inspect-measuring-title';
  const mins = [
    { name: 'シックネス・ゲージ', sub: 'すき間の幅', color: 'var(--green)' },
    { name: 'ダイヤル・ゲージ', sub: '振れ・面揺れ', color: 'var(--cyan)' },
    { name: 'シリンダ・ゲージ', sub: 'シリンダ内径', color: 'var(--amber)' },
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
        測定具：ノギス、マイクロメータ、シックネス・ゲージ、ダイヤル・ゲージ、シリンダ・ゲージ
      </title>
      <defs>
        <marker
          id="inspect-meas-arrow"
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

      {/* ノギス */}
      <g>
        <rect x="8" y="6" width="168" height="78" rx="8" fill="var(--surface-2)" stroke="var(--border)" />
        <text x="16" y="21" fontSize="11" fontWeight="600" fill="var(--text)">
          ノギス
        </text>
        <text x="168" y="21" fontSize="9" textAnchor="end" fill="var(--text-3)">
          外径・内径・深さ
        </text>
        {/* beam */}
        <rect x="24" y="43" width="126" height="10" rx="1" fill="none" stroke="var(--text)" strokeWidth="1.4" />
        {Array.from({ length: 13 }, (_, i) => (
          <line
            key={i}
            x1={28 + i * 10}
            y1="43"
            x2={28 + i * 10}
            y2={i % 5 === 0 ? 36 : 39}
            stroke="var(--text-2)"
            strokeWidth="1"
          />
        ))}
        {/* fixed jaw */}
        <path d="M28 43 L28 68 L35 68 L35 50 L44 50 L44 43" fill="none" stroke="var(--text)" strokeWidth="2" />
        <path d="M28 43 L28 28 L35 28 L35 40" fill="none" stroke="var(--text)" strokeWidth="1.6" />
        {/* sliding jaw */}
        <path d="M78 43 L78 68 L72 68 L72 50 L62 50 L62 43" fill="none" stroke="var(--amber)" strokeWidth="2" />
        <path d="M78 43 L78 28 L72 28 L72 40" fill="none" stroke="var(--amber)" strokeWidth="1.6" />
        {/* depth rod */}
        <line x1="150" y1="46" x2="162" y2="46" stroke="var(--text-2)" strokeWidth="2" />
        <text x="64" y="79" fontSize="9" textAnchor="middle" fill="var(--text-2)">
          本尺
        </text>
        <text x="96" y="79" fontSize="9" textAnchor="middle" fill="var(--amber)">
          バーニヤ
        </text>
        <line x1="72" y1="62" x2="86" y2="62" stroke="var(--text-2)" strokeWidth="1" />
      </g>

      {/* マイクロメータ */}
      <g>
        <rect x="184" y="6" width="168" height="78" rx="8" fill="var(--surface-2)" stroke="var(--border)" />
        <text x="192" y="21" fontSize="11" fontWeight="600" fill="var(--text)">
          マイクロメータ
        </text>
        <text x="344" y="21" fontSize="9" textAnchor="end" fill="var(--text-3)">
          外径・0.01mm
        </text>
        {/* C frame */}
        <path
          d="M226 36 C196 36 196 72 232 72"
          fill="none"
          stroke="var(--text)"
          strokeWidth="5"
          strokeLinecap="round"
        />
        {/* anvil */}
        <rect x="226" y="42" width="10" height="12" rx="1" fill="var(--text)" />
        {/* measured object */}
        <circle cx="246" cy="48" r="7" fill="none" stroke="var(--amber)" strokeWidth="1.6" />
        {/* spindle */}
        <line x1="254" y1="48" x2="288" y2="48" stroke="var(--text)" strokeWidth="3" />
        {/* sleeve + thimble */}
        <rect x="278" y="37" width="14" height="22" rx="2" fill="var(--surface)" stroke="var(--text)" strokeWidth="1.4" />
        <rect x="292" y="34" width="40" height="28" rx="3" fill="var(--surface-2)" stroke="var(--cyan)" strokeWidth="1.6" />
        {Array.from({ length: 5 }, (_, i) => (
          <line
            key={i}
            x1={299 + i * 7}
            y1="34"
            x2={299 + i * 7}
            y2={i % 2 === 0 ? 42 : 39}
            stroke="var(--text-2)"
            strokeWidth="1"
          />
        ))}
        <line x1="332" y1="48" x2="342" y2="48" stroke="var(--text)" strokeWidth="3" />
        <text x="282" y="79" fontSize="9" textAnchor="middle" fill="var(--text-2)">
          本尺
        </text>
        <text x="312" y="79" fontSize="9" textAnchor="middle" fill="var(--cyan)">
          シンブル
        </text>
      </g>

      {/* 下段 3 種 */}
      {mins.map((m, i) => {
        const x = 8 + i * 117;
        const cx = x + 55;
        return (
          <g key={m.name}>
            <rect x={x} y="90" width="110" height="84" rx="8" fill="var(--surface-2)" stroke="var(--border)" />
            {i === 0 && (
              <g stroke="var(--text)" strokeWidth="1.5" fill="none">
                <circle cx={cx - 26} cy="112" r="5" stroke="var(--text-2)" />
                <line x1={cx - 26} y1="112" x2={cx + 28} y2="104" />
                <line x1={cx - 26} y1="112" x2={cx + 28} y2="108" stroke="var(--green)" />
                <line x1={cx - 26} y1="112" x2={cx + 28} y2="112" stroke="var(--green)" />
                <line x1={cx - 26} y1="112" x2={cx + 28} y2="116" stroke="var(--text-2)" />
                <path d={`M${cx - 8} 128 L${cx - 8} 104`} stroke="var(--amber)" strokeWidth="1" strokeDasharray="2 2" />
                <path d={`M${cx - 2} 128 L${cx - 2} 104`} stroke="var(--amber)" strokeWidth="1" strokeDasharray="2 2" />
              </g>
            )}
            {i === 1 && (
              <g stroke="var(--text)" strokeWidth="1.5" fill="none">
                <circle cx={cx} cy="112" r="17" fill="none" stroke="var(--text)" />
                {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
                  const r = (a * Math.PI) / 180;
                  return (
                    <line
                      key={a}
                      x1={cx + Math.cos(r) * 13}
                      y1={112 + Math.sin(r) * 13}
                      x2={cx + Math.cos(r) * 17}
                      y2={112 + Math.sin(r) * 17}
                      stroke="var(--text-3)"
                      strokeWidth="1"
                    />
                  );
                })}
                <line x1={cx} y1="112" x2={cx + 9} y2="102" stroke="var(--amber)" strokeWidth="1.6" />
                <line x1={cx} y1="129" x2={cx} y2="143" stroke="var(--cyan)" strokeWidth="3" />
                <line x1={cx - 5} y1="143" x2={cx + 5} y2="143" stroke="var(--cyan)" strokeWidth="2" />
              </g>
            )}
            {i === 2 && (
              <g stroke="var(--text)" strokeWidth="1.5" fill="none">
                <path d={`M${cx - 20} 100 L${cx - 20} 126 M${cx + 20} 100 L${cx + 20} 126`} stroke="var(--text-2)" />
                <ellipse cx={cx} cy="100" rx="20" ry="5" stroke="var(--text-2)" />
                <line x1={cx - 16} y1="120" x2={cx + 16} y2="120" stroke="var(--amber)" strokeWidth="2" />
                <line x1={cx} y1="120" x2={cx} y2="136" stroke="var(--amber)" strokeWidth="2" />
                <circle cx={cx} cy="120" r="3" fill="var(--amber)" />
                <line x1={cx} y1="136" x2={cx} y2="143" stroke="var(--text-2)" />
              </g>
            )}
            <text x={cx} y="157" fontSize="10" textAnchor="middle" fill="var(--text)" fontWeight="600">
              {m.name}
            </text>
            <text x={cx} y="169" fontSize="9" textAnchor="middle" fill={m.color}>
              {m.sub}
            </text>
          </g>
        );
      })}

      <rect x="8" y="180" width="344" height="32" rx="6" fill="var(--surface-2)" stroke="var(--red)" strokeWidth="1" />
      <text x="180" y="193" fontSize="10" textAnchor="middle" fill="var(--red)" fontWeight="600">
        マイクロメータは外径用 → すき間測定には使わない
      </text>
      <text x="180" y="206" fontSize="9" textAnchor="middle" fill="var(--text-2)">
        すき間はシックネス・ゲージ、内径はシリンダ・ゲージで測る
      </text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 4. 検査機器と測定（inspect-instruments）                             */
/* ------------------------------------------------------------------ */

function InspectInstrumentsDiagram() {
  const titleId = 'inspect-instruments-title';
  const items = [
    { line1: 'コンプレッション', line2: 'ゲージ', fn: '圧縮圧力', color: 'var(--amber)' },
    { line1: 'タイヤ空気圧', line2: 'ゲージ', fn: 'タイヤの空気圧', color: 'var(--cyan)' },
    { line1: 'ホイール・', line2: 'アライメント・テスタ', fn: 'キャンバ・トー', color: 'var(--cyan)' },
    { line1: '排気ガス', line2: '測定器', fn: 'CO・HC・CO2', color: 'var(--green)' },
    { line1: 'バッテリ', line2: '比重計', fn: '電解液の比重', color: 'var(--amber)' },
    { line1: 'サーキット・', line2: 'テスタ', fn: '電圧・電流・抵抗', color: 'var(--text)' },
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
        検査機器：コンプレッション・ゲージ、タイヤ空気圧ゲージ、ホイール・アライメント・テスタ、排気ガス測定器、バッテリ比重計、サーキット・テスタ
      </title>
      {items.map((it, i) => {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const x = 8 + col * 117;
        const y = 8 + row * 105;
        const cx = x + 55;
        const cy = y + 38;
        return (
          <g key={it.line1 + it.line2}>
            <rect x={x} y={y} width="110" height="98" rx="8" fill="var(--surface-2)" stroke="var(--border)" />

            {i === 0 && (
              <g stroke="var(--text)" strokeWidth="1.5" fill="none">
                <circle cx={cx - 14} cy={cy - 6} r="15" />
                <line x1={cx - 14} y1={cy - 6} x2={cx - 6} y2={cy - 15} stroke="var(--amber)" strokeWidth="1.6" />
                <path d={`M${cx + 1} ${cy + 6} C${cx + 14} ${cy + 6}, ${cx + 16} ${cy + 2}, ${cx + 30} ${cy + 2}`} stroke="var(--cyan)" />
                <path d={`M${cx + 30} ${cy - 4} L${cx + 30} ${cy + 8} M${cx + 34} ${cy - 4} L${cx + 34} ${cy + 8}`} stroke="var(--text-2)" />
              </g>
            )}
            {i === 1 && (
              <g stroke="var(--text)" strokeWidth="1.5" fill="none">
                <circle cx={cx + 8} cy={cy + 2} r="18" stroke="var(--text-2)" />
                <circle cx={cx + 8} cy={cy + 2} r="9" stroke="var(--text-3)" />
                <circle cx={cx - 18} cy={cy - 8} r="11" fill="var(--surface-2)" stroke="var(--cyan)" />
                <line x1={cx - 18} y1={cy - 8} x2={cx - 12} y2={cy - 13} stroke="var(--amber)" strokeWidth="1.6" />
                <line x1={cx - 9} y1={cy - 2} x2={cx + 2} y2={cy + 2} stroke="var(--text)" strokeWidth="2" />
              </g>
            )}
            {i === 2 && (
              <g stroke="var(--text)" strokeWidth="1.5" fill="none">
                <rect x={cx - 20} y={cy - 8} width="14" height="26" rx="3" fill="var(--surface-2)" stroke="var(--text-2)" />
                <line x1={cx - 13} y1={cy - 12} x2={cx - 13} y2={cy + 22} stroke="var(--amber)" strokeWidth="2" />
                <ellipse cx={cx + 16} cy={cy + 8} rx="18" ry="5" stroke="var(--cyan)" strokeDasharray="3 2" />
                <line x1={cx - 2} y1={cy + 2} x2={cx + 26} y2={cy + 2} stroke="var(--amber)" />
                <path d={`M${cx + 26} ${cy - 3} L${cx + 26} ${cy + 7}`} stroke="var(--amber)" />
              </g>
            )}
            {i === 3 && (
              <g stroke="var(--text)" strokeWidth="1.5" fill="none">
                <rect x={cx - 32} y={cy - 16} width="30" height="32" rx="4" stroke="var(--text)" />
                <rect x={cx - 26} y={cy - 10} width="18" height="9" rx="1" stroke="var(--green)" />
                <circle cx={cx - 22} cy={cy + 7} r="2" fill="var(--text-2)" />
                <circle cx={cx - 14} cy={cy + 7} r="2" fill="var(--text-2)" />
                <path d={`M${cx + 12} ${cy - 2} L${cx + 30} ${cy + 2}`} stroke="var(--amber)" />
                <path d={`M${cx + 30} ${cy + 10} q4 -5 8 0 q4 -5 8 0`} stroke="var(--text-3)" />
              </g>
            )}
            {i === 4 && (
              <g stroke="var(--text)" strokeWidth="1.5" fill="none">
                <rect x={cx - 28} y={cy - 6} width="30" height="22" rx="2" stroke="var(--text-2)" />
                <line x1={cx - 22} y1={cy - 6} x2={cx - 22} y2={cy - 12} strokeWidth="2" />
                <line x1={cx - 10} y1={cy - 6} x2={cx - 10} y2={cy - 12} strokeWidth="2" />
                <text x={cx - 19} y={cy + 10} fontSize="9" fill="var(--text-3)" stroke="none">＋</text>
                <text x={cx - 8} y={cy + 10} fontSize="9" fill="var(--text-3)" stroke="none">－</text>
                <rect x={cx + 8} y={cy - 16} width="8" height="32" rx="4" stroke="var(--amber)" />
                <circle cx={cx + 12} cy={cy - 6} r="2" fill="var(--cyan)" stroke="none" />
                <circle cx={cx + 12} cy={cy + 1} r="2" fill="var(--cyan)" stroke="none" />
                <circle cx={cx + 12} cy={cy + 8} r="2" fill="var(--cyan)" stroke="none" />
              </g>
            )}
            {i === 5 && (
              <g stroke="var(--text)" strokeWidth="1.5" fill="none">
                <rect x={cx - 22} y={cy - 16} width="36" height="32" rx="4" />
                <circle cx={cx - 4} cy={cy + 1} r="10" stroke="var(--text-2)" />
                <line x1={cx - 4} y1={cy + 1} x2={cx + 2} y2={cy - 6} stroke="var(--amber)" />
                <path d={`M${cx + 14} ${cy - 10} L${cx + 28} ${cy - 16}`} stroke="var(--red)" />
                <path d={`M${cx + 14} ${cy + 10} L${cx + 28} ${cy + 16}`} stroke="var(--text-2)" />
                <circle cx={cx + 28} cy={cy - 16} r="1.5" fill="var(--red)" stroke="none" />
                <circle cx={cx + 28} cy={cy + 16} r="1.5" fill="var(--text-2)" stroke="none" />
              </g>
            )}

            <text x={cx} y={y + 68} fontSize="9.5" textAnchor="middle" fill="var(--text)" fontWeight="600">
              {it.line1}
            </text>
            <text x={cx} y={y + 80} fontSize="9.5" textAnchor="middle" fill="var(--text)" fontWeight="600">
              {it.line2}
            </text>
            <text x={cx} y={y + 92} fontSize="9" textAnchor="middle" fill={it.color}>
              {it.fn}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* 5. 実技試験（判断等試験）の基礎（inspect-practical）                  */
/* ------------------------------------------------------------------ */

function InspectPracticalDiagram() {
  const titleId = 'inspect-practical-title';
  const stats = [
    { top: '3課題', bottom: '9問（各3問）' },
    { top: '20分', bottom: '試験時間' },
    { top: '60%以上', bottom: '実技の合格' },
    { top: 'CBT', bottom: '判断等試験' },
  ];
  const safe = [
    { label: '保護具', sub: '帽子・靴・メガネ', color: 'var(--cyan)' },
    { label: '指差呼称', sub: '声出し・指差し', color: 'var(--green)' },
    { label: '輪止め・ウマ', sub: 'ジャッキ安全', color: 'var(--amber)' },
    { label: '火気厳禁', sub: '燃料・バッテリ', color: 'var(--red)' },
  ];
  const defsId = 'inspect-practical-arrow';

  return (
    <svg
      viewBox="0 0 360 220"
      width="100%"
      role="img"
      aria-labelledby={titleId}
      fontFamily={JP_FONT}
    >
      <title id={titleId}>
        実技試験（判断等試験）の形式：3課題・9問・20分・60%合格、CBTで適切/不適切を判断、安全作業
      </title>
      <defs>
        <marker
          id={defsId}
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

      <text x="180" y="15" fontSize="11" textAnchor="middle" fill="var(--text)" fontWeight="600">
        実技試験 ＝ 判断等試験（CBT）
      </text>

      {stats.map((s, i) => {
        const x = 8 + i * 87;
        return (
          <g key={s.top}>
            <rect x={x} y="23" width="82" height="42" rx="6" fill="var(--surface-2)" stroke="var(--border)" />
            <text x={x + 41} y="43" fontSize="13" textAnchor="middle" fill="var(--amber)" fontWeight="700">
              {s.top}
            </text>
            <text x={x + 41} y="57" fontSize="9" textAnchor="middle" fill="var(--text-2)">
              {s.bottom}
            </text>
          </g>
        );
      })}

      {/* 判断の流れ */}
      <rect x="8" y="73" width="126" height="64" rx="8" fill="var(--surface-2)" stroke="var(--border)" />
      <text x="71" y="89" fontSize="10" textAnchor="middle" fill="var(--text)">
        作業の様子・図・
      </text>
      <text x="71" y="102" fontSize="10" textAnchor="middle" fill="var(--text)">
        イラストを見る
      </text>
      <rect x="36" y="109" width="70" height="21" rx="3" fill="none" stroke="var(--text-3)" strokeWidth="1" />
      <path d="M44 123 L52 115 L60 121 L68 112 L76 119 L84 114 L96 124" fill="none" stroke="var(--cyan)" strokeWidth="1.2" />
      <text x="71" y="137" fontSize="9" textAnchor="middle" fill="var(--text-3)">
        CBT
      </text>

      <line x1="136" y1="105" x2="150" y2="105" stroke="var(--text-2)" strokeWidth="1.5" markerEnd={`url(#${defsId})`} />

      <rect x="156" y="73" width="94" height="64" rx="8" fill="var(--surface-2)" stroke="var(--green)" />
      <text x="203" y="102" fontSize="18" textAnchor="middle" fill="var(--green)" fontWeight="700">
        ○
      </text>
      <text x="203" y="120" fontSize="10" textAnchor="middle" fill="var(--text)">
        適切
      </text>
      <text x="203" y="133" fontSize="8.5" textAnchor="middle" fill="var(--text-3)">
        正しい作業
      </text>

      <rect x="258" y="73" width="94" height="64" rx="8" fill="var(--surface-2)" stroke="var(--red)" />
      <text x="305" y="102" fontSize="18" textAnchor="middle" fill="var(--red)" fontWeight="700">
        ✕
      </text>
      <text x="305" y="120" fontSize="10" textAnchor="middle" fill="var(--text)">
        不適切
      </text>
      <text x="305" y="133" fontSize="8.5" textAnchor="middle" fill="var(--text-3)">
        危険・誤り
      </text>

      <text x="10" y="154" fontSize="10" fill="var(--text-2)">
        安全作業のポイント
      </text>
      {safe.map((s, i) => {
        const x = 8 + i * 87;
        return (
          <g key={s.label}>
            <rect x={x} y="160" width="82" height="52" rx="7" fill="var(--surface-2)" stroke="var(--border)" />
            {i === 0 && (
              <g stroke={s.color} strokeWidth="1.5" fill="none">
                <path d={`M${x + 41} 167 a9 9 0 0 1 9 9 v3 h-18 v-3 a9 9 0 0 1 9 -9 z`} />
                <line x1={x + 31} y1={179} x2={x + 51} y2={179} />
              </g>
            )}
            {i === 1 && (
              <g stroke={s.color} strokeWidth="1.5" fill="none">
                <line x1={x + 41} y1="179" x2={x + 41} y2="168" />
                <line x1={x + 38} y1="168" x2={x + 44} y2="168" />
                <path d={`M${x + 37} 170 h8 M${x + 39} 170 v6 M${x + 43} 170 v6`} />
              </g>
            )}
            {i === 2 && (
              <g stroke={s.color} strokeWidth="1.5" fill="none">
                <path d={`M${x + 32} 178 L${x + 43} 169 L${x + 40} 169 L${x + 50} 178 Z`} />
                <circle cx={x + 36} cy="181" r="2.5" />
              </g>
            )}
            {i === 3 && (
              <g stroke={s.color} strokeWidth="1.5" fill="none">
                <path d={`M${x + 41} 166 C${x + 35} 173, ${x + 36} 179, ${x + 41} 180 C${x + 46} 179, ${x + 47} 173, ${x + 41} 166 Z`} />
                <line x1={x + 31} y1="166" x2={x + 51} y2="182" />
              </g>
            )}
            <text x={x + 41} y="194" fontSize="10" textAnchor="middle" fill="var(--text)" fontWeight="600">
              {s.label}
            </text>
            <text x={x + 41} y="206" fontSize="8" textAnchor="middle" fill={s.color}>
              {s.sub}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export {
  InspectFlowDiagram,
  InspectToolsDiagram,
  InspectMeasuringDiagram,
  InspectInstrumentsDiagram,
  InspectPracticalDiagram,
};
