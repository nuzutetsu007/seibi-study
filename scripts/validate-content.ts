/**
 * 内容基线与场景注册校验。
 * 用法：pnpm validate:content
 *
 * 校验项：
 *  1. src/data、src/types.ts、src/assets/figures 与 scripts/content-manifest.json 的 sha256 完全一致，
 *     不多也不少文件。
 *  2. 若旧版 web 项目存在（../web 或 /home/hashira/code/seibi/web，可用 SEIBI_OLD_WEB 覆盖），
 *     逐文件对比旧版 src/data、src/types.ts、src/assets/figures：任何差异 / 缺失 / 多出即失败。
 *  3. 数量：8 章、38 单元、76 道阅读自测、160 道题（官方 ○× 30 + 4択 40、JICA 90）。
 *  4. src/three/scenes/registry.ts 注册了 engine-01…engine-05 与 garage。
 *  5. src/three/scenes/units/<unitId>.ts 自动注册的单元场景（可为空目录）：检查 export default 与 id 匹配。
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { QuizQuestion, ReadingChapter } from '../src/types.ts';

const root = resolve(import.meta.dirname, '..');
const issues: string[] = [];
const warn = (msg: string) => issues.push(msg);

const EXPECTED = {
  chapters: 8,
  units: 38,
  checks: 76,
  questions: 160,
  official: 30,
  officialChoice: 40,
  jica: 90,
};

function isNonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0;
}

function toPosix(p: string): string {
  return p.split(sep).join('/');
}

function walkFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full));
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

function sha256(file: string): string {
  return createHash('sha256').update(readFileSync(file)).digest('hex');
}

/* ------------------------------------------------------------------ */
/* 1. manifest 哈希校验                                                */
/* ------------------------------------------------------------------ */

interface ManifestEntry {
  path: string;
  sha256: string;
  bytes: number;
}
interface Manifest {
  files: ManifestEntry[];
}

const manifestPath = resolve(root, 'scripts/content-manifest.json');
const manifest: Manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const manifestPaths = new Set(manifest.files.map((entry) => entry.path));

let hashOk = 0;
for (const entry of manifest.files) {
  const full = resolve(root, entry.path);
  if (!existsSync(full)) {
    warn(`[manifest] 缺少文件: ${entry.path}`);
    continue;
  }
  const stat = statSync(full);
  if (stat.size !== entry.bytes) {
    warn(`[manifest] 大小不一致: ${entry.path}（期望 ${entry.bytes}，实际 ${stat.size}）`);
  }
  const actual = sha256(full);
  if (actual !== entry.sha256) {
    warn(`[manifest] sha256 不一致: ${entry.path}`);
  } else if (stat.size === entry.bytes) {
    hashOk++;
  }
}

/** 当前实际存在的基线文件（src/data/** + src/types.ts + src/assets/figures/**） */
const actualBaseline = [
  ...walkFiles(resolve(root, 'src/data')),
  resolve(root, 'src/types.ts'),
  ...walkFiles(resolve(root, 'src/assets/figures')),
]
  .filter((f) => existsSync(f))
  .map((f) => toPosix(relative(root, f)));

for (const rel of actualBaseline) {
  if (!manifestPaths.has(rel)) {
    warn(`[manifest] 清单外的额外文件: ${rel}（内容基线不允许新增文件）`);
  }
}

console.log(
  `清单校验: ${hashOk}/${manifest.files.length} 个文件哈希一致${issues.length ? ` · ⚠ ${issues.length} 处问题` : ' ✓'}`,
);

/* ------------------------------------------------------------------ */
/* 2. 与旧版逐文件对比                                                 */
/* ------------------------------------------------------------------ */

const oldCandidates = [
  process.env.SEIBI_OLD_WEB,
  resolve(root, '../web'),
  '/home/hashira/code/seibi/web',
].filter((p): p is string => Boolean(p));
const oldWeb = oldCandidates.find(
  (dir) => existsSync(join(dir, 'src/data')) && existsSync(join(dir, 'src/types.ts')),
);

if (!oldWeb) {
  console.log('旧版对比: 未找到旧版 web 目录（跳过逐文件对比）');
} else {
  const pairs: { label: string; oldDir: string | null; newDir: string | null; file?: string }[] = [
    {
      label: 'src/data',
      oldDir: join(oldWeb, 'src/data'),
      newDir: resolve(root, 'src/data'),
    },
    {
      label: 'src/assets/figures',
      oldDir: join(oldWeb, 'src/assets/figures'),
      newDir: resolve(root, 'src/assets/figures'),
    },
    { label: 'src/types.ts', oldDir: null, newDir: null, file: 'src/types.ts' },
  ];

  let compared = 0;
  for (const pair of pairs) {
    if (pair.file) {
      const oldFile = join(oldWeb, pair.file);
      const newFile = resolve(root, pair.file);
      compared++;
      if (!existsSync(oldFile)) {
        warn(`[old-diff] 旧版缺少 ${pair.file}`);
      } else if (!existsSync(newFile)) {
        warn(`[old-diff] 新版缺少 ${pair.file}`);
      } else if (sha256(oldFile) !== sha256(newFile)) {
        warn(`[old-diff] ${pair.file} 与旧版不一致`);
      }
      continue;
    }
    const oldFiles = walkFiles(pair.oldDir as string)
      .map((f) => toPosix(relative(pair.oldDir as string, f)))
      .sort();
    const newFiles = walkFiles(pair.newDir as string)
      .map((f) => toPosix(relative(pair.newDir as string, f)))
      .sort();
    const oldSet = new Set(oldFiles);
    const newSet = new Set(newFiles);
    for (const rel of oldFiles) {
      compared++;
      if (!newSet.has(rel)) {
        warn(`[old-diff] 新版缺少 ${pair.label}/${rel}`);
      } else if (sha256(join(pair.oldDir as string, rel)) !== sha256(join(pair.newDir as string, rel))) {
        warn(`[old-diff] ${pair.label}/${rel} 与旧版不一致`);
      }
    }
    for (const rel of newFiles) {
      if (!oldSet.has(rel)) warn(`[old-diff] 新版多出 ${pair.label}/${rel}（旧版没有）`);
    }
  }
  const before = issues.filter((i) => i.startsWith('[old-diff]')).length;
  console.log(
    `旧版对比: ${oldWeb} · 比对 ${compared} 个文件${before ? ` · ⚠ ${before} 处差异` : ' · 逐字节一致 ✓'}`,
  );
}

/* ------------------------------------------------------------------ */
/* 3. 题库数量与结构                                                   */
/* ------------------------------------------------------------------ */

const qDir = resolve(root, 'src/data/questions');
const qFiles = existsSync(qDir)
  ? readdirSync(qDir).filter((f) => f.endsWith('.json')).sort()
  : [];
const allQuestions: QuizQuestion[] = [];
const seenQuestionIds = new Map<string, string>();
const bySource: Record<string, number> = {};
const byKind: Record<string, number> = {};
const byFile: Record<string, number> = {};

for (const file of qFiles) {
  let data: unknown;
  try {
    data = JSON.parse(readFileSync(resolve(qDir, file), 'utf8'));
  } catch (err) {
    warn(`[questions/${file}] JSON 解析失败: ${String(err)}`);
    continue;
  }
  if (!Array.isArray(data)) {
    warn(`[questions/${file}] 顶层不是数组`);
    continue;
  }
  const arr = data as QuizQuestion[];
  byFile[file] = arr.length;
  arr.forEach((q, idx) => {
    const tag = `[questions/${file} #${idx}]`;
    for (const key of ['id', 'kind', 'source', 'topicJa', 'topicZh', 'stemJa', 'explanationJa', 'explanationZh'] as const) {
      if (!isNonEmptyString(q[key as keyof QuizQuestion])) warn(`${tag} 缺少字段 ${key}`);
    }
    if (!q.id) return;
    if (seenQuestionIds.has(q.id)) warn(`${tag} id 重复: ${q.id}`);
    seenQuestionIds.set(q.id, file);
    if (q.kind !== 'ox' && q.kind !== 'choice') warn(`${tag} ${q.id} kind 非法: ${String(q.kind)}`);
    if (q.source !== 'tokutei-1' && q.source !== 'tokutei-2' && q.source !== 'jica-3kyu') {
      warn(`${tag} ${q.id} source 非法: ${String(q.source)}`);
    }
    if (q.kind === 'choice') {
      if (!Array.isArray(q.choices) || q.choices.length !== 4) warn(`${tag} ${q.id} 必须有 4 个选项`);
      else if (q.answer < 0 || q.answer > 3) warn(`${tag} ${q.id} answer 超出 0-3`);
    } else if (q.answer !== 0 && q.answer !== 1) {
      warn(`${tag} ${q.id} ox answer 必须是 0/1`);
    }
    if (!Array.isArray(q.vocab) || q.vocab.length < 1) warn(`${tag} ${q.id} vocab 至少 1 个`);
  });
  allQuestions.push(...arr);
  for (const q of arr) {
    bySource[q.source] = (bySource[q.source] ?? 0) + 1;
    byKind[q.kind] = (byKind[q.kind] ?? 0) + 1;
  }
}

const jicaCount = allQuestions.filter((q) => q.source === 'jica-3kyu').length;
const officialCount =
  (byFile['official-1.json'] ?? 0) + (byFile['official-2.json'] ?? 0);

console.log(
  `题库: ${allQuestions.length} 题 | 官方 ${officialCount}（1号○× ${byFile['official-1.json'] ?? 0} + 2号4択 ${byFile['official-2.json'] ?? 0}）| JICA ${jicaCount}`,
);

if (allQuestions.length !== EXPECTED.questions) {
  warn(`[counts] 题目总数应为 ${EXPECTED.questions}，实际 ${allQuestions.length}`);
}
if ((byFile['official-1.json'] ?? 0) !== EXPECTED.official) {
  warn(`[counts] official-1.json 应为 ${EXPECTED.official} 题，实际 ${byFile['official-1.json'] ?? 0}`);
}
if ((byFile['official-2.json'] ?? 0) !== EXPECTED.officialChoice) {
  warn(
    `[counts] official-2.json 应为 ${EXPECTED.officialChoice} 题，实际 ${byFile['official-2.json'] ?? 0}`,
  );
}
if (jicaCount !== EXPECTED.jica) {
  warn(`[counts] JICA 过去问应为 ${EXPECTED.jica} 题，实际 ${jicaCount}`);
}

/* ------------------------------------------------------------------ */
/* 4. 章节 / 单元 / 自测                                               */
/* ------------------------------------------------------------------ */

const chapterDir = resolve(root, 'src/data/chapters');
const chapterFiles: string[] = [];
if (existsSync(resolve(chapterDir, 'engine.ts'))) chapterFiles.push(resolve(chapterDir, 'engine.ts'));
const modulesDir = resolve(chapterDir, 'modules');
if (existsSync(modulesDir)) {
  for (const f of readdirSync(modulesDir).filter((n) => n.endsWith('.ts')).sort()) {
    chapterFiles.push(resolve(modulesDir, f));
  }
}

async function loadChapter(file: string): Promise<ReadingChapter | undefined> {
  try {
    const mod = (await import(pathToFileURL(file).href)) as {
      default?: ReadingChapter;
      engineChapter?: ReadingChapter;
    };
    return mod.default ?? mod.engineChapter;
  } catch (err) {
    warn(`[chapters/${file.split('/').at(-1)}] 加载失败: ${String(err).slice(0, 300)}`);
    return undefined;
  }
}

const chapters: ReadingChapter[] = [];
for (const file of chapterFiles) {
  const chapter = await loadChapter(file);
  if (!chapter) continue;
  const name = file.split('/').at(-1);
  const before = issues.length;
  if (!isNonEmptyString(chapter.id) || !isNonEmptyString(chapter.titleJa) || !isNonEmptyString(chapter.titleZh)) {
    warn(`[chapters/${name}] 缺少 chapter id / title`);
  }
  if (!Array.isArray(chapter.units) || chapter.units.length === 0) {
    warn(`[chapters/${name}] units 为空`);
    chapters.push(chapter);
    continue;
  }
  for (const unit of chapter.units) {
    const tag = `[chapters/${name} ${unit.id}]`;
    for (const key of ['id', 'titleJa', 'titleZh', 'bodyJa', 'bodyZh'] as const) {
      if (!isNonEmptyString(unit[key])) warn(`${tag} 缺少 ${key}`);
    }
    const jaParas = (unit.bodyJa ?? '').split('\n\n').filter((p) => p.trim());
    const zhParas = (unit.bodyZh ?? '').split('\n\n').filter((p) => p.trim());
    if (jaParas.length !== zhParas.length) {
      warn(`${tag} bodyJa(${jaParas.length}段) 与 bodyZh(${zhParas.length}段) 段落数不一致`);
    }
    if (!unit.pretest || !isNonEmptyString(unit.pretest.stemJa) || !isNonEmptyString(unit.pretest.stemZh)) {
      warn(`${tag} pretest 不完整`);
    }
    if (!Array.isArray(unit.checks) || unit.checks.length !== 2) {
      warn(`${tag} checks 必须恰好 2 道`);
    } else {
      for (const check of unit.checks) {
        if (!isNonEmptyString(check.id)) warn(`${tag} check 缺少 id`);
        if (
          !isNonEmptyString(check.stemJa) ||
          !isNonEmptyString(check.stemZh) ||
          !isNonEmptyString(check.explanationZh)
        ) {
          warn(`${tag} ${check.id} 字段不完整`);
        }
      }
    }
    if (!unit.feynman || !Array.isArray(unit.feynman.keyPoints) || unit.feynman.keyPoints.length === 0) {
      warn(`${tag} feynman 不完整`);
    }
    if (!Array.isArray(unit.keywords) || unit.keywords.length < 3) {
      warn(`${tag} keywords 少于 3 个`);
    }
  }
  console.log(
    `章节 ${String(chapter.order).padStart(2)} ${chapter.id.padEnd(10)} ${String(chapter.units.length).padStart(2)} 单元  ${
      issues.length === before ? '✓' : `⚠ ${issues.length - before} 处问题`
    }`,
  );
  chapters.push(chapter);
}

const chapterIds = new Set<string>();
const allUnitIds = new Set<string>();
const allCheckIds = new Set<string>();
for (const chapter of chapters) {
  if (chapterIds.has(chapter.id)) warn(`chapter id 重复: ${chapter.id}`);
  chapterIds.add(chapter.id);
  for (const unit of chapter.units ?? []) {
    if (allUnitIds.has(unit.id)) warn(`unit id 跨章节重复: ${unit.id}`);
    allUnitIds.add(unit.id);
    for (const check of unit.checks ?? []) {
      if (!isNonEmptyString(check.id)) continue;
      if (allCheckIds.has(check.id)) warn(`check id 跨章节重复: ${check.id}`);
      allCheckIds.add(check.id);
    }
  }
}

console.log(`章节合计: ${chapters.length} 章 / ${allUnitIds.size} 单元 / ${allCheckIds.size} 道阅读自测`);

if (chapters.length !== EXPECTED.chapters) {
  warn(`[counts] 章节应为 ${EXPECTED.chapters}，实际 ${chapters.length}`);
}
if (allUnitIds.size !== EXPECTED.units) {
  warn(`[counts] 单元应为 ${EXPECTED.units}，实际 ${allUnitIds.size}`);
}
if (allCheckIds.size !== EXPECTED.checks) {
  warn(`[counts] 阅读自测应为 ${EXPECTED.checks}，实际 ${allCheckIds.size}`);
}

/* ------------------------------------------------------------------ */
/* 5. 场景注册表                                                       */
/* ------------------------------------------------------------------ */

const REQUIRED_SCENES = ['engine-01', 'engine-02', 'engine-03', 'engine-04', 'engine-05', 'garage'];
const registryFile = resolve(root, 'src/three/scenes/registry.ts');

if (!existsSync(registryFile)) {
  warn('[scenes] 缺少 src/three/scenes/registry.ts');
} else {
  const src = readFileSync(registryFile, 'utf8');
  const block = src.match(/SCENE_REGISTRY\s*(?::[^=]+)?=\s*\{([\s\S]*?)\};/);
  const keys = new Set<string>();
  if (block) {
    for (const m of block[1].matchAll(/['"]?([A-Za-z0-9_-]+)['"]?\s*:/g)) keys.add(m[1]);
  } else {
    warn('[scenes] registry.ts 中找不到 SCENE_REGISTRY 对象字面量');
  }
  const missing = REQUIRED_SCENES.filter((id) => !keys.has(id));
  if (missing.length > 0) {
    warn(`[scenes] SCENE_REGISTRY 缺少: ${missing.join(', ')}`);
  }
  console.log(
    `场景注册表: ${keys.size} 个场景 [${[...keys].join(', ')}]${missing.length ? ' · ⚠ 缺少场景' : ' ✓'}`,
  );
}

/* ------------------------------------------------------------------ */
/* 5b. 自动注册的单元场景（src/three/scenes/units/<unitId>.ts）         */
/* ------------------------------------------------------------------ */

const unitsDir = resolve(root, 'src/three/scenes/units');
const unitSceneFiles = existsSync(unitsDir)
  ? readdirSync(unitsDir)
      .filter((f) => f.endsWith('.ts'))
      .sort()
  : [];
const unitSceneIds: string[] = [];

for (const file of unitSceneFiles) {
  const unitId = file.replace(/\.ts$/, '');
  const src = readFileSync(join(unitsDir, file), 'utf8');
  if (!/export\s+default\b/.test(src)) {
    warn(`[scenes/units] ${file} 缺少 export default（SceneDefinition），不会被自动注册`);
    continue;
  }
  const escaped = unitId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (!new RegExp(`id\\s*:\\s*['"]${escaped}['"]`).test(src)) {
    warn(`[scenes/units] ${file} 的 definition.id 必须等于文件名（${unitId}），否则会被 registry 跳过`);
    continue;
  }
  unitSceneIds.push(unitId);
}

console.log(
  unitSceneIds.length > 0
    ? `单元场景（自动注册）: ${unitSceneIds.length} 个 [${unitSceneIds.join(', ')}] ✓`
    : '单元场景（自动注册）: 0 个（src/three/scenes/units/ 为空，构建照常通过）',
);

/* ------------------------------------------------------------------ */
/* 汇总                                                                */
/* ------------------------------------------------------------------ */

if (issues.length) {
  console.error(`\n发现 ${issues.length} 处问题：`);
  for (const issue of issues.slice(0, 60)) console.error(` - ${issue}`);
  if (issues.length > 60) console.error(` … 另有 ${issues.length - 60} 处`);
  process.exit(1);
}

console.log('\n内容基线校验全部通过 ✓');
