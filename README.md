# 整備スタディ 3D

特定技能1号 自動車整備 学科試験向けの three.js 3D 学習アプリ（**完全本地运行**：无 CDN / 远程字体 / 外部模型贴图 / 运行时网络请求；无 PWA）。

第 1 章「エンジンの基礎・潤滑・冷却」的 3D 教学 + 全 8 章文本阅读 + 160 題刷题 / SRS 复习。

## 命令

```bash
pnpm install
pnpm dev         # http://127.0.0.1:5180（固定端口）
pnpm typecheck   # tsc --noEmit
pnpm validate:content
pnpm build       # tsc --noEmit && vite build
pnpm preview     # http://127.0.0.1:5180，产物全部为本地文件
pnpm build:models      # 用 Sculta 把 models/scenes/*.sculta 导出为 src/assets/models/*.glb
pnpm validate:models   # 校验模型覆盖、manifest、节点/材质、三角数预算
```

### Sculta 3D 模型

- 场景模型源在 `models/scenes/<sceneId>.sculta`（Sculta-Pipe，默认米制）；由 `pnpm build:models` 严格构建并导出 GLB 到 `src/assets/models/<sceneId>.glb`，两者都提交仓库。
- 坐标约定：`sculta (x, y, z) = (three.x, -three.z, three.y)`；GLB 为 Y-up 米制，导出后直接匹配场景坐标，不做运行时旋转/缩放。
- 场景 `build(ctx)` 为 async，通过 `loadScultaModel(id, { mats, materials, bindings, hotspots: ctx.hotspots })` 加载；绑定节点会包一层 pivot Group，`find(name)` 后可直接设置 position/rotation/scale；热点 id 与 GLB 节点同名（`-` 对应 `_`）时自动绑定 `partId`。
- 只有流动粒子、CanvasTexture 仪表/说明板、HUD 等真正的动态效果保留在 three.js；静态件、刚体动件、管路、弹簧、容器/液体等均由 Sculta 建模。
- 模型用材质名对应 `MaterialSet` 的 key（`steel` / `glass` / `oil` 等）；特殊动态材质通过 `materials` 选项映射。单个场景三角数预算 30000（`scripts/validate-models.ts`）。
- 浏览器冒烟：先 `pnpm dev`，再 `node scripts/qa-scenes.mjs [sceneId...]`（需要本机 Chrome / `CHROME_PATH`）。

Node ≥ 22（`node scripts/*.ts` 依赖原生 TS 类型擦除；本机开发用 Node 26）。

## 目录

```
package.json / tsconfig.json / vite.config.ts / index.html
scripts/
  content-manifest.json     内容基线清单（每个文件的相对路径 + sha256 + bytes）
  validate-content.ts       基线 / 旧版对比 / 数量 / 场景注册表校验
src/
  main.tsx  App.tsx         外壳：顶栏（整備スタディ 3D）+ 底部导航（ガレージ / 読書 / 刷題）
  styles/tokens.css         设计 token（深色车间配色，见下）
  styles/base.css           reset + 排版 + 通用组件（card / btn / chip / badge / switch / segmented / sheet / toast / input）
  styles/app.css            外壳 + ThreeViewport 浮层样式
  components/RubyText.tsx   振假名渲染（`漢字《かんじ》` → `<ruby>`）
  components/SettingsSheet.tsx  设置：振假名 / 字号 / 存储状态 / 备份导出导入（无闪卡、无生词本设置）
  lib/db.ts  srs.ts  settings.tsx  IndexedDB 存储（store 名沿用 seibi-study）、SM-2、备份格式与旧版兼容
  types.ts                  共享数据类型
  data/                     内容（逐字节复制自旧版 web/src/data）
  assets/figures/           题目配图（逐字节复制自旧版）
  three/
    core/types.ts           ★ 场景契约（SceneDefinition / SceneParamDef / SceneHotspot / SceneStep / CameraPreset / SceneInstance）
    core/engine.ts          ★ 渲染引擎（renderer / camera / 灯光 / OrbitControls / 拾取 / 高亮 / 帧循环 / 暂停 / 标签投影 / dispose）
    core/materials.ts       统一材质调色板（createMaterials / PALETTE / HIGHLIGHT_COLORS / createGlowMaterial / disposeMaterials / forEachMaterial）
    core/parts.ts           共享几何 helper（box / cylinder / sphere / torus / curve / tube / spring / gear / particle / setPartId / findPart / disposeObject …）
    core/kinematics.ts      纯函数运动学（pistonOffset / strokeOf / valveStateOf / thermostatOpening …）
    core/labelLayout.ts     热点标签统一屏幕空间避让（纯函数；ThreeViewport 自动调用）
    ThreeViewport.tsx       ★ React 容器（唯一 3D 入口；自动量 DOM 标签并避让）
    scenes/registry.ts      ★ 场景注册表（内置 6 个 + import.meta.glob 自动注册 scenes/units/*.ts）
    scenes/units/<unitId>.ts 第 2–8 章单元场景（自动注册，一个单元一个文件）
    kit/                    共享 3D kit（flow / gauge / plate / explode / prefabs / index + SCENE_TEMPLATE + KIT.md）
    scenes/garage.ts        'garage'
    scenes/engine/fourStroke.ts    'engine-01'
    scenes/engine/structure.ts     'engine-02'
    scenes/engine/lubrication.ts   'engine-03'
    scenes/engine/cooling.ts       'engine-04'
    scenes/engine/intakeExhaust.ts 'engine-05'
  features/
    garage/GaragePage.tsx   `export default function GaragePage()`
    reading/ReadingPage.tsx `export default function ReadingPage()`
    quiz/QuizPage.tsx       `export default function QuizPage()`
```

### ★ 稳定文件（后续不要修改）

`src/main.tsx`、`src/App.tsx`、`src/styles/**`、`src/components/**`、`src/lib/**`、`src/types.ts`、`src/data/**`、`src/assets/figures/**`、`src/three/core/**`、`src/three/ThreeViewport.tsx`、`src/three/scenes/registry.ts`、`scripts/**`。

可替换区（各 agent 各改各的）：
- `src/features/garage/**` → 默认导出 `GaragePage`
- `src/features/reading/**` → 默认导出 `ReadingPage`
- `src/features/quiz/**` → 默认导出 `QuizPage`
- `src/three/scenes/engine/*.ts` + `src/three/scenes/garage.ts` → 导出指定 `xxxScene: SceneDefinition`（参考文件里的占位实现，可整体重写）

各 feature 可自带 CSS：在自己目录新建 `*.css` 并在组件里 `import './xxx.css'`；覆盖 ThreeViewport 尺寸用外层 className（如 `.my-pane .tv-stage { height: 100%; }`）。

## 导航联动（车库 → 阅读）

- `App.tsx` 持有 `readingNav`（`{ nonce, kind: 'chapter' | 'unit', chapterId?, unitId? }`）：在车库点击章节卡/单元后切到「読書」标签并下发请求；`ReadingPage` 在 effect 中按 nonce 应用（重复点击同一目标也会重新打开），应用后回调清空请求，切回阅读标签不会丢进度。
- `GaragePage` 的 `onOpenChapter` / `onOpenUnit` props 可省略：未传入时仍可渲染为纯展示（不做假跳转）。
- 车库「继续上次阅读」来自 `getLastReadingUnit()`（兼容旧版保存的 lastReading；单元已不存在时自动忽略）。

## 内容不变校验

`src/data/**`、`src/types.ts`、`src/assets/figures/**` 是旧版 `web/src/data`、`web/src/types.ts`、`web/src/assets/figures` 的**逐字节复制**，禁止改动。

`pnpm validate:content` 会：

1. 校验上述 30 个文件与 `scripts/content-manifest.json` 的 sha256 / 大小一致，且没有清单外的新增文件；
2. 若旧版 web 目录存在（`../web`、`/home/hashira/code/seibi/web`，或 `SEIBI_OLD_WEB` 环境变量），逐文件比对，任何差异 / 缺失 / 多出即失败；
3. 数量断言：8 章 / 38 单元 / 76 道阅读自测 / 160 题（官方 ○× 30 + 4択 40、JICA 90），并做结构检查；
4. 校验 `src/three/scenes/registry.ts` 注册了 `engine-01`…`engine-05` 与 `garage`。

失败时退出码 1。**不要**为了通过校验去改 `scripts/content-manifest.json` 或内容文件。

## 3D 契约（后续场景 / 页面 agent）

### 页面里用 ThreeViewport

```tsx
import { ThreeViewport } from '../../three/ThreeViewport';
import { getSceneDefinition } from '../../three/scenes/registry';

<ThreeViewport
  definition={getSceneDefinition('engine-01')!}
  className="my-pane"
  onSelectHotspot={(id) => {/* id 为 hotspot.id，点空白为 null */}}
/>
```

- props：`{ definition: SceneDefinition; className?: string; onSelectHotspot?: (id: string | null) => void }`
- 自带：顶部标题（日/中）、重置视角 / 标签 / 自动旋转、按 `definition.params` 自动生成的控件、`definition.steps` 引导步骤与说明、投影到屏幕的热点标签、选中零件说明卡、WebGL 不可用时的降级提示（含可点击零件列表）。
- 参数状态在 ThreeViewport 内部管理并通过 `setParams` 推给引擎；不要在外部每帧 setState。
- 视口不可见 / 页面隐藏 / `prefers-reduced-motion` 时自动暂停或按需渲染；卸载自动 dispose。

### 场景文件怎么写

```ts
export const xxxScene: SceneDefinition = {
  id: 'engine-0X',                // 必须与注册表 key 一致
  titleJa, titleZh,
  camera: { position, target, fov? },
  presets: [ { id, label, position, target }, … ],   // 至少 2 个
  params:  [ { key, kind: 'slider'|'toggle'|'select', label, defaultValue, min?, max?, step?, unit?, options?, description? }, … ],
  hotspots:[ { id, labelJa, labelZh?, labelEn?, description?, position, followPart? }, … ],
  steps:   [ { id, label, captionZh, captionJa?, presetId?, params?, highlight? }, … ],
  build(ctx) { /* 返回 { root, update(dt, elapsed, params), dispose() } */ },
};
```

约定（`pnpm validate:content` 与场景契约检查都会验证）：

- `step.presetId` 必须存在于 `presets`；`step.highlight` 与 `hotspots[].id` 必须是 hotspot id；`step.params` 的 key 必须在 `params` 里。
- 需要被点击 / 高亮的零件：用 `setPartId(obj, 'some-id')` 打 `userData.partId`（探针会沿祖先链查找）。
- `hotspot.followPart: true` 时，root 内必须存在 `userData.partId === hotspot.id` 的对象（否则用 `position` 锚点）。
- `build()` 里 `const mats = createMaterials()`（**每个场景自己创建一套**，不要用模块级单例）；`dispose()` 里 `disposeObject(root)` + `disposeMaterials(mats)`。
- `update(dt, elapsed, params)` 只读 `params`（对象由引擎持有，不要修改它）；所有动画由 `params` / `elapsed` 驱动，不要自己起 `requestAnimationFrame` / `setInterval`。
- 引擎首次高亮某网格时会**克隆**它的材质（避免污染共享材质）。需要随参数动态改材质颜色的网格，请用 `forEachMaterial(mesh, (mat) => …)` 改 `mesh` 当前生效的材质，而不是只改创建时保存的引用。
- 剖面/透明外壳：用 `mats.glass` / `mats.cutaway`（`transparent + depthWrite:false`），或对网格直接设 `clippingPlanes`；不要做 CSG。
- 分解：记录原始位置 + 方向向量，按参数做缓动插值（占位 `structure.ts` 有示例）。
- 流体/粒子：`createCurve` + `createTubeMesh` / `createParticlePoints`（占位 `lubrication.ts` / `intakeExhaust.ts` 有示例）。
- 运动学勿自己推导：用 `src/three/core/kinematics.ts` 的 `pistonOffset` / `strokeOf` / `valveStateOf` / `thermostatOpening` 等。

### 新增场景

1. 第 2–8 章单元：在 `src/three/scenes/units/<unitId>.ts` 新建文件，`export default <SceneDefinition>`，
   且 `id === <unitId>`；`registry.ts` 用 `import.meta.glob('./units/*.ts', { eager: true })` 自动收集并合并
   （**不用改 registry.ts**；重复 id / 缺 default / id 不匹配时 console.error 并跳过）。
   模板见 `src/three/kit/SCENE_TEMPLATE.ts`，API 见 `src/three/kit/KIT.md`。
2. 内置场景（engine-01…05 / garage）仍在 `src/three/scenes/engine/` 与 `registry.ts` 的 `SCENE_REGISTRY` 里。
3. 标签避让已由 `ThreeViewport` 统一处理（量 DOM 标签宽高 + 贪心避让 + 避开标题/工具条/说明卡），
   新场景只给 `hotspots[].position` / `followPart`，无需自己写 declutter。
4. `pnpm typecheck && pnpm validate:content && pnpm build`。

### 引擎 API（`src/three/core/engine.ts`）

`SceneEngine`：`setParams(patch)`、`setParam(key, value)`、`getParams()`、`setHighlight(ids)`、`setSelected(id)`、`getSelected()`、`setHoveredPart(id)`、`setLabelsVisible(bool)`、`setAutoRotate(bool)`、`setPreset(id, immediate?)`、`resetCamera(immediate?)`、`refreshParts()`、`listPartIds()`、`resize()`、`dispose()`。
另有纯函数 `defaultParamsOf(definition)`、`isWebGLAvailable()`。
引擎构造参数：`{ canvas, container, definition, params?, onSelect?, onHover?, onProjections?, onError? }`。

## CSS 变量（`src/styles/tokens.css`，全部可复用）

- 背景：`--bg` `--bg-elev` `--surface` `--surface-2` `--surface-3` `--canvas-bg`
- 3D / HUD 面板：`--panel` `--panel-solid` `--panel-border` `--hud-bg` `--hud-border`
- 金属/车间色：`--steel` `--steel-2` `--steel-dark` `--aluminum` `--rubber`
- 描边：`--border` `--border-soft` `--border-strong`
- 文字：`--text` `--text-2` `--text-3`；工具类 `.mono` `.muted` `.faint` `.amber` `.cyan` `.green` `.red`
- 强调：`--amber` `--amber-strong` `--amber-ink` `--amber-soft` `--amber-line`
- 数据/术语：`--cyan` `--cyan-strong` `--cyan-soft` `--cyan-line`
- 语义：`--green` `--green-soft` `--red` `--red-soft` `--hot` `--hot-soft`
- 流体（对应 `materials.ts` 的 `PALETTE`）：`--fluid-oil` `--fluid-coolant` `--fluid-fuel` `--fluid-exhaust` `--fluid-intake`
- 字体：`--font-sans`（仅系统字体） `--font-mono`
- 字号（rem 基准随字号设置缩放）：`--fs-xs` `--fs-sm` `--fs-base` `--fs-body` `--fs-md` `--fs-lg` `--fs-xl` `--fs-2xl`
- 形状/间距：`--radius-card` `--radius-btn` `--radius-pill` `--radius-sm` `--space-1`…`--space-6` `--maxw` `--maxw-narrow` `--topbar-h` `--tabbar-h` `--safe-*`
- 阴影/层级：`--shadow-1` `--shadow-2` `--z-canvas` `--z-hud` `--z-header` `--z-tabbar` `--z-sheet` `--z-toast`
- 动效：`--ease` `--dur` `--dur-slow`

通用类（`base.css`）：`.card` `.card-2` `.section-title` `.btn` `.btn-primary` `.btn-ghost` `.btn-danger` `.btn-sm` `.btn-block` `.icon-btn` `.chip` `.chip-amber/cyan/green/red` `.badge` `.badge-*` `.divider` `.bar` `.input` `.textarea` `.switch` `.segmented` `.sheet-backdrop` `.sheet` `.toast` `.setting-row` `.setting-label` `.setting-desc` `.sr-only`。
