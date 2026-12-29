/**
 * 浏览器冒烟：在 Vite dev server 上直接实例化每个场景的 SceneEngine，
 * 验证模型加载、part 注册、followPart 热点、update 循环无报错。
 *
 * 用法：先 `pnpm dev`（默认 http://127.0.0.1:5180），再 `node scripts/qa-scenes.mjs`。
 * 可选：BASE_URL=http://127.0.0.1:5180；只测部分场景：node scripts/qa-scenes.mjs engine-01 mat-01
 */
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:5180';
const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  '/usr/sbin/google-chrome-stable',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);

async function launchBrowser() {
  const executablePath = CHROME_CANDIDATES.find((p) => existsSync(p));
  if (executablePath) {
    return chromium.launch({
      headless: true,
      executablePath,
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    });
  }
  return chromium.launch({ headless: true, channel: 'chrome' });
}

async function main() {
  const only = process.argv.slice(2).filter((a) => !a.startsWith('-'));
  const browser = await launchBrowser();
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  const pageErrors = [];
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
    console.error('[pageerror]', err.message);
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      pageErrors.push(msg.text());
      console.error('[console.error]', msg.text());
    }
  });
  await page.goto(BASE_URL, { waitUntil: 'networkidle' });

  const allIds = await page.evaluate(async () => {
    const reg = await import('/src/three/scenes/registry.ts');
    return reg.SCENE_IDS;
  });
  const sceneIds = only.length > 0 ? only : allIds;
  console.log(`QA scenes: ${sceneIds.length}/${allIds.length}（${BASE_URL}）`);

  let failed = 0;
  for (const id of sceneIds) {
    const beforeErrors = pageErrors.length;
    const result = await page.evaluate(async (sceneId) => {
      const reg = await import('/src/three/scenes/registry.ts');
      const { SceneEngine } = await import('/src/three/core/engine.ts');
      const def = reg.getSceneDefinition(sceneId);
      if (!def) return { ok: false, error: `scene ${sceneId} not registered` };
      const host = document.createElement('div');
      host.style.cssText = 'position:fixed;left:0;top:0;width:480px;height:360px;z-index:9999;opacity:0.01;pointer-events:none;';
      const canvas = document.createElement('canvas');
      canvas.style.cssText = 'width:480px;height:360px;display:block;';
      host.appendChild(canvas);
      document.body.appendChild(host);
      const errors = [];
      let engine = null;
      try {
        engine = new SceneEngine({
          canvas,
          container: host,
          definition: def,
          onError: (m) => errors.push(m),
        });
        await Promise.race([
          engine.whenReady(),
          new Promise((_, reject) => setTimeout(() => reject(new Error('timeout waiting whenReady')), 20000)),
        ]);
        // 运行几帧（含 update / render / 标签投影）
        await new Promise((r) => setTimeout(r, 350));
        const partIds = engine.listPartIds();
        const missingFollow = def.hotspots
          .filter((h) => h.followPart === true)
          .map((h) => h.id)
          .filter((hid) => !partIds.includes(hid));
        return {
          ok: errors.length === 0 && missingFollow.length === 0,
          errors,
          partIds: partIds.length,
          missingFollow,
          hotspots: def.hotspots.length,
        };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : String(err), errors };
      } finally {
        try {
          engine?.dispose();
        } catch (err) {
          errors.push(`dispose: ${String(err)}`);
        }
        host.remove();
      }
    }, id);

    const newPageErrors = pageErrors.slice(beforeErrors);
    const ok = result.ok && newPageErrors.length === 0;
    if (ok) {
      console.log(`[OK] ${id}: parts=${result.partIds} hotspots=${result.hotspots}`);
    } else {
      failed++;
      console.error(`[FAIL] ${id}: ${JSON.stringify({ ...result, pageErrors: newPageErrors })}`);
    }
  }

  await browser.close();
  console.log(`\nQA 结果：${sceneIds.length - failed}/${sceneIds.length} 通过，页面错误 ${pageErrors.length}`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.stack || err.message : String(err));
  process.exit(1);
});
