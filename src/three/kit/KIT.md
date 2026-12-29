# 3D 场景 Kit 使用指南（第 2–8 章单元场景）

## 1. 文件位置与自动注册（无需改任何共享文件）

```
src/three/scenes/units/<unitId>.ts      # 文件名 = 单元 id，如 fuel-01.ts / drive-02.ts / mat-05.ts
```

```ts
import type { SceneDefinition } from '../../core/types';
import { createMaterials, createBoxMesh, createGauge, setPartId, disposeMaterials, disposeObject } from '../../kit';

const scene: SceneDefinition = {
  id: 'fuel-01',                    // 必须 === 文件名（= 单元 id）
  titleJa: '<单元 titleJa>',
  titleZh: '<单元 titleZh>',
  camera: { position: [3.4, 2.4, 4.6], target: [0, 0.9, 0], fov: 45 },
  presets: [ /* 至少 2 个：{ id, label, position, target } */ ],
  params:  [ /* { key, kind: 'slider'|'toggle'|'select', label, defaultValue, ... } */ ],
  hotspots:[ /* { id, labelJa, labelZh?, labelEn?, description?, position, followPart? } */ ],
  steps:   [ /* { id, label, captionZh, captionJa?, presetId?, params?, highlight? } */ ],
  build(ctx) { /* 返回 { root, update(dt, elapsed, params), dispose() } */ },
};

export default scene;               // 必须是 default 导出
```

- `scenes/registry.ts` 用 `import.meta.glob('./units/*.ts', { eager: true })` 自动收集并合并进 `SCENE_REGISTRY`。
- 规则：**一个单元一个文件、default 导出、`id` === 文件名**。重复 id / 缺 default / id 不匹配 → 开发环境 `console.error` 并跳过该文件（不崩）。
- 完整可复制模板：`src/three/kit/SCENE_TEMPLATE.ts`（1 参数 / 3 热点 / 2 预设 / 2 步骤 / flow+gauge+plate+explode+prefab）。
- 只改自己的 `units/<unitId>.ts`；**不要改** `registry.ts` / `core/**` / `ThreeViewport.tsx` / `kit/**`。

## 2. 标签：零代码自动避让

`ThreeViewport` 会自动量 DOM 标签宽度、做贪心避让，保证标签互不重叠、不出视口、避开顶部标题/工具条/选中说明卡。

- 你只需给 `hotspots[].position`（root 局部坐标锚点）或 `followPart: true`（root 内先序第一个 `userData.partId === hotspot.id` 的对象）。
- **不要**再写 declutter / 屏幕空间避让 / 手改锚点坐标（engine-01…05 的旧 `declutter.ts` 仅作历史参考）。
- 标签高度 30px、底边在锚点上方 10px、宽 ≈ 28 + 文字宽（日文约 13px/字，max-width 190，窄屏 130）；锚点尽量放在零件上方/周围，留出标签空间即可。

## 3. Kit API 清单（`src/three/kit/index.ts` 汇总导出）

| 模块 | 导出 | 一句话用法 |
| --- | --- | --- |
| `index.ts` | `defineScene(def)` + 转出 core 全部（materials / parts / kinematics / types） | `createMaterials()`、`createBoxMesh()`、`setPartId()`、`disposeObject()`、`forEachMaterial()`、`createCurve()`、`createTubeMesh()`、`PALETTE`、`HIGHLIGHT_COLORS`… |
| `flow.ts` | `createFlow({ paths, color, count, size, speed, closed, tube })` → `{ group, update(elapsed, speed), setVisible, setColor, setOpacity, dispose }` | 沿曲线循环流动的发光粒子（多条路径）；`root.add(flow.group)`，update 里 `flow.update(elapsed, 1)` |
| `gauge.ts` | `createGauge({ title, unit, min, max, value, mode: 'dial'\|'bar'\|'thermo', ranges, width, position })` → `{ group, update(v), dispose }` | CanvasTexture 仪表/温度计，`update` 内部节流；Node 下自动降级 |
| `plate.ts` | `createPlate({ title, lines, width, lamp: 'off'\|'green'\|'amber'\|'red'\|'cyan', position })` → `{ group, setText(title, lines), setLamp, dispose }` | 文字说明板 / 警示灯牌（自动按字断行） |
| `explode.ts` | `createExplode(items?)` → `{ add(obj, offset, { rotation?, scale? }), apply(t), items, t }` | 记录初始变换 + 分解向量，`apply(0..1)` 做 smoothstep |
| `prefabs.ts` | 见下 | 低多边形通用件，返回 `THREE.Group`/`Mesh`，材质可省略 |

`prefabs.ts`：`createGear`、`createGearPair`（子件 `gearA`/`gearB`）、`createWheel`（`tire`/`rim`/`hub`）、`createSpring`、`createPipe`（`{ group, tube, flow }`，可带流动）、`createContainer`（`shape: 'drum'|'bottle'|'tank'`，`{ group, liquid, setLevel }`）、`createBrakeDisc`（`rotor`/`caliper`）、`createBrakeDrum`、`createBattery`、`createMotor`（`body`/`shaft`）、`createLamp`/`createLed`（`{ group, setOn }`）、`createWrench`、`createScrewdriver`、`createMicrometer`、`createBench`、`createPlatform`（上表面 y = 0）、`createBackWall`。

## 4. SceneDefinition 注意点

- `hotspots[].id` 必须全局唯一（也是 `steps[].highlight` / `params` 的引用名）；`followPart: true` 时 root 内必须有 `partId === id` 的对象，否则用 `position`。
- `steps[].presetId` 必须存在于 `presets`；`steps[].params` 的 key 必须在 `params` 里；`steps[].highlight` 用 hotspot id。
- `update(dt, elapsed, params)` 只读 `params`；所有动画由 `params`/`elapsed` 驱动，**不要**自建 rAF / setInterval。
- 被点击的网格必须 `setPartId(obj, '<hotspot id>')`（沿祖先链查找 `userData.partId`）。

## 5. 材质 / 高亮注意

- **每个场景自己** `const mats = createMaterials()`（不要模块级单例），dispose 里 `disposeMaterials(mats)`。
- 引擎首次高亮某网格会**克隆**它的材质；动态改色请用 `forEachMaterial(mesh, (m) => …)` 改 `mesh` 当前生效的材质，不要只改创建时保存的引用（如 `createLamp().material` 在被高亮后不再指向生效材质）。
- 剖面/透明：`mats.glass` / `mats.cutaway`（transparent + depthWrite:false）；不做 CSG。
- 自发光：`createGlowMaterial(color, intensity, { opacity, transparent })`。

## 6. dispose / 性能预算

- `dispose()`：释放自己创建的 CanvasTexture / 独立材质（gauge/plate/flow 的 `dispose()`），然后 `disposeMaterials(mats)` + `disposeObject(root)`（会递归释放几何与挂在网格上的材质）。
- 单场景 **< 20k 三角**：圆柱 `radialSegments` ≤ 24、球 ≤ 16、管 `tubularSegments` ≤ 64、`radialSegments` 8；粒子 `count` ≤ 24/路径。
- `update()` 里不新建 `Vector3` / 材质 / 几何；用预先分配的对象或 `setXYZ` 就地写入。
- 不要每帧 `setState`（React 层在 ThreeViewport 内）；参数变化通过 `params` 读取。

## 7. 内容约束

- 3D 场景只复述**该单元正文已有结论**；不新增考点、不造新术语。
- `hotspot.description` / `step.captionZh` 用中文（可带日文术语），与单元正文一致。
- 不改 `src/data/**`、`src/types.ts`、`src/assets/**`。

## 8. 验证命令

```bash
cd <worktree> && pnpm typecheck && pnpm validate:content && pnpm build
# 浏览器冒烟：pnpm preview --port 5195（Playwright + 本机 Chrome），确认无 console error / 无外部请求
```


## 9. Sculta GLB 模型（所有迁移场景）

静态/刚体几何统一用 Sculta 建模（`models/scenes/<id>.sculta` → `pnpm build:models` 导出 `src/assets/models/<id>.glb`），场景 `build(ctx)` 改为 async 并用 `loadScultaModel`：

```ts
import { createMaterials, loadScultaModel, defineScene } from '../../kit';

export default defineScene({
  id: 'xxx-01',
  // camera / presets / params / hotspots / steps ...
  async build(ctx) {
    const mats = createMaterials();
    const model = await loadScultaModel('xxx-01', {
      mats,
      rootName: 'xxx-01-root',
      materials: { fluid_custom: customGlowMat }, // 可选：自定义材质名映射
      bindings: {
        moving_part: { partId: 'moving-part', pivot: [0, 1, 0] }, // three 坐标
        liquid: { pivot: [0, 0, 0], noPartId: true },
      },
      hotspots: ctx.hotspots, // 自动把同名节点绑定为 partId
    });
    const root = model.root;
    const moving = model.find('moving_part'); // 返回 pivot Group，可直接改 position/rotation/scale
    // ... 动态效果（createFlow / createGauge / createPlate / HUD）
    return { root, update(dt, elapsed, params) { /* ... */ }, dispose() { /* ... */ } };
  },
});
```

- 坐标约定：`sculta (x,y,z) = (three.x, -three.z, three.y)`，单位米；不写 `units("mm")`，运行时不做额外缩放/旋转。
- GLB 几何坐标已烘焙在 root 世界坐标；`bindings` 的 `pivot` 是 three/root 坐标（不填则用包围盒中心），绑定的节点会被包进 pivot Group 供动画使用。
- `hotspots` 中与 GLB 节点同名（`-` ↔ `_`）的 id 会自动设置 `userData.partId`；`followPart: true` 的 hotspot 必须能找到对应节点，否则加载报错。
- 材质按 GLB 材质名映射到 `createMaterials()` 的 key；独立可变色/发光的液体等用 `materials` 提供自定义材质。`userData.noPick` 可通过 binding `noPick: true` 设置。
- 只保留真正的动态效果在 three.js（粒子/flow、CanvasTexture 仪表/说明板、HUD、灯光）；静态件、刚体、管路、弹簧、容器/液体都由 Sculta 构建。
- 每个迁移场景需满足 strict 水密/0 非流形、三角数 ≤ 30000；`pnpm build:models` / `pnpm validate:models` 校验。
