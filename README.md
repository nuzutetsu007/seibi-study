# 整備スタディ — 特定技能1号 自動車整備 学科

iPhone 优先的暗色学习 PWA：**阅读**（图文单元 + 预判 / 自测 / 费曼复述）与**刷题**（官方例題 + 答后双语解析 + 生词卡 + 错题本 + SM-2 复习队列）。

- **完全本地**：无账号、无后端、无统计、无运行时网络请求；学习数据只存在设备上。
- **双产物**：单个 HTML 离线文件（下载到 iPhone / PC 直接打开）+ 标准 PWA（添加到主屏幕，离线可用）。
- **技术栈**：Vite + React + TypeScript + vite-plugin-pwa + vite-plugin-singlefile，全部源码/配置均为 `.ts/.tsx`。

## 开发

```bash
pnpm install
pnpm dev            # 本地开发
pnpm typecheck      # TypeScript 检查
pnpm build          # PWA 静态站 → dist/
pnpm build:single   # 单文件 HTML → dist-single/index.html
pnpm release        # 两套都构建，并把单文件复制为 release/seibi-study.html
```

要求 Node ≥ 22（本机 Node 26 原生执行 `.ts` 脚本）。

## 目录

```
src/
  App.tsx                 顶栏 + 设置面板入口 + 底部两个 Tab（阅读 / 刷题）
  types.ts                共享数据契约（题目、阅读单元、词汇）
  lib/
    db.ts                 IndexedDB 数据层（降级 localStorage / 内存）+ 备份导入导出
    srs.ts                SM-2 精简版间隔重复调度
    settings.tsx          振假名 / 字号全局设置（React Context）
  data/
    officialQuestions.json / .ts   官方例題 70 题（1号○× 30 + 2号4択 40）
    figures.ts / assets/figures/   官方例題配图
    chapters/engine.ts             样板章：发动机基础 · 润滑 · 冷却
    chapters/index.ts              章节注册与展平工具
  components/
    RubyText.tsx          `漢字《かんじ》` → <ruby>，可关振假名
    Diagram.tsx           图示注册表渲染
    diagrams/             手写 SVG 图示组件
    SettingsSheet.tsx     设置 / 备份 / 存储自检
  features/
    reading/              阅读页（章节总览 + 单元阅读）
    quiz/                 刷题页（练习 / 复习 / 错题本 / 生词本）
  styles/                 设计 token 与通用样式（A「整備マニュアル」）
scripts/
  llama.ts                构建期调用本机 llama-server 的日→中翻译工具
  translate-questions.ts  官方例題中文初稿批量翻译（结果经人工/模型校对后入库）
  release.ts              汇总发布产物
```

## 数据与存储

- **存储优先级**：IndexedDB → localStorage → 内存。启动时申请 `navigator.storage.persist()`；设置面板里可做「存储自检」。
- **iOS 注意**：Safari 可能清理长期未访问站点的数据；从「文件」打开的本地 HTML 可能落在 Quick Look 临时沙箱中，进度不保证持久。重要进度请用设置面板的**导出备份 / 复制 JSON**，换设备或清数据后用**导入文件 / 粘贴导入**恢复。
- **备份格式**：`{ version: 1, exportedAt, settings, srs, attempts, units, vocab, notes }`。
- **SRS**：题目卡 id 为 `q:<questionId>`，阅读自测卡 id 为 `c:<checkId>`；评价 0 忘记 / 1 模糊 / 2 记得 / 3 秒答。练习答错自动进复习队列；复习模式答后由四档按钮决定下次间隔。

## 内容

- 题库来源：JASPA 特定技能 自動車整備 官方例題（`A_官方/2_学科例題1.pdf` 1号 ○× 30 题；`3_学科例題2.pdf` 2号 4択 40 题，答案见 `4_学科例題_解答.pdf`）。
- 翻译：构建时用本机 `llama-server`（`http://127.0.0.1:8080/v1/chat/completions`，`Hy-MT3-1.8B-Q4_K_M.gguf`）生成中文初稿，再人工/模型校对术语后写入静态 JSON；App 运行时不会调用 API。
- 样板章：`engine`（5 个单元 + 5 张手写 SVG 图）。
- 后续扩展：C_JICA 过去问（需 4択→○× 改写）、B_3級 扫描版 OCR、D_日本語 词汇/插图。

## 部署

- **PWA**：`pnpm build` 后用 GitHub Pages / Cloudflare Pages 托管 `dist/`（仓库内 `.github/workflows/deploy.yml` 已配置 GitHub Pages 自动部署）。
- **单文件**：`pnpm build:single` 后把 `dist-single/index.html`（或 `release/seibi-study.html`）传到 iPhone「文件」即可离线打开；PWA 版在 iOS Safari 打开站点后「分享 → 添加到主屏幕」体验最佳。
