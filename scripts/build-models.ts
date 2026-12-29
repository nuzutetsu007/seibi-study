/**
 * 用 Sculta-Pipe 脚本构建场景 GLB。
 *
 * 用法：
 *   node scripts/build-models.ts                 # 构建全部 models/scenes/*.sculta
 *   node scripts/build-models.ts --only engine-01
 *   node scripts/build-models.ts --check         # 校验已提交 GLB 与源一致（不写文件）
 *   node scripts/build-models.ts --render        # 同时输出 models/previews/<id>.png
 */
import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile, mkdir, rename, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSculta } from 'sculta-3d';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SCENES_DIR = path.join(ROOT, 'models', 'scenes');
const OUT_DIR = path.join(ROOT, 'src', 'assets', 'models');
const PREVIEW_DIR = path.join(ROOT, 'models', 'previews');
const MANIFEST_PATH = path.join(ROOT, 'models', 'manifest.json');

const MAX_SCENE_TRIS = 30000;

interface ModelManifestEntry {
  source: string;
  glb: string;
  bytes: number;
  sha256: string;
  tris: number;
  nodes: string[];
  materials: string[];
}

function parseArgs(argv: string[]): { only: string | null; check: boolean; render: boolean } {
  let only: string | null = null;
  let check = false;
  let render = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--only') only = argv[++i] ?? null;
    else if (arg.startsWith('--only=')) only = arg.slice('--only='.length);
    else if (arg === '--check') check = true;
    else if (arg === '--render') render = true;
    else throw new Error(`未知参数：${arg}`);
  }
  return { only, check, render };
}

interface GlbInfo {
  nodes: string[];
  materials: string[];
  tris: number;
  bytes: number;
  sha256: string;
}

function parseGlb(bytes: Uint8Array): GlbInfo {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magic = view.getUint32(0, true);
  if (magic !== 0x46546c67) throw new Error('不是合法的 GLB 文件（magic 不匹配）');
  const jsonLen = view.getUint32(12, true);
  const jsonType = view.getUint32(16, true);
  if (jsonType !== 0x4e4f534a) throw new Error('GLB 缺少 JSON chunk');
  const json = JSON.parse(Buffer.from(bytes.buffer, bytes.byteOffset + 20, jsonLen).toString('utf8'));
  const accessors: any[] = json.accessors ?? [];
  const meshes: any[] = json.meshes ?? [];
  const meshTris = meshes.map((mesh: any) =>
    (mesh.primitives ?? []).reduce((sum: number, prim: any) => {
      const idx = prim.indices !== undefined ? accessors[prim.indices]?.count : accessors[prim.attributes?.POSITION]?.count;
      return sum + Math.floor((idx ?? 0) / 3);
    }, 0),
  );
  const nodes: any[] = json.nodes ?? [];
  let tris = 0;
  for (const node of nodes) {
    if (typeof node.mesh === 'number') tris += meshTris[node.mesh] ?? 0;
  }
  return {
    nodes: nodes.map((n) => String(n.name ?? '')).filter(Boolean),
    materials: (json.materials ?? []).map((m: any) => String(m.name ?? '')).filter(Boolean),
    tris,
    bytes: bytes.byteLength,
    sha256: createHash('sha256').update(bytes).digest('hex'),
  };
}

async function readManifest(): Promise<Record<string, ModelManifestEntry>> {
  try {
    return JSON.parse(await readFile(MANIFEST_PATH, 'utf8'));
  } catch {
    return {};
  }
}

async function main(): Promise<void> {
  const { only, check, render } = parseArgs(process.argv.slice(2));
  const files = (await readdir(SCENES_DIR).catch(() => [] as string[]))
    .filter((f) => f.endsWith('.sculta'))
    .sort();
  if (files.length === 0) throw new Error(`未找到 Sculta 模型脚本：${SCENES_DIR}`);

  const targets = only
    ? files.filter((f) => f.replace(/\.sculta$/, '') === only)
    : files;
  if (only && targets.length === 0) throw new Error(`找不到模型脚本：models/scenes/${only}.sculta`);

  if (!check) await mkdir(OUT_DIR, { recursive: true });
  if (render && !check) await mkdir(PREVIEW_DIR, { recursive: true });

  const engine = await loadSculta();
  const manifest = await readManifest();
  let failures = 0;
  let written = 0;
  let unchanged = 0;

  for (const file of targets) {
    const id = file.replace(/\.sculta$/, '');
    const sourcePath = path.join(SCENES_DIR, file);
    const outPath = path.join(OUT_DIR, `${id}.glb`);
    const code = await readFile(sourcePath, 'utf8');
    const session = engine.createSession();
    try {
      const obs: any = session.eval(code, { strict: true });
      const parts = obs?.parts ?? {};
      const badParts = Object.entries(parts).filter(([, inv]: [string, any]) => {
        return !inv || inv.watertight === false || inv.non_manifold_edges > 0 || inv.boundary_edges > 0;
      });
      if (previewWarnings(obs, id)) {
        /* warnings logged in helper */
      }
      if (badParts.length > 0) {
        throw new Error(`存在不满足水密/流形要求的部件：${badParts.map(([name]) => name).join(', ')}`);
      }

      const glb = session.exportSceneBytes('glb');
      const info = parseGlb(glb);
      if (info.tris > MAX_SCENE_TRIS) {
        throw new Error(`三角数 ${info.tris} 超过预算 ${MAX_SCENE_TRIS}`);
      }

      if (render && !check) {
        const png = session.exportScenePngBytes(768, 'iso');
        await writeFile(path.join(PREVIEW_DIR, `${id}.png`), png);
      }

      const entry: ModelManifestEntry = {
        source: `models/scenes/${file}`,
        glb: `src/assets/models/${id}.glb`,
        bytes: info.bytes,
        sha256: info.sha256,
        tris: info.tris,
        nodes: info.nodes,
        materials: info.materials,
      };
      manifest[id] = entry;

      if (check) {
        let current: Uint8Array | null = null;
        try {
          current = await readFile(outPath);
        } catch {
          current = null;
        }
        if (!current) {
          console.error(`[MISS] ${id}: 缺少 ${path.relative(ROOT, outPath)}`);
          failures++;
        } else {
          const curHash = createHash('sha256').update(current).digest('hex');
          if (curHash !== info.sha256) {
            console.error(`[STALE] ${id}: GLB 与 .sculta 不一致，请运行 pnpm build:models`);
            failures++;
          } else {
            unchanged++;
            console.log(
              `[OK] ${id}: ${obs?.elapsed_ms?.toFixed?.(1) ?? '?'}ms parts=${Object.keys(parts).length} tris=${info.tris} bytes=${info.bytes}`,
            );
          }
        }
      } else {
        let same = false;
        try {
          const current = await readFile(outPath);
          same = createHash('sha256').update(current).digest('hex') === info.sha256;
        } catch {
          same = false;
        }
        if (!same) {
          const tmp = `${outPath}.tmp`;
          await writeFile(tmp, glb);
          await rename(tmp, outPath);
          await rm(tmp, { force: true }).catch(() => {});
          written++;
          console.log(
            `[BUILD] ${id}: parts=${Object.keys(parts).length} tris=${info.tris} bytes=${info.bytes}`,
          );
        } else {
          unchanged++;
          console.log(
            `[SAME] ${id}: parts=${Object.keys(parts).length} tris=${info.tris} bytes=${info.bytes}`,
          );
        }
      }
    } catch (err) {
      failures++;
      console.error(`[FAIL] ${id}: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      session.free();
    }
  }

  if (!check && only) {
    // 保留其它场景的 manifest 条目（仅更新目标 id）
  }
  if (!check && failures === 0) {
    // 只写当前目标对应的条目，其它模型保持原有记录
    const sorted: Record<string, ModelManifestEntry> = {};
    for (const key of Object.keys(manifest).sort()) sorted[key] = manifest[key];
    await writeFile(MANIFEST_PATH, JSON.stringify(sorted, null, 2) + '\n');
  }

  console.log(
    `\n完成：写入 ${written}，未变 ${unchanged}，失败 ${failures}（目标 ${targets.length} 个）` +
      (check ? '（--check 模式未写文件）' : ''),
  );
  if (failures > 0) process.exit(1);
}

function previewWarnings(obs: any, id: string): boolean {
  const warnings: string[] = obs?.warnings ?? [];
  if (warnings.length > 0) {
    console.warn(`[WARN] ${id}: ${warnings.join(' | ')}`);
    return true;
  }
  return false;
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
