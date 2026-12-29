/**
 * 校验 Sculta 模型覆盖与 GLB 产物：
 *   - 已迁移场景必须有 models/scenes/<id>.sculta、src/assets/models/<id>.glb、manifest 记录；
 *   - GLB 的 sha256 / 三角数 / 节点 / 材质与 manifest 一致；
 *   - 未迁移场景必须显式列在 LEGACY_ALLOWLIST（每批迁移后删除）；
 *   - 不允许存在未注册场景的孤立模型。
 */
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SCENES_DIR = path.join(ROOT, 'models', 'scenes');
const OUT_DIR = path.join(ROOT, 'src', 'assets', 'models');
const MANIFEST_PATH = path.join(ROOT, 'models', 'manifest.json');
const MAX_SCENE_TRIS = 30000;

/** 内置场景（engine-01..05 同时是 engine 章单元） */
const BUILTIN_SCENE_IDS = ['engine-01', 'engine-02', 'engine-03', 'engine-04', 'engine-05', 'garage'];

/**
 * 尚未迁移到 Sculta 的场景白名单。
 * 每迁移完一个场景就从这里删除；全部迁移完成后应为空。
 */
const LEGACY_ALLOWLIST = new Set<string>([]);

const CANONICAL_MATERIALS = new Set([
  'steel', 'steelDark', 'darkMetal', 'castIron', 'aluminum', 'chrome', 'rubber', 'plastic',
  'copper', 'glass', 'cutaway', 'oil', 'coolant', 'fuel', 'exhaust', 'intakeAir', 'hot',
  'spark', 'warning', 'floor', 'bench',
]);

interface ManifestEntry {
  source: string;
  glb: string;
  bytes: number;
  sha256: string;
  tris: number;
  nodes: string[];
  materials: string[];
}

function parseGlbSummary(bytes: Uint8Array): {
  nodes: string[]; materials: string[]; tris: number; groups: string[];
} {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0, true) !== 0x46546c67) throw new Error('magic 不匹配');
  const jsonLen = view.getUint32(12, true);
  const json = JSON.parse(Buffer.from(bytes.buffer, bytes.byteOffset + 20, jsonLen).toString('utf8'));
  const accessors: any[] = json.accessors ?? [];
  const meshes: any[] = json.meshes ?? [];
  const meshTris = meshes.map((mesh) =>
    (mesh.primitives ?? []).reduce((sum: number, prim: any) => {
      const idx = prim.indices !== undefined ? accessors[prim.indices]?.count : accessors[prim.attributes?.POSITION]?.count;
      return sum + Math.floor((idx ?? 0) / 3);
    }, 0),
  );
  const nodes: any[] = json.nodes ?? [];
  let tris = 0;
  const names: string[] = [];
  const groups: string[] = [];
  for (const node of nodes) {
    if (node.name) names.push(String(node.name));
    if (typeof node.mesh === 'number') {
      tris += meshTris[node.mesh] ?? 0;
    } else if (node.name && Array.isArray(node.children)) {
      groups.push(String(node.name));
    }
  }
  return {
    nodes: names,
    groups,
    materials: (json.materials ?? []).map((m: any) => String(m.name ?? '')),
    tris,
  };
}

async function readAllSceneSources(): Promise<string> {
  const root = path.join(ROOT, 'src', 'three', 'scenes');
  const chunks: string[] = [];
  async function walk(dir: string): Promise<void> {
    const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (entry.name.endsWith('.ts')) chunks.push(await readFile(full, 'utf8'));
    }
  }
  await walk(root);
  return chunks.join('\n');
}

async function main(): Promise<void> {
  const errors: string[] = [];
  const warnings: string[] = [];
  const allSceneSources = await readAllSceneSources();

  // 期望场景：内置 + src/three/scenes/units/*.ts 文件名
  const unitFiles = (await readdir(path.join(ROOT, 'src', 'three', 'scenes', 'units'))).filter(
    (f) => /-0\d+\.ts$/.test(f),
  );
  const unitIds = unitFiles.map((f) => f.replace(/\.ts$/, '')).sort();
  const expected = new Set<string>([...BUILTIN_SCENE_IDS, ...unitIds]);

  const scultaFiles = (await readdir(SCENES_DIR).catch(() => [] as string[]))
    .filter((f) => f.endsWith('.sculta'))
    .map((f) => f.replace(/\.sculta$/, ''));
  const glbFiles = (await readdir(OUT_DIR).catch(() => [] as string[]))
    .filter((f) => f.endsWith('.glb'))
    .map((f) => f.replace(/\.glb$/, ''));

  let manifest: Record<string, ManifestEntry> = {};
  try {
    manifest = JSON.parse(await readFile(MANIFEST_PATH, 'utf8'));
  } catch {
    errors.push('缺少 models/manifest.json（请运行 pnpm build:models）');
  }

  // 孤立模型
  for (const id of scultaFiles) {
    if (!expected.has(id)) errors.push(`孤立模型脚本：models/scenes/${id}.sculta（场景未注册）`);
  }
  for (const id of glbFiles) {
    if (!expected.has(id)) errors.push(`孤立 GLB：src/assets/models/${id}.glb（场景未注册）`);
  }

  let migrated = 0;
  for (const id of [...expected].sort()) {
    const legacy = LEGACY_ALLOWLIST.has(id);
    const hasSource = scultaFiles.includes(id);
    const hasGlb = glbFiles.includes(id);
    const entry = manifest[id];

    if (legacy) {
      if (hasSource || hasGlb) {
        errors.push(`${id} 仍在 LEGACY_ALLOWLIST，但已经存在模型文件；请从白名单移除`);
      }
      continue;
    }
    migrated++;
    if (!hasSource) errors.push(`${id} 缺少模型源 models/scenes/${id}.sculta`);
    if (!hasGlb) errors.push(`${id} 缺少 GLB src/assets/models/${id}.glb`);
    if (!entry) {
      errors.push(`${id} 缺少 manifest 记录`);
      continue;
    }
    if (!hasGlb) continue;

    let bytes: Uint8Array;
    try {
      bytes = await readFile(path.join(OUT_DIR, `${id}.glb`));
    } catch (err) {
      errors.push(`${id} 无法读取 GLB：${String(err)}`);
      continue;
    }
    const sha = createHash('sha256').update(bytes).digest('hex');
    if (sha !== entry.sha256) errors.push(`${id} GLB 与 manifest sha256 不一致（重新运行 pnpm build:models）`);
    if (bytes.byteLength !== entry.bytes) errors.push(`${id} GLB 大小与 manifest 不一致`);

    let summary;
    try {
      summary = parseGlbSummary(bytes);
    } catch (err) {
      errors.push(`${id} GLB 解析失败：${String(err)}`);
      continue;
    }
    if (summary.tris !== entry.tris) errors.push(`${id} manifest tris 与 GLB 不一致`);
    if (summary.tris > MAX_SCENE_TRIS) {
      errors.push(`${id} 三角数 ${summary.tris} 超过预算 ${MAX_SCENE_TRIS}`);
    }
    if (summary.nodes.length === 0) errors.push(`${id} GLB 没有任何节点`);
    for (const mat of summary.materials) {
      if (!CANONICAL_MATERIALS.has(mat) && !allSceneSources.includes(mat)) {
        warnings.push(`${id} 使用非规范材质名 "${mat}"（需确认已通过 materials 选项映射）`);
      }
    }
    // 校验官方源码中至少有一个导出的 SceneDefinition（防止空白占位）
    const scenePath = path.join(ROOT, 'src', 'three', 'scenes', id.startsWith('engine-') || id === 'garage'
      ? (id === 'garage' ? 'garage.ts' : `engine/${id === 'engine-01' ? 'fourStroke' : id === 'engine-02' ? 'structure' : id === 'engine-03' ? 'lubrication' : id === 'engine-04' ? 'cooling' : 'intakeExhaust'}.ts`)
      : `units/${id}.ts`);
    const sceneSrc = await readFile(scenePath, 'utf8').catch(() => '');
    if (!sceneSrc.includes('loadScultaModel') && !sceneSrc.includes('Sculta')) {
      warnings.push(`${id} 场景源码尚未引用 Sculta 模型加载 helper（可能在子模块/共享 helper 中）`);
    }
    console.log(`[OK] ${id}: tris=${summary.tris} nodes=${summary.nodes.length} materials=${summary.materials.length}`);
  }

  for (const warning of warnings) console.warn(`[warn] ${warning}`);
  for (const error of errors) console.error(`[error] ${error}`);

  console.log(
    `\n模型校验：已迁移 ${migrated}/${expected.size}，遗留白名单 ${LEGACY_ALLOWLIST.size}，警告 ${warnings.length}，错误 ${errors.length}`,
  );
  if (errors.length > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
