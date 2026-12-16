/**
 * 汇总发布产物：
 *   dist/                    → PWA 静态站（GitHub Pages / Cloudflare Pages）
 *   dist-single/index.html   → 单文件离线版，复制到 release/seibi-study.html
 *
 * 用法：pnpm release（会先执行 build 和 build:single）
 */
import { copyFileSync, mkdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const src = resolve(root, 'dist-single/index.html');
const outDir = resolve(root, 'release');
const out = resolve(outDir, 'seibi-study.html');

mkdirSync(outDir, { recursive: true });
copyFileSync(src, out);

const kb = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`;
console.log(`[release] 单文件版 → ${out} (${kb(statSync(out).size)})`);
console.log(`[release] PWA 静态站 → ${resolve(root, 'dist')}`);
