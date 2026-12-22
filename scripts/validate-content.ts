/**
 * 内容数据校验（题库 JSON + 阅读章节）。
 * 用法：pnpm validate:content
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { QuizQuestion, ReadingChapter } from '../src/types.ts';

const root = resolve(import.meta.dirname, '..');
const issues: string[] = [];
const warn = (msg: string) => issues.push(msg);

function isNonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0;
}

/* ---------------- 题库 ---------------- */

const qDir = resolve(root, 'src/data/questions');
const qFiles = existsSync(qDir)
  ? readdirSync(qDir).filter((f) => f.endsWith('.json')).sort()
  : [];
const allQuestions: QuizQuestion[] = [];
const seenIds = new Map<string, string>();
const bySource: Record<string, number> = {};
const byKind: Record<string, number> = {};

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
  let fileIssues = 0;
  arr.forEach((q, idx) => {
    const tag = `[questions/${file} #${idx}]`;
    const req = ['id', 'kind', 'source', 'topicJa', 'topicZh', 'stemJa', 'explanationJa', 'explanationZh'] as const;
    for (const key of req) {
      if (!isNonEmptyString(q[key as keyof QuizQuestion])) {
        warn(`${tag} 缺少字段 ${key}`);
        fileIssues++;
      }
    }
    if (!q.id) return;
    if (seenIds.has(q.id)) {
      warn(`${tag} id 重复: ${q.id}（已在 ${seenIds.get(q.id)}）`);
      fileIssues++;
    }
    seenIds.set(q.id, file);
    if (q.kind !== 'ox' && q.kind !== 'choice') {
      warn(`${tag} ${q.id} kind 非法: ${String(q.kind)}`);
      fileIssues++;
    }
    if (q.source !== 'tokutei-1' && q.source !== 'tokutei-2' && q.source !== 'jica-3kyu') {
      warn(`${tag} ${q.id} source 非法: ${String(q.source)}`);
      fileIssues++;
    }
    if (typeof q.answer !== 'number' || !Number.isInteger(q.answer)) {
      warn(`${tag} ${q.id} answer 不是整数`);
      fileIssues++;
    } else if (q.kind === 'ox' && q.answer !== 0 && q.answer !== 1) {
      warn(`${tag} ${q.id} ox answer 必须是 0/1`);
      fileIssues++;
    }
    if (q.kind === 'choice') {
      if (!Array.isArray(q.choices) || q.choices.length !== 4) {
        warn(`${tag} ${q.id} choice 必须有 4 个选项`);
        fileIssues++;
      } else {
        q.choices.forEach((c, ci) => {
          if (!isNonEmptyString(c.ja)) {
            warn(`${tag} ${q.id} choices[${ci}].ja 为空`);
            fileIssues++;
          }
        });
        if (q.answer < 0 || q.answer > 3) {
          warn(`${tag} ${q.id} choice answer 超出 0-3`);
          fileIssues++;
        }
      }
    }
    if (q.source === 'jica-3kyu') {
      if ('stemZh' in q && q.stemZh) {
        warn(`${tag} ${q.id} 过去问题目不应带 stemZh（题目不翻译）`);
        fileIssues++;
      }
      if (Array.isArray(q.choices) && q.choices.some((c) => 'zh' in c && c.zh)) {
        warn(`${tag} ${q.id} 过去问选项不应带 zh（题目不翻译）`);
        fileIssues++;
      }
    }
    if (!Array.isArray(q.vocab) || q.vocab.length < 1) {
      warn(`${tag} ${q.id} vocab 至少 1 个`);
      fileIssues++;
    } else {
      q.vocab.forEach((v, vi) => {
        if (!isNonEmptyString(v.term) || !isNonEmptyString(v.zh)) {
          warn(`${tag} ${q.id} vocab[${vi}] 缺少 term/zh`);
          fileIssues++;
        }
      });
    }
  });
  console.log(
    `题库 ${file.padEnd(24)} ${String(arr.length).padStart(3)} 题${fileIssues ? `  ⚠ ${fileIssues} 处问题` : '  ✓'}`,
  );
  allQuestions.push(...arr);
  for (const q of arr) {
    bySource[q.source] = (bySource[q.source] ?? 0) + 1;
    byKind[q.kind] = (byKind[q.kind] ?? 0) + 1;
  }
}

console.log(
  `题库合计: ${allQuestions.length} 题 | 来源 ${JSON.stringify(bySource)} | 题型 ${JSON.stringify(byKind)}`,
);

/* ---------------- 交互式图示注册表 ---------------- */

const interactiveDir = resolve(root, 'src/components/interactives');
const interactiveKeysFile = resolve(interactiveDir, 'keys.ts');
const interactiveKeysFromKeysTs = new Set<string>();
const interactiveKeysFromMaps = new Set<string>();
const INTERACTIVE_KINDS = new Set(['canvas', 'state', 'game']);

if (existsSync(interactiveKeysFile)) {
  const src = readFileSync(interactiveKeysFile, 'utf8');
  const m = src.match(/INTERACTIVE_KEYS\s*=\s*\[([\s\S]*?)\]/);
  if (m) {
    for (const s of m[1].matchAll(/['"]([^'"]+)['"]/g)) interactiveKeysFromKeysTs.add(s[1]);
  }
}
const mapsDir = resolve(interactiveDir, 'maps');
if (existsSync(mapsDir)) {
  for (const f of readdirSync(mapsDir).filter((n) => n.endsWith('.tsx'))) {
    const src = readFileSync(resolve(mapsDir, f), 'utf8');
    // 抓取 `export default { 'key': Component, ... }` 里的对象字面量键（容许 satisfies / ; 结尾）
    const def = src.match(/export\s+default\s+\{([\s\S]*?)\}\s*(?:satisfies[\s\S]*?|;|$)/m);
    if (!def) continue;
    for (const s of def[1].matchAll(/['"]([^'"]+)['"]\s*:/g)) interactiveKeysFromMaps.add(s[1]);
  }
}
for (const k of interactiveKeysFromMaps) {
  if (!interactiveKeysFromKeysTs.has(k)) {
    warn(`[interactives] maps/*.tsx 注册了未在 keys.ts 声明的 key: ${k}`);
  }
}
for (const k of interactiveKeysFromKeysTs) {
  if (!interactiveKeysFromMaps.has(k)) {
    warn(`[interactives] keys.ts 声明了但 maps/*.tsx 未注册的 key: ${k}`);
  }
}
const interactiveKeys = new Set<string>([...interactiveKeysFromKeysTs, ...interactiveKeysFromMaps]);
console.log(
  `交互注册表: keys.ts ${interactiveKeysFromKeysTs.size} 个 | maps ${interactiveKeysFromMaps.size} 个 | 合计 ${interactiveKeys.size} 个`,
);

/* ---------------- 章节 ---------------- */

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
  const unitIds = new Set<string>();
  const checkIds = new Set<string>();
  for (const unit of chapter.units) {
    const tag = `[chapters/${name} ${unit.id}]`;
    if (unitIds.has(unit.id)) warn(`${tag} unit id 重复`);
    unitIds.add(unit.id);
    for (const key of ['id', 'titleJa', 'titleZh', 'bodyJa', 'bodyZh'] as const) {
      if (!isNonEmptyString(unit[key])) warn(`${tag} 缺少 ${key}`);
    }
    if (!isNonEmptyString(unit.diagram)) warn(`${tag} 缺少 diagram key`);
    if (!isNonEmptyString(unit.diagramCaptionJa) || !isNonEmptyString(unit.diagramCaptionZh)) {
      warn(`${tag} 缺少 diagram 标题`);
    }
    const jaParas = (unit.bodyJa ?? '').split('\n\n').filter((p) => p.trim());
    const zhParas = (unit.bodyZh ?? '').split('\n\n').filter((p) => p.trim());
    if (jaParas.length !== zhParas.length) {
      warn(`${tag} bodyJa(${jaParas.length}段) 与 bodyZh(${zhParas.length}段) 段落数不一致`);
    }
    if (jaParas.length < 3) warn(`${tag} bodyJa 少于 3 段`);
    if (!unit.pretest || !isNonEmptyString(unit.pretest.stemJa) || !isNonEmptyString(unit.pretest.stemZh)) {
      warn(`${tag} pretest 不完整`);
    }
    if (!Array.isArray(unit.checks) || unit.checks.length !== 2) {
      warn(`${tag} checks 必须恰好 2 道`);
    } else {
      for (const check of unit.checks) {
        if (!isNonEmptyString(check.id)) warn(`${tag} check 缺少 id`);
        if (checkIds.has(check.id)) warn(`${tag} check id 重复: ${check.id}`);
        checkIds.add(check.id);
        if (check.kind === 'ox' && check.answer !== 0 && check.answer !== 1) {
          warn(`${tag} ${check.id} ox answer 必须 0/1`);
        }
        if (!isNonEmptyString(check.stemJa) || !isNonEmptyString(check.stemZh) || !isNonEmptyString(check.explanationZh)) {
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
    if (unit.interactive !== undefined) {
      const spec = unit.interactive;
      if (typeof spec !== 'object' || spec === null) {
        warn(`${tag} interactive 不是对象`);
      } else {
        if (!isNonEmptyString(spec.key)) {
          warn(`${tag} interactive.key 必须是非空字符串`);
        } else if (!interactiveKeys.has(spec.key)) {
          warn(`${tag} interactive.key 不在交互注册表中: ${spec.key}`);
        }
        if (!INTERACTIVE_KINDS.has(String(spec.kind))) {
          warn(`${tag} interactive.kind 非法: ${String(spec.kind)}（应为 canvas/state/game）`);
        }
        if (spec.checkId !== undefined) {
          if (!isNonEmptyString(spec.checkId)) {
            warn(`${tag} interactive.checkId 必须是非空字符串`);
          } else if (!Array.isArray(unit.checks) || !unit.checks.some((c) => c.id === spec.checkId)) {
            warn(`${tag} interactive.checkId 不存在于该单元 checks: ${spec.checkId}`);
          }
        }
      }
    }
  }
  console.log(
    `章节 ${String(chapter.order).padStart(2)} ${chapter.id.padEnd(12)} ${String(chapter.units.length).padStart(2)} 单元  ${issues.length === before ? '✓' : `⚠ ${issues.length - before} 处问题`}`,
  );
  chapters.push(chapter);
}

const chapterIds = new Set<string>();
const allUnitIds = new Set<string>();
const allCheckIds = new Set<string>();
for (const c of chapters) {
  if (chapterIds.has(c.id)) warn(`chapter id 重复: ${c.id}`);
  chapterIds.add(c.id);
  for (const u of c.units ?? []) {
    if (allUnitIds.has(u.id)) warn(`unit id 跨章节重复: ${u.id}`);
    allUnitIds.add(u.id);
    for (const chk of u.checks ?? []) {
      if (allCheckIds.has(chk.id)) warn(`check id 跨章节重复: ${chk.id}`);
      allCheckIds.add(chk.id);
    }
  }
}

console.log(
  `章节合计: ${chapters.length} 章 / ${allUnitIds.size} 单元 / ${allCheckIds.size} 道阅读自测`,
);

if (issues.length) {
  console.error(`\n发现 ${issues.length} 处问题：`);
  for (const issue of issues.slice(0, 80)) console.error(` - ${issue}`);
  if (issues.length > 80) console.error(` … 另有 ${issues.length - 80} 处`);
  process.exit(1);
}
console.log('\n内容校验全部通过 ✓');
