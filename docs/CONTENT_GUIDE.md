# 内容制作指南（给内容 subagent）

项目：`/home/hashira/Downloads/seibi/web`。iPhone 优先暗色 PWA，面向从零开始备考「特定技能1号 自動車整備 学科」的学习者。

## 通用硬规则

- 只写 TypeScript / TSX（`.ts` / `.tsx`）与 JSON；**禁止 Python**；禁止 `.js/.jsx/.mjs/.cjs`。
- **不要运行 `pnpm build` / `pnpm build:single` / git 操作**；自检用 `cd /home/hashira/Downloads/seibi/web && pnpm typecheck`（若报错来自别的 subagent 正在写的文件，忽略，只需保证自己的文件无错）。
- **只改你被分配的文件**；共享文件（types、index、css、UI、package.json）一律不要动。
- **省 token**：只读你被指定的资料文件与契约文件；不要读整个题库、其它章节或整本 PDF。需要大文件时用 `rg -n` 定位再 `sed -n` 取片段。不要扩写无关内容。
- 技术内容必须准确；拿不准的宁可写保守/基础表述。面向零基础，日语 N4–N3 左右。

## 阅读章节契约（`ReadingChapter`）

字段定义以 `src/types.ts` 为准（先读它）。每个新章节一个文件：

- 路径：`src/data/chapters/modules/<chapter-file>.ts`
- `export default chapter satisfies ReadingChapter`（或 `const chapter: ReadingChapter = {...}; export default chapter;`）
- 不修改 `src/data/chapters/index.ts`（已用 `import.meta.glob('./modules/*.ts')` 自动汇总）

每个单元 `ReadingUnit` 必填：
- `id`、`order`、`titleJa`、`titleZh`、`minutes`（4–6）
- `diagram`：必须是本单元 SVG 组件的 key；`diagramCaptionJa` / `diagramCaptionZh`
- `bodyJa`：3–5 段（`\n\n` 分隔），关键汉字用 `漢字《かんじ》` 标振假名；片假名可括注英文如 `ウォータ・ジャケット（water jacket）`
- `bodyZh`：与 `bodyJa` 段落数一一对应的中文翻译（自然、准确，不复述日文假名）
- `pretest`：1 道读前预判 ○×（`answer: true` = ○，`false` = ✕），含 `stemJa`、`stemZh`、`explanationZh`
- `checks`：恰好 2 道 ○×（`id: '<unit-id>-c1'` / `'-c2'`，`kind: 'ox'`，`answer: 1`=○ / `0`=✕），含 `stemJa`、`stemZh`、`explanationJa`、`explanationZh`、`vocab`（至少 1 个）；必须能由本单元正文推出，技术准确
- `feynman`：`promptJa`、`promptZh`、`keyPoints: string[]`（3–5 条中文要点）
- `keywords`：4–6 个 `VocabItem`（`term`, `zh`, 汉字词给 `kana`, 外来语给 `en`, 可加 `note`）

章节对象：`id`、`order`、`titleJa`、`titleZh`、`summaryZh`、`units: ReadingUnit[]`（按 order 排）。

### 阅读 SVG 图示

- 组件文件：`src/components/diagrams/<chapter-file>.tsx`，手写 React SVG，**不引外链图片/字体/依赖**。
- 映射文件：`src/components/diagrams/maps/<chapter-file>.tsx`：
  ```tsx
  import type { ComponentType } from 'react';
  import { DiagramA, DiagramB } from '../<chapter-file>';
  const DIAGRAMS: Record<string, ComponentType> = {
    '<diagram-key-a>': DiagramA,
    '<diagram-key-b>': DiagramB,
  };
  export default DIAGRAMS;
  ```
  不修改 `src/components/diagrams/index.tsx`（已自动 glob 汇总）。
- 每张图：`viewBox="0 0 360 220"` 左右，`width="100%"` 自适应，`role="img"` + `aria-labelledby` + `<title>`；marker/clipPath 等 id 加章节前缀避免冲突。
- 图内文字以日语为主，viewBox 内字号 10–13，标签不要过密（手机 390px 宽可读）。
- 颜色只用 CSS 变量：`var(--text)`（主线条）、`var(--text-2)`（次要）、`var(--text-3)`（弱）、`var(--amber)`（重点/流动/热）、`var(--cyan)`（术语/流体/冷）、`var(--green)` / `var(--red)`（区分）、`var(--surface-2)`（填充）、`var(--border)`（描边）。透明背景，不要亮色大底。
- 图类型建议：结构剖面示意、流程图/回路图、对比图。简洁但技术正确（箭头方向、部件位置要对）。
- 参考现有风格：`src/components/diagrams/engine.tsx`（不要整文件读完，扫前 80 行看约定即可）。

## 题库契约（`QuizQuestion`）

**题目呈现必须与考试一致**：
- 题干只用日文原文 `stemJa`；选项只用日文原文 `choices[].ja`。
- **不要写 `stemZh`，不要写 `choices[].zh`**（题目不翻译；解析才双语）。
- 保留原试卷题型：原卷是 4択就 `kind: 'choice'`（4 个选项），是 ○× 就 `kind: 'ox'`；**不要改写题型、不要改写题干含义**，只清理 PDF 抽取噪声（多余空格、散落的振假名碎片、明显 OCR 错字按上下文修正）。
- 解析答完后才显示：`explanationZh`（中文解析，准确、点出正确项为何正确/其它项为何错）+ `explanationJa`（1–3 句日文）。
- `vocab`：1–3 个本题关键技能词，`term` 日文原文、`zh` 中文、汉字词给 `kana`、外来语给 `en`。
- 字段：`id, kind, source, sourceLabel, no, topicJa, topicZh, stemJa, choices?, answer, explanationJa, explanationZh, vocab, difficulty`。
  - `answer`：choice 为 0-based 索引（原卷 1–4 → 0–3）；ox 为 1=○ / 0=✕。
  - 依赖插图才能作答的题（写着「図」「図A」但资料里没有图）：跳过不输出，并在回报中列出原题号；`no` 保留原卷题号。
- 输出文件：`src/data/questions/<assigned>.json`，格式为 `QuizQuestion[]` 的纯 JSON 数组（2 空格缩进）。不需要改任何汇总文件（`officialQuestions.ts` 已用 glob 自动读取）。
- 校验：可用 `node -e "const q=JSON.parse(require('fs').readFileSync('src/data/questions/<file>.json','utf8')); ..."` 自查字段、id 唯一、答案范围。

## 可用参考资料（只读需要的部分）

- `src/types.ts`（字段契约）
- `.sources/<assigned>.md`（已由 PDF 转成 markdown 的题目 + 答案；含 PDF 抽取噪声，务必清洗）
- `.sources/exam-overview.md`（考试概要）
- `.sources/d-words.md`（JICA 自動車整備の日本語，208KB，按需 `rg` 查词）
- `.sources/safety.md`（安全卫生教材）
- 不要读 `src/data/questions/*.json` 里的其它题库文件，不要读别的章节。

## 回报

完成后用中文简报：文件清单、单元/题量、跳过内容、自检结果、存疑点。不要动 git。
